-- Opening a Match Night room gets its own daily allowance. Until now it took one of the
-- host's dry runs, so someone hosting a room per group at a table ran out after eight
-- and could no longer start a dry run of their own either.
--
-- Safe to run twice.

alter table public.usage add column if not exists nights int not null default 0;  -- Match Night rooms opened today

-- Same function as in the quotas migration, with one more kind.
create or replace function public.take_quota(p_user text, p_kind text, p_max int)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  today date := (now() at time zone 'utc')::date;
  n int;
begin
  insert into public.usage (user_id, day) values (p_user, today) on conflict (user_id, day) do nothing;
  if p_kind = 'builds' then
    update public.usage set builds = builds + 1 where user_id = p_user and day = today and builds < p_max returning builds into n;
  elsif p_kind = 'dates' then
    update public.usage set dates = dates + 1 where user_id = p_user and day = today and dates < p_max returning dates into n;
  elsif p_kind = 'nights' then
    update public.usage set nights = nights + 1 where user_id = p_user and day = today and nights < p_max returning nights into n;
  else
    raise exception 'unknown quota %', p_kind;
  end if;
  return n is not null;
end
$$;
revoke execute on function public.take_quota(text, text, int) from public, anon, authenticated;
