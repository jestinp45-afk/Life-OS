-- Encrypted, user-owned backup storage. Apply this migration in Supabase SQL Editor.
create table if not exists public.lifeos_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  record_type text not null,
  payload jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.lifeos_records add column if not exists updated_at timestamptz not null default now();
alter table public.lifeos_records enable row level security;

-- Keep the most recently updated record for each user's record type before
-- adding the unique index required by Supabase upsert.
with ranked as (
  select ctid, row_number() over (
    partition by user_id, record_type
    order by updated_at desc nulls last, created_at desc nulls last, ctid desc
  ) as row_number
  from public.lifeos_records
)
delete from public.lifeos_records as target
using ranked
where target.ctid = ranked.ctid and ranked.row_number > 1;

create unique index if not exists lifeos_records_user_type_unique
  on public.lifeos_records(user_id, record_type);

drop policy if exists "owner only" on public.lifeos_records;
create policy "owner only" on public.lifeos_records
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Authenticated users can access only their own encrypted backup row.
revoke all on public.lifeos_records from anon;
grant select, insert, update, delete on public.lifeos_records to authenticated;
