// Run: node --test scripts/*.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import {
  baselineProblems,
  fixedVersions,
  ignoredGhsas,
  newFixes,
} from './check-ignored-advisories.mjs';
import { repoRootOf } from './repo-root.mjs';

const WORKSPACE = `
overrides:
  zod: ^4.6.7

auditConfig:
  ignoreGhsas:
    # braces, no patched version.
    - GHSA-vfj7-8cjw-p6xm
    # decode-uri-component, ESM-only fix.
    - GHSA-qr28-fpjm-wq7f
`;

/** GitHub's advisory API as a map of canned answers: `fetch` for check-ignored-advisories. */
class FakeAdvisoryApi {
  /** @param {Record<string, Record<string, string | null>>} fixes */
  constructor(fixes) {
    this.fixes = fixes;
    /** @type {string[]} */
    this.asked = [];
  }

  /** @param {string} id */
  fetchFixes = async (id) => {
    this.asked.push(id);
    if (!(id in this.fixes)) throw new Error(`unknown advisory ${id}`);
    return this.fixes[id];
  };
}

test('the ignored advisories are read from auditConfig.ignoreGhsas, comments skipped', () => {
  assert.deepEqual(ignoredGhsas(WORKSPACE), ['GHSA-vfj7-8cjw-p6xm', 'GHSA-qr28-fpjm-wq7f']);
});

test('an advisory listed without a baseline, or a baseline left behind, is a problem', () => {
  const baseline = { 'GHSA-vfj7-8cjw-p6xm': { braces: null }, 'GHSA-old': { x: null } };
  assert.deepEqual(baselineProblems(['GHSA-vfj7-8cjw-p6xm', 'GHSA-qr28-fpjm-wq7f'], baseline), [
    'GHSA-qr28-fpjm-wq7f is ignored but has no entry in scripts/ignored-advisories.json',
    'GHSA-old is in scripts/ignored-advisories.json but no longer ignored; remove it',
  ]);
});

test('the fixed npm versions are read from an advisory', () => {
  const advisory = {
    vulnerabilities: [
      { package: { ecosystem: 'npm', name: 'braces' }, first_patched_version: '3.0.4' },
      { package: { ecosystem: 'pip', name: 'other' }, first_patched_version: '1.0' },
      { package: { ecosystem: 'npm', name: 'zod' }, first_patched_version: null },
    ],
  };
  assert.deepEqual(fixedVersions(advisory), { braces: '3.0.4', zod: null });
});

test('a fix that shipped since the advisory was ignored is reported; an unchanged one is not', async () => {
  const api = new FakeAdvisoryApi({
    'GHSA-vfj7-8cjw-p6xm': { braces: '3.0.4' },
    'GHSA-qr28-fpjm-wq7f': { 'decode-uri-component': '0.5.1' },
  });
  const baseline = {
    'GHSA-vfj7-8cjw-p6xm': { braces: null },
    'GHSA-qr28-fpjm-wq7f': { 'decode-uri-component': '0.5.1' },
  };
  const found = await newFixes(baseline, api.fetchFixes);
  assert.deepEqual(found, [
    'GHSA-vfj7-8cjw-p6xm: braces now has a fix (3.0.4; none when ignored). Update or override it and drop the advisory from auditConfig.ignoreGhsas.',
  ]);
  assert.deepEqual(api.asked, ['GHSA-vfj7-8cjw-p6xm', 'GHSA-qr28-fpjm-wq7f']);
});

test('the real ignore list and its baseline agree', () => {
  const root = repoRootOf(import.meta.url);
  const workspace = readFileSync(`${root}pnpm-workspace.yaml`, 'utf8');
  const baseline = JSON.parse(readFileSync(`${root}scripts/ignored-advisories.json`, 'utf8'));
  assert.deepEqual(baselineProblems(ignoredGhsas(workspace), baseline), []);
});
