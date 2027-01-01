import React, { useState } from 'react';
import { CheckCircle2, AlertCircle, Search, Clock } from 'lucide-react';
import { getAuthHeader } from '../firebase';

export default function OptimizePage({ youtubeApiKey, onNavigate }) {
  const [videoInput, setVideoInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [scorecard, setScorecard] = useState(null);

  // Local Sandbox SEO Checker (works without API key too!)
  const [draftTitle, setDraftTitle] = useState('How to Build a YouTube Growth Workflow in 2027 (Step-by-Step)');
  const [draftDesc, setDraftDesc] = useState(
    'In this complete YouTube SEO and workflow guide, we break down keyword research, CTR thumbnail contrast, triple keyword alignment, and how to turn long-form videos into viral Shorts and Instagram Reels without guesswork.'
  );
  const [draftTags, setDraftTags] = useState(
    'youtube seo, youtube workflow, youtube growth 2027, increase ctr, viral hooks, shorts strategy'
  );
  const [thumbA, setThumbA] = useState('');
  const [thumbB, setThumbB] = useState('');

  const inspectLiveVideo = async (e) => {
    e.preventDefault();
    if (!videoInput.trim()) return;
    setLoading(true);
    setError('');
    try {
      const headers = { 'Content-Type': 'application/json', ...(await getAuthHeader()) };
      const res = await fetch('/api/youtube/video', {
        method: 'POST',
        headers,
        body: JSON.stringify({ videoInput, youtubeApiKey }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Video lookup failed');
      setScorecard(data);
      setDraftTitle(data.video.title);
      setDraftDesc(data.video.description);
      setDraftTags((data.video.tags || []).join(', '));
      setThumbA(data.video.thumbnail || '');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Live client-side SEO Score calculation for the draft editor
  const tagList = draftTags
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);
  const tagChars = tagList.join(',').length;
  const titleWords = draftTitle
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2);
  const descLower = draftDesc.toLowerCase();
  const tagsLower = tagList.join(' ').toLowerCase();
  const tripleMatches = [...new Set(titleWords)].filter((w) => descLower.includes(w) && tagsLower.includes(w));

  const checks = [
    { label: 'Title Length (20–60 chars)', ok: draftTitle.length >= 20 && draftTitle.length <= 60, meta: `${draftTitle.length} chars` },
    { label: 'Description Depth (>300 chars)', ok: draftDesc.length >= 300, meta: `${draftDesc.length} chars` },
    { label: 'Tag Count (5+ tags)', ok: tagList.length >= 5, meta: `${tagList.length} tags` },
    { label: 'Tag Volume (>200 chars)', ok: tagChars >= 200, meta: `${tagChars}/500 chars` },
    { label: 'Triple Keywords (Title + Desc + Tags)', ok: tripleMatches.length >= 2, meta: tripleMatches.join(', ') || 'None' },
  ];
  const actionableScore = checks.reduce((s, c) => s + (c.ok ? 10 : 3), 0);

  const isSafeHttpUrl = (val) => /^https?:\/\//i.test(String(val || '').trim());
  const safeThumbA = isSafeHttpUrl(thumbA) ? thumbA.trim() : '';
  const safeThumbB = isSafeHttpUrl(thumbB) ? thumbB.trim() : '';

  return (
    <div>
      <form className="card" onSubmit={inspectLiveVideo} style={{ marginBottom: 20 }}>
        <h2 style={{ margin: '0 0 6px', fontSize: 16 }}>Live Video Scorecard Inspector</h2>
        <p style={{ margin: '0 0 12px', fontSize: 13, color: 'var(--text-secondary)' }}>
          Paste any YouTube video URL or ID to pull its VPH, Outlier Score, Tags, Engagement Rate, and full SEO Scorecard.
        </p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <input
            className="input"
            style={{ flex: 1, minWidth: 240 }}
            placeholder="https://www.youtube.com/watch?v=... or Video ID"
            value={videoInput}
            onChange={(e) => setVideoInput(e.target.value)}
          />
          <button className="btn btn-primary" type="submit" disabled={loading || !videoInput.trim()}>
            <Search size={15} /> {loading ? 'Analyzing...' : 'Inspect Video'}
          </button>
        </div>
      </form>

      {error && (
        <div className="alert-banner">
          <span>{error}</span>
          <button className="btn btn-sm" onClick={() => onNavigate('settings')}>
            Add API Key
          </button>
        </div>
      )}

      {scorecard && (
        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-label">Total vidIQ-Style SEO Score</div>
            <div className="stat-value" style={{ color: 'var(--accent-emerald)' }}>
              {scorecard.seo.totalSeoScore}/100
            </div>
            <div className="stat-sub">
              Actionable {scorecard.seo.actionableScore}/50 + Perf {scorecard.seo.performanceScore}/50
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Views Per Hour (VPH)</div>
            <div className="stat-value">{scorecard.video.vph.toLocaleString()}</div>
            <div className="stat-sub">{scorecard.video.views.toLocaleString()} total views</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Outlier Score</div>
            <div className="stat-value">{scorecard.video.outlierScore}x</div>
            <div className="stat-sub">vs channel recent average</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Engagement Rate</div>
            <div className="stat-value">{scorecard.video.engagementRate}%</div>
            <div className="stat-sub">
              {scorecard.video.likes.toLocaleString()} likes · {scorecard.video.comments.toLocaleString()} comments
            </div>
          </div>
        </div>
      )}

      <div className="grid-2" style={{ marginBottom: 20 }}>
        <div className="card">
          <h3 style={{ margin: '0 0 12px', fontSize: 15 }}>Real-Time Upload Metadata Optimizer</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div>
              <label style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
                Video Title ({draftTitle.length} chars)
              </label>
              <input className="input" value={draftTitle} onChange={(e) => setDraftTitle(e.target.value)} />
            </div>
            <div>
              <label style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
                Description ({draftDesc.length} chars)
              </label>
              <textarea className="textarea" rows={5} value={draftDesc} onChange={(e) => setDraftDesc(e.target.value)} />
            </div>
            <div>
              <label style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
                Tags (comma-separated · {tagChars}/500 chars)
              </label>
              <textarea className="textarea" rows={3} value={draftTags} onChange={(e) => setDraftTags(e.target.value)} />
            </div>
          </div>
        </div>

        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ margin: 0, fontSize: 15 }}>Actionable SEO Checklist</h3>
            <span className="badge badge-emerald mono">{actionableScore}/50 pts</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {checks.map((c) => (
              <div
                key={c.label}
                className="card-elevated"
                style={{ padding: '10px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                  {c.ok ? (
                    <CheckCircle2 size={16} color="var(--accent-emerald)" />
                  ) : (
                    <AlertCircle size={16} color="var(--accent-amber)" />
                  )}
                  <span>{c.label}</span>
                </div>
                <span className="mono" style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  {c.meta}
                </span>
              </div>
            ))}
          </div>
          <div className="card-elevated" style={{ marginTop: 'auto' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 600, marginBottom: 6 }}>
              <Clock size={14} color="var(--accent-cyan)" /> Best Time to Post Window
            </div>
            <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-secondary)' }}>
              Peak audience overlap: <strong>Thu–Sun, 5:30 PM – 8:30 PM IST</strong> (publish 2 hours prior for YouTube search & browse indexing).
            </p>
          </div>
        </div>
      </div>

      <div className="card">
        <h3 style={{ margin: '0 0 12px', fontSize: 15 }}>Thumbnail A/B Feed Previewer</h3>
        <div className="grid-2">
          <div>
            <label style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'block', marginBottom: 6 }}>
              Thumbnail A Image URL
            </label>
            <input
              className="input"
              placeholder="Paste Thumbnail A URL (https://...)"
              value={thumbA}
              onChange={(e) => setThumbA(e.target.value)}
            />
            <div className="card-elevated" style={{ marginTop: 10 }}>
              {safeThumbA ? (
                <img src={safeThumbA} alt="Variant A" style={{ width: '100%', aspectRatio: '16/9', objectFit: 'cover', borderRadius: 8 }} />
              ) : (
                <div style={{ aspectRatio: '16/9', display: 'grid', placeItems: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
                  Variant A Preview (16:9)
                </div>
              )}
              <div style={{ marginTop: 8, fontWeight: 600, fontSize: 13.5 }}>{draftTitle}</div>
            </div>
          </div>
          <div>
            <label style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'block', marginBottom: 6 }}>
              Thumbnail B Image URL
            </label>
            <input
              className="input"
              placeholder="Paste Thumbnail B URL (https://...)"
              value={thumbB}
              onChange={(e) => setThumbB(e.target.value)}
            />
            <div className="card-elevated" style={{ marginTop: 10 }}>
              {safeThumbB ? (
                <img src={safeThumbB} alt="Variant B" style={{ width: '100%', aspectRatio: '16/9', objectFit: 'cover', borderRadius: 8 }} />
              ) : (
                <div style={{ aspectRatio: '16/9', display: 'grid', placeItems: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
                  Variant B Preview (16:9)
                </div>
              )}
              <div style={{ marginTop: 8, fontWeight: 600, fontSize: 13.5 }}>{draftTitle}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
