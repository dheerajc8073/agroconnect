import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const esbuild = require('esbuild');

function loadForecastModule() {
  const result = esbuild.buildSync({
    entryPoints: ['src/utils/priceForecast.ts'],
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

test('formatSignedPercent avoids +- sign artifacts', () => {
  const { formatSignedPercent } = loadForecastModule();
  assert.equal(formatSignedPercent(3.24), '+3.2%');
  assert.equal(formatSignedPercent(-2.44), '-2.4%');
  assert.equal(formatSignedPercent(-0.02), '0.0%');
  assert.equal(formatSignedPercent(Number.NaN), '0.0%');
});

test('buildForecastSeries generates contiguous 30-day history and 7-day forecast', () => {
  const { buildForecastSeries } = loadForecastModule();
  const { historicalDays, forecastDays, stats } = buildForecastSeries(
    'Onion',
    () => 0.5,
    new Date('2026-12-15T10:00:00Z')
  );

  assert.equal(historicalDays.length, 30);
  assert.equal(forecastDays.length, 7);
  assert.equal(historicalDays[29].dayIdx, 29);
  assert.equal(forecastDays[0].dayIdx, 30);
  assert.equal(forecastDays[6].dayIdx, 36);
  assert.ok(!stats.expectedChange.startsWith('+-'));
  assert.equal(stats.direction, stats.expectedChange.startsWith('-') ? 'down' : 'up');
});

test('buildForecastSeries rejects Object.prototype keys and falls back safely', () => {
  const { buildForecastSeries } = loadForecastModule();
  for (const key of ['toString', 'constructor', '__proto__']) {
    const { historicalDays, forecastDays, stats } = buildForecastSeries(
      key,
      () => 0.5,
      new Date('2026-12-15T10:00:00Z')
    );
    assert.equal(historicalDays.length, 30);
    assert.equal(forecastDays.length, 7);
    assert.ok(Number.isFinite(stats.avgHistoric));
    assert.ok(Number.isFinite(stats.peakPrice));
  }
});

test('scaleChartX and scaleChartY guard zero denominators cleanly', () => {
  const { scaleChartX, scaleChartY } = loadForecastModule();
  assert.equal(scaleChartX(0, 1, 560, 45), 280);
  assert.equal(scaleChartX(0, 0, 560, 45), 280);
  assert.equal(scaleChartY(20, 20, 20, 220, 25), 110);
  assert.equal(scaleChartY(20, 30, 10, 220, 25), 110);
});

test('resolveForecastCrop maps mandi variants and rejects prototype keys safely', () => {
  const { resolveForecastCrop, buildForecastSeries } = loadForecastModule();

  assert.equal(resolveForecastCrop('maize'), 'Maize');
  assert.equal(resolveForecastCrop('Bajra(Pearl Millet)'), 'Bajra');
  assert.equal(resolveForecastCrop('Red Onion'), 'Onion');
  assert.equal(resolveForecastCrop('Soya Bean'), 'Soya Bean');
  assert.equal(resolveForecastCrop('Unknown Crop'), 'Tomato');
  assert.equal(resolveForecastCrop(''), 'Tomato');
  assert.equal(resolveForecastCrop('toString'), 'Tomato');
  assert.equal(resolveForecastCrop('constructor'), 'Tomato');
  assert.equal(resolveForecastCrop('__proto__'), 'Tomato');

  const { forecastDays, stats } = buildForecastSeries(
    'Bajra(Pearl Millet)',
    () => 0.5,
    new Date('2026-12-15T10:00:00Z')
  );
  assert.equal(forecastDays.length, 7);
  assert.ok(stats.avgHistoric > 18 && stats.avgHistoric < 25);
});
