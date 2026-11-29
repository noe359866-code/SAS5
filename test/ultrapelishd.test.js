'use strict';

const { describe, it, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const config = require('../lib/config');
const cache = require('../lib/cache');
const core = require('../lib/core');
const directMedia = require('../lib/directMedia');
const spinoff = require('../lib/spinoffAddon');
const uph = require('../lib/sites/ultrapelishd');

const FORBIDDEN_PROVIDER_RE = /ultrapelishd|ultrapelis|moviemaster|doodstream|spinflix|spinoff|vimeus|vimeos|videoapi|fuegocine/i;

const SAMPLE_SPLASH_HTML = `<!DOCTYPE html><html><head><title>Un momento…</title></head><body>
<div id="pdo7y5s8fvl3"></div>
<script>
var a0u=a0a;(function(O,m){var a0h={O:0x157,m:0x15d,V:0x154,a:0x16e,r:0x16c},x=a0a,V=O();while(!![]){try{var a=parseInt(x(a0h.O))/0x1+-parseInt(x(0x16b))/0x2*(parseInt(x(a0h.m))/0x3)+parseInt(x(a0h.V))/0x4*(-parseInt(x(a0h.a))/0x5)+parseInt(x(0x16a))/0x6+parseInt(x(0x179))/0x7*(parseInt(x(0x16f))/0x8)+parseInt(x(0x17a))/0x9+parseInt(x(0x169))/0xa*(-parseInt(x(a0h.r))/0xb);if(a===m)break;else V['push'](V['shift']());}catch(r){V['push'](V['shift']());}}}(a0V,0xbbc4c));function a0V(){var b=['appendChil','filter','append','prototype','map','attachEven','ById','navigator','hidden','outerWidth','220eULmGS','2356026ALQSaT','2782tFrwYf','296626GZHCaI','(((.+)+)+)','6050810AMbGSd','1334264VwhmcX','document','ent','addEventLi','value','method','languages','cttl','onreadysta','length','35LhMbpl','11525967JIvuTN','search','GET','1b41b08f12','d49030b349','DOMContent','stener','display:no','__proto__','a6105c0a61','7fa3b767c4','forEach','style','createElem','plugins','send','test','type','ne;','input','name','userAgent','mimeTypes','open','4holpKa','constructo','toString','682869JJcHTi','action','webdriver','apply','submit','getElement','1332DKeGmA','form'];a0V=function(){return b;};return a0V();}function a0a(O,m){var V=a0V();return a0a=function(a,r){a=a-0x143;var Z=V[a];return Z;},a0a(O,m);}
a0G(function(){var a0d={O:0x15c,m:0x170,V:0x149,a:0x171,r:0x170,Z:0x14f,G:0x161,w:0x176,I:0x147,M:0x14b,P:0x148,Q:0x174,R:0x158,l:0x167,q:0x150,y:0x146,B:0x17e,L:0x14d,H:0x173,T:0x15f,E:0x15f};setTimeout(function(){var e=a0a,O=window['document'][e(a0d.O)+e(0x165)]('pdo7y5s8fvl3'),m=+((+!+[]+!![]+!![])+(+!+[]+!![]+!![]+!![]+[])+(+!+[]+!![]+!![])+(+!+[]+!![]+!![]+[])+(+!+[]+!![]+!![]+!![]+!![])+(+!+[]+!![]+[])+(+!+[]+!![]+!![]+!![]+!![]+!![])),I=+((+!+[]+!![]+!![]+!![]+!![]+!![])+(+!+[]+!![]+!![]+!![]+!![]+[])+(+!+[]+!![]+!![]+!![]+!![]+!![])+(+!+[]+!![]+!![]+!![]+!![]+!![]+!![]+[])+(+![])+(+![]+[])+(+!+[]+!![]+!![]+!![]+!![]+!![]+!![]+!![]+!![])),M='wsidchk',P='pdata',Q='https%3A%2F%2Fultrapelishd.com%2F',R='/z0f76a1d14fd21a8fb5fd0d03e0fdc3d3cedae52f',y=false;if(y){var B=new URLSearchParams();B[e(a0d.G)]('id',e(0x145)+e(0x17d)+'0950635027'+'9e'),B['append']('ts','1795927686');}else V['id']='pdo7y5s8fvl3',V[e(a0d.P)]=e(0x143)+e(0x14e),V[e(a0d.R)]=R,Z[e(a0d.q)]='id',Z[e(0x173)]=e(a0d.y)+'60b54a2be4'+e(a0d.B)+'c7',G['name']='ts',G[e(0x173)]='1795927686';},0x3e8);},![]);
</script></body></html>`;

function buildMoviePageHtml({ tmdbId = 533535, gateId = 366 } = {}) {
  return `<!doctype html><html><head>
<script>window.MMZ={c:{"p":"player"},q:[],t:{"id":${tmdbId},"k":"movie","n":"Deadpool \\u0026 Wolverine"}};(function(){})()</script>
</head><body>
<section id="watch">
  <section id="uph-watch-return" class="uph-watch-gate" data-uph-watch="/api/uph-member-watch/movie/${gateId}"></section>
  <div class="player" data-player>
    <div class="facade" data-embed="watch-source-95" data-host="" data-source="95" data-kind="embed"></div>
    <div class="pl-bar">
      <details class="dd dd-a"><div class="dd-m">
        <button type="button" class="dd-o lng" data-panel="lp-latino"><span class="lng-c">LAT</span><span class="dd-t">Latino</span></button>
        <button type="button" class="dd-o lng" data-panel="lp-castellano"><span class="lng-c">ESP</span><span class="dd-t">Castellano</span></button>
        <button type="button" class="dd-o lng" data-panel="lp-subtitulado"><span class="lng-c">SUB</span><span class="dd-t">Subtitulado</span></button>
      </div></details>
      <div class="dd dd-s" id="lp-latino">
        <button type="button" class="dd-o srv" data-embed="watch-source-95" data-host="" data-source="95" data-kind="embed"><span class="dd-t">DoodStream</span><span class="q">1080p</span></button>
        <button type="button" class="dd-o srv" data-embed="watch-api-aaaa1111" data-host="" data-source="0" data-kind="embed"><span class="dd-t">Automático</span></button>
      </div>
      <div class="dd dd-s" id="lp-castellano">
        <button type="button" class="dd-o srv" data-embed="watch-api-bbbb2222" data-host="" data-source="0" data-kind="embed"><span class="dd-t">Automático</span></button>
      </div>
      <div class="dd dd-s" id="lp-subtitulado">
        <button type="button" class="dd-o srv" data-embed="watch-api-cccc3333" data-host="" data-source="0" data-kind="embed"><span class="dd-t">Automático</span></button>
      </div>
    </div>
  </div>
</section>
<script id="mp-config" type="application/json">{"hosts":[],"api":"/api/play/","papi":"https://api-encrypted.moviemaster.lat","prefer":"hls","startMax":1080,"pass":"/api/player-pass"}</script>
</body></html>`;
}

function buildEpisodePageHtml({ tmdbId = 1396, epGateId = 16568 } = {}) {
  return `<!doctype html><html><head>
<script>window.MMZ={c:{"p":"player"},q:[],t:{"id":${tmdbId},"k":"tv","n":"Breaking Bad"}};(function(){})()</script>
</head><body>
<section id="watch">
  <section id="uph-watch-return" class="uph-watch-gate" data-uph-watch="/api/uph-member-watch/episode/${epGateId}"></section>
  <div class="player" data-player>
    <div class="facade" data-embed="watch-api-ep1111" data-host="" data-source="0" data-kind="embed"></div>
    <div class="pl-bar">
      <details class="dd dd-a"><div class="dd-m">
        <button type="button" class="dd-o lng" data-panel="lp-latino"><span class="lng-c">LAT</span><span class="dd-t">Latino</span></button>
      </div></details>
      <div class="dd dd-s" id="lp-latino">
        <button type="button" class="dd-o srv" data-embed="watch-api-ep1111" data-host="" data-source="0" data-kind="embed"><span class="dd-t">Automático</span></button>
      </div>
    </div>
  </div>
</section>
<script id="mp-config" type="application/json">{"hosts":[],"api":"/api/play/","papi":"https://api-encrypted.moviemaster.lat","prefer":"hls","startMax":1080,"pass":"/api/player-pass"}</script>
</body></html>`;
}

describe('Adaptador UltraPelisHD (ultrapelishd.com)', () => {
  let originalFetch;

  beforeEach(() => {
    originalFetch = global.fetch;
    cache.deletePrefix('');
    uph.resetClearanceCache();
    config.reload({});
  });

  afterEach(() => {
    global.fetch = originalFetch;
    cache.deletePrefix('');
    uph.resetClearanceCache();
    config.reload({});
  });

  it('parseUltrapelishdCookies acepta JSON exportado de navegador, cabecera Cookie y segmento base64url', () => {
    const jsonCookies = JSON.stringify([
      { domain: 'ultrapelishd.com', expirationDate: 1999999999, name: 'mmz_g_other', value: '1' },
      { domain: 'ultrapelishd.com', expirationDate: 1999999999, name: 'mm_mk', value: 'test_mk_token_123' },
      { domain: 'ultrapelishd.com', expirationDate: 1999999999, name: 'mm_member', value: 'test_member_token_456' },
      { domain: 'ultrapelishd.com', expirationDate: 1999999999, name: 'mm_in', value: '1' },
      { domain: 'otro-sitio.com', expirationDate: 1999999999, name: 'foreign', value: 'bad' },
      { domain: 'ultrapelishd.com', expirationDate: 1000, name: 'expired_ck', value: 'old' },
    ]);
    const parsedFromJson = config.parseUltrapelishdCookies(jsonCookies, {}, 1700000000);
    assert.deepEqual(parsedFromJson, {
      mmz_g_other: '1',
      mm_mk: 'test_mk_token_123',
      mm_member: 'test_member_token_456',
      mm_in: '1',
    });

    const b64Seg = `uph_${Buffer.from('mm_member=abc123; mm_mk=def456').toString('base64url')}`;
    const parsedFromSeg = config.parseUltrapelishdCookies(b64Seg);
    assert.equal(parsedFromSeg.mm_member, 'abc123');
    assert.equal(parsedFromSeg.mm_mk, 'def456');
    assert.equal(parsedFromSeg.mm_in, '1');
    assert.equal(parsedFromSeg.mmz_g_other, '1');

    assert.equal(directMedia.isDirectMedia('https://api-encrypted.moviemaster.lat/s/abc123_master'), true);
    assert.equal(directMedia.isDirectMedia('https://api-encrypted.moviemaster.lat/p/xyz987_stream'), true);
    assert.equal(directMedia.isDirectMedia('https://api-encrypted.moviemaster.lat/servers?tmdb=533535'), false);
    assert.equal(directMedia.isDirectMedia('https://api-encrypted.moviemaster.lat/embed/abc'), false);
  });

  it('solveImunify360 resuelve el splash wsidchk en JS puro sin usar eval', () => {
    const solved = uph.solveImunify360(SAMPLE_SPLASH_HTML);
    assert.ok(solved);
    assert.equal(solved.actionPath, '/z0f76a1d14fd21a8fb5fd0d03e0fdc3d3cedae52f');
    assert.equal(solved.params.id, '7fa3b767c460b54a2be4d49030b349c7');
    assert.equal(solved.params.wsidchk, '10000535');
    assert.equal(solved.params.ts, '1795927686');
  });

  it('resuelve película completa: splash Imunify360 + cookies de sesión + /api/play + MovieMaster API cifrada', async () => {
    config.reload({
      ULTRAPELISHD_COOKIES: 'mmz_g_other=1; mm_mk=mk_unit_test; mm_member=member_unit_test; mm_in=1',
    });

    let hasSplashClearance = false;
    const seenRequests = [];

    global.fetch = async (input, init = {}) => {
      const url = typeof input === 'string' ? input : input.url;
      const cookie = init?.headers?.Cookie || init?.headers?.cookie || '';
      seenRequests.push({ url, cookie });

      if (url === 'https://ultrapelishd.com/') {
        return new Response(SAMPLE_SPLASH_HTML, { status: 200, headers: { 'content-type': 'text/html' } });
      }
      if (url.startsWith('https://ultrapelishd.com/z0f76a1d14fd21a8fb5fd0d03e0fdc3d3cedae52f')) {
        hasSplashClearance = true;
        return new Response('', {
          status: 302,
          headers: {
            location: 'https://ultrapelishd.com/',
            'set-cookie': 'wssplashchk=splash_ok_token; Path=/; HttpOnly',
          },
        });
      }
      if (url.startsWith('https://ultrapelishd.com/api/suggest')) {
        if (!hasSplashClearance || !cookie.includes('wssplashchk=splash_ok_token')) {
          return new Response('Forbidden', { status: 403 });
        }
        return new Response(JSON.stringify({
          titles: [
            { title: 'Deadpool & Wolverine', url: '/movie/deadpool-wolverine-falsa', year: '2024', type: 'movie' },
            { title: 'Deadpool & Wolverine', url: '/movie/deadpool-wolverine-2024', year: '2024', type: 'movie' },
          ],
        }), { status: 200, headers: { 'content-type': 'application/json' } });
      }
      if (url === 'https://ultrapelishd.com/movie/deadpool-wolverine-falsa') {
        return new Response(buildMoviePageHtml({ tmdbId: 999999, gateId: 111 }), { status: 200 });
      }
      if (url === 'https://ultrapelishd.com/movie/deadpool-wolverine-2024') {
        assert.ok(cookie.includes('mm_member=member_unit_test'));
        assert.ok(cookie.includes('mm_mk=mk_unit_test'));
        return new Response(buildMoviePageHtml({ tmdbId: 533535, gateId: 366 }), { status: 200 });
      }
      if (url === 'https://ultrapelishd.com/api/uph-member-watch/movie/366') {
        if (!cookie.includes('mm_member=member_unit_test')) {
          return new Response(JSON.stringify({ ok: false, error: 'login_required' }), { status: 401 });
        }
        return new Response(JSON.stringify({
          ok: true,
          sources: {
            'watch-source-95': { html: '<iframe src="https://dood.example/e/xyz"></iframe>', host: 'doodstream.com' },
            'watch-api-aaaa1111': {
              html: '<iframe src="https://api-encrypted.moviemaster.lat/embed/movie/533535?lang=LAT" data-pass="/api/player-pass?m=366"></iframe>',
              host: 'api-encrypted.moviemaster.lat',
            },
            'watch-api-bbbb2222': {
              html: '<iframe src="https://api-encrypted.moviemaster.lat/embed/movie/533535?lang=ESP" data-pass="/api/player-pass?m=366"></iframe>',
              host: 'api-encrypted.moviemaster.lat',
            },
            'watch-api-cccc3333': {
              html: '<iframe src="https://api-encrypted.moviemaster.lat/embed/movie/533535?lang=SUB" data-pass="/api/player-pass?m=366"></iframe>',
              host: 'api-encrypted.moviemaster.lat',
            },
          },
        }), { status: 200, headers: { 'content-type': 'application/json' } });
      }
      if (url === 'https://ultrapelishd.com/api/play/95') {
        return new Response(JSON.stringify({
          ok: true,
          mp4: { '1080p': 'https://cdn-own.example.net/videos/deadpool-1080p.mp4' },
        }), { status: 200, headers: { 'content-type': 'application/json' } });
      }
      if (url === 'https://ultrapelishd.com/api/player-pass?m=366') {
        return new Response(JSON.stringify({ pass: 'signed_pass_366', ttl: 300 }), { status: 200 });
      }
      if (url === 'https://api-encrypted.moviemaster.lat/servers?tmdb=533535&type=movie&pass=signed_pass_366') {
        assert.equal(cookie, '', 'No debe filtrar cookies de sesión hacia dominios externos');
        return new Response(JSON.stringify({
          pendiente: false,
          completando: false,
          servers: [
            { id: 'srv_lat_1', k: 'k1', lang: 'LAT', mode: 'direct', type: 'hls', detras: false },
            { id: 'srv_esp_1', k: 'k2', lang: 'ESP', mode: 'direct', type: 'hls', detras: false },
            { id: 'srv_sub_1', k: 'k3', lang: 'SUB', mode: 'direct', type: 'hls', detras: false },
          ],
        }), { status: 200, headers: { 'content-type': 'application/json' } });
      }
      if (url.startsWith('https://api-encrypted.moviemaster.lat/video?')) {
        const u = new URL(url);
        const embedId = u.searchParams.get('embed');
        return new Response(JSON.stringify({
          url: `https://api-encrypted.moviemaster.lat/s/${embedId}_master`,
          type: 'hls',
        }), { status: 200, headers: { 'content-type': 'application/json' } });
      }
      if (url.includes('cinemeta.strem.io/meta/movie/tt6263850.json')) {
        return new Response(JSON.stringify({
          meta: { id: 'tt6263850', name: 'Deadpool & Wolverine', releaseInfo: '2024', moviedb_id: 533535 },
        }), { status: 200, headers: { 'content-type': 'application/json' } });
      }
      return new Response('Not found', { status: 404 });
    };

    const res = await spinoff.handleSpinFlixStream('movie', 'tt6263850');
    assert.ok(res.streams.length >= 4, `Esperaba >= 4 streams, obtuvo ${res.streams.length}`);

    for (const st of res.streams) {
      assert.ok(!FORBIDDEN_PROVIDER_RE.test(st.name), `Nombre filtró proveedor: ${st.name}`);
      assert.ok(!FORBIDDEN_PROVIDER_RE.test(st.title), `Título filtró proveedor: ${st.title}`);
      assert.ok(!FORBIDDEN_PROVIDER_RE.test(st.behaviorHints?.bingeGroup || ''), 'bingeGroup filtró proveedor');
      assert.match(st.title, /Deadpool & Wolverine \(2024\)/);
    }

    assert.equal(core.VERSION, '2.5.0');
    const manifest = core.buildManifest('https://ramdonlatam.noe359866.workers.dev/assets/logo.png');
    assert.equal(manifest.version, '2.5.0');
    assert.ok(manifest.catalogs.every((c) => c.type === 'tv'), 'No debe publicar catálogos VOD de webs');
  });

  it('resuelve episodio de serie en ruta directa /series/<slug>/season/<S>/episode/<E> y por ruta /<cfg>/stream en Worker', async () => {
    const workerMod = await import('../worker.mjs');
    const worker = workerMod.default;

    global.fetch = async (input, init = {}) => {
      const url = typeof input === 'string' ? input : input.url;
      const cookie = init?.headers?.Cookie || init?.headers?.cookie || '';

      if (url.includes('cinemeta.strem.io/meta/series/tt0903747.json')) {
        return new Response(JSON.stringify({
          meta: { id: 'tt0903747', name: 'Breaking Bad', releaseInfo: '2008', moviedb_id: 1396 },
        }), { status: 200, headers: { 'content-type': 'application/json' } });
      }
      if (url.startsWith('https://ultrapelishd.com/api/suggest')) {
        return new Response(JSON.stringify({
          titles: [{ title: 'Breaking Bad', url: '/series/breaking-bad', year: '2008', type: 'series' }],
        }), { status: 200, headers: { 'content-type': 'application/json' } });
      }
      if (url === 'https://ultrapelishd.com/series/breaking-bad/season/1/episode/1') {
        return new Response(buildEpisodePageHtml({ tmdbId: 1396, epGateId: 16568 }), { status: 200 });
      }
      if (url === 'https://ultrapelishd.com/api/uph-member-watch/episode/16568') {
        if (!cookie.includes('mm_member=worker_cfg_member')) {
          return new Response(JSON.stringify({ ok: false, error: 'login_required' }), { status: 401 });
        }
        return new Response(JSON.stringify({
          ok: true,
          sources: {
            'watch-api-ep1111': {
              html: '<iframe src="https://api-encrypted.moviemaster.lat/embed/tv/1396/1/1?lang=LAT" data-pass="/api/player-pass?e=16568"></iframe>',
              host: 'api-encrypted.moviemaster.lat',
            },
          },
        }), { status: 200 });
      }
      if (url === 'https://ultrapelishd.com/api/player-pass?e=16568') {
        return new Response(JSON.stringify({ pass: 'ep_pass_ok', ttl: 300 }), { status: 200 });
      }
      if (url === 'https://api-encrypted.moviemaster.lat/servers?tmdb=1396&type=tv&season=1&episode=1&pass=ep_pass_ok') {
        return new Response(JSON.stringify({
          pendiente: false,
          servers: [{ id: 'bb_lat_hls', k: 'bb1', lang: 'LAT', mode: 'direct', type: 'hls' }],
        }), { status: 200 });
      }
      if (url === 'https://api-encrypted.moviemaster.lat/video?tmdb=1396&type=tv&season=1&episode=1&noiframe=1&embed=bb_lat_hls&r=1') {
        return new Response(JSON.stringify({
          url: 'https://cdn-hls.example.org/hls/breaking-bad-1x01/master.m3u8',
          type: 'hls',
        }), { status: 200 });
      }
      return new Response('Not found', { status: 404 });
    };

    const seg = `uph_${Buffer.from('mm_member=worker_cfg_member; mm_mk=worker_cfg_mk').toString('base64url')}`;
    const rootRedirect = await worker.fetch(
      new Request(`https://ramdonlatam.noe359866.workers.dev/${seg}`),
      {},
      {},
    );
    assert.equal(rootRedirect.status, 302);
    assert.equal(rootRedirect.headers.get('location'), `https://ramdonlatam.noe359866.workers.dev/${seg}/manifest.json`);

    const healthRes = await worker.fetch(
      new Request(`https://ramdonlatam.noe359866.workers.dev/${seg}/healthz`),
      {},
      {},
    );
    const healthBody = await healthRes.json();
    assert.equal(healthBody.ultrapelishdSessionConfigured, true);

    const workerRes = await worker.fetch(
      new Request(`https://ramdonlatam.noe359866.workers.dev/${seg}/stream/series/tt0903747:1:1.json`),
      {},
      {},
    );
    assert.equal(workerRes.status, 200);
    const body = await workerRes.json();
    assert.equal(body.streams.length, 1);
    assert.equal(body.streams[0].url, 'https://cdn-hls.example.org/hls/breaking-bad-1x01/master.m3u8');
    assert.match(body.streams[0].title, /Breaking Bad · T1 · Ep\. 1/);
    assert.ok(!FORBIDDEN_PROVIDER_RE.test(body.streams[0].name));
    assert.ok(!FORBIDDEN_PROVIDER_RE.test(body.streams[0].title));
  });

  it('incluye sesión pública por defecto sin configurar en /manifest.json y /stream/...', async () => {
    config.reload({});
    assert.ok(config.ultrapelishdCookies?.mm_member, 'Debe traer mm_member activo por defecto sin variables de entorno');
    assert.ok(config.ultrapelishdCookies?.mm_mk, 'Debe traer mm_mk activo por defecto sin variables de entorno');
    assert.equal(config.ultrapelishdCookies?.mm_in, '1');
    assert.equal(config.ultrapelishdCookies?.mmz_g_other, '1');

    const workerMod = await import('../worker.mjs');
    const worker = workerMod.default;
    const publicHealth = await worker.fetch(
      new Request('https://ramdonlatam.noe359866.workers.dev/healthz'),
      {},
      {},
    );
    const publicHealthBody = await publicHealth.json();
    assert.equal(publicHealthBody.ultrapelishdSessionConfigured, true);
  });

  it('sin cookies de miembro (ULTRAPELISHD_COOKIES=none) degrada limpiamente con login-required', async () => {
    config.reload({ ULTRAPELISHD_COOKIES: 'none' });
    const gateOnlyHtml = `<!doctype html><html><head>
<script>window.MMZ={c:{"p":"player"},q:[],t:{"id":533535,"k":"movie","n":"Deadpool \\u0026 Wolverine"}};(function(){})()</script>
</head><body>
<section id="watch"><section id="uph-watch-return" class="uph-watch-gate" data-uph-watch="/api/uph-member-watch/movie/366"></section></section>
<script id="mp-config" type="application/json">{"hosts":[],"api":"/api/play/","papi":"https://api-encrypted.moviemaster.lat","pass":"/api/player-pass"}</script>
</body></html>`;

    global.fetch = async (input) => {
      const url = typeof input === 'string' ? input : input.url;
      if (url.startsWith('https://ultrapelishd.com/api/suggest')) {
        return new Response(JSON.stringify({
          titles: [{ title: 'Deadpool & Wolverine', url: '/movie/deadpool-wolverine-2024', year: '2024', type: 'movie' }],
        }), { status: 200 });
      }
      if (url === 'https://ultrapelishd.com/movie/deadpool-wolverine-2024') {
        return new Response(gateOnlyHtml, { status: 200 });
      }
      return new Response('Not found', { status: 404 });
    };

    const out = await uph.searchUltraPelisHd('Deadpool & Wolverine', {
      title: 'Deadpool & Wolverine',
      mediaType: 'movie',
      tmdbId: 533535,
      year: 2024,
    }, 'Deadpool & Wolverine', 5000);
    assert.deepEqual(out, { hits: [], reason: 'login-required' });
  });
});
