'use strict';

/**
 * Configurador del addon: de la página a la reproducción.
 *
 * Cubre el ciclo completo que antes estaba roto:
 *  1. `lib/userConfig.js` codifica/decodifica la selección en la URL,
 *  2. manifest, catálogos y streams la aplican de verdad,
 *  3. `/configure` se sirve en Node/Vercel y en el Cloudflare Worker,
 *  4. la página funciona en un navegador (jsdom): la versión anterior lanzaba
 *     un ReferenceError en cuanto cargaba y no generaba ninguna URL.
 */

const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');

const core = require('../lib/core');
const userConfig = require('../lib/userConfig');
const playlist = require('../lib/livePlaylist');
const { parseAddonPath } = require('../lib/addonRoute');
const configurePage = require('../lib/configurePage');

const ALL_GROUPS = userConfig.availableGroups();
const ALL_IDS = ALL_GROUPS.map((group) => group.id);

/* ------------------------------------------------------------------ *
 * 1. Configuración en la URL
 * ------------------------------------------------------------------ */

describe('userConfig: la selección viaja en la URL', () => {
  test('por defecto no genera segmento y compact no inventa claves', () => {
    assert.equal(userConfig.encodeConfig(userConfig.defaults()), '');
    assert.deepEqual(userConfig.compact(userConfig.defaults()), {});
    assert.equal(userConfig.encodeConfig(null), '');
    assert.equal(userConfig.signature(null), '');
    assert.ok(userConfig.isDefault(userConfig.normalize({})));
  });

  test('ida y vuelta completa: lo que se codifica se decodifica igual', () => {
    const cfg = userConfig.normalize({
      groups: ['nicaragua', 'deportes', 'mexico'],
      country: 'mexico',
      verified: true,
      sort: 'name',
      perPage: 50,
      signals: 3,
      audio: 'lat',
      quality: '720p',
      providers: ['spinflix', 'vimeus'],
    });
    const segment = userConfig.encodeConfig(cfg);
    assert.ok(segment.length > 10 && segment.length < 400, `segmento=${segment}`);
    assert.match(segment, /^[A-Za-z0-9_-]+$/, 'base64url sin padding');
    const decoded = userConfig.decodeSegment(segment);
    assert.equal(decoded.kind, 'config');
    assert.deepEqual(userConfig.compact(decoded.cfg), userConfig.compact(cfg));
    assert.equal(userConfig.encodeConfig(decoded.cfg), segment, 'canónico y reproducible');
  });

  test('URL corta: desmarcar poco se serializa como omit', () => {
    const cfg = userConfig.normalize({ omit: ['cine'] });
    assert.equal(cfg.groups.length, ALL_IDS.length - 1);
    assert.ok(!cfg.groups.includes('tv_m3u_cine'));
    const compact = userConfig.compact(cfg);
    assert.deepEqual(compact.omit, ['cine']);
    assert.ok(!compact.groups, 'no debe publicar la lista larga');
    assert.ok(userConfig.encodeConfig(cfg).length < 40);
    // Y al revés: marcar pocos estantes usa `groups`.
    const few = userConfig.normalize({ groups: ['nicaragua'] });
    assert.deepEqual(userConfig.compact(few).groups, ['nicaragua']);
  });

  test('tolerante con enlaces antiguos y valores imposibles', () => {
    // Configuración de una versión retirada: claves desconocidas se ignoran.
    const legacy = userConfig.decodeSegment(
      Buffer.from(JSON.stringify({ lang: 'es-MX', region: 'MX', platforms: ['netflix'], studios: ['marvel'] })).toString('base64url'),
    );
    assert.equal(legacy.kind, 'config');
    assert.ok(userConfig.isDefault(legacy.cfg), 'sin claves válidas vuelve al addon completo');

    const clamped = userConfig.normalize({
      signals: 99, perPage: 33, sort: 'imposible', audio: 'klingon', quality: '8K',
      groups: ['no-existe', 'mexico'], providers: ['fuente-falsa', 'spinflix_p2p'],
      country: 'tv_m3u_cine',
    });
    assert.equal(clamped.signals, userConfig.SIGNALS_MAX);
    assert.equal(clamped.perPage, 24, 'se ajusta al valor admitido más cercano');
    assert.equal(clamped.sort, 'default');
    assert.equal(clamped.audio, 'all');
    assert.equal(clamped.quality, 'all');
    assert.deepEqual(clamped.groups, ['tv_m3u_mexico']);
    assert.deepEqual(clamped.providers, ['spinflix'], 'los alias se unifican');
    assert.equal(clamped.country, null, 'un país fuera de la selección se descarta');
  });

  test('segmentos rotos se distinguen de rutas normales', () => {
    assert.equal(userConfig.decodeSegment(Buffer.from('{"country":').toString('base64url')).kind, 'invalid');
    assert.equal(userConfig.decodeSegment(Buffer.from('not-json').toString('base64url')).kind, 'none');
    assert.equal(userConfig.decodeSegment('mm_member=abc; mm_mk=def').kind, 'none');
    assert.equal(userConfig.decodeSegment('').kind, 'none');
    assert.equal(userConfig.decodeSegment('x').kind, 'none');
  });

  test('el analizador de rutas entiende configuración, sesión y rutas sueltas', () => {
    const segment = userConfig.encodeConfig(userConfig.normalize({ country: 'mexico' }));
    const configured = parseAddonPath(`/${segment}/catalog/tv/tv_m3u_mexico.json`);
    assert.equal(configured.pathname, '/catalog/tv/tv_m3u_mexico.json');
    assert.equal(configured.cfg.country, 'tv_m3u_mexico');
    assert.equal(configured.prefix, `/${segment}`);

    const configure = parseAddonPath(`/${segment}/configure`);
    assert.equal(configure.configure, true);
    assert.equal(configure.pathname, '/configure');
    assert.equal(configure.cfg.country, 'tv_m3u_mexico');

    const bare = parseAddonPath(`/${segment}`);
    assert.equal(bare.redirectTo, `/${segment}/manifest.json`);

    // Sesión UltraPelisHD (enlaces heredados) sigue mandando sobre la config.
    const session = parseAddonPath('/uph_bW1fbWVtYmVyPWFiYw/manifest.json');
    assert.equal(session.pathname, '/manifest.json');
    assert.ok(session.cookies && session.cookies.mm_member);

    // Rutas reservadas y prefijos desconocidos no se confunden con configuración.
    assert.equal(parseAddonPath('/manifest.json').pathname, '/manifest.json');
    assert.equal(parseAddonPath('/catalog/tv/tv_m3u_cine.json').pathname, '/catalog/tv/tv_m3u_cine.json');
    assert.equal(parseAddonPath('/assets/logo.png').pathname, '/assets/logo.png');
    assert.equal(parseAddonPath('/configure').configure, true);
    assert.equal(parseAddonPath('/').root, true);
    assert.equal(parseAddonPath('/una-ruta/manifest.json').pathname, '/manifest.json');
    assert.equal(parseAddonPath('/una-ruta/manifest.json').cfg, null);
    assert.equal(parseAddonPath('/cualquier-cosa').pathname, '/cualquier-cosa');

    // JSON roto delante de una ruta del addon: error claro, no addon completo.
    const broken = parseAddonPath(`/${Buffer.from('{"country":').toString('base64url')}/manifest.json`);
    assert.equal(broken.invalidConfig, true);
  });
});

/* ------------------------------------------------------------------ *
 * 2. La configuración cambia el addon de verdad
 * ------------------------------------------------------------------ */

describe('la configuración se aplica en manifest, catálogos y streams', () => {
  const nicaragua = playlist.playlistMetas('Nicaragua', { limit: 1 })[0];
  const multiSignal = playlist.playlistChannels().find((channel) => channel.urls.length > 2);

  test('manifest por defecto: todos los estantes y configurable', () => {
    const manifest = core.buildManifest('https://addon.example/assets/logo.png');
    assert.equal(manifest.catalogs.length, ALL_GROUPS.length);
    assert.equal(manifest.behaviorHints.configurable, true);
    assert.equal(manifest.behaviorHints.configurationRequired, false);
    assert.equal(manifest.name, 'RamdonLatam');
  });

  test('manifest personal: solo los estantes elegidos, con el país delante', () => {
    const cfg = userConfig.normalize({ groups: ['deportes', 'mexico', 'nicaragua'], country: 'nicaragua' });
    const manifest = core.buildManifest(null, cfg);
    assert.deepEqual(manifest.catalogs.map((catalog) => catalog.id), [
      'tv_m3u_nicaragua', 'tv_m3u_mexico', 'tv_m3u_deportes',
    ]);
    assert.equal(manifest.name, 'RamdonLatam · Nicaragua');
    assert.ok(manifest.catalogs.every((catalog) => catalog.type === 'tv'));
  });

  test('estante desactivado: catálogo vacío aunque exista', async () => {
    const cfg = userConfig.normalize({ groups: ['deportes'] });
    assert.deepEqual((await core.handleCatalog('tv', 'tv_m3u_cine', cfg, {})).metas, []);
    const enabled = await core.handleCatalog('tv', 'tv_m3u_deportes', cfg, {});
    assert.ok(enabled.metas.length > 0);
  });

  test('solo señales verificadas, orden alfabético y página a medida', async () => {
    const cfg = userConfig.normalize({ verified: true, sort: 'name', perPage: 24 });
    const result = await core.handleCatalog('tv', 'tv_m3u_deportes', cfg, {});
    const group = ALL_GROUPS.find((item) => item.id === 'tv_m3u_deportes');
    assert.ok(result.metas.length > 0 && result.metas.length <= 24);
    assert.ok(result.metas.length <= group.verified, 'nunca más que los verificados del estante');
    const names = result.metas.map((meta) => meta.name);
    const sorted = [...names].sort(new Intl.Collator('es').compare);
    assert.deepEqual(names, sorted, 'orden A–Z');

    // El canal entregado debe ser realmente verificado.
    const raw = playlist.playlistChannelById(result.metas[0].id);
    assert.ok(raw.segmentVerified || raw.urls.some((url) => url.seg));

    const big = await core.handleCatalog('tv', 'tv_m3u_deportes', userConfig.normalize({ perPage: 200 }), {});
    assert.ok(big.metas.length > 24, '200 por página entrega más que 24');
    assert.ok(big.metas.length <= 200);
  });

  test('paginación con configuración: skip sigue funcionando', async () => {
    const cfg = userConfig.normalize({ perPage: 24 });
    const page1 = await core.handleCatalog('tv', 'tv_m3u_entretenimiento', cfg, {});
    const page2 = await core.handleCatalog('tv', 'tv_m3u_entretenimiento', cfg, { skip: '24' });
    assert.equal(page1.metas.length, 24);
    assert.ok(page2.metas.length > 0);
    assert.equal(
      new Set([...page1.metas, ...page2.metas].map((meta) => meta.id)).size,
      page1.metas.length + page2.metas.length,
      'sin solaparse',
    );
  });

  test('señales por canal y prioridad de las verificadas', async () => {
    assert.ok(multiSignal, 'hace falta un canal con varias señales');
    const full = await core.handleStream('tv', multiSignal.id, null);
    assert.equal(full.streams.length, Math.min(8, multiSignal.urls.length));

    const two = await core.handleStream('tv', multiSignal.id, userConfig.normalize({ signals: 2 }));
    assert.equal(two.streams.length, 2);
    assert.equal(two.streams[0].name, multiSignal.name);
    assert.match(two.streams[0].title, /🔴 En vivo/);

    const verified = await core.handleStream('tv', nicaragua.id, userConfig.normalize({ verified: true }));
    assert.ok(verified.streams.length >= 1, 'nunca deja al usuario sin reproducción');
  });

  test('fuentes, calidad e idioma en películas y series', () => {
    const hits = [
      { provider: 'spinflix', audioLabel: 'Latino', resolution: '1080p', url: 'https://a/1.m3u8' },
      { provider: 'vimeus', audioLabel: 'Sub Español', resolution: '720p', url: 'https://b/2.m3u8' },
      { provider: 'spinflix_p2p', audioLabel: 'Castellano', infoHash: 'a'.repeat(40) },
      { provider: 'animeflv', audioLabel: 'Japonés Sub', resolution: '480p', url: 'https://c/3.m3u8' },
    ];
    assert.equal(userConfig.filterVodHits(hits, null).length, 4);
    assert.deepEqual(
      userConfig.filterVodHits(hits, userConfig.normalize({ providers: ['spinflix'] })).map((h) => h.provider),
      ['spinflix', 'spinflix_p2p'],
      'los alias cuentan como la misma fuente',
    );
    assert.equal(
      userConfig.filterVodHits(hits, userConfig.normalize({ quality: '720p' })).length, 3,
      '4K/1080p por encima del tope se descartan',
    );
    assert.equal(
      userConfig.filterVodHits(hits, userConfig.normalize({ quality: '480p' })).length, 1,
      'con tope SD solo queda el enlace 480p',
    );
    // Tope imposible de cumplir: se conserva todo antes que dejar sin opciones.
    assert.equal(
      userConfig.filterVodHits(
        [{ provider: 'spinflix', resolution: '2160p', url: 'https://a/4k.m3u8' }],
        userConfig.normalize({ quality: '720p' }),
      ).length, 1, 'si nada cumple el tope, no se filtra',
    );

    const subFirst = [...hits].sort(
      (a, b) => userConfig.audioPreferenceRank(a, userConfig.normalize({ audio: 'sub' }))
        - userConfig.audioPreferenceRank(b, userConfig.normalize({ audio: 'sub' })),
    );
    assert.equal(subFirst[0].audioLabel, 'Sub Español');
    assert.equal(userConfig.audioPreferenceRank(hits[0], null), 0, 'sin preferencia no reordena');
  });

  test('la firma de configuración separa las cachés de cada instalación', () => {
    const a = userConfig.signature(userConfig.normalize({ providers: ['spinflix'] }));
    const b = userConfig.signature(userConfig.normalize({ providers: ['vimeus'] }));
    assert.ok(a && b && a !== b);
    assert.equal(userConfig.signature(userConfig.defaults()), '');
  });

  test('las claves de fuentes del configurador son las que consulta el addon', () => {
    for (const key of core.STREAM_PROVIDERS_LIST) {
      assert.ok(userConfig.PROVIDER_KEYS.includes(key), `${key} falta en el configurador`);
    }
  });
});

/* ------------------------------------------------------------------ *
 * 3. Rutas HTTP en Node/Vercel
 * ------------------------------------------------------------------ */

describe('/configure en la API de Node y Vercel', () => {
  const app = require('../api/index');
  let server;
  let baseUrl;

  before(async () => {
    await new Promise((resolve) => { server = app.listen(0, '127.0.0.1', resolve); });
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  after(() => new Promise((resolve) => server.close(resolve)));

  const get = (path, headers = {}) => fetch(`${baseUrl}${path}`, { headers, redirect: 'manual' });

  test('GET /configure devuelve la página (antes redirigía al manifest)', async () => {
    const res = await get('/configure');
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type'), /text\/html/);
    assert.equal(res.headers.get('access-control-allow-origin'), '*');
    const html = await res.text();
    assert.match(html, /<!DOCTYPE html>/i);
    assert.match(html, /Estantes del addon/);
    assert.match(html, /Instalar en Stremio/);
    assert.match(html, /Nicaragua/, 'los estantes reales están en la página');
    assert.match(html, /rl-configure-data/, 'datos inyectados por el servidor');
    // El fallo original: variables inexistentes mataban todo el script.
    assert.doesNotMatch(html, /typesEl|platformsEl|genresEl/);
    assert.ok(html.length > 40000, 'la página completa se sirve');
  });

  test('GET /<cfg>/configure abre con la selección del usuario cargada', async () => {
    const segment = userConfig.encodeConfig(userConfig.normalize({ country: 'mexico', verified: true }));
    const res = await get(`/${segment}/configure`);
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.match(html, /"current":\{[^}]*"country":"mexico"/);
    assert.match(html, /"verified":true/);
    assert.match(html, /<option value="tv_m3u_mexico"[^>]*selected/, 'el país va preseleccionado');
  });

  test('GET / sirve la página al navegador y redirige a Stremio al manifest', async () => {
    const html = await get('/', { Accept: 'text/html,application/xhtml+xml' });
    assert.equal(html.status, 200);
    assert.match(html.headers.get('content-type'), /text\/html/);
    assert.match(await html.text(), /Configurar|a medida/i);

    const plain = await get('/');
    assert.equal(plain.status, 302);
    assert.equal(plain.headers.get('location'), '/manifest.json');
  });

  test('la URL que genera la página filtra el manifest de verdad', async () => {
    const segment = userConfig.encodeConfig(userConfig.normalize({ groups: ['nicaragua', 'deportes'] }));
    const manifest = await (await get(`/${segment}/manifest.json`)).json();
    assert.deepEqual(manifest.catalogs.map((catalog) => catalog.id), ['tv_m3u_nicaragua', 'tv_m3u_deportes']);
    assert.equal(manifest.behaviorHints.configurable, true);

    const enabled = await (await get(`/${segment}/catalog/tv/tv_m3u_deportes.json`)).json();
    assert.ok(enabled.metas.length > 0);
    const disabled = await (await get(`/${segment}/catalog/tv/tv_m3u_cine.json`)).json();
    assert.deepEqual(disabled.metas, []);
  });

  test('streams y healthz con configuración', async () => {
    const channel = playlist.playlistMetas('Nicaragua', { limit: 1 })[0];
    const segment = userConfig.encodeConfig(userConfig.normalize({ signals: 1 }));
    const res = await get(`/${segment}/stream/tv/${encodeURIComponent(channel.id)}.json`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.streams.length, 1);

    const health = await (await get(`/${segment}/healthz`)).json();
    assert.equal(health.ok, true);
    assert.equal(health.configurable, true);
    assert.equal(health.configure, '/configure');
    assert.deepEqual(health.config, { signals: 1 });
  });

  test('enlaces de configuración rotos responden invalid_config', async () => {
    const res = await get(`/${Buffer.from('{"country":').toString('base64url')}/manifest.json`);
    assert.equal(res.status, 404);
    assert.equal((await res.json()).error, 'invalid_config');
  });

  test('enlaces antiguos siguen funcionando (sesión y config retirada)', async () => {
    const legacy = await get('/eyJsYW5nIjoiZXMifQ/manifest.json');
    assert.equal(legacy.status, 200);
    assert.equal((await legacy.json()).id, 'net.ramdonlatam.catalogos');

    const sessionSegment = `uph_${Buffer.from('mm_member=abc; mm_mk=def').toString('base64url')}`;
    const bare = await get(`/${sessionSegment}`);
    assert.equal(bare.status, 302);
    assert.equal(bare.headers.get('location'), `/${sessionSegment}/manifest.json`);
    const health = await (await get(`/${sessionSegment}/healthz`)).json();
    assert.equal(health.ultrapelishdSessionConfigured, true);
  });

  test('rutas desconocidas siguen en JSON', async () => {
    const res = await get('/no-existe');
    assert.equal(res.status, 404);
    assert.deepEqual(await res.json(), { error: 'not_found' });
  });
});

/* ------------------------------------------------------------------ *
 * 4. Rutas del Cloudflare Worker
 * ------------------------------------------------------------------ */

describe('/configure en el Cloudflare Worker', () => {
  let worker;
  const env = {};
  const origin = 'https://ramdonlatam.noe359866.workers.dev';

  before(async () => {
    worker = (await import('../worker.mjs')).default;
  });

  const get = (path, options = {}) => worker.fetch(new Request(`${origin}${path}`, options), env, {});

  test('GET /configure: HTML generado por el Worker', async () => {
    const res = await get('/configure');
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type'), /text\/html/);
    assert.equal(res.headers.get('access-control-allow-origin'), '*');
    const html = await res.text();
    assert.match(html, /Estantes del addon/);
    assert.match(html, new RegExp(origin.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), 'usa el origen real del Worker');
    assert.doesNotMatch(html, /typesEl/);
  });

  test('GET /<cfg>/configure con la selección cargada y HEAD sin cuerpo', async () => {
    const segment = userConfig.encodeConfig(userConfig.normalize({ country: 'nicaragua', signals: 2 }));
    const res = await get(`/${segment}/configure`);
    assert.equal(res.status, 200);
    assert.match(await res.text(), /"country":"nicaragua"/);

    const head = await get('/configure', { method: 'HEAD' });
    assert.equal(head.status, 200);
    assert.equal(await head.text(), '');
  });

  test('GET / : página para navegador, redirect para Stremio', async () => {
    const page = await get('/', { headers: { Accept: 'text/html' } });
    assert.equal(page.status, 200);
    assert.match(page.headers.get('content-type'), /text\/html/);

    const redirect = await get('/');
    assert.equal(redirect.status, 302);
    assert.equal(redirect.headers.get('location'), `${origin}/manifest.json`);
  });

  test('manifest, catálogos y streams con configuración en el Worker', async () => {
    const segment = userConfig.encodeConfig(userConfig.normalize({
      groups: ['nicaragua', 'deportes'], country: 'nicaragua', perPage: 24,
    }));
    const manifest = await (await get(`/${segment}/manifest.json`)).json();
    assert.deepEqual(manifest.catalogs.map((catalog) => catalog.id), ['tv_m3u_nicaragua', 'tv_m3u_deportes']);
    assert.equal(manifest.name, 'RamdonLatam · Nicaragua');

    const catalog = await (await get(`/${segment}/catalog/tv/tv_m3u_nicaragua.json`)).json();
    assert.ok(catalog.metas.length > 0 && catalog.metas.length <= 24);

    const off = await (await get(`/${segment}/catalog/tv/tv_m3u_cine.json`)).json();
    assert.deepEqual(off.metas, []);

    const channel = catalog.metas[0];
    const stream = await (await get(`/${segment}/stream/tv/${encodeURIComponent(channel.id)}.json`)).json();
    assert.ok(stream.streams.length >= 1);
  });

  test('configuración rota y segmento suelto', async () => {
    const broken = await get(`/${Buffer.from('{"groups":[').toString('base64url')}/manifest.json`);
    assert.equal(broken.status, 404);
    assert.equal((await broken.json()).error, 'invalid_config');

    const segment = userConfig.encodeConfig(userConfig.normalize({ country: 'mexico' }));
    const bare = await get(`/${segment}`);
    assert.equal(bare.status, 302);
    assert.equal(bare.headers.get('location'), `${origin}/${segment}/manifest.json`);
  });

  test('el proxy de canales y el logo siguen intactos', async () => {
    const logo = await get('/assets/logo.png');
    assert.equal(logo.status, 200);
    assert.equal(logo.headers.get('content-type'), 'image/png');
    const missing = await get('/ruta-inexistente');
    assert.equal(missing.status, 404);
  });
});

/* ------------------------------------------------------------------ *
 * 5. La página en un navegador simulado
 * ------------------------------------------------------------------ */

describe('la página de configuración funciona en el navegador', () => {
  const { JSDOM, VirtualConsole } = require('jsdom');
  const ORIGIN = 'https://ramdonlatam.example';

  function boot({ cfg = null, path = '/configure', withTextEncoder = true, htmlOverride = null } = {}) {
    const html = htmlOverride ?? configurePage.renderConfigurePage({ origin: ORIGIN, cfg, version: '2.5.0' });
    const errors = [];
    const virtualConsole = new VirtualConsole();
    virtualConsole.on('jsdomError', (error) => errors.push(error.message));
    virtualConsole.on('error', (...args) => errors.push(args.join(' ')));
    const dom = new JSDOM(html, {
      runScripts: 'dangerously',
      url: `${ORIGIN}${path}`,
      virtualConsole,
      pretendToBeVisual: true,
    });
    if (withTextEncoder) {
      dom.window.TextEncoder = TextEncoder;
      dom.window.TextDecoder = TextDecoder;
    }
    return { dom, window: dom.window, doc: dom.window.document, errors };
  }

  const fire = (element, type = 'input') => {
    element.dispatchEvent(new element.ownerDocument.defaultView.Event(type, { bubbles: true }));
  };
  const urlOf = (doc) => doc.getElementById('urlBox').textContent;
  const segmentOf = (doc) => {
    const match = new RegExp(`^${ORIGIN.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/([^/]+)/manifest\\.json$`).exec(urlOf(doc));
    return match ? match[1] : '';
  };
  const configOf = (doc) => (segmentOf(doc) ? userConfig.decodeSegment(segmentOf(doc)).cfg : userConfig.defaults());
  const input = (doc, selector) => doc.querySelector(selector);

  test('arranca sin errores y con la URL limpia (regresión del ReferenceError)', () => {
    const { doc, errors } = boot();
    assert.deepEqual(errors, []);
    assert.equal(urlOf(doc), `${ORIGIN}/manifest.json`);
    assert.equal(doc.getElementById('installBtn').getAttribute('href'), 'stremio://ramdonlatam.example/manifest.json');
    assert.equal(doc.querySelectorAll('#groupPicker input:checked').length, ALL_IDS.length);
    assert.equal(doc.getElementById('statGroups').textContent, `${ALL_IDS.length} / ${ALL_IDS.length}`);
    assert.equal(
      doc.querySelectorAll('#providerPicker input:checked').length,
      userConfig.DEFAULT_PROVIDER_KEYS.length,
      'los proveedores de nicho/experimental se muestran apagados por defecto',
    );
    assert.equal(doc.getElementById('statProviders').textContent,
      `${userConfig.DEFAULT_PROVIDER_KEYS.length} / ${userConfig.PROVIDER_KEYS.length}`);
    assert.equal(doc.getElementById('addonTitle').textContent, 'RamdonLatam');
  });

  test('funciona también sin TextEncoder (webviews antiguos)', () => {
    const { doc, errors } = boot({ withTextEncoder: false });
    assert.deepEqual(errors, []);
    const cine = input(doc, '#groupPicker input[value="tv_m3u_cine"]');
    cine.checked = false;
    fire(cine, 'change');
    const cfg = configOf(doc);
    assert.deepEqual(cfg.groups, ALL_IDS.filter((id) => id !== 'tv_m3u_cine'));
  });

  test('desmarcar un estante genera una URL que el addon entiende', () => {
    const { doc } = boot();
    const cine = input(doc, '#groupPicker input[value="tv_m3u_cine"]');
    cine.checked = false;
    fire(cine, 'change');

    assert.deepEqual(userConfig.compact(configOf(doc)), { omit: ['cine'] }, 'URL corta');
    assert.equal(doc.getElementById('statGroups').textContent, `${ALL_IDS.length - 1} / ${ALL_IDS.length}`);
    assert.match(doc.getElementById('installBtn').getAttribute('href'), /^stremio:\/\//);
    assert.match(doc.getElementById('activeFilters').textContent, /estantes/);
    // Y el addon la aplica: el manifiesto pierde exactamente ese estante.
    const manifest = core.buildManifest(null, configOf(doc));
    assert.equal(manifest.catalogs.length, ALL_IDS.length - 1);
    assert.ok(!manifest.catalogs.some((catalog) => catalog.id === 'tv_m3u_cine'));
    // La URL de la página se actualiza para poder recargar o compartir.
    assert.equal(doc.defaultView.location.pathname, `/${segmentOf(doc)}/configure`);
  });

  test('cada control cambia la configuración', () => {
    const { doc } = boot();

    const country = doc.getElementById('country');
    country.value = 'tv_m3u_mexico';
    fire(country, 'change');
    assert.equal(configOf(doc).country, 'tv_m3u_mexico');
    assert.equal(doc.getElementById('addonTitle').textContent, 'RamdonLatam · México');

    const verified = doc.getElementById('verified');
    verified.checked = true;
    fire(verified, 'change');
    assert.equal(configOf(doc).verified, true);
    assert.match(doc.querySelector('.switch').className, /is-on/, 'respaldo sin :has()');

    const signals = doc.getElementById('signals');
    signals.value = '3';
    fire(signals);
    assert.equal(configOf(doc).signals, 3);
    assert.equal(doc.getElementById('signalsOut').textContent, '3');

    const sortName = input(doc, 'input[name="sort"][value="name"]');
    sortName.checked = true;
    fire(sortName, 'change');
    assert.equal(configOf(doc).sort, 'name');

    const perPage = input(doc, 'input[name="perPage"][value="50"]');
    perPage.checked = true;
    fire(perPage, 'change');
    assert.equal(configOf(doc).perPage, 50);

    const audio = input(doc, 'input[name="audio"][value="lat"]');
    audio.checked = true;
    fire(audio, 'change');
    assert.equal(configOf(doc).audio, 'lat');

    const quality = input(doc, 'input[name="quality"][value="720p"]');
    quality.checked = true;
    fire(quality, 'change');
    assert.equal(configOf(doc).quality, '720p');

    const provider = input(doc, '#providerPicker input[value="vimeus"]');
    provider.checked = false;
    fire(provider, 'change');
    const cfg = configOf(doc);
    assert.equal(cfg.providers.length, userConfig.DEFAULT_PROVIDER_KEYS.length - 1);
    assert.ok(!cfg.providers.includes('vimeus'));
    assert.deepEqual(
      userConfig.compact(cfg).omitProviders.slice().sort(),
      ['vimeus', ...userConfig.DEFAULT_DISABLED_PROVIDER_KEYS].sort(),
      'la lista corta conserva también los opt-in apagados por defecto',
    );
  });

  test('las fuentes opt-in no se serializan por defecto y se puede elegir ninguna', () => {
    const { doc } = boot();
    assert.match(doc.body.textContent, /las fuentes se respetan de forma estricta/i,
      'la página no promete streams de fuentes que el usuario desmarcó');
    assert.equal(segmentOf(doc), '', 'las casillas por defecto no inventan una selección explícita');
    for (const key of userConfig.DEFAULT_DISABLED_PROVIDER_KEYS) {
      assert.equal(input(doc, `#providerPicker input[value="${key}"]`).checked, false, `${key} es opt-in`);
    }

    const providerInputs = [...doc.querySelectorAll('#providerPicker input[type="checkbox"]')];
    providerInputs.forEach((checkbox) => { checkbox.checked = false; });
    fire(providerInputs[0], 'change');
    assert.deepEqual(configOf(doc).providers, [], 'una selección vacía no vuelve a activar todas');

    doc.getElementById('resetTop').click();
    assert.equal(segmentOf(doc), '', 'restablecer regresa al conjunto por defecto');
    assert.equal(doc.querySelectorAll('#providerPicker input:checked').length, userConfig.DEFAULT_PROVIDER_KEYS.length);
  });

  test('atajos: LatAm, temáticas, ninguno, todos y restablecer', () => {
    const { doc } = boot();

    doc.getElementById('latamGroups').click();
    const latam = configOf(doc);
    assert.ok(latam.groups.includes('tv_m3u_nicaragua'));
    assert.ok(!latam.groups.includes('tv_m3u_ee-uu'), 'EE. UU. no es LatAm');

    doc.getElementById('topicGroups').click();
    const topics = configOf(doc);
    assert.ok(topics.groups.includes('tv_m3u_deportes'));
    assert.ok(!topics.groups.includes('tv_m3u_mexico'));

    doc.getElementById('noneGroups').click();
    // Sin estantes no se genera una URL instalable: se avisa en vez de publicar
    // un addon vacío.
    assert.equal(segmentOf(doc), '');
    assert.equal(doc.getElementById('installBtn').getAttribute('aria-disabled'), 'true');
    assert.match(doc.getElementById('status').textContent, /Ningún estante activo/);
    assert.match(doc.getElementById('groupNote').textContent, /al menos un estante/i);

    doc.getElementById('allGroups').click();
    assert.equal(segmentOf(doc), '', 'todos los estantes = addon por defecto');
    assert.equal(doc.getElementById('statGroups').textContent, `${ALL_IDS.length} / ${ALL_IDS.length}`);

    doc.getElementById('resetTop').click();
    assert.equal(segmentOf(doc), '', 'sin segmento: addon completo');
    assert.equal(doc.getElementById('country').value, '');
    assert.equal(doc.getElementById('verified').checked, false);
    assert.equal(doc.getElementById('signals').value, '8');
    assert.equal(input(doc, 'input[name="sort"]:checked').value, 'default');
  });

  test('buscador de estantes sin importar acentos', () => {
    const { doc } = boot();
    const search = doc.getElementById('groupSearch');
    search.value = 'mexi';
    fire(search);
    const visible = [...doc.querySelectorAll('#groupPicker .chip')]
      .filter((chip) => !chip.hidden)
      .map((chip) => chip.querySelector('b').textContent);
    assert.deepEqual(visible, ['México']);
    search.value = '';
    fire(search);
    assert.equal([...doc.querySelectorAll('#groupPicker .chip')].filter((chip) => !chip.hidden).length, ALL_IDS.length);
  });

  test('copiar URL usa el portapapeles y avisa', async () => {
    const { doc, window } = boot();
    let copied = null;
    Object.defineProperty(window.navigator, 'clipboard', {
      value: { writeText: async (text) => { copied = text; } },
      configurable: true,
    });
    doc.getElementById('copyBtn').click();
    await new Promise((resolve) => setTimeout(resolve, 10));
    assert.equal(copied, `${ORIGIN}/manifest.json`);
    assert.match(doc.getElementById('status').textContent, /copiada/i);
  });

  test('abrir /<cfg>/configure muestra la selección guardada', () => {
    const cfg = userConfig.normalize({
      groups: ['nicaragua', 'deportes'], country: 'nicaragua', verified: true, signals: 2, audio: 'sub',
    });
    const segment = userConfig.encodeConfig(cfg);
    const { doc, errors } = boot({ cfg, path: `/${segment}/configure` });
    assert.deepEqual(errors, []);
    const checked = [...doc.querySelectorAll('#groupPicker input:checked')].map((item) => item.value);
    assert.deepEqual(checked, ['tv_m3u_nicaragua', 'tv_m3u_deportes']);
    assert.equal(doc.getElementById('country').value, 'tv_m3u_nicaragua');
    assert.equal(doc.getElementById('verified').checked, true);
    assert.equal(doc.getElementById('signals').value, '2');
    assert.equal(input(doc, 'input[name="audio"]:checked').value, 'sub');
    assert.equal(doc.getElementById('addonTitle').textContent, 'RamdonLatam · Nicaragua');
    assert.deepEqual(userConfig.compact(configOf(doc)), userConfig.compact(cfg), 'la URL no cambia al abrir');
  });

  test('si el HTML llega sin la configuración inyectada, la lee de la URL', () => {
    // Copia cacheada o servida como archivo: DATA.current viene vacío pero la
    // URL sigue llevando el segmento, y la página debe reconstruir la selección.
    const cfg = userConfig.normalize({ groups: ['mexico'], country: 'mexico' });
    const segment = userConfig.encodeConfig(cfg);
    const { doc, errors } = boot({ cfg: null, path: `/${segment}/configure` });
    assert.deepEqual(errors, []);
    const checked = [...doc.querySelectorAll('#groupPicker input:checked')].map((item) => item.value);
    assert.deepEqual(checked, ['tv_m3u_mexico']);
    assert.equal(doc.getElementById('country').value, 'tv_m3u_mexico');
    assert.equal(segmentOf(doc), segment);
  });

  test('sin datos del addon la página avisa en vez de romperse en silencio', () => {
    const html = configurePage.renderConfigurePage({ origin: ORIGIN, cfg: null, version: '2.5.0' })
      .replace(/(<script id="rl-configure-data"[^>]*>)[\s\S]*?(<\/script>)/, '$1{"broken":true}$2');
    const { doc, errors } = boot({ htmlOverride: html });
    assert.deepEqual(errors, []);
    assert.match(doc.getElementById('urlBox').textContent, /No se pudieron cargar los datos/i);
  });

  test('accesibilidad: etiquetas, aria-live y controles nativos', () => {
    const html = configurePage.renderConfigurePage({ origin: ORIGIN, cfg: null, version: '2.5.0' });
    assert.match(html, /<html lang="es">/);
    assert.match(html, /aria-live="polite"/);
    assert.match(html, /role="status"/);
    assert.match(html, /prefers-reduced-motion/);
    assert.match(html, /name="viewport"/);
    assert.equal((html.match(/<label/g) || []).length > 40, true, 'controles etiquetados');
    assert.doesNotMatch(html, /https?:\/\/(?:fonts|cdn)\./, 'sin dependencias externas');
  });
});

test('la navegación de configuración apunta a secciones reales y los controles tienen etiquetas', () => {
  const { JSDOM } = require('jsdom');
  const html = configurePage.renderConfigurePage({ origin: 'https://example.test' });
  const doc = new JSDOM(html).window.document;
  const nav = doc.querySelector('nav[aria-label="Secciones de configuración"]');
  assert.ok(nav);
  assert.equal(nav.querySelectorAll('a').length, 4);
  for (const link of nav.querySelectorAll('a')) assert.ok(doc.querySelector(link.getAttribute('href')));
  assert.ok(doc.querySelector('label[for="country"]'));
  assert.ok(doc.querySelector('label[for="signals"]'));
  assert.equal(doc.querySelector('.skip-link').getAttribute('href'), '#configForm');
});
