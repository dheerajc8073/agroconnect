import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const esbuild = require('esbuild');

function loadListingForm() {
  const result = esbuild.buildSync({
    entryPoints: ['src/utils/listingForm.ts'],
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

test('validateAndBuildListingPayload trims fields and enforces 10-digit phone', () => {
  const { validateAndBuildListingPayload, DEFAULT_LISTING_IMAGE } = loadListingForm();

  const badPhone = validateAndBuildListingPayload({
    cropName: 'Tomato',
    cropType: 'Vegetable',
    farmerName: 'Asha',
    quantity: '100 kg',
    price: '35',
    phone: '987654321012',
    location: 'Kolar',
    description: '',
  });
  assert.equal(badPhone.ok, false);

  const ok = validateAndBuildListingPayload({
    cropName: '  Organic Tomato  ',
    cropType: 'Vegetable',
    farmerName: '  Asha  ',
    quantity: ' 100 kg ',
    price: '35',
    phone: '+91-9876543210'.slice(-10),
    location: ' Kolar, KA ',
    description: ' Fresh harvest ',
  });
  assert.equal(ok.ok, true);
  assert.equal(ok.payload.cropName, 'Organic Tomato');
  assert.equal(ok.payload.farmerName, 'Asha');
  assert.equal(ok.payload.quantity, '100 kg');
  assert.equal(ok.payload.location, 'Kolar, KA');
  assert.equal(ok.payload.imageUrl, DEFAULT_LISTING_IMAGE);

  const badPrice = validateAndBuildListingPayload({
    cropName: 'Tomato',
    cropType: 'Vegetable',
    farmerName: 'Asha',
    quantity: '100 kg',
    price: '35abc',
    phone: '9876543210',
    location: 'Kolar',
    description: '',
  });
  assert.equal(badPrice.ok, false);

  const badImg = validateAndBuildListingPayload({
    cropName: 'Tomato',
    cropType: 'Vegetable',
    farmerName: 'Asha',
    quantity: '100 kg',
    price: '35',
    phone: '9876543210',
    location: 'Kolar',
    description: '',
    imageUrl: 'javascript:alert(1)',
  });
  assert.equal(badImg.ok, false);

  const validImg = validateAndBuildListingPayload({
    cropName: 'Tomato',
    cropType: 'Vegetable',
    farmerName: 'Asha',
    quantity: '100 kg',
    price: '35',
    phone: '9876543210',
    location: 'Kolar',
    description: '',
    imageUrl: ' https://example.com/tomato.jpg ',
  });
  assert.equal(validImg.ok, true);
  assert.equal(validImg.payload.imageUrl, 'https://example.com/tomato.jpg');

  for (const unsafeUrl of [
    'https://user:secret@example.com/tomato.jpg',
    'https://example.com\\tomato.jpg',
    '/\\evil.com/tomato.png',
  ]) {
    const rejected = validateAndBuildListingPayload({
      cropName: 'Tomato',
      cropType: 'Vegetable',
      farmerName: 'Asha',
      quantity: '100 kg',
      price: '35',
      phone: '9876543210',
      location: 'Kolar',
      description: '',
      imageUrl: unsafeUrl,
    });
    assert.equal(rejected.ok, false);
  }
});

test('validateAndBuildListingPayload normalizes Indian phone prefixes, decimal prices, and enforces field limits', () => {
  const { validateAndBuildListingPayload, normalizeListingPhone } = loadListingForm();

  assert.equal(normalizeListingPhone('+91 98765-43210'), '9876543210');
  assert.equal(normalizeListingPhone('09876543210'), '9876543210');
  assert.equal(normalizeListingPhone('00919876543210'), '9876543210');
  assert.equal(normalizeListingPhone('+91 09876543210'), '9876543210');

  const decimalAndPrefixed = validateAndBuildListingPayload({
    cropName: 'Tomato',
    cropType: '',
    farmerName: 'Asha',
    quantity: '100 kg',
    price: '24.50',
    phone: '+91 98765-43210',
    location: 'Kolar, Karnataka',
    description: 'Fresh harvest',
  });
  assert.equal(decimalAndPrefixed.ok, true);
  assert.equal(decimalAndPrefixed.payload.phone, '9876543210');
  assert.equal(decimalAndPrefixed.payload.price, '24.5');
  assert.equal(decimalAndPrefixed.payload.cropType, 'Other');

  const base = {
    cropName: 'Tomato',
    cropType: 'Vegetable',
    farmerName: 'Asha',
    quantity: '100 kg',
    price: '35',
    phone: '9876543210',
    location: 'Kolar',
    description: 'Fresh harvest',
  };

  assert.equal(
    validateAndBuildListingPayload({ ...base, cropName: 'a'.repeat(121) }).ok,
    false
  );
  assert.equal(
    validateAndBuildListingPayload({ ...base, farmerName: 'a'.repeat(121) }).ok,
    false
  );
  assert.equal(
    validateAndBuildListingPayload({ ...base, quantity: 'a'.repeat(61) }).ok,
    false
  );
  assert.equal(
    validateAndBuildListingPayload({ ...base, location: 'a'.repeat(121) }).ok,
    false
  );
  assert.equal(
    validateAndBuildListingPayload({ ...base, description: 'a'.repeat(1001) }).ok,
    false
  );
  assert.equal(
    validateAndBuildListingPayload({ ...base, cropType: 'a'.repeat(41) }).ok,
    false
  );
  assert.equal(
    validateAndBuildListingPayload({ ...base, price: '9'.repeat(33) }).ok,
    false
  );
  assert.equal(
    validateAndBuildListingPayload({
      ...base,
      imageUrl: `https://example.com/${'a'.repeat(2048)}.jpg`,
    }).ok,
    false
  );
});
