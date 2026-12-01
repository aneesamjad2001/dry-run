-- What people tell us after a date, so the product's two claims are measured with real
-- people instead of asserted:
--   "the clone is you"        clone_ratings (1 to 5) and line_flags ("that's not me")
--   "you get to a real date"  dates.a_met / dates.b_met ("did you two meet?")
--
-- Who sees what (enforced in lib/data.ts, as for every table):
--   a rating       only the person who gave it
--   a line flag    both people on the date: it corrects what that person's clone said
--   a "met" answer only the person who gave it
--
-- Safe to run twice.

create table if not exists public.clone_ratings (
  date_id    uuid not null references public.dates(id) on delete cascade,
  user_id    text not null references public.profiles(user_id) on delete cascade,
  rating     smallint not null check (rating between 1 and 5),  -- 1 = nothing like me, 5 = that's me
  created_at timestamptz not null default now(),
  primary key (date_id, user_id)
);

create table if not exists public.line_flags (
  date_id    uuid not null references public.dates(id) on delete cascade,
  user_id    text not null references public.profiles(user_id) on delete cascade,  -- whose clone said the line; only they can flag it
  line       int  not null check (line between 0 and 63),                          -- index into dates.events
  created_at timestamptz not null default now(),
  primary key (date_id, user_id, line)
);

alter table public.dates add column if not exists a_met text check (a_met in ('yes', 'not_yet', 'no'));
alter table public.dates add column if not exists b_met text check (b_met in ('yes', 'not_yet', 'no'));

alter table public.clone_ratings enable row level security;
alter table public.line_flags    enable row level security;
revoke all on public.clone_ratings, public.line_flags from anon, authenticated;
