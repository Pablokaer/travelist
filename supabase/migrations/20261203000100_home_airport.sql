-- Home city and departure airport ("When to travel?" plan, phase 1): optional, chosen at sign-up
-- or in the profile, and later the origin of the airfare chart. The traveller searches airports
-- with scheduled service (OurAirports, public domain) by city, airport name or IATA code.

-- Reference data like cities: written only by the pipeline seed (`15_airports.sql`), readable by
-- everyone, signed-out sign-up included.
create table public.airports (
  iata          char(3) primary key check (iata ~ '^[A-Z]{3}$'),
  name          text not null,
  city          text not null default '',
  country_code  char(2) not null references public.countries (code),
  location      extensions.geography(Point, 4326) not null,
  kind          text not null check (kind in ('large', 'medium', 'small')),
  -- City, name and code in lower case without accents, as the app's normalizeSearch writes a query.
  search_key    text not null
);

comment on table public.airports is
  'Airports with scheduled passenger service and an IATA code (OurAirports, public domain). Written by the data pipeline.';

alter table public.airports enable row level security;

create policy "airports are readable by everyone" on public.airports
  for select to anon, authenticated using (true);

-- Supabase grants new public tables to the API roles by default: keep only reading.
revoke all on public.airports from anon, authenticated;
grant select on public.airports to anon, authenticated;

-- The place is the traveller's own words for home (the airport's city when picked); the airport
-- may be another one they prefer to fly from (live in Campinas, fly from GRU).
alter table public.profiles
  add column home_place_name text check (char_length(home_place_name) between 1 and 120),
  add column home_airport_iata char(3) references public.airports (iata) on delete set null;

comment on column public.profiles.home_airport_iata is
  'Departure airport for airfare estimates; null until the traveller chooses one.';

-- Sign-up may carry the home airport (and its place) in the user metadata. A code that is not
-- an airport is dropped instead of failing the sign-up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  wanted text := public.normalize_nickname(new.raw_user_meta_data ->> 'nickname');
  airport char(3) := (select a.iata from public.airports a
                       where a.iata = upper(new.raw_user_meta_data ->> 'home_airport_iata'));
begin
  insert into public.profiles (id, display_name, language, nickname, home_airport_iata, home_place_name)
  values (
    new.id,
    nullif(left(coalesce(new.raw_user_meta_data ->> 'display_name',
                         new.raw_user_meta_data ->> 'full_name',
                         new.raw_user_meta_data ->> 'name', ''), 80), ''),
    case when new.raw_user_meta_data ->> 'language' = 'pt' then 'pt' else 'en' end,
    case when public.nickname_available(wanted) then wanted end,
    airport,
    case when airport is not null
      then nullif(left(btrim(coalesce(new.raw_user_meta_data ->> 'home_place_name', '')), 120), '')
    end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke execute on function public.handle_new_user from public, anon, authenticated;
