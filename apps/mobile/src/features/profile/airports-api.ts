// Airports a traveller can fly from ("When to travel?" plan, phase 1). Public reference data
// (OurAirports, written by the data pipeline), searched by city, airport name or IATA code
// through the accent-free `search_key` column, signed out too (sign-up).
import { useQuery } from '@tanstack/react-query';
import type { HomeAirport } from '@wayfarer/shared';

import { normalizeSearch } from '@/features/destinations/search';
import { supabase, unwrap } from '@/lib/supabase';

export type AirportKind = 'large' | 'medium' | 'small';

export type Airport = {
  iata: string;
  name: string;
  city: string;
  countryCode: string;
  kind: AirportKind;
};

/** Where airports come from; injected so screens and tests can swap it (see FakeAirportSearch). */
export interface AirportSearch {
  /** Airports whose search key matches an `ilike` pattern from `airportSearchPattern`. */
  find(pattern: string): Promise<Airport[]>;
  get(iata: string): Promise<Airport | null>;
}

const MIN_QUERY_LENGTH = 2;
const MAX_RESULTS = 20;
const KIND_ORDER: Record<AirportKind, number> = { large: 0, medium: 1, small: 2 };
const AIRPORT_COLUMNS = 'iata, name, city, country_code, kind';

/**
 * The `ilike` pattern for what the traveller typed; null while it is too short. Characters with
 * a meaning in `ilike` or in PostgREST filters are dropped.
 * @example airportSearchPattern(' São ') // '%sao%'
 */
export function airportSearchPattern(query: string): string | null {
  const text = normalizeSearch(query)
    .replace(/[%_,()\\]/g, '')
    .replace(/\s+/g, ' ');
  return text.length < MIN_QUERY_LENGTH ? null : `%${text}%`;
}

/**
 * Exact code first, then bigger airports, then by city.
 * @example rankAirports(found, 'vcp')[0].iata // 'VCP'
 */
export function rankAirports(airports: Airport[], query: string): Airport[] {
  const code = query.trim().toUpperCase();
  const score = (a: Airport) => (a.iata === code ? -1 : KIND_ORDER[a.kind]);
  return [...airports].sort((a, b) => score(a) - score(b) || a.city.localeCompare(b.city));
}

/**
 * A picked airport as the traveller's home: its city (its name when it has none).
 * @example homeFromAirport(viracopos) // { iata: 'VCP', placeName: 'Campinas' }
 */
export function homeFromAirport(airport: Airport): NonNullable<HomeAirport> {
  return { iata: airport.iata, placeName: airport.city || airport.name };
}

type AirportRow = { iata: string; name: string; city: string; country_code: string; kind: string };

function airportFromRow(row: AirportRow): Airport {
  return {
    iata: row.iata,
    name: row.name,
    city: row.city,
    countryCode: row.country_code,
    kind: row.kind as AirportKind,
  };
}

/** The airports table through Supabase. */
export const supabaseAirportSearch: AirportSearch = {
  async find(pattern) {
    const rows = unwrap(
      await supabase
        .from('airports')
        .select(AIRPORT_COLUMNS)
        .ilike('search_key', pattern)
        .order('kind')
        .limit(MAX_RESULTS),
    );
    return rows.map(airportFromRow);
  },
  async get(iata) {
    const row = unwrap(
      await supabase.from('airports').select(AIRPORT_COLUMNS).eq('iata', iata).maybeSingle(),
    );
    return row ? airportFromRow(row) : null;
  },
};

export const airportKeys = {
  search: (pattern: string) => ['airports', 'search', pattern] as const,
  one: (iata: string) => ['airports', 'one', iata] as const,
};

/** Airports matching what the traveller typed, best first; idle while the query is too short. */
export function useAirportSearch(query: string, search: AirportSearch = supabaseAirportSearch) {
  const pattern = airportSearchPattern(query);
  return useQuery({
    queryKey: airportKeys.search(pattern ?? ''),
    enabled: pattern !== null,
    staleTime: 24 * 3600_000,
    queryFn: async () => rankAirports(await search.find(pattern!), query),
  });
}

/** One airport by code, e.g. to name the traveller's home airport; idle without a code. */
export function useAirport(iata: string | null, search: AirportSearch = supabaseAirportSearch) {
  return useQuery({
    queryKey: airportKeys.one(iata ?? ''),
    enabled: iata !== null,
    staleTime: 24 * 3600_000,
    queryFn: () => search.get(iata!),
  });
}
