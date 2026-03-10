# BrandPulse — AI Brand Monitor

Track your brand's presence across ChatGPT, Perplexity, and Google AI. Full alternative to getCito, 100% free stack.

## Features

- 🔍 **Query Processing** — Run prompts against ChatGPT, Perplexity, and Google AI simultaneously
- 📊 **Citation Tracking** — See which domains are cited alongside your brand
- 🥊 **Competitor Analysis** — Share of Voice analysis across all AI platforms
- 📈 **Analytics Dashboard** — Trends, visibility scores, sentiment over time
- 💡 **AI Insights** — GPT-generated recommendations to improve your brand visibility
- 🔐 **Auth** — Supabase email/password auth with RLS-protected data

## Tech Stack

| Layer | Tech | Cost |
|-------|------|------|
| Frontend | Next.js 14, Tailwind, Recharts | Free |
| Auth + Database | Supabase | Free (generous tier) |
| AI Queries | OpenAI GPT-4o-mini | ~$0.01/query |
| AI Queries | Perplexity API | Free tier available |
| AI Queries | Google Gemini Flash | Free tier available |

## Setup

### 1. Clone & Install

```bash
git clone <your-repo>
cd ai-brand-monitor
npm install
```

### 2. Set up Supabase

1. Go to [supabase.com](https://supabase.com) and create a free project
2. In the SQL Editor, run the contents of `supabase-schema.sql`
3. Copy your project URL and anon key from Project Settings → API

### 3. Configure Environment Variables

```bash
cp .env.local.example .env.local
```

Fill in your `.env.local`:

```
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
OPENAI_API_KEY=sk-...
PERPLEXITY_API_KEY=pplx-...   # optional
GOOGLE_AI_API_KEY=AIza...      # optional
```

### 4. Run

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

## How It Works

1. **Add a brand** → enter company name, domain, and competitors
2. **Add queries** → questions users might ask AI ("best CRM for small teams?")
3. **Run queries** → hits ChatGPT, Perplexity, Google AI in parallel
4. **View results** → see if your brand was mentioned, which domains were cited, sentiment
5. **Analytics** → trends over time, visibility scores, provider breakdown
6. **Competitors** → Share of Voice pie chart, threat levels
7. **Insights** → AI-generated recommendations to improve visibility

## API Keys (All Free Tiers Available)

- **OpenAI**: [platform.openai.com](https://platform.openai.com) — $5 free credit on signup
- **Perplexity**: [perplexity.ai/api](https://www.perplexity.ai/api) — free tier available
- **Google AI (Gemini)**: [aistudio.google.com](https://aistudio.google.com) — free API key

## Project Structure

```
app/
  auth/              # Login/signup pages
  dashboard/
    page.tsx         # Overview dashboard
    queries/         # Query management
    citations/       # Citation tracking
    competitors/     # Competitor SOV analysis
    analytics/       # Deep analytics
    recommendations/ # AI insights
    brands/new/      # Add brand
  api/
    process-query/   # Query processing endpoint
    generate-recommendations/ # AI insights endpoint
lib/
  supabase/         # Client + server Supabase instances
  ai-engine.ts      # ChatGPT, Perplexity, Google AI integrations
  utils.ts          # Helper functions
types/
  index.ts          # TypeScript interfaces
supabase-schema.sql # Database schema (run in Supabase SQL editor)
```

## Deployment

```bash
npm run build
```

Deploy to [Vercel](https://vercel.com) (free) — just connect your repo and add the environment variables.
