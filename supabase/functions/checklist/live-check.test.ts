import { assertEquals } from 'jsr:@std/assert@1';

import type { FetchJson, FetchJsonOptions } from '../_shared/http.ts';
import { LIVE_TIMEOUT_MS, runLiveChecks, withTimeout } from './live-check.ts';
import type { AdvisoryProvider, FxProvider, WeatherProvider } from './types.ts';

/** Providers answering like the real APIs on a good day. */
class FakeHealthyProviders {
  weather: WeatherProvider = {
    forecast: () =>
      Promise.resolve([{
        date: '2026-10-05',
        tempMinC: 9,
        tempMaxC: 15,
        precipitationMm: 1.2,
        precipitationProbability: 40,
        weatherCode: 3,
      }]),
    climate: () =>
      Promise.resolve({
        month: 10,
        years: 3,
        avgMinC: 8,
        avgMaxC: 14,
        avgPrecipitationMm: 2.6,
        avgRainyDays: 14,
      }),
  };
  fx: FxProvider = () =>
    Promise.resolve({ rate: 1.09, date: '2026-10-04', provider: 'Frankfurter' });
  advisory: AdvisoryProvider = () =>
    Promise.resolve({
      level: 0,
      hasRegionalAdvisory: false,
      textEn: 'Take normal security precautions',
      urlSlug: 'netherlands',
      publishedAt: '2026-09-24',
    });
}

const today = new Date('2026-10-05T06:00:00Z');
/** No pause between the three tries: tests stay fast. */
const noWait = { retryDelaysMs: [0, 0] };

Deno.test('every provider answering in the expected shape passes', async () => {
  const results = await runLiveChecks(new FakeHealthyProviders(), today, noWait);
  assertEquals(results.map((r) => [r.check, r.ok]), [
    ['weather.forecast', true],
    ['weather.climate', true],
    ['fx', true],
    ['advisory', true],
  ]);
});

Deno.test('a provider that fails or changed its answer is reported with the reason', async () => {
  const providers = new FakeHealthyProviders();
  providers.fx = () => Promise.resolve(null);
  providers.advisory = () => Promise.reject(new Error('HTTP 503 from data.international.gc.ca'));
  const failed = (await runLiveChecks(providers, today, noWait)).filter((r) => !r.ok);
  assertEquals(failed, [
    { check: 'fx', ok: false, detail: 'EUR→USD: expected a positive rate, got null' },
    { check: 'advisory', ok: false, detail: 'HTTP 503 from data.international.gc.ca' },
  ]);
});

Deno.test('a forecast without temperatures fails', async () => {
  const providers = new FakeHealthyProviders();
  providers.weather = {
    ...providers.weather,
    forecast: () =>
      Promise.resolve([{
        date: '2026-10-05',
        tempMinC: null,
        tempMaxC: null,
        precipitationMm: null,
        precipitationProbability: null,
        weatherCode: null,
      }]),
  };
  const [forecast] = await runLiveChecks(providers, today, noWait);
  assertEquals(forecast, {
    check: 'weather.forecast',
    ok: false,
    detail: 'expected days with a maximum temperature, got 1 day(s) without',
  });
});

// Regression: Open-Meteo timed out once (2026-11-16, run 43885327730) and answered 503 once
// (2026-11-02), each time opening an issue for a source that worked a minute later.
Deno.test('a provider that fails once and then answers passes', async () => {
  const providers = new FakeHealthyProviders();
  const healthy = providers.weather.forecast;
  let calls = 0;
  providers.weather = {
    ...providers.weather,
    forecast: (q) => ++calls === 1 ? Promise.reject(new Error('timeout')) : healthy(q),
  };
  const [forecast] = await runLiveChecks(providers, today, noWait);
  assertEquals([forecast.ok, calls], [true, 2]);
});

// Regression: on 2026-11-16 Open-Meteo's forecast timed out from GitHub's runners for over an hour
// (runs 43885327730 and 43899135963), so one retry 30 s later was not enough to tell a blip from
// an outage; three tries over about five minutes are (D-049 follow-up, issue #38).
Deno.test('a provider that fails twice and then answers passes, on the third try', async () => {
  const providers = new FakeHealthyProviders();
  const healthy = providers.weather.forecast;
  let calls = 0;
  providers.weather = {
    ...providers.weather,
    forecast: (q) => ++calls < 3 ? Promise.reject(new Error('timeout')) : healthy(q),
  };
  const [forecast] = await runLiveChecks(providers, today, noWait);
  assertEquals([forecast.ok, calls], [true, 3]);
});

Deno.test('a provider still failing after three tries is reported', async () => {
  const providers = new FakeHealthyProviders();
  let calls = 0;
  providers.fx = () => (calls++, Promise.reject(new Error('HTTP 503')));
  const fx = (await runLiveChecks(providers, today, noWait)).find((r) => r.check === 'fx')!;
  assertEquals([fx.ok, fx.detail, calls], [false, 'HTTP 503', 3]);
});

Deno.test('the live probes wait 15 s for an answer, not the app 8 s default', async () => {
  const seen: (FetchJsonOptions | undefined)[] = [];
  const recording: FetchJson = <T>(_url: string, options?: FetchJsonOptions) => {
    seen.push(options);
    return Promise.resolve({} as T);
  };
  const timed = withTimeout(recording, LIVE_TIMEOUT_MS);
  await timed('https://x', { headers: { A: 'b' } });
  assertEquals(seen, [{ headers: { A: 'b' }, timeoutMs: 15_000 }]);
});
