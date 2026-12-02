'use strict';

/**
 * Aportes de la comunidad (Supabase).
 *
 * El addon solo lee: el RLS limita la consulta a enlaces aprobados y vivos, y
 * escribir pasa por `submit_link()` / `record_check()` en la base. Estos tests
 * cubren la parte que sí es nuestra —qué se pregunta y cómo se convierte cada
 * fila en un hit— sin tocar la red.
 */
const { test } = require('node:test');
const assert = require('node:assert/strict');

const config = require('../lib/config');
const comunidad = require('../lib/comunidad');

const HASH = 'a'.repeat(40);

function configure(extra = {}) {
  config.reload({
    SUPABASE_URL: 'https://ejemplo.supabase.co',
    SUPABASE_ANON_KEY: 'anon-de-prueba',
    ...extra,
  });
}

/** Sustituye `fetch` global y devuelve lo que se pidió. */
function mockFetch(t, rows, status = 200) {
  const original = globalThis.fetch;
  const pedidos = [];
  globalThis.fetch = async (url, options) => {
    pedidos.push({ url: String(url), options });
    return {
      ok: status >= 200 && status < 300,
      status,
      json: async () => rows,
    };
  };
  t.after(() => { globalThis.fetch = original; config.reload(null); });
  return pedidos;
}

test('sin Supabase configurado la fuente no se consulta', async () => {
  config.reload({});
  assert.equal(comunidad.configured(), false);
  const resultado = await comunidad.searchComunidad(null, { mediaType: 'movie', imdbId: 'tt0133093', title: 'X' });
  assert.deepEqual(resultado, { skipped: 'not-configured' });
});

test('la consulta pide los tres alcances y solo lo aprobado y vivo', () => {
  configure();
  const url = new URL(comunidad.buildQuery({
    mediaType: 'series', imdbId: 'tt1234567', tmdbId: 603, season: 2, episode: 5,
  }));
  const params = url.searchParams;
  assert.equal(url.pathname, '/rest/v1/video_host_links');
  assert.equal(params.get('status'), 'eq.approved');
  assert.equal(params.get('is_working'), 'eq.true');
  assert.ok(params.get('select').includes('info_hash'), 'los torrents necesitan el hash');

  // Un episodio concreto también acepta el pack de su temporada y el de la
  // serie completa: los tres alcances en un solo `or=`.
  const or = params.get('or');
  for (const esperado of ['scope.eq.episode', 'scope.eq.season', 'scope.eq.title']) {
    assert.ok(or.includes(esperado), `falta ${esperado} en ${or}`);
  }
  assert.ok(or.includes('season.eq.2') && or.includes('episode.eq.5'));
  // Se busca por los dos ids cuando se conocen.
  assert.ok(or.includes('imdb_id.eq.tt1234567') && or.includes('tmdb_id.eq.603'));

  // Una película solo tiene un alcance posible.
  const movie = new URL(comunidad.buildQuery({ mediaType: 'movie', imdbId: 'tt0133093' }));
  const movieOr = movie.searchParams.get('or');
  assert.equal((movieOr.match(/and\(/g) || []).length, 1, movieOr);
  assert.ok(movieOr.includes('media_type.eq.movie') && movieOr.includes('scope.eq.title'));
});

test('sin identidad no se pregunta nada', () => {
  configure();
  assert.equal(comunidad.buildQuery({ mediaType: 'movie', title: 'Sin ids' }), null);
});

test('los torrents van primero: no gastan ninguna petición', () => {
  const torrent = { link_kind: 'torrent', scope: 'episode', info_hash: HASH };
  const directo = { link_kind: 'embed', scope: 'episode', embed_url: 'https://cdn.example/x.m3u8' };
  const extraible = { link_kind: 'embed', scope: 'episode', embed_url: 'https://mixdrop.co/e/abc' };
  const opaco = { link_kind: 'embed', scope: 'episode', embed_url: 'https://desconocido.example/e/1' };

  const orden = [opaco, extraible, directo, torrent]
    .sort((a, b) => comunidad.rowRank(a) - comunidad.rowRank(b));
  assert.deepEqual(
    orden.map((row) => (row.link_kind === 'torrent' ? 'torrent' : row.embed_url)),
    ['torrent', 'https://cdn.example/x.m3u8', 'https://mixdrop.co/e/abc', 'https://desconocido.example/e/1'],
    'P2P primero (cero peticiones), luego medio directo, luego extraíble, y al final lo que no se sabe abrir',
  );

  // Y un alcance más exacto va delante dentro de la misma clase.
  assert.ok(comunidad.rowRank({ link_kind: 'torrent', scope: 'episode' })
    < comunidad.rowRank({ link_kind: 'torrent', scope: 'title' }));
});

test('una fila de torrent se vuelve un hit P2P con sus trackers', () => {
  const resolved = { mediaType: 'movie', title: 'Matrix', season: null, episode: null };
  const hit = comunidad.torrentHit({
    link_kind: 'torrent', scope: 'title', info_hash: HASH.toUpperCase(),
    trackers: ['udp://a/announce', 'udp://b/announce', '  ', null, 42],
    quality: '1080p', language: 'Latino',
  }, resolved);

  assert.equal(hit.provider, 'comunidad');
  assert.equal(hit.infoHash, HASH, 'el hash se normaliza a minúsculas');
  assert.deepEqual(hit.sources, ['tracker:udp://a/announce', 'tracker:udp://b/announce'],
    'solo trackers no vacíos y con el prefijo que espera el addon');
  assert.equal(hit.audioLabel, 'Latino');
  assert.ok(hit.title.includes('Matrix') && hit.title.includes('P2P'));

  // Un hash que no son 40 hexadecimales no se publica: `validHits` lo tiraría.
  assert.equal(comunidad.torrentHit({ link_kind: 'torrent', info_hash: 'corto' }, resolved), null);
  assert.equal(comunidad.torrentHit({ link_kind: 'torrent', info_hash: 'g'.repeat(40) }, resolved), null);
});

test('un pack de temporada se anuncia como tal en el título', () => {
  const resolved = { mediaType: 'series', title: 'Dark', season: 1, episode: 2 };
  const titulo = comunidad.directHit({
    link_kind: 'embed', scope: 'season', embed_url: 'https://cdn.example/s1.m3u8', host_code: 'mixdrop',
  }, resolved).title;
  assert.ok(titulo.includes('S01') && titulo.includes('pack de temporada'), titulo);
});

test('un embed que ya es medio directo no abre ninguna página', async (t) => {
  configure();
  const pedidos = mockFetch(t, [
    { id: 1, link_kind: 'embed', scope: 'title', embed_url: 'https://cdn.example/peli.mp4', host_code: 'filemoon', quality: '1080p', language: 'Latino' },
  ]);

  const resultado = await comunidad.searchComunidad(null, { mediaType: 'movie', imdbId: 'tt0133093', title: 'Matrix' });
  assert.equal(pedidos.length, 1, 'solo la consulta a PostgREST, nada de abrir visores');
  assert.equal(resultado.hits.length, 1);
  assert.equal(resultado.hits[0].url, 'https://cdn.example/peli.mp4');
  // La calidad que declaró el donante no se pisa por el formato: un «1080p» con
  // URL .mp4 sigue anunciándose como 1080p.
  assert.equal(resultado.hits[0].quality, '1080p');
  assert.equal(resultado.hits[0].audioLabel, 'Latino');

  // La clave anon viaja en las dos cabeceras que espera PostgREST.
  assert.equal(pedidos[0].options.headers.apikey, 'anon-de-prueba');
  assert.equal(pedidos[0].options.headers.Authorization, 'Bearer anon-de-prueba');
});

test('sin episodio concreto no se sirve un pack entero como si fuera el capítulo', async (t) => {
  configure();
  const pedidos = mockFetch(t, []);
  const resultado = await comunidad.searchComunidad(null, { mediaType: 'series', imdbId: 'tt1234567', season: null, episode: null });
  assert.deepEqual(resultado, { skipped: 'episode-required' });
  assert.equal(pedidos.length, 0);
});

test('una base caída o sin filas no rompe el fan-out', async (t) => {
  configure();
  const resolved = { mediaType: 'movie', imdbId: 'tt0133093', title: 'Matrix' };

  mockFetch(t, [], 500);
  assert.deepEqual((await comunidad.searchComunidad(null, resolved)).reason, 'http-500');

  config.reload({ SUPABASE_URL: 'https://ejemplo.supabase.co', SUPABASE_ANON_KEY: 'anon' });
  mockFetch(t, []);
  assert.deepEqual((await comunidad.searchComunidad(null, resolved)).reason, 'no-rows');
});

test('los aportes sin audio declarado no se inventan una etiqueta', async (t) => {
  configure();
  mockFetch(t, [
    { id: 1, link_kind: 'embed', scope: 'title', embed_url: 'https://cdn.example/a.m3u8', language: null },
    { id: 2, link_kind: 'embed', scope: 'title', embed_url: 'https://cdn.example/b.m3u8', language: '   ' },
  ]);
  const resultado = await comunidad.searchComunidad(null, { mediaType: 'movie', imdbId: 'tt0133093', title: 'Matrix' });
  assert.equal(resultado.hits.length, 2);
  for (const hit of resultado.hits) {
    assert.equal('audioLabel' in hit, false, 'sin audio del donante no hay etiqueta que poner');
  }
});

test('comunidad está registrada en las cuatro listas del registro', () => {
  const streams = require('../lib/streams');
  const choice = require('../lib/streamChoices');
  const core = require('../lib/core');
  const userConfig = require('../lib/userConfig');

  assert.ok(streams.PROVIDER_KEYS.includes('comunidad'));
  assert.equal(typeof streams.SEARCHERS.comunidad, 'function');
  assert.equal(choice.providerType('comunidad'), 'direct');
  assert.ok(core.STREAM_PROVIDERS_LIST.includes('comunidad'));
  assert.ok(userConfig.PROVIDER_KEYS.includes('comunidad'), 'se puede apagar desde /configure');
  // El donante declara lo que aporta, que puede ser cualquier idioma.
  assert.deepEqual(choice.PROVIDER_LANGUAGES.comunidad, choice.LANGUAGES);
});

test('la fuente sale del fan-out cuando Supabase no está configurado', () => {
  const streams = require('../lib/streams');
  config.reload({});
  assert.equal(streams.activeProviders(null).includes('comunidad'), false);
  configure();
  assert.equal(streams.activeProviders(null).includes('comunidad'), true);
  config.reload(null);
});

test('la fuente se apaga desde /configure y no se consulta sin identidad', () => {
  configure();
  // `cfg.providers === null` es el valor por defecto: todas las fuentes.
  assert.equal(comunidad.enabledFor(null), true);
  assert.equal(comunidad.enabledFor({ providers: null }), true);
  assert.equal(comunidad.enabledFor({ providers: ['fanpelis', 'pomfy'] }), false,
    'si el usuario eligió otras fuentes no se gasta la petición a la base');
  assert.equal(comunidad.enabledFor({ providers: ['comunidad'] }), true);
  config.reload({});
  assert.equal(comunidad.enabledFor({ providers: ['comunidad'] }), false,
    'sin claves está apagada por mucho que se haya elegido');
  configure();

  // La consulta va por imdb_id/tmdb_id, no por título: sin id no hay qué pedir.
  assert.equal(comunidad.shouldQuery({ imdbId: 'tt0133093' }, null), true);
  assert.equal(comunidad.shouldQuery({ tmdbId: 603 }, null), true);
  assert.equal(comunidad.shouldQuery({ title: 'Matrix' }, null), false);
  assert.equal(comunidad.shouldQuery({ tmdbId: 0 }, null), false);
  assert.equal(comunidad.shouldQuery(null, null), false);
  assert.equal(comunidad.shouldQuery({ imdbId: 'tt0133093' }, { providers: ['pomfy'] }), false);
  config.reload(null);
});

test('el fan-out de verdad consulta la base y sirve sus enlaces', async (t) => {
  // Este es el test que faltaba cuando la fuente se registró en `lib/streams.js`
  // y nadie la llamó: ese registro solo lo leen los tests, y el camino real de
  // una película es core.js -> spinoffAddon.js. Aquí se recorre ese camino entero
  // con la red cortada para todo menos para la base, así que los streams que
  // salgan solo pueden venir de los aportes.
  configure();
  const filas = [
    { id: 1, link_kind: 'torrent', scope: 'title', season: null, episode: null,
      host_code: null, embed_url: null, info_hash: HASH,
      trackers: ['udp://tracker.opentrackr.org:1337/announce'],
      quality: '1080p', language: 'Latino', server_label: null },
    { id: 2, link_kind: 'embed', scope: 'title', season: null, episode: null,
      host_code: 'filemoon',
      // Ruta típica del CDN de Byse/Vimeos: todas llevan `_x/`. Antes eso bastaba
      // para anunciar el enlace como «4K UHD» aunque el donante dijera «1080p».
      embed_url: 'https://edge2-waw-sprintcdn.r66nv9ed.com/hls2/10/12176/7fx25nm8eqqd_x/master.m3u8?t=tok&s=1&e=9999999999',
      info_hash: null, trackers: null, quality: '1080p', language: 'Latino', server_label: null },
  ];
  const original = globalThis.fetch;
  const consultas = [];
  globalThis.fetch = async (url) => {
    const destino = String(url);
    if (destino.includes('/rest/v1/video_host_links')) {
      consultas.push(destino);
      return { ok: true, status: 200, json: async () => filas };
    }
    throw new Error('sin red en el test');
  };

  const cinemeta = require('../lib/cinemeta');
  t.mock.method(cinemeta, 'lookup', async () => ({
    name: 'Matrix', moviedb_id: 603, aliases: [], genres: [], year: '1999',
  }));
  const cache = require('../lib/cache');
  cache.deletePrefix('spfx:stream:');
  const spinoff = require('../lib/spinoffAddon');
  t.after(() => {
    globalThis.fetch = original;
    cache.deletePrefix('spfx:stream:');
    config.reload(null);
  });

  const { streams } = await spinoff.handleSpinFlixStream('movie', 'tt0133093', null);
  assert.equal(consultas.length, 1, 'la base se consulta una vez por título');
  assert.match(consultas[0], /imdb_id\.eq\.tt0133093/, 'se busca por el id de la obra');
  assert.match(consultas[0], /status=eq\.approved/, 'y solo lo aprobado');

  const p2p = streams.find((s) => s.infoHash);
  assert.ok(p2p, 'el torrent aportado sale como stream P2P');
  assert.equal(p2p.infoHash, HASH);
  assert.deepEqual(p2p.sources, ['tracker:udp://tracker.opentrackr.org:1337/announce']);
  assert.equal(p2p.behaviorHints.notWebReady, true);

  const directo = streams.find((s) => /master\.m3u8/.test(String(s.url)));
  assert.ok(directo, 'el .m3u8 aportado sale tal cual, sin abrir ningún visor');

  // La calidad que declaró el donante viaja hasta el distintivo: antes el
  // torrent y el directo salían como «HD» / «4K UHD» y el 1080p de la base
  // nunca se veía.
  assert.match(directo.name, /1080p/i, directo.name);
  assert.doesNotMatch(directo.name, /4K|2160p/i, directo.name);
  assert.match(p2p.name, /1080p/i, p2p.name);
  assert.doesNotMatch(p2p.name, /4K|2160p/i, p2p.name);
});

test('sin calidad declarada el distintivo no se inventa un «4K UHD» por la URL', async (t) => {
  // La ruta `_x/` es la firma de las master.m3u8 del CDN de Byse/Vimeos: la
  // mayoría de los HLS aportados la llevan. Sin la declaración del donante no
  // hay base para decir nada de la resolución, y menos para decir «4K».
  configure();
  const filas = [
    { id: 7, link_kind: 'embed', scope: 'title', season: null, episode: null,
      host_code: 'byse',
      embed_url: 'https://edge2-waw-sprintcdn.r66nv9ed.com/hls2/10/12176/7fx25nm8eqqd_x/master.m3u8?t=tok&s=1&e=9999999999',
      info_hash: null, trackers: null, quality: null, language: 'Latino', server_label: null },
  ];
  const original = globalThis.fetch;
  globalThis.fetch = async (url) => {
    if (String(url).includes('/rest/v1/video_host_links')) {
      return { ok: true, status: 200, json: async () => filas };
    }
    throw new Error('sin red en el test');
  };
  const cinemeta = require('../lib/cinemeta');
  t.mock.method(cinemeta, 'lookup', async () => ({
    name: 'Matrix', moviedb_id: 603, aliases: [], genres: [], year: '1999',
  }));
  const cache = require('../lib/cache');
  cache.deletePrefix('spfx:stream:');
  const spinoff = require('../lib/spinoffAddon');
  t.after(() => {
    globalThis.fetch = original;
    cache.deletePrefix('spfx:stream:');
    config.reload(null);
  });

  const { streams } = await spinoff.handleSpinFlixStream('movie', 'tt0133093', null);
  assert.equal(streams.length, 1);
  assert.doesNotMatch(streams[0].name, /4K|2160p|UHD/i, streams[0].name);
  assert.match(streams[0].name, /^Auto\n/, streams[0].name);
  assert.match(streams[0].title, /Calidad no indicada/);
});

test('con la fuente apagada en /configure no se consulta la base', async (t) => {
  configure();
  const original = globalThis.fetch;
  let consultas = 0;
  globalThis.fetch = async (url) => {
    if (String(url).includes('/rest/v1/video_host_links')) consultas += 1;
    throw new Error('sin red en el test');
  };
  const cinemeta = require('../lib/cinemeta');
  t.mock.method(cinemeta, 'lookup', async () => ({ name: 'Matrix', moviedb_id: 603 }));
  const cache = require('../lib/cache');
  const userConfig = require('../lib/userConfig');
  cache.deletePrefix('spfx:stream:');
  const spinoff = require('../lib/spinoffAddon');
  t.after(() => {
    globalThis.fetch = original;
    cache.deletePrefix('spfx:stream:');
    config.reload(null);
  });

  const cfg = userConfig.normalize({ providers: ['pomfy'] });
  await spinoff.handleSpinFlixStream('movie', 'tt0111161', cfg);
  assert.equal(consultas, 0, 'si el usuario no quiere la comunidad, no se paga la petición');
});
