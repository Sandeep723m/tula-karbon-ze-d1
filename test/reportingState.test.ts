import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { defaultLedgerFilters, seedDemoLedger } from '../src/data/demoLedger';
import { CompletenessLine, EmptyInventory, reportingRows } from '../src/components/workspace/ReportingState';

test('reportable figures retain a measured zero and exclude returned or unavailable amounts', () => {
  const fuel = seedDemoLedger.find(row => row.source === 'fuel')!;
  const grid = seedDemoLedger.find(row => row.source === 'grid')!;
  const zero = { ...fuel, location: 0 };
  const rows = [zero, { ...fuel, status: 'Returned' as const }, { ...grid, market: undefined }];
  assert.deepEqual(reportingRows(rows, 'market'), [zero]);
  assert.equal(reportingRows(rows, 'location').length, 2);
});

test('day-one and filtered-empty states provide different explanations and actions', () => {
  const filters = { ...defaultLedgerFilters, scope: 'scope2' };
  const read = (allRows: typeof seedDemoLedger) => renderToStaticMarkup(createElement(EmptyInventory, { allRows, filters, page: 'records' }));
  assert.match(read([]), /Nothing measured yet/);
  assert.match(read([]), /Add the first record/);
  assert.match(read(seedDemoLedger), /No records match these filters/);
  assert.match(read(seedDemoLedger), /Scope 2/);
});

test('completeness communicates each state in text with its exclusion count and action', () => {
  for (const state of ['Final', 'Provisional', 'Stale'] as const) {
    const html = renderToStaticMarkup(createElement(CompletenessLine, {
      state, coverage: '2 of 2 facilities reported', excluded: 1,
      action: { href: '#records', label: 'Review records' },
    }));
    assert.match(html, new RegExp(state));
    assert.match(html, /1 excluded/);
    assert.match(html, /href="#records"/);
  }
});

test('approval scenarios preserve the worked totals, coverage, exclusions and stale revision', async () => {
  const { approvalFixture, sampleReportingRange } = await import('../src/data/approvalScenarios');
  const { sumTonnes, ledgerSites } = await import('../src/data/demoLedger');
  const complete = approvalFixture('complete');
  const partial = approvalFixture('partial');
  const blocked = approvalFixture('blocked');
  assert.equal(approvalFixture('day-one').rows.length, 0);
  assert.equal(new Set(complete.rows.map(row => row.site)).size, ledgerSites.length);
  assert.equal(new Set(partial.rows.map(row => row.site)).size, ledgerSites.length);
  assert.equal(sumTonnes(complete.rows, 'location'), 2806.4);
  assert.equal(sumTonnes(partial.rows, 'location'), 1644.2);
  assert.equal(sumTonnes(reportingRows(blocked.rows, 'location'), 'location'), 2764.6);
  const returned = blocked.rows.filter(row => row.status === 'Returned');
  assert.equal(returned.length, 2);
  assert.deepEqual(sampleReportingRange(2764.6, sumTonnes(returned, 'location')), { lower: 2764.6, upper: 2806.4 });
  const stale = approvalFixture('stale');
  assert.notEqual(stale.revision, stale.calculatedRevision);
});
