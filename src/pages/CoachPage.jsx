import React, { useState, useEffect } from 'react';
import { Send, Sparkles, Trash2 } from 'lucide-react';
import { getAuthHeader } from '../firebase';

const PRESET_PROMPTS = [
  'Give me 5 high-CTR video ideas tailored to my niche',
  'Review my channel positioning and tell me what to double down on',
  'Write 3 viral 15-second hooks for my next YouTube & Instagram video',
  'How do I turn 1 long-form tutorial into 5 engaging Reels/Shorts?',
];

export default function CoachPage({
  messages,
  config,
  competitors,
  prefillPrompt,
  onClearPrefill,
  onSaveMessage,
  onClearHistory,
}) {
  const [input, setInput] = useState('');
  const [mode, setMode] = useState('regular');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (prefillPrompt) {
      setInput(prefillPrompt);
      onClearPrefill();
    }
  }, [prefillPrompt, onClearPrefill]);

  const sendPrompt = async (textOverride) => {
    const prompt = (textOverride ?? input).trim();
    if (!prompt || loading) return;
    setInput('');
    setError('');
    setLoading(true);
    try {
      await onSaveMessage({ sessionId: 'default', role: 'user', mode, content: prompt });
      const headers = { 'Content-Type': 'application/json', ...(await getAuthHeader()) };
      const res = await fetch('/api/ai/coach', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          prompt,
          mode,
          geminiApiKey: config?.geminiApiKey,
          context: {
            youtubeChannelTitle: config?.youtubeChannelTitle,
            nicheTopics: config?.nicheTopics,
            instagramHandle: config?.instagramHandle,
            trackedCompetitors: competitors.slice(0, 5).map((c) => `${c.title} (${c.subscribers} subs)`),
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Coach response failed');
      await onSaveMessage({ sessionId: 'default', role: 'assistant', mode, content: data.reply });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 16 }}>Unlimited AI Creator Coach</h2>
          <p style={{ margin: '2px 0 0', fontSize: 12.5, color: 'var(--text-secondary)' }}>
            {config?.geminiApiKey
              ? 'Live Gemini 2.5 Flash connected — unlimited messages, zero credit deductions.'
              : 'Built-in Strategy Mode active (add a free Gemini API key in Settings for live generative AI).'}
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <select className="select" style={{ width: 'auto' }} value={mode} onChange={(e) => setMode(e.target.value)}>
            <option value="regular">Regular Mode</option>
            <option value="deep">Deep Thinking Mode</option>
            <option value="max">Max Strategy Mode</option>
          </select>
          {messages.length > 0 && (
            <button className="btn btn-ghost btn-sm" onClick={onClearHistory}>
              <Trash2 size={14} /> Clear Chat
            </button>
          )}
        </div>
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {PRESET_PROMPTS.map((p) => (
          <button key={p} className="btn btn-sm" onClick={() => sendPrompt(p)}>
            <Sparkles size={13} /> {p}
          </button>
        ))}
      </div>

      {error && <div className="alert-banner alert-error">{error}</div>}

      <div className="card" style={{ minHeight: 340, maxHeight: 520, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 12 }}>
        {messages.length === 0 ? (
          <div style={{ margin: 'auto', textAlign: 'center', color: 'var(--text-secondary)', maxWidth: 460 }}>
            <Sparkles size={26} color="var(--accent-emerald)" style={{ marginBottom: 8 }} />
            <p style={{ margin: 0, fontSize: 14 }}>
              Ask anything in English or Hinglish about YouTube SEO, hooks, titles, thumbnails, or Instagram Reels growth.
            </p>
          </div>
        ) : (
          messages.map((m) => (
            <div
              key={m.id}
              className="card-elevated"
              style={{
                alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
                maxWidth: '85%',
                borderColor: m.role === 'user' ? 'rgba(16, 185, 129, 0.35)' : 'var(--border-subtle)',
              }}
            >
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4, textTransform: 'uppercase' }}>
                {m.role === 'user' ? 'You' : `AI Coach · ${m.mode}`}
              </div>
              <div style={{ whiteSpace: 'pre-wrap', fontSize: 13.5 }}>{m.content}</div>
            </div>
          ))
        )}
      </div>

      <form
        className="card"
        onSubmit={(e) => {
          e.preventDefault();
          sendPrompt();
        }}
        style={{ display: 'flex', gap: 10 }}
      >
        <input
          className="input"
          placeholder="Ask AI Coach (e.g., Mere tech channel ke liye 5 viral title ideas do)..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
        />
        <button className="btn btn-primary" type="submit" disabled={loading || !input.trim()}>
          <Send size={15} /> {loading ? 'Thinking...' : 'Send'}
        </button>
      </form>
    </div>
  );
}
