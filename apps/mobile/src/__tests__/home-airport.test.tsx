import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, userEvent } from '@testing-library/react-native';
import type { HomeAirport } from '@wayfarer/shared';
import type { ReactNode } from 'react';

import {
  airportSearchPattern,
  homeFromAirport,
  rankAirports,
  type Airport,
  type AirportSearch,
} from '@/features/profile/airports-api';
import { HomeAirportField } from '@/features/profile/home-airport-field';
import '@/lib/i18n';

const VCP: Airport = {
  iata: 'VCP',
  name: 'Viracopos International Airport',
  city: 'Campinas',
  countryCode: 'BR',
  kind: 'large',
};
const GRU: Airport = {
  iata: 'GRU',
  name: 'Guarulhos International Airport',
  city: 'São Paulo',
  countryCode: 'BR',
  kind: 'large',
};
const CPQ: Airport = { ...VCP, iata: 'CPQ', name: 'Amarais Airport', kind: 'small' };

/** Answers searches from a fixed list, matching like the database's `ilike` on `search_key`. */
class FakeAirportSearch implements AirportSearch {
  patterns: string[] = [];
  constructor(private readonly airports: Airport[]) {}
  async find(pattern: string) {
    this.patterns.push(pattern);
    const needle = pattern.replaceAll('%', '');
    return this.airports.filter((a) =>
      `${a.city} ${a.name} ${a.iata}`
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .toLowerCase()
        .includes(needle),
    );
  }
  async get(iata: string) {
    return this.airports.find((a) => a.iata === iata) ?? null;
  }
}

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe('airport search', () => {
  test('a query becomes an accent-free ilike pattern without wildcards of its own', () => {
    expect(airportSearchPattern(' São  ')).toBe('%sao%');
    expect(airportSearchPattern('50%_off,(x)')).toBe('%50offx%');
  });

  test('one letter is not enough to search', () => {
    expect(airportSearchPattern('s')).toBeNull();
    expect(airportSearchPattern('  ')).toBeNull();
  });

  test('an exact code comes first, then bigger airports', () => {
    expect(rankAirports([CPQ, GRU, VCP], 'vcp').map((a) => a.iata)).toEqual(['VCP', 'GRU', 'CPQ']);
    expect(rankAirports([CPQ, VCP], 'campinas').map((a) => a.iata)).toEqual(['VCP', 'CPQ']);
  });

  test("picking an airport makes its city the traveller's home", () => {
    expect(homeFromAirport(VCP)).toEqual({ iata: 'VCP', placeName: 'Campinas' });
    expect(homeFromAirport({ ...VCP, city: '' })).toEqual({ iata: 'VCP', placeName: VCP.name });
  });
});

describe('HomeAirportField', () => {
  function renderField(value: HomeAirport, search = new FakeAirportSearch([VCP, GRU, CPQ])) {
    const onChange = jest.fn();
    render(<HomeAirportField value={value} onChange={onChange} search={search} />, { wrapper });
    return { onChange, search };
  }

  test('searching and picking a city sets home and airport', async () => {
    const { onChange } = renderField(null);
    await userEvent.press(screen.getByRole('button', { name: 'Choose a city' }));
    await userEvent.type(screen.getByLabelText('Search a city, airport or code'), 'campinas');
    await userEvent.press(await screen.findByRole('radio', { name: /Viracopos/ }));
    expect(onChange).toHaveBeenCalledWith({ iata: 'VCP', placeName: 'Campinas' });
  });

  test('changing the airport keeps the home city', async () => {
    const { onChange } = renderField({ iata: 'VCP', placeName: 'Campinas' });
    expect(await screen.findByText(/Viracopos International Airport/)).toBeOnTheScreen();
    await userEvent.press(screen.getByRole('button', { name: 'Change' }));
    await userEvent.type(screen.getByLabelText('Search a city, airport or code'), 'gru');
    await userEvent.press(await screen.findByRole('radio', { name: /Guarulhos/ }));
    expect(onChange).toHaveBeenCalledWith({ iata: 'GRU', placeName: 'Campinas' });
  });

  test('the home city can be removed', async () => {
    const { onChange } = renderField({ iata: 'VCP', placeName: 'Campinas' });
    await userEvent.press(screen.getByRole('button', { name: 'Remove' }));
    expect(onChange).toHaveBeenCalledWith(null);
  });
});
