create extension if not exists citext;

create table if not exists public.qsort_responses (
  submission_id uuid primary key default gen_random_uuid(),
  participant_id citext not null unique,
  completed_at timestamptz,
  received_at timestamptz not null default now(),
  response_data jsonb not null
);

create table if not exists public.qsort_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.qsort_responses enable row level security;
alter table public.qsort_admins enable row level security;

drop policy if exists "public can submit qsort response" on public.qsort_responses;
create policy "public can submit qsort response"
on public.qsort_responses for insert
to anon, authenticated
with check (true);

grant insert on public.qsort_responses to anon, authenticated;
revoke select, update, delete on public.qsort_responses from anon;

drop policy if exists "admins can read qsort responses" on public.qsort_responses;
create policy "admins can read qsort responses"
on public.qsort_responses for select
to authenticated
using (exists (select 1 from public.qsort_admins where user_id = auth.uid()));

drop policy if exists "admins can delete qsort responses" on public.qsort_responses;
create policy "admins can delete qsort responses"
on public.qsort_responses for delete
to authenticated
using (exists (select 1 from public.qsort_admins where user_id = auth.uid()));

drop policy if exists "admins can view own admin record" on public.qsort_admins;
create policy "admins can view own admin record"
on public.qsort_admins for select
to authenticated
using (user_id = auth.uid());

-- Supabase Authentication에서 관리자 사용자를 만든 후 아래 UUID를 교체하여 한 번 실행하세요.
-- insert into public.qsort_admins (user_id) values ('관리자-auth-user-uuid');

-- 참여자 코드를 제출 순서대로 자동 발급하려면 supabase-auto-participant-code.sql도 실행하세요.
