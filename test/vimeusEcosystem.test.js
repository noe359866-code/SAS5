'use strict';

/**
 * Pruebas unitarias y de integración sin red del ecosistema Vimeus / Vimeos:
 *   - `vimeus.net` (`lib/sites/vimeus.js`): películas, series, anime, rotación de
 *     `view_key`, corte inmediato en 404 y descubrimiento de `metaTitle` para IDs `tmdb:*`.
 *   - `videoapi.la` + espejos `videoapp.mov` / `videoapp.zip` y ruta `/e/anime`.
 *   - Familia `vidapi` (`pelisjuanita.org`, `allcalidad.cc`, `cinehax.org`,
 *     `cuevana3.fi`, `pelispedia.nl`) con failover automático.
 *   - Webs Vimeos CMS (`mega1080.me`, `seriesyonkis.cx`, `allcalidad.re`,
 *     `lamovie.org`, `fanpelis.to`).
 *   - Techo estricto de subpeticiones (`<= 45 < 50`) en `worker.mjs`.
 */

const { test, describe } = require('node:test');
const assert = require('node:assert/strict');

const cache = require('../lib/cache');
const core = require('../lib/core');
const requestScope = require('../lib/requestScope');
const vimeus = require('../lib/sites/vimeus');
const videoapi = require('../lib/sites/videoapi');
const allcalidadcc = require('../lib/sites/allcalidadcc');
const cinehax = require('../lib/sites/cinehax');
const cuevana3fi = require('../lib/sites/cuevana3fi');
const pelispedianl = require('../lib/sites/pelispedianl');
const mega1080 = require('../lib/sites/mega1080');
const seriesyonkis = require('../lib/sites/seriesyonkis');
const fanpelis = require('../lib/fanpelis');

function packedVimeosEmbed(master, extraJs = '') {
  return `<html><body><script>${extraJs}eval(function(p,a,c,k,e,d){e=function(c){return c};if(!''.replace(/^/,String)){while(c--){d[c]=k[c]||c}k=[function(e){return d[e]}];e=function(){return'\\w+'};c=1};while(c--){if(k[c]){p=p.replace(new RegExp('\\b'+e(c)+'\\b','g'),k[c])}}return p}('0',1,1,'${master}'.split('|')))</script></body></html>`;
}

function vimeusHtml(payload) {
  return `<!DOCTYPE html><html><head></head><body><script type="text/json" id="data">${JSON.stringify(payload)}</script></body></html>`;
}

function jsonRes(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });
}

function htmlRes(body, status = 200) {
  return new Response(body, {
    status,
    headers: { 'content-type': 'text/html; charset=utf-8' },
  });
}

async function withStubFetch(handler, fn) {
  cache.deletePrefix('');
  const calls = [];
  const original = global.fetch;
  global.fetch = async (url, init = {}) => {
    const target = String(url);
    calls.push({ url: target, headers: init?.headers || {} });
    const out = await handler(target, init, calls.length);
    if (out instanceof Response) return out;
    return jsonRes({ error: true, message: 'not found' }, 404);
  };
  try {
    return await fn(calls);
  } finally {
    global.fetch = original;
    cache.deletePrefix('');
  }
}

describe('Ecosistema Vimeus y webs Vimeos', () => {
  test('vimeus.net: resuelve película por tmdb e imdb, extrae Vimeos HLS + MP4 y corta en 1 petición ante 404', async () => {
    const master = 'https://s8.vimeos.net/hls2/02/00008/tmbjqufb955w_,n,h,.urlset/master.m3u8';
    const mp4Video = 'https://www4.mp4upload.com:183/d/vimeus123/video.mp4';

    await withStubFetch((url) => {
      if (url.startsWith('https://vimeus.net/e/movie?tmdb=533535')) {
        return htmlRes(vimeusHtml({
          type: 'movie',
          title: 'Deadpool y Wolverine',
          tmdb_id: 533535,
          embeds: [
            { server: 'Online', lang: 'Latino', quality: 'Full HD', url: 'https://vimeos.net/embed-tmbjqufb955w.html' },
            { server: 'MP4Upload', lang: 'Latino', quality: '1080p', url: 'https://www.mp4upload.com/embed-vimeusmp4.html' },
          ],
        }));
      }
      if (url.startsWith('https://vimeus.net/e/movie?imdb=tt6263850')) {
        return htmlRes(vimeusHtml({
          type: 'movie',
          title: 'Deadpool y Wolverine',
          tmdb_id: 533535,
          embeds: [
            { server: 'Online', lang: 'Latino', quality: 'Full HD', url: 'https://vimeos.net/embed-tmbjqufb955w.html' },
          ],
        }));
      }
      if (url.startsWith('https://vimeus.net/e/movie?tmdb=999999')) {
        return htmlRes('Not found', 404);
      }
      if (url === 'https://vimeos.net/embed-tmbjqufb955w.html') {
        return htmlRes(packedVimeosEmbed(master));
      }
      if (url === 'https://www.mp4upload.com/embed-vimeusmp4.html') {
        return htmlRes(`<html><body><script>player.src({ type: "video/mp4", src: "${mp4Video}" });</script></body></html>`);
      }
      return null;
    }, async (calls) => {
      const byTmdb = await vimeus.searchVimeus('', {
        mediaType: 'movie',
        title: 'Deadpool & Wolverine',
        tmdbId: 533535,
      });
      assert.equal(byTmdb.metaTitle, 'Deadpool y Wolverine');
      assert.equal(byTmdb.hits.length, 2);
      assert.ok(byTmdb.hits.some((h) => h.provider === 'vimeus' && h.quality === 'HLS' && h.url === master && h.audioLabel === 'Latino'));
      assert.ok(byTmdb.hits.some((h) => h.provider === 'vimeus' && h.quality === 'MP4' && h.url === mp4Video));

      const byImdb = await vimeus.searchVimeus('', {
        mediaType: 'movie',
        title: 'Deadpool & Wolverine',
        imdbId: 'tt6263850',
      });
      assert.equal(byImdb.hits.length, 1);
      assert.equal(byImdb.hits[0].url, master);

      const before404 = calls.length;
      const missing = await vimeus.searchVimeus('', {
        mediaType: 'movie',
        title: 'Inexistente',
        tmdbId: 999999,
      });
      assert.equal(missing.hits.length, 0);
      assert.equal(calls.length - before404, 1, 'un 404 no debe rotar claves ni gastar más de 1 petición');
    });
  });

  test('vimeus.net: rota view_key automáticamente ante HTTP 400 o lander y soporta fallback anime → serie', async () => {
    const master = 'https://p2.vimeos.zip/hls2/02/00005/ccjygcfxujhd_,n,h,.urlset/master.m3u8';
    let keyAttempts = 0;

    await withStubFetch((url) => {
      if (url.startsWith('https://vimeus.net/e/anime?tmdb=95479')) {
        return htmlRes('Not found', 404);
      }
      if (url.startsWith('https://vimeus.net/e/serie?tmdb=95479')) {
        keyAttempts += 1;
        if (keyAttempts === 1) {
          return htmlRes('<html><head><script>window.location.href="/lander"</script></head></html>', 200);
        }
        return htmlRes(vimeusHtml({
          type: 'serie',
          title: 'Jujutsu Kaisen',
          tmdb_id: 95479,
          season: 1,
          episode: 1,
          embeds: [{ server: 'Online', lang: 'Latino', quality: 'Full HD', url: 'https://vimeos.net/embed-ccjygcfxujhd.html' }],
        }));
      }
      if (url === 'https://vimeos.net/embed-ccjygcfxujhd.html') {
        return htmlRes(packedVimeosEmbed(master));
      }
      return null;
    }, async () => {
      const res = await vimeus.searchVimeus('', {
        mediaType: 'series',
        isAnime: true,
        title: 'Jujutsu Kaisen',
        tmdbId: 95479,
        season: 1,
        episode: 1,
      });
      assert.equal(res.hits.length, 1);
      assert.equal(res.hits[0].url, master);
      assert.equal(keyAttempts, 2, 'debe rotar a la segunda view_key tras una respuesta sin #data');
    });
  });

  test('videoapi: cae a videoapp.mov cuando videoapi.la devuelve 502 y soporta ruta /e/anime', async () => {
    const master = 'https://s9.vimeos.net/hls2/02/00005/anime123_,n,h,.urlset/master.m3u8';

    await withStubFetch((url, init) => {
      if (url === 'https://videoapi.la/e/tv/95479/1/1') return htmlRes('Bad Gateway', 502);
      if (url === 'https://videoapp.mov/e/tv/95479/1/1') return htmlRes('', 404);
      if (url === 'https://videoapi.la/e/anime/95479/1/1') return htmlRes('Bad Gateway', 502);
      if (url === 'https://videoapp.mov/e/anime/95479/1/1') {
        assert.equal(init?.headers?.Referer, 'https://videoapp.mov/');
        return htmlRes('<iframe id="frame" src="https://vimeos.net/embed-anime123.html"></iframe>');
      }
      if (url === 'https://vimeos.net/embed-anime123.html') {
        return htmlRes(packedVimeosEmbed(master, 'var cfg = {"subDub":"lat"};'));
      }
      return null;
    }, async () => {
      const res = await videoapi.searchVideoApi('JJK', {
        mediaType: 'series',
        isAnime: true,
        title: 'Jujutsu Kaisen',
        tmdbId: 95479,
        season: 1,
        episode: 1,
      });
      assert.equal(res.hits.length, 1);
      assert.equal(res.hits[0].url, master);
      assert.equal(res.hits[0].audioLabel, 'Latino');
    });
  });

  test('webs vidapi (allcalidad.cc, cinehax.org, cuevana3.fi, pelispedia.nl) y CMS Vimeos (mega1080.me, seriesyonkis.cx, fanpelis.to)', async () => {
    const masterA = 'https://vimeos.zip/hls2/02/00008/vidapi111_,n,h,.urlset/master.m3u8';
    const masterB = 'https://p3.vimeos.zip/hls2/02/00008/mega222_,n,h,.urlset/master.m3u8';
    const masterC = 'https://s8.vimeos.net/hls2/02/00008/yonkis333_,n,h,.urlset/master.m3u8';
    const masterD = 'https://s9.vimeos.net/hls2/02/00008/fanpelis444_,n,h,.urlset/master.m3u8';

    assert.equal(allcalidadcc.BASE, 'https://allcalidad.cc');
    assert.equal(cinehax.BASE, 'https://cinehax.org');
    assert.equal(cuevana3fi.BASE, 'https://cuevana3.fi');
    assert.equal(pelispedianl.BASE, 'https://pelispedia.nl');
    assert.equal(mega1080.BASE, 'https://mega1080.me');
    assert.equal(seriesyonkis.BASE, 'https://seriesyonkis.cx');

    await withStubFetch((url, init) => {
      if (url.startsWith('https://allcalidad.cc/api/rest/v1/search')) {
        return jsonRes({ items: [{ kind: 'movie', slug: 'matrix-1999', title: 'Matrix', year: 1999, tmdb_id: 603, catalog_item_id: 10 }] });
      }
      if (url === 'https://videoapp.mov/e/movie/603') {
        assert.equal(init?.headers?.Referer, 'https://allcalidad.cc/');
        return htmlRes('<iframe id="frame" src="https://vimeos.net/embed-vidapi111.html"></iframe>');
      }
      if (url === 'https://vimeos.net/embed-vidapi111.html') {
        return htmlRes(packedVimeosEmbed(masterA, 'var cfg = {"subDub":"lat"};'));
      }

      if (url.startsWith('https://mega1080.me/api/rest/search')) {
        return jsonRes({ data: { posts: [{ _id: 30907, title: 'Deadpool &amp; Wolverine (2024)', release_date: '2024-07-24' }] } });
      }
      if (url.startsWith('https://mega1080.me/api/rest/player?post_id=30907')) {
        return jsonRes({
          data: {
            embeds: [
              { lang: 'latino', quality: 'Full HD', url: 'https://vimeos.net/embed-mega222.html' },
              { lang: 'latino', quality: 'Full HD', url: 'https://videoapp.zip/e/movie/533535' },
            ],
          },
        });
      }
      if (url === 'https://vimeos.net/embed-mega222.html') {
        return htmlRes(packedVimeosEmbed(masterB));
      }

      if (url.startsWith('https://seriesyonkis.cx/wp-api/v1/search')) {
        return jsonRes({ data: { posts: [{ _id: 28520, title: 'Deadpool &amp; Wolverine (2024)', type: 'movies', release_date: '2024-07-24' }] } });
      }
      if (url.startsWith('https://seriesyonkis.cx/wp-api/v1/player?postId=28520')) {
        return jsonRes({ data: { embeds: [{ lang: 'Latino', quality: 'Full HD', url: 'https://vimeos.net/embed-yonkis333.html' }] } });
      }
      if (url === 'https://vimeos.net/embed-yonkis333.html') {
        return htmlRes(packedVimeosEmbed(masterC));
      }

      if (url.startsWith('https://fanpelis.to/api/rest/search')) {
        return jsonRes({ data: { posts: [{ _id: 77111, title: 'Deadpool &amp; Wolverine (2024)', type: 'movies', release_date: '2024-07-24' }] } });
      }
      if (url.startsWith('https://fanpelis.to/api/rest/player?post_id=77111')) {
        return jsonRes({ data: { embeds: [{ lang: 'Latino', url: 'https://vimeos.net/embed-fanpelis444.html' }] } });
      }
      if (url === 'https://vimeos.net/embed-fanpelis444.html') {
        return htmlRes(packedVimeosEmbed(masterD));
      }
      return null;
    }, async (calls) => {
      const ccOut = await allcalidadcc.searchAllcalidadCc('Matrix', { mediaType: 'movie', title: 'Matrix', year: 1999 });
      assert.equal(ccOut.hits.length, 1);
      assert.equal(ccOut.hits[0].provider, 'allcalidadcc');
      assert.equal(ccOut.hits[0].url, masterA);

      const movie2024 = { mediaType: 'movie', title: 'Deadpool & Wolverine', year: 2024 };
      const megaOut = await mega1080.searchMega1080(movie2024.title, movie2024, movie2024.title);
      assert.equal(megaOut.hits.length, 1);
      assert.equal(megaOut.hits[0].provider, 'mega1080');
      assert.equal(megaOut.hits[0].url, masterB);
      assert.ok(!calls.some((c) => c.url.includes('videoapp.zip/e/movie/533535')), 'omite videoapp.zip duplicado del mismo idioma');

      const syOut = await seriesyonkis.searchSeriesyonkis(movie2024.title, movie2024, movie2024.title);
      assert.equal(syOut.hits.length, 1);
      assert.equal(syOut.hits[0].provider, 'seriesyonkis');
      assert.equal(syOut.hits[0].url, masterC);

      const fpOut = await fanpelis.searchFanpelis(movie2024.title, movie2024, movie2024.title);
      assert.equal(fpOut.hits.length, 1);
      assert.equal(fpOut.hits[0].provider, 'fanpelis');
      assert.equal(fpOut.hits[0].url, masterD);
    });
  });

  test('Worker E2E: tmdb:movie:603 sin TMDB_API_KEY arranca por Vimeus, propaga título y respeta el techo <= 45 subpeticiones', async () => {
    const worker = (await import('../worker.mjs')).default;
    const vimeusMaster = 'https://vimeos.zip/hls2/02/00008/matrixvimeus_,n,h,.urlset/master.m3u8';
    const allcalidadMaster = 'https://s8.vimeos.net/hls2/02/00008/matrixallcal_,n,h,.urlset/master.m3u8';
    const cinehaxMaster = 'https://p2.vimeos.zip/hls2/02/00008/matrixcinehax_,n,h,.urlset/master.m3u8';

    await withStubFetch((url) => {
      if (url.startsWith('https://vimeus.net/e/movie?tmdb=603')) {
        return htmlRes(vimeusHtml({
          type: 'movie',
          title: 'Matrix',
          tmdb_id: 603,
          embeds: [{ server: 'Online', lang: 'Latino', quality: 'Full HD', url: 'https://vimeos.net/embed-matrixvimeus.html' }],
        }));
      }
      if (url === 'https://vimeos.net/embed-matrixvimeus.html') {
        return htmlRes(packedVimeosEmbed(vimeusMaster));
      }
      // Simular caída de pelisjuanita.org y allcalidad.cc para verificar failover a cinehax.org
      if (url.startsWith('https://pelisjuanita.org/')) return htmlRes('Service Unavailable', 503);
      if (url.startsWith('https://allcalidad.cc/')) return htmlRes('Service Unavailable', 503);
      if (url.startsWith('https://cinehax.org/api/rest/v1/search')) {
        return jsonRes({ items: [{ kind: 'movie', slug: 'matrix-1999', title: 'Matrix', year: 1999, tmdb_id: 603, catalog_item_id: 603 }] });
      }
      if (url === 'https://videoapp.mov/e/movie/603') {
        return htmlRes('<iframe id="frame" src="https://vimeos.net/embed-matrixcinehax.html"></iframe>');
      }
      if (url === 'https://vimeos.net/embed-matrixcinehax.html') {
        return htmlRes(packedVimeosEmbed(cinehaxMaster, 'var cfg = {"subDub":"lat"};'));
      }
      if (url.startsWith('https://allcalidad.re/api/rest/search')) {
        return jsonRes({ data: { posts: [{ _id: 901, title: 'Matrix (1999)', release_date: '1999-03-31' }] } });
      }
      if (url.startsWith('https://allcalidad.re/api/rest/player?post_id=901')) {
        return jsonRes({ data: { embeds: [{ lang: 'latino', url: 'https://vimeos.net/embed-matrixallcal.html' }] } });
      }
      if (url === 'https://vimeos.net/embed-matrixallcal.html') {
        return htmlRes(packedVimeosEmbed(allcalidadMaster));
      }
      return null;
    }, async (calls) => {
      const res = await worker.fetch(new Request('https://ramdonlatam.noe359866.workers.dev/stream/movie/tmdb%3Amovie%3A603.json'), {}, {});
      assert.equal(res.status, 200);
      const body = await res.json();
      assert.ok(Array.isArray(body.streams));
      const providerLeakRe = /spinflix|vimeus|vimeos|videoapi|videoapp|pelisjuanita|allcalidad|cinehax|cuevana|hackstore|lamovie|mega1080|seriesyonkis|fanpelis/i;
      for (const s of body.streams) {
        assert.doesNotMatch(s.name || '', providerLeakRe);
        assert.doesNotMatch(s.title || '', providerLeakRe);
        assert.doesNotMatch(s.behaviorHints?.bingeGroup || '', providerLeakRe);
        assert.match(s.title, /🎬 Matrix/);
      }
      assert.ok(body.streams.some((s) => s.name === '1080p FHD\n▶ HLS · Lat' && s.url === vimeusMaster && /Opción 1/.test(s.title)), `streams=${JSON.stringify(body.streams)}`);
      assert.ok(body.streams.some((s) => s.name === 'Auto\n▶ HLS · Lat' && s.url === allcalidadMaster));
      assert.ok(body.streams.some((s) => s.name === 'Auto\n▶ HLS · Lat' && s.url === cinehaxMaster));
      assert.ok(calls.length <= 45, `El Worker nunca debe superar 45 subpeticiones (usó ${calls.length})`);
    });

    // Verificar además que requestScope corta limpiamente al llegar a maxSubrequests.
    const { fetchText } = require('../lib/http');
    await withStubFetch(() => htmlRes('ok', 200), async (calls) => {
      await requestScope.run(async () => {
        await fetchText('https://example.com/1');
        await fetchText('https://example.com/2');
        await assert.rejects(
          () => fetchText('https://example.com/3'),
          (err) => err.requestLimit === true,
        );
      }, { maxSubrequests: 2 });
      assert.equal(calls.length, 2);
    });

    assert.ok(core.STREAM_PROVIDERS_LIST.includes('vimeus'));
    assert.ok(core.STREAM_PROVIDERS_LIST.includes('mega1080'));
    assert.ok(core.STREAM_PROVIDERS_LIST.includes('seriesyonkis'));
  });
  test('Worker E2E: las fuentes elegidas en /configure filtran los enlaces y no comparten caché', async () => {
    const worker = (await import('../worker.mjs')).default;
    const userConfig = require('../lib/userConfig');
    const base = 'https://ramdonlatam.noe359866.workers.dev';
    const vimeusMaster = 'https://vimeos.zip/hls2/02/00008/matrixvimeus_,n,h,.urlset/master.m3u8';
    const allcalidadMaster = 'https://s8.vimeos.net/hls2/02/00008/matrixallcal_,n,h,.urlset/master.m3u8';

    await withStubFetch((url) => {
      if (url === 'https://v3-cinemeta.strem.io/meta/movie/tt0133093.json') {
        return jsonRes({ meta: {
          imdb_id: 'tt0133093', moviedb_id: 603, name: 'Matrix', year: '1999', type: 'movie',
        } });
      }
      if (url.startsWith('https://vimeus.net/e/movie?tmdb=603')) {
        return htmlRes(vimeusHtml({
          type: 'movie',
          title: 'Matrix',
          tmdb_id: 603,
          embeds: [{ server: 'Online', lang: 'Latino', quality: 'Full HD', url: 'https://vimeos.net/embed-matrixvimeus.html' }],
        }));
      }
      if (url === 'https://vimeos.net/embed-matrixvimeus.html') return htmlRes(packedVimeosEmbed(vimeusMaster));
      if (url.startsWith('https://allcalidad.re/api/rest/search')) {
        return jsonRes({ data: { posts: [{ _id: 901, title: 'Matrix (1999)', release_date: '1999-03-31' }] } });
      }
      if (url.startsWith('https://allcalidad.re/api/rest/player?post_id=901')) {
        return jsonRes({ data: { embeds: [{ lang: 'latino', url: 'https://vimeos.net/embed-matrixallcal.html' }] } });
      }
      if (url === 'https://vimeos.net/embed-matrixallcal.html') return htmlRes(packedVimeosEmbed(allcalidadMaster));
      return null;
    }, async (calls) => {
      const send = (cfg, id = 'tt0133093') => {
        const segment = cfg ? `/${userConfig.encodeConfig(userConfig.normalize(cfg))}` : '';
        return worker.fetch(
          new Request(`${base}${segment}/stream/movie/${encodeURIComponent(id)}.json`),
          {},
          { waitUntil() {} },
        ).then(async (res) => ({ status: res.status, body: await res.json() }));
      };
      const urls = (out) => out.body.streams.map((stream) => stream.url).sort();

      const full = await send(null);
      assert.equal(full.status, 200);
      assert.deepEqual(urls(full), [allcalidadMaster, vimeusMaster].sort(), 'sin config salen todas las fuentes');

      const beforeOnlyAllcalidad = calls.length;
      const onlyAllcalidad = await send({ providers: ['allcalidad'] });
      assert.deepEqual(urls(onlyAllcalidad), [allcalidadMaster]);
      const allcalidadCalls = calls.slice(beforeOnlyAllcalidad).map(({ url }) => url);
      assert.ok(allcalidadCalls.some((url) => url.startsWith('https://allcalidad.re/api/rest/search')));
      assert.ok(!allcalidadCalls.some((url) => url.startsWith('https://vimeus.net/')),
        'desmarcar Vimeus impide consultar su endpoint, no solo filtra su stream');
      assert.ok(!allcalidadCalls.some((url) => url.startsWith('https://lamoviebot.tvymas.workers.dev/')),
        'desmarcar SpinFlix impide consultar su API');

      const beforeOnlyVimeus = calls.length;
      const onlyVimeus = await send({ providers: ['vimeus'] });
      assert.deepEqual(urls(onlyVimeus), [vimeusMaster], 'la caché no mezcla configuraciones');
      const vimeusCalls = calls.slice(beforeOnlyVimeus).map(({ url }) => url);
      assert.ok(vimeusCalls.some((url) => url.startsWith('https://vimeus.net/')));
      assert.ok(!vimeusCalls.some((url) => url.startsWith('https://allcalidad.re/')),
        'desmarcar AllCalidad impide consultar su endpoint');

      const none = await send({ providers: ['otakustv'] });
      assert.deepEqual(none.body.streams, [], 'una fuente sin enlaces no inventa resultados');

      assert.deepEqual(urls(await send(null)), [allcalidadMaster, vimeusMaster].sort());
    });
  });
});
