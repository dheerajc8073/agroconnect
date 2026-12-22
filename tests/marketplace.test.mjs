import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const esbuild = require('esbuild');

function loadMarketplaceHelpers() {
  const result = esbuild.buildSync({
    entryPoints: ['src/utils/marketplace.ts'],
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

const SAMPLE_LISTINGS = [
  {
    id: '1',
    cropName: 'Organic Tomato',
    farmerName: 'Kiran',
    quantity: '200 kg',
    price: '30',
    location: 'Kolar, Karnataka',
    phone: '9876543210',
    cropType: 'Vegetable',
    description: 'Farm fresh tomatoes',
    imageUrl: 'https://example.com/t.jpg',
  },
  {
    id: '2',
    cropName: 'Basmati Rice',
    farmerName: 'Sarabjit',
    quantity: '500 kg',
    price: '65',
    location: 'Amritsar, Punjab',
    phone: '09123456789',
    cropType: 'Grain',
    description: 'Aged organic grain',
    imageUrl: 'https://example.com/r.jpg',
  },
  {
    id: '3',
    cropName: 'Coriander Bundle',
    farmerName: 'Meera',
    quantity: '50 kg',
    price: 'not-a-number',
    location: 'Nashik, Maharashtra',
    phone: '919988776655',
    cropType: 'Vegetable',
    description: '',
    imageUrl: 'https://example.com/c.jpg',
  },
];

test('filterMarketplaceListings trims query and guards invalid price inputs', () => {
  const { filterMarketplaceListings, extractUniqueStates } = loadMarketplaceHelpers();

  assert.deepEqual(extractUniqueStates(SAMPLE_LISTINGS), [
    'Karnataka',
    'Punjab',
    'Maharashtra',
  ]);

  const byQuery = filterMarketplaceListings(SAMPLE_LISTINGS, {
    searchQuery: '  tomato  ',
    selectedType: '',
    selectedState: '',
    maxPrice: '',
  });
  assert.deepEqual(byQuery.map((l) => l.id), ['1']);

  const ignoredBadMax = filterMarketplaceListings(SAMPLE_LISTINGS, {
    searchQuery: '',
    selectedType: '',
    selectedState: '',
    maxPrice: 'abc',
  });
  assert.equal(ignoredBadMax.length, 3);

  const boundedMax = filterMarketplaceListings(SAMPLE_LISTINGS, {
    searchQuery: '',
    selectedType: '',
    selectedState: '',
    maxPrice: '40',
  });
  assert.deepEqual(boundedMax.map((l) => l.id), ['1']);
});

test('buildWhatsAppUrl normalizes 10-digit, 0-prefixed 11-digit, and 91-prefixed numbers', () => {
  const { normalizeIndianWhatsAppPhone, buildWhatsAppUrl } = loadMarketplaceHelpers();

  assert.equal(normalizeIndianWhatsAppPhone('98765-43210'), '919876543210');
  assert.equal(normalizeIndianWhatsAppPhone('09123456789'), '919123456789');
  assert.equal(normalizeIndianWhatsAppPhone('919988776655'), '919988776655');

  const url = buildWhatsAppUrl(SAMPLE_LISTINGS[0]);
  assert.ok(url.startsWith('https://wa.me/919876543210?text='));
  assert.ok(url.includes(encodeURIComponent('Organic Tomato')));
});

test('extractUniqueStates deduplicates case-insensitively and maxPrice excludes blank prices', () => {
  const { extractUniqueStates, filterMarketplaceListings } = loadMarketplaceHelpers();

  const states = extractUniqueStates([
    ...SAMPLE_LISTINGS,
    { ...SAMPLE_LISTINGS[0], id: '4', location: 'Mysuru, karnataka' },
  ]);
  assert.deepEqual(states, ['Karnataka', 'Punjab', 'Maharashtra']);

  const filtered = filterMarketplaceListings(
    [...SAMPLE_LISTINGS, { ...SAMPLE_LISTINGS[0], id: '5', price: '   ' }],
    { searchQuery: '', selectedType: '', selectedState: '', maxPrice: '50' }
  );
  assert.deepEqual(filtered.map((l) => l.id), ['1']);
});

test('filterMarketplaceListings matches state segment without locality false positives and handles trailing commas', () => {
  const {
    extractUniqueStates,
    filterMarketplaceListings,
    normalizeIndianWhatsAppPhone,
  } = loadMarketplaceHelpers();

  const listings = [
    ...SAMPLE_LISTINGS,
    { ...SAMPLE_LISTINGS[0], id: '6', location: 'Punjab Bagh, Delhi' },
    { ...SAMPLE_LISTINGS[0], id: '7', location: 'Bengaluru, Karnataka' },
    { ...SAMPLE_LISTINGS[0], id: '8', location: 'Pune, Maharashtra, ' },
  ];

  // Trailing comma must not drop Maharashtra or insert empty state
  assert.deepEqual(extractUniqueStates(listings), [
    'Karnataka',
    'Punjab',
    'Maharashtra',
    'Delhi',
  ]);

  // Filtering by Punjab must match Amritsar, Punjab (id 2), not Punjab Bagh, Delhi (id 6)
  const punjabOnly = filterMarketplaceListings(listings, {
    searchQuery: '',
    selectedType: '',
    selectedState: 'Punjab',
    maxPrice: '',
  });
  assert.deepEqual(punjabOnly.map((l) => l.id), ['2']);

  // Filtering by Bengal must not false-match Bengaluru, Karnataka
  const bengalOnly = filterMarketplaceListings(listings, {
    searchQuery: '',
    selectedType: '',
    selectedState: 'Bengal',
    maxPrice: '',
  });
  assert.deepEqual(bengalOnly, []);

  // Trailing comma in location still matches Maharashtra
  const mhOnly = filterMarketplaceListings(listings, {
    searchQuery: '',
    selectedType: '',
    selectedState: 'maharashtra',
    maxPrice: '',
  });
  assert.deepEqual(mhOnly.map((l) => l.id), ['3', '8']);

  // International 0091 and +91 0-trunk numbers normalize for wa.me links
  assert.equal(normalizeIndianWhatsAppPhone('00919876543210'), '919876543210');
  assert.equal(normalizeIndianWhatsAppPhone('+91 09876543210'), '919876543210');
});
