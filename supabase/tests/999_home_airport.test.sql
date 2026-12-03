-- Home airport ("When to travel?" plan, phase 1): airports are public reference data; the home
-- airport and place live on the profile, set by its owner or at sign-up.
-- Run with `supabase test db`.
begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

insert into public.airports (iata, name, city, country_code, location, kind, search_key)
values ('ZZA', 'Test Airport', 'Testville', 'BR',
        extensions.st_setsrid(extensions.st_makepoint(-47.1, -23.0), 4326)::extensions.geography,
        'large', 'testville test airport zza')
on conflict (iata) do nothing;

insert into auth.users (id, aud, role, email, raw_user_meta_data)
values ('00000000-0000-0000-0000-0000000000e1', 'authenticated', 'authenticated', 'ha@example.test',
        '{"home_airport_iata": "zza", "home_place_name": " Testville "}'),
       ('00000000-0000-0000-0000-0000000000e2', 'authenticated', 'authenticated', 'hb@example.test',
        '{"home_airport_iata": "QQQ", "home_place_name": "Nowhere"}');

select is(
  (select home_airport_iata::text from public.profiles where id = '00000000-0000-0000-0000-0000000000e1'),
  'ZZA', 'sign-up keeps the home airport from the metadata'
);
select is(
  (select home_place_name from public.profiles where id = '00000000-0000-0000-0000-0000000000e1'),
  'Testville', 'and its place, trimmed'
);
select is(
  (select home_airport_iata::text || home_place_name from public.profiles
    where id = '00000000-0000-0000-0000-0000000000e2'),
  null, 'an unknown airport code is dropped with its place, not failing the sign-up'
);

set local role anon;
select is(
  (select name from public.airports where iata = 'ZZA'), 'Test Airport',
  'a signed-out visitor can search airports (sign-up)'
);
select throws_ok(
  $$ delete from public.airports where iata = 'ZZA' $$,
  '42501', null, 'but not change them'
);
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e2","role":"authenticated"}';
select lives_ok(
  $$ update public.profiles set home_airport_iata = 'ZZA', home_place_name = 'Campinas'
      where id = '00000000-0000-0000-0000-0000000000e2' $$,
  'a traveller sets their home airport and place'
);
select is(
  (select home_place_name from public.profiles where id = '00000000-0000-0000-0000-0000000000e2'),
  'Campinas', 'and reads them back'
);
select throws_ok(
  $$ update public.profiles set home_airport_iata = 'QQQ'
      where id = '00000000-0000-0000-0000-0000000000e2' $$,
  '23503', null, 'only a known airport'
);
select throws_ok(
  $$ update public.profiles set home_place_name = ''
      where id = '00000000-0000-0000-0000-0000000000e2' $$,
  '23514', null, 'an empty place name is refused (null clears it)'
);
select lives_ok(
  $$ update public.profiles set home_airport_iata = null, home_place_name = null
      where id = '00000000-0000-0000-0000-0000000000e2' $$,
  'the home city can be cleared'
);

select * from finish();
rollback;
