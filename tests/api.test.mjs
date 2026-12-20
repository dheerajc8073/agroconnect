import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

async function startTestServer() {
  process.env.AGROCONNECT_NO_LISTEN = '1';
  process.env.NODE_ENV = 'production';
  delete process.env.GEMINI_API_KEY;
  delete process.env.OPENROUTER_API_KEY;
  delete process.env.GOV_DATA_API_KEY;

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agroconnect-test-'));
  const prevCwd = process.cwd();
  process.chdir(tmpDir);

  const serverModule = require(path.join(prevCwd, 'dist', 'server.cjs'));
  const app = serverModule.default || serverModule.app;
  const server = await new Promise((resolve) => {
    const srv = app.listen(0, '127.0.0.1', () => resolve(srv));
  });
  const addr = server.address();
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  return {
    baseUrl,
    cleanup: async () => {
      await new Promise((resolve) => server.close(resolve));
      process.chdir(prevCwd);
      fs.rmSync(tmpDir, { recursive: true, force: true });
    },
  };
}

test('AgroConnect API validates inputs and serves fallback mandi & listing routes', async () => {
  const { baseUrl, cleanup } = await startTestServer();
  try {
    const mandiRes = await fetch(`${baseUrl}/api/mandi-prices?state=Karnataka&commodity=Tomato`);
    assert.equal(mandiRes.status, 200);
    const mandiJson = await mandiRes.json();
    assert.equal(mandiJson.status, 'success');
    assert.ok(mandiJson.records.length >= 1);
    assert.ok(mandiJson.records.every((r) => r.state === 'Karnataka'));

    const badChat = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: '   ' }),
    });
    assert.equal(badChat.status, 400);

    const okChat = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: 'How to improve soil health?', lang: 'en' }),
    });
    assert.equal(okChat.status, 200);
    const chatJson = await okChat.json();
    assert.equal(chatJson.status, 'success');
    assert.ok(chatJson.response.length > 10);

    const badListing = await fetch(`${baseUrl}/api/listings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cropName: 123, farmerName: 'Test' }),
    });
    assert.equal(badListing.status, 400);

    const createRes = await fetch(`${baseUrl}/api/listings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        cropName: 'Organic Tomato',
        farmerName: 'Kiran',
        quantity: '200 kg',
        price: '30',
        location: 'Kolar, Karnataka',
        phone: '9876543210',
        cropType: 'Vegetable',
      }),
    });
    assert.equal(createRes.status, 201);
    const created = await createRes.json();
    assert.equal(created.listing.cropName, 'Organic Tomato');

    const badPrice = await fetch(`${baseUrl}/api/listings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        cropName: 'Tomato',
        farmerName: 'Kiran',
        quantity: '10 kg',
        price: '-5',
        location: 'Kolar',
        phone: '9876543210',
      }),
    });
    assert.equal(badPrice.status, 400);

    const badImageUrl = await fetch(`${baseUrl}/api/listings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        cropName: 'Tomato',
        farmerName: 'Kiran',
        quantity: '10 kg',
        price: '25',
        location: 'Kolar',
        phone: '9876543210',
        imageUrl: 'javascript:alert(1)',
      }),
    });
    assert.equal(badImageUrl.status, 400);

    const credImageUrl = await fetch(`${baseUrl}/api/listings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        cropName: 'Tomato',
        farmerName: 'Kiran',
        quantity: '10 kg',
        price: '25',
        location: 'Kolar',
        phone: '9876543210',
        imageUrl: 'https://user:pass@example.com/tomato.jpg',
      }),
    });
    assert.equal(credImageUrl.status, 400);

    const badPhone = await fetch(`${baseUrl}/api/listings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        cropName: 'Tomato',
        farmerName: 'Kiran',
        quantity: '10 kg',
        price: '25',
        location: 'Kolar',
        phone: '123',
      }),
    });
    assert.equal(badPhone.status, 400);

    const filteredListingsRes = await fetch(`${baseUrl}/api/listings?q=Tomato&type=Vegetable`);
    assert.equal(filteredListingsRes.status, 200);
    const filteredListings = await filteredListingsRes.json();
    assert.ok(filteredListings.length >= 1);
    assert.ok(filteredListings.every((l) => l.cropType === 'Vegetable'));

    const listRes = await fetch(`${baseUrl}/api/listings`);
    assert.equal(listRes.status, 200);
    const listings = await listRes.json();
    assert.equal(listings[0].cropName, 'Organic Tomato');

    // Duplicate query params (?state=Karnataka&state=Punjab) must not throw TypeError
    const dupQueryRes = await fetch(`${baseUrl}/api/mandi-prices?state=Karnataka&state=Punjab&commodity=Tomato&commodity=Onion`);
    assert.equal(dupQueryRes.status, 200);
    const dupJson = await dupQueryRes.json();
    assert.ok(dupJson.records.every((r) => r.state === 'Karnataka'));

    // Unknown /api routes must return JSON 404 rather than SPA HTML
    const missingApi = await fetch(`${baseUrl}/api/nonexistent`);
    assert.equal(missingApi.status, 404);
    const missingBody = await missingApi.json();
    assert.equal(missingBody.error, 'API route not found');
  } finally {
    await cleanup();
  }
});
