import React, { useState } from 'react';
import { Search, Download, BookmarkPlus, Trash2, ExternalLink } from 'lucide-react';
import { getAuthHeader } from '../firebase';

function scoreBadgeClass(score) {
  if (score >= 70) return 'badge-emerald';
  if (score >= 45) return 'badge-amber';
  return 'badge-rose';
}

export default function KeywordsPage({ savedKeywords, onSaveKeyword, onDeleteKeyword, youtubeApiKey }) {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [tab, setTab] = useState('related');

  const handleSearch = async (e, overrideQuery) => {
    if (e) e.preventDefault();
    const q = (overrideQuery ?? query).trim();
    if (!q) return;
    if (overrideQuery) setQuery(q);
    setLoading(true);
    setError('');
    try {
      const headers = { 'Content-Type': 'application/json', ...(await getAuthHeader()) };
      const res = await fetch('/api/keywords/research', {
        method: 'POST',
        headers,
        body: JSON.stringify({ query: q, youtubeApiKey }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Keyword lookup failed');
      setResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const exportCsv = () => {
    if (!result) return;
    const rows = [
      ['Keyword', 'OverallScore', 'SearchVolume', 'Competition', 'Relevance'],
      ...activeRows.map((r) => [r.keyword, r.overallScore, r.searchVolume, r.competition, r.relatedScore]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `keywords-${result.query.replace(/\s+/g, '-')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const activeRows = result
    ? tab === 'related'
      ? result.relatedKeywords
      : tab === 'matching'
      ? result.matchingTerms
      : result.questions
    : [];

  return (
    <div>
      <form className="card" onSubmit={handleSearch} style={{ marginBottom: 20 }}>
        <h2 style={{ margin: '0 0 6px', fontSize: 16 }}>Unlimited YouTube Keyword Research</h2>
        <p style={{ margin: '0 0 14px', fontSize: 13, color: 'var(--text-secondary)' }}>
          Pulls live YouTube Autocomplete suggestions, matching phrases, viewer questions, and live search competition (with your YouTube API key).
        </p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <input
            className="input"
            style={{ flex: 1, minWidth: 220 }}
            placeholder="Enter a topic or keyword (e.g., youtube seo 2027, ai video editing)..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button className="btn btn-primary" type="submit" disabled={loading || !query.trim()}>
            <Search size={15} /> {loading ? 'Scanning...' : 'Research Keyword'}
          </button>
        </div>
      </form>

      {error && <div className="alert-banner alert-error">{error}</div>}

      {result && (
        <>
          <div className="stats-grid">
            <div className="stat-card">
              <div className="stat-label">Overall Opportunity Score</div>
              <div className="stat-value" style={{ color: 'var(--accent-emerald)' }}>
                {result.overallScore}/100
              </div>
              <div className="stat-sub">
                {result.mode === 'live_youtube_api' ? 'Live YouTube API Competition' : 'Autocomplete Signal Estimate'}
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Search Demand Signal</div>
              <div className="stat-value">{result.searchVolumeScore}</div>
              <div className="stat-sub">Out of 100</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Competition Index</div>
              <div className="stat-value">{result.competitionScore}</div>
              <div className="stat-sub">{result.competitionScore < 40 ? 'Low competition' : result.competitionScore < 65 ? 'Medium competition' : 'High competition'}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Avg Top-12 Video Views</div>
              <div className="stat-value">
                {result.avgTopViews !== null ? result.avgTopViews.toLocaleString() : 'API Key Needed'}
              </div>
              <div className="stat-sub">
                <button
                  type="button"
                  className="btn btn-sm"
                  style={{ marginTop: 4 }}
                  onClick={() =>
                    onSaveKeyword({
                      keyword: result.query,
                      overallScore: result.overallScore,
                      searchVolume: result.searchVolumeScore,
                      competition: result.competitionScore,
                      category: 'Research',
                    })
                  }
                >
                  <BookmarkPlus size={13} /> Save Keyword
                </button>
              </div>
            </div>
          </div>

          <div className="card" style={{ marginBottom: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <div className="tabs" style={{ marginBottom: 0, borderBottom: 'none', paddingBottom: 0 }}>
                <button className={`tab-btn ${tab === 'related' ? 'active' : ''}`} onClick={() => setTab('related')}>
                  Related Keywords ({result.relatedKeywords.length})
                </button>
                <button className={`tab-btn ${tab === 'matching' ? 'active' : ''}`} onClick={() => setTab('matching')}>
                  Matching Terms ({result.matchingTerms.length})
                </button>
                <button className={`tab-btn ${tab === 'questions' ? 'active' : ''}`} onClick={() => setTab('questions')}>
                  Questions ({result.questions.length})
                </button>
              </div>
              <button className="btn btn-sm" onClick={exportCsv}>
                <Download size={14} /> Export CSV
              </button>
            </div>

            <div className="table-wrap" style={{ marginTop: 14 }}>
              <table>
                <thead>
                  <tr>
                    <th>Keyword</th>
                    <th>Overall Score</th>
                    <th>Volume</th>
                    <th>Competition</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {activeRows.map((row) => (
                    <tr key={row.keyword}>
                      <td style={{ fontWeight: 500 }}>{row.keyword}</td>
                      <td>
                        <span className={`badge ${scoreBadgeClass(row.overallScore)}`}>{row.overallScore}</span>
                      </td>
                      <td className="mono">{row.searchVolume}</td>
                      <td className="mono">{row.competition}</td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button
                            className="btn btn-sm"
                            onClick={() => handleSearch(null, row.keyword)}
                          >
                            Explore
                          </button>
                          <button
                            className="btn btn-sm"
                            onClick={() =>
                              onSaveKeyword({
                                keyword: row.keyword,
                                overallScore: row.overallScore,
                                searchVolume: row.searchVolume,
                                competition: row.competition,
                                category: tab,
                              })
                            }
                          >
                            <BookmarkPlus size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {result.topVideos?.length > 0 && (
            <div className="card" style={{ marginBottom: 20 }}>
              <h3 style={{ margin: '0 0 12px', fontSize: 15 }}>Top Competing Videos for "{result.query}"</h3>
              <div className="grid-3">
                {result.topVideos.slice(0, 6).map((v) => (
                  <div key={v.id} className="card-elevated" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {v.thumbnail && (
                      <img
                        src={v.thumbnail}
                        alt={v.title}
                        style={{ width: '100%', aspectRatio: '16/9', objectFit: 'cover', borderRadius: 8 }}
                      />
                    )}
                    <div style={{ fontSize: 13.5, fontWeight: 600 }}>{v.title}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{v.channelTitle}</div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }} className="mono">
                      <span>{v.views.toLocaleString()} views</span>
                      <span style={{ color: 'var(--accent-emerald)' }}>{v.vph} VPH</span>
                    </div>
                    <a
                      href={`https://youtube.com/watch?v=${v.id}`}
                      target="_blank"
                      rel="noreferrer"
                      className="btn btn-sm"
                    >
                      Open Video <ExternalLink size={12} />
                    </a>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      <div className="card">
        <h3 style={{ margin: '0 0 12px', fontSize: 15 }}>Saved Keywords ({savedKeywords.length})</h3>
        {savedKeywords.length === 0 ? (
          <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)' }}>
            No saved keywords yet. Search any topic above and bookmark high-opportunity terms.
          </p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Keyword</th>
                  <th>Score</th>
                  <th>Volume</th>
                  <th>Competition</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {savedKeywords.map((kw) => (
                  <tr key={kw.id}>
                    <td style={{ fontWeight: 500 }}>{kw.keyword}</td>
                    <td>
                      <span className={`badge ${scoreBadgeClass(kw.overallScore)}`}>{kw.overallScore}</span>
                    </td>
                    <td className="mono">{kw.searchVolume}</td>
                    <td className="mono">{kw.competition}</td>
                    <td>
                      <button className="btn btn-ghost btn-sm" onClick={() => onDeleteKeyword(kw.id)}>
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
