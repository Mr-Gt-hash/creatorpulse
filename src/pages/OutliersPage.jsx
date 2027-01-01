import React, { useState } from 'react';
import { Flame, UserPlus, Sparkles, ExternalLink } from 'lucide-react';
import { getAuthHeader } from '../firebase';

function outlierBadge(score) {
  if (score >= 10) return { cls: 'badge-rose', label: `${score}x Breakout` };
  if (score >= 5) return { cls: 'badge-amber', label: `${score}x Outlier` };
  if (score >= 2) return { cls: 'badge-cyan', label: `${score}x Above Avg` };
  return { cls: 'badge-neutral', label: `${score}x Normal` };
}

export default function OutliersPage({ youtubeApiKey, onAddCompetitor, onRemixToIdea, onNavigate }) {
  const [query, setQuery] = useState('youtube growth strategy');
  const [duration, setDuration] = useState('any');
  const [minViews, setMinViews] = useState(5000);
  const [maxSubs, setMaxSubs] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [outliers, setOutliers] = useState([]);

  const handleScan = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const headers = { 'Content-Type': 'application/json', ...(await getAuthHeader()) };
      const res = await fetch('/api/youtube/outliers', {
        method: 'POST',
        headers,
        body: JSON.stringify({ query, duration, minViews: Number(minViews), maxSubs: Number(maxSubs), youtubeApiKey }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Outlier scan failed');
      setOutliers(data.outliers || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <form className="card" onSubmit={handleScan} style={{ marginBottom: 20 }}>
        <h2 style={{ margin: '0 0 6px', fontSize: 16 }}>Outliers & Most Viewed Scanner</h2>
        <p style={{ margin: '0 0 14px', fontSize: 13, color: 'var(--text-secondary)' }}>
          Finds videos outperforming their channel average (2x, 5x, 10x+ Outlier Score) with Views Per Hour (VPH) velocity.
        </p>
        <div className="grid-3" style={{ marginBottom: 12 }}>
          <div>
            <label style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'block', marginBottom: 5 }}>
              Niche / Topic Query
            </label>
            <input className="input" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          <div>
            <label style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'block', marginBottom: 5 }}>
              Video Length
            </label>
            <select className="select" value={duration} onChange={(e) => setDuration(e.target.value)}>
              <option value="any">Any Length</option>
              <option value="short">Shorts / Under 4m</option>
              <option value="medium">4m – 20m</option>
              <option value="long">20m+</option>
            </select>
          </div>
          <div>
            <label style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'block', marginBottom: 5 }}>
              Min Views / Max Channel Subs (0 = any)
            </label>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                className="input"
                type="number"
                value={minViews}
                onChange={(e) => setMinViews(e.target.value)}
                placeholder="Min views"
              />
              <input
                className="input"
                type="number"
                value={maxSubs}
                onChange={(e) => setMaxSubs(e.target.value)}
                placeholder="Max subs"
              />
            </div>
          </div>
        </div>
        <button className="btn btn-primary" type="submit" disabled={loading}>
          <Flame size={15} /> {loading ? 'Scanning Live YouTube...' : 'Find Outliers'}
        </button>
      </form>

      {error && (
        <div className="alert-banner">
          <span>{error}</span>
          <button className="btn btn-sm" onClick={() => onNavigate('settings')}>
            Open Settings
          </button>
        </div>
      )}

      {outliers.length > 0 && (
        <div className="grid-3">
          {outliers.map((v) => {
            const b = outlierBadge(v.outlierScore);
            return (
              <div key={v.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {v.thumbnail && (
                  <img
                    src={v.thumbnail}
                    alt={v.title}
                    style={{ width: '100%', aspectRatio: '16/9', objectFit: 'cover', borderRadius: 8 }}
                  />
                )}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                  <span className={`badge ${b.cls}`}>{b.label}</span>
                  <span className="badge badge-emerald mono">{v.vph} VPH</span>
                </div>
                <div style={{ fontWeight: 600, fontSize: 14 }}>{v.title}</div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  {v.channelTitle} · {v.subscribers.toLocaleString()} subs
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)' }} className="mono">
                  {v.views.toLocaleString()} views (avg {v.avgChannelViews.toLocaleString()}) · {v.engagementRate}% eng
                </div>
                <div style={{ display: 'flex', gap: 6, marginTop: 'auto', flexWrap: 'wrap' }}>
                  <button
                    className="btn btn-primary btn-sm"
                    onClick={() =>
                      onRemixToIdea({
                        title: `Remix: ${v.title}`,
                        viewPrediction: v.outlierScore >= 5 ? 'Very High' : 'High',
                        status: 'saved',
                        topic: query,
                        hook: `Model the packaging of "${v.title}" (${v.outlierScore}x outlier)`,
                        outline: `1. Open with the core payoff immediately\n2. Deliver faster pacing\n3. Link to your unique angle`,
                        tags: (v.tags || []).slice(0, 8).join(', '),
                        source: 'Outlier Remix',
                      })
                    }
                  >
                    <Sparkles size={13} /> Remix Idea
                  </button>
                  <button
                    className="btn btn-sm"
                    onClick={() =>
                      onAddCompetitor({
                        platform: 'youtube',
                        channelId: v.channelId,
                        handle: v.channelTitle,
                        title: v.channelTitle,
                        thumbnailUrl: v.thumbnail,
                        subscribers: v.subscribers,
                        totalViews: v.views,
                        videoCount: 1,
                        avgViews: v.avgChannelViews,
                        latestVph: v.vph,
                      })
                    }
                  >
                    <UserPlus size={13} /> Track
                  </button>
                  <a
                    href={`https://youtube.com/watch?v=${v.id}`}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-ghost btn-sm"
                  >
                    <ExternalLink size={13} />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
