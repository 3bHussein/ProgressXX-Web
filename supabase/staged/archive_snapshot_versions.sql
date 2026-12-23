create schema if not exists progressxx_recovery;
revoke all on schema progressxx_recovery from public, anon, authenticated;

create table progressxx_recovery.snapshot_versions (
  version_id bigint generated always as identity primary key,
  user_id uuid not null,
  payload jsonb not null,
  previous_updated_at timestamptz not null,
  archived_at timestamptz not null default now()
);
alter table progressxx_recovery.snapshot_versions enable row level security;
revoke all on table progressxx_recovery.snapshot_versions from public, anon, authenticated;
create index on progressxx_recovery.snapshot_versions (user_id, archived_at desc);

create function progressxx_recovery.archive_previous_snapshot()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into progressxx_recovery.snapshot_versions (user_id, payload, previous_updated_at)
  values (old.user_id, old.payload, old.updated_at);
  return old;
end;
$$;
revoke all on function progressxx_recovery.archive_previous_snapshot() from public, anon, authenticated;

create trigger archive_previous_snapshot_update
after update of payload on public.user_app_snapshots
for each row when (old.payload is distinct from new.payload)
execute function progressxx_recovery.archive_previous_snapshot();

create trigger archive_previous_snapshot_delete
after delete on public.user_app_snapshots
for each row execute function progressxx_recovery.archive_previous_snapshot();