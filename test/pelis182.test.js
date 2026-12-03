'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const pelis = require('../lib/sites/pelis182');
const { isDirectMedia } = require('../lib/directMedia');

const BASE = 'https://pelis182.net';
const PLAYER = 'https://paulinito.com/player/movie123/';
const html = (body, status = 200) => () => new Response(body, {
  status,
  headers: { 'content-type': 'text/html; charset=utf-8' },
});

function stub(routes) {
  const calls = [];
  const original = global.fetch;
  global.fetch = async (rawUrl) => {
    const url = String(rawUrl);
    calls.push(url);
    const route = routes.find(([needle]) => url.includes(needle));
    return route ? route[1](url) : new Response('', { status: 404 });
  };
  return { calls, restore: () => { global.fetch = original; } };
}

const movieSearch = `<!doctype html><section class="catalog-shell"><article class="p182-card">
  <a aria-label="Street Fighter" href="${BASE}/street-fighter/"><div class="p182-card__image">
  <img src="https://image.tmdb.org/t/p/w185/poster.jpg" srcset="https://image.tmdb.org/t/p/w500/poster.jpg 500w" /></div>
  <h3>Street Fighter</h3><div class="p182-card__meta"><span>2026</span><span>6.3</span></div></a>
</article><section class="related"><article class="p182-card"><a href="${BASE}/wrong/"><h3>Related item</h3></a></article></section></section>`;

const movieDetail = `<!doctype html><main id="main-content"><article class="watch-page">
  <p class="watch-kicker">PELÍCULA</p><h1 class="watch-title">Street Fighter</h1>
  <section id="p182-theater"><div class="uvpi-wrapper"><iframe data-uvpi-src="${PLAYER}" src="./saved_resource.html"></iframe></div></section>
</article></main>`;

const playerHtml = `<!doctype html><script>
  const player = { sources: [
    {file: "https://cdn.example.net/video/master.m3u8?token=abc", label: "1080p", type: "application/x-mpegURL"},
    {file: "https://cdn.example.net/video/720.mp4", label: "720p", type: "video/mp4"}
  ], tracks: [
    {file: "https://cdn.example.net/subs/es.srt", label: "Español", kind: "captions"},
    {file: "https://cdn.example.net/subs/thumbnail.vtt", label: "Thumbnails", kind: "thumbnails"}
  ] };
</script>`;

const seriesSearch = `<!doctype html><section class="catalog-shell"><div class="card-grid">
  <article class="p182-card"><a href="${BASE}/black-mirror-temporada-6/" aria-label="Black Mirror – Temporada 6">
    <span class="p182-card__badge">SERIE</span><img src="https://image.tmdb.org/t/p/w500/s6.jpg" />
    <h3>Black Mirror – Temporada 6</h3><div class="p182-card__meta"><span>2023</span><span>8.3</span></div></a></article>
  <article class="p182-card"><a href="${BASE}/black-mirror-temporada-7/" aria-label="Black Mirror – Temporada 7">
    <span class="p182-card__badge">SERIE</span><img src="https://image.tmdb.org/t/p/w500/s7.jpg" />
    <h3>Black Mirror – Temporada 7</h3><div class="p182-card__meta"><span>2025</span><span>8.3</span></div></a></article>
</div></section>`;

const seriesDetail = `<!doctype html><main id="main-content"><article class="watch-page">
  <p class="watch-kicker">SERIE</p><h1 class="watch-title">Black Mirror</h1><p class="watch-season">Temporada 7</p>
  <section id="p182-theater"><div class="server-row episode-row">
    <button class="server-button" data-iframe='&lt;iframe src="${PLAYER}" width="1280"&gt;&lt;/iframe&gt;'>T7X1</button>
    <button class="server-button" data-iframe='&lt;iframe src="https://paulinito.com/player/movie456/" width="1280"&gt;&lt;/iframe&gt;'>T7X2</button>
  </div></section>
</article></main>`;

const multiLanguageMovieDetail = `<!doctype html><main id="main-content"><article class="watch-page">
  <p class="watch-kicker">PELÍCULA</p><h1 class="watch-title">Street Fighter</h1>
  <section id="p182-theater"><div class="server-row">
    <button class="server-button" data-lang="es-MX" data-iframe="https://paulinito.com/player/latino/">Servidor Latino</button>
    <button class="server-button" data-lang="es-ES" data-iframe="https://paulinito.com/player/castellano/">Servidor Castellano</button>
    <button class="server-button" data-lang="en" data-iframe="https://paulinito.com/player/english/">Servidor Inglés</button>
    <button class="server-button" data-lang="fr" data-iframe="https://paulinito.com/player/french/">Servidor Francés</button>
  </div></section>
</article></main>`;

test('Pelis182 construye búsqueda paginada y analiza tarjetas sin recomendaciones', () => {
  assert.equal(pelis.buildSearchUrl('Street Fighter'), `${BASE}/?s=Street%20Fighter`);
  assert.equal(pelis.buildSearchUrl('Black Mirror', 2), `${BASE}/page/2/?s=Black%20Mirror`);
  const page = pelis.parseCatalogPage(movieSearch);
  assert.equal(page.items.length, 1);
  assert.deepEqual(page.items[0], {
    title: 'Street Fighter',
    url: `${BASE}/street-fighter/`,
    posterUrl: 'https://image.tmdb.org/t/p/w500/poster.jpg',
    year: 2026,
    rating: 6.3,
    isSeries: false,
    season: null,
  });
});

test('Pelis182 selecciona el tipo y temporada correctos para el título', () => {
  const cards = pelis.parseCatalogPage(seriesSearch).items;
  assert.equal(pelis.pick(cards, { title: 'Black Mirror', year: 2025, mediaType: 'series', season: 7 }).url,
    `${BASE}/black-mirror-temporada-7/`);
  assert.equal(pelis.pick(cards, { title: 'Black Mirror', mediaType: 'series', season: 2 }), null,
    'no usa una temporada equivocada cuando no hay página de temporada coincidente');
  assert.equal(pelis.pick(cards, { title: 'Black Mirror', mediaType: 'movie' }), null);
  assert.equal(pelis.pick([{ title: 'Street Fighter', url: `${BASE}/street-fighter-1994/`, isSeries: false, season: null, year: 1994 }], {
    title: 'Street Fighter', year: 2026, mediaType: 'movie',
  }), null, 'no usa una película homónima de otro año');
});

test('Pelis182 encuentra el player de Paulinito y selecciona el episodio pedido', () => {
  const movie = pelis.parseDetail(movieDetail, `${BASE}/street-fighter/`);
  assert.equal(movie.isSeries, false);
  assert.deepEqual(movie.movieEmbeds, [{ url: PLAYER, label: 'Pelis182', audioLabel: null }]);

  const series = pelis.parseDetail(seriesDetail, `${BASE}/black-mirror-temporada-7/`);
  assert.equal(series.isSeries, true);
  assert.equal(series.season, 7);
  assert.equal(pelis.pickEpisode(series.episodes, { season: 7, episode: 1 }).url, PLAYER);
  assert.equal(pelis.pickEpisode(series.episodes, { season: 6, episode: 1 }), null);
  assert.deepEqual(pelis.parseEpisodeNumbers('T7X4', 1, 1), { season: 7, episode: 4 });
});

test('Pelis182 canonicaliza etiquetas cortas, variantes regionales y otros idiomas', () => {
  assert.equal(pelis.normalizeAudioLabel('lat'), 'Latino');
  assert.equal(pelis.normalizeAudioLabel('Cast'), 'Castellano');
  assert.equal(pelis.normalizeAudioLabel('Esp'), 'Castellano');
  assert.equal(pelis.normalizeAudioLabel('Ing'), 'Inglés');
  assert.equal(pelis.normalizeAudioLabel('es-MX'), 'Latino');
  assert.equal(pelis.normalizeAudioLabel('es-AR'), 'Latino');
  assert.equal(pelis.normalizeAudioLabel('es-ES'), 'Castellano');
  assert.equal(pelis.normalizeAudioLabel('Español', 'es-MX'), 'Latino');
  assert.equal(pelis.normalizeAudioLabel('Español', 'es-ES'), 'Castellano');
  assert.equal(pelis.normalizeAudioLabel('Français'), 'Francés');
  assert.equal(pelis.normalizeAudioLabel('Deutsch'), 'Alemán');
});

test('Pelis182 decodifica JuicyCodes, extrae HLS/MP4 y omite thumbnails', () => {
  const decoded = 'const p={sources:[{file:"https://cdn.example.net/deep/movie.m3u8",label:"720p"}]};';
  const packed = Buffer.from(decoded, 'utf8').toString('base64');
  assert.match(pelis.decodeJuicyCodes(`JuicyCodes.Run('${packed}');`), /movie\.m3u8/);
  const config = pelis.parsePaulinitoConfig(playerHtml, PLAYER);
  assert.deepEqual(config.sources.map((item) => [item.url, item.label]), [
    ['https://cdn.example.net/video/master.m3u8?token=abc', '1080p'],
    ['https://cdn.example.net/video/720.mp4', '720p'],
  ]);
  assert.equal(config.subtitles.length, 1);
  assert.equal(config.subtitles[0].lang, 'es');
  assert.equal(config.sources.every((item) => isDirectMedia(item.url)), true);

  const withLanguage = pelis.parsePaulinitoConfig(
    `const p={sources:[{file:'https://cdn.example/video/en.mp4',label:'1080p',language:'en'}]};`, PLAYER,
  );
  assert.equal(withLanguage.sources[0].audioLabel, 'Inglés', 'también lee el idioma declarado por el player');
  const withSeparateAudioLanguage = pelis.parsePaulinitoConfig(
    `const p={sources:[{file:'https://cdn.example/video/fr.mp4',label:'1080p',audioLanguage:'fr'}]};`, PLAYER,
  );
  assert.equal(withSeparateAudioLanguage.sources[0].audioLabel, 'Francés');
});

test('Pelis182 lee solo los idiomas de pistas AUDIO declaradas en el manifiesto HLS', () => {
  const manifest = `#EXTM3U
#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="main",NAME="Español Latino",LANGUAGE="es-419",DEFAULT=YES,URI="lat.m3u8"
#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="main",NAME="English",LANGUAGE="en",DEFAULT=NO,URI="en.m3u8"
#EXT-X-MEDIA:TYPE=SUBTITLES,GROUP-ID="subs",NAME="Español",LANGUAGE="es",URI="es.vtt"`;
  assert.equal(pelis.parseHlsAudioLabel(manifest), 'Latino + Inglés');
  assert.equal(pelis.parseHlsAudioLabel('#EXTM3U\n#EXT-X-MEDIA:TYPE=SUBTITLES,NAME="English",LANGUAGE="en"'), '');
});

test('Pelis182 película: búsqueda → ficha → Paulinito → fuentes directas con Referer adecuado', async () => {
  const mock = stub([
    ['/?s=Street%20Fighter', html(movieSearch)],
    ['/street-fighter/', html(movieDetail)],
    [PLAYER, html(playerHtml)],
  ]);
  try {
    const out = await pelis.searchPelis182('Street Fighter', {
      title: 'Street Fighter', year: 2026, mediaType: 'movie',
    }, 'Street Fighter', 5000);
    assert.equal(out.hits.length, 2);
    assert.deepEqual(out.hits.map((hit) => hit.resolution), ['1080p', '720p']);
    assert.ok(out.hits.every((hit) => hit.provider === 'pelis182' && !hit.audioLabel),
      'el player de este fixture no declara audio y no se etiqueta por defecto');
    assert.ok(out.hits.every((hit) => hit.playbackOrigin === 'https://paulinito.com'));
    assert.ok(out.hits.every((hit) => /Pelis182$/.test(hit.title)));
    assert.ok(mock.calls.some((url) => url.startsWith(PLAYER)));
    assert.ok(!mock.calls.some((url) => url.startsWith('https://cdn.example.net/')),
      'no consulta manifiestos en un host no verificado');
  } finally { mock.restore(); }
});

test('Pelis182 usa las pistas de audio del manifiesto HLS antes de etiquetar el stream', async () => {
  const manifest = `#EXTM3U
#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="main",NAME="Español Latino",LANGUAGE="es-419",URI="lat.m3u8"
#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="main",NAME="English",LANGUAGE="en",URI="en.m3u8"`;
  const player = html(`<script>const p={sources:[{file:'https://9bg.net/video/master.m3u8',label:'1080p'}]};</script>`);
  const mock = stub([
    ['/?s=Street%20Fighter', html(movieSearch)],
    ['/street-fighter/', html(movieDetail)],
    [PLAYER, player],
    ['https://9bg.net/video/master.m3u8', html(manifest)],
  ]);
  try {
    const out = await pelis.searchPelis182('Street Fighter', {
      title: 'Street Fighter', year: 2026, mediaType: 'movie',
    }, 'Street Fighter', 5000);
    assert.equal(out.hits.length, 1);
    assert.equal(out.hits[0].audioLabel, 'Latino + Inglés');
    assert.ok(mock.calls.includes('https://9bg.net/video/master.m3u8'));
  } finally { mock.restore(); }
});

test('Pelis182 devuelve variantes etiquetadas en Latino, Castellano, Inglés y otros idiomas', async () => {
  const playerPage = (file) => html(`<script>const p={sources:[{file:"${file}",label:"1080p",type:"video/mp4"}]};</script>`);
  const mock = stub([
    ['/?s=Street%20Fighter', html(movieSearch)],
    ['/street-fighter/', html(multiLanguageMovieDetail)],
    ['/player/latino/', playerPage('https://cdn.example/latino.mp4')],
    ['/player/castellano/', playerPage('https://cdn.example/castellano.mp4')],
    ['/player/english/', playerPage('https://cdn.example/english.mp4')],
    ['/player/french/', playerPage('https://cdn.example/french.mp4')],
  ]);
  try {
    const out = await pelis.searchPelis182('Street Fighter', {
      title: 'Street Fighter', year: 2026, mediaType: 'movie',
    }, 'Street Fighter', 5000);
    assert.equal(out.hits.length, 4);
    assert.deepEqual(out.hits.map((hit) => hit.audioLabel).sort(), [
      'Castellano', 'Francés', 'Inglés', 'Latino',
    ].sort());
    assert.ok(mock.calls.some((url) => url.includes('/player/latino/')));
    assert.ok(mock.calls.some((url) => url.includes('/player/castellano/')));
    assert.ok(mock.calls.some((url) => url.includes('/player/english/')));
    assert.ok(mock.calls.some((url) => url.includes('/player/french/')));
  } finally { mock.restore(); }
});

test('Pelis182 conserva reproductores válidos si falla uno de los servidores', async () => {
  const playerPage = (file) => html(`<script>const p={sources:[{file:"${file}",label:"1080p",type:"video/mp4"}]};</script>`);
  const mock = stub([
    ['/?s=Street%20Fighter', html(movieSearch)],
    ['/street-fighter/', html(multiLanguageMovieDetail)],
    ['/player/latino/', html('', 403)],
    ['/player/castellano/', playerPage('https://cdn.example/castellano.mp4')],
    ['/player/english/', playerPage('https://cdn.example/english.mp4')],
    ['/player/french/', playerPage('https://cdn.example/french.mp4')],
  ]);
  try {
    const out = await pelis.searchPelis182('Street Fighter', {
      title: 'Street Fighter', year: 2026, mediaType: 'movie',
    }, 'Street Fighter', 5000);
    assert.deepEqual(out.hits.map((hit) => hit.audioLabel).sort(), ['Castellano', 'Francés', 'Inglés']);
  } finally { mock.restore(); }
});

test('Pelis182 serie: respeta temporada y episodio antes de abrir el reproductor', async () => {
  const mock = stub([
    ['/?s=Black%20Mirror', html(seriesSearch)],
    ['/black-mirror-temporada-7/', html(seriesDetail)],
    [PLAYER, html(playerHtml)],
  ]);
  try {
    const out = await pelis.searchPelis182('Black Mirror', {
      title: 'Black Mirror', year: 2025, mediaType: 'series', season: 7, episode: 1,
    }, 'Black Mirror', 5000);
    assert.equal(out.hits.length, 2);
    assert.ok(out.hits.every((hit) => hit.title.includes('S07E01')));
    assert.ok(!mock.calls.includes('https://paulinito.com/player/movie456/'));
  } finally { mock.restore(); }
});

test('Pelis182 no inventa matches y omite series sin episodio', async () => {
  const mock = stub([
    ['/?s=Unknown', html('<main><p>Sin resultados</p></main>')],
  ]);
  try {
    assert.deepEqual(await pelis.searchPelis182('x', {
      title: 'Unknown', mediaType: 'movie',
    }, 'Unknown', 5000), { hits: [], reason: 'no-match' });
    assert.deepEqual(await pelis.searchPelis182('x', {
      title: 'Show', mediaType: 'series', season: 1,
    }, 'Show', 5000), { skipped: 'episode-required' });
  } finally { mock.restore(); }
});
