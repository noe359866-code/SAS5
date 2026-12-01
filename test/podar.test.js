'use strict';

/**
 * Podado de descartados y aviso a GitHub tras un aporte.
 *
 * Sin red: `fetch` se sustituye igual que en test/comunidad.test.js. Lo que se
 * fija aquí:
 *   - el DELETE lleva exactamente el filtro del bot (`rejected` +
 *     `moderated_kind='bot'`), y el historial cae en cascada por la FK que el
 *     SQL debe seguir declarando `on delete cascade`;
 *   - el filtro viaja tal cual al script que llama el workflow;
 *   - el aviso a GitHub solo se manda si `/aportar` está configurado con un
 *     token de dispatch, es fire-and-forget y nunca tumba el envío.
 */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const config = require('../lib/config');
const aportar = require('../lib/aportar');
const pruneDispatch = require('../lib/pruneDispatch');
const verificar = require('../lib/verificar');

const SQL = path.join(__dirname, '..', 'supabase', 'comunidad.sql');
const HASH = 'a'.repeat(40);
const FORM = new URLSearchParams({
  kind: 'torrent', hash: HASH, trackers: 'udp://t.example:1337/announce',
  work: 'tt0133093', type: 'movie', handle: 'maria_p', lang: 'Latino',
}).toString();

function configure(extra = {}) {
  config.reload({
    SUPABASE_URL: 'https://ejemplo.supabase.co',
    SUPABASE_ANON_KEY: 'anon-de-prueba',
    SUPABASE_SECRET_KEY: 'sb_secret_de_prueba',
    ...extra,
  });
}

function conFetch(t, handler) {
  const original = globalThis.fetch;
  const pedidos = [];
  globalThis.fetch = async (url, options = {}) => {
    const destino = String(url);
    pedidos.push({ url: destino, options });
    return handler(destino, options);
  };
  t.after(() => { globalThis.fetch = original; config.reload(null); pruneDispatch.resetPruneThrottle(); });
  pruneDispatch.resetPruneThrottle();
  return pedidos;
}

/** Respuesta con cabeceras (lo que usa `pruneRejected` para leer content-range). */
function respuesta({ status = 200, contentRange = null } = {}) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: (name) => (String(name).toLowerCase() === 'content-range' ? contentRange : null) },
    text: async () => '',
    json: async () => ({}),
  };
}

/* ── Contrato con el SQL ──────────────────────────────────────────────────── */

test('el historial cae en cascada: link_checks enlaza a video_host_links con on delete cascade', () => {
  const sql = fs.readFileSync(SQL, 'utf8');
  const fk = /foreign key \(link_id\) references public\.video_host_links \(id\) on delete cascade/i.exec(sql);
  assert.ok(fk, 'sin on delete cascade, el borrado de un descartado violaría la FK de link_checks');
});

/* ── pruneRejected ────────────────────────────────────────────────────────── */

test('dry-run cuenta con HEAD y no manda ningún DELETE', async (t) => {
  configure();
  const pedidos = conFetch(t, (url, options) => {
    if (options.method === 'HEAD') return respuesta({ contentRange: '*/7' });
    throw new Error(`dry-run no debe llamar a ${options.method}`);
  });

  const resultado = await verificar.pruneRejected({ dryRun: true });
  assert.deepEqual(resultado, { dryRun: true, antes: 7, deleted: 0 });
  assert.equal(pedidos.length, 1);
  assert.equal(pedidos[0].options.method, 'HEAD');
  assert.match(pedidos[0].url, /status=eq\.rejected/);
  assert.match(pedidos[0].url, /moderated_kind=eq\.bot/, 'solo lo que rechazó el bot');
  assert.equal(pedidos[0].options.headers.Prefer, 'count=exact');
});

test('el borrado lleva el filtro del bot y devuelve lo que borró', async (t) => {
  configure();
  const pedidos = conFetch(t, (url, options) => {
    if (options.method === 'HEAD') return respuesta({ contentRange: '*/4' });
    if (options.method === 'DELETE') return respuesta({ contentRange: '0-3/4' });
    throw new Error(`llamada inesperada: ${options.method}`);
  });

  const resultado = await verificar.pruneRejected();
  assert.deepEqual(resultado, { dryRun: false, antes: 4, deleted: 4 });
  const borrado = pedidos.find((p) => p.options.method === 'DELETE');
  assert.ok(borrado, 'debe llamar a DELETE');
  assert.match(borrado.url, /status=eq\.rejected/);
  assert.match(borrado.url, /moderated_kind=eq\.bot/);
  assert.equal(borrado.options.headers.Prefer, 'count=exact');
  assert.equal(borrado.options.headers.apikey, 'sb_secret_de_prueba',
    'el borrado usa la clave secreta, nunca la pública');
});

test('si PostgREST no devuelve el recuento, se informa lo que había (mismo filtro)', async (t) => {
  configure();
  conFetch(t, (url, options) => {
    if (options.method === 'HEAD') return respuesta({ contentRange: '*/3' });
    if (options.method === 'DELETE') return respuesta({ contentRange: null });
    throw new Error('inesperado');
  });
  const resultado = await verificar.pruneRejected();
  assert.equal(resultado.deleted, 3);
});

test('un fallo del DELETE se propaga (el workflow lo ve rojo, no en verde)', async (t) => {
  configure();
  conFetch(t, (url, options) => {
    if (options.method === 'HEAD') return respuesta({ contentRange: '*/2' });
    return respuesta({ status: 500 });
  });
  await assert.rejects(() => verificar.pruneRejected(), /DELETE video_host_links → HTTP 500/);
});

test('sin clave secreta no se toca la base', async (t) => {
  config.reload({ SUPABASE_URL: 'https://x.supabase.co', SUPABASE_ANON_KEY: 'anon-de-prueba' });
  let llamadas = 0;
  conFetch(t, () => { llamadas += 1; return respuesta({}); });
  await assert.rejects(() => verificar.pruneRejected(), /SUPABASE_SECRET_KEY/);
  assert.equal(llamadas, 0);
});

/* ── pruneDispatch (aviso a GitHub) ───────────────────────────────────────── */

test('sin configurar, el aviso no toca la red', async (t) => {
  configure(); // sin GITHUB_*
  let llamadas = 0;
  conFetch(t, () => { llamadas += 1; return respuesta({}); });
  assert.deepEqual(await pruneDispatch.dispatchAporteRecibido(), { ok: false, skipped: 'not-configured' });
  assert.equal(llamadas, 0);
});

test('con token, dispara repository_dispatch con el evento aporte-recibido', async (t) => {
  configure({ GITHUB_DISPATCH_TOKEN: 'ghp_de_prueba', GITHUB_REPOSITORY: 'noe359866-code/SAS5' });
  const pedidos = conFetch(t, () => respuesta({ status: 204 }));

  const resultado = await pruneDispatch.dispatchAporteRecibido();
  assert.deepEqual(resultado, { ok: true });
  assert.equal(pedidos.length, 1);
  assert.equal(pedidos[0].url, 'https://api.github.com/repos/noe359866-code/SAS5/dispatches');
  assert.equal(pedidos[0].options.method, 'POST');
  assert.match(pedidos[0].options.headers.Authorization, /^Bearer ghp_de_prueba$/);
  assert.deepEqual(JSON.parse(pedidos[0].options.body), { event_type: 'aporte-recibido' });
});

test('una tanda de aportes dispara un solo aviso (límite por proceso)', async (t) => {
  configure({ GITHUB_DISPATCH_TOKEN: 'ghp_de_prueba', GITHUB_REPOSITORY: 'noe359866-code/SAS5' });
  const pedidos = conFetch(t, () => respuesta({ status: 204 }));

  assert.deepEqual(await pruneDispatch.dispatchAporteRecibido(), { ok: true });
  assert.deepEqual(await pruneDispatch.dispatchAporteRecibido(), { ok: false, skipped: 'throttled' });
  assert.equal(pedidos.length, 1, 'la segunda llamada no debe pegar a GitHub');
});

test('un fallo de GitHub se informa, no revienta', async (t) => {
  configure({ GITHUB_DISPATCH_TOKEN: 'ghp_de_prueba', GITHUB_REPOSITORY: 'noe359866-code/SAS5' });
  conFetch(t, () => respuesta({ status: 403 }));
  const resultado = await pruneDispatch.dispatchAporteRecibido();
  assert.equal(resultado.ok, false);
  assert.equal(resultado.status, 403);
});

/* ── Integración: el aporte dispara el aviso ──────────────────────────────── */

test('un aporte correcto dispara el dispatch y resuelve igualmente si GitHub falla', async (t) => {
  configure({
    GITHUB_DISPATCH_TOKEN: 'ghp_de_prueba',
    GITHUB_REPOSITORY: 'noe359866-code/SAS5',
  });
  const pedidos = conFetch(t, (url) => {
    if (url.includes('/rest/v1/rpc/submit_link')) {
      return { ok: true, status: 200, json: async () => ({ ok: true, id: 99, status: 'pending' }) };
    }
    if (url.includes('/rest/v1/video_hosts')) {
      return { ok: true, status: 200, json: async () => [] };
    }
    if (url.startsWith('https://api.github.com/')) {
      return { ok: false, status: 500, text: async () => 'boom' };
    }
    return { ok: false, status: 404, json: async () => ({}) };
  });

  const afterAccept = [];
  const outcome = await aportar.handleSubmission({
    bodyText: FORM,
    contentType: 'application/x-www-form-urlencoded',
    ip: '203.0.113.201',
    afterAccept: (promise) => afterAccept.push(promise),
  });

  assert.equal(outcome.status, 200);
  assert.equal(outcome.result.ok, true, 'el aporte entra aunque GitHub falle');
  assert.equal(afterAccept.length, 1, 'el aviso se entrega al runtime para esperar');
  const aviso = await afterAccept[0];
  assert.equal(aviso.ok, false, 'y el fallo se informa sin rechazar la promesa');
  const github = pedidos.find((p) => p.url.startsWith('https://api.github.com/'));
  assert.ok(github, 'debe intentar avisar a GitHub tras un aporte correcto');
});

test('sin configurar GitHub, el aporte no pega a api.github.com', async (t) => {
  configure(); // sin GITHUB_*
  const pedidos = conFetch(t, (url) => {
    if (url.includes('/rest/v1/rpc/submit_link')) {
      return { ok: true, status: 200, json: async () => ({ ok: true, id: 100, status: 'pending' }) };
    }
    if (url.includes('/rest/v1/video_hosts')) {
      return { ok: true, status: 200, json: async () => [] };
    }
    return { ok: false, status: 404, json: async () => ({}) };
  });

  const outcome = await aportar.handleSubmission({
    bodyText: FORM,
    contentType: 'application/x-www-form-urlencoded',
    ip: '203.0.113.202',
  });
  assert.equal(outcome.status, 200);
  assert.equal(pedidos.some((p) => p.url.startsWith('https://api.github.com/')), false);
});

test('un aporte rechazado no dispara ningún aviso', async (t) => {
  configure({ GITHUB_DISPATCH_TOKEN: 'ghp_de_prueba', GITHUB_REPOSITORY: 'noe359866-code/SAS5' });
  const pedidos = conFetch(t, (url) => {
    if (url.includes('/rest/v1/rpc/submit_link')) {
      return { ok: true, status: 400, json: async () => ({ ok: false, error: 'duplicate', message: 'Ese enlace ya está aportado.' }) };
    }
    if (url.includes('/rest/v1/video_hosts')) {
      return { ok: true, status: 200, json: async () => [] };
    }
    return { ok: false, status: 404, json: async () => ({}) };
  });

  const outcome = await aportar.handleSubmission({
    bodyText: FORM,
    contentType: 'application/x-www-form-urlencoded',
    ip: '203.0.113.203',
  });
  assert.equal(outcome.result.ok, false);
  assert.equal(pedidos.some((p) => p.url.startsWith('https://api.github.com/')), false);
});
