create function progressxx_recovery.guard_snapshot_revision()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if current_user in ('authenticated', 'anon')
     and new.updated_at is distinct from old.updated_at then
    raise sqlstate 'PT409' using message = 'Snapshot revision changed; reload before saving.';
  end if;
  new.updated_at := greatest(clock_timestamp(), old.updated_at + interval '1 microsecond');
  return new;
end;
$$;
revoke all on function progressxx_recovery.guard_snapshot_revision() from public, anon, authenticated;

create trigger progressxx_compare_snapshot_revision
before update on public.user_app_snapshots
for each row execute function progressxx_recovery.guard_snapshot_revision();

create function progressxx_recovery.initialize_snapshot_revision()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update public.user_app_snapshots set updated_at = updated_at where user_id = new.user_id;
  return null;
end;
$$;
revoke all on function progressxx_recovery.initialize_snapshot_revision() from public, anon, authenticated;
create trigger progressxx_initialize_snapshot_revision
after insert on public.user_app_snapshots
for each row execute function progressxx_recovery.initialize_snapshot_revision();

update public.user_app_snapshots set updated_at = updated_at
where updated_at = timestamptz '1970-01-01 00:00:00+00';
