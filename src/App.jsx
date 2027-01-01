import React, { useEffect, useState, useCallback } from 'react';
import {
  LayoutGrid,
  Search,
  Flame,
  Sliders,
  Lightbulb,
  BarChart3,
  MessageSquare,
  Instagram,
  Settings,
  Menu,
  X,
  LogIn,
  LogOut,
  ExternalLink,
} from 'lucide-react';
import { onAuthStateChanged } from 'firebase/auth';
import {
  collection,
  doc,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  where,
  orderBy,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  OperationType,
  handleFirestoreError,
  signInWithGoogle,
  signOutUser,
  isEmbeddedContext,
} from './firebase';
import {
  DEMO_FEED_CARDS,
  DEMO_IDEAS,
  DEMO_COMPETITORS,
  DEMO_KEYWORDS,
  DEMO_INSTAGRAM_PLANS,
} from './data/seedWorkspace';
import FeedPage from './pages/FeedPage';
import KeywordsPage from './pages/KeywordsPage';
import OutliersPage from './pages/OutliersPage';
import OptimizePage from './pages/OptimizePage';
import CreateIdeasPage from './pages/CreateIdeasPage';
import AuditCompetitorsPage from './pages/AuditCompetitorsPage';
import CoachPage from './pages/CoachPage';
import InstagramPage from './pages/InstagramPage';
import SettingsPage from './pages/SettingsPage';

const NAV_ITEMS = [
  { id: 'feed', label: 'Home Feed', Icon: LayoutGrid, subtitle: 'Daily prioritized growth actions' },
  { id: 'keywords', label: 'Keyword Research', Icon: Search, subtitle: 'Live YouTube search & competition' },
  { id: 'outliers', label: 'Outliers & Viral', Icon: Flame, subtitle: 'Spot 2x–10x breakout videos' },
  { id: 'optimize', label: 'SEO Scorecard', Icon: Sliders, subtitle: 'Title, tags, description & thumbnails' },
  { id: 'create', label: 'Create & Ideas', Icon: Lightbulb, subtitle: 'Daily Ideas & Video Blueprints' },
  { id: 'audit', label: 'Audit & Competitors', Icon: BarChart3, subtitle: 'Channel audit & unlimited tracking' },
  { id: 'coach', label: 'AI Coach', Icon: MessageSquare, subtitle: 'Unlimited YouTube & IG strategist' },
  { id: 'instagram', label: 'Instagram & Clips', Icon: Instagram, subtitle: 'Reels scorecard & Shorts planner' },
  { id: 'settings', label: 'Connections & Keys', Icon: Settings, subtitle: 'Connect YouTube, Gemini & IG' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState('feed');
  const [mobileMenu, setMobileMenu] = useState(false);
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [authWarning, setAuthWarning] = useState('');
  const [showBrowserSignInLink, setShowBrowserSignInLink] = useState(false);
  const [busy, setBusy] = useState(false);
  const [prefillCoachPrompt, setPrefillCoachPrompt] = useState('');

  const [config, setConfig] = useState(null);
  const [feedCards, setFeedCards] = useState(DEMO_FEED_CARDS);
  const [ideas, setIdeas] = useState(DEMO_IDEAS);
  const [competitors, setCompetitors] = useState(DEMO_COMPETITORS);
  const [savedKeywords, setSavedKeywords] = useState(DEMO_KEYWORDS);
  const [coachMessages, setCoachMessages] = useState([]);
  const [instagramPlans, setInstagramPlans] = useState(DEMO_INSTAGRAM_PLANS);

  // Sync URL path (/feed, /keywords, etc.) smoothly
  useEffect(() => {
    const p = window.location.pathname.replace('/', '');
    if (NAV_ITEMS.some((n) => n.id === p)) setActiveTab(p);
  }, []);

  const navigate = useCallback((id) => {
    setActiveTab(id);
    setMobileMenu(false);
    if (window.location.pathname !== `/${id}`) {
      window.history.replaceState(null, '', `/${id}`);
    }
  }, []);

  // Gate all Firestore listeners inside onAuthStateChanged
  useEffect(() => {
    let unsubs = [];
    const cleanupListeners = () => {
      unsubs.forEach((u) => u && u());
      unsubs = [];
    };

    const unsubAuth = onAuthStateChanged(auth, (currentUser) => {
      cleanupListeners();
      setUser(currentUser);
      setAuthReady(true);

      if (!currentUser) {
        setConfig(null);
        setFeedCards(DEMO_FEED_CARDS);
        setIdeas(DEMO_IDEAS);
        setCompetitors(DEMO_COMPETITORS);
        setSavedKeywords(DEMO_KEYWORDS);
        setCoachMessages([]);
        setInstagramPlans(DEMO_INSTAGRAM_PLANS);
        return;
      }

      const uid = currentUser.uid;
      setAuthWarning('');
      setShowBrowserSignInLink(false);

      unsubs.push(
        onSnapshot(
          doc(db, 'creatorConfigs', uid),
          (snap) => setConfig(snap.exists() ? snap.data() : null),
          (err) => handleFirestoreError(err, OperationType.GET, `creatorConfigs/${uid}`)
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'feedCards'), where('ownerId', '==', uid)),
          (snap) => {
            const list = snap.docs
              .map((d) => ({ id: d.id, ...d.data() }))
              .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
            setFeedCards(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'feedCards')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'ideas'), where('ownerId', '==', uid)),
          (snap) =>
            setIdeas(
              snap.docs
                .map((d) => ({ id: d.id, ...d.data() }))
                .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
            ),
          (err) => handleFirestoreError(err, OperationType.LIST, 'ideas')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'competitors'), where('ownerId', '==', uid)),
          (snap) =>
            setCompetitors(
              snap.docs
                .map((d) => ({ id: d.id, ...d.data() }))
                .sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')))
            ),
          (err) => handleFirestoreError(err, OperationType.LIST, 'competitors')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'savedKeywords'), where('ownerId', '==', uid)),
          (snap) =>
            setSavedKeywords(
              snap.docs
                .map((d) => ({ id: d.id, ...d.data() }))
                .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
            ),
          (err) => handleFirestoreError(err, OperationType.LIST, 'savedKeywords')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'coachMessages'), where('ownerId', '==', uid)),
          (snap) =>
            setCoachMessages(
              snap.docs
                .map((d) => ({ id: d.id, ...d.data() }))
                .sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')))
            ),
          (err) => handleFirestoreError(err, OperationType.LIST, 'coachMessages')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'instagramPlans'), where('ownerId', '==', uid)),
          (snap) =>
            setInstagramPlans(
              snap.docs
                .map((d) => ({ id: d.id, ...d.data() }))
                .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
            ),
          (err) => handleFirestoreError(err, OperationType.LIST, 'instagramPlans')
        )
      );
    });

    return () => {
      cleanupListeners();
      unsubAuth();
    };
  }, []);

  const ensureSignedIn = async () => {
    if (auth.currentUser) return auth.currentUser;
    if (isEmbeddedContext()) {
      setShowBrowserSignInLink(true);
    }
    try {
      const cred = await signInWithGoogle();
      return cred.user;
    } catch (err) {
      const code = err?.code || '';
      if (
        code === 'auth/popup-blocked' ||
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request' ||
        code === 'auth/unauthorized-domain'
      ) {
        setShowBrowserSignInLink(true);
      }
      setAuthWarning(err?.message || 'Sign in with Google to save changes to your workspace.');
      return null;
    }
  };

  const withOwnerWrite = async (fn) => {
    const activeUser = await ensureSignedIn();
    if (!activeUser) return;
    setBusy(true);
    try {
      await fn(activeUser.uid);
    } finally {
      setBusy(false);
    }
  };

  const saveCard = (card) =>
    withOwnerWrite(async (uid) => {
      try {
        await addDoc(collection(db, 'feedCards'), {
          ...card,
          ownerId: uid,
          createdAt: new Date().toISOString(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, 'feedCards');
      }
    });

  const updateCard = (id, patch) =>
    withOwnerWrite(async () => {
      if (id.startsWith('demo-')) {
        const existing = feedCards.find((c) => c.id === id);
        if (!existing) return;
        const { id: _drop, ...rest } = existing;
        await saveCard({ ...rest, ...patch });
        return;
      }
      try {
        await updateDoc(doc(db, 'feedCards', id), patch);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `feedCards/${id}`);
      }
    });

  const deleteCard = (id) =>
    withOwnerWrite(async () => {
      if (id.startsWith('demo-')) return;
      try {
        await deleteDoc(doc(db, 'feedCards', id));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `feedCards/${id}`);
      }
    });

  const seedWorkspace = () =>
    withOwnerWrite(async (uid) => {
      const now = new Date().toISOString();
      const batch = writeBatch(db);
      DEMO_FEED_CARDS.forEach((c) => {
        const ref = doc(collection(db, 'feedCards'));
        const { id: _ignore, ...rest } = c;
        batch.set(ref, { ...rest, ownerId: uid, createdAt: now });
      });
      DEMO_IDEAS.forEach((i) => {
        const ref = doc(collection(db, 'ideas'));
        const { id: _ignore, ...rest } = i;
        batch.set(ref, { ...rest, ownerId: uid, createdAt: now });
      });
      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'feedCards,ideas');
      }
    });

  const saveIdea = (idea) =>
    withOwnerWrite(async (uid) => {
      try {
        await addDoc(collection(db, 'ideas'), {
          ...idea,
          ownerId: uid,
          createdAt: new Date().toISOString(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, 'ideas');
      }
    });

  const updateIdea = (id, patch) =>
    withOwnerWrite(async () => {
      if (id.startsWith('demo-')) {
        const existing = ideas.find((i) => i.id === id);
        if (!existing) return;
        const { id: _drop, ...rest } = existing;
        await saveIdea({ ...rest, ...patch });
        return;
      }
      try {
        await updateDoc(doc(db, 'ideas', id), patch);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `ideas/${id}`);
      }
    });

  const deleteIdea = (id) =>
    withOwnerWrite(async () => {
      if (id.startsWith('demo-')) return;
      try {
        await deleteDoc(doc(db, 'ideas', id));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `ideas/${id}`);
      }
    });

  const saveCompetitor = (comp) =>
    withOwnerWrite(async (uid) => {
      try {
        await addDoc(collection(db, 'competitors'), {
          ...comp,
          ownerId: uid,
          updatedAt: new Date().toISOString(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, 'competitors');
      }
    });

  const deleteCompetitor = (id) =>
    withOwnerWrite(async () => {
      if (id.startsWith('demo-')) return;
      try {
        await deleteDoc(doc(db, 'competitors', id));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `competitors/${id}`);
      }
    });

  const saveKeyword = (kw) =>
    withOwnerWrite(async (uid) => {
      try {
        await addDoc(collection(db, 'savedKeywords'), {
          ...kw,
          ownerId: uid,
          createdAt: new Date().toISOString(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, 'savedKeywords');
      }
    });

  const deleteKeyword = (id) =>
    withOwnerWrite(async () => {
      if (id.startsWith('demo-')) return;
      try {
        await deleteDoc(doc(db, 'savedKeywords', id));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `savedKeywords/${id}`);
      }
    });

  const saveCoachMessage = (msg) =>
    withOwnerWrite(async (uid) => {
      try {
        await addDoc(collection(db, 'coachMessages'), {
          ...msg,
          ownerId: uid,
          createdAt: new Date().toISOString(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, 'coachMessages');
      }
    });

  const clearCoachHistory = () =>
    withOwnerWrite(async () => {
      const batch = writeBatch(db);
      coachMessages.forEach((m) => batch.delete(doc(db, 'coachMessages', m.id)));
      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, 'coachMessages');
      }
    });

  const saveInstagramPlan = (plan) =>
    withOwnerWrite(async (uid) => {
      try {
        await addDoc(collection(db, 'instagramPlans'), {
          ...plan,
          ownerId: uid,
          createdAt: new Date().toISOString(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, 'instagramPlans');
      }
    });

  const deleteInstagramPlan = (id) =>
    withOwnerWrite(async () => {
      if (id.startsWith('demo-')) return;
      try {
        await deleteDoc(doc(db, 'instagramPlans', id));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `instagramPlans/${id}`);
      }
    });

  const saveConfig = (form) =>
    withOwnerWrite(async (uid) => {
      try {
        await setDoc(doc(db, 'creatorConfigs', uid), {
          ...form,
          ownerId: uid,
          updatedAt: new Date().toISOString(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `creatorConfigs/${uid}`);
      }
    });

  const currentNav = NAV_ITEMS.find((n) => n.id === activeTab) || NAV_ITEMS[0];

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileMenu ? 'open' : ''}`}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div className="brand">
            <div className="brand-mark">CP</div>
            <div className="brand-text">
              <strong>CreatorPulse</strong>
              <span>Unlimited Studio</span>
            </div>
          </div>
          <button className="btn btn-ghost btn-sm mobile-menu-btn" onClick={() => setMobileMenu(false)}>
            <X size={16} />
          </button>
        </div>

        <div>
          <div className="nav-section-label">Growth Suite</div>
          <nav className="nav-list">
            {NAV_ITEMS.map(({ id, label, Icon }) => (
              <button
                key={id}
                className={`nav-item ${activeTab === id ? 'active' : ''}`}
                onClick={() => navigate(id)}
              >
                <Icon size={16} />
                <span>{label}</span>
              </button>
            ))}
          </nav>
        </div>

        <div className="sidebar-footer">
          <div className="unlimited-pill">
            <strong>Unlimited Access</strong>
            No subscription plans, no 12h card locks, and no credit meters.
          </div>
          {authReady && (
            user ? (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <div style={{ fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  <div style={{ fontWeight: 600 }}>{user.displayName || 'Creator'}</div>
                  <div style={{ color: 'var(--text-muted)', fontSize: 11 }}>{user.email}</div>
                </div>
                <button className="btn btn-ghost btn-sm" onClick={signOutUser} title="Sign out">
                  <LogOut size={14} />
                </button>
              </div>
            ) : (
              <button className="btn btn-primary" onClick={ensureSignedIn}>
                <LogIn size={14} /> Sign in with Google
              </button>
            )
          )}
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <button className="btn btn-sm mobile-menu-btn" onClick={() => setMobileMenu(true)}>
              <Menu size={16} />
            </button>
            <div className="topbar-left">
              <h1>{currentNav.label}</h1>
              <p>{currentNav.subtitle}</p>
            </div>
          </div>
          <div className="topbar-actions">
            {!user && authReady && (
              <button className="btn btn-primary btn-sm" onClick={ensureSignedIn}>
                <LogIn size={14} /> Sign in with Google
              </button>
            )}
            <button className="btn btn-sm" onClick={() => navigate('settings')}>
              <Settings size={14} /> {config?.youtubeApiKey ? 'API Connected' : 'Add Free API Keys'}
            </button>
          </div>
        </header>

        <main className="page-content">
          {(authWarning || showBrowserSignInLink) && (
            <div className="alert-banner">
              <span>{authWarning || 'Popups may be blocked inside embedded previews.'}</span>
              {showBrowserSignInLink && (
                <a
                  href={window.location.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-primary btn-sm"
                >
                  Open in Browser to Sign In <ExternalLink size={13} />
                </a>
              )}
            </div>
          )}

          {activeTab === 'feed' && (
            <FeedPage
              feedCards={feedCards}
              config={config}
              competitors={competitors}
              ideas={ideas}
              onSaveCard={saveCard}
              onUpdateCard={updateCard}
              onDeleteCard={deleteCard}
              onAskCoach={(prompt) => {
                setPrefillCoachPrompt(prompt);
                navigate('coach');
              }}
              onSeedWorkspace={seedWorkspace}
              onNavigate={navigate}
              busy={busy}
            />
          )}

          {activeTab === 'keywords' && (
            <KeywordsPage
              savedKeywords={savedKeywords}
              onSaveKeyword={saveKeyword}
              onDeleteKeyword={deleteKeyword}
              youtubeApiKey={config?.youtubeApiKey}
            />
          )}

          {activeTab === 'outliers' && (
            <OutliersPage
              youtubeApiKey={config?.youtubeApiKey}
              onAddCompetitor={saveCompetitor}
              onRemixToIdea={saveIdea}
              onNavigate={navigate}
            />
          )}

          {activeTab === 'optimize' && (
            <OptimizePage youtubeApiKey={config?.youtubeApiKey} onNavigate={navigate} />
          )}

          {activeTab === 'create' && (
            <CreateIdeasPage
              ideas={ideas}
              config={config}
              onSaveIdea={saveIdea}
              onUpdateIdea={updateIdea}
              onDeleteIdea={deleteIdea}
              onAskCoach={(prompt) => {
                setPrefillCoachPrompt(prompt);
                navigate('coach');
              }}
              busy={busy}
            />
          )}

          {activeTab === 'audit' && (
            <AuditCompetitorsPage
              youtubeApiKey={config?.youtubeApiKey}
              defaultChannelId={config?.youtubeChannelId}
              competitors={competitors}
              onSaveCompetitor={saveCompetitor}
              onDeleteCompetitor={deleteCompetitor}
              onNavigate={navigate}
            />
          )}

          {activeTab === 'coach' && (
            <CoachPage
              messages={coachMessages}
              config={config}
              competitors={competitors}
              prefillPrompt={prefillCoachPrompt}
              onClearPrefill={() => setPrefillCoachPrompt('')}
              onSaveMessage={saveCoachMessage}
              onClearHistory={clearCoachHistory}
            />
          )}

          {activeTab === 'instagram' && (
            <InstagramPage
              config={config}
              plans={instagramPlans}
              onSavePlan={saveInstagramPlan}
              onDeletePlan={deleteInstagramPlan}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsPage
              config={config}
              onSaveConfig={saveConfig}
              user={user}
              onSignIn={ensureSignedIn}
              busy={busy}
            />
          )}
        </main>
      </div>
    </div>
  );
}
