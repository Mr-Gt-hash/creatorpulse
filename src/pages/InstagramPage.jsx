import React, { useState } from 'react';
import { Instagram, Scissors, Sparkles, Plus, Trash2 } from 'lucide-react';
import { getAuthHeader } from '../firebase';

export default function InstagramPage({ config, plans, onSavePlan, onDeletePlan }) {
  const [title, setTitle] = useState('');
  const [sourceVideoUrl, setSourceVideoUrl] = useState('');
  const [hook, setHook] = useState('Stop making this 1 mistake in your Reels intro...');
  const [caption, setCaption] = useState(
    'Save this workflow for your next upload!\n\nDrop a comment if you want the full checklist.\n\n#reelsgrowth #contentcreator'
  );
  const [topic, setTopic] = useState('creator workflow');
  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(false);

  const analyzeReel = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const headers = { 'Content-Type': 'application/json', ...(await getAuthHeader()) };
      const res = await fetch('/api/instagram/analyze', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          instagramAccessToken: config?.instagramAccessToken,
          hook,
          caption,
          topic,
        }),
      });
      const data = await res.json();
      setAnalysis(data);
    } finally {
      setLoading(false);
    }
  };

  const handleSavePlan = async () => {
    await onSavePlan({
      title: title.trim() || `${topic} — Short/Reel Plan`,
      platform: 'instagram',
      sourceVideoUrl: sourceVideoUrl.trim(),
      hook: hook.trim(),
      caption: caption.trim(),
      hashtags: analysis?.suggestedHashtags || '#reelsgrowth #contentcreator',
      overallScore: analysis?.scorecard?.overallScore || 78,
      status: 'ready',
    });
    setTitle('');
    setSourceVideoUrl('');
  };

  return (
    <div>
      <div className="grid-2" style={{ marginBottom: 20 }}>
        <form className="card" onSubmit={analyzeReel} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Instagram size={18} color="var(--accent-rose)" />
            <h2 style={{ margin: 0, fontSize: 16 }}>Instagram Reels & Clipping Studio</h2>
          </div>
          <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)' }}>
            Score your Reel hook & caption on the 5-part retention framework, generate niche hashtags, and plan YouTube-to-Reels clips.
          </p>
          <input
            className="input"
            placeholder="Plan Title (e.g., 3 Hooks Clip #1)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <input
            className="input"
            placeholder="Source YouTube Video URL (optional for clipping plan)"
            value={sourceVideoUrl}
            onChange={(e) => setSourceVideoUrl(e.target.value)}
          />
          <input
            className="input"
            placeholder="Topic / Niche (for hashtag generation)"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
          />
          <div>
            <label style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
              Opening 3-Second Hook
            </label>
            <input className="input" value={hook} onChange={(e) => setHook(e.target.value)} />
          </div>
          <div>
            <label style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
              Reel Caption & Hashtags
            </label>
            <textarea className="textarea" rows={4} value={caption} onChange={(e) => setCaption(e.target.value)} />
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button className="btn btn-primary" type="submit" disabled={loading}>
              <Sparkles size={14} /> {loading ? 'Scoring Reel...' : 'Score Reel & Fetch IG Stats'}
            </button>
            <button type="button" className="btn" onClick={handleSavePlan}>
              <Plus size={14} /> Save Repurpose Plan
            </button>
          </div>
        </form>

        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ margin: 0, fontSize: 15 }}>5-Part Reel Scorecard</h3>
            {analysis?.scorecard && (
              <span className="badge badge-emerald mono">{analysis.scorecard.overallScore}/100</span>
            )}
          </div>
          {analysis?.scorecard ? (
            <>
              {analysis.scorecard.dimensions.map((d) => (
                <div key={d.name} className="card-elevated" style={{ padding: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                    <strong style={{ fontSize: 13 }}>{d.name}</strong>
                    <span className="mono" style={{ color: 'var(--accent-emerald)', fontSize: 13 }}>
                      {d.score}%
                    </span>
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{d.tip}</div>
                </div>
              ))}
              <div className="card-elevated">
                <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginBottom: 4 }}>SUGGESTED HASHTAGS</div>
                <div className="mono" style={{ fontSize: 12.5, color: 'var(--accent-cyan)' }}>
                  {analysis.suggestedHashtags}
                </div>
              </div>
            </>
          ) : (
            <div style={{ margin: 'auto', textAlign: 'center', color: 'var(--text-secondary)', fontSize: 13 }}>
              <Scissors size={24} color="var(--accent-cyan)" style={{ marginBottom: 8 }} />
              <p style={{ margin: 0 }}>
                Click <strong>Score Reel &amp; Fetch IG Stats</strong> to evaluate The Stop, The Gap, The Momentum, The Feeling, and The Reach.
              </p>
            </div>
          )}
        </div>
      </div>

      {analysis?.liveProfile && (
        <div className="card" style={{ marginBottom: 20 }}>
          <h3 style={{ margin: '0 0 8px', fontSize: 15 }}>
            Connected Instagram Profile: @{analysis.liveProfile.username} ({analysis.liveProfile.account_type})
          </h3>
          <p style={{ margin: '0 0 12px', fontSize: 13, color: 'var(--text-secondary)' }}>
            Total Media: {analysis.liveProfile.media_count}
          </p>
          <div className="grid-3">
            {(analysis.liveMedia || []).slice(0, 6).map((m) => (
              <div key={m.id} className="card-elevated">
                <div style={{ fontSize: 12, color: 'var(--accent-cyan)', marginBottom: 4 }}>{m.media_type}</div>
                <div style={{ fontSize: 13, marginBottom: 8 }}>{(m.caption || 'No caption').slice(0, 90)}</div>
                <div className="mono" style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  {m.like_count || 0} likes · {m.comments_count || 0} comments
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="card">
        <h3 style={{ margin: '0 0 12px', fontSize: 15 }}>Saved Reels &amp; Shorts Repurpose Plans ({plans.length})</h3>
        <div className="grid-2">
          {plans.map((p) => (
            <div key={p.id} className="card-elevated" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="badge badge-rose">{p.platform}</span>
                <span className="badge badge-emerald mono">Score {p.overallScore || 80}</span>
              </div>
              <strong style={{ fontSize: 14.5 }}>{p.title}</strong>
              <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                <strong>Hook:</strong> {p.hook}
              </div>
              <div className="mono" style={{ fontSize: 11.5, color: 'var(--accent-cyan)' }}>
                {p.hashtags}
              </div>
              <button className="btn btn-ghost btn-sm" style={{ alignSelf: 'flex-start' }} onClick={() => onDeletePlan(p.id)}>
                <Trash2 size={13} /> Delete
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
