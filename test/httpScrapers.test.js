'use strict';
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { fetchJson, fetchText } = require('../lib/http');
const { extractEmbed } = require('../lib/extractors');
const originalFetch = global.fetch;
after(() => { global.fetch = originalFetch; });

test('el límite de bytes también se aplica al JSON de proveedores', async () => {
  global.fetch = async () => new Response('{"texto":"ááá"}');
  const url = 'https://example.com/api?token=secreto';
  await assert.rejects(fetchJson(url, { maxBytes: 12 }), err => {
    assert.match(err.message, /Respuesta demasiado grande/);
    assert.doesNotMatch(err.message, /secreto|token/);
    return true;
  });
  assert.deepEqual(await fetchJson(url, { maxBytes: 100 }), { texto: 'ááá' });
});

test('el límite de texto cuenta bytes y no caracteres, incluso sin content-length', async () => {
  global.fetch = async () => new Response('ááá');
  await assert.rejects(fetchText('https://example.com/', { maxBytes: 5 }), /Respuesta demasiado grande/);
  assert.equal(await fetchText('https://example.com/', { maxBytes: 6 }), 'ááá');
});

test('una respuesta de error enorme conserva el código sin consumir el cuerpo completo', async () => {
  let cancelled = false;
  global.fetch = async () => new Response(new ReadableStream({
    pull(controller) { controller.enqueue(new Uint8Array(70000)); },
    cancel() { cancelled = true; },
  }), { status: 503 });
  await assert.rejects(fetchJson('https://example.com/?secret=1'), err => err.status === 503 && !err.message.includes('secret'));
  assert.equal(cancelled, true);
});

test('los extractores conservan el estado HTTP en lugar de disfrazar un 404 como fallo de red', async () => {
  global.fetch = async () => new Response('not found', { status: 404 });
  const result = await extractEmbed('https://mixdrop.top/e/abc');
  assert.equal(result.reason, 'http-404');
  assert.equal(result.ok, false);
});

test('Streamtape no oculta un error transitorio del segundo salto', async () => {
  let calls = 0;
  global.fetch = async () => ++calls === 1
    ? new Response('<div id="robotlink">//streamtape.com/get_video?id=abc</div>')
    : new Response('unavailable', { status: 503 });
  const result = await extractEmbed('https://streamtape.com/e/abc');
  assert.equal(calls, 2);
  assert.equal(result.reason, 'http-503');
});

test('Mixdrop y OK.ru no sirven clips de muestra como si fueran películas', async () => {
  global.fetch = async () => new Response('MDCore.wurl="https://example.com/big_buck_bunny.mp4";');
  const mixdrop = await extractEmbed('https://mixdrop.top/e/abc');
  assert.equal(mixdrop.ok, false);
  const options = JSON.stringify({ flashvars: { metadata: JSON.stringify({ ondemandHls: 'https://example.com/big_buck_bunny.m3u8' }) } }).replace(/"/g, '&quot;');
  global.fetch = async () => new Response(`<div data-options="${options}"></div>`);
  const okru = await extractEmbed('https://ok.ru/videoembed/123');
  assert.equal(okru.ok, false);
});
