import React, { useState, useEffect } from 'react';
import { KeyRound, Save, CheckCircle2 } from 'lucide-react';

export default function SettingsPage({ config, onSaveConfig, user, onSignIn, busy }) {
  const [form, setForm] = useState({
    youtubeChannelId: '',
    youtubeChannelTitle: '',
    youtubeApiKey: '',
    geminiApiKey: '',
    instagramHandle: '',
    instagramAccessToken: '',
    nicheTopics: 'YouTube Growth, Tech Tutorials, AI Tools',
  });
  const [savedBanner, setSavedBanner] = useState(false);

  useEffect(() => {
    if (config) {
      setForm((prev) => ({
        ...prev,
        youtubeChannelId: config.youtubeChannelId || '',
        youtubeChannelTitle: config.youtubeChannelTitle || '',
        youtubeApiKey: config.youtubeApiKey || '',
        geminiApiKey: config.geminiApiKey || '',
        instagramHandle: config.instagramHandle || '',
        instagramAccessToken: config.instagramAccessToken || '',
        nicheTopics: config.nicheTopics || prev.nicheTopics,
      }));
    }
  }, [config]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    await onSaveConfig(form);
    setSavedBanner(true);
    setTimeout(() => setSavedBanner(false), 3000);
  };

  return (
    <div style={{ maxWidth: 780 }}>
      <form className="card" onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <KeyRound size={18} color="var(--accent-emerald)" />
          <h2 style={{ margin: 0, fontSize: 17 }}>Channel Connections &amp; Free BYOK Keys</h2>
        </div>
        <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)' }}>
          Bring your own free API keys — zero CreatorPulse subscription plans or credit limits. Keys are stored privately under your signed-in account.
        </p>

        {!user && (
          <div className="alert-banner">
            <span>Sign in with Google to save your channel connections and API keys privately.</span>
            <button type="button" className="btn btn-primary btn-sm" onClick={onSignIn}>
              Sign in with Google
            </button>
          </div>
        )}

        {savedBanner && (
          <div className="alert-banner" style={{ borderColor: 'rgba(16,185,129,0.4)', background: 'var(--accent-emerald-dim)', color: '#a7f3d0' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <CheckCircle2 size={15} /> Settings saved successfully!
            </span>
          </div>
        )}

        <div className="grid-2">
          <div>
            <label style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'block', marginBottom: 5 }}>
              YouTube Channel Name
            </label>
            <input
              className="input"
              placeholder="My Channel Name"
              value={form.youtubeChannelTitle}
              onChange={(e) => setForm({ ...form, youtubeChannelTitle: e.target.value })}
            />
          </div>
          <div>
            <label style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'block', marginBottom: 5 }}>
              YouTube Channel @handle or UC... ID
            </label>
            <input
              className="input"
              placeholder="@yourhandle or UC..."
              value={form.youtubeChannelId}
              onChange={(e) => setForm({ ...form, youtubeChannelId: e.target.value })}
            />
          </div>
        </div>

        <div>
          <label style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'block', marginBottom: 5 }}>
            YouTube Data API v3 Key (Free 10,000 units/day from Google Cloud Console)
          </label>
          <input
            className="input mono"
            type="password"
            placeholder="AIza..."
            value={form.youtubeApiKey}
            onChange={(e) => setForm({ ...form, youtubeApiKey: e.target.value })}
          />
        </div>

        <div>
          <label style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'block', marginBottom: 5 }}>
            Gemini API Key (Free tier via Google AI Studio — powers live AI Coach &amp; Blueprints)
          </label>
          <input
            className="input mono"
            type="password"
            placeholder="AIza..."
            value={form.geminiApiKey}
            onChange={(e) => setForm({ ...form, geminiApiKey: e.target.value })}
          />
        </div>

        <div className="grid-2">
          <div>
            <label style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'block', marginBottom: 5 }}>
              Instagram Handle
            </label>
            <input
              className="input"
              placeholder="@your_ig_handle"
              value={form.instagramHandle}
              onChange={(e) => setForm({ ...form, instagramHandle: e.target.value })}
            />
          </div>
          <div>
            <label style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'block', marginBottom: 5 }}>
              Instagram Graph API Access Token (Optional for Business/Creator Insights)
            </label>
            <input
              className="input mono"
              type="password"
              placeholder="IGAA..."
              value={form.instagramAccessToken}
              onChange={(e) => setForm({ ...form, instagramAccessToken: e.target.value })}
            />
          </div>
        </div>

        <div>
          <label style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'block', marginBottom: 5 }}>
            Niche &amp; Target Topics
          </label>
          <input
            className="input"
            placeholder="e.g., Coding, AI Tools, Tech Reviews"
            value={form.nicheTopics}
            onChange={(e) => setForm({ ...form, nicheTopics: e.target.value })}
          />
        </div>

        <div>
          <button className="btn btn-primary" type="submit" disabled={busy}>
            <Save size={15} /> {busy ? 'Saving...' : 'Save Configuration'}
          </button>
        </div>
      </form>
    </div>
  );
}
