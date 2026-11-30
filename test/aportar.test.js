'use strict';

/**
 * Página de aportes (`/aportar`) y su envío a `submit_link()`.
 *
 * Lo más valioso de esta suite es el test del contrato con el SQL: compara los
 * parámetros que manda el JavaScript con la firma de `submit_link()` tal como
 * está escrita en `supabase/comunidad.sql`. Renombrar un parámetro en la base
 * sin tocar el addon rompía el envío en silencio —PostgREST responde 404 cuando
 * no encuentra la función con esa firma—, y así falla la suite.
 *
 * Sin red: se sustituye `fetch` global, igual que en test/comunidad.test.js.
 */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { JSDOM } = require('jsdom');

const config = require('../lib/config');
const aportar = require('../lib/aportar');
const { renderAportarPage, LANGUAGE_OPTIONS } = require('../lib/aportarPage');

const HASH = 'a'.repeat(40);
const SQL = path.join(__dirname, '..', 'supabase', 'comunidad.sql');

function configure(extra = {}) {
  config.reload({
    SUPABASE_URL: 'https://ejemplo.supabase.co',
    SUPABASE_ANON_KEY: 'anon-de-prueba',
    ...extra,
  });
}

/** Sustituye `fetch` y devuelve lo que se pidió, por ruta. */
function mockFetch(t, { rpc = { ok: true, id: 7, status: 'pending' }, rpcStatus = 200, hosts = null, hostsStatus = 200 } = {}) {
  const original = globalThis.fetch;
  const pedidos = [];
  globalThis.fetch = async (url, options = {}) => {
    const destino = String(url);
    pedidos.push({ url: destino, options });
    if (destino.includes('/rest/v1/rpc/submit_link')) {
      return {
        ok: rpcStatus >= 200 && rpcStatus < 300,
        status: rpcStatus,
        json: async () => rpc,
      };
    }
    if (destino.includes('/rest/v1/video_hosts')) {
      return {
        ok: hostsStatus >= 200 && hostsStatus < 300,
        status: hostsStatus,
        json: async () => hosts,
      };
    }
    return { ok: false, status: 404, json: async () => ({}) };
  };
  t.after(() => {
    globalThis.fetch = original;
    aportar.resetHostsCache();
    config.reload(null);
  });
  aportar.resetHostsCache();
  return pedidos;
}

/* ── Identidad de la obra ─────────────────────────────────────────────────── */

test('la obra se reconoce por enlace de IMDb o TMDB, o por el id suelto', () => {
  assert.deepEqual(aportar.parseIdentity('tt0133093'), { imdbId: 'tt0133093' });
  assert.deepEqual(
    aportar.parseIdentity('https://www.imdb.com/title/tt0133093/?ref_=fn'),
    { imdbId: 'tt0133093' },
  );
  // TMDB aporta además el tipo: /movie/ es película y /tv/ es serie.
  assert.deepEqual(aportar.parseIdentity('https://www.themoviedb.org/movie/603'),
    { tmdbId: 603, mediaType: 'movie' });
  assert.deepEqual(aportar.parseIdentity('https://www.themoviedb.org/tv/1399/season/1'),
    { tmdbId: 1399, mediaType: 'series' });
  assert.deepEqual(aportar.parseIdentity('tmdb:603'), { tmdbId: 603 });
  // Los dos a la vez se conservan: el addon busca por cualquiera.
  assert.deepEqual(
    aportar.parseIdentity('https://themoviedb.org/movie/603 · tt0133093'),
    { imdbId: 'tt0133093', tmdbId: 603, mediaType: 'movie' },
  );
  assert.deepEqual(aportar.parseIdentity('una página cualquiera'), {});
  assert.deepEqual(aportar.parseIdentity(''), {});
  assert.deepEqual(aportar.parseIdentity(null), {});
});

/* ── Idioma ───────────────────────────────────────────────────────────────── */

test('el idioma se normaliza a las cuatro etiquetas que el filtro admite', () => {
  assert.equal(aportar.normalizeLanguage('Latino'), 'Latino');
  assert.equal(aportar.normalizeLanguage('lat'), 'Latino');
  assert.equal(aportar.normalizeLanguage('Español latino'), 'Latino');
  assert.equal(aportar.normalizeLanguage('Castellano'), 'Castellano');
  assert.equal(aportar.normalizeLanguage('Subtitulado'), 'Subtitulado');
  assert.equal(aportar.normalizeLanguage('sub'), 'Subtitulado');
  assert.equal(aportar.normalizeLanguage('Portugués (BR)'), 'Portugués');
  assert.equal(aportar.normalizeLanguage('dublado'), 'Portugués');
  assert.equal(aportar.normalizeLanguage(''), null);
  // El inglés se descarta a propósito: `hitMatches` rechaza los hits con
  // etiqueta `en`, así que guardarlo sería aportar un enlace que nadie ve.
  assert.equal(aportar.normalizeLanguage('Inglés'), null);
  assert.equal(aportar.normalizeLanguage('Italiano'), null);
});

/* ── Trackers ─────────────────────────────────────────────────────────────── */

test('los trackers se separan por línea o coma, se deduplican y se recortan a 12', () => {
  assert.deepEqual(
    aportar.parseTrackers('udp://a.example:1337/announce\nudp://b.example:80/announce'),
    ['udp://a.example:1337/announce', 'udp://b.example:80/announce'],
  );
  assert.deepEqual(
    aportar.parseTrackers('udp://a.example:1337/announce, udp://a.example:1337/announce'),
    ['udp://a.example:1337/announce'],
  );
  // Lo que no es tracker se ignora en vez de romper el envío.
  assert.deepEqual(aportar.parseTrackers('udp://a.example:1337\nuna nota'), ['udp://a.example:1337']);
  assert.equal(aportar.parseTrackers(Array.from({ length: 20 }, (_v, i) => `udp://t${i}.example`).join('\n')).length, 12);
  assert.equal(aportar.parseTrackers(''), null);
  assert.equal(aportar.parseTrackers(null), null);
});

/* ── Lectura del cuerpo ───────────────────────────────────────────────────── */

test('el POST se lee como formulario o como JSON, y vacío no rompe nada', () => {
  assert.deepEqual(
    aportar.parseSubmission('kind=embed&handle=maria_p&url=https%3A%2F%2Fx.test%2Fe.m3u8', 'application/x-www-form-urlencoded'),
    { kind: 'embed', handle: 'maria_p', url: 'https://x.test/e.m3u8' },
  );
  assert.deepEqual(
    aportar.parseSubmission('{"handle":"maria_p"}', 'application/json'),
    { handle: 'maria_p' },
  );
  assert.deepEqual(aportar.parseSubmission('{"roto":', 'application/json'), {});
  assert.deepEqual(aportar.parseSubmission('', ''), {});
  assert.deepEqual(aportar.parseSubmission(null, null), {});
});

/* ── Normalización del formulario ─────────────────────────────────────────── */

test('una película solo admite scope=title y los campos ajenos se descartan', () => {
  const input = aportar.normalizeInput({
    kind: 'embed', host: 'Mixdrop', url: 'https://mixdrop.co/e/x',
    work: 'tt0133093', type: 'movie', scope: 'episode', season: '3', episode: '4',
    handle: '  Maria_P  ', lang: 'Latino', quality: '1080p',
  });
  assert.equal(input.mediaType, 'movie');
  assert.equal(input.scope, 'title');
  assert.equal(input.season, null);
  assert.equal(input.episode, null);
  assert.equal(input.handle, 'maria_p', 'el alias se guarda en minúsculas y sin espacios');
  assert.equal(input.hostCode, 'mixdrop');
  assert.equal(input.infoHash, null, 'un embed no lleva hash');
});

test('un episodio de serie conserva temporada y número; un pack, solo temporada', () => {
  const episodio = aportar.normalizeInput({
    kind: 'embed', host: 'filemoon', url: 'https://filemoon.sx/e/x',
    work: 'https://www.themoviedb.org/tv/1399', type: 'series', scope: 'episode',
    season: '1', episode: '5', handle: 'ana',
  });
  assert.equal(episodio.mediaType, 'series', 'el tipo sale del enlace de TMDB');
  assert.equal(episodio.tmdbId, 1399);
  assert.equal(episodio.season, 1);
  assert.equal(episodio.episode, 5);

  const pack = aportar.normalizeInput({
    kind: 'torrent', hash: HASH, work: 'tt0944947', type: 'series', scope: 'season',
    season: '2', episode: '7', handle: 'ana',
  });
  assert.equal(pack.season, 2);
  assert.equal(pack.episode, null, 'un pack de temporada no lleva episodio');
  assert.equal(pack.linkKind, 'torrent');
  assert.equal(pack.embedUrl, null, 'un torrent no lleva URL de visor');
  assert.equal(pack.hostCode, null);
});

test('lo que no es calidad conocida ni idioma admitido no se guarda', () => {
  const input = aportar.normalizeInput({
    kind: 'embed', host: 'byse', url: 'https://byse.to/x', work: 'tt0133093',
    type: 'movie', handle: 'ana', quality: '8K inventada', lang: 'Inglés',
  });
  assert.equal(input.quality, null);
  assert.equal(input.language, null);
});

/* ── Validación previa ────────────────────────────────────────────────────── */

test('la validación previa rechaza lo mismo que la base, con su mismo código', () => {
  const valido = {
    handle: 'maria_p', linkKind: 'embed', mediaType: 'movie', scope: 'title',
    season: null, episode: null, imdbId: 'tt0133093', tmdbId: null,
    hostCode: 'mixdrop', embedUrl: 'https://mixdrop.co/e/x', infoHash: null,
  };
  assert.equal(aportar.validate(valido), null);

  const casos = [
    [{ handle: 'A' }, 'bad-handle'],
    [{ handle: 'con espacios' }, 'bad-handle'],
    [{ imdbId: null, tmdbId: null }, 'identity-required'],
    [{ imdbId: 'tt12' }, 'identity-required'],
    [{ linkKind: 'torrent', embedUrl: null, hostCode: null, infoHash: 'abc' }, 'bad-hash'],
    [{ linkKind: 'embed', hostCode: null, embedUrl: null }, 'embed-required'],
    [{ linkKind: 'embed', embedUrl: 'ftp://x.test/a' }, 'bad-url'],
    [{ mediaType: 'movie', scope: 'episode' }, 'bad-scope'],
    [{ mediaType: 'series', scope: 'episode', linkKind: 'embed', hostCode: 'byse', embedUrl: 'https://x.test/e', season: null, episode: null }, 'episode-required'],
    [{ mediaType: 'series', scope: 'season', linkKind: 'embed', hostCode: 'byse', embedUrl: 'https://x.test/e', season: null }, 'season-required'],
  ];
  for (const [cambio, esperado] of casos) {
    const resultado = aportar.validate({ ...valido, ...cambio });
    assert.equal(resultado?.error, esperado, `con ${JSON.stringify(cambio)} se esperaba ${esperado}`);
    assert.ok(resultado.message, 'todo rechazo lleva un mensaje para la página');
  }
});

test('cada código de rechazo tiene su mensaje en español', () => {
  for (const codigo of Object.keys(aportar.MESSAGES)) {
    assert.ok(aportar.MESSAGES[codigo].length > 12, codigo);
  }
});

/* ── Contrato con el SQL ──────────────────────────────────────────────────── */

test('los parámetros que se mandan son los de la firma de submit_link() en el SQL', async (t) => {
  const sql = fs.readFileSync(SQL, 'utf8');
  const firma = /create or replace function public\.submit_link\(([\s\S]*?)\)\s*returns jsonb/i.exec(sql);
  assert.ok(firma, 'no se encontró la firma de submit_link() en supabase/comunidad.sql');
  const delSql = [...firma[1].matchAll(/\b(p_[a-z_]+)\b/g)].map((m) => m[1]);
  assert.ok(delSql.length >= 16, `la firma del SQL debería tener 16 parámetros, tiene ${delSql.length}`);

  const pedidos = mockFetch(t, { rpc: { ok: true, id: 1, status: 'pending' } });
  configure();
  const outcome = await aportar.handleSubmission({
    bodyText: 'kind=embed&host=mixdrop&url=https%3A%2F%2Fmixdrop.co%2Fe%2Fx&work=tt0133093&type=movie&handle=maria_p&lang=Latino',
    contentType: 'application/x-www-form-urlencoded',
    ip: '203.0.113.7',
  });
  assert.equal(outcome.result.ok, true);

  const llamada = pedidos.find((p) => p.url.includes('/rest/v1/rpc/submit_link'));
  assert.ok(llamada, 'se debe llamar al RPC submit_link');
  const enviados = Object.keys(JSON.parse(llamada.options.body));
  assert.deepEqual(enviados.slice().sort(), delSql.slice().sort(),
    'los nombres de los parámetros deben coincidir con la firma del SQL');

  // Y van a la ruta buena con la clave anon, nunca con service_role.
  assert.equal(llamada.options.method, 'POST');
  assert.equal(llamada.options.headers.apikey, 'anon-de-prueba');
  assert.match(llamada.options.headers.Authorization, /^Bearer anon-de-prueba$/);
  assert.match(llamada.url, /^https:\/\/ejemplo\.supabase\.co\/rest\/v1\/rpc\/submit_link$/);
});

/* ── Envío ────────────────────────────────────────────────────────────────── */

test('un envío correcto devuelve la referencia y limpia el formulario', async (t) => {
  const pedidos = mockFetch(t, { rpc: { ok: true, id: 42, status: 'pending' } });
  configure();
  const outcome = await aportar.handleSubmission({
    bodyText: new URLSearchParams({
      kind: 'torrent', hash: HASH.toUpperCase(), trackers: 'udp://t.example:1337/announce',
      work: 'https://www.imdb.com/title/tt0944947/', type: 'series', scope: 'episode',
      season: '1', episode: '1', handle: 'Ana', lang: 'Subtitulado', quality: '1080p',
      page: 'https://ejemplo.test/serie', contact: 'ana@example.com',
    }).toString(),
    contentType: 'application/x-www-form-urlencoded',
    ip: '203.0.113.9',
  });
  assert.equal(outcome.status, 200);
  assert.equal(outcome.result.id, 42);
  assert.deepEqual(outcome.values, {}, 'tras un acierto el formulario se vacía');

  const cuerpo = JSON.parse(pedidos.find((p) => p.url.includes('rpc/submit_link')).options.body);
  assert.equal(cuerpo.p_info_hash, HASH, 'el hash se guarda en minúsculas');
  assert.deepEqual(cuerpo.p_trackers, ['udp://t.example:1337/announce']);
  assert.equal(cuerpo.p_imdb_id, 'tt0944947');
  assert.equal(cuerpo.p_scope, 'episode');
  assert.equal(cuerpo.p_season, 1);
  assert.equal(cuerpo.p_episode, 1);
  assert.equal(cuerpo.p_language, 'Subtitulado');
  assert.equal(cuerpo.p_handle, 'ana');
  assert.equal(cuerpo.p_contact, 'ana@example.com');
  assert.equal(cuerpo.p_embed_url, null, 'un torrent no lleva visor');
});

test('lo que rechaza la base se muestra tal cual y el formulario conserva los datos', async (t) => {
  mockFetch(t, { rpc: { ok: false, error: 'duplicate', message: 'Ese enlace ya está aportado.' } });
  configure();
  const outcome = await aportar.handleSubmission({
    bodyText: 'kind=embed&host=mixdrop&url=https%3A%2F%2Fmixdrop.co%2Fe%2Fx&work=tt0133093&type=movie&handle=maria_p',
    contentType: 'application/x-www-form-urlencoded',
    ip: '203.0.113.11',
  });
  assert.equal(outcome.status, 400);
  assert.equal(outcome.result.error, 'duplicate');
  assert.equal(outcome.values.url, 'https://mixdrop.co/e/x', 'se repobla para corregir sin volver a escribir');
  assert.equal(outcome.values.handle, 'maria_p');
});

test('un fallo de la base no lanza ni se traga: se dice que no se pudo', async (t) => {
  mockFetch(t, { rpc: { code: '42883', message: 'function submit_link does not exist' }, rpcStatus: 404 });
  configure();
  const outcome = await aportar.handleSubmission({
    bodyText: 'kind=embed&host=mixdrop&url=https%3A%2F%2Fx.test%2Fe&work=tt0133093&type=movie&handle=maria_p',
    contentType: 'application/x-www-form-urlencoded',
    ip: '203.0.113.13',
  });
  assert.equal(outcome.status, 400);
  assert.equal(outcome.result.ok, false);
  assert.equal(outcome.result.error, '42883');
  assert.match(outcome.result.message, /no existe|submit_link/i);
});

test('un anfitrión descartado se rechaza sin gastar la petición a la base', async (t) => {
  // PowVideo está medido como no extraíble (reto de Cloudflare) y ya no se
  // ofrece: un POST que lo nombre se corta aquí con `host-discarded`, sin
  // llamar a `submit_link()`. El mensaje nombra al anfitrión.
  const pedidos = mockFetch(t, {
    rpc: { ok: true, id: 99, status: 'pending' },
    hosts: [{ host_code: 'mixdrop', name: 'Mixdrop', extract_mode: 'dedicated' }],
  });
  configure();
  const outcome = await aportar.handleSubmission({
    bodyText: 'kind=embed&host=powvideo&url=https%3A%2F%2Fpowvideo.org%2Fembed-1.html&work=tt0133093&type=movie&handle=maria_p',
    contentType: 'application/x-www-form-urlencoded',
    ip: '203.0.113.41',
  });
  assert.equal(outcome.status, 400);
  assert.equal(outcome.result.error, 'host-discarded');
  assert.match(outcome.result.message, /PowVideo/, 'el nombre del anfitrión va en el mensaje');
  assert.match(outcome.result.message, /descartado/);
  assert.equal(pedidos.some((p) => p.url.includes('rpc/submit_link')), false,
    'no se gasta la petición a la base');
  assert.equal(outcome.values.host, 'powvideo', 'el formulario conserva lo elegido');
});

test('un directo con anfitrión descartado también se rechaza: se pega con un recomendado', async (t) => {
  // Aunque la URL ya sea `.mp4`, con host descartado no entra: el donante
  // pega el archivo con cualquier anfitrión recomendado, que el addon sirve
  // tal cual sin abrir ningún visor.
  const pedidos = mockFetch(t, { rpc: { ok: true, id: 99, status: 'pending' } });
  configure();
  const outcome = await aportar.handleSubmission({
    bodyText: 'kind=embed&host=voe&url=https%3A%2F%2Fcdn.x.test%2Fv.mp4%23t%3D30&work=tt0133093&type=movie&handle=maria_p',
    contentType: 'application/x-www-form-urlencoded',
    ip: '203.0.113.42',
  });
  assert.equal(outcome.result.error, 'host-discarded');
  assert.match(outcome.result.message, /Voe/);
  assert.equal(pedidos.some((p) => p.url.includes('rpc/submit_link')), false);
});

test('no-extractor sigue nombrando el anfitrión (base sin migrar)', () => {
  // Defensa para una base que aún no desactivó los `none`: si `submit_link()`
  // devuelve `no-extractor`, el mensaje nombra al anfitrión y —si el enlace ya
  // parece directo— apunta a la base sin migrar.
  const visor = aportar.noExtractorMessage(
    { hostCode: 'powvideo', embedUrl: 'https://powvideo.org/embed-1.html' },
    aportar.usableHosts(aportar.HOSTS_FALLBACK),
  );
  assert.match(visor, /PowVideo/, 'se encuentra aunque ya no se ofrezca');
  assert.match(visor, /\.m3u8/);
  assert.doesNotMatch(visor, /seed nuevo/,
    'un enlace de visor no es un archivo directo: no se habla de migrar');

  const directo = aportar.noExtractorMessage(
    { hostCode: 'voe', embedUrl: 'https://cdn.x.test/v.mp4#t=30' },
    aportar.usableHosts(aportar.HOSTS_FALLBACK),
  );
  assert.match(directo, /Voe/);
  assert.match(directo, /supabase\/comunidad\.sql/, 'dice qué hay que aplicar');
});

test('los cinco medidos en .probe/opacos.md ya no se ofrecen en el desplegable', () => {
  // Estar en `none` significa visor no extraíble: no se ofrecen como opción,
  // y la nota bajo el selector dice por qué. Los recomendados sí salen.
  const html = renderAportarPage({ origin: 'https://x.test', hosts: aportar.HOSTS_FALLBACK });
  for (const code of ['streamwish', 'voe', 'powvideo', 'hglink', 'hgcloud']) {
    assert.doesNotMatch(html, new RegExp(`<option value="${code}"`), code);
  }
  assert.match(html, /<option value="mixdrop"/, 'los recomendados sí se ofrecen');
  assert.match(html, /<option value="filemoon"/, 'los genéricos también');
  assert.match(html, /PowVideo, Voe, Streamwish, HgLink, HgCloud/, 'la nota nombra los descartados');
  assert.match(html, /no se ofrecen/, 'y dice que no se ofrecen');
});

test('sin Supabase configurado los aportes están cerrados y la página lo dice', async (t) => {
  config.reload({});
  t.after(() => { config.reload(null); aportar.resetHostsCache(); });
  const outcome = await aportar.handleSubmission({ bodyText: 'handle=maria_p', contentType: '', ip: '203.0.113.15' });
  assert.equal(outcome.status, 503);
  assert.equal(outcome.result.error, 'not-configured');

  const html = await aportar.renderPage({ origin: 'https://x.test', addonName: 'RamdonLatam', version: '2.5.0' });
  assert.match(html, /Los aportes están cerrados/);
  assert.match(html, /SUPABASE_URL/);
  assert.match(html, /<button[^>]+disabled/, 'el botón no se puede pulsar');
  assert.deepEqual(await aportar.hostsFor(), aportar.usableHosts(aportar.HOSTS_FALLBACK),
    'sin base se usa la lista de respaldo, sin los descartados');
});

test('el límite propio por IP corta el sexto envío y no afecta a otra IP', () => {
  const ip = '198.51.100.23';
  for (let i = 0; i < 6; i += 1) assert.equal(aportar.rateAllows(ip), true, `envío ${i + 1}`);
  assert.equal(aportar.rateAllows(ip), false, 'el séptimo se corta');
  assert.equal(aportar.rateAllows('198.51.100.24'), true, 'otra IP sigue pudiendo');
});

/* ── La página ────────────────────────────────────────────────────────────── */

test('la página trae todos los campos y las cuatro opciones de idioma', () => {
  const html = renderAportarPage({
    origin: 'https://x.test', addonName: 'RamdonLatam', version: '2.5.0',
    hosts: [{ code: 'mixdrop', name: 'Mixdrop', mode: 'dedicated' }, { code: 'redeflix', name: 'Redeflix', mode: 'none' }],
  });
  for (const campo of ['kind', 'host', 'url', 'hash', 'trackers', 'work', 'type', 'scope', 'season', 'episode', 'lang', 'quality', 'page', 'handle', 'contact']) {
    assert.match(html, new RegExp(`name="${campo}"`), `falta el campo ${campo}`);
  }
  assert.equal(html.match(/method="post"/g).length, 1, 'un solo formulario, y envía por POST');
  assert.match(html, /action="\/aportar"/);
  for (const idioma of LANGUAGE_OPTIONS) assert.match(html, new RegExp(`value="${idioma}"`));
  // De los cuatro, ni uno más: el inglés lo descarta el filtro de idioma.
  assert.doesNotMatch(html, /value="Inglés"/);
  // Un anfitrión descartado (`none`) no se ofrece aunque venga en la lista.
  assert.doesNotMatch(html, /<option value="redeflix"/, 'los descartados no salen en el selector');
  // Sin acentos graves sueltos: el script de cliente vive en un template literal.
  assert.ok(!html.includes('`'), 'no debe quedar ningún backtick en el HTML');
});

test('la página escapa lo que se repobla: un alias hostil no ejecuta nada', () => {
  const hostil = '"><script>alert(1)</script>';
  const html = renderAportarPage({
    origin: 'https://x.test', addonName: 'RamdonLatam', version: '2.5.0',
    hosts: [{ code: 'mixdrop', name: 'Mixdrop', mode: 'dedicated' }],
    values: { handle: hostil, url: hostil, work: hostil, trackers: hostil },
    result: { ok: false, title: 'No se pudo enviar', message: hostil, code: hostil },
  });
  assert.doesNotMatch(html, /<script>alert\(1\)<\/script>/);
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
});

test('el resultado se pinta como banner, y el acierto anuncia que queda pendiente', () => {
  const ok = renderAportarPage({
    origin: 'https://x.test', hosts: [],
    result: aportar.bannerOf({ ok: true, id: 42, status: 'pending' }),
  });
  assert.match(ok, /class="banner ok"/);
  assert.match(ok, /Aporte recibido/);
  assert.match(ok, /#42/);
  assert.match(ok, /pendiente/, 'no se promete publicación: se comprueba primero');

  const mal = renderAportarPage({
    origin: 'https://x.test', hosts: [],
    result: aportar.bannerOf({ ok: false, error: 'no-extractor' }),
  });
  assert.match(mal, /class="banner err"/);
  assert.match(mal, /no sabe abrir el visor/);
  assert.match(mal, /<code>no-extractor<\/code>/, 'el código va para poder diagnosticar');

  // Un código desconocido no se queda sin mensaje.
  const raro = aportar.bannerOf({ ok: false, error: 'error-nuevo' });
  assert.equal(raro.ok, false);
  assert.ok(raro.message.length > 10);
});

test('la página funciona sin JavaScript: los paneles se ocultan con una clase que añade el script', () => {
  const html = renderAportarPage({ origin: 'https://x.test', hosts: [] });
  assert.match(html, /document\.documentElement\.classList\.add\('js'\)/);
  assert.match(html, /\.js \[data-only\] \{ display: none; \}/);
  assert.match(html, /data-only="kind:torrent"/);
  assert.match(html, /data-only="type:series"/);
  // Y el script conmuta los paneles según el valor elegido.
  assert.match(html, /querySelectorAll\('\[data-only\^="' \+ group \+ ':"\]'\)/);
});

test('los anfitriones del formulario salen de la base cuando responde', async (t) => {
  const pedidos = mockFetch(t, {
    hosts: [
      { host_code: 'mixdrop', name: 'Mixdrop', has_extractor: true, extract_mode: 'dedicated' },
      { host_code: 'doodstream', name: 'Doodstream', has_extractor: false, extract_mode: 'generic' },
      { host_code: 'voe', name: 'Voe', has_extractor: false, extract_mode: 'none' },
      { host_code: 'torrent', name: 'Torrent (P2P)', has_extractor: true, extract_mode: 'dedicated' },
    ],
  });
  configure();
  const hosts = await aportar.hostsFor();
  assert.deepEqual(hosts.map((h) => h.code), ['mixdrop', 'doodstream'],
    'el pseudo-anfitrión torrent no se ofrece: no es un visor; Voe (`none`) tampoco: está descartado');
  assert.deepEqual(hosts.map((h) => h.mode), ['dedicated', 'generic']);
  assert.match(pedidos.find((p) => p.url.includes('video_hosts')).url, /is_active=eq\.true/);
  assert.match(pedidos.find((p) => p.url.includes('video_hosts')).url, /extract_mode/);

  // La segunda visita usa la caché: no se vuelve a preguntar a la base.
  await aportar.hostsFor();
  assert.equal(pedidos.filter((p) => p.url.includes('video_hosts')).length, 1);
});

test('si la base viene sin migrar, el modo se deduce del booleano antiguo', async (t) => {
  mockFetch(t, {
    hosts: [
      { host_code: 'mixdrop', name: 'Mixdrop', has_extractor: true },
      { host_code: 'raro', name: 'Raro', has_extractor: false },
      { host_code: 'mentira', name: 'Mentira', has_extractor: true, extract_mode: 'basura' },
    ],
  });
  configure();
  const hosts = await aportar.hostsFor();
  // `raro` se deduce como `none` (sin extractor) y queda descartado: no se ofrece.
  assert.deepEqual(hosts.map((h) => h.code), ['mixdrop', 'mentira']);
  assert.deepEqual(hosts.map((h) => h.mode), ['dedicated', 'dedicated']);
});

test('la lista de respaldo no diverge del seed del SQL', () => {
  // HOSTS_FALLBACK está copiada a mano y el seed vive en la base: si uno cambia y
  // el otro no, el formulario sin base ofrecería anfitriones distintos. Se
  // comparan código a código, con su modo.
  const sql = fs.readFileSync(SQL, 'utf8');
  const seed = /insert into public\.video_hosts[\s\S]*?\non conflict/.exec(sql)[0];
  const filas = [...seed.matchAll(/^ {2}\('([a-z0-9]+)',\s+'([^']+)',\s+(null|'[^']*'),\s+'(dedicated|generic|none)'\)/gm)]
    .map((m) => ({ code: m[1], name: m[2], mode: m[4] }))
    .filter((h) => h.code !== 'torrent', 'el P2P no es un visor');
  const respaldo = aportar.HOSTS_FALLBACK.map(({ code, name, mode }) => ({ code, name, mode }));
  assert.deepEqual(respaldo, filas);
});

test('el SQL también descarta los `none`: los desactiva y `submit_link()` los rechaza', () => {
  // Si el addon deja de ofrecerlos pero la base los sigue aceptando, un POST
  // directo a la API los colaría. El seed los desactiva y la función devuelve
  // `host-discarded` para ellos, con el mismo código que el addon usa.
  const sql = fs.readFileSync(SQL, 'utf8');
  assert.match(sql, /update public\.video_hosts set is_active = false where extract_mode = 'none'/,
    'el seed desactiva los medidos como no extraíbles');
  assert.match(sql, /'error', 'host-discarded'/, 'submit_link() los rechaza con su código');
  assert.ok(aportar.MESSAGES['host-discarded'], 'el addon tiene mensaje para ese código');
  // Y los ofrecibles son justo los que quedan activos: 9 dedicados + 15 genéricos.
  const ofrecibles = aportar.usableHosts(aportar.HOSTS_FALLBACK);
  assert.equal(ofrecibles.length, 24, '29 en total menos los 5 descartados');
  assert.equal(ofrecibles.filter((h) => h.mode === 'dedicated').length, 9);
  assert.equal(ofrecibles.filter((h) => h.mode === 'generic').length, 15);
  assert.equal(aportar.discardedHost({ hostCode: 'powvideo' })?.name, 'PowVideo');
  assert.equal(aportar.discardedHost({ hostCode: 'mixdrop' }), null, 'un recomendado no es descartado');
});

test('el formulario agrupa los anfitriones de mejor a peor y descarta los peores', () => {
  const html = renderAportarPage({
    origin: 'https://x.test',
    hosts: [
      { code: 'voe', name: 'Voe', mode: 'none' },
      { code: 'mixdrop', name: 'Mixdrop', mode: 'dedicated' },
      { code: 'firestream', name: 'Firestream', mode: 'generic' },
    ],
  });
  // Los recomendados van primero, los que pueden funcionar después, y el
  // descartado (Voe, `none`) no sale aunque venga en la lista.
  const selector = /<select name="host">([\s\S]*?)<\/select>/.exec(html)[1];
  const opciones = [...selector.matchAll(/<option value="([a-z0-9]+)"/g)].map((m) => m[1]);
  assert.deepEqual(opciones, ['mixdrop', 'firestream']);
  assert.match(html, /<optgroup label="Recomendados · funcionan mejor">/);
  assert.match(html, /<optgroup label="Pueden funcionar · se comprueban al enviar">/);
  assert.match(html, /Firestream · sin extractor dedicado/);
  assert.doesNotMatch(html, /Mixdrop ·/, 'el que tiene extractor dedicado no lleva aviso');
  assert.match(html, /no se ofrecen/, 'y se explica por qué no salen los descartados');
});

test('si la base no responde, el formulario sigue usable con la lista de respaldo', async (t) => {
  mockFetch(t, { hosts: null, hostsStatus: 500 });
  configure();
  const hosts = await aportar.hostsFor();
  assert.deepEqual(hosts, aportar.usableHosts(aportar.HOSTS_FALLBACK),
    'la lista de respaldo también descarta los `none`');
  assert.ok(hosts.some((h) => h.code === 'filemoon'));
  assert.equal(hosts.find((h) => h.code === 'filemoon').mode, 'generic',
    'Filemoon no tiene extractor dedicado: la lista de respaldo ya no lo dice');
});

/* ------------------------------------------------------------------ *
 * El rediseño de la página
 *
 * Cuatro tarjetas seguidas en el móvil eran una tira sin más referencia que
 * los números: ni se sabía cuánto quedaba ni cómo iba a quedar el aporte. El
 * índice de pasos, el resumen en vivo y la barra inferior son lo que se añadió,
 * y esto comprueba que están y que funcionan de verdad (con jsdom, sin red).
 * ------------------------------------------------------------------ */

const HOSTS_UI = [
  { code: 'mixdrop', name: 'Mixdrop', mode: 'dedicated' },
  { code: 'filemoon', name: 'Filemoon', mode: 'generic' },
];

test('la página lleva índice de pasos, resumen en vivo y barra de envío', () => {
  const html = renderAportarPage({ origin: 'https://x.test', hosts: HOSTS_UI });
  assert.match(html, /<nav class="stepnav" aria-label="Secciones del formulario">/);
  assert.equal((html.match(/class="stepnav"|data-step="/g) || []).length > 4, true, 'cuatro pasos y el contenedor');
  for (const n of [1, 2, 3, 4]) {
    assert.match(html, new RegExp(`href="#paso-${n}"`), `el índice enlaza al paso ${n}`);
    assert.match(html, new RegExp(`<section class="card" id="paso-${n}">`), `la tarjeta ${n} tiene ancla`);
  }
  // Resumen: los huecos que rellena el script, vacíos y sin inventar datos.
  assert.match(html, /id="resVisor"/);
  assert.match(html, /id="resPreview"/);
  assert.match(html, /Así se verá en Stremio/);
  // La barra inferior envía el mismo formulario sin duplicarlo.
  assert.match(html, /<div class="dock">/);
  assert.match(html, /type="submit" form="aporteForm"/);
  assert.equal(html.match(/<form /g).length, 1, 'sigue habiendo un solo formulario');
  // Sin acentos graves: el script de cliente vive en un template literal.
  assert.ok(!html.includes('`'));
});

test('la referencia del aporte se puede copiar, y solo cuando hay aporte', () => {
  const conRef = renderAportarPage({
    origin: 'https://x.test', hosts: HOSTS_UI,
    result: aportar.bannerOf({ ok: true, id: 42, status: 'pending' }),
  });
  assert.match(conRef, /data-copy="#42"/);
  assert.match(conRef, /id="resultado"/, 'el banner puede recibir el foco al volver');
  assert.match(conRef, /tabindex="-1"/);

  const sinRef = renderAportarPage({ origin: 'https://x.test', hosts: HOSTS_UI });
  // El script menciona `[data-copy]`; lo que no puede haber es el botón.
  assert.doesNotMatch(sinRef, /data-copy="#/, 'sin aporte no hay nada que copiar');
});

test('el resumen se rellena solo al escribir y marca los pasos completados', () => {
  const html = renderAportarPage({ origin: 'https://x.test', hosts: HOSTS_UI });
  const dom = new JSDOM(html, { runScripts: 'dangerously' });
  const { document } = dom.window;
  const form = document.getElementById('aporteForm');
  const set = (selector, value) => {
    const node = form.querySelector(selector);
    node.value = value;
    node.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
    return node;
  };

  // Al cargar: nada inventado, y el paso 2 dice qué falta.
  assert.match(document.getElementById('resObra').textContent, /Falta el id/);
  assert.equal(document.querySelector('.stepnav a[data-step="2"]').getAttribute('data-done'), null);

  set('input[name="url"]', 'https://mixdrop.co/e/abc');
  set('input[name="work"]', 'https://www.imdb.com/title/tt0133093/');
  set('input[name="handle"]', 'maria_p');

  assert.equal(document.getElementById('resVisor').textContent, 'Mixdrop');
  assert.equal(document.getElementById('resObra').textContent, 'tt0133093');
  assert.match(document.getElementById('resPreview').textContent, /tt0133093 · Mixdrop · Latino/);
  assert.equal(document.getElementById('dockObra').textContent, 'tt0133093');
  // 1 (visor + URL), 2 (obra) y 4 (alias) quedan completos; el 3 es opcional.
  for (const n of ['1', '2', '4']) {
    assert.equal(document.querySelector(`.stepnav a[data-step="${n}"]`).getAttribute('data-done'), '1', `paso ${n}`);
  }
  assert.equal(document.querySelector('.stepnav a[data-step="3"]').getAttribute('data-done'), null,
    'los detalles son opcionales: no se marcan como pendientes');

  // Un episodio de serie sí se resume con temporada y número. Hay que elegir
  // «Un episodio»: el alcance arranca en «la obra completa» porque el tipo por
  // defecto es película.
  const serie = form.querySelector('input[name="type"][value="series"]');
  serie.checked = true;
  serie.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  const scope = form.querySelector('input[name="scope"][value="episode"]');
  scope.checked = true;
  scope.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  set('input[name="season"]', '2');
  set('input[name="episode"]', '7');
  assert.match(document.getElementById('resEp').textContent, /T2E7/);
  assert.match(document.getElementById('resPreview').textContent, /T2E7/);
});

/* ------------------------------------------------------------------ *
 * Diagnóstico de la instalación cerrada
 *
 * En producción el Worker lee su configuración de Cloudflare, no del `.env`
 * local (que está en .gitignore y nunca se despliega). Cuando falta una
 * variable, /aportar se cierra; el mensaje tenía que decir CUÁL falta, porque
 * «la URL y la clave» obliga a revisar las dos aunque solo falte una.
 * ------------------------------------------------------------------ */

test('cerrada sin nada: el banner nombra las dos variables', () => {
  config.reload({});
  const html = renderAportarPage({ open: false, missing: config.comunidadGap, hosts: [] });
  assert.deepEqual(config.comunidadGap, ['SUPABASE_URL', 'SUPABASE_ANON_KEY']);
  assert.match(html, /le falta <code>SUPABASE_URL<\/code> y <code>SUPABASE_ANON_KEY<\/code>/);
  assert.match(html, /Aportes cerrados/, 'el botón sale deshabilitado y con su etiqueta');
});

test('cerrada con la URL puesta: el banner nombra SOLO la clave', () => {
  config.reload({ SUPABASE_URL: 'https://ejemplo.supabase.co' });
  assert.equal(config.comunidadConfigured, false);
  assert.deepEqual(config.comunidadGap, ['SUPABASE_ANON_KEY'],
    'este es el caso real del Worker desplegado: la URL viaja en [vars] de wrangler.toml');
  const html = renderAportarPage({ open: false, missing: config.comunidadGap, hosts: [] });
  assert.match(html, /le falta <code>SUPABASE_ANON_KEY<\/code>\./);
  assert.doesNotMatch(html, /<code>SUPABASE_URL<\/code>/, 'no se menciona la que sí está');
});

test('la clave publishable nueva cuenta como clave y cierra el hueco', () => {
  config.reload({
    SUPABASE_URL: 'https://ejemplo.supabase.co',
    SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_de_prueba',
  });
  assert.equal(config.comunidadConfigured, true);
  assert.deepEqual(config.comunidadGap, []);
  assert.equal(config.supabaseAnonKey, 'sb_publishable_de_prueba',
    'SUPABASE_ANON_KEY y SUPABASE_PUBLISHABLE_KEY son la misma cabecera apikey');
});

test('el hueco nunca revela el valor de una variable, solo su nombre', () => {
  config.reload({
    SUPABASE_URL: 'https://ejemplo.supabase.co',
    SUPABASE_ANON_KEY: 'anon-super-secreta',
  });
  const html = renderAportarPage({ open: true, missing: config.comunidadGap, hosts: [] });
  assert.doesNotMatch(html, /anon-super-secreta/);
  assert.doesNotMatch(JSON.stringify(config.comunidadGap), /anon-super-secreta/);
});

/* ------------------------------------------------------------------ *
 * La lista de respaldo no debe disimular una base desactualizada
 *
 * Regresión real: una base con 10 anfitriones y sin la columna
 * `extract_mode` hacía que la consulta de `video_hosts` fallara, y la página
 * pintaba los 29 de `HOSTS_FALLBACK` con aspecto de estar bien. El donante
 * elegía uno inexistente y se comía un `unknown-host` sin entender de dónde
 * salía. El fallo tiene que verse.
 * ------------------------------------------------------------------ */

const AVISO = /No pude leer los anfitriones de la base de datos/;

test('si la consulta de anfitriones falla, la página lo dice', async (t) => {
  mockFetch(t, { hosts: null, hostsStatus: 500 });
  configure();
  const html = await aportar.renderPage({ origin: 'https://addon.example' });
  assert.equal(aportar.hostsSource(), 'fallback');
  assert.match(html, AVISO);
  assert.match(html, /supabase\/comunidad\.sql/, 'y apunta al archivo que hay que aplicar');
  assert.match(html, /unknown-host/, 'y al error que el donante va a ver');
});

test('si la base responde, no hay aviso de lista de respaldo', async (t) => {
  mockFetch(t, {
    hosts: [
      { host_code: 'mixdrop', name: 'Mixdrop', has_extractor: true, extract_mode: 'dedicated' },
      { host_code: 'firestream', name: 'Firestream', has_extractor: false, extract_mode: 'generic' },
    ],
  });
  configure();
  const html = await aportar.renderPage({ origin: 'https://addon.example' });
  assert.equal(aportar.hostsSource(), 'db');
  assert.doesNotMatch(html, AVISO);
  assert.match(html, /Firestream/, 'y la lista sale de la base');
});

test('una base sin la columna extract_mode no rompe la página', async (t) => {
  // El estado real del proyecto del usuario antes de aplicar la migración:
  // la consulta pide `extract_mode`, PostgREST responde 400 y no hay columna.
  mockFetch(t, { hosts: null, hostsStatus: 400 });
  configure();
  const html = await aportar.renderPage({ origin: 'https://addon.example' });
  assert.equal(aportar.hostsSource(), 'fallback');
  assert.match(html, AVISO);
  assert.ok(ofreceHost(html, 'firestream'),
    'la lista de respaldo sigue ofreciendo los recomendados; el aviso es lo que falta');
  assert.equal(ofreceHost(html, 'powvideo'), false,
    'y sigue descartando los `none` aunque la base no responda');
});

test('instalación cerrada: manda el aviso de cerrada, no el de respaldo', async () => {
  config.reload({});
  const html = await aportar.renderPage({ origin: 'https://addon.example' });
  assert.match(html, /Los aportes están cerrados/);
  assert.doesNotMatch(html, AVISO, 'cerrada ya es un aviso mayor; no se apilan');
});

/** ¿El desplegable ofrece este anfitrión? */
function ofreceHost(html, code) {
  return new RegExp(`<option value="${code}"`).test(html);
}
