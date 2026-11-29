'use strict';

/**
 * Pomfy (pomfy.my): fuente en portugués brasileño por identificador de TMDB.
 *
 * Cubre el recorrido completo con un sello cifrado de verdad (Node cifra, el
 * adaptador descifra) y la puerta de runtime: en el Worker, cuyo plan Free limita
 * la CPU a 10 ms, la prueba de trabajo no se intenta y no se gasta ni una
 * petición. Las medidas reales están en `.probe/br-probe{5,6,7}.md`.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');

const requestScope = require('../lib/requestScope');
const {
  BASE,
  SERIES_ORIGIN,
  POW_BUDGET_MS,
  watchSourcesUrl,
  watchPageUrl,
  embedParts,
  embedHeaders,
  rankedSources,
  sealedSources,
  sealedSubtitles,
  audioLabelOf,
  openProtectedEmbed,
  searchPomfy,
} = require('../lib/sites/pomfy');

const CDN = 'https://pomfy-cdn.shop';
const CODE = 'h3gxdwio2wlo';
const MASTER = 'https://edge1-waw-sprintcdn.r66nv9ed.com/hls2/02/12024/x,lang/por/x_por,.urlset/master.m3u8?t=1&s=2&e=900';

const MOVIE = { mediaType: 'movie', title: 'Matrix', tmdbId: 603 };
const SERIE = { mediaType: 'series', title: 'Breaking Bad', tmdbId: 1396, season: 1, episode: 1 };

/** Maestro HLS con las pistas de audio que se le pidan. */
function master(languages = [['pt', 'Português']], variants = [[1080, 2197000]]) {
  const lines = ['#EXTM3U'];
  for (const [language, name] of languages) {
    lines.push(`#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="audio",LANGUAGE="${language}",NAME="${name}",DEFAULT=${language === languages[0][0] ? 'YES' : 'NO'},AUTOSELECT=YES,URI="${language}.m3u8"`);
  }
  for (const [height, bandwidth] of variants) {
    lines.push(`#EXT-X-STREAM-INF:BANDWIDTH=${bandwidth},RESOLUTION=${Math.round(height * 1.777)}x${height},AUDIO="audio"`);
    lines.push(`${height}.m3u8`);
  }
  return `${lines.join('\n')}\n`;
}

/** Sello AES-256-GCM con la clave repartida en treinta partes, como el real. */
function buildSeal(record, version = 18) {
  const key = crypto.randomBytes(32);
  const parts = [];
  for (let i = 1; i <= 30; i += 1) parts.push(crypto.randomBytes(16).toString('base64url'));
  parts[version - 1] = key.subarray(0, 16).toString('base64url');
  parts[30 - version] = key.subarray(16).toString('base64url');
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const payload = Buffer.concat([cipher.update(JSON.stringify(record)), cipher.final(), cipher.getAuthTag()]);
  return {
    algorithm: 'AES-256-GCM',
    iv: iv.toString('base64url'),
    payload: payload.toString('base64url'),
    key_parts: parts,
    version: String(version),
    expires_at: new Date(Date.now() + 15 * 60_000).toISOString(),
  };
}

const SOURCES_RESPONSE = {
  mode: 'direct',
  sources: [{ kind: 'byse', label: 'Servidor 1', description: '', embedUrl: `${CDN}/e/${CODE}`, token: 'tk' }],
};

/**
 * Simula el visor protegido. `difficulty` baja a propósito: la prueba de trabajo
 * real es de 16 y tardaría segundos en una prueba unitaria.
 */
function mockByse({ difficulty = 4, record, languages, variants, statuses = {}, sources = SOURCES_RESPONSE } = {}) {
  const seal = buildSeal(record ?? {
    poster_url: 'https://pomfy.my/p.jpg',
    sources: [{ url: MASTER, label: '1080p', quality: 'x', height: 1080, mime_type: 'application/vnd.apple.mpegurl', bitrate_kbps: 2197 }],
    tracks: [],
  });
  const seen = [];
  let solved = null;
  const previous = global.fetch;
  global.fetch = async (url, init = {}) => {
    const href = String(url);
    const method = init.method || 'GET';
    seen.push({ url: href, method, headers: init.headers || {} });
    const respond = (status, body, type = 'application/json') => ({
      ok: status >= 200 && status < 300,
      status,
      url: href,
      headers: new Headers({ 'content-type': type }),
      text: async () => body,
      json: async () => JSON.parse(body),
    });
    if (href.startsWith(`${BASE}/api/watch-sources`)) {
      return statuses.watch !== undefined
        ? respond(statuses.watch, statuses.watch === 404 ? '{"error":"não encontrado"}' : JSON.stringify(sources))
        : respond(200, JSON.stringify(sources));
    }
    if (href.endsWith('/embed/captcha') && method === 'POST') return respond(200, JSON.stringify({ pow_nonce: 'nonce-fijo', pow_difficulty: difficulty, pow_token: 'pow-token', expires_in: 1800, algorithm: 'sha256-leading-zero-bits' }));
    if (href.endsWith('/embed/captcha/verify') && method === 'POST') {
      solved = JSON.parse(init.body).solution;
      return statuses.verify ? respond(statuses.verify, '{}') : respond(200, '{"status":"ok","token":"captcha-token"}');
    }
    if (href.endsWith('/embed/playback') && method === 'POST') {
      return statuses.playback ? respond(statuses.playback, '{}') : respond(200, JSON.stringify({ playback: seal }));
    }
    if (/master\.m3u8/.test(href)) return respond(200, master(languages, variants), 'application/vnd.apple.mpegurl');
    return respond(404, '{}');
  };
  return {
    seen,
    solution: () => solved,
    seal,
    restore: () => { global.fetch = previous; },
  };
}

test('pomfy: URLs de la API y de la página de reproducción', () => {
  assert.equal(watchSourcesUrl(MOVIE), `${BASE}/api/watch-sources?id=603&tipo=filme`);
  assert.equal(watchSourcesUrl(SERIE), `${BASE}/api/watch-sources?id=1396&tipo=serie&temporada=1&episodio=1`);
  assert.equal(watchSourcesUrl({ mediaType: 'movie' }), null, 'sin TMDB no hay URL');
  assert.equal(watchSourcesUrl({ mediaType: 'series', tmdbId: 1396, season: 1 }), null, 'serie sin episodio');
  assert.equal(watchPageUrl(MOVIE), `${BASE}/assistir/603`);
  assert.equal(watchPageUrl(SERIE), `${SERIES_ORIGIN}/serie/1396/1/1`);
});

test('pomfy: el código del embed y las cabeceras que pide el visor', () => {
  assert.deepEqual(embedParts(`${CDN}/e/${CODE}`), { origin: CDN, code: CODE });
  assert.equal(embedParts(`${CDN}/otra/cosa`), null);
  assert.equal(embedParts('no-es-una-url'), null);
  const headers = embedHeaders(`${BASE}/assistir/603`, CDN, CODE);
  assert.equal(headers['X-Embed-Origin'], 'pomfy.my');
  assert.equal(headers['X-Embed-Referer'], `${BASE}/assistir/603`);
  assert.equal(headers['X-Embed-Parent'], `${CDN}/e/${CODE}`);
  assert.equal(headers['Content-Type'], 'application/json');
});

test('pomfy: el visor Byse va delante y solo se recorren dos fuentes', () => {
  const payload = {
    sources: [
      { kind: 'flyfile', label: 'Servidor 2', embedUrl: 'https://fly.example/e/aaaaaa' },
      { kind: 'byse', label: 'Servidor 1', embedUrl: `${CDN}/e/${CODE}` },
      { kind: 'byse', label: 'Servidor 3', embedUrl: 'https://otro.example/e/bbbbbb' },
      { kind: 'roto', label: 'Sin embed', embedUrl: null },
      null,
    ],
  };
  const ranked = rankedSources(payload);
  assert.equal(ranked.length, 2);
  assert.equal(ranked[0].label, 'Servidor 1', 'el Byse declarado va primero');
  assert.deepEqual(rankedSources({}), []);
});

test('pomfy: las fuentes del sello se ordenan por HLS y altura, y las pistas se publican', () => {
  const list = sealedSources({
    sources: [
      { url: 'https://cdn/x.mp4', height: 720, mime_type: 'video/mp4' },
      { url: 'https://cdn/480.m3u8', label: '480p', height: 480, mime_type: 'application/vnd.apple.mpegurl' },
      { url: 'https://cdn/1080.m3u8', label: '1080p', height: 1080, mime_type: 'application/vnd.apple.mpegurl' },
      { url: 'relativo.m3u8' },
      { file: 'https://cdn/720.m3u8', quality: 'h' },
    ],
  });
  // El enlace relativo se descarta; la altura manda y el HLS desempata.
  assert.deepEqual(list.map((entry) => entry.height), [1080, 720, 480, 0]);
  assert.equal(list[0].url, 'https://cdn/1080.m3u8');
  assert.equal(list[0].isHls, true);
  assert.equal(list[1].url, 'https://cdn/x.mp4', 'un MP4 de más altura va delante de un HLS menor');
  // La altura también se lee de la etiqueta cuando el sello no la trae.
  assert.deepEqual(sealedSources({ sources: { a: { url: 'https://cdn/master.m3u8', label: '720p' } } })[0].height, 720);
  assert.deepEqual(sealedSources(null), []);

  const subtitles = sealedSubtitles({
    tracks: [
      { url: 'https://cdn/pt.vtt', label: 'Português', language: 'pt-BR', kind: 'captions' },
      { url: 'https://cdn/es.vtt', lang: 'spa' },
      { url: 'https://cdn/thumb.jpg', kind: 'thumbnails' },
      { url: 'relativo.vtt' },
    ],
  });
  assert.deepEqual(subtitles, [
    { url: 'https://cdn/pt.vtt', lang: 'pt', title: 'Português' },
    { url: 'https://cdn/es.vtt', lang: 'es', title: 'Subtítulos' },
  ]);
});

test('pomfy: la etiqueta de audio sale de las pistas del maestro', () => {
  assert.equal(audioLabelOf(['pt']), 'Dublado');
  assert.equal(audioLabelOf(['pt', 'la']), 'Dublado / Latino');
  assert.equal(audioLabelOf(['en', 'pt']), 'Dublado', 'el original no quita el doblaje');
  assert.equal(audioLabelOf(['en']), null, 'sin portugués no es una fuente PT-BR');
  assert.equal(audioLabelOf([]), null);
  assert.equal(audioLabelOf(null), null);
});

test('pomfy película: API → prueba de trabajo → sello → HLS con audio portugués', async () => {
  const mock = mockByse({ languages: [['pt', 'Português'], ['la', 'Latine']] });
  try {
    const out = await searchPomfy('Matrix', MOVIE, 'Matrix', 9000);
    assert.equal(out.hits.length, 1);
    const hit = out.hits[0];
    assert.equal(hit.provider, 'pomfy');
    assert.equal(hit.url, MASTER);
    assert.equal(hit.quality, 'HLS');
    assert.equal(hit.resolution, '1080p');
    assert.equal(hit.audioLabel, 'Dublado / Latino');
    assert.equal(hit.playbackOrigin, BASE);
    assert.equal(hit.title, 'Matrix Pomfy');
    assert.ok(hit.expiresAt > Date.now(), 'el sello caduca y se publica en milisegundos');
    assert.ok(hit.expiresAt - Date.now() <= 16 * 60_000, 'unos 15 minutos');
    assert.equal(out.notes.difficulty, 4);
    assert.ok(out.notes.tries >= 1);
    // La solución que se envió cumple de verdad el desafío.
    const { powMeets } = require('../lib/bysePow');
    assert.equal(powMeets('nonce-fijo:', mock.solution(), 4), true);
    // Cuatro llamadas al visor y una al CDN, con las cabeceras que pide.
    const paths = mock.seen.map((entry) => `${entry.method} ${new URL(entry.url).pathname}`);
    assert.deepEqual(paths, [
      'GET /api/watch-sources',
      'POST /api/videos/h3gxdwio2wlo/embed/captcha',
      'POST /api/videos/h3gxdwio2wlo/embed/captcha/verify',
      'POST /api/videos/h3gxdwio2wlo/embed/playback',
      'GET /hls2/02/12024/x,lang/por/x_por,.urlset/master.m3u8',
    ]);
    assert.equal(mock.seen[3].headers['X-Captcha-Token'], 'captcha-token');
    assert.equal(mock.seen[1].headers['X-Embed-Referer'], `${BASE}/assistir/603`);
  } finally { mock.restore(); }
});

test('pomfy serie: pide temporada y episodio, y el origen es el de la serie', async () => {
  const mock = mockByse({ languages: [['pt', 'Português'], ['en', 'English']] });
  try {
    const out = await searchPomfy('Breaking Bad', SERIE, 'Breaking Bad', 9000);
    assert.equal(out.hits[0].audioLabel, 'Dublado');
    assert.equal(out.hits[0].title, 'Breaking Bad S01E01 Pomfy');
    assert.equal(mock.seen[1].headers['X-Embed-Referer'], `${SERIES_ORIGIN}/serie/1396/1/1`);
    assert.equal(mock.seen[1].headers['X-Embed-Origin'], 'api.pomfy.stream');
  } finally { mock.restore(); }
});

test('pomfy: fuera del catálogo, sin TMDB y sin episodio no se gasta el visor', async () => {
  const mock = mockByse({ statuses: { watch: 404 } });
  try {
    assert.deepEqual(await searchPomfy('Matrix', MOVIE, 'Matrix', 5000), { hits: [], reason: 'no-match' });
    assert.equal(mock.seen.length, 1, 'no se abre el visor de una obra que no está');
  } finally { mock.restore(); }
  assert.deepEqual(await searchPomfy('x', { mediaType: 'movie', title: 'Sin id' }, 'Sin id', 5000), { hits: [], reason: 'no-tmdb-id' });
  assert.deepEqual(await searchPomfy('x', null, null, 5000), { skipped: 'identity-required' });
  assert.deepEqual(await searchPomfy('x', { ...SERIE, episode: 0 }, SERIE.title, 5000), { skipped: 'episode-required' });
  assert.deepEqual(await searchPomfy('Otro título', MOVIE, 'Título alternativo', 5000), { skipped: 'alternative-already-checked' });
});

test('pomfy: sin portugués en el maestro no se anuncia como doblaje', async () => {
  const mock = mockByse({ languages: [['en', 'English']] });
  try {
    const out = await searchPomfy('Matrix', MOVIE, 'Matrix', 9000);
    assert.deepEqual(out.hits, []);
    assert.equal(out.reason, 'audio-unverified');
    assert.deepEqual(out.notes.languages, ['en']);
  } finally { mock.restore(); }
});

test('pomfy: un maestro ilegible o una fuente sin medio se anotan, no se publican', async () => {
  const previous = global.fetch;
  // El visor contesta, pero el CDN niega el maestro.
  const mock = mockByse({ record: { sources: [{ url: MASTER, label: '1080p', height: 1080, mime_type: 'application/vnd.apple.mpegurl' }], tracks: [] } });
  const cdnFetch = global.fetch;
  global.fetch = async (url, init) => (/master\.m3u8/.test(String(url))
    ? { ok: false, status: 403, url: String(url), headers: new Headers({ 'content-type': 'text/html' }), text: async () => 'no' }
    : cdnFetch(url, init));
  try {
    const out = await searchPomfy('Matrix', MOVIE, 'Matrix', 9000);
    assert.deepEqual(out.hits, []);
    assert.equal(out.reason, 'hls-unverified');
  } finally { global.fetch = previous; }

  const sinMedio = mockByse({ record: { sources: [], tracks: [] } });
  try {
    const out = await searchPomfy('Matrix', MOVIE, 'Matrix', 9000);
    assert.deepEqual(out.hits, []);
    assert.equal(out.reason, 'no-source');
  } finally { sinMedio.restore(); }

  // El sello no se abre: se anota la versión, que es lo que dice qué partes usar.
  const roto = mockByse({});
  const playbackFetch = global.fetch;
  global.fetch = async (url, init) => {
    const out = await playbackFetch(url, init);
    if (String(url).endsWith('/embed/playback')) {
      return { ...out, text: async () => '{"playback":{"algorithm":"AES-256-GCM","iv":"x","payload":"y","key_parts":[],"version":"3"}}', json: async () => ({ playback: { algorithm: 'AES-256-GCM', iv: 'x', payload: 'y', key_parts: [], version: '3' } }) };
    }
    return out;
  };
  try {
    const out = await searchPomfy('Matrix', MOVIE, 'Matrix', 9000);
    assert.deepEqual(out.hits, []);
    assert.equal(out.reason, 'seal-unreadable');
    assert.equal(out.notes.version, '3');
  } finally { global.fetch = previous; roto.restore(); }
});

test('pomfy: la prueba de trabajo tiene techo y no se enquista', async () => {
  const mock = mockByse({ difficulty: 24 });
  try {
    const out = await openProtectedEmbed(
      // `providerHttp` real: el visor se simula, el presupuesto no.
      require('../lib/providerHttp').providerHttp(9000, 8),
      SOURCES_RESPONSE.sources[0],
      `${BASE}/assistir/603`,
      { powBudgetMs: 1 },
    );
    assert.deepEqual(out.record, undefined);
    assert.equal(out.reason, 'pow-budget');
    assert.equal(out.notes.difficulty, 24);
    assert.equal(mock.solution(), null, 'no se llegó a verificar nada');
  } finally { mock.restore(); }
  // La cola medida es 1758 ms y en vivo se vio un `pow-budget` con 2500 ms.
  assert.ok(POW_BUDGET_MS >= 4000, 'el techo debe cubrir de sobra la cola medida');
});

test('pomfy: una prueba rechazada o un sello ausente se anotan con su motivo', async () => {
  const http = require('../lib/providerHttp').providerHttp(9000, 8);
  const rechazada = mockByse({ statuses: { verify: 400 } });
  try {
    const out = await openProtectedEmbed(http, SOURCES_RESPONSE.sources[0], `${BASE}/assistir/603`, { powBudgetMs: 5000 });
    assert.equal(out.reason, 'pow-rejected');
  } finally { rechazada.restore(); }

  const sinSello = mockByse({ statuses: { playback: 500 } });
  try {
    const out = await openProtectedEmbed(http, SOURCES_RESPONSE.sources[0], `${BASE}/assistir/603`, { powBudgetMs: 5000 });
    assert.equal(out.reason, 'no-seal');
  } finally { sinSello.restore(); }

  const sinDesafio = mockByse({ difficulty: 0 });
  try {
    const out = await openProtectedEmbed(http, SOURCES_RESPONSE.sources[0], `${BASE}/assistir/603`, { powBudgetMs: 5000 });
    assert.equal(out.reason, 'no-challenge');
  } finally { sinDesafio.restore(); }
});

test('pomfy: en el Worker no se resuelve la prueba de trabajo ni se pide nada', async () => {
  let calls = 0;
  const previous = global.fetch;
  global.fetch = async () => { calls += 1; throw new Error('no debería pedirse nada'); };
  try {
    // `worker.mjs` es el único que declara un techo finito de subpeticiones: esa
    // es la señal de que la CPU está limitada a 10 ms (plan Free).
    const out = await requestScope.run(async () => ({
      result: await searchPomfy('Matrix', MOVIE, 'Matrix', 9000),
      remaining: requestScope.remainingSubrequests(),
      unbounded: require('../lib/sites/pomfy').cpuUnbounded(),
    }), { maxSubrequests: 45 });
    assert.deepEqual(out.result, { hits: [], reason: 'pow-cpu-limit' });
    assert.equal(calls, 0);
    assert.equal(out.remaining, 45, 'no se gastó ninguna subpetición');
    // Fuera del Worker (Node, pruebas) el presupuesto no está acotado.
    assert.equal(out.unbounded, false);
    assert.equal(require('../lib/sites/pomfy').cpuUnbounded(), true);
  } finally { global.fetch = previous; }
});

test('pomfy: con varias fuentes selladas se publica la de mayor altura', async () => {
  const mock = mockByse({
    record: {
      sources: [
        { url: 'https://cdn/480.m3u8', label: '480p', quality: 'n', height: 480, mime_type: 'application/vnd.apple.mpegurl' },
        { url: MASTER, label: '1080p', quality: 'x', height: 1080, mime_type: 'application/vnd.apple.mpegurl' },
        { url: 'https://cdn/720.m3u8', label: '720p', quality: 'h', height: 720, mime_type: 'application/vnd.apple.mpegurl' },
      ],
      tracks: [{ url: 'https://cdn/pt.vtt', label: 'Português', language: 'pt' }],
    },
    variants: [[1080, 2665000], [720, 2327000], [480, 1112000]],
  });
  try {
    const out = await searchPomfy('Stranger Things', { ...SERIE, tmdbId: 66732, title: 'Stranger Things' }, 'Stranger Things', 9000);
    assert.equal(out.hits[0].url, MASTER);
    assert.equal(out.hits[0].resolution, '1080p');
    assert.equal(out.notes.sealed, 3);
    assert.deepEqual(out.hits[0].subtitles, [{ url: 'https://cdn/pt.vtt', lang: 'pt', title: 'Português' }]);
  } finally { mock.restore(); }
});

test('pomfy de punta a punta: la fila de Stremio anuncia el doblaje brasileño', async () => {
  const core = require('../lib/core');
  const cache = require('../lib/cache');
  const mock = mockByse({ languages: [['pt', 'Português']] });
  const byseFetch = global.fetch;
  // Identidad por IMDb (Cinemeta) para que la búsqueda llegue con TMDB 603.
  global.fetch = async (url, init) => {
    const href = String(url);
    if (href.startsWith('https://v3-cinemeta.strem.io/meta/movie/tt0133093.json')) {
      return {
        ok: true, status: 200, url: href,
        headers: new Headers({ 'content-type': 'application/json' }),
        text: async () => JSON.stringify({ meta: { id: 'tt0133093', type: 'movie', name: 'Matrix', year: '1999', moviedb_id: 603 } }),
        json: async () => ({ meta: { id: 'tt0133093', type: 'movie', name: 'Matrix', year: '1999', moviedb_id: 603 } }),
      };
    }
    return byseFetch(href, init);
  };
  cache.deletePrefix('');
  try {
    const out = await core.handleStream('movie', 'tt0133093', require('../lib/userConfig').normalize({ audio: 'pt' }));
    const row = out.streams.find((stream) => stream.url === MASTER);
    assert.ok(row, `no salió la fila de Pomfy: ${JSON.stringify(out.streams.map((s) => s.url))}`);
    assert.match(row.name, /1080p FHD/, 'la calidad declarada por el sello llega a la fila');
    assert.match(row.name, /PT/, 'el audio se anuncia como portugués');
    assert.match(row.title, /🇧🇷 Portugués \(dublado\)/);
    assert.match(row.title, /🎬 Matrix/, 'la fila nombra la obra');
    assert.doesNotMatch(`${row.name}${row.title}${row.behaviorHints?.bingeGroup}`, /pomfy/i, 'el proveedor no se muestra');
    assert.equal(row.behaviorHints.notWebReady, true);
    assert.equal(row.behaviorHints.proxyHeaders.request.Referer, `${BASE}/`);
    assert.ok(out.cacheMaxAge > 0 && out.cacheMaxAge <= 900, `la caché no sobrevive al sello (${out.cacheMaxAge})`);
  } finally {
    mock.restore();
    cache.deletePrefix('');
  }
});
