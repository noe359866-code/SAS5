'use strict';

/**
 * Verificador de aportes (`lib/verificar.js`).
 *
 * Todo simulado: ni la base ni los visores se tocan de verdad. Lo que se
 * comprueba es el criterio —qué se considera vivo, qué muerto y con qué motivo—
 * y que los motivos sean los que `record_check()` acepta, porque un motivo fuera
 * de esa lista lo rechaza la base y el aporte se queda pendiente para siempre.
 */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const config = require('../lib/config');
const verificar = require('../lib/verificar');
const extractors = require('../lib/extractors');

const SQL = path.join(__dirname, '..', 'supabase', 'comunidad.sql');
const HASH = 'a'.repeat(40);

function configure(extra = {}) {
  config.reload({
    SUPABASE_URL: 'https://ejemplo.supabase.co',
    SUPABASE_ANON_KEY: 'sb_publishable_x',
    SUPABASE_SECRET_KEY: 'sb_secret_x',
    // Sonda «muerta» confirmada y reintentos: sin esperas en los tests.
    VERIFICAR_CONFIRM_DELAY_MS: '0',
    VERIFICAR_RETRY_BASE_MS: '1',
    ...extra,
  });
}

/** `fetch` de pega. `handler(url, options)` devuelve lo que haga falta. */
function mockFetch(t, handler) {
  const original = globalThis.fetch;
  const pedidos = [];
  globalThis.fetch = async (url, options = {}) => {
    pedidos.push({ url: String(url), options });
    return handler(String(url), options);
  };
  t.after(() => { globalThis.fetch = original; config.reload(null); });
  return pedidos;
}

/** Respuesta mínima con lo que usa cada camino. `headersOut` añade cabeceras
 *  propias (p. ej. `retry-after` o `cf-mitigated`). */
function respuesta({ ok = true, status = 200, body = '', json = null, type = 'video/mp4', headersOut = {} } = {}) {
  const extra = Object.fromEntries(Object.entries(headersOut).map(([k, v]) => [String(k).toLowerCase(), String(v)]));
  return {
    ok,
    status,
    headers: {
      get: (name) => {
        const key = String(name).toLowerCase();
        if (key === 'content-type') return type;
        return key in extra ? extra[key] : null;
      },
    },
    text: async () => body,
    json: async () => (json !== null ? json : JSON.parse(body || 'null')),
    arrayBuffer: async () => {
      // Los Buffer de Node son vistas de un pool compartido: `.buffer` a secas
      // traería bytes de otro lado. Se recorta al rango real, como hace fetch.
      const buf = Buffer.from(body, 'latin1');
      return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
    },
  };
}

/* ── Configuración ────────────────────────────────────────────────────────── */

test('el verificador necesita la clave secreta: con la pública no vale', () => {
  config.reload({ SUPABASE_URL: 'https://x.supabase.co', SUPABASE_ANON_KEY: 'sb_publishable_x' });
  assert.equal(verificar.configured(), false);
  configure();
  assert.equal(verificar.configured(), true);
  config.reload(null);
});

/* ── Contrato con el SQL ──────────────────────────────────────────────────── */

test('los motivos que se anotan son los que admite record_check()', () => {
  const sql = fs.readFileSync(SQL, 'utf8');
  const chk = /chk_link_check_reason check \(\s*reason is null or reason in \(([^)]*)\)/i.exec(sql);
  assert.ok(chk, 'no se encontró chk_link_check_reason en supabase/comunidad.sql');
  const delSql = [...chk[1].matchAll(/'([a-z-]+)'/g)].map((m) => m[1]).sort();
  assert.deepEqual([...verificar.REASONS].sort(), delSql);

  // Y los `kind` también están tasados en la base.
  const kinds = /chk_link_check_kind check \(\s*kind is null or kind in \(([^)]*)\)/i.exec(sql);
  assert.ok(kinds, 'no se encontró chk_link_check_kind');
  const delSqlKinds = [...kinds[1].matchAll(/'([a-z-]+)'/g)].map((m) => m[1]);
  assert.deepEqual(delSqlKinds, ['extract', 'http-status']);
});

/* ── Torrents ─────────────────────────────────────────────────────────────── */

test('un torrent con hash inválido se rechaza sin preguntar a nadie', async (t) => {
  const pedidos = mockFetch(t, () => respuesta({ json: {} }));
  configure();
  const veredicto = await verificar.verifyRow({ id: 1, link_kind: 'torrent', info_hash: 'abc123' });
  assert.equal(veredicto.ok, false);
  assert.equal(veredicto.reason, 'bad-hash');
  assert.equal(pedidos.length, 0, 'no se gasta ni una petición');
});

test('un torrent sin tracker HTTP se aprueba: no hay forma de contar semillas', async (t) => {
  mockFetch(t, () => respuesta({ json: {} }));
  configure();
  const veredicto = await verificar.verifyRow({
    id: 2, link_kind: 'torrent', info_hash: HASH,
    trackers: ['udp://tracker.opentrackr.org:1337/announce'],
  });
  assert.equal(veredicto.ok, true);
  assert.equal(veredicto.detail.seeds, null);
  assert.equal(veredicto.detail.note, 'no-http-tracker', 'y se anota que no se pudo comprobar');
});

test('un torrent sin semillas se rechaza con lo que diga el scrape', async (t) => {
  const pedidos = mockFetch(t, () => respuesta({ ok: true, body: 'd8:completei0e10:incompletei2ee' }));
  configure();
  const veredicto = await verificar.verifyRow({
    id: 3, link_kind: 'torrent', info_hash: HASH,
    trackers: ['http://tracker.example/announce'],
  });
  assert.equal(veredicto.ok, false);
  assert.equal(veredicto.reason, 'no-seeds');
  assert.equal(veredicto.detail.seeds, 0);
  // El scrape pide el hash en crudo, 20 bytes escapados.
  assert.match(pedidos[0].url, /info_hash=%AA%AA%AA/);
});

test('un torrent con semillas vive, y se cuenta lo que respondió el tracker', async (t) => {
  mockFetch(t, () => respuesta({ ok: true, body: 'd8:completei17e10:incompletei3ee' }));
  configure();
  const veredicto = await verificar.verifyRow({
    id: 4, link_kind: 'torrent', info_hash: HASH, trackers: ['https://tracker.example/announce'],
  });
  assert.equal(veredicto.ok, true);
  assert.equal(veredicto.detail.seeds, 17);
  assert.equal(veredicto.detail.leechers, 3);
});

/* ── Medio directo ────────────────────────────────────────────────────────── */

test('un .m3u8 directo se comprueba con probeHls', async (t) => {
  mockFetch(t, () => respuesta({ json: {} }));
  configure();
  t.mock.method(extractors, 'probeHls', async () => ({ ok: true, kind: 'hls', resolution: '1080p' }));
  const vivo = await verificar.verifyRow({ id: 5, link_kind: 'embed', embed_url: 'https://cdn.example/peli.m3u8' });
  assert.equal(vivo.ok, true);
  assert.equal(vivo.kind, 'extract');
  assert.equal(vivo.detail.resolution, '1080p');

  t.mock.method(extractors, 'probeHls', async () => ({ ok: false, reason: 'not-hls' }));
  const falso = await verificar.verifyRow({ id: 6, link_kind: 'embed', embed_url: 'https://cdn.example/peli.m3u8' });
  assert.equal(falso.ok, false);
  assert.equal(falso.reason, 'no-media', 'responde pero no es un HLS');
});

test('un .mp4 directo muerto se nota por el estado HTTP', async (t) => {
  mockFetch(t, (url) => respuesta(url.includes('muerto')
    ? { ok: false, status: 403 }
    : { ok: true, status: 206 }));
  configure();
  const vivo = await verificar.verifyRow({ id: 7, link_kind: 'embed', embed_url: 'https://cdn.example/peli.mp4' });
  assert.equal(vivo.ok, true);
  assert.equal(vivo.detail.status, 206);

  const muerto = await verificar.verifyRow({ id: 8, link_kind: 'embed', embed_url: 'https://cdn.example/muerto.mp4' });
  assert.equal(muerto.ok, false);
  assert.equal(muerto.reason, 'dead-embed');
  assert.equal(muerto.detail.status, 403);
});

test('un «medio directo» que devuelve HTML no es un medio', async (t) => {
  mockFetch(t, () => respuesta({ ok: true, status: 200, type: 'text/html; charset=utf-8' }));
  configure();
  const veredicto = await verificar.verifyRow({ id: 9, link_kind: 'embed', embed_url: 'https://cdn.example/peli.mp4' });
  assert.equal(veredicto.ok, false);
  assert.equal(veredicto.reason, 'no-media');
});

test('un aporte sin URL ni hash no se puede verificar', async (t) => {
  mockFetch(t, () => respuesta({ json: {} }));
  configure();
  assert.equal((await verificar.verifyRow({ id: 10, link_kind: 'embed', embed_url: null })).reason, 'no-media');
  assert.equal((await verificar.verifyRow({ id: null, link_kind: 'embed' })).id, null);
});

/* ── Visores ──────────────────────────────────────────────────────────────── */

test('un visor con extractor dedicado que responde 403 está muerto', async (t) => {
  mockFetch(t, () => respuesta({ json: {} }));
  configure();
  t.mock.method(extractors, 'extractEmbed', async () => {
    throw Object.assign(new Error('bloqueado'), { status: 403 });
  });
  const veredicto = await verificar.verifyRow({ id: 11, link_kind: 'embed', host_code: 'mixdrop', embed_url: 'https://mixdrop.co/e/x' });
  assert.equal(veredicto.ok, false);
  assert.equal(veredicto.reason, 'dead-embed');
  assert.equal(veredicto.detail.status, 403);
});

test('un visor sin extractor dedicado se intenta con el genérico', async (t) => {
  mockFetch(t, () => respuesta({ json: {} }));
  configure();
  let genericos = 0;
  t.mock.method(extractors, 'extractEmbed', async () => ({ ok: false, sources: [], reason: 'unsupported-host' }));
  t.mock.method(extractors, 'extractGeneric', async () => {
    genericos += 1;
    return { ok: true, extractor: 'generic', sources: [{ url: 'https://cdn.example/peli.m3u8', kind: 'hls' }], subtitles: [] };
  });
  const veredicto = await verificar.verifyRow({ id: 12, link_kind: 'embed', host_code: 'firestream', embed_url: 'https://firestream.example/e/x' });
  assert.equal(genericos, 1, 'se intenta el escáner genérico');
  assert.equal(veredicto.ok, true);
  assert.equal(veredicto.detail.extractor, 'generic');
  assert.match(veredicto.detail.first, /peli\.m3u8/);
});

test('si el genérico no encuentra medio, el aporte se rechaza como no-media', async (t) => {
  mockFetch(t, () => respuesta({ json: {} }));
  configure();
  t.mock.method(extractors, 'extractEmbed', async () => ({ ok: false, sources: [], reason: 'unsupported-host' }));
  t.mock.method(extractors, 'extractGeneric', async () => ({ ok: false, sources: [], reason: 'no-source' }));
  const veredicto = await verificar.verifyRow({ id: 13, link_kind: 'embed', host_code: 'doodstream', embed_url: 'https://doodstream.example/e/x' });
  assert.equal(veredicto.ok, false);
  assert.equal(veredicto.reason, 'no-media');
});

test('un visor opaco no se abre ni con el genérico: sería gastar peticiones', async (t) => {
  mockFetch(t, () => respuesta({ json: {} }));
  configure();
  let genericos = 0;
  t.mock.method(extractors, 'extractEmbed', async () => ({ ok: false, sources: [], reason: 'opaque-player' }));
  t.mock.method(extractors, 'extractGeneric', async () => { genericos += 1; return { ok: false, sources: [] }; });
  const veredicto = await verificar.verifyRow({ id: 14, link_kind: 'embed', host_code: 'voe', embed_url: 'https://voe.sx/e/x' });
  assert.equal(veredicto.ok, false);
  assert.equal(veredicto.reason, 'no-media');
  assert.equal(veredicto.detail.reason, 'opaque-player');
  assert.equal(genericos, 0, 'el genérico no se llama: ya se sabe que es un muro');
});

/* ── Fallos transitorios ──────────────────────────────────────────────────── */

test('un 5xx o un timeout no rechazan el aporte: se queda pendiente', async (t) => {
  mockFetch(t, (url) => respuesta(url.includes('lento') ? { ok: false, status: 503 } : { ok: false, status: 403 }));
  configure();
  const transitorio = await verificar.verifyRow({ id: 41, link_kind: 'embed', embed_url: 'https://cdn.example/lento.mp4' });
  assert.equal(transitorio.ok, null, 'sin veredicto, ni vivo ni muerto');
  assert.equal(transitorio.reason, null);
  assert.equal(transitorio.detail.transient, true);
  assert.equal(transitorio.detail.status, 503);

  const muerto = await verificar.verifyRow({ id: 42, link_kind: 'embed', embed_url: 'https://cdn.example/otro.mp4' });
  assert.equal(muerto.ok, false, 'un 403 sí es definitivo');
  assert.equal(muerto.reason, 'dead-embed');
});

test('un visor que responde 429 tampoco se da por muerto', async (t) => {
  mockFetch(t, () => respuesta({ json: {} }));
  configure();
  t.mock.method(extractors, 'extractEmbed', async () => { throw Object.assign(new Error('rate limit'), { status: 429 }); });
  const veredicto = await verificar.verifyRow({ id: 43, link_kind: 'embed', host_code: 'mixdrop', embed_url: 'https://mixdrop.co/e/x' });
  assert.equal(veredicto.ok, null);
  assert.equal(veredicto.detail.error, 'http-429');
});

test('lo que no tiene veredicto no se anota en la base', async (t) => {
  const pedidos = mockFetch(t, (url) => {
    if (url.includes('pending_queue')) {
      return respuesta({ json: [
        { id: 51, link_kind: 'embed', host_code: 'x', embed_url: 'https://cdn.example/caido.mp4' },
        { id: 52, link_kind: 'embed', host_code: 'x', embed_url: 'https://cdn.example/muerto.mp4' },
      ] });
    }
    if (url.includes('cdn.example/caido.mp4')) return respuesta({ ok: false, status: 500 });
    return respuesta({ ok: false, status: 404 });
  });
  configure();
  const tanda = await verificar.runQueue({ kind: 'pending' });
  assert.equal(tanda.revisados, 2);
  assert.equal(tanda.indeterminados, 1);
  assert.equal(tanda.muertos, 1);
  const anotados = pedidos.filter((p) => p.url.includes('record_check'));
  assert.equal(anotados.length, 1, 'solo se anota el que tiene veredicto');
  assert.match(anotados[0].options.body, /"p_link_id":52/);
});

/* ── Tanda completa ───────────────────────────────────────────────────────── */

test('la tanda verifica y anota cada aporte con record_check()', async (t) => {
  const filas = [
    { id: 21, link_kind: 'torrent', info_hash: HASH, trackers: null, host_code: null, embed_url: null },
    { id: 22, link_kind: 'embed', host_code: 'voe', embed_url: 'https://voe.sx/e/x' },
  ];
  const pedidos = mockFetch(t, (url, options) => {
    if (url.includes('pending_queue')) return respuesta({ json: filas });
    if (url.includes('rpc/record_check')) return respuesta({ json: { ok: true, id: Number(JSON.parse(options.body).p_link_id), status: 'approved' } });
    return respuesta({ json: {} });
  });
  configure();
  t.mock.method(extractors, 'extractEmbed', async () => ({ ok: false, sources: [], reason: 'opaque-player' }));

  const tanda = await verificar.runQueue({ kind: 'pending', limit: 20 });
  assert.equal(tanda.revisados, 2);
  assert.equal(tanda.vivos, 1);
  assert.equal(tanda.muertos, 1);

  const anotados = pedidos.filter((p) => p.url.includes('rpc/record_check'));
  assert.equal(anotados.length, 2, 'uno por aporte');
  // La clave secreta, no la pública: record_check() es solo de service_role.
  assert.equal(anotados[0].options.headers.apikey, 'sb_secret_x');

  const vivo = JSON.parse(anotados.find((p) => /"p_link_id":21/.test(p.options.body)).options.body);
  assert.equal(vivo.p_ok, true);
  assert.equal(vivo.p_reason, null, 'un aporte vivo no lleva motivo: la base lo rechaza si no');
  assert.equal(vivo.p_checked_by, null, 'lo comprueba el bot, no un moderador');

  const muerto = JSON.parse(anotados.find((p) => /"p_link_id":22/.test(p.options.body)).options.body);
  assert.equal(muerto.p_ok, false);
  assert.equal(muerto.p_reason, 'no-media');
  assert.ok(verificar.REASONS.includes(muerto.p_reason));
});

test('con --dry-run se mira pero no se toca la base', async (t) => {
  const pedidos = mockFetch(t, (url) => (url.includes('pending_queue')
    ? respuesta({ json: [{ id: 31, link_kind: 'torrent', info_hash: HASH, trackers: null }] })
    : respuesta({ json: {} })));
  configure();
  const tanda = await verificar.runQueue({ kind: 'pending', dryRun: true });
  assert.equal(tanda.revisados, 1);
  assert.equal(tanda.vivos, 1);
  assert.equal(pedidos.filter((p) => p.url.includes('record_check')).length, 0);
  assert.equal(tanda.resultados[0].recorded, null);
});

test('sin clave secreta la tanda no arranca, y lo dice claro', async (t) => {
  mockFetch(t, () => respuesta({ json: [] }));
  config.reload({ SUPABASE_URL: 'https://x.supabase.co', SUPABASE_ANON_KEY: 'sb_publishable_x' });
  await assert.rejects(() => verificar.runQueue({}), /clave secreta/);
});

test('la cola se pide con la clave secreta y la vista que toca', async (t) => {
  const pedidos = mockFetch(t, () => respuesta({ json: [] }));
  configure();
  await verificar.fetchQueue('pending', { limit: 7 });
  await verificar.fetchQueue('recheck', { limit: 3 });
  assert.match(pedidos[0].url, /\/rest\/v1\/pending_queue\?limit=7$/);
  assert.match(pedidos[1].url, /\/rest\/v1\/recheck_queue\?limit=3$/);
  assert.match(pedidos[0].options.headers.Authorization, /^Bearer sb_secret_x$/);
});

/* ── Fiabilidad del veredicto ─────────────────────────────────────────────── */

test('lo transitorio se reintenta: un 503 que sana al segundo intento aprueba', async (t) => {
  const pedidos = mockFetch(t, (() => {
    let calls = 0;
    return () => {
      calls += 1;
      return calls === 1
        ? respuesta({ ok: false, status: 503 })
        : respuesta({ ok: true, status: 206 });
    };
  })());
  configure();
  const veredicto = await verificar.verifyRow({ id: 61, link_kind: 'embed', embed_url: 'https://cdn.example/sano.mp4' });
  assert.equal(veredicto.ok, true);
  assert.equal(pedidos.length, 2, 'un intento + un reintento');
  assert.equal(veredicto.detail.attempts.length, 2, 'queda constancia de las dos sondas');
  assert.equal(veredicto.detail.attempts[0].status, 503);
});

test('un 503 persistente no rechaza: queda sin veredicto tras agotar reintentos', async (t) => {
  const pedidos = mockFetch(t, () => respuesta({ ok: false, status: 503 }));
  configure();
  const veredicto = await verificar.verifyRow({ id: 62, link_kind: 'embed', embed_url: 'https://cdn.example/lento2.mp4' });
  assert.equal(veredicto.ok, null);
  assert.equal(veredicto.reason, null);
  assert.equal(pedidos.length, 2, 'intento inicial + 1 reintento (VERIFICAR_RETRIES=1)');
  assert.equal(veredicto.detail.attempts.length, 2);
});

test('con retries: 0 un 503 se queda en una sola lectura', async (t) => {
  const pedidos = mockFetch(t, () => respuesta({ ok: false, status: 503 }));
  configure();
  const veredicto = await verificar.verifyRow({ id: 63, link_kind: 'embed', embed_url: 'https://cdn.example/unavez.mp4' }, { retries: 0 });
  assert.equal(veredicto.ok, null);
  assert.equal(pedidos.length, 1);
});

test('un 429 con Retry-After espera lo que pide el servidor antes de reintentar', async (t) => {
  mockFetch(t, () => respuesta({ ok: false, status: 429, headersOut: { 'retry-after': '1' } }));
  configure();
  const started = Date.now();
  const veredicto = await verificar.verifyRow({ id: 64, link_kind: 'embed', embed_url: 'https://cdn.example/limitado.mp4' });
  const elapsed = Date.now() - started;
  assert.equal(veredicto.ok, null);
  assert.ok(elapsed >= 900, `se respetó el Retry-After (esperó ${elapsed} ms)`);
});

test('un 429 que sana al reintentar aprueba', async (t) => {
  const pedidos = mockFetch(t, (() => {
    let calls = 0;
    return () => {
      calls += 1;
      return calls === 1
        ? respuesta({ ok: false, status: 429, headersOut: { 'retry-after': '0' } })
        : respuesta({ ok: true, status: 200 });
    };
  })());
  configure();
  const veredicto = await verificar.verifyRow({ id: 65, link_kind: 'embed', embed_url: 'https://cdn.example/limitado2.mp4' });
  assert.equal(veredicto.ok, true);
  assert.equal(pedidos.length, 2);
});

test('la muerte se confirma: 403 que sana en la confirmación deja el aporte pendiente', async (t) => {
  const pedidos = mockFetch(t, (() => {
    let calls = 0;
    return () => {
      calls += 1;
      return calls === 1
        ? respuesta({ ok: false, status: 403 })
        : respuesta({ ok: true, status: 206 });
    };
  })());
  configure();
  const veredicto = await verificar.verifyRow({ id: 66, link_kind: 'embed', embed_url: 'https://cdn.example/dudosoo.mp4' }, { retries: 0 });
  assert.equal(veredicto.ok, null, 'dos sondas discrepan: nada de rechazar');
  assert.equal(veredicto.reason, null);
  assert.equal(veredicto.detail.discrepancy, true);
  assert.equal(pedidos.length, 2, 'sonda inicial + confirmación');
});

test('la muerte confirmada por dos sondas sí rechaza, con constancia en el detalle', async (t) => {
  mockFetch(t, () => respuesta({ ok: false, status: 403 }));
  configure();
  const veredicto = await verificar.verifyRow({ id: 67, link_kind: 'embed', embed_url: 'https://cdn.example/muerto2.mp4' }, { retries: 0 });
  assert.equal(veredicto.ok, false);
  assert.equal(veredicto.reason, 'dead-embed');
  assert.equal(veredicto.detail.confirmed, true, 'dos sondas independientes vieron lo mismo');
  assert.equal(veredicto.detail.attempts.length, 2);
});

test('un 401 también rechaza, pero solo tras la confirmación (decisión del moderador)', async (t) => {
  const pedidos = mockFetch(t, () => respuesta({ ok: false, status: 401 }));
  configure();
  const veredicto = await verificar.verifyRow({ id: 68, link_kind: 'embed', embed_url: 'https://cdn.example/privado.mp4' }, { retries: 0 });
  assert.equal(veredicto.ok, false);
  assert.equal(veredicto.reason, 'dead-embed');
  assert.equal(pedidos.length, 2, 'nunca por una sola lectura');
});

test('muerte inicial con confirmación ambigua (5xx) deja el aporte pendiente', async (t) => {
  const pedidos = mockFetch(t, (() => {
    let calls = 0;
    return () => {
      calls += 1;
      return calls === 1
        ? respuesta({ ok: false, status: 403 })
        : respuesta({ ok: false, status: 500 });
    };
  })());
  configure();
  const veredicto = await verificar.verifyRow({ id: 69, link_kind: 'embed', embed_url: 'https://cdn.example/ambiguo.mp4' }, { retries: 0 });
  assert.equal(veredicto.ok, null, 'la confirmación no vio muerte: pendiente');
  assert.equal(veredicto.detail.discrepancy, true);
  assert.equal(pedidos.length, 2);
});

test('un reto de Cloudflare (200 con cf-mitigated: challenge) nunca rechaza', async (t) => {
  mockFetch(t, () => respuesta({ ok: true, status: 200, type: 'text/html', headersOut: { 'cf-mitigated': 'challenge' } }));
  configure();
  const veredicto = await verificar.verifyRow({ id: 70, link_kind: 'embed', embed_url: 'https://cdn.example/murodeneubes.mp4' }, { retries: 0 });
  assert.equal(veredicto.ok, null, 'un muro no es un «no media» ni un «muerto»');
  assert.equal(veredicto.detail.transient, true);
  assert.equal(veredicto.detail.challenge, true);
});

test('un torrent con 0 semillas que sana en la confirmación queda pendiente', async (t) => {
  const cuerpos = ['d8:completei0e10:incompletei1ee', 'd8:completei7e10:incompletei1ee'];
  const pedidos = mockFetch(t, (() => {
    let i = 0;
    return () => respuesta({ ok: true, body: cuerpos[Math.min(i++, cuerpos.length - 1)] });
  })());
  configure();
  const veredicto = await verificar.verifyRow({
    id: 71, link_kind: 'torrent', info_hash: HASH, trackers: ['http://tracker.example/announce'],
  }, { retries: 0 });
  assert.equal(veredicto.ok, null, 'el tracker no confirma el cero: pendiente');
  assert.equal(veredicto.detail.discrepancy, true);
  assert.equal(pedidos.length, 2);
});

test('un torrent con 0 semillas confirmado dos veces sí rechaza', async (t) => {
  mockFetch(t, () => respuesta({ ok: true, body: 'd8:completei0e10:incompletei0ee' }));
  configure();
  const veredicto = await verificar.verifyRow({
    id: 72, link_kind: 'torrent', info_hash: HASH, trackers: ['http://tracker.example/announce'],
  }, { retries: 0 });
  assert.equal(veredicto.ok, false);
  assert.equal(veredicto.reason, 'no-seeds');
  assert.equal(veredicto.detail.confirmed, true);
});

test('el detalle registra cada sonda (intento, ms, resultado) sin URLs', async (t) => {
  mockFetch(t, () => respuesta({ ok: false, status: 404 }));
  configure();
  const veredicto = await verificar.verifyRow({ id: 73, link_kind: 'embed', embed_url: 'https://cdn.example/m3.mp4' }, { retries: 0 });
  assert.equal(veredicto.ok, false);
  const intentos = veredicto.detail.attempts;
  assert.equal(intentos.length, 2, 'sonda inicial + confirmación');
  assert.equal(intentos[0].attempt, 1);
  assert.equal(intentos[1].attempt, 'confirm');
  assert.ok(intentos.every((i) => Number.isFinite(i.ms) && i.ms >= 0));
  assert.equal(JSON.stringify(intentos).includes('https://'), false, 'sin URLs en el detalle');
});

test('verifyRow sigue aceptando un número como timeoutMs (forma antigua)', async (t) => {
  mockFetch(t, () => respuesta({ ok: true, status: 206 }));
  configure();
  const veredicto = await verificar.verifyRow({ id: 74, link_kind: 'embed', embed_url: 'https://cdn.example/corto.mp4' }, 8000);
  assert.equal(veredicto.ok, true);
});

test('un extractor que devuelve fetch-error deja el aporte pendiente, no lo rechaza', async (t) => {
  mockFetch(t, () => respuesta({ json: {} }));
  configure();
  t.mock.method(extractors, 'extractEmbed', async () => ({ ok: false, sources: [], reason: 'fetch-error' }));
  const veredicto = await verificar.verifyRow({ id: 75, link_kind: 'embed', host_code: 'mixdrop', embed_url: 'https://mixdrop.co/e/x' }, { retries: 0 });
  assert.equal(veredicto.ok, null, 'un error de red no es «no hay medio»');
  assert.equal(veredicto.reason, null);
});

test('un genérico que devuelve http-503 deja el aporte pendiente', async (t) => {
  mockFetch(t, () => respuesta({ json: {} }));
  configure();
  t.mock.method(extractors, 'extractEmbed', async () => ({ ok: false, sources: [], reason: 'unsupported-host' }));
  t.mock.method(extractors, 'extractGeneric', async () => ({ ok: false, sources: [], reason: 'http-503' }));
  const veredicto = await verificar.verifyRow({ id: 76, link_kind: 'embed', host_code: 'x', embed_url: 'https://x.example/e/x' }, { retries: 0 });
  assert.equal(veredicto.ok, null, 'un 5xx del visor no es un rechazo');
  assert.equal(veredicto.detail.status, 503);
});

test('un genérico que devuelve http-404 rechaza como dead-embed, no como no-media', async (t) => {
  mockFetch(t, () => respuesta({ json: {} }));
  configure();
  t.mock.method(extractors, 'extractEmbed', async () => ({ ok: false, sources: [], reason: 'unsupported-host' }));
  t.mock.method(extractors, 'extractGeneric', async () => ({ ok: false, sources: [], reason: 'http-404' }));
  const veredicto = await verificar.verifyRow({ id: 77, link_kind: 'embed', host_code: 'x', embed_url: 'https://x.example/e/x' }, { retries: 0 });
  assert.equal(veredicto.ok, false);
  assert.equal(veredicto.reason, 'dead-embed', 'un 404 es un enlace muerto, no un «no media»');
  assert.equal(veredicto.detail.confirmed, true);
});

test('un extractor con no-source sí rechaza como no-media (y confirmado)', async (t) => {
  mockFetch(t, () => respuesta({ json: {} }));
  configure();
  t.mock.method(extractors, 'extractEmbed', async () => ({ ok: false, sources: [], reason: 'no-source' }));
  const veredicto = await verificar.verifyRow({ id: 78, link_kind: 'embed', host_code: 'vidhide', embed_url: 'https://vidhide.example/e/x' }, { retries: 0 });
  assert.equal(veredicto.ok, false);
  assert.equal(veredicto.reason, 'no-media');
  assert.equal(veredicto.detail.confirmed, true);
});
