-- Namma Fix — Supabase Schema
-- Run this in the Supabase SQL Editor

-- ──────────────────────────────
-- Wards table
-- ──────────────────────────────
create table if not exists wards (
  id uuid primary key default gen_random_uuid(),
  ward_number int unique not null,
  ward_name text not null,
  councillor_name text,
  councillor_twitter text,
  engineering_officer_email text,
  geojson jsonb
);

-- ──────────────────────────────
-- Reports table
-- ──────────────────────────────
create table if not exists reports (
  id uuid primary key default gen_random_uuid(),
  type text not null, -- pothole/streetlamp/garbage/water/footpath/tree/signal/drain
  description text not null,
  lat float8 not null,
  lng float8 not null,
  area text not null,
  ward_id uuid references wards(id),
  severity text default 'medium', -- low/medium/high
  status text default 'open', -- open/in_progress/resolved
  photo_url text,
  resolved_photo_url text,
  user_id uuid references auth.users(id),
  upvotes int default 1,
  agency text, -- BBMP/BESCOM/BWSSB/Traffic Police
  ai_category text,
  created_at timestamptz default now(),
  resolved_at timestamptz
);

-- ──────────────────────────────
-- Upvotes table
-- ──────────────────────────────
create table if not exists upvotes (
  id uuid primary key default gen_random_uuid(),
  report_id uuid references reports(id) on delete cascade,
  user_id uuid references auth.users(id),
  created_at timestamptz default now(),
  unique(report_id, user_id)
);

-- ──────────────────────────────
-- Escalations table
-- ──────────────────────────────
create table if not exists escalations (
  id uuid primary key default gen_random_uuid(),
  report_id uuid references reports(id),
  escalated_to text,
  complaint_letter text,
  escalated_at timestamptz default now(),
  response text
);

-- ──────────────────────────────
-- Row Level Security (RLS)
-- ──────────────────────────────

-- Enable RLS
alter table reports enable row level security;
alter table upvotes enable row level security;
alter table escalations enable row level security;
alter table wards enable row level security;

-- Wards: public read
create policy "Wards are publicly readable"
  on wards for select using (true);

-- Reports: public read
create policy "Reports are publicly readable"
  on reports for select using (true);

-- Reports: authenticated users can insert
create policy "Authenticated users can create reports"
  on reports for insert
  with check (auth.uid() = user_id or user_id is null);

-- Upvotes: authenticated users can insert their own
create policy "Authenticated users can upvote"
  on upvotes for insert
  with check (auth.uid() = user_id);

-- Upvotes: public read
create policy "Upvotes are publicly readable"
  on upvotes for select using (true);

-- Escalations: authenticated users can insert
create policy "Authenticated users can escalate"
  on escalations for insert
  with check (auth.uid() is not null);

-- Escalations: public read
create policy "Escalations are publicly readable"
  on escalations for select using (true);

-- ──────────────────────────────
-- Storage bucket
-- ──────────────────────────────
-- Run in Supabase Dashboard → Storage → Create bucket named 'report-photos' (public)
-- Or via SQL:
-- insert into storage.buckets (id, name, public) values ('report-photos', 'report-photos', true);

-- ──────────────────────────────
-- Enable Realtime
-- ──────────────────────────────
-- Run in Supabase Dashboard → Database → Replication → enable reports table

-- ──────────────────────────────
-- Sample ward data (optional)
-- ──────────────────────────────
insert into wards (ward_number, ward_name, councillor_name, councillor_twitter) values
  (100, 'Indiranagar', 'Sample Councillor', '@councillor100'),
  (169, 'Koramangala', 'Sample Councillor 2', '@councillor169'),
  (183, 'HSR Layout', 'Sample Councillor 3', '@councillor183')
on conflict (ward_number) do nothing;
