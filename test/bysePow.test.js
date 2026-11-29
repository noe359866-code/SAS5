'use strict';

/**
 * Byse protegido: prueba de trabajo y sello AES-256-GCM (`lib/bysePow.js`).
 *
 * El hash del reproductor no tiene vectores publicados: se comprueba contra sí
 * mismo (una solución resuelta cumple el predicado y el menor `s` es el primero
 * que lo cumple) y contra el recorrido completo, cifrando un registro con Node y
 * abriéndolo con el módulo. Las medidas reales de la cadena están en
 * `.probe/br-worker.md` y `.probe/br-probe{5,6,7}.md`.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');

const {
  grHash,
  leadingZeroBits,
  powMeets,
  solvePow,
  viewerFingerprint,
  openPlaybackSeal,
  sealExpiresAt,
  POW_MAX_DIFFICULTY,
} = require('../lib/bysePow');

/** Sello de prueba: 30 partes, con la clave repartida según la regla de la versión. */
function buildSeal(record, { version = 18, dropVersion = false } = {}) {
  const key = crypto.randomBytes(32);
  const parts = [];
  for (let i = 1; i <= 30; i += 1) parts.push(crypto.randomBytes(16).toString('base64url'));
  parts[version - 1] = key.subarray(0, 16).toString('base64url');
  parts[30 - version] = key.subarray(16).toString('base64url');
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const payload = Buffer.concat([
    cipher.update(JSON.stringify(record)), cipher.final(), cipher.getAuthTag(),
  ]);
  return {
    algorithm: 'AES-256-GCM',
    iv: iv.toString('base64url'),
    payload: payload.toString('base64url'),
    key_parts: parts,
    ...(dropVersion ? {} : { version: String(version) }),
    expires_at: '2026-11-29T21:17:27.635986727Z',
  };
}

test('la prueba de trabajo: el digesto es estable y el predicado se cumple', () => {
  const bytes = new TextEncoder().encode('nonce-de-prueba:0');
  const first = grHash(bytes);
  assert.equal(first.length, 8);
  assert.deepEqual([...grHash(bytes)], [...first], 'el mismo texto da el mismo digesto');
  assert.notDeepEqual([...grHash(new TextEncoder().encode('nonce-de-prueba:1'))], [...first]);
  // Los ceros a la izquierda se cuentan palabra a palabra.
  assert.equal(leadingZeroBits(new Uint32Array([0, 0, 1])), 64 + 31);
  assert.equal(leadingZeroBits(new Uint32Array([1])), 31);
  assert.equal(leadingZeroBits(new Uint32Array([0])), 32);
});

test('solvePow encuentra el menor s y lo comprueba powMeets', () => {
  const prefix = 'nonce-corto:';
  const solved = solvePow(prefix, 8);
  assert.ok(solved, 'no resolvió dificultad 8');
  assert.ok(solved.tries >= 1);
  assert.equal(powMeets(prefix, solved.solution, 8), true);
  assert.equal(powMeets(prefix, solved.solution, 8 + POW_MAX_DIFFICULTY), false);
  // Es el **menor**: ningún candidato anterior cumple.
  for (let candidate = 0; candidate < Number(solved.solution); candidate += 1) {
    assert.equal(powMeets(prefix, String(candidate), 8), false, `s=${candidate} no debería cumplir`);
  }
  // Dificultad 0 no pide trabajo.
  assert.deepEqual(solvePow(prefix, 0), { solution: '0', tries: 0, ms: 0 });
});

test('solvePow se rinde con el presupuesto agotado o una dificultad absurda', () => {
  assert.equal(solvePow('x:', POW_MAX_DIFFICULTY, { budgetMs: 1 }), null);
  assert.equal(solvePow('x:', POW_MAX_DIFFICULTY + 1), null, 'por encima del tope no se intenta');
  // El reloj inyectado permite agotar el presupuesto sin esperar.
  let now = 0;
  assert.equal(solvePow('x:', 20, { budgetMs: 10, now: () => (now += 50) }), null);
});

test('la huella del espectador tiene la forma que pide el visor', () => {
  const fingerprint = viewerFingerprint();
  assert.match(fingerprint.token, /^[0-9a-f]{32}$/);
  assert.match(fingerprint.viewer_id, /^[0-9a-f]{16}$/);
  assert.match(fingerprint.device_id, /^[0-9a-f]{16}$/);
  assert.equal(typeof fingerprint.confidence, 'number');
  assert.notEqual(fingerprint.token, viewerFingerprint().token, 'cada espectador es distinto');
  // Sin generador aleatorio sigue devolviendo la forma (no lanza).
  assert.match(viewerFingerprint(null).token, /^[0-9a-f]{32}$/);
});

test('el sello se abre con la regla de la versión y devuelve el registro', async () => {
  const record = {
    poster_url: 'https://pomfy.my/p.jpg',
    generated_at: '2026-11-29T21:02:27Z',
    sources: [{ url: 'https://cdn.example/hls2/.urlset/master.m3u8?t=1', label: '1080p', quality: 'x', height: 1080, mime_type: 'application/vnd.apple.mpegurl' }],
    tracks: [],
  };
  for (const version of [1, 8, 18, 20]) {
    const opened = await openPlaybackSeal(buildSeal(record, { version }));
    assert.deepEqual(opened, record, `versión ${version}`);
  }
  // Sin `version` el sello no se abre: la clave son dos de las treinta partes y
  // solo la versión dice cuáles. El descifrado por ordenaciones de
  // `lib/mediaParse.js` (visor Byse simple, dos partes) no las puede probar todas.
  assert.equal(await openPlaybackSeal(buildSeal(record, { dropVersion: true })), null);
});

test('un sello ajeno o roto no se abre: devuelve null en vez de lanzar', async () => {
  const seal = buildSeal({ sources: [] });
  seal.payload = crypto.randomBytes(64).toString('base64url');
  assert.equal(await openPlaybackSeal(seal), null);
  assert.equal(await openPlaybackSeal(null), null);
  assert.equal(await openPlaybackSeal({ algorithm: 'AES-256-GCM', iv: 'x', payload: 'y', key_parts: [] }), null);
  assert.equal(await openPlaybackSeal({ ...buildSeal({ sources: [] }), algorithm: 'AES-128-CBC' }), null);
});

test('la caducidad del sello pasa a segundos de Unix', () => {
  const seal = buildSeal({ sources: [] });
  assert.equal(sealExpiresAt(seal), Math.floor(Date.parse('2026-11-29T21:17:27.635986727Z') / 1000));
  assert.equal(sealExpiresAt({}), null);
  assert.equal(sealExpiresAt({ expires_at: 'no-es-una-fecha' }), null);
});
