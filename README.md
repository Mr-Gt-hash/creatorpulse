# CreatorPulse — Unlimited YouTube & Instagram Growth Studio

An unlimited, BYOK (Bring Your Own Key) creator growth dashboard inspired by vidIQ — with **no subscription plans, no 12-hour feed locks, and no credit limits**.

## Features

- **Home Feed (`/feed`)**: Personalized optimization Feed Cards (Title Suggestions, Thumbnail Insights, Missing Tags/Descriptions, Niche Outliers, Trending Keywords) with instant Apply, Dismiss, and Ask AI Coach actions.
- **Keyword Research (`/keywords`)**: Live YouTube Autocomplete suggestions (Related, Matching, Questions), competition scoring (with YouTube Data API v3 key), and CSV export.
- **Outliers & Viral Scanner (`/outliers`)**: Discover `2x–10x+` breakout videos and Views Per Hour (VPH) across niches, remix into Ideas, or track channels as competitors.
- **SEO Scorecard (`/optimize`)**: Real-time Title (20–60 chars), Description (>300 chars), Tag coverage (>200 chars), Triple-Keyword alignment check, and Thumbnail A/B Previewer.
- **Create & Daily Ideas (`/create`)**: Daily Ideas + full Video Blueprint builder (Hook, Outline, Tags, Thumbnail concept).
- **Channel Audit & Competitors (`/audit`)**: Audit any YouTube channel (`@handle` or `UC...` ID) and track unlimited competitors.
- **AI Coach (`/coach`)**: Unlimited strategy chat powered by your own free Gemini API key (with built-in strategist fallback).
- **Instagram & Clips Studio (`/instagram`)**: 5-part Reel Scorecard (*The Stop, The Gap, The Momentum, The Feeling, The Reach*), hashtag generator, Shorts/Reels clipping planner, and Instagram Graph API support.

## Tech Stack

- **Frontend**: React 18, Vite, Lucide Icons, Vanilla CSS
- **Backend**: Node.js, Express (`server.js`), Firebase Admin SDK
- **Auth & Persistence**: Firebase Authentication (Google Sign-In) & Cloud Firestore (`firestore.rules`)

## Setup

```bash
npm install
npm run build
npm start
```

Open the app, sign in with Google, and add your free **YouTube Data API v3 Key**, **Gemini API Key**, and optional **Instagram Graph API Token** inside **Connections & Keys** (`Settings`).
