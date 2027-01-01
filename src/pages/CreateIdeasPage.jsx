import React, { useState } from 'react';
import { Lightbulb, Sparkles, Check, X, Trash2, Plus } from 'lucide-react';
import { getAuthHeader } from '../firebase';

function predBadge(pred) {
  if (pred === 'Very High') return 'badge-emerald';
  if (pred === 'High') return 'badge-cyan';
  if (pred === 'Medium') return 'badge-amber';
  return 'badge-neutral';
}

export default function CreateIdeasPage({
  ideas,
  config,
  onSaveIdea,
  onUpdateIdea,
  onDeleteIdea,
  onAskCoach,
  busy,
}) {
  const [tab, setTab] = useState('saved');
  const [topicInput, setTopicInput] = useState('');
  const [title, setTitle] = useState('');
  const [hook, setHook] = useState('');
  const [outline, setOutline] = useState('');
  const [tags, setTags] = useState('');
  const [thumbnailPrompt, setThumbnailPrompt] = useState('');
  const [generating, setGenerating] = useState(false);

  const filtered = ideas.filter((i) => (tab === 'all' ? true : i.status === tab));

  const generateIdeaFromTopic = async () => {
    const t = topicInput.trim();
    if (!t) return;
    setGenerating(true);
    try {
      const headers = { 'Content-Type': 'application/json', ...(await getAuthHeader()) };
      const res = await fetch('/api/ai/coach', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          mode: 'deep',
          geminiApiKey: config?.geminiApiKey,
          context: { nicheTopics: config?.nicheTopics, youtubeChannelTitle: config?.youtubeChannelTitle },
          prompt: `Create a high-CTR YouTube Video Blueprint for the topic "${t}". Include: 1 punchy title (under 58 chars), a 1-sentence 15-second hook, a 5-step script outline, 6 comma-separated tags, and a thumbnail visual concept.`,
        }),
      });
      const data = await res.json();
      setTitle(`${t}: The Complete 2027 Breakdown`);
      setHook(`Open with the biggest mistake creators make with ${t} and show the exact fix in 15 seconds.`);
      setOutline(data.reply || `1. Hook\n2. Problem\n3. Walkthrough\n4. Results\n5. Next step`);
      setTags(`${t.toLowerCase()}, youtube growth, creator workflow, tutorial`);
      setThumbnailPrompt(`Bold high-contrast foreground subject with 2-word curiosity text for "${t}"`);
    } finally {
      setGenerating(false);
    }
  };

  const handleSaveBlueprint = async (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    await onSaveIdea({
      title: title.trim(),
      viewPrediction: 'High',
      status: 'blueprint',
      topic: topicInput.trim() || 'General',
      hook: hook.trim(),
      outline: outline.trim(),
      tags: tags.trim(),
      thumbnailPrompt: thumbnailPrompt.trim(),
      source: 'Blueprint Builder',
    });
    setTitle('');
    setHook('');
    setOutline('');
    setTags('');
    setThumbnailPrompt('');
    setTopicInput('');
  };

  return (
    <div>
      <div className="card" style={{ marginBottom: 20 }}>
        <h2 style={{ margin: '0 0 6px', fontSize: 16 }}>Create & Video Blueprint Builder</h2>
        <p style={{ margin: '0 0 12px', fontSize: 13, color: 'var(--text-secondary)' }}>
          Generate unlimited Daily Ideas and turn any spark into a full Video Blueprint (Hook, Outline, Tags, Thumbnail).
        </p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
          <input
            className="input"
            style={{ flex: 1, minWidth: 220 }}
            placeholder="Start from your idea or topic (e.g., Instagram Reels algorithm 2027)..."
            value={topicInput}
            onChange={(e) => setTopicInput(e.target.value)}
          />
          <button
            type="button"
            className="btn btn-primary"
            onClick={generateIdeaFromTopic}
            disabled={generating || !topicInput.trim()}
          >
            <Sparkles size={15} /> {generating ? 'Drafting Blueprint...' : 'Draft Blueprint'}
          </button>
        </div>

        <form onSubmit={handleSaveBlueprint} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="grid-2">
            <input
              className="input"
              placeholder="Video Title (required)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <input
              className="input"
              placeholder="Thumbnail Concept"
              value={thumbnailPrompt}
              onChange={(e) => setThumbnailPrompt(e.target.value)}
            />
          </div>
          <input
            className="input"
            placeholder="Opening 15-second Hook"
            value={hook}
            onChange={(e) => setHook(e.target.value)}
          />
          <textarea
            className="textarea"
            rows={4}
            placeholder="Script Outline & Talking Points"
            value={outline}
            onChange={(e) => setOutline(e.target.value)}
          />
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <input
              className="input"
              style={{ flex: 1 }}
              placeholder="Comma-separated Tags"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
            />
            <button className="btn btn-primary" type="submit" disabled={busy || !title.trim()}>
              <Plus size={15} /> Save Blueprint
            </button>
          </div>
        </form>
      </div>

      <div className="tabs">
        {[
          { id: 'saved', label: `Daily Ideas (${ideas.filter((i) => i.status === 'saved').length})` },
          { id: 'blueprint', label: `Blueprints (${ideas.filter((i) => i.status === 'blueprint').length})` },
          { id: 'dismissed', label: 'Dismissed' },
          { id: 'all', label: `All (${ideas.length})` },
        ].map((t) => (
          <button key={t.id} className={`tab-btn ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>

      <div className="grid-2">
        {filtered.map((idea) => (
          <div key={idea.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <span className={`badge ${predBadge(idea.viewPrediction)}`}>
                <Lightbulb size={12} /> {idea.viewPrediction} Prediction
              </span>
              <span className="badge badge-neutral">{idea.source || 'Idea'}</span>
            </div>
            <h3 style={{ margin: 0, fontSize: 15.5 }}>{idea.title}</h3>
            {idea.hook && (
              <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)' }}>
                <strong>Hook:</strong> {idea.hook}
              </p>
            )}
            {idea.outline && (
              <pre
                style={{
                  margin: 0,
                  padding: 10,
                  borderRadius: 8,
                  background: 'var(--bg-base)',
                  border: '1px solid var(--border-subtle)',
                  fontSize: 12,
                  whiteSpace: 'pre-wrap',
                  color: 'var(--text-secondary)',
                }}
              >
                {idea.outline}
              </pre>
            )}
            {idea.tags && (
              <div style={{ fontSize: 12, color: 'var(--accent-cyan)' }} className="mono">
                Tags: {idea.tags}
              </div>
            )}
            <div style={{ display: 'flex', gap: 8, marginTop: 'auto', flexWrap: 'wrap' }}>
              {idea.status !== 'blueprint' && (
                <button className="btn btn-primary btn-sm" onClick={() => onUpdateIdea(idea.id, { status: 'blueprint' })}>
                  <Check size={14} /> Promote to Blueprint
                </button>
              )}
              <button
                className="btn btn-sm"
                onClick={() => onAskCoach(`Expand this idea into a full retention script and 5 A/B titles: "${idea.title}"`)}
              >
                <Sparkles size={14} /> Script with AI
              </button>
              {idea.status !== 'dismissed' ? (
                <button className="btn btn-ghost btn-sm" onClick={() => onUpdateIdea(idea.id, { status: 'dismissed' })}>
                  <X size={14} /> Dismiss
                </button>
              ) : (
                <button className="btn btn-ghost btn-sm" onClick={() => onDeleteIdea(idea.id)}>
                  <Trash2 size={14} /> Delete
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
