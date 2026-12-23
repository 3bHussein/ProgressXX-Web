begin;

create or replace function public.progressxx_compare_and_save_snapshot(
  p_owner uuid,
  p_expected jsonb,
  p_next jsonb
)
returns text
language plpgsql
security invoker
set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  saved_payload jsonb;
begin
  if owner_id is null or owner_id is distinct from p_owner then
    raise exception 'Sign in to save a snapshot' using errcode = '42501';
  end if;

  if jsonb_typeof(p_expected) is distinct from 'object'
     or jsonb_typeof(p_next) is distinct from 'object'
     or p_next = '{}'::jsonb
     or exists (select 1 from jsonb_each(p_next) field
                where jsonb_typeof(field.value) <> 'string') then
    raise exception 'Invalid snapshot payload' using errcode = '22023';
  end if;

  if p_expected = '{}'::jsonb then
    insert into public.user_app_snapshots (user_id, payload, updated_at)
    values (owner_id, p_next, clock_timestamp())
    on conflict (user_id) do nothing
    returning payload into saved_payload;
  end if;

  if saved_payload is null then
    update public.user_app_snapshots
       set payload = p_next, updated_at = clock_timestamp()
     where user_id = owner_id
       and payload = p_expected
       and payload is distinct from p_next
    returning payload into saved_payload;
  end if;

  if saved_payload is null then
    select payload into saved_payload from public.user_app_snapshots where user_id = owner_id;
  end if;

  if saved_payload = p_next then
    return 'applied';
  end if;
  return 'conflict';
end;
$$;

revoke all on function public.progressxx_compare_and_save_snapshot(uuid, jsonb, jsonb)
  from public, anon;
grant execute on function public.progressxx_compare_and_save_snapshot(uuid, jsonb, jsonb)
  to authenticated;

commit;
