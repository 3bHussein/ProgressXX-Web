create table progressxx_recovery.record_versions (
  version_id bigint generated always as identity primary key,
  user_id uuid,
  source_table text not null,
  operation text not null check (operation in ('UPDATE','DELETE')),
  payload jsonb not null,
  archived_at timestamptz not null default clock_timestamp()
);
alter table progressxx_recovery.record_versions enable row level security;
revoke all on table progressxx_recovery.record_versions from public, anon, authenticated;
create index on progressxx_recovery.record_versions (user_id, source_table, archived_at desc);

create function progressxx_recovery.archive_previous_record()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into progressxx_recovery.record_versions (user_id, source_table, operation, payload)
  values (old.user_id, tg_table_name, tg_op, to_jsonb(old));
  return old;
end;
$$;

revoke all on function progressxx_recovery.archive_previous_record() from public, anon, authenticated;

do $$
declare
  relation_name text;
begin
  foreach relation_name in array array[
    'food_entries','food_products','legacy_workout_entries','meal_templates','saved_meals',
    'weight_checkins','workout_schedule','workout_sessions','workout_sets','user_daily_settings',
    'user_workout_templates','progressxx_daily_history','progressxx_reminder_archive','progressxx_legacy_settings'
  ] loop
    execute format('create trigger progressxx_record_version_update after update on public.%I
      for each row when (old.* is distinct from new.*)
      execute function progressxx_recovery.archive_previous_record()', relation_name);
    execute format('create trigger progressxx_record_version_delete after delete on public.%I
      for each row execute function progressxx_recovery.archive_previous_record()', relation_name);
  end loop;
end;
$$;