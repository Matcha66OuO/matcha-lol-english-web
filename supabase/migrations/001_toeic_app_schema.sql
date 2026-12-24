begin;
create table if not exists public.user_profiles (
 user_id uuid primary key references auth.users(id) on delete cascade,
 display_name text check(length(display_name)<=200), avatar_id text check(length(avatar_id)<=100),
 target_score int, daily_goal int, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.user_saves (
 user_id uuid primary key references auth.users(id) on delete cascade,
 save_version int not null default 3, payload jsonb not null check(jsonb_typeof(payload)='object' and octet_length(payload::text)<=4194304),
 client_updated_at timestamptz, server_updated_at timestamptz not null default now()
);
create table if not exists public.question_reports (
 id uuid primary key default gen_random_uuid(), user_id uuid references auth.users(id) on delete set null,
 question_id text not null check(length(question_id)<=400), category text check(length(category)<=64),
 issue_type text check(length(issue_type)<=100), note text check(length(note)<=500),
 app_version text check(length(app_version)<=32), created_at timestamptz not null default now()
);
create table if not exists public.analytics_events (
 id bigint generated always as identity primary key, user_id uuid references auth.users(id) on delete set null,
 session_id text check(length(session_id)<=100), event_name text not null check(length(event_name) between 1 and 64),
 properties jsonb default '{}' check(octet_length(properties::text)<=4096), app_version text check(length(app_version)<=32),
 created_at timestamptz not null default now()
);
create index if not exists reports_question on public.question_reports(question_id,created_at desc);
create index if not exists reports_user on public.question_reports(user_id);
create index if not exists events_name on public.analytics_events(event_name,created_at desc);
create index if not exists events_user on public.analytics_events(user_id,created_at desc);
revoke all on public.user_profiles,public.user_saves,public.question_reports,public.analytics_events from public,anon,authenticated;
grant select,insert,update,delete on public.user_profiles,public.user_saves to authenticated;
grant insert(id,user_id,question_id,category,issue_type,note,app_version) on public.question_reports to anon,authenticated;
grant insert(user_id,session_id,event_name,properties,app_version) on public.analytics_events to anon,authenticated;
do $$
declare t text;
begin
 foreach t in array array['user_profiles','user_saves','question_reports','analytics_events'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('drop policy if exists app_access on public.%I',t);
  if t in ('user_profiles','user_saves') then
   execute format('create policy app_access on public.%I for all to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id)',t);
  else
   execute format('create policy app_access on public.%I for insert to anon,authenticated with check (user_id is null or user_id=(select auth.uid()))',t);
  end if;
 end loop;
end $$;
create or replace function public.stamp_app_update() returns trigger language plpgsql set search_path='' as $$
begin
 if tg_table_name='user_profiles' then new.updated_at:=clock_timestamp();
 elsif tg_op='INSERT' then new.server_updated_at:=clock_timestamp();
 else new.server_updated_at:=greatest(clock_timestamp(),old.server_updated_at+interval '1 microsecond');
 end if;
 return new;
end $$;
drop trigger if exists stamp_update on public.user_profiles;
create trigger stamp_update before insert or update on public.user_profiles for each row execute function public.stamp_app_update();
drop trigger if exists stamp_update on public.user_saves;
create trigger stamp_update before insert or update on public.user_saves for each row execute function public.stamp_app_update();
create or replace function public.delete_user_cloud_data() returns void language plpgsql security definer set search_path='' as $$
declare caller uuid:=auth.uid();
begin
 if caller is null then raise exception 'authentication required'; end if;
 delete from public.question_reports where user_id=caller;
 delete from public.analytics_events where user_id=caller;
 delete from public.user_saves where user_id=caller;
 delete from public.user_profiles where user_id=caller;
end $$;
revoke execute on function public.delete_user_cloud_data() from public,anon;
grant execute on function public.delete_user_cloud_data() to authenticated;
commit;
