# AEO Optimizer 🛰️

An AI-powered **Answer Engine Optimization (AEO)** audit tool. Crawl any webpage,
score it across **9 AEO dimensions**, predict its visibility in ChatGPT / Gemini /
Perplexity / Google AI Overviews / voice assistants, and generate concrete,
ready-to-paste fixes with an LLM.

Built with **Node.js + Express** (backend), **React + Tailwind + Recharts**
(dashboard), **Cheerio + Puppeteer** (crawler), **Natural + Compromise** (NLP),
and a **provider-switchable** AI engine (Anthropic Claude **or** OpenAI).

---

## ✨ Features

| Module | What it scores |
| --- | --- |
| **Featured Snippet** | Question headings, concise answers, lists, tables, paragraph length |
| **AI Readability** | Flesch readability, sentence length, entity richness, topic depth |
| **FAQ Optimization** | FAQ schema, Q/A formatting, PAA-style content, natural-language questions |
| **Schema Markup** | JSON-LD validation, missing properties, rich-result eligibility |
| **Voice Search** | Conversational phrasing, mobile readiness, spoken-length answers, local intent |
| **E-E-A-T** | Experience / Expertise / Authority / Trust sub-scores |
| **Semantic SEO** | Entities, keyword clusters, topical authority, coverage gaps |
| **Internal Linking** | Anchor quality, link distribution, descriptive vs generic anchors |
| **AI Visibility Prediction** | Probability of surfacing per AI engine + improvement roadmap |

Plus: **SERP snippet preview**, **search-intent classification**, **competitor comparison**,
**AI recommendation engine** (heading rewrites, snippet answers, suggested FAQs, schema),
**PDF / CSV export**, and an **audit history**.

> No AI key? The tool still runs — it falls back to rule-based recommendations.

---

## 🗂 Project structure

```
aeo-optimizer/
├─ package.json            # npm workspaces (server + client) + dev scripts
├─ .env.example
├─ server/                 # Express API
│  └─ src/
│     ├─ index.js          # app entry
│     ├─ config.js         # env config + AI-key detection
│     ├─ pipeline.js       # crawl → extract → analyze → score → AI → save
│     ├─ crawler/          # axios+cheerio fetch, lazy Puppeteer, page extractor
│     ├─ nlp/              # readability, entities, keywords (natural + compromise)
│     ├─ analyzers/        # the 9 AEO modules + scoring helpers
│     ├─ scoring/          # weighted score aggregation + grades
│     ├─ ai/               # provider (anthropic|openai) + recommendation engine
│     ├─ extras/           # SERP preview + intent classification
│     ├─ storage/          # filesystem JSON report store
│     └─ routes/           # /api/analyze, /api/compare, /api/reports
└─ client/                 # React + Vite + Tailwind dashboard
   └─ src/
      ├─ App.jsx
      ├─ api.js
      ├─ components/        # ScoreGauge, ModuleCard, AiVisibilityCard, SerpPreview, …
      └─ utils/             # score colors, PDF/CSV export
```

---

## 🚀 Quick start

### 1. Install
```bash
cd aeo-optimizer
npm run install:all          # installs root + server + client workspaces
```
> Puppeteer downloads a Chromium build (~150 MB) on first install.
> To skip it, set `USE_PUPPETEER=false` and
> `PUPPETEER_SKIP_DOWNLOAD=true` before installing.

### 2. Configure
```bash
cp .env.example .env         # then edit .env
```
Put your `.env` in **`server/.env`** (or the repo root — both are read).
Minimum to enable AI:
```env
AI_PROVIDER=anthropic
ANTHROPIC_API_KEY=sk-ant-...
# — or —
AI_PROVIDER=openai
OPENAI_API_KEY=sk-...
```

### 3. Run (dev)
```bash
npm run dev                  # server :5000 + client :5173 concurrently
```
Open **http://localhost:5173**. The Vite dev server proxies `/api` to Express.

### 4. Production build
```bash
npm run build                # builds the React client to client/dist
npm start                    # serves the API on :5000
```
Host `client/dist` on any static host (Vercel/Netlify/Nginx) and point its
`/api` proxy at the Express server.

---

## ⚙️ Environment variables

| Var | Default | Description |
| --- | --- | --- |
| `PORT` | `5000` | API port |
| `CORS_ORIGIN` | `http://localhost:5173` | Comma-separated allowed origins |
| `AI_PROVIDER` | `anthropic` | `anthropic` or `openai` |
| `ANTHROPIC_API_KEY` | — | Claude key |
| `ANTHROPIC_MODEL` | `claude-sonnet-4-6` | Claude model |
| `OPENAI_API_KEY` | — | OpenAI key |
| `OPENAI_MODEL` | `gpt-4o-mini` | OpenAI model |
| `USE_PUPPETEER` | `true` | Render JS-heavy pages with headless Chromium |
| `CRAWL_TIMEOUT_MS` | `30000` | Per-page crawl timeout |
| `REPORTS_DIR` | `./data/reports` | Where report JSON is written |

---

## 🔌 API

| Method | Route | Body | Description |
| --- | --- | --- | --- |
| `POST` | `/api/analyze` | `{ url, withAI? }` | Full audit; returns saved report |
| `POST` | `/api/compare` | `{ urls: [a,b,…] }` | Competitor comparison (2–4 URLs) |
| `GET` | `/api/reports` | — | History (summaries) |
| `GET` | `/api/reports/:id` | — | Full saved report |
| `DELETE` | `/api/reports/:id` | — | Delete a report |
| `GET` | `/api/health` | — | Status + active AI provider |

Example:
```bash
curl -X POST http://localhost:5000/api/analyze \
  -H "Content-Type: application/json" \
  -d '{"url":"https://example.com","withAI":false}'
```

---

## 🌍 Deploy publicly (anyone, any device)

The app is a **single service**: in production the Express server serves both the
API **and** the built React app from one URL. A password gate protects your API
credits.

### Deploy to Render (recommended, free tier)
1. Push this project to a **GitHub** repo.
2. On [Render](https://render.com) → **New +** → **Blueprint** → select the repo.
   Render reads [`render.yaml`](render.yaml) and configures everything.
3. Set the environment variables it asks for (marked `sync: false`):
   - **`APP_PASSWORD`** — the password people type to access the tool *(required for public use)*
   - `ANTHROPIC_API_KEY` — for AI rewrites (needs Anthropic credit)
   - `DATAFORSEO_LOGIN` / `DATAFORSEO_PASSWORD` — for live SEO data
   - `SESSION_SECRET` is auto-generated.
4. Deploy. You get a permanent URL like `https://aeo-optimizer.onrender.com` that
   works from any device. Share it + the password.

> Manual settings (any Node 20+ host) if not using the blueprint:
> **Build:** `npm install && npm run build --workspace client` ·
> **Start:** `npm run start --workspace server` · **Health check:** `/api/health`

### Notes
- **Single instance**: job progress is in-memory, so run **one** instance (the free
  tier does this by default).
- **Storage**: reports are JSON under `server/data/reports`. The blueprint mounts a
  persistent disk there so they survive restarts; without it, reports reset on redeploy.
- **Puppeteer**: kept **off** by default (the crawler uses a real browser User-Agent,
  which works for most sites). To render JS-only sites, deploy via Docker with
  Chromium installed and set `USE_PUPPETEER=true`.
- **Local build test**: `npm run build && npm run start --workspace server`, then
  open `http://localhost:5000`.

---

## 🧠 How scoring works

Each analyzer returns a `0–100` score, a traffic-light status, detected
problems (with priority) and fix recommendations. The scoring engine takes a
**weighted average** for the headline **Overall AEO Score**, derives category
scores, and the **AI Visibility** module blends everything into a per-engine
probability. It's transparent and tunable — adjust weights in
`server/src/analyzers/*.js` and `server/src/scoring/scoring.js`.
