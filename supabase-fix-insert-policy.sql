alter table public.qsort_responses enable row level security;

drop policy if exists "public can submit qsort response" on public.qsort_responses;

create policy "public can submit qsort response"
on public.qsort_responses
for insert
to anon, authenticated
with check (true);

grant insert on public.qsort_responses to anon, authenticated;
revoke select, update, delete on public.qsort_responses from anon;
