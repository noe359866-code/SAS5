'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');

const cache = require('../lib/cache');
const config = require('../lib/config');
const requestScope = require('../lib/requestScope');
const tmdb = require('../lib/tmdb');
const { allPacked, fromPacker } = require('../lib/mediaParse');
const { extractFromEmbedHtml, fetchVimeosEmbedHtml, resolveVimeosEmbed } = require('../lib/vimeos');
const { extractEmbed, sourcesFromHtml } = require('../lib/extractors');
const { providerHttp } = require('../lib/providerHttp');
const { searchFanpelis } = require('../lib/fanpelis');
const { audioOf: vimeosAudioOf, pickPost } = require('../lib/sites/vimeosJson');
const pelisjuanita = require('../lib/sites/pelisjuanita');
const animeflv = require('../lib/sites/animeflv');
const otakustv = require('../lib/sites/otakustv');
const animeav1 = require('../lib/sites/animeav1');
const pelis182 = require('../lib/sites/pelis182');
const movienerds = require('../lib/sites/movienerds');
const seriesbl = require('../lib/sites/seriesbl');
const comunidad = require('../lib/comunidad');
const spinoffAddon = require('../lib/spinoffAddon');

function makeRes(body, { status = 200, headers = {} } = {}) {
  const isJson = typeof body === 'object' && body !== null;
  const text = isJson ? JSON.stringify(body) : String(body);
  return new Response(text, {
    status,
    headers: { 'content-type': isJson ? 'application/json' : 'text/html; charset=utf-8', ...headers },
  });
}

function packStub(payload, dict) {
  return `eval(function(p,a,c,k,e,d){return p}('${payload}',10,${dict.length},'${dict.join('|')}'.split('|'),0,{}))`;
}

async function withStubFetch(handler, fn) {
  const orig = global.fetch;
  const calls = [];
  global.fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input.url;
    calls.push({ url, init });
    return handler(url, init, calls);
  };
  try {
    return await fn(calls);
  } finally {
    global.fetch = orig;
  }
}

test('mediaParse.allPacked desempaqueta múltiples bloques y no corrompe secuencias $ en tokens', () => {
  const b1 = packStub('0="1"', ['foo', 'bar']);
  const b2 = packStub('0="1"', ['price', '$&$$$1']);
  const html = `<script>${b1}</script><script>${b2}</script>`;
  const blocks = allPacked(html, 6);
  assert.equal(blocks.length, 2);
  assert.equal(blocks[0], 'foo="bar"');
  assert.equal(blocks[1], 'price="$&$$$1"');
  assert.equal(fromPacker(html), 'foo="bar"');

  // Embed Vimeos grande (> 8M count*payload) y HTML > 512 KiB con parser O(n)
  const bigPayload = `${'x '.repeat(12000)}0="1"`;
  const bigPacked = `eval(function(p,a,c,k,e,d){return p}('${bigPayload}',62,600,'file|https://s9.vimeos.net/hls2/01/00001/big_,n,h,.urlset/master.m3u8'.split('|'),0,{}))`;
  const bigHtml = `${' '.repeat(550 * 1024)}<script>${bigPacked}</script>`;
  const extracted = extractFromEmbedHtml(bigHtml);
  assert.equal(extracted.hls[0], 'https://s9.vimeos.net/hls2/01/00001/big_,n,h,.urlset/master.m3u8');
});

test('tmdb.getDetails resuelve película y anime en una petición con external_ids', async () => {
  cache.deletePrefix('');
  const prevKey = config.tmdbApiKey;
  const prevConfigured = config.tmdbConfigured;
  config.tmdbApiKey = 'test-key-123';
  config.tmdbConfigured = true;
  try {
    await withStubFetch(async (url) => {
      assert.match(url, /api\.themoviedb\.org\/3\/tv\/95479/);
      assert.match(url, /append_to_response=external_ids/);
      return makeRes({
        id: 95479,
        name: 'Jujutsu Kaisen',
        original_name: '呪術廻戦',
        first_air_date: '2020-10-03',
        original_language: 'ja',
        genres: [{ id: 16, name: 'Animación' }, { id: 10759, name: 'Action & Adventure' }],
        external_ids: { imdb_id: 'tt12343534' },
      });
    }, async (calls) => {
      const info = await tmdb.getDetails('series', 95479);
      assert.equal(info.tmdbId, 95479);
      assert.equal(info.imdbId, 'tt12343534');
      assert.equal(info.title, 'Jujutsu Kaisen');
      assert.equal(info.year, 2020);
      assert.equal(info.isAnime, true);
      // Segunda llamada viene de caché (0 fetches extra)
      const again = await tmdb.getDetails('series', 95479);
      assert.equal(again.imdbId, 'tt12343534');
      assert.equal(calls.length, 1);
      assert.equal(await tmdb.getDetails('movie', 'not-a-number'), null);
    });
  } finally {
    config.tmdbApiKey = prevKey;
    config.tmdbConfigured = prevConfigured;
    cache.deletePrefix('');
  }
});

test('vimeos: extrae desde el 2.º bloque packer, desescapa \\/, filtra thumbnails.vtt y coalescea en requestScope', async () => {
  const b1 = packStub('0="1"', ['noop', 'ad']);
  const master = 'https:\\/\\/s7.vimeos.net\\/hls2\\/01\\/00099\\/demo_,n,h,.urlset\\/master.m3u8';
  const html = `
    <script>${b1}</script>
    <script>${packStub('0="1"', ['file', 'https://s7.vimeos.net/hls2/01/00099/demo_,n,h,.urlset/master.m3u8'])}</script>
    <script>
      var tracks = [
        {"file":"https:\\/\\/s7.vimeos.net\\/vtt\\/thumbnails.vtt","kind":"thumbnails","label":"Preview"},
        {"file":"https:\\/\\/s7.vimeos.net\\/vtt\\/es.vtt","kind":"captions","label":"Español"},
        {"file":"https:\\/\\/s7.vimeos.net\\/vtt\\/en.vtt","kind":"captions","label":"English"}
      ];
      var backup = "${master}";
    </script>`;
  const parsed = extractFromEmbedHtml(html);
  assert.equal(parsed.hls[0], 'https://s7.vimeos.net/hls2/01/00099/demo_,n,h,.urlset/master.m3u8');
  assert.equal(parsed.subtitles.length, 2);
  assert.deepEqual(parsed.subtitles.map((s) => s.lang), ['es', 'en']);

  await withStubFetch(async () => makeRes(html), async (calls) => {
    await requestScope.run(async () => {
      const http = providerHttp(5000, 10);
      const url = 'https://vimeos.net/embed-shared1234.html';
      const [h1, h2] = await Promise.all([
        fetchVimeosEmbedHtml(url, 'https://a.test/', http),
        fetchVimeosEmbedHtml(url, 'https://b.test/', http),
      ]);
      assert.equal(h1, html);
      assert.equal(h2, html);
      // En una oleada posterior dentro del mismo request tampoco repite fetch
      const media = await resolveVimeosEmbed(url, 'https://c.test/', http);
      assert.equal(media.master, 'https://s7.vimeos.net/hls2/01/00099/demo_,n,h,.urlset/master.m3u8');
      assert.equal(calls.length, 1);
    }, { maxSubrequests: 20 });
  });
});

test('extractors: sourcesFromHtml decodifica \\u0026/\\x26 y omite sprites/thumbnails .vtt', () => {
  const html = `
    <script>${packStub('0=1', ['dummy', '1'])}</script>
    <script>
      var cfg = {
        file: "https:\\/\\/cdn.example.net\\/hls\\/movie.m3u8?a=1\\u0026b=2\\x26c=3",
        tracks: [
          {"file":"https://cdn.example.net/vtt/storyboard.vtt","kind":"captions","label":"Thumb"},
          {"file":"https://cdn.example.net/vtt/spa.vtt","kind":"captions","label":"Español Latino"}
        ]
      };
    </script>`;
  const out = sourcesFromHtml(html, 'https://player.example.net/e/abc');
  assert.equal(out.sources[0].url, 'https://cdn.example.net/hls/movie.m3u8?a=1&b=2&c=3');
  assert.equal(out.subtitles.length, 1);
  assert.equal(out.subtitles[0].lang, 'es');
});

test('extractors.videohel conserva URL válida dentro de packer y sigue rechazando comentadas', async () => {
  const packedValid = packStub('0="1"', ['file', 'https://cdn.videohel.net/stream/ok.m3u8']);
  await withStubFetch(async () => makeRes(`<script>${packedValid}</script>`), async () => {
    const out = await extractEmbed('https://videohel.com/e/valid1234', { timeoutMs: 3000 });
    assert.equal(out.ok, true);
    assert.equal(out.sources[0].url, 'https://cdn.videohel.net/stream/ok.m3u8');
  });

  const packedComment = packStub('/* 0="1" */', ['file', 'https://cdn.videohel.net/stream/bad.m3u8']);
  await withStubFetch(async () => makeRes(`<script>${packedComment}</script>`), async () => {
    const out = await extractEmbed('https://videohel.com/e/bad12345', { timeoutMs: 3000 });
    assert.equal(out.ok, false);
    assert.equal(out.reason, 'commented-out');
  });
});

test('extractors.streamtape reconstruye robotlink JS con substring y lee 302 Location', async () => {
  const embedHtml = `
    <div id="robotlink">stale</div>
    <script>
      document.getElementById('norobotlink').innerHTML = '//streamtape.com/get_video?id=abc123&expires=999&token=' + ('xxxGOODTOK').substring(3);
    </script>`;
  await withStubFetch(async (url) => {
    if (url.includes('/e/abc123')) return makeRes(embedHtml);
    if (url.includes('/get_video?')) {
      assert.match(url, /token=GOODTOK/);
      return new Response('', {
        status: 302,
        headers: { location: 'https://tapecontent.net/video/abc123/film.mp4?token=1' },
      });
    }
    return makeRes('', { status: 404 });
  }, async () => {
    const out = await extractEmbed('https://streamtape.com/e/abc123', { timeoutMs: 3000 });
    assert.equal(out.ok, true);
    assert.equal(out.sources[0].url, 'https://tapecontent.net/video/abc123/film.mp4?token=1');
    assert.equal(out.sources[0].kind, 'mp4');
  });
});

test('extractors.vidhide incluye subtítulos aunque publique variantes hls4/hls2', async () => {
  const packed = `eval(function(p,a,c,k,e,d){return p}('var links={"hls2":"https://cdn.vidhide.test/low.m3u8","hls4":"https://cdn.vidhide.test/hi.m3u8"};var t=[{"file":"https://cdn.vidhide.test/sub_es.vtt","kind":"captions","label":"Spanish"}];',10,1,'x'.split('|'),0,{}))`;
  await withStubFetch(async () => makeRes(`<script>${packed}</script>`), async () => {
    const out = await extractEmbed('https://vidhidevip.com/v/abc123', { timeoutMs: 3000 });
    assert.equal(out.ok, true);
    assert.equal(out.sources[0].url, 'https://cdn.vidhide.test/hi.m3u8');
    assert.equal(out.subtitles.length, 1);
    assert.equal(out.subtitles[0].lang, 'es');
  });
});

test('extractors.byse extrae subtítulos de payload.tracks y expiresAt', async () => {
  const key = crypto.randomBytes(32);
  const iv = crypto.randomBytes(12);
  const expSec = Math.floor(Date.now() / 1000) + 7200;
  const plain = JSON.stringify({
    sources: [{ url: 'https://cdn.byse.test/hls/master.m3u8', label: '1080p' }],
    tracks: [
      { url: 'https://cdn.byse.test/vtt/thumb.vtt', kind: 'thumbnails', label: 'Thumb' },
      { url: 'https://cdn.byse.test/vtt/es.vtt', kind: 'captions', language: 'es', label: 'Español' },
    ],
  });
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final(), cipher.getAuthTag()]);
  const b64u = (buf) => buf.toString('base64url');
  const playback = {
    algorithm: 'AES-256-GCM',
    iv: b64u(iv),
    payload: b64u(enc),
    key_parts: [b64u(key.subarray(0, 16)), b64u(key.subarray(16))],
    expires_at: expSec,
  };
  await withStubFetch(async () => makeRes({ title: 'Demo', playback }), async () => {
    const out = await extractEmbed('https://bysebuho.com/e/demo12345', { timeoutMs: 3000 });
    assert.equal(out.ok, true);
    assert.equal(out.expiresAt, expSec * 1000);
    assert.equal(out.subtitles.length, 1);
    assert.equal(out.subtitles[0].url, 'https://cdn.byse.test/vtt/es.vtt');
  });
});

test('extractors.mp4upload extrae resolución desde height/etiqueta', async () => {
  const html = `<script>player.src({type:"video/mp4",src:"https://www4.mp4upload.com:282/d/tok/video.mp4"}); var height = 1080;</script>`;
  await withStubFetch(async () => makeRes(html), async () => {
    const out = await extractEmbed('https://www.mp4upload.com/embed-abc12345.html', { timeoutMs: 3000 });
    assert.equal(out.ok, true);
    assert.equal(out.sources[0].label, '1080p');
  });
});

test('spinoffAddon.streamDedupKey conserva query proxy, unifica bordes vimeos y separa .zip/.net', () => {
  const mn1 = spinoffAddon.streamDedupKey({
    url: 'https://proxy.movienerds.online/hls/index.m3u8?url=https%3A%2F%2Fa.test%2F1.m3u8',
    audioLabel: 'Latino',
  });
  const mn2 = spinoffAddon.streamDedupKey({
    url: 'https://proxy.movienerds.online/hls/index.m3u8?url=https%3A%2F%2Fb.test%2F2.m3u8',
    audioLabel: 'Latino',
  });
  assert.notEqual(mn1, mn2);

  const v1 = spinoffAddon.streamDedupKey({
    url: 'https://p12.vimeos.net/hls2/01/00099/same_,n,h,.urlset/master.m3u8?t=tokA',
    audioLabel: 'Latino',
  });
  const v2 = spinoffAddon.streamDedupKey({
    url: 'https://p47.vimeos.net/hls2/01/00099/same_,n,h,.urlset/master.m3u8?t=tokB',
    audioLabel: 'Latino',
  });
  const vZip = spinoffAddon.streamDedupKey({
    url: 'https://p12.vimeos.zip/hls2/01/00099/same_,n,h,.urlset/master.m3u8?t=tokC',
    audioLabel: 'Latino',
  });
  assert.equal(v1, v2);
  assert.notEqual(v1, vZip);
});

test('spinoffAddon.isExpiredHit descarta enlaces vencidos o a punto de vencer', () => {
  const now = Date.now();
  assert.equal(spinoffAddon.isExpiredHit({ expiresAt: now - 1000 }, now), true);
  assert.equal(spinoffAddon.isExpiredHit({ expiresAt: now + 10_000 }, now), true);
  assert.equal(spinoffAddon.isExpiredHit({ expiresAt: now + 120_000 }, now), false);
  assert.equal(spinoffAddon.isExpiredHit({}, now), false);
});

test('spinoffAddon: circuit breaker se abre tras 2 fallos 503 y se resetea con cache.deletePrefix("")', async () => {
  cache.deletePrefix('');
  const prevCool = config.streamProviderCooldownSeconds;
  config.streamProviderCooldownSeconds = 120;
  try {
    let callsToAllcalidad = 0;
    await withStubFetch(async (url) => {
      if (url.includes('allcalidad')) {
        callsToAllcalidad += 1;
        return makeRes('down', { status: 503 });
      }
      return makeRes('', { status: 404 });
    }, async () => {
      const resolved = { mediaType: 'movie', title: 'Matrix', year: 1999 };
      const cfg = { providers: ['allcalidad'] };
      await spinoffAddon.fanOutSecondaryProviders(resolved, null, null, { cfg });
      assert.equal(spinoffAddon.isCircuitOpen('allcalidad'), false);
      await spinoffAddon.fanOutSecondaryProviders(resolved, null, null, { cfg });
      assert.equal(spinoffAddon.isCircuitOpen('allcalidad'), true);
      const countWhenOpened = callsToAllcalidad;
      await spinoffAddon.fanOutSecondaryProviders(resolved, null, null, { cfg });
      assert.equal(callsToAllcalidad, countWhenOpened, 'con circuito abierto no debe hacer fetches');
      cache.deletePrefix('');
      assert.equal(spinoffAddon.isCircuitOpen('allcalidad'), false);
    });
  } finally {
    config.streamProviderCooldownSeconds = prevCool;
    cache.deletePrefix('');
  }
});

test('fanpelis: dualFallback rescata pista dual Latino + Inglés y conserva embedQuality', async () => {
  cache.deletePrefix('');
  const resolved = { mediaType: 'movie', title: 'Inception', year: 2010 };
  await withStubFetch(async (url) => {
    if (url.includes('/api/rest/search')) {
      return makeRes({ data: { posts: [{ _id: 77, type: 'movies', title: 'Inception', release_date: '2010-07-16' }] } });
    }
    if (url.includes('/api/rest/player')) {
      return makeRes({
        data: {
          embeds: [{
            url: 'https://vimeos.net/embed-dual7777.html',
            lang: 'Latino - Inglés',
            quality: '1080p',
          }],
        },
      });
    }
    if (url.includes('vimeos.net/embed-dual7777.html')) {
      return makeRes(`<script>var file="https://s2.vimeos.net/hls2/01/00077/dual_,n,h,.urlset/master.m3u8";</script>`);
    }
    return makeRes('', { status: 404 });
  }, async () => {
    const out = await searchFanpelis('Inception', resolved, 'Inception', 4000);
    assert.equal(out.hits.length, 1);
    assert.equal(out.hits[0].audioLabel, 'Latino + Inglés');
    assert.equal(out.hits[0].embedQuality, '1080p');
  });
  cache.deletePrefix('');
});

test('vimeosJson: audioOf distingue Subtitulado Latino vs Español Latino y pickPost usa imdb/original_title', () => {
  assert.equal(vimeosAudioOf({ lang: 'Japonés - Subtitulado Latino' }), 'Subtitulado');
  assert.equal(vimeosAudioOf({ lang: 'Español Latino' }), 'Latino');
  assert.equal(vimeosAudioOf({ lang: 'Castellano' }), 'Castellano');
  assert.equal(vimeosAudioOf({ lang: 'Esp' }), 'Castellano');

  const posts = [
    { _id: 1, type: 'movies', title: 'Origen', original_title: 'Inception', imdb_id: 'tt9999999', release_date: '2010-01-01' },
    { _id: 2, type: 'movies', title: 'El origen', original_title: 'Inception', imdb_id: 'tt1375666', release_date: '2010-07-16' },
  ];
  const chosen = pickPost(posts, { mediaType: 'movie', title: 'Inception', imdbId: 'tt1375666', year: 2010 });
  assert.equal(chosen?._id, 2);
});

test('vidapi (pelisjuanita): decodifica entidades, coincide por tmdbId y pagina episodios > 30', async () => {
  const cands = pelisjuanita.candidatesOf({
    items: [{ title: 'Tom &amp; Jerry', kind: 'movie', tmdb_id: 587807, catalog_item_id: 12, year: 2021 }],
  });
  assert.equal(cands[0].title, 'Tom & Jerry');
  assert.equal(pelisjuanita.pick(cands, { mediaType: 'movie', title: 'Otro título', tmdbId: 587807 })?.itemId, 12);

  const requestedPages = [];
  await withStubFetch(async (url) => {
    if (url.includes('/api/rest/v1/search')) {
      return makeRes({ items: [{ title: 'One Piece', kind: 'tv', tmdb_id: 37854, catalog_item_id: 55, year: 1999 }] });
    }
    if (url.includes('/api/rest/v1/episode-seasons')) {
      return makeRes({ seasons: [{ season: 1, count: 60 }] });
    }
    if (url.includes('/api/rest/v1/episodes')) {
      const p = Number(new URL(url).searchParams.get('page'));
      requestedPages.push(p);
      if (p === 2) {
        return makeRes({ episodes: [{ season: 1, episode: 45, player_url: 'https://videoapp.mov/e/ep45' }] });
      }
      return makeRes({ episodes: [] });
    }
    if (url === 'https://videoapp.mov/e/ep45') {
      return makeRes('<iframe src="https://vimeos.net/embed-op45test.html"></iframe>');
    }
    if (url.includes('vimeos.net/embed-op45test.html')) {
      return makeRes(`
        <script>
          var cfg = { "subDub": "latino" };
          var sources = [{"file":"https://s3.vimeos.net/hls2/01/00045/op45_,n,h,.urlset/master.m3u8"}];
          var tracks = [{"file":"https://s3.vimeos.net/vtt/thumbnails.vtt","kind":"thumbnails","label":"Thumb"}];
        </script>`);
    }
    return makeRes('', { status: 404 });
  }, async () => {
    const out = await pelisjuanita.searchPelisJuanita(
      'One Piece',
      { mediaType: 'series', title: 'One Piece', tmdbId: 37854, year: 1999, season: 1, episode: 45 },
      'One Piece',
      4000,
    );
    assert.equal(requestedPages[0], 2);
    assert.equal(out.hits.length, 1);
    assert.deepEqual(out.hits[0].subtitles || [], []);
  });
});

test('animeflv: rechaza ficha sin temporada para S02 y reescribe zilla-networks /play/ → /m3u8/', async () => {
  const token = '0123456789abcdef0123456789abcdef';
  const playB64 = Buffer.from(`https://player.zilla-networks.com/play/${token}`).toString('base64');
  const epHtml = `<button class="iframe_code" data-src="${playB64}">HLS</button>`;
  const s1Eps = JSON.stringify([{ number: '1', permalink: 'https://animeflv.or.at/ver/solo-leveling-1/' }]);
  const s2Eps = JSON.stringify([{ number: '1', permalink: 'https://animeflv.or.at/ver/solo-leveling-season-2-1/' }]);
  const s1Html = `<h1 class="anime-title">Solo Leveling</h1><script class="animeflv-episodes-data">${s1Eps}</script>`;
  const s2Html = `<h1 class="anime-title">Solo Leveling Season 2</h1><script class="animeflv-episodes-data">${s2Eps}</script>`;
  await withStubFetch(async (url) => {
    if (url === 'https://animeflv.or.at/anime/solo-leveling/') return makeRes(s1Html);
    if (url === 'https://animeflv.or.at/anime/solo-leveling-season-2/') return makeRes(s2Html);
    if (url.includes('/ver/solo-leveling-season-2-1')) return makeRes(epHtml);
    return makeRes('', { status: 404 });
  }, async () => {
    const out = await animeflv.searchAnimeFlv(
      'Solo Leveling',
      { mediaType: 'series', title: 'Solo Leveling', season: 2, episode: 1 },
      'Solo Leveling',
      4000,
    );
    assert.equal(out.hits.length, 1);
    assert.equal(out.hits[0].url, `https://player.zilla-networks.com/m3u8/${token}`);
  });
});

test('otakustv: hereda Audio Español Latino del episodio si la ficha no lo declara', async () => {
  assert.equal(otakustv.audioOf('<div>sin dato</div>'), 'Subtitulado');
  const detailHtml = `<html><body><h1>Naruto</h1><a href="https://otakustv2.com/ver/naruto-1">Episodio 1</a></body></html>`;
  const epHtml = `<html><body><div id="epdata"><h1><strong>Ver Naruto episodio 1</strong></h1><div>Audio: Español Latino</div><a class="ep-btn d" data-dwn='[["ok","https://s2.vimeos.net/hls2/01/00001/naruto_,n,h,.urlset/master.m3u8"]]'>Ver</a></div></body></html>`;
  await withStubFetch(async (url) => {
    if (url.endsWith('/anime/naruto')) return makeRes(detailHtml);
    if (url.endsWith('/ver/naruto-1')) return makeRes(epHtml);
    return makeRes('', { status: 404 });
  }, async () => {
    const out = await otakustv.searchOtakusTv(
      'Naruto',
      { mediaType: 'series', title: 'Naruto', season: 1, episode: 1 },
      'Naruto',
      4000,
    );
    assert.equal(out.hits.length, 1);
    assert.equal(out.hits[0].audioLabel, 'Latino');
  });
});

test('animeav1: fetchText coalescea en requestScope', async () => {
  await withStubFetch(async () => makeRes('<html>ok</html>'), async (calls) => {
    await requestScope.run(async () => {
      const http = providerHttp(4000, 10);
      const u = 'https://animeav1.com/media/demo-anime';
      const [a, b] = await Promise.all([
        animeav1.fetchText(http, u, 'https://animeav1.com/'),
        animeav1.fetchText(http, u, 'https://animeav1.com/'),
      ]);
      const c = await animeav1.fetchText(http, u, 'https://animeav1.com/');
      assert.equal(a, '<html>ok</html>');
      assert.equal(b, a);
      assert.equal(c, a);
      assert.equal(calls.length, 1);
    }, { maxSubrequests: 10 });
  });
});

test('movienerds: invalida x-app-key ante 401 y reintenta una vez con clave fresca', async () => {
  movienerds.resetKeyCache();
  let keyVersion = 1;
  const fakeFetch = async (url, opts) => {
    if (url === movienerds.BASE) return '<script src="/assets/index-abc.js"></script>';
    if (url.includes('/assets/index-abc.js')) return `{"x-app-key":"KEY_V${keyVersion}"}`;
    if (url.includes('api.movienerds.online')) {
      if (opts.headers['x-app-key'] === 'KEY_V1') {
        keyVersion = 2;
        const err = new Error('Unauthorized');
        err.status = 401;
        throw err;
      }
      return JSON.stringify({
        sources: [{
          direct: true,
          url: 'https://cdn.movienerds.online/hls/ok.m3u8',
          quality: '1080p',
          audio: 'Latino',
          headers: { Referer: 'https://ref.movienerds.test/watch' },
        }],
      });
    }
    return '';
  };
  const hits = await movienerds.searchMovienerds(
    'Matrix',
    1999,
    { mediaType: 'movie', tmdbId: 603, fetchText: fakeFetch, timeoutMs: 5000 },
  );
  assert.equal(hits.length, 1);
  assert.equal(hits[0].headers?.Referer, 'https://ref.movienerds.test/watch');
  await withStubFetch(async (url) => {
    if (url.includes('api.movienerds.online')) {
      return makeRes({
        sources: [{
          direct: true,
          url: 'https://cdn.movienerds.online/hls/ok.m3u8',
          quality: '1080p',
          audio: 'Latino',
          headers: { Referer: 'https://ref.movienerds.test/watch' },
        }],
      });
    }
    return makeRes('', { status: 404 });
  }, async () => {
    const wrapped = await movienerds.searchMovienerdsHits(
      'Matrix',
      { mediaType: 'movie', title: 'Matrix', year: 1999, tmdbId: 603 },
      'Matrix',
      5000,
    );
    assert.equal(wrapped.hits.length, 1);
    assert.equal(wrapped.hits[0].playbackOrigin, 'https://ref.movienerds.test');
  });
  movienerds.resetKeyCache();
});

test('seriesbl.audioOf no se confunde con texto de sidebar', () => {
  const html = `
    <main><div class="sheader"><h1>Ver KinnPorsche Online Sub Español | Series BL</h1></div></main>
    <aside>Otras series con audio latino y doblado</aside>`;
  assert.equal(seriesbl.audioOf(html), 'Subtitulado');
});

test('comunidad: enabledFor([]) es false, valida imdbId, prioriza genéricos sobre opacos y cuenta subpetición', async () => {
  const prevUrl = config.supabaseUrl;
  const prevKey = config.supabaseAnonKey;
  config.supabaseUrl = 'https://demo.supabase.co';
  config.supabaseAnonKey = 'anon-key-demo';
  try {
    assert.equal(comunidad.enabledFor({ providers: [] }), false);
    assert.equal(comunidad.shouldQuery({ imdbId: 'invalid,or(1.eq.1)' }, null), false);
    assert.equal(comunidad.identityGroups({ imdbId: 'not-imdb' }).length, 0);

    const genericRank = comunidad.rowRank({ link_kind: 'embed', scope: 'episode', embed_url: 'https://unknown-host.test/e/1' });
    const opaqueRank = comunidad.rowRank({ link_kind: 'embed', scope: 'episode', embed_url: 'https://voe.sx/e/abc123' });
    assert.ok(genericRank < opaqueRank, 'un host genérico debe ir antes que un opaco');

    await withStubFetch(async (url) => {
      if (url.includes('supabase.co')) {
        return makeRes([
          { link_kind: 'embed', scope: 'title', embed_url: 'https://voe.sx/e/op1' },
          { link_kind: 'embed', scope: 'title', embed_url: 'https://voe.sx/e/op2' },
          { link_kind: 'embed', scope: 'title', embed_url: 'https://voe.sx/e/op3' },
          { link_kind: 'embed', scope: 'title', embed_url: 'https://cdn.direct.test/movie.mp4', language: 'Latino', quality: '1080p' },
        ]);
      }
      return makeRes('', { status: 404 });
    }, async () => {
      await requestScope.run(async () => {
        const before = requestScope.remainingSubrequests();
        const out = await comunidad.searchComunidad('', { mediaType: 'movie', title: 'Demo', imdbId: 'tt0133093' }, 'Demo', 4000);
        assert.equal(out.hits.length, 1);
        assert.equal(requestScope.remainingSubrequests(), before - 1);
      }, { maxSubrequests: 10 });
    });
  } finally {
    config.supabaseUrl = prevUrl;
    config.supabaseAnonKey = prevKey;
  }
});

test('pelis182: soporta campo src en fallback regex de parsePaulinitoConfig', async () => {
  const playerHtml = `<script>var sources = [{src: "https://cdn.paulinito.test/hls/master.m3u8"}];</script>`;
  const parsed = pelis182.parsePaulinitoConfig(playerHtml, 'https://paulinito.test/embed/1');
  assert.equal(parsed.sources.length, 1);
  assert.equal(parsed.sources[0].url, 'https://cdn.paulinito.test/hls/master.m3u8');
});
