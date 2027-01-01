import React, { useState } from 'react';
import {
  CheckCircle2,
  RefreshCw,
  Sparkles,
  Trash2,
  TrendingUp,
  Flame,
  Tag,
  Image,
  Type,
  ArrowRight,
  Plus,
} from 'lucide-react';

const TYPE_META = {
  title: { label: 'Title Suggestion', badge: 'badge-blue', Icon: Type },
  thumbnail: { label: 'Thumbnail Insight', badge: 'badge-amber', Icon: Image },
  tags: { label: 'Missing Tags', badge: 'badge-cyan', Icon: Tag },
  description: { label: 'Missing Description', badge: 'badge-cyan', Icon: Tag },
  trending: { label: 'Trending Keyword', badge: 'badge-emerald', Icon: TrendingUp },
  outlier: { label: 'Niche Outlier', badge: 'badge-rose', Icon: Flame },
  milestone: { label: 'Milestone', badge: 'badge-emerald', Icon: CheckCircle2 },
};

export default function FeedPage({
  feedCards,
  config,
  competitors,
  ideas,
  onSaveCard,
  onUpdateCard,
  onDeleteCard,
  onAskCoach,
  onSeedWorkspace,
  onNavigate,
  busy,
}) {
  const [filter, setFilter] = useState('active');
  const [newTitle, setNewTitle] = useState('');
  const [newType, setNewType] = useState('title');
  const [newSummary, setNewSummary] = useState('');

  const filtered = feedCards.filter((c) => (filter === 'all' ? true : c.status === filter));
  const activeCount = feedCards.filter((c) => c.status === 'active').length;
  const appliedCount = feedCards.filter((c) => c.status === 'applied').length;
  const totalCompViews = competitors.reduce((s, c) => s + Number(c.totalViews || 0), 0);

  const handleQuickAdd = async (e) => {
    e.preventDefault();
    if (!newTitle.trim() || !newSummary.trim()) return;
    await onSaveCard({
      type: newType,
      title: newTitle.trim(),
      summary: newSummary.trim(),
      targetVideoId: '',
      targetVideoTitle: '',
      suggestedValue: newTitle.trim(),
      status: 'active',
      impact: 'high',
    });
    setNewTitle('');
    setNewSummary('');
  };

  return (
    <div>
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">Connected Channel</div>
          <div className="stat-value" style={{ fontSize: 18 }}>
            {config?.youtubeChannelTitle || 'Demo Workspace'}
          </div>
          <div className="stat-sub">
            {config?.youtubeApiKey ? 'Live YouTube API Connected' : 'Add free API key in Settings'}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Active Feed Cards</div>
          <div className="stat-value">{activeCount}</div>
          <div className="stat-sub">0 locked cards · No 12h timer</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Saved Ideas & Blueprints</div>
          <div className="stat-value">{ideas.length}</div>
          <div className="stat-sub">{appliedCount} feed improvements applied</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Tracked Competitors</div>
          <div className="stat-value">{competitors.length}</div>
          <div className="stat-sub mono">{(totalCompViews / 1e6).toFixed(1)}M combined views</div>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 16 }}>Personalized Home Feed</h2>
            <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-secondary)' }}>
              One high-impact optimization at a time — act, ask AI Coach, or save your own action cards with zero plan restrictions.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button className="btn btn-sm" onClick={onSeedWorkspace} disabled={busy}>
              <RefreshCw size={14} /> Sync Starter Feed
            </button>
            <button className="btn btn-primary btn-sm" onClick={() => onNavigate('optimize')}>
              Inspect Any Video <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </div>

      <div className="tabs">
        {[
          { id: 'active', label: `Active (${activeCount})` },
          { id: 'applied', label: `Applied (${appliedCount})` },
          { id: 'dismissed', label: 'Dismissed' },
          { id: 'all', label: `All (${feedCards.length})` },
        ].map((t) => (
          <button
            key={t.id}
            className={`tab-btn ${filter === t.id ? 'active' : ''}`}
            onClick={() => setFilter(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="grid-2" style={{ marginBottom: 24 }}>
        {filtered.map((card) => {
          const meta = TYPE_META[card.type] || TYPE_META.title;
          const Icon = meta.Icon;
          return (
            <div key={card.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span className={`badge ${meta.badge}`}>
                  <Icon size={12} /> {meta.label}
                </span>
                <span className={`badge ${card.impact === 'high' ? 'badge-emerald' : 'badge-neutral'}`}>
                  {card.impact === 'high' ? 'High Impact' : 'Medium Impact'}
                </span>
              </div>
              <div>
                <h3 style={{ margin: 0, fontSize: 15.5, fontWeight: 600 }}>{card.title}</h3>
                {card.targetVideoTitle && (
                  <p style={{ margin: '4px 0 0', fontSize: 12, color: 'var(--accent-cyan)' }}>
                    Video: {card.targetVideoTitle}
                  </p>
                )}
              </div>
              <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text-secondary)' }}>{card.summary}</p>
              {card.suggestedValue && (
                <div className="card-elevated" style={{ padding: 12, fontSize: 13 }}>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4, textTransform: 'uppercase' }}>
                    Suggested Optimization
                  </div>
                  <div className="mono" style={{ fontSize: 12.5, wordBreak: 'break-word' }}>
                    {card.suggestedValue}
                  </div>
                </div>
              )}
              <div style={{ display: 'flex', gap: 8, marginTop: 'auto', flexWrap: 'wrap' }}>
                {card.status === 'active' && (
                  <button
                    className="btn btn-primary btn-sm"
                    onClick={() => onUpdateCard(card.id, { status: 'applied' })}
                  >
                    <CheckCircle2 size={14} /> Mark Applied
                  </button>
                )}
                <button
                  className="btn btn-sm"
                  onClick={() =>
                    onAskCoach(
                      `Analyze this feed recommendation for my channel and give me 3 stronger variations: "${card.title}" — ${card.suggestedValue || card.summary}`
                    )
                  }
                >
                  <Sparkles size={14} /> Ask AI Coach
                </button>
                {card.status === 'active' ? (
                  <button
                    className="btn btn-ghost btn-sm"
                    onClick={() => onUpdateCard(card.id, { status: 'dismissed' })}
                  >
                    Dismiss
                  </button>
                ) : (
                  <button className="btn btn-ghost btn-sm" onClick={() => onDeleteCard(card.id)}>
                    <Trash2 size={14} /> Delete
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <div className="card" style={{ textAlign: 'center', padding: 36, color: 'var(--text-secondary)', marginBottom: 24 }}>
          No feed cards in this view. Add a custom action card below or sync starter cards.
        </div>
      )}

      <form className="card" onSubmit={handleQuickAdd}>
        <h3 style={{ margin: '0 0 12px', fontSize: 15 }}>Add Custom Feed Action Card</h3>
        <div className="grid-2" style={{ marginBottom: 12 }}>
          <div>
            <label style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'block', marginBottom: 6 }}>
              Card Category
            </label>
            <select className="select" value={newType} onChange={(e) => setNewType(e.target.value)}>
              <option value="title">Title Optimization</option>
              <option value="thumbnail">Thumbnail Test</option>
              <option value="tags">Missing Tags</option>
              <option value="trending">Trending Keyword</option>
              <option value="outlier">Niche Outlier</option>
            </select>
          </div>
          <div>
            <label style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'block', marginBottom: 6 }}>
              Action Title
            </label>
            <input
              className="input"
              placeholder="e.g., Test new comparison thumbnail on latest tutorial"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
            />
          </div>
        </div>
        <div style={{ marginBottom: 12 }}>
          <label style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'block', marginBottom: 6 }}>
            Details / Suggested Copy
          </label>
          <textarea
            className="textarea"
            placeholder="Describe the change or paste suggested title/tags..."
            value={newSummary}
            onChange={(e) => setNewSummary(e.target.value)}
          />
        </div>
        <button className="btn btn-primary" type="submit" disabled={busy || !newTitle.trim() || !newSummary.trim()}>
          <Plus size={15} /> Save to Feed
        </button>
      </form>
    </div>
  );
}
