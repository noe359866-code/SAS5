'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const {
  countM3uEntries,
  normalizeGeneratedM3u,
  validateGeneratedM3u,
  guardM3uChange,
} = require('../lib/channelRegenerator');

const channels = [{
  name: 'Canal 10',
  slug: 'canal-10',
  logo: 'https://img.example/canal10.png',
  group: 'Nicaragua',
  urls: [
    { url: 'https://cdn.example/10.m3u8', ua: '', ref: '' },
    { url: 'http://backup.example/10.m3u8', ua: 'Player/1.0', ref: 'https://player.example/' },
  ],
}];
const m3u = [
  '#EXTM3U',
  '# Generada por scripts/m3u-export.mjs',
  '# Fecha: 2026-12-05T00:00:00.000Z',
  '#EXTINF:-1 tvg-id="canal-10" tvg-logo="https://img.example/canal10.png" group-title="Nicaragua",Canal 10',
  'https://cdn.example/10.m3u8',
  '#EXTINF:-1 tvg-id="canal-10-senal-2" tvg-logo="https://img.example/canal10.png" group-title="Nicaragua",Canal 10 · señal 2',
  '#EXTVLCOPT:http-user-agent=Player/1.0',
  '#EXTVLCOPT:http-referrer=https://player.example/',
  'http://backup.example/10.m3u8',
  '',
].join('\n');

describe('channelRegenerator: validar M3U', () => {
  test('confirma un EXTINF y una URL por señal y no considera la fecha al comparar', () => {
    assert.equal(countM3uEntries(m3u), 2);
    assert.deepEqual(validateGeneratedM3u(channels, m3u, 2), { channels: 1, entries: 2 });
    const later = m3u.replace('2026-12-05T00:00:00.000Z', '2026-12-06T00:00:00.000Z');
    assert.equal(normalizeGeneratedM3u(later), normalizeGeneratedM3u(m3u));
  });

  test('rechaza URI faltante, URL sin HTTP(S) e inyección de salto de línea', () => {
    assert.throws(() => validateGeneratedM3u(channels, m3u.replace('http://backup.example/10.m3u8\n', ''), 2), /no tiene URL|recuento inconsistente/);
    assert.throws(() => validateGeneratedM3u([{
      ...channels[0], urls: [{ url: 'file:///tmp/channel.m3u8' }],
    }], '#EXTM3U\n#EXTINF:-1,Canal\nfile:///tmp/channel.m3u8\n', 1), /no usa HTTP\(S\)/);
    assert.throws(() => validateGeneratedM3u([{
      ...channels[0], name: 'Canal 10\n#EXTINF:-1,inyectado',
    }], m3u, 2), /caracteres de control/);
  });
});

describe('channelRegenerator: guardas de tamaño', () => {
  const old = `#EXTM3U\n${Array.from({ length: 1000 }, (_, i) => `#EXTINF:-1,Canal ${i}`).join('\n')}\n`;

  test('permite cambios dentro del umbral y frena una reducción masiva', () => {
    assert.equal(guardM3uChange(old, 500, { maxDropPct: 50 }).ok, true, 'el límite exacto se permite');
    const tooSmall = guardM3uChange(old, 499, { maxDropPct: 50 });
    assert.equal(tooSmall.ok, false);
    assert.match(tooSmall.reason, /reducción excesiva/);
    assert.equal(guardM3uChange(old, 1000).ok, true);
  });

  test('frena crecimiento wildcard y permite un cambio grande explícitamente autorizado', () => {
    const tooLarge = guardM3uChange(old, 4001, { maxGrowthFactor: 4 });
    assert.equal(tooLarge.ok, false);
    assert.match(tooLarge.reason, /crecimiento anómalo/);
    assert.equal(guardM3uChange(old, 5000, { allowLargeChange: true }).ok, true);
  });
});
