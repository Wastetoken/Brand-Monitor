-- ============================================================
-- AI Brand Monitor - Supabase Schema
-- Run this in your Supabase SQL editor to set up the database
-- ============================================================

-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- ============================================================
-- BRANDS
-- ============================================================
create table public.brands (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete cascade not null,
  company_name text not null,
  domain text,
  description text,
  competitors text[] default '{}',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

alter table public.brands enable row level security;
create policy "Users manage own brands" on public.brands
  for all using (auth.uid() = user_id);

-- ============================================================
-- QUERIES
-- ============================================================
create table public.queries (
  id uuid primary key default uuid_generate_v4(),
  brand_id uuid references public.brands(id) on delete cascade not null,
  user_id uuid references auth.users(id) on delete cascade not null,
  query_text text not null,
  category text,
  status text default 'pending', -- pending | processing | completed | failed
  processing_session_id text,
  results jsonb default '{}', -- { chatgpt: {...}, googleAI: {...}, perplexity: {...} }
  processed_at timestamptz,
  created_at timestamptz default now()
);

alter table public.queries enable row level security;
create policy "Users manage own queries" on public.queries
  for all using (auth.uid() = user_id);

create index queries_brand_id_idx on public.queries(brand_id);
create index queries_status_idx on public.queries(status);

-- ============================================================
-- CITATIONS
-- ============================================================
create table public.citations (
  id uuid primary key default uuid_generate_v4(),
  brand_id uuid references public.brands(id) on delete cascade not null,
  query_id uuid references public.queries(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade not null,
  provider text not null, -- chatgpt | googleAI | perplexity
  domain text,
  url text,
  title text,
  is_brand_mention boolean default false,
  is_domain_citation boolean default false,
  sentiment text default 'neutral', -- positive | neutral | negative
  context text,
  recorded_at timestamptz default now()
);

alter table public.citations enable row level security;
create policy "Users manage own citations" on public.citations
  for all using (auth.uid() = user_id);

create index citations_brand_id_idx on public.citations(brand_id);
create index citations_provider_idx on public.citations(provider);
create index citations_recorded_at_idx on public.citations(recorded_at desc);

-- ============================================================
-- COMPETITORS
-- ============================================================
create table public.competitors (
  id uuid primary key default uuid_generate_v4(),
  brand_id uuid references public.brands(id) on delete cascade not null,
  user_id uuid references auth.users(id) on delete cascade not null,
  name text not null,
  domain text,
  mentions integer default 0,
  visibility_score numeric(5,2) default 0,
  top_provider text,
  sentiment text default 'neutral',
  last_updated timestamptz default now()
);

alter table public.competitors enable row level security;
create policy "Users manage own competitors" on public.competitors
  for all using (auth.uid() = user_id);

create index competitors_brand_id_idx on public.competitors(brand_id);

-- ============================================================
-- ANALYTICS (daily snapshots)
-- ============================================================
create table public.analytics (
  id uuid primary key default uuid_generate_v4(),
  brand_id uuid references public.brands(id) on delete cascade not null,
  user_id uuid references auth.users(id) on delete cascade not null,
  date date not null,
  brand_mentions integer default 0,
  total_citations integer default 0,
  domain_citations integer default 0,
  visibility_score numeric(5,2) default 0,
  sentiment_score numeric(4,2) default 0,
  chatgpt_mentions integer default 0,
  googleai_mentions integer default 0,
  perplexity_mentions integer default 0,
  queries_processed integer default 0,
  created_at timestamptz default now(),
  unique(brand_id, date)
);

alter table public.analytics enable row level security;
create policy "Users manage own analytics" on public.analytics
  for all using (auth.uid() = user_id);

create index analytics_brand_date_idx on public.analytics(brand_id, date desc);

-- ============================================================
-- RECOMMENDATIONS
-- ============================================================
create table public.recommendations (
  id uuid primary key default uuid_generate_v4(),
  brand_id uuid references public.brands(id) on delete cascade not null,
  user_id uuid references auth.users(id) on delete cascade not null,
  title text not null,
  description text,
  category text,
  priority text default 'medium', -- high | medium | low
  read_time text,
  rating numeric(3,1),
  detail_content text,
  created_at timestamptz default now()
);

alter table public.recommendations enable row level security;
create policy "Users manage own recommendations" on public.recommendations
  for all using (auth.uid() = user_id);

-- ============================================================
-- HELPER: auto-update updated_at
-- ============================================================
create or replace function public.handle_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger brands_updated_at
  before update on public.brands
  for each row execute procedure public.handle_updated_at();
