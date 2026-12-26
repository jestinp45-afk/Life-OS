-- Optional cloud sync foundation. Apply only after authentication and RLS review.
create table if not exists public.lifeos_records(id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users(id) on delete cascade,record_type text not null,payload jsonb not null,created_at timestamptz default now());
alter table public.lifeos_records enable row level security;
create policy "owner only" on public.lifeos_records for all using(auth.uid()=user_id) with check(auth.uid()=user_id);