import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EMISSIONS_DATA, REPORTING_YEARS } from '../src/data/emissionsData';
import {
  aggregateLedger, comparisonFilters, defaultLedgerFilters, filterLedger, filtersFromParams,
  ledgerLink, ledgerSources, seedDemoLedger, sumTonnes,
} from '../src/data/demoLedger';

test('fiscal-year monthly series, scope breakdown and ledger reconcile for every demo year', () => {
  for (const year of REPORTING_YEARS) {
    const filters = { ...defaultLedgerFilters, year };
    const rows = filterLedger(seedDemoLedger, filters);
    const snapshot = aggregateLedger(rows, filters);
    const expectedMonths = [...new Set(rows.map(row => row.date.slice(0, 7)))].sort((a, b) => {
      const monthA = Number(a.slice(5, 7)); const monthB = Number(b.slice(5, 7));
      return ((monthA + 8) % 12) - ((monthB + 8) % 12);
    }).map(key => new Intl.DateTimeFormat('en', { month: 'short', timeZone: 'UTC' }).format(new Date(`${key}-01T00:00:00Z`)));
    assert.deepEqual(snapshot.monthly.map(month => month.month), expectedMonths);
    assert.equal(snapshot.totalEmissions, sumTonnes(rows, 'location'));
    assert.equal(snapshot.totalEmissions, snapshot.monthly.reduce((sum, month) => sum + month.total, 0));
    assert.equal(snapshot.totalEmissions, Object.values(snapshot.scopes).reduce((sum, scope) => sum + scope.value, 0));
  }
});

test('market accounting changes Scope 2 only and biogenic memo CO₂ stays outside gross', () => {
  const rows = filterLedger(seedDemoLedger, defaultLedgerFilters);
  const location = aggregateLedger(rows, defaultLedgerFilters);
  const market = aggregateLedger(rows, { ...defaultLedgerFilters, basis: 'market' });
  assert.equal(market.scopes.scope1.value, location.scopes.scope1.value);
  assert.equal(market.scopes.scope3.value, location.scopes.scope3.value);
  assert.ok(market.scopes.scope2.value < location.scopes.scope2.value);
  assert.ok(rows.some(row => row.biogenicMemo && row.biogenicMemo > 0));
  assert.equal(sumTonnes(rows.map(row => ({ ...row, biogenicMemo: 999 })), 'location'), location.totalEmissions);
});

test('inclusive dates, leap-year comparison and shared links preserve context', () => {
  const filters = { ...defaultLedgerFilters, year: 2023, from: '2024-02-29', to: '2024-03-08' };
  assert.equal(comparisonFilters(filters)?.from, '2023-02-28');
  const rows = filterLedger(seedDemoLedger, filters);
  assert.equal(rows.length, ledgerSources.length);
  assert.ok(rows.every(row => row.date === '2024-03-08'));
  assert.deepEqual(filtersFromParams(new URLSearchParams(ledgerLink('overview', filters).split('?')[1])), filters);
  assert.equal(filtersFromParams(new URLSearchParams('year=2026&from=2025-01-01')).from, '');
});

test('record precision adds at the ledger display scale', () => {
  const rows = seedDemoLedger.slice(0, 2).map(row => ({ ...row, location: 0.209 }));
  assert.equal(sumTonnes(rows, 'location'), 0.418);
});
