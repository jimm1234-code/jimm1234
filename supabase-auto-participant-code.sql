create sequence if not exists public.qsort_participant_code_seq start 1;

create or replace function public.submit_qsort_response(p_response_data jsonb)
returns table (submission_id uuid, participant_id text, received_at timestamptz)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_submission_id uuid;
  v_participant_id text;
  v_received_at timestamptz;
  v_response_data jsonb;
begin
  if jsonb_typeof(p_response_data->'qsort') <> 'array'
     or jsonb_array_length(p_response_data->'qsort') <> 40
     or jsonb_typeof(p_response_data->'presort') <> 'array'
     or jsonb_array_length(p_response_data->'presort') <> 40 then
    raise exception '40개 진술문 응답이 모두 필요합니다.';
  end if;

  loop
    v_participant_id := 'P' || lpad(nextval('public.qsort_participant_code_seq')::text, 3, '0');
    exit when not exists (
      select 1 from public.qsort_responses r where r.participant_id = v_participant_id
    );
  end loop;

  v_response_data := jsonb_set(p_response_data, '{profile,participantId}', to_jsonb(v_participant_id), true);

  insert into public.qsort_responses (participant_id, completed_at, response_data)
  values (v_participant_id, nullif(v_response_data->>'completedAt', '')::timestamptz, v_response_data)
  returning qsort_responses.submission_id, qsort_responses.received_at
  into v_submission_id, v_received_at;

  return query select v_submission_id, v_participant_id, v_received_at;
end;
$$;

revoke all on function public.submit_qsort_response(jsonb) from public;
grant execute on function public.submit_qsort_response(jsonb) to anon, authenticated;

revoke insert on public.qsort_responses from anon, authenticated;
drop policy if exists "public can submit qsort response" on public.qsort_responses;
