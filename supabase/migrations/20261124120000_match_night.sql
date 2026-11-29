-- Match Night: a room people join in person with a code. When the host closes it, each
-- person's clone profile is used to order the others (privately), Gale-Shapley pairs the
-- room (lib/matching.ts), and each pair gets an ordinary dry run.
--
-- Nobody browses anyone: you see who is in the room you walked into, and then only your
-- own pair. `i_am`, `open_to` and `ranking` are private to the server.

create table public.nights (
  id         uuid primary key default gen_random_uuid(),
  code       text not null unique check (code ~ '^[A-Z2-9]{5}$'),  -- what people type to join
  host       text not null references public.profiles(user_id) on delete cascade,
  name       text not null default '' check (char_length(name) <= 60),
  status     text not null default 'open' check (status in ('open', 'matching', 'matched')),
  created_at timestamptz not null default now()
);

create table public.night_members (
  night_id   uuid not null references public.nights(id) on delete cascade,
  user_id    text not null references public.profiles(user_id) on delete cascade,
  i_am       text check (i_am in ('woman', 'man', 'nonbinary')),            -- null = preferred not to say
  open_to    text not null default 'everyone' check (open_to in ('women', 'men', 'everyone')),
  ranking    jsonb check (ranking is null or jsonb_typeof(ranking) = 'array'), -- PRIVATE: the others, favourite first
  partner    text references public.profiles(user_id) on delete set null,
  date_id    uuid references public.dates(id) on delete set null,
  joined_at  timestamptz not null default now(),
  primary key (night_id, user_id)
);
create index night_members_user on public.night_members (user_id);

alter table public.nights        enable row level security;
alter table public.night_members enable row level security;
revoke all on public.nights, public.night_members from anon, authenticated;

-- Publishes the pairs in one transaction: flips the night to 'matched' (only once),
-- starts a dry run for each pair and tells both people who they got.
-- p_pairs: [{ "a": user id, "b": user id, "events": [opening event] }, ...]
create or replace function public.finish_night(p_night uuid, p_pairs jsonb)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  pair jsonb;
  d uuid;
begin
  update public.nights set status = 'matched' where id = p_night and status = 'matching';
  if not found then
    return false;
  end if;
  for pair in select * from jsonb_array_elements(p_pairs) loop
    insert into public.dates (user_a, user_b, status, events)
      values (pair->>'a', pair->>'b', 'running', pair->'events')
      returning id into d;
    update public.night_members set partner = pair->>'b', date_id = d where night_id = p_night and user_id = pair->>'a';
    update public.night_members set partner = pair->>'a', date_id = d where night_id = p_night and user_id = pair->>'b';
  end loop;
  return true;
end
$$;
revoke execute on function public.finish_night(uuid, jsonb) from public, anon, authenticated;
