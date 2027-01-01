import React, { useState } from 'react';
import { BarChart3, UserPlus, Trash2, RefreshCw } from 'lucide-react';
import { getAuthHeader } from '../firebase';

export default function AuditCompetitorsPage({
  youtubeApiKey,
  defaultChannelId,
  competitors,
  onSaveCompetitor,
  onDeleteCompetitor,
  onNavigate,
}) {
  const [channelInput, setChannelInput] = useState(defaultChannelId || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [auditData, setAuditData] = useState(null);

  const [manualHandle, setManualHandle] = useState('');
  const [manualTitle, setManualTitle] = useState('');
  const [manualSubs, setManualSubs] = useState('');
  const [manualViews, setManualViews] = useState('');
  const [manualPlatform, setManualPlatform] = useState('youtube');

  const runChannelAudit = async (e, overrideInput) => {
    if (e) e.preventDefault();
    const target = (overrideInput ?? channelInput).trim();
    if (!target) return;
    setLoading(true);
    setError('');
    try {
      const headers = { 'Content-Type': 'application/json', ...(await getAuthHeader()) };
      const res = await fetch('/api/youtube/channel', {
        method: 'POST',
        headers,
        body: JSON.stringify({ channelInput: target, youtubeApiKey }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Channel audit failed');
      setAuditData(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleTrackAuditedChannel = async () => {
    if (!auditData?.channel) return;
    const ch = auditData.channel;
    await onSaveCompetitor({
      platform: 'youtube',
      channelId: ch.channelId,
      handle: ch.handle,
      title: ch.title,
      thumbnailUrl: ch.thumbnailUrl || '',
      subscribers: Number(ch.subscribers || 0),
      totalViews: Number(ch.totalViews || 0),
      videoCount: Number(ch.videoCount || 0),
      avgViews: Number(ch.avgViews || 0),
      latestVph: Number(ch.latestVph || 0),
    });
  };

  const handleAddManual = async (e) => {
    e.preventDefault();
    if (!manualHandle.trim() || !manualTitle.trim()) return;
    await onSaveCompetitor({
      platform: manualPlatform,
      channelId: `${manualPlatform}_${Date.now()}`,
      handle: manualHandle.trim(),
      title: manualTitle.trim(),
      thumbnailUrl: '',
      subscribers: Number(manualSubs || 0),
      totalViews: Number(manualViews || 0),
      videoCount: 0,
      avgViews: 0,
      latestVph: 0,
    });
    setManualHandle('');
    setManualTitle('');
    setManualSubs('');
    setManualViews('');
  };

  return (
    <div>
      <form className="card" onSubmit={runChannelAudit} style={{ marginBottom: 20 }}>
        <h2 style={{ margin: '0 0 6px', fontSize: 16 }}>Channel Audit & Live Competitor Inspector</h2>
        <p style={{ margin: '0 0 12px', fontSize: 13, color: 'var(--text-secondary)' }}>
          Audit your own channel or any competitor via <span className="mono">@handle</span>, channel ID, or URL. Zero competitor caps.
        </p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <input
            className="input"
            style={{ flex: 1, minWidth: 230 }}
            placeholder="@handle, UC... Channel ID, or youtube.com/@channel"
            value={channelInput}
            onChange={(e) => setChannelInput(e.target.value)}
          />
          <button className="btn btn-primary" type="submit" disabled={loading || !channelInput.trim()}>
            <BarChart3 size={15} /> {loading ? 'Auditing...' : 'Run Channel Audit'}
          </button>
        </div>
      </form>

      {error && (
        <div className="alert-banner">
          <span>{error}</span>
          <button className="btn btn-sm" onClick={() => onNavigate('settings')}>
            Configure API Key
          </button>
        </div>
      )}

      {auditData && (
        <div className="card" style={{ marginBottom: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
            <div>
              <h3 style={{ margin: 0, fontSize: 17 }}>{auditData.channel.title}</h3>
              <p style={{ margin: '2px 0 0', fontSize: 12.5, color: 'var(--text-secondary)' }}>
                {auditData.channel.handle} · {auditData.channel.subscribers.toLocaleString()} subs ·{' '}
                {auditData.channel.totalViews.toLocaleString()} total views
              </p>
            </div>
            <button className="btn btn-primary btn-sm" onClick={handleTrackAuditedChannel}>
              <UserPlus size={14} /> Add to Tracked Competitors
            </button>
          </div>

          <div className="stats-grid" style={{ marginBottom: 16 }}>
            <div className="stat-card">
              <div className="stat-label">Avg Actionable SEO</div>
              <div className="stat-value" style={{ color: 'var(--accent-emerald)' }}>
                {auditData.auditSummary.avgSeoScore}/50
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Titles Outside 20–60 Chars</div>
              <div className="stat-value">{auditData.auditSummary.shortTitles}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Weak Descriptions (&lt;300c)</div>
              <div className="stat-value">{auditData.auditSummary.weakDescriptions}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Low Tag Coverage</div>
              <div className="stat-value">{auditData.auditSummary.lowTags}</div>
            </div>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Recent Video</th>
                  <th>Views</th>
                  <th>VPH</th>
                  <th>Engagement</th>
                  <th>SEO (50)</th>
                </tr>
              </thead>
              <tbody>
                {auditData.videos.slice(0, 12).map((v) => (
                  <tr key={v.id}>
                    <td style={{ maxWidth: 360 }}>{v.title}</td>
                    <td className="mono">{v.views.toLocaleString()}</td>
                    <td className="mono" style={{ color: 'var(--accent-emerald)' }}>
                      {v.vph}
                    </td>
                    <td className="mono">{v.engagementRate}%</td>
                    <td>
                      <span className={`badge ${v.actionableSeoScore >= 40 ? 'badge-emerald' : 'badge-amber'}`}>
                        {v.actionableSeoScore}/50
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="card" style={{ marginBottom: 20 }}>
        <h3 style={{ margin: '0 0 12px', fontSize: 15 }}>Tracked Competitors ({competitors.length} — Unlimited)</h3>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Platform</th>
                <th>Channel / Handle</th>
                <th>Subscribers</th>
                <th>Total Views</th>
                <th>Avg Views</th>
                <th>Latest VPH</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {competitors.map((c) => (
                <tr key={c.id}>
                  <td>
                    <span className={`badge ${c.platform === 'instagram' ? 'badge-rose' : 'badge-blue'}`}>
                      {c.platform}
                    </span>
                  </td>
                  <td>
                    <strong>{c.title}</strong>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{c.handle}</div>
                  </td>
                  <td className="mono">{Number(c.subscribers || 0).toLocaleString()}</td>
                  <td className="mono">{Number(c.totalViews || 0).toLocaleString()}</td>
                  <td className="mono">{Number(c.avgViews || 0).toLocaleString()}</td>
                  <td className="mono" style={{ color: 'var(--accent-emerald)' }}>
                    {Number(c.latestVph || 0).toLocaleString()}
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 6 }}>
                      {c.platform === 'youtube' && (
                        <button
                          className="btn btn-sm"
                          onClick={() => runChannelAudit(null, c.channelId.startsWith('UC') ? c.channelId : c.handle)}
                        >
                          <RefreshCw size={13} />
                        </button>
                      )}
                      <button className="btn btn-ghost btn-sm" onClick={() => onDeleteCompetitor(c.id)}>
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <form className="card" onSubmit={handleAddManual}>
        <h3 style={{ margin: '0 0 12px', fontSize: 15 }}>Quick-Add YouTube or Instagram Competitor</h3>
        <div className="grid-2" style={{ marginBottom: 10 }}>
          <select className="select" value={manualPlatform} onChange={(e) => setManualPlatform(e.target.value)}>
            <option value="youtube">YouTube</option>
            <option value="instagram">Instagram</option>
          </select>
          <input
            className="input"
            placeholder="Handle (e.g., @MrBeast or @creator)"
            value={manualHandle}
            onChange={(e) => setManualHandle(e.target.value)}
          />
          <input
            className="input"
            placeholder="Channel / Account Name"
            value={manualTitle}
            onChange={(e) => setManualTitle(e.target.value)}
          />
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              className="input"
              type="number"
              placeholder="Subscribers / Followers"
              value={manualSubs}
              onChange={(e) => setManualSubs(e.target.value)}
            />
            <input
              className="input"
              type="number"
              placeholder="Total Views"
              value={manualViews}
              onChange={(e) => setManualViews(e.target.value)}
            />
          </div>
        </div>
        <button className="btn btn-primary" type="submit" disabled={!manualHandle.trim() || !manualTitle.trim()}>
          <UserPlus size={15} /> Save Competitor
        </button>
      </form>
    </div>
  );
}
