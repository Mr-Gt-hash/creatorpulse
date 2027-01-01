import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const firebaseConfig = JSON.parse(
  fs.readFileSync(path.join(__dirname, 'firebase-applet-config.json'), 'utf8')
);

const adminApp = getApps().length
  ? getApps()[0]
  : initializeApp({ projectId: firebaseConfig.projectId });
const adminAuth = getAuth(adminApp);
const adminDb = getFirestore(adminApp, firebaseConfig.firestoreDatabaseId);

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

const ALLOWED_ORIGINS = new Set([
  'https://creatorpulse-550466165762.asia-southeast1.run.app',
  'https://creatorpulse-hxnps2aa7a-as.a.run.app',
  'http://localhost:8080',
  'http://localhost:5173',
]);

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  res.setHeader('Content-Security-Policy', "object-src 'none'; base-uri 'self'; frame-ancestors 'none';");
  next();
});

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || ALLOWED_ORIGINS.has(origin)) {
        callback(null, true);
      } else {
        callback(new Error('Origin not allowed by CORS'));
      }
    },
  })
);
app.use(express.json({ limit: '512kb' }));

const rateBuckets = new Map();
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQ = 60;

function apiRateLimiter(req, res, next) {
  if (req.path === '/health') return next();
  const key = req.ip || 'unknown';
  const now = Date.now();
  let bucket = rateBuckets.get(key);
  if (!bucket || now - bucket.start >= RATE_WINDOW_MS) {
    bucket = { start: now, count: 0 };
  }
  bucket.count += 1;
  rateBuckets.set(key, bucket);
  if (rateBuckets.size > 2000) {
    for (const [k, v] of rateBuckets.entries()) {
      if (now - v.start >= RATE_WINDOW_MS) rateBuckets.delete(k);
    }
  }
  if (bucket.count > RATE_MAX_REQ) {
    const retryAfter = Math.ceil((RATE_WINDOW_MS - (now - bucket.start)) / 1000);
    res.setHeader('Retry-After', String(Math.max(1, retryAfter)));
    return res.status(429).json({ error: 'Too many requests. Please wait a minute and retry.' });
  }
  return next();
}

app.use('/api', apiRateLimiter);

function sanitizeErrorMessage(err, fallback = 'Request failed.') {
  const raw = err instanceof Error ? err.message : String(err || fallback);
  return raw
    .replace(/([?&](?:key|access_token|token)=)[^&\s]+/gi, '$1[REDACTED]')
    .slice(0, 300);
}

async function getCallerAuth(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  if (!token) return null;
  try {
    return await adminAuth.verifyIdToken(token);
  } catch {
    return null;
  }
}

async function getUserConfig(uid) {
  if (!uid) return null;
  try {
    const snap = await adminDb.collection('creatorConfigs').doc(uid).get();
    return snap.exists ? snap.data() : null;
  } catch {
    return null;
  }
}

function extractVideoId(input = '') {
  const trimmed = String(input).trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
  try {
    const u = new URL(trimmed);
    if (u.hostname.includes('youtu.be')) {
      return u.pathname.replace('/', '').slice(0, 11);
    }
    if (u.searchParams.get('v')) {
      return u.searchParams.get('v').slice(0, 11);
    }
    const parts = u.pathname.split('/').filter(Boolean);
    const idx = parts.findIndex((p) => p === 'shorts' || p === 'embed' || p === 'live');
    if (idx !== -1 && parts[idx + 1]) return parts[idx + 1].slice(0, 11);
  } catch {
    // ignore URL parse error
  }
  return '';
}

function computeSeoAnalysis({ title = '', description = '', tags = [], thumbnails = {} }) {
  const titleLen = title.length;
  const descLen = description.length;
  const tagList = Array.isArray(tags) ? tags : [];
  const tagChars = tagList.join(',').length;

  const titleWords = title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2);
  const descLower = description.toLowerCase();
  const tagsLower = tagList.join(' ').toLowerCase();

  const tripleKeywords = [...new Set(titleWords)].filter(
    (w) => descLower.includes(w) && tagsLower.includes(w)
  );

  const checks = [
    {
      id: 'title_length',
      label: 'Title length (20–60 chars optimal)',
      passed: titleLen >= 20 && titleLen <= 60,
      detail: `${titleLen} characters`,
      points: titleLen >= 20 && titleLen <= 60 ? 10 : titleLen >= 10 ? 5 : 0,
      maxPoints: 10,
    },
    {
      id: 'desc_length',
      label: 'Description depth (>300 chars)',
      passed: descLen >= 300,
      detail: `${descLen} characters`,
      points: descLen >= 300 ? 10 : descLen >= 120 ? 5 : 0,
      maxPoints: 10,
    },
    {
      id: 'tag_count',
      label: 'Tag count (at least 5 tags)',
      passed: tagList.length >= 5,
      detail: `${tagList.length} tags`,
      points: tagList.length >= 5 ? 10 : Math.min(8, tagList.length * 2),
      maxPoints: 10,
    },
    {
      id: 'tag_volume',
      label: 'Tag coverage (>200 total chars)',
      passed: tagChars >= 200,
      detail: `${tagChars} / 500 chars`,
      points: tagChars >= 200 ? 10 : Math.round(Math.min(9, (tagChars / 200) * 10)),
      maxPoints: 10,
    },
    {
      id: 'triple_keywords',
      label: 'Triple keywords (Title + Description + Tags)',
      passed: tripleKeywords.length >= 2,
      detail: tripleKeywords.length ? tripleKeywords.slice(0, 5).join(', ') : 'None matched',
      points: tripleKeywords.length >= 2 ? 10 : tripleKeywords.length * 5,
      maxPoints: 10,
    },
  ];

  const actionableScore = checks.reduce((sum, c) => sum + c.points, 0);
  const hasHighResThumb = Boolean(thumbnails?.maxres || thumbnails?.standard || thumbnails?.high);

  return {
    actionableScore, // out of 50
    checks,
    tripleKeywords,
    hasHighResThumb,
    titleLen,
    descLen,
    tagChars,
    tagCount: tagList.length,
  };
}

async function fetchYoutubeAutocomplete(query) {
  const fetchSuggestions = async (q) => {
    const url = `https://suggestqueries.google.com/complete/search?client=firefox&ds=yt&q=${encodeURIComponent(q)}`;
    const res = await fetch(url, { headers: { 'User-Agent': 'CreatorPulse/1.0' } });
    if (!res.ok) return [];
    const json = await res.json();
    return Array.isArray(json?.[1]) ? json[1] : [];
  };

  const [base, howTo, best, vsTerms] = await Promise.all([
    fetchSuggestions(query),
    fetchSuggestions(`how to ${query}`),
    fetchSuggestions(`best ${query}`),
    fetchSuggestions(`${query} vs`),
  ]);

  const related = [...new Set([...base])].slice(0, 15);
  const matching = [...new Set([...base, ...best, ...vsTerms])]
    .filter((k) => k.toLowerCase().includes(query.toLowerCase()))
    .slice(0, 15);
  const questions = [...new Set([...howTo, ...(await fetchSuggestions(`why ${query}`)), ...(await fetchSuggestions(`what is ${query}`))])].slice(0, 15);

  return { related, matching, questions };
}

async function youtubeGet(endpoint, params, apiKey) {
  const url = new URL(`https://www.googleapis.com/youtube/v3/${endpoint}`);
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v));
  });
  url.searchParams.set('key', apiKey);
  const res = await fetch(url.toString());
  const data = await res.json();
  if (!res.ok) {
    const msg = data?.error?.message || `YouTube API error (${res.status})`;
    const err = new Error(msg);
    err.status = res.status;
    throw err;
  }
  return data;
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'creatorpulse', timestamp: new Date().toISOString() });
});

app.post('/api/keywords/research', async (req, res) => {
  try {
    const query = String(req.body?.query || '').trim().slice(0, 200);
    if (!query) return res.status(400).json({ error: 'Keyword query is required.' });

    const caller = await getCallerAuth(req);
    const savedCfg = caller ? await getUserConfig(caller.uid) : null;
    const ytKey = String(req.body?.youtubeApiKey || savedCfg?.youtubeApiKey || '').trim();

    const suggestions = await fetchYoutubeAutocomplete(query);

    let liveAnalysis = null;
    if (ytKey) {
      const searchData = await youtubeGet(
        'search',
        { part: 'snippet', q: query, type: 'video', maxResults: 12, order: 'relevance' },
        ytKey
      );
      const videoIds = (searchData.items || []).map((i) => i.id?.videoId).filter(Boolean);
      let videos = [];
      if (videoIds.length) {
        const videoData = await youtubeGet(
          'videos',
          { part: 'snippet,statistics,contentDetails', id: videoIds.join(',') },
          ytKey
        );
        videos = (videoData.items || []).map((v) => {
          const views = Number(v.statistics?.viewCount || 0);
          const likes = Number(v.statistics?.likeCount || 0);
          const comments = Number(v.statistics?.commentCount || 0);
          const publishedAt = new Date(v.snippet?.publishedAt || Date.now()).getTime();
          const hoursOld = Math.max(1, (Date.now() - publishedAt) / 3600000);
          return {
            id: v.id,
            title: v.snippet?.title || '',
            channelTitle: v.snippet?.channelTitle || '',
            channelId: v.snippet?.channelId || '',
            thumbnail: v.snippet?.thumbnails?.medium?.url || v.snippet?.thumbnails?.default?.url || '',
            publishedAt: v.snippet?.publishedAt,
            views,
            likes,
            comments,
            vph: Math.round(views / hoursOld),
            engagementRate: views > 0 ? Number((((likes + comments) / views) * 100).toFixed(2)) : 0,
          };
        });
      }

      const avgViews = videos.length
        ? Math.round(videos.reduce((s, v) => s + v.views, 0) / videos.length)
        : 0;
      const exactTitleMatches = videos.filter((v) =>
        v.title.toLowerCase().includes(query.toLowerCase())
      ).length;
      const competitionRaw = Math.min(
        100,
        Math.round((exactTitleMatches / Math.max(1, videos.length)) * 55 + Math.min(45, Math.log10(avgViews + 10) * 7))
      );
      const volumeEstimate = Math.min(
        100,
        Math.round(Math.min(40, suggestions.related.length * 2.5) + Math.min(60, Math.log10(avgViews + 10) * 9.5))
      );
      const overallScore = Math.max(1, Math.min(99, Math.round(volumeEstimate * 0.58 + (100 - competitionRaw) * 0.42)));

      liveAnalysis = {
        mode: 'live_youtube_api',
        overallScore,
        searchVolumeScore: volumeEstimate,
        competitionScore: competitionRaw,
        avgTopViews: avgViews,
        exactTitleMatches,
        topVideos: videos,
      };
    } else {
      const autocompleteBreadth = suggestions.related.length + suggestions.matching.length;
      const wordCount = query.split(/\s+/).filter(Boolean).length;
      const estVolume = Math.min(92, Math.max(24, autocompleteBreadth * 3 + (wordCount <= 2 ? 25 : 10)));
      const estComp = Math.min(88, Math.max(18, wordCount <= 2 ? 68 : 34));
      const overallScore = Math.round(estVolume * 0.55 + (100 - estComp) * 0.45);
      liveAnalysis = {
        mode: 'autocomplete_estimate',
        overallScore,
        searchVolumeScore: estVolume,
        competitionScore: estComp,
        avgTopViews: null,
        exactTitleMatches: null,
        topVideos: [],
      };
    }

    const scoreKeywords = (list) =>
      list.map((term, i) => {
        const words = term.split(/\s+/).length;
        const relevance = Math.max(45, 98 - i * 4);
        const comp = Math.max(15, Math.min(88, 72 - words * 8 + ((i * 7) % 15)));
        const vol = Math.max(20, Math.min(96, 86 - i * 3 - (words > 5 ? 12 : 0)));
        const overall = Math.round(vol * 0.55 + (100 - comp) * 0.45);
        return { keyword: term, relatedScore: relevance, searchVolume: vol, competition: comp, overallScore: overall };
      });

    res.json({
      query,
      ...liveAnalysis,
      relatedKeywords: scoreKeywords(suggestions.related),
      matchingTerms: scoreKeywords(suggestions.matching),
      questions: scoreKeywords(suggestions.questions),
    });
  } catch (err) {
    res.status(err.status || 500).json({ error: sanitizeErrorMessage(err, 'Keyword research failed.') });
  }
});

app.post('/api/youtube/video', async (req, res) => {
  try {
    const videoId = extractVideoId(String(req.body?.videoInput || '').slice(0, 500));
    if (!videoId) return res.status(400).json({ error: 'Valid YouTube URL or 11-character Video ID required.' });

    const caller = await getCallerAuth(req);
    const savedCfg = caller ? await getUserConfig(caller.uid) : null;
    const ytKey = String(req.body?.youtubeApiKey || savedCfg?.youtubeApiKey || '').trim();

    if (!ytKey) {
      return res.status(400).json({
        error: 'Add your free YouTube Data API v3 key in Settings to fetch live video scorecards.',
        needsApiKey: true,
      });
    }

    const videoRes = await youtubeGet(
      'videos',
      { part: 'snippet,statistics,contentDetails', id: videoId },
      ytKey
    );
    const item = videoRes.items?.[0];
    if (!item) return res.status(404).json({ error: 'Video not found on YouTube.' });

    const views = Number(item.statistics?.viewCount || 0);
    const likes = Number(item.statistics?.likeCount || 0);
    const comments = Number(item.statistics?.commentCount || 0);
    const publishedAt = new Date(item.snippet?.publishedAt || Date.now()).getTime();
    const hoursOld = Math.max(1, (Date.now() - publishedAt) / 3600000);
    const vph = Math.round(views / hoursOld);
    const engagementRate = views > 0 ? Number((((likes + comments) / views) * 100).toFixed(2)) : 0;

    // Fetch channel stats + recent uploads to compute Outlier Score
    let channelStats = null;
    let outlierScore = 1.0;
    const channelId = item.snippet?.channelId;
    if (channelId) {
      const chRes = await youtubeGet(
        'channels',
        { part: 'snippet,statistics,contentDetails', id: channelId },
        ytKey
      );
      const ch = chRes.items?.[0];
      if (ch) {
        channelStats = {
          id: ch.id,
          title: ch.snippet?.title || '',
          handle: ch.snippet?.customUrl || '',
          thumbnail: ch.snippet?.thumbnails?.default?.url || '',
          subscribers: Number(ch.statistics?.subscriberCount || 0),
          totalViews: Number(ch.statistics?.viewCount || 0),
          videoCount: Number(ch.statistics?.videoCount || 0),
        };
        const uploadsPlaylist = ch.contentDetails?.relatedPlaylists?.uploads;
        if (uploadsPlaylist) {
          const plRes = await youtubeGet(
            'playlistItems',
            { part: 'contentDetails', playlistId: uploadsPlaylist, maxResults: 12 },
            ytKey
          );
          const recentIds = (plRes.items || [])
            .map((p) => p.contentDetails?.videoId)
            .filter((id) => id && id !== videoId);
          if (recentIds.length) {
            const recentVideos = await youtubeGet('videos', { part: 'statistics', id: recentIds.join(',') }, ytKey);
            const avgRecent =
              (recentVideos.items || []).reduce((s, rv) => s + Number(rv.statistics?.viewCount || 0), 0) /
              Math.max(1, (recentVideos.items || []).length);
            if (avgRecent > 0) outlierScore = Number((views / avgRecent).toFixed(2));
          }
        }
      }
    }

    const seo = computeSeoAnalysis({
      title: item.snippet?.title || '',
      description: item.snippet?.description || '',
      tags: item.snippet?.tags || [],
      thumbnails: item.snippet?.thumbnails || {},
    });

    const perfScore = Math.min(
      50,
      Math.round(Math.min(20, engagementRate * 4) + Math.min(20, outlierScore * 8) + Math.min(10, Math.log10(vph + 1) * 3))
    );

    res.json({
      video: {
        id: item.id,
        title: item.snippet?.title || '',
        description: item.snippet?.description || '',
        tags: item.snippet?.tags || [],
        publishedAt: item.snippet?.publishedAt,
        duration: item.contentDetails?.duration || '',
        thumbnail:
          item.snippet?.thumbnails?.maxres?.url ||
          item.snippet?.thumbnails?.high?.url ||
          item.snippet?.thumbnails?.medium?.url ||
          '',
        views,
        likes,
        comments,
        vph,
        engagementRate,
        outlierScore,
      },
      channel: channelStats,
      seo: {
        ...seo,
        performanceScore: perfScore,
        totalSeoScore: Math.min(100, seo.actionableScore + perfScore),
      },
    });
  } catch (err) {
    res.status(err.status || 500).json({ error: sanitizeErrorMessage(err, 'Video analysis failed.') });
  }
});

app.post('/api/youtube/outliers', async (req, res) => {
  try {
    const query = String(req.body?.query || '').trim().slice(0, 200);
    const minViews = Number(req.body?.minViews || 0);
    const maxSubs = Number(req.body?.maxSubs || 0);
    const duration = String(req.body?.duration || 'any');

    const caller = await getCallerAuth(req);
    const savedCfg = caller ? await getUserConfig(caller.uid) : null;
    const ytKey = String(req.body?.youtubeApiKey || savedCfg?.youtubeApiKey || '').trim();

    if (!ytKey) {
      return res.status(400).json({
        error: 'Add your free YouTube Data API v3 key in Settings to scan live YouTube outliers.',
        needsApiKey: true,
      });
    }

    const searchParams = {
      part: 'snippet',
      q: query || 'creator economy productivity',
      type: 'video',
      maxResults: 18,
      order: 'viewCount',
    };
    if (duration === 'short' || duration === 'medium' || duration === 'long') {
      searchParams.videoDuration = duration;
    }

    const searchData = await youtubeGet('search', searchParams, ytKey);
    const videoIds = (searchData.items || []).map((i) => i.id?.videoId).filter(Boolean);
    if (!videoIds.length) return res.json({ outliers: [] });

    const videosRes = await youtubeGet(
      'videos',
      { part: 'snippet,statistics,contentDetails', id: videoIds.join(',') },
      ytKey
    );
    const channelIds = [...new Set((videosRes.items || []).map((v) => v.snippet?.channelId).filter(Boolean))];
    const channelsRes = channelIds.length
      ? await youtubeGet('channels', { part: 'snippet,statistics', id: channelIds.join(',') }, ytKey)
      : { items: [] };

    const chMap = new Map();
    for (const ch of channelsRes.items || []) {
      const totalViews = Number(ch.statistics?.viewCount || 0);
      const vidCount = Math.max(1, Number(ch.statistics?.videoCount || 1));
      chMap.set(ch.id, {
        title: ch.snippet?.title || '',
        handle: ch.snippet?.customUrl || '',
        subscribers: Number(ch.statistics?.subscriberCount || 0),
        avgChannelViews: Math.round(totalViews / vidCount),
      });
    }

    const outliers = (videosRes.items || [])
      .map((v) => {
        const views = Number(v.statistics?.viewCount || 0);
        const likes = Number(v.statistics?.likeCount || 0);
        const comments = Number(v.statistics?.commentCount || 0);
        const ch = chMap.get(v.snippet?.channelId) || { title: v.snippet?.channelTitle, subscribers: 0, avgChannelViews: views };
        const baseline = Math.max(500, ch.avgChannelViews);
        const outlierScore = Number((views / baseline).toFixed(1));
        const hoursOld = Math.max(1, (Date.now() - new Date(v.snippet?.publishedAt).getTime()) / 3600000);
        const vph = Math.round(views / hoursOld);
        return {
          id: v.id,
          title: v.snippet?.title || '',
          channelId: v.snippet?.channelId || '',
          channelTitle: ch.title || v.snippet?.channelTitle || '',
          subscribers: ch.subscribers,
          avgChannelViews: ch.avgChannelViews,
          thumbnail: v.snippet?.thumbnails?.medium?.url || '',
          publishedAt: v.snippet?.publishedAt,
          views,
          vph,
          engagementRate: views > 0 ? Number((((likes + comments) / views) * 100).toFixed(2)) : 0,
          outlierScore,
          tags: v.snippet?.tags || [],
        };
      })
      .filter((o) => o.views >= minViews && (maxSubs <= 0 || o.subscribers <= maxSubs))
      .sort((a, b) => b.outlierScore - a.outlierScore);

    res.json({ outliers });
  } catch (err) {
    res.status(err.status || 500).json({ error: sanitizeErrorMessage(err, 'Outlier scan failed.') });
  }
});

app.post('/api/youtube/channel', async (req, res) => {
  try {
    const input = String(req.body?.channelInput || '').trim().slice(0, 300);
    if (!input) return res.status(400).json({ error: 'Enter a YouTube channel ID, @handle, or URL.' });

    const caller = await getCallerAuth(req);
    const savedCfg = caller ? await getUserConfig(caller.uid) : null;
    const ytKey = String(req.body?.youtubeApiKey || savedCfg?.youtubeApiKey || '').trim();

    if (!ytKey) {
      return res.status(400).json({
        error: 'Add your free YouTube Data API v3 key in Settings to inspect live channels.',
        needsApiKey: true,
      });
    }

    let params = { part: 'snippet,statistics,contentDetails' };
    if (/^UC[a-zA-Z0-9_-]{20,}$/.test(input)) {
      params.id = input;
    } else if (input.startsWith('@')) {
      params.forHandle = input;
    } else if (input.includes('youtube.com/')) {
      const handleMatch = input.match(/@[a-zA-Z0-9._-]+/);
      const idMatch = input.match(/channel\/(UC[a-zA-Z0-9_-]+)/);
      if (idMatch) params.id = idMatch[1];
      else if (handleMatch) params.forHandle = handleMatch[0];
      else params.forHandle = input.split('/').pop();
    } else {
      params.forHandle = input.startsWith('@') ? input : `@${input}`;
    }

    let chRes = await youtubeGet('channels', params, ytKey);
    if (!chRes.items?.length && params.forHandle) {
      const s = await youtubeGet('search', { part: 'snippet', q: input, type: 'channel', maxResults: 1 }, ytKey);
      const foundId = s.items?.[0]?.id?.channelId;
      if (foundId) {
        chRes = await youtubeGet('channels', { part: 'snippet,statistics,contentDetails', id: foundId }, ytKey);
      }
    }

    const ch = chRes.items?.[0];
    if (!ch) return res.status(404).json({ error: 'YouTube channel not found.' });

    const uploadsPlaylist = ch.contentDetails?.relatedPlaylists?.uploads;
    let videos = [];
    if (uploadsPlaylist) {
      const pl = await youtubeGet(
        'playlistItems',
        { part: 'contentDetails', playlistId: uploadsPlaylist, maxResults: 20 },
        ytKey
      );
      const ids = (pl.items || []).map((i) => i.contentDetails?.videoId).filter(Boolean);
      if (ids.length) {
        const vRes = await youtubeGet('videos', { part: 'snippet,statistics,contentDetails', id: ids.join(',') }, ytKey);
        videos = (vRes.items || []).map((v) => {
          const views = Number(v.statistics?.viewCount || 0);
          const likes = Number(v.statistics?.likeCount || 0);
          const comments = Number(v.statistics?.commentCount || 0);
          const hoursOld = Math.max(1, (Date.now() - new Date(v.snippet?.publishedAt).getTime()) / 3600000);
          const seo = computeSeoAnalysis({
            title: v.snippet?.title || '',
            description: v.snippet?.description || '',
            tags: v.snippet?.tags || [],
            thumbnails: v.snippet?.thumbnails || {},
          });
          return {
            id: v.id,
            title: v.snippet?.title || '',
            publishedAt: v.snippet?.publishedAt,
            thumbnail: v.snippet?.thumbnails?.medium?.url || '',
            views,
            likes,
            comments,
            vph: Math.round(views / hoursOld),
            engagementRate: views > 0 ? Number((((likes + comments) / views) * 100).toFixed(2)) : 0,
            actionableSeoScore: seo.actionableScore,
            titleLen: seo.titleLen,
            descLen: seo.descLen,
            tagCount: seo.tagCount,
            tagChars: seo.tagChars,
          };
        });
      }
    }

    const avgViews = videos.length
      ? Math.round(videos.reduce((s, v) => s + v.views, 0) / videos.length)
      : 0;
    const latestVph = videos.length ? Math.round(videos.slice(0, 5).reduce((s, v) => s + v.vph, 0) / Math.min(5, videos.length)) : 0;

    res.json({
      channel: {
        channelId: ch.id,
        title: ch.snippet?.title || '',
        handle: ch.snippet?.customUrl || input,
        description: ch.snippet?.description || '',
        thumbnailUrl: ch.snippet?.thumbnails?.medium?.url || ch.snippet?.thumbnails?.default?.url || '',
        subscribers: Number(ch.statistics?.subscriberCount || 0),
        totalViews: Number(ch.statistics?.viewCount || 0),
        videoCount: Number(ch.statistics?.videoCount || 0),
        avgViews,
        latestVph,
      },
      videos,
      auditSummary: {
        shortTitles: videos.filter((v) => v.titleLen < 20 || v.titleLen > 60).length,
        weakDescriptions: videos.filter((v) => v.descLen < 300).length,
        lowTags: videos.filter((v) => v.tagCount < 5 || v.tagChars < 200).length,
        avgSeoScore: videos.length
          ? Math.round(videos.reduce((s, v) => s + v.actionableSeoScore, 0) / videos.length)
          : 0,
      },
    });
  } catch (err) {
    res.status(err.status || 500).json({ error: sanitizeErrorMessage(err, 'Channel audit failed.') });
  }
});

app.post('/api/ai/coach', async (req, res) => {
  try {
    const prompt = String(req.body?.prompt || '').trim().slice(0, 8000);
    const rawMode = String(req.body?.mode || 'regular');
    const mode = ['regular', 'deep', 'max'].includes(rawMode) ? rawMode : 'regular';
    const context = req.body?.context && typeof req.body.context === 'object' ? req.body.context : {};
    if (!prompt) return res.status(400).json({ error: 'Prompt is required.' });

    const caller = await getCallerAuth(req);
    const savedCfg = caller ? await getUserConfig(caller.uid) : null;
    const geminiKey = String(req.body?.geminiApiKey || savedCfg?.geminiApiKey || '').trim();

    if (geminiKey) {
      const systemPrompt = `You are CreatorPulse AI Coach — an expert YouTube and Instagram growth strategist (like vidIQ AI Coach, with zero credit restrictions).
Mode: ${mode === 'max' ? 'Max Strategy Audit (deep, structured, multi-angle analysis)' : mode === 'deep' ? 'Deep Thinking (detailed tactical breakdown)' : 'Regular (concise, actionable)'}.
Creator Context: ${JSON.stringify(context).slice(0, 2000)}
Respond with concrete, data-driven advice, specific hook/title examples, and numbered next steps. Match the user's language if they write in Hinglish/Hindi or English.`;

      const gRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: `${systemPrompt}\n\nUser Question: ${prompt}` }] }],
          }),
        }
      );
      const gJson = await gRes.json();
      if (!gRes.ok) {
        return res.status(gRes.status).json({ error: sanitizeErrorMessage(gJson?.error?.message || 'Gemini API call failed.') });
      }
      const reply =
        gJson?.candidates?.[0]?.content?.parts?.map((p) => p.text).join('\n') ||
        'No response generated.';
      return res.json({ reply, provider: 'gemini-2.5-flash' });
    }

    // Structured Strategy Fallback when no Gemini key is added yet
    const niche = String(context?.nicheTopics || 'YouTube & Instagram growth').slice(0, 200);
    const chTitle = String(context?.youtubeChannelTitle || 'your channel').slice(0, 120);
    const reply = [
      `### Strategy Blueprint (${mode.toUpperCase()} Mode — Built-in Advisor)`,
      `Based on **${chTitle}** (${niche}) and your prompt: *"${prompt}"*`,
      '',
      '1. **Packaging & CTR Hook (First 30s):**',
      `   - Open with a clear curiosity gap instead of a slow intro ("Most creators miss this 1 shift..." or "I tested X so you don't waste 30 days").`,
      '   - Keep titles between **42–56 characters** with 1 concrete outcome + 1 tension trigger.',
      '2. **3 Ready-to-Test Title Angles:**',
      `   - *Curiosity:* Why ${prompt.slice(0, 35)} Changes Everything in 2027`,
      `   - *Proof/Experiment:* I Tested ${prompt.slice(0, 30)} for 14 Days (Real Numbers)`,
      `   - *Warning/Mistake:* Stop Doing ${prompt.slice(0, 30)} Like This (Do This Instead)`,
      '3. **Repurpose to Shorts & Reels:**',
      '   - Extract the single sharpest 35-second insight, add bold 2-line captions, and open with a visual pattern interrupt in the first 1.5 seconds.',
      '',
      '> *Tip: Add a free Gemini API key in **Settings** anytime to switch AI Coach to live generative responses.*',
    ].join('\n');

    res.json({ reply, provider: 'built-in-strategist' });
  } catch (err) {
    res.status(500).json({ error: sanitizeErrorMessage(err, 'AI Coach failed.') });
  }
});

app.post('/api/instagram/analyze', async (req, res) => {
  try {
    const caller = await getCallerAuth(req);
    const savedCfg = caller ? await getUserConfig(caller.uid) : null;
    const igToken = String(req.body?.instagramAccessToken || savedCfg?.instagramAccessToken || '').trim();
    const hookText = String(req.body?.hook || '').trim().slice(0, 500);
    const captionText = String(req.body?.caption || '').trim().slice(0, 2200);
    const topic = String(req.body?.topic || 'creator workflow').trim().slice(0, 200);

    let liveProfile = null;
    let liveMedia = [];
    if (igToken) {
      const meUrl = `https://graph.instagram.com/me?fields=id,username,account_type,media_count&access_token=${encodeURIComponent(igToken)}`;
      const meRes = await fetch(meUrl);
      if (meRes.ok) {
        liveProfile = await meRes.json();
        const mediaUrl = `https://graph.instagram.com/me/media?fields=id,caption,media_type,permalink,timestamp,like_count,comments_count&limit=12&access_token=${encodeURIComponent(igToken)}`;
        const mRes = await fetch(mediaUrl);
        if (mRes.ok) {
          const mJson = await mRes.json();
          liveMedia = mJson.data || [];
        }
      }
    }

    // 5-part Reel Scorecard (The Stop, The Gap, The Momentum, The Feeling, The Reach)
    const hookLen = hookText.length;
    const hasNumber = /\d/.test(hookText);
    const hasQuestionOrContrast = /\?|but|stop|secret|mistake|never|why|kaise|kya/i.test(hookText);
    const stopScore = Math.min(100, (hookLen > 8 && hookLen <= 75 ? 65 : 40) + (hasNumber ? 15 : 0) + (hasQuestionOrContrast ? 20 : 5));
    const gapScore = Math.min(100, 50 + (hasQuestionOrContrast ? 35 : 10) + (captionText.length > 40 ? 15 : 0));
    const momentumScore = Math.min(100, 62 + (captionText.includes('\n') ? 18 : 8) + (hookLen <= 60 ? 15 : 5));
    const feelingScore = Math.min(100, 60 + (/save|share|comment|try|fast|free|secret/i.test(captionText + ' ' + hookText) ? 28 : 12));
    const tagCount = (captionText.match(/#[a-zA-Z0-9_]+/g) || []).length;
    const reachScore = Math.min(100, 55 + Math.min(30, tagCount * 6) + (captionText.length >= 60 ? 15 : 5));
    const overallScore = Math.round((stopScore + gapScore + momentumScore + feelingScore + reachScore) / 5);

    const suggestedHashtags = [
      `#${topic.toLowerCase().replace(/[^a-z0-9]/g, '') || 'creators'}`,
      '#reelsgrowth',
      '#contentcreator',
      '#youtubetips',
      '#instagramreels',
      '#creatortools',
    ].join(' ');

    res.json({
      liveProfile,
      liveMedia,
      scorecard: {
        overallScore,
        dimensions: [
          { name: 'The Stop (Hook)', score: stopScore, tip: 'Keep opening line under 65 chars with tension or a specific number.' },
          { name: 'The Gap (Curiosity)', score: gapScore, tip: 'Tease the payoff before revealing the answer.' },
          { name: 'The Momentum (Pacing)', score: momentumScore, tip: 'Plan a visual cut or b-roll shift every 2.5–3 seconds.' },
          { name: 'The Feeling (Payoff)', score: feelingScore, tip: 'End with a saveable takeaway or clear CTA.' },
          { name: 'The Reach (Discovery)', score: reachScore, tip: 'Use 3–5 niche hashtags + searchable keywords in caption line 1.' },
        ],
      },
      suggestedHashtags,
    });
  } catch (err) {
    res.status(500).json({ error: sanitizeErrorMessage(err, 'Instagram analysis failed.') });
  }
});

app.use((err, _req, res, next) => {
  if (err && err.message === 'Origin not allowed by CORS') {
    return res.status(403).json({ error: 'Origin not allowed' });
  }
  return next(err);
});

// Serve built Vite SPA
const distPath = path.join(__dirname, 'dist');
if (fs.existsSync(distPath)) {
  app.use(express.static(distPath));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(distPath, 'index.html'));
  });
} else {
  app.get('/', (_req, res) => {
    res.send('CreatorPulse API server running. Build frontend with npm run build.');
  });
}

const PORT = Number(process.env.PORT || 8080);
const host = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';
app.listen(PORT, host, () => {
  console.log(`CreatorPulse server listening at http://localhost:${PORT}`);
});
