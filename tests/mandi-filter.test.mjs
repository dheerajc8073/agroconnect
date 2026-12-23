import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const esbuild = require('esbuild');

function loadMandiFilter() {
  const result = esbuild.buildSync({
    entryPoints: ['src/utils/mandiFilter.ts'],
    bundle: true,
    write: false,
    format: 'cjs',
    platform: 'node',
  });
  const mod = { exports: {} };
  const loader = new Function('module', 'exports', result.outputFiles[0].text);
  loader(mod, mod.exports);
  return mod.exports;
}

const SAMPLE_RECORDS = [
  {
    state: 'Karnataka',
    district: 'Kolar',
    market: 'Kolar Mandi',
    commodity: 'Tomato',
    variety: 'Hybrid',
    arrival_date: '2026-12-16',
    min_price: '1200',
    max_price: '2200',
    modal_price: '1800',
  },
  {
    state: 'Maharashtra',
    district: 'Nashik',
    market: 'Lasalgaon',
    commodity: 'Onion',
    variety: 'Red',
    arrival_date: '2026-12-16',
    min_price: '1800',
    max_price: '2800',
    modal_price: '2400',
  },
  {
    state: 'Punjab',
    district: 'Ludhiana',
    market: 'Ludhiana',
    commodity: 'Wheat',
    variety: 'SH-1',
    arrival_date: '2026-12-16',
    min_price: '2000',
    max_price: '2400',
    modal_price: 'N/A',
  },
];

test('filterMandiRecords trims commodity queries and validates min/max bounds', () => {
  const { filterMandiRecords } = loadMandiFilter();

  const tomato = filterMandiRecords(SAMPLE_RECORDS, {
    searchCommodity: '  tomato  ',
    minPriceFilter: '',
    maxPriceFilter: '',
  });
  assert.deepEqual(tomato.map((r) => r.commodity), ['Tomato']);

  const bounded = filterMandiRecords(SAMPLE_RECORDS, {
    searchCommodity: '',
    minPriceFilter: '1500',
    maxPriceFilter: '2000',
  });
  assert.deepEqual(bounded.map((r) => r.commodity), ['Tomato']);

  // Non-numeric filter input is safely ignored rather than dropping valid records
  const badBound = filterMandiRecords(SAMPLE_RECORDS, {
    searchCommodity: '',
    minPriceFilter: 'not-a-num',
    maxPriceFilter: '-10',
  });
  assert.equal(badBound.length, 3);

  // Blank modal_price must not coerce to 0 under price bounds
  const withBlank = [
    ...SAMPLE_RECORDS,
    { ...SAMPLE_RECORDS[0], commodity: 'Potato', modal_price: '   ' },
  ];
  const zeroBounded = filterMandiRecords(withBlank, {
    searchCommodity: '',
    minPriceFilter: '0',
    maxPriceFilter: '2000',
  });
  assert.deepEqual(zeroBounded.map((r) => r.commodity), ['Tomato']);

  // Inverted bounds return empty immediately
  const inverted = filterMandiRecords(SAMPLE_RECORDS, {
    searchCommodity: '',
    minPriceFilter: '3000',
    maxPriceFilter: '1000',
  });
  assert.deepEqual(inverted, []);
});

test('filterMandiRecords parses comma-formatted modal_price and rejects punctuation-only values', () => {
  const { filterMandiRecords } = loadMandiFilter();

  const records = [
    ...SAMPLE_RECORDS,
    { ...SAMPLE_RECORDS[0], commodity: 'Garlic', modal_price: '2,800' },
    { ...SAMPLE_RECORDS[0], commodity: 'Chilli', modal_price: ',,,' },
    { ...SAMPLE_RECORDS[0], commodity: 1234, modal_price: '1900' },
  ];

  const bounded = filterMandiRecords(records, {
    searchCommodity: '',
    minPriceFilter: '2500',
    maxPriceFilter: '3000',
  });
  assert.deepEqual(bounded.map((r) => r.commodity), ['Garlic']);

  const nonStringCommodity = filterMandiRecords(records, {
    searchCommodity: '123',
    minPriceFilter: '',
    maxPriceFilter: '',
  });
  assert.equal(nonStringCommodity.length, 1);
  assert.equal(nonStringCommodity[0].commodity, 1234);
});
