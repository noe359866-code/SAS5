'use strict';

const { test, describe, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const cache = require('../lib/cache');
const config = require('../lib/config');
const core = require('../lib/core');
const userConfig = require('../lib/userConfig');
const spinoff = require('../lib/spinoffAddon');
const { languageToken } = require('../lib/spinflix');

const API_BASE = 'https://lamoviebot.tvymas.workers.dev';
const futureExp = () => Math.floor(Date.now() / 1000) + 43200;

function withMockFetch(routes, fn) {
  const originalFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (input) => {
    const raw = typeof input === 'string' ? input : input.url;
    const url = new URL(raw);
    calls.push(`${url.origin}${url.pathname}${url.search}`);
    const handler = routes[raw] || routes[`${url.origin}${url.pathname}`] || routes[url.pathname];
    if (!handler) {
      return new Response(JSON.stringify({ error: 'not_found' }), {
        status: 404,
        headers: { 'content-type': 'application/json' },
      });
    }
    const result = typeof handler === 'function' ? await handler(url) : handler;
    if (result instanceof Response) return result;
    return new Response(JSON.stringify(result), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  };
  return Promise.resolve()
    .then(() => fn(calls))
    .finally(() => { globalThis.fetch = originalFetch; });
}

const FORBIDDEN_PROVIDER_RE = /spinflix|spinoff|vimeus|vimeos|videoapi|videoapp|pelisjuanita|allpel[ií]culas|allcalidad|cuevana|hackstore|cinehax|pelispedia|lamovie|mega1080|seriesyonkis|fanpelis|fuegocine|ultrapelishd|ultrapelis|moviemaster|pomfy|pelis182|animesdigital|doodstream|lacartoons|animeav1|otakustv|animeflv|mp4upload|ok\.ru|mycdn|zilla-networks/i;

function assertNoProviderLeak(stream) {
  assert.doesNotMatch(stream.name || '', FORBIDDEN_PROVIDER_RE);
  assert.doesNotMatch(stream.title || '', FORBIDDEN_PROVIDER_RE);
  assert.doesNotMatch(stream.behaviorHints?.bingeGroup || '', FORBIDDEN_PROVIDER_RE);
}

describe('SpinFlix (spinoff.link/pelis/): películas, series y anime', () => {
  beforeEach(() => {
    cache.deletePrefix('');
    config.reload({});
  });

  test('la selección vacía no hace consultas y un nicho opt-in solo consulta su propio sitio', async (t) => {
    t.after(() => config.reload({}));
    const cfg = userConfig.normalize({ providers: [] });
    const resolved = { title: 'Serie de prueba', mediaType: 'series', season: 1, episode: 1 };

    await withMockFetch({}, async (calls) => {
      assert.deepEqual(await spinoff.fanOutSecondaryProviders(resolved, null, null, { cfg }), []);
      assert.deepEqual(calls, [], 'no debe consultar y después filtrar las fuentes apagadas');
    });

    config.reload({});
    const nicheCfg = userConfig.normalize({ providers: ['seriesbl'] });
    await withMockFetch({}, async (calls) => {
      assert.deepEqual(await spinoff.fanOutSecondaryProviders(resolved, null, null, { cfg: nicheCfg }), []);
      assert.ok(calls.length > 0, 'la fuente seleccionada sí se consulta');
      assert.ok(calls.every((raw) => new URL(raw).hostname === 'seriesbl.net'),
        'no se lanzan búsquedas en proveedores desmarcados');
    });
  });

  test('el allowlist de despliegue también limita el fan-out real', (t) => {
    t.after(() => config.reload({}));
    const cfg = userConfig.normalize({ providers: ['spinflix', 'seriesbl', 'fuegocine'] });

    config.reload({ STREAM_PROVIDERS: 'spinflix,seriesbl' });
    assert.deepEqual(spinoff.activeVodProviders(cfg), ['spinflix', 'seriesbl']);
    config.reload({ STREAM_PROVIDERS: 'off' });
    assert.deepEqual(spinoff.activeVodProviders(cfg), []);
    config.reload({ STREAM_PROVIDERS: 'retired-provider' });
    assert.deepEqual(spinoff.activeVodProviders(cfg), ['spinflix', 'seriesbl', 'fuegocine'],
      'un allowlist viejo sin claves vigentes conserva el fallback histórico');
  });

  test('una ruta ID de SpinFlix no consulta SpinFlix si la fuente está desmarcada', async () => {
    const cfg = userConfig.normalize({ providers: ['allcalidad'] });
    await withMockFetch({}, async (calls) => {
      const result = await spinoff.handleSpinFlixStream('movie', 'spfx:pelicula:film-2020', cfg);
      assert.deepEqual(result.streams, []);
      assert.deepEqual(calls, [], 'ni el slug ni su ficha se leen desde SpinFlix cuando está desmarcada');
    });
  });

  test('MovieNerds es opt-in, exige TMDB y se normaliza solo en el fan-out', async (t) => {
    t.after(() => config.reload({}));
    const { resetKeyCache } = require('../lib/sites/movienerds');
    resetKeyCache();
    const routes = {
      '/': () => new Response('<script src="/assets/index-abc123.js"></script>', {
        status: 200, headers: { 'content-type': 'text/html' },
      }),
      'https://movienerds.site/assets/index-abc123.js': () => new Response(
        'const h={"x-app-key":"pub_test_key_123"};',
        { status: 200, headers: { 'content-type': 'application/javascript' } },
      ),
      'https://api.movienerds.online/api/stream': (url) => {
        assert.equal(url.searchParams.get('tmdbId'), '550');
        assert.equal(url.searchParams.get('type'), 'movie');
        return Response.json({ sources: [
          { url: 'https://cdn.example.com/fight-club.m3u8', isDirect: true, language: 'lat', quality: '1080p' },
          { url: 'https://cdn.example.com/unknown.mp4', isDirect: true, language: 'xx', quality: '720p' },
          { url: 'https://embed.example.com/e/123', isDirect: false, language: 'es' },
        ] });
      },
    };

    const cfg = userConfig.normalize({ providers: ['movienerds'] });
    const resolved = { title: 'Fight Club', year: '1999', tmdbId: 550, mediaType: 'movie' };
    await withMockFetch(routes, async (calls) => {
      const hits = await spinoff.fanOutSecondaryProviders(resolved, null, null, { cfg });
      assert.equal(hits.length, 2, 'solo se aceptan los dos medios directos');
      assert.ok(hits.every((hit) => hit.provider === 'movienerds'));
      assert.equal(hits[0].audioLabel, 'Latino');
      assert.equal(hits[0].resolution, '1080p');
      assert.equal(hits[1].audioLabel, undefined, 'el idioma desconocido no se inventa como latino');
      assert.ok(calls.every((raw) => /movienerds|api\.movienerds/.test(new URL(raw).hostname)));
    });
  });

  test('separa correctamente el idioma del subtítulo en anime («japonés - subtítulos latino»)', () => {
    assert.equal(languageToken('japonés - subtítulos latino'), 'Subtitulado');
    assert.equal(languageToken('latino'), 'Latino');
    assert.equal(languageToken('castellano'), 'Castellano');
    assert.equal(languageToken('latino - inglés'), 'Dual Latino');
  });

  test('catálogo, ficha (/meta) y reproducción directa (/stream) de Power Rangers (power-rangers-1993)', async () => {
    const hlsUrl = `https://s12.vimeos.net/hls2/02/00015/4ogasa29n4hf_n/master.m3u8?t=tok&s=1&e=${futureExp()}&i=0.0`;

    await withMockFetch({
      '/series': {
        page: 1,
        series: [{
          title: 'Power Rangers',
          slug: 'power-rangers-1993',
          url: `${API_BASE}/serie/power-rangers-1993`,
          image: 'https://lamovie.org/thumbs/pr.webp',
          poster_tmdb: 'https://image.tmdb.org/t/p/w500/pr.jpg',
          backdrop: 'https://image.tmdb.org/t/p/w780/pr-bg.jpg',
          year: '1993',
          rating: 7.1,
          genres: ['Kids', 'Sci-Fi & Fantasy', 'Action & Adventure'],
          description: 'Recordada serie de los 90.',
        }],
      },
      '/serie/power-rangers-1993': {
        title: 'Power Rangers',
        slug: 'power-rangers-1993',
        url: `${API_BASE}/serie/power-rangers-1993`,
        poster_tmdb: 'https://image.tmdb.org/t/p/w500/pr.jpg',
        backdrop: 'https://image.tmdb.org/t/p/w780/pr-bg.jpg',
        year: '1993',
        rating: 7.1,
        runtime: 24,
        tmdb_id: 2328,
        imdb_id: null,
        description: 'Recordada serie de los 90.',
        temporadas: [{
          season_number: 1,
          name: 'Temporada 1',
          episodios: [{
            episode_number: 1,
            name: 'Power Rangers: Temporada 1 Episodio 1',
            overview: 'Rita Repulsa escapa tras 10 000 años.',
            still: 'https://lamovie.org/uploads/pr-1x1.jpg',
            air_date: '1993-08-28',
          }],
        }],
      },
      '/serie/power-rangers-1993/1/1': {
        type: 'episode',
        season: 1,
        episode: 1,
        embeds: {
          video: [
            {
              server: 'lamovie',
              language: 'latino',
              quality: '480p',
              link: 'https://vimeos.net/embed-4ogasa29n4hf.html',
              stream_url: `${API_BASE}/streamurl?url=https%3A%2F%2Fvimeos.net%2Fembed-4ogasa29n4hf.html`,
            },
            {
              server: 'lamovie',
              language: 'latino',
              quality: '480p',
              link: 'https://videoapp.zip/e/tv/2328/1/1',
            },
          ],
        },
      },
      '/streamurl': {
        videos: { hls: [hlsUrl] },
        qualities: [{ resolution: '854x480', url: hlsUrl }],
      },
    }, async () => {
      // 1. El addon no expone catálogos ni fichas /meta de webs VOD en Stremio
      const cat = await core.handleCatalog('series', 'spfx_series', null, {});
      assert.deepEqual(cat, { metas: [], cacheMaxAge: 0 });

      const metaRes = await core.handleMeta('series', 'spfx:serie:power-rangers-1993');
      assert.equal(metaRes.meta, null);

      // 2. Sí resuelve el stream directo (/stream) de películas, series y anime sin mostrar proveedor
      const streamRes = await core.handleStream('series', 'spfx:serie:power-rangers-1993:1:1');
      assert.ok(streamRes.streams.length >= 1);
      assert.equal(streamRes.streams[0].url, hlsUrl);
      assert.equal(streamRes.streams[0].name, '480p SD\n▶ HLS · Lat');
      assert.match(streamRes.streams[0].title, /📺 Power Rangers · T1 · Ep\. 1/);
      assert.match(streamRes.streams[0].title, /SD 480p · HLS Streaming/);
      assert.match(streamRes.streams[0].title, /Español Latino/);
      assertNoProviderLeak(streamRes.streams[0]);
      assert.equal(streamRes.streams[0].behaviorHints.notWebReady, true);
      assert.equal(streamRes.streams[0].behaviorHints.proxyHeaders.request.Referer, 'https://vimeos.net/');
    });
  });

  test('resuelve serie desde IMDb/Cinemeta (tt0106064:1:1 «Mighty Morphin Power Rangers» → «Power Rangers» tmdb_id=2328)', async () => {
    const hlsUrl = `https://s12.vimeos.net/hls2/02/00015/4ogasa29n4hf_n/master.m3u8?t=tok&s=1&e=${futureExp()}`;

    await withMockFetch({
      'https://v3-cinemeta.strem.io/meta/series/tt0106064.json': {
        meta: {
          id: 'tt0106064',
          imdb_id: 'tt0106064',
          moviedb_id: 2328,
          name: 'Mighty Morphin Power Rangers',
          year: '1993–1996',
          type: 'series',
        },
      },
      '/search': (url) => {
        const q = url.searchParams.get('q') || '';
        if (q.toLowerCase() === 'power rangers') {
          return {
            results: [{
              title: 'Power Rangers',
              original_title: 'Power Rangers',
              slug: 'power-rangers-1993',
              url: `${API_BASE}/serie/power-rangers-1993`,
              year: '1993',
            }],
          };
        }
        return { results: [] };
      },
      '/serie/power-rangers-1993': {
        title: 'Power Rangers',
        slug: 'power-rangers-1993',
        url: `${API_BASE}/serie/power-rangers-1993`,
        year: '1993',
        tmdb_id: 2328,
        imdb_id: null,
      },
      '/serie/power-rangers-1993/1/1': {
        season: 1,
        episode: 1,
        embeds: {
          video: [{
            language: 'latino',
            quality: '480p',
            link: 'https://vimeos.net/embed-4ogasa29n4hf.html',
          }],
        },
      },
      '/streamurl': {
        videos: { hls: [hlsUrl] },
        qualities: [{ resolution: '854x480', url: hlsUrl }],
      },
    }, async () => {
      const res = await core.handleStream('series', 'tt0106064:1:1');
      assert.equal(res.streams.length, 1);
      assert.equal(res.streams[0].url, hlsUrl);
      assert.equal(res.streams[0].name, '480p SD\n▶ HLS · Lat');
      assert.match(res.streams[0].title, /📺 Mighty Morphin Power Rangers · T1 · Ep\. 1/);
      assertNoProviderLeak(res.streams[0]);
    });
  });

  test('resuelve película desde IMDb (Deadpool & Wolverine con URL .urlset en vimeos.zip) y anime desde Kitsu', async () => {
    const movieHls = `https://p3.vimeos.zip/hls2/02/00008/tmbjqufb955w_,n,h,.urlset/master.m3u8?t=tok&e=${futureExp()}`;
    const animeHls = `https://s13.vimeos.net/hls2/02/00002/ky1em8h3h8jt_h/master.m3u8?t=tok&e=${futureExp()}`;

    await withMockFetch({
      'https://v3-cinemeta.strem.io/meta/movie/tt6263850.json': {
        meta: {
          imdb_id: 'tt6263850',
          moviedb_id: 533535,
          name: 'Deadpool & Wolverine',
          year: '2024',
          type: 'movie',
        },
      },
      'https://kitsu.io/api/edge/anime/13569': {
        data: {
          attributes: {
            canonicalTitle: 'Boruto: Naruto Next Generations',
            titles: { en: 'Boruto: Naruto Next Generations' },
            startDate: '2017-04-05',
            subtype: 'TV',
          },
        },
      },
      '/search': (url) => {
        const q = (url.searchParams.get('q') || '').toLowerCase();
        if (q.includes('deadpool')) {
          return {
            results: [{
              title: 'Deadpool & Wolverine',
              slug: 'deadpool-wolverine-2024',
              url: `${API_BASE}/pelicula/deadpool-wolverine-2024`,
              year: '2024',
              tmdb_id: 533535,
            }],
          };
        }
        if (q.includes('boruto')) {
          return {
            results: [{
              title: 'Boruto: Naruto Next Generations',
              slug: 'boruto-naruto-next-generations-2017',
              url: `${API_BASE}/anime/boruto-naruto-next-generations-2017`,
              year: '2017',
            }],
          };
        }
        return { results: [] };
      },
      '/pelicula/deadpool-wolverine-2024': {
        title: 'Deadpool & Wolverine',
        slug: 'deadpool-wolverine-2024',
        url: `${API_BASE}/pelicula/deadpool-wolverine-2024`,
        year: '2024',
        tmdb_id: 533535,
        embeds: {
          video: [{
            language: 'latino',
            quality: 'Full HD',
            link: 'https://vimeos.net/embed-tmbjqufb955w.html',
          }],
        },
      },
      '/anime/boruto-naruto-next-generations-2017': {
        title: 'Boruto: Naruto Next Generations',
        slug: 'boruto-naruto-next-generations-2017',
        url: `${API_BASE}/anime/boruto-naruto-next-generations-2017`,
        year: '2017',
      },
      '/anime/boruto-naruto-next-generations-2017/1/1': {
        season: 1,
        episode: 1,
        embeds: {
          video: [{
            language: 'japonés - subtítulos latino',
            quality: 'HD 720p',
            link: 'https://vimeos.net/embed-ky1em8h3h8jt.html',
          }],
        },
      },
      '/streamurl': (url) => {
        const target = url.searchParams.get('url') || '';
        const chosen = target.includes('tmbjqufb955w') ? movieHls : animeHls;
        return {
          videos: { hls: [chosen] },
          qualities: [{ resolution: '1920x1080', url: chosen }],
        };
      },
    }, async () => {
      const movieRes = await core.handleStream('movie', 'tt6263850');
      assert.equal(movieRes.streams.length, 1);
      assert.equal(movieRes.streams[0].url, movieHls);
      assert.equal(movieRes.streams[0].name, '1080p FHD\n▶ HLS · Lat');
      assert.match(movieRes.streams[0].title, /🎬 Deadpool & Wolverine \(2024\)/);
      assert.match(movieRes.streams[0].title, /Full HD 1080p · HLS Streaming/);
      assertNoProviderLeak(movieRes.streams[0]);

      const animeRes = await core.handleStream('series', 'kitsu:13569:1');
      assert.equal(animeRes.streams.length, 1);
      assert.equal(animeRes.streams[0].url, animeHls);
      assert.equal(animeRes.streams[0].name, '720p HD\n▶ HLS · Sub');
      assert.match(animeRes.streams[0].title, /⛩️ Boruto: Naruto Next Generations · T1 · Ep\. 1/);
      assert.match(animeRes.streams[0].title, /HD 720p · HLS Streaming/);
      assert.match(animeRes.streams[0].title, /Japonés · Sub Esp/);
      assertNoProviderLeak(animeRes.streams[0]);

      // También a través del Cloudflare Worker (worker.mjs)
      const workerUrl = pathToFileURL(path.join(__dirname, '..', 'worker.mjs')).href;
      const { default: worker } = await import(workerUrl);
      const workerStream = await worker.fetch(
        new Request('https://ramdonlatam.noe359866.workers.dev/stream/movie/tt6263850.json'),
        {},
        { waitUntil() {} },
      );
      assert.equal(workerStream.status, 200);
      const workerJson = await workerStream.json();
      assert.equal(workerJson.streams.length, 1);
      assert.equal(workerJson.streams[0].url, movieHls);
    });
  });

  test('extractores MP4 directos: MP4Upload (.mp4) y OK.ru (mycdn.me MP4)', async () => {
    const { extractEmbed, extractorFor } = require('../lib/extractors');
    assert.equal(extractorFor('https://www.mp4upload.com/embed-w0q0ii7iqe9o.html'), 'mp4upload');
    assert.equal(extractorFor('https://ok.ru/videoembed/1366205270601'), 'okru');

    const mp4Url = 'https://a3.mp4upload.com:183/d/xsxuvfvpz3b4quuo6crq2ysrc/video.mp4';
    const okMp4 = 'https://vd284.mycdn.me/?expires=1799999999000&srcIp=1.2.3.4&pr=40&ct=0&type=3';
    const metadataJson = JSON.stringify({
      videos: [
        { name: 'sd', url: 'https://vd284.mycdn.me/?expires=1799999999000&type=1', disallowed: false },
        { name: 'hd', url: okMp4, disallowed: false },
      ],
    });
    const optionsAttr = JSON.stringify({ flashvars: { metadata: metadataJson } }).replace(/"/g, '&quot;');

    await withMockFetch({
      'https://www.mp4upload.com/embed-w0q0ii7iqe9o.html': () => new Response(
        `<html><body><script>player.src({ type: "video/mp4", src: "${mp4Url}" });</script></body></html>`,
        { status: 200, headers: { 'content-type': 'text/html' } },
      ),
      'https://ok.ru/videoembed/1366205270601': () => new Response(
        `<html><body><div data-module="OKVideo" data-options="${optionsAttr}"></div></body></html>`,
        { status: 200, headers: { 'content-type': 'text/html' } },
      ),
    }, async () => {
      const mp4Res = await extractEmbed('https://www.mp4upload.com/embed-w0q0ii7iqe9o.html');
      assert.equal(mp4Res.ok, true);
      assert.equal(mp4Res.sources[0].kind, 'mp4');
      assert.equal(mp4Res.sources[0].url, mp4Url);

      const okRes = await extractEmbed('https://ok.ru/videoembed/1366205270601');
      assert.equal(okRes.ok, true);
      assert.equal(okRes.sources[0].kind, 'mp4');
      assert.equal(okRes.sources[0].url, okMp4);
      assert.equal(okRes.sources[0].label, '720p');
    });
  });

  test('agrega MP4 directo + múltiples servidores + P2P junto al HLS de SpinFlix', async () => {
    const spinHls = `https://s12.vimeos.net/hls2/02/00015/4ogasa29n4hf_n/master.m3u8?t=tok&e=${futureExp()}`;
    const videoApiHls = `https://p5.vimeos.zip/hls2/09/99999/altcode12345_h/master.m3u8?t=tok2&e=${futureExp()}`;
    const okMp4 = 'https://vd301.mycdn.me/?expires=1799999999000&srcIp=1.1.1.1&ct=0&type=2';
    const mp4UploadVideo = 'https://a3.mp4upload.com:183/d/tokenlatino1234567890/video.mp4';
    const zillaHls = 'https://player.zilla-networks.com/m3u8/9ede96bdd0a7a106f9d59a5d22679b3f';
    const btHash = '5a222f72078f6ed82ad5a49789c92ffc681223e5';

    const fs = require('node:fs');
    const playerHtml = fs.readFileSync(path.join(__dirname, 'fixtures', 'sites', 'pelisjuanita-player.html'), 'utf8');
    const embedHtml = fs.readFileSync(path.join(__dirname, 'fixtures', 'sites', 'pelisjuanita-embed.html'), 'utf8')
      .replace(/([?&]e=)\d+/g, `$1${futureExp()}`);
    const okMeta = JSON.stringify({ videos: [{ name: 'hd', url: okMp4, disallowed: false }] });
    const okOpts = JSON.stringify({ flashvars: { metadata: okMeta } }).replace(/"/g, '&quot;');

    await withMockFetch({
      // Serie: Power Rangers 1x1 (SpinFlix + LaMovie P2P + LaCartoons MP4 + VideoAPI HLS)
      '/serie/power-rangers-1993': {
        title: 'Power Rangers',
        slug: 'power-rangers-1993',
        year: '1993',
        tmdb_id: 2328,
        genres: ['Kids', 'Action & Adventure'],
      },
      '/serie/power-rangers-1993/1/1': {
        post_id: 103302,
        season: 1,
        episode: 1,
        embeds: {
          video: [{ language: 'latino', quality: '720p', link: 'https://vimeos.net/embed-4ogasa29n4hf.html' }],
        },
      },
      '/streamurl': {
        videos: { hls: [spinHls] },
        qualities: [{ resolution: '1280x720', url: spinHls }],
      },
      'https://lamovie.org/wp-api/v1/player': {
        data: {
          embeds: [],
          downloads: [{
            server: 'Torrent',
            language: 'Latino',
            quality: '1080p Dual',
            url: `magnet:?xt=urn:btih:${btHash}&tr=udp://tracker.opentrackr.org:1337/announce`,
          }],
        },
      },
      'https://www.lacartoons.com/': () => new Response(
        '<html><body><a href="/serie/68"><p class="nombre-serie">Power Rangers</p><span>1993</span></a></body></html>',
        { status: 200, headers: { 'content-type': 'text/html' } },
      ),
      'https://www.lacartoons.com/serie/68': () => new Response(
        '<html><body><a href="/serie/capitulo/4622?t=1">Capítulo 1 - El día del vertedero</a></body></html>',
        { status: 200, headers: { 'content-type': 'text/html' } },
      ),
      'https://www.lacartoons.com/serie/capitulo/4622': () => new Response(
        '<html><body><iframe src="https://ok.ru/videoembed/1366205270601"></iframe></body></html>',
        { status: 200, headers: { 'content-type': 'text/html' } },
      ),
      'https://ok.ru/videoembed/1366205270601': () => new Response(
        `<html><body><div data-options="${okOpts}"></div></body></html>`,
        { status: 200, headers: { 'content-type': 'text/html' } },
      ),
      'https://videoapi.la/e/tv/2328/1/1': () => new Response(
        playerHtml,
        { status: 200, headers: { 'content-type': 'text/html' } },
      ),
      'https://vimeos.net/embed-2nulhg4mnuz7.html': () => new Response(
        embedHtml,
        { status: 200, headers: { 'content-type': 'text/html' } },
      ),

      // Anime: Solo Leveling 1x1 (AnimeAV1 MP4Upload .mp4 + AnimeAV1 Zilla HLS)
      '/anime/solo-leveling-2024': {
        title: 'Solo Leveling',
        original_title: 'Ore dake Level Up na Ken',
        slug: 'solo-leveling-2024',
        year: '2024',
        genres: ['Animation', 'Action'],
      },
      '/anime/solo-leveling-2024/1/1': {
        season: 1,
        episode: 1,
        embeds: { video: [] },
      },
      'https://animeav1.com/catalogo': () => new Response(
        '<html><body><article><a href="/media/solo-leveling"><img alt="Solo Leveling"></a><h3 class="line-clamp-2">Solo Leveling</h3></article></body></html>',
        { status: 200, headers: { 'content-type': 'text/html' } },
      ),
      'https://animeav1.com/media/solo-leveling': () => new Response(
        '<html><body><h1>Solo Leveling</h1><a href="/media/solo-leveling/1">Episodio 1</a></body></html>',
        { status: 200, headers: { 'content-type': 'text/html' } },
      ),
      'https://animeav1.com/media/solo-leveling/1': () => new Response(
        `<html><body><script>const data = { embeds: { DUB: [{ server: "HLS", url: "https://player.zilla-networks.com/play/9ede96bdd0a7a106f9d59a5d22679b3f" }, { server: "MP4Upload", url: "https://www.mp4upload.com/embed-w0q0ii7iqe9o.html" }] } };</script></body></html>`,
        { status: 200, headers: { 'content-type': 'text/html' } },
      ),
      [zillaHls]: () => new Response('#EXTM3U\n#EXT-X-VERSION:3\n', { status: 200, headers: { 'content-type': 'application/x-mpegURL' } }),
      'https://www.mp4upload.com/embed-w0q0ii7iqe9o.html': () => new Response(
        `<html><body><script>player.src({ type: "video/mp4", src: "${mp4UploadVideo}" });</script></body></html>`,
        { status: 200, headers: { 'content-type': 'text/html' } },
      ),
    }, async () => {
      const serieRes = await core.handleStream('series', 'spfx:serie:power-rangers-1993:1:1');
      assert.ok(serieRes.streams.length >= 4, `streams=${JSON.stringify(serieRes.streams.map((s) => s.name))}`);
      for (const s of serieRes.streams) assertNoProviderLeak(s);
      assert.equal(serieRes.streams[0].name, '720p HD\n▶ HLS · Lat');
      assert.match(serieRes.streams[0].title, /📺 Power Rangers · T1 · Ep\. 1/);
      assert.match(serieRes.streams[0].title, /Opción 1/);
      assert.ok(serieRes.streams.some((s) => s.name === '720p HD\n⚡ MP4 · Lat' && s.url === okMp4 && /MP4 Directo/.test(s.title)));
      assert.ok(serieRes.streams.some((s) => s.name === 'Auto\n▶ HLS · Sub' && /master\.m3u8/.test(s.url)));
      assert.ok(serieRes.streams.some((s) => s.infoHash === btHash && s.name === '1080p FHD\n🧲 P2P · Dual' && /Torrent P2P/.test(s.title)));

      const animeRes = await core.handleStream('series', 'spfx:anime:solo-leveling-2024:1:1');
      for (const s of animeRes.streams) assertNoProviderLeak(s);
      assert.ok(animeRes.streams.some((s) => s.name === 'Auto\n⚡ MP4 · Lat' && s.url === mp4UploadVideo && /⛩️ Solo Leveling · T1 · Ep\. 1/.test(s.title)));
      assert.ok(animeRes.streams.some((s) => s.name === 'Auto\n▶ HLS · Lat' && s.url === zillaHls && /HLS Streaming/.test(s.title)));
    });
  });
});
