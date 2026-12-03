#!/usr/bin/env node
// Ignored advisories (D-049): pnpm-workspace.yaml's auditConfig.ignoreGhsas lists advisories with
// no usable fix that only reach dev tooling, "to be dropped once a fix ships". Nobody checked, so
// node-forge's GHSA-86w9-cpqp-85rv stayed ignored after 1.4.1 fixed it. This compares each one's
// fixed npm versions on GitHub with the ones it had when ignored (scripts/ignored-advisories.json)
// and fails when a new fix shipped. Run weekly by .github/workflows/security.yml.
//
// Usage: node scripts/check-ignored-advisories.mjs   (GH_TOKEN or GITHUB_TOKEN raises the rate limit)
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

import { repoRootOf } from './repo-root.mjs';

const BASELINE_FILE = 'scripts/ignored-advisories.json';

/**
 * @typedef {Record<string, string | null>} FixedVersions  npm package → first fixed version or null
 * @typedef {Record<string, FixedVersions>} Baseline  GHSA id → fixed versions when ignored
 */

/**
 * The GHSA ids under auditConfig.ignoreGhsas.
 * @param {string} workspaceYaml
 * @returns {string[]}
 * @example ignoredGhsas('auditConfig:\n  ignoreGhsas:\n    - GHSA-aaaa-bbbb-cccc') // ['GHSA-aaaa-bbbb-cccc']
 */
export function ignoredGhsas(workspaceYaml) {
  const section = workspaceYaml.split(/^auditConfig:/m)[1] ?? '';
  return [...section.matchAll(/^\s+-\s+(GHSA-[\w-]+)/gm)].map((m) => m[1]);
}

/**
 * Ignored advisories without a baseline entry, and baseline entries no longer ignored.
 * @param {string[]} ignored
 * @param {Baseline} baseline
 * @returns {string[]}
 */
export function baselineProblems(ignored, baseline) {
  const recorded = Object.keys(baseline).filter((id) => id.startsWith('GHSA-'));
  const missing = ignored.filter((id) => !recorded.includes(id));
  const stale = recorded.filter((id) => !ignored.includes(id));
  return [
    ...missing.map((id) => `${id} is ignored but has no entry in ${BASELINE_FILE}`),
    ...stale.map((id) => `${id} is in ${BASELINE_FILE} but no longer ignored; remove it`),
  ];
}

/**
 * The first fixed version of each npm package an advisory names (null when there is none).
 * @param {{ vulnerabilities?: { package: { ecosystem: string, name: string }, first_patched_version: string | null }[] }} advisory
 * @returns {FixedVersions}
 */
export function fixedVersions(advisory) {
  const npm = (advisory.vulnerabilities ?? []).filter((v) => v.package.ecosystem === 'npm');
  return Object.fromEntries(npm.map((v) => [v.package.name, v.first_patched_version ?? null]));
}

/**
 * @param {string} id
 * @param {string} pkg
 * @param {string | null} before
 * @param {string | null} now
 */
function fixMessage(id, pkg, before, now) {
  const was = before ? `${before} when ignored` : 'none when ignored';
  return `${id}: ${pkg} now has a fix (${now}; ${was}). Update or override it and drop the advisory from auditConfig.ignoreGhsas.`;
}

/**
 * The advisories whose fixed versions changed since they were ignored, one line each.
 * @param {Baseline} baseline
 * @param {(id: string) => Promise<FixedVersions>} fetchFixes
 * @returns {Promise<string[]>}
 * @example await newFixes({ 'GHSA-x': { braces: null } }, fetchFixes) // ['GHSA-x: braces now has a fix …']
 */
export async function newFixes(baseline, fetchFixes) {
  const found = [];
  for (const [id, before] of Object.entries(baseline).filter(([k]) => k.startsWith('GHSA-'))) {
    const now = await fetchFixes(id);
    for (const [pkg, version] of Object.entries(now)) {
      if (version && version !== before[pkg]) found.push(fixMessage(id, pkg, before[pkg], version));
    }
  }
  return found;
}

/** @param {string} id @returns {Promise<FixedVersions>} */
async function githubFixes(id) {
  const token = process.env.GH_TOKEN ?? process.env.GITHUB_TOKEN;
  const res = await fetch(`https://api.github.com/advisories/${id}`, {
    headers: {
      Accept: 'application/vnd.github+json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  if (!res.ok) throw new Error(`GitHub answered HTTP ${res.status} for advisory ${id}`);
  return fixedVersions(await res.json());
}

async function main() {
  const root = repoRootOf(import.meta.url);
  const workspace = readFileSync(`${root}pnpm-workspace.yaml`, 'utf8');
  const baseline = JSON.parse(readFileSync(`${root}${BASELINE_FILE}`, 'utf8'));
  const problems = [
    ...baselineProblems(ignoredGhsas(workspace), baseline),
    ...(await newFixes(baseline, githubFixes)),
  ];
  for (const line of problems) console.log(line);
  if (problems.length === 0) console.log('No ignored advisory has a new fix.');
  process.exitCode = problems.length > 0 ? 1 : 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main();
