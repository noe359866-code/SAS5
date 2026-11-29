/**
 * Worker de diagnóstico independiente para las candidatas PT-BR.
 *
 * Nunca lo importa el punto de entrada de producción: existe para responder dos
 * preguntas que el runner de GitHub Actions no puede responder solo.
 *
 *   1. **¿Qué ve workerd?** La tercera tanda midió desde el runner y media
 *      docena de catálogos brasileños contestó con el desafío de Cloudflare
 *      («Just a moment…»). El addon se despliega en Workers, así que aquí se
 *      vuelve a preguntar lo mismo desde dentro del runtime real y se anota el
 *      estado, la cabecera `cf-mitigated` y si el cuerpo trae el desafío.
 *   2. **¿Cuánto cuesta Pomfy en el Worker?** `pomfy.my` contesta por TMDB con
 *      una fuente Byse (`/api/watch-sources`), pero el CDN solo sirve la forma
 *      protegida: `POST /embed/captcha` reparte una **prueba de trabajo** con un
 *      hash propio (no es SHA-256, aunque el campo `algorithm` lo nombre así),
 *      `/embed/captcha/verify` la canjea por un token y `/embed/playback`
 *      devuelve el registro sellado con AES-256-GCM. Aquí se porta ese hash y se
 *      mide el tiempo real dentro de workerd: si resolver una película cuesta
 *      segundos de CPU, la fuente queda descartada para el addon por mucho que
 *      funcione.
 *
 * De paso se repiten las dos cadenas de la cuarta tanda (AnimesDigital y el MP4
 * de AnimeDrive) desde el Worker, que es donde de verdad se ejecutarían.
 *
 * La respuesta es markdown: el workflow la guarda tal cual en `.probe/br-worker.md`.
 * No se imprimen URLs firmadas, tokens, códigos ni soluciones de la prueba.
 */

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36';
const HEADERS = { 'User-Agent': UA, Accept: 'application/json,text/html;q=0.9,*/*;q=0.8', 'Accept-Language': 'pt-BR,pt;q=0.9' };
const TIMEOUT = 15_000;
const MAX_BODY = 512 * 1024;

const MOVIE = { tmdb: 603, imdb: 'tt0133093' };
const SERIES = { tmdb: 1396, season: 1, episode: 1 };

const rows = [];
const requests = new Map();
const tick = (site) => requests.set(site, (requests.get(site) || 0) + 1);
function row(site, step, result) {
  rows.push(`| ${site} | ${step} | ${result.http ?? '—'} | ${result.state} | ${result.detail || '—'} |`);
}
const hostOf = (url) => { try { return new URL(url).hostname; } catch { return '?'; } };
const pathOf = (url) => { try { return new URL(url).pathname.slice(0, 44); } catch { return '?'; } };
const short = (text, n = 60) => String(text || '').replace(/\s+/g, ' ').slice(0, n);
const unescapeSlashes = (text) => String(text || '').replace(/\\\//g, '/');

async function ask(site, url, { method = 'GET', headers = {}, body } = {}) {
  tick(site);
  const started = Date.now();
  try {
    const res = await fetch(url, {
      method, body, redirect: 'follow',
      signal: AbortSignal.timeout(TIMEOUT),
      headers: { ...HEADERS, ...headers },
    });
    const type = (res.headers.get('content-type') || '').split(';')[0];
    const text = (await res.text()).slice(0, MAX_BODY);
    return {
      status: res.status, type, text, url: res.url || url, ms: Date.now() - started,
      mitigated: res.headers.get('cf-mitigated') || '',
    };
  } catch (err) {
    return { status: 0, type: '', text: '', url, ms: Date.now() - started, error: err?.name || String(err).slice(0, 40) };
  }
}

/** Estado de una página: desafío de Cloudflare, medio visible o nada. */
function stateOf(res) {
  const text = String(res.text || '');
  if (res.mitigated === 'challenge') return 'desafío-cf';
  if (/just a moment|cf-browser-verification|cf_chl|challenges\.cloudflare/i.test(text)) return 'desafío-en-el-cuerpo';
  if (/cf-turnstile|rf_gate_ticket/i.test(text)) return 'turnstile';
  if (res.status >= 200 && res.status < 300) return 'responde';
  return res.status ? `http-${res.status}` : (res.error || 'sin-respuesta');
}

/* ------------------------------------------------------------------ *
 * 1. Qué ve workerd de los catálogos que el runner encontró cerrados
 * ------------------------------------------------------------------ */

const GATES = [
  ['animefire-api', 'https://api.animefire.one/animes/pesquisar?q=naruto', 'API JSON con audio declarado'],
  ['animesfhd', 'https://animesfhd.net/api/series?pagination=1&page=1&per_page=5&q=naruto', 'API JSON con audios por ficha'],
  ['startflix', 'https://www.startflix.biz/?s=matrix', 'catálogo (WordPress)'],
  ['painel-aso', `https://www.painel-aso.sbs/filme/${MOVIE.imdb}`, 'panel por IMDb, reproductores Byse'],
  ['pobreflix', 'https://pobreflixtvfree.cc/api?action=catalog&type=movie&limit=5&search=matrix', 'API JSON con tmdb_id y audio'],
  ['redeflixapi', `https://redeflixapi.click/filme/${MOVIE.tmdb}`, 'reproductor por TMDB, pista dublado/legendado'],
  ['superflixapi', `https://superflixapi.boats/filme/${MOVIE.tmdb}`, 'reproductor por TMDB'],
  ['redecanais', 'https://www.redecanaishd.diy/pesquisar/?p=matrix', 'buscador del sitio'],
  ['topcine', 'https://topcine3.site/?s=matrix', 'catálogo (su visor está tras Turnstile)'],
  ['azullog', `https://azullog.top/filme/${MOVIE.tmdb}`, 'visor por TMDB'],
  ['streambetter', `https://streambetter.lat/filme/${MOVIE.tmdb}`, 'reproductor por TMDB'],
  ['videasy-br', `https://api.videasy.net/superflix/sources-with-title?title=Matrix&mediaType=movie&year=1999&tmdbId=${MOVIE.tmdb}&imdbId=${MOVIE.imdb}`, 'HLS multi-áudio cifrado'],
];

async function probeGates() {
  for (const [site, url, note] of GATES) {
    const res = await ask(site, url, { headers: { Referer: `${new URL(url).origin}/` } });
    const state = stateOf(res);
    let detail = `${res.type || '—'} · ${res.text.length}B · ${res.ms} ms · ${note}`;
    if (res.mitigated) detail += ` · cf-mitigated=${res.mitigated}`;
    if (state === 'responde' && res.type.includes('json')) detail += ` · json=${short(res.text, 40)}`;
    row(site, pathOf(url), { http: res.status || '—', state, detail });
  }
}

/* ------------------------------------------------------------------ *
 * 2. AnimesDigital desde workerd
 * ------------------------------------------------------------------ */

async function probeAnimesDigital() {
  const site = 'animesdigital';
  const base = 'https://animesdigital.org';
  const referer = 'https://api.anivideo.net/';
  const search = await ask(site, `${base}/?s=naruto`, { headers: { Referer: `${base}/` } });
  const slugs = [...new Set([...unescapeSlashes(search.text).matchAll(/href=["']https?:\/\/animesdigital\.org\/anime\/a\/([a-z0-9-]+)["']/gi)].map((m) => m[1]))];
  const slug = slugs.find((s) => /dublado/.test(s)) || slugs[0];
  row(site, 'buscador', { http: search.status || '—', state: slug ? 'OK' : stateOf(search), detail: slug ? `fichas=${slugs.length} · ${slug}` : short(search.text, 40) });
  if (!slug) return;

  const page = await ask(site, `${base}/anime/a/${slug}`, { headers: { Referer: `${base}/` } });
  const videos = [...new Set([...unescapeSlashes(page.text).matchAll(/href=["']https?:\/\/animesdigital\.org\/video\/a\/(\d+)\/?["']/gi)].map((m) => m[1]))];
  row(site, 'ficha', { http: page.status || '—', state: videos.length ? 'OK' : 'sin-episodios', detail: `eps=${videos.length}` });
  const episodeId = videos[0];
  if (!episodeId) return;

  const epUrl = `${base}/video/a/${episodeId}/`;
  const ep = await ask(site, epUrl, { headers: { Referer: `${base}/anime/a/${slug}` } });
  const epText = unescapeSlashes(ep.text);
  const frames = [...epText.matchAll(/<iframe[^>]+src=["']([^"']+)["']/gi)].map((m) => m[1])
    .map((f) => { try { return new URL(f, epUrl).href; } catch { return null; } }).filter(Boolean);
  const cdn = frames.find((u) => hostOf(u) === 'api.anivideo.net' && u.includes('/cdn/')) || frames[0] || '';
  row(site, 'episodio', { http: ep.status || '—', state: cdn ? 'OK' : 'sin-reproductor', detail: `iframes=${frames.length}${cdn ? ` · visor=${hostOf(cdn)}${pathOf(cdn)}` : ''}` });
  if (!cdn) return;

  const player = await ask(site, cdn, { headers: { Referer: epUrl, 'Sec-Fetch-Dest': 'iframe', 'Sec-Fetch-Mode': 'navigate', 'Sec-Fetch-Site': 'cross-site' } });
  const playerText = unescapeSlashes(player.text);
  const files = [...playerText.matchAll(/\bfile\s*:\s*"([^"]+)"/gi)].map((m) => m[1]);
  const playlist = files.find((f) => /^https:\/\//.test(f) && /\.m3u8($|[?#])/i.test(f))
    || [...playerText.matchAll(/https?:\/\/[^\s"'<]+?\.m3u8[^\s"'<]*/gi)].map((m) => m[0])[0] || '';
  row(site, 'visor STCode', { http: player.status || '—', state: playlist ? 'OK' : 'sin-lista', detail: `file:=${files.length} · ${playlist ? `${hostOf(playlist)}${pathOf(playlist)}` : short(player.text, 40)}` });
  if (!playlist) return;

  const master = await ask(site, playlist, { headers: { Accept: 'application/vnd.apple.mpegurl,*/*', Referer: referer } });
  const head = master.text.slice(0, 4000);
  const variants = (head.match(/#EXT-X-STREAM-INF/g) || []).length;
  const langs = [...new Set([...head.matchAll(/LANGUAGE="([^"]+)"/g)].map((m) => m[1]))];
  row(site, 'lista', { http: master.status || '—', state: head.includes('#EXTM3U') ? 'OK' : 'no-es-hls', detail: head.includes('#EXTM3U') ? `maestro · variantes=${variants} · idiomas=${langs.join('/') || 'ninguno'}` : short(master.text, 40) });
  if (!head.includes('#EXTM3U')) return;

  const variant = [...head.matchAll(/#EXT-X-STREAM-INF[^\n]*\n([^\n#]+)/g)].map((m) => m[1].trim())[0];
  if (!variant) return;
  const inner = await ask(site, new URL(variant, playlist).href, { headers: { Accept: 'application/vnd.apple.mpegurl,*/*', Referer: referer } });
  row(site, 'variante', { http: inner.status || '—', state: inner.text.includes('#EXTM3U') ? 'OK' : 'rechazada', detail: `${inner.type} · ${(inner.text.match(/#EXTINF/g) || []).length} trozos visibles` });
}

/* ------------------------------------------------------------------ *
 * 3. Pomfy: prueba de trabajo + AES-256-GCM dentro de workerd
 * ------------------------------------------------------------------ */

// El hash de la prueba de trabajo es el `gr()` del reproductor: ChaCha20
// sembrado con sus cuatro constantes, una tabla de 512 palabras y dos pasadas
// de barajado. No es SHA-256, así que se porta tal cual (traducción del
// original que publica alvarorichard/GoAnime en pomfy/pow.go).
const QR_MIX_LR = 2654435761;
const QR_MIX_HR = 2246822519;
const GR_WORDS = 512;
const GR_ROUNDS = 2;

const rotl32 = (x, n) => (((x << n) | (x >>> (32 - n))) >>> 0);
function quarterRound(e) {
  e[0] = (e[0] + e[1]) >>> 0; e[3] = rotl32(e[3] ^ e[0], 16);
  e[2] = (e[2] + e[3]) >>> 0; e[1] = rotl32(e[1] ^ e[2], 12);
  e[0] = (e[0] + e[1]) >>> 0; e[3] = rotl32(e[3] ^ e[0], 8);
  e[2] = (e[2] + e[3]) >>> 0; e[1] = rotl32(e[1] ^ e[2], 7);
}
function grHash(bytes) {
  const e = new Uint32Array([1779033703, 3144134277, 1013904242, 2773480762]);
  for (let i = 0; i < bytes.length; i += 1) {
    e[0] = (e[0] + bytes[i]) >>> 0;
    e[0] = rotl32(e[0], 7);
    quarterRound(e);
  }
  for (let i = 0; i < 8; i += 1) quarterRound(e);
  const r = new Uint32Array(GR_WORDS);
  for (let i = 0; i < GR_WORDS; i += 1) { quarterRound(e); r[i] = (e[0] ^ e[2]) >>> 0; }
  for (let round = 0; round < GR_ROUNDS; round += 1) {
    for (let s = 0; s < GR_WORDS; s += 1) {
      const a = r[s] & (GR_WORDS - 1);
      let c = (r[s] + r[a]) >>> 0;
      c = rotl32(c, 13);
      c = (c ^ Math.imul(r[(s + 1) & (GR_WORDS - 1)], QR_MIX_LR)) >>> 0;
      r[s] = c;
      e[0] = (e[0] ^ c) >>> 0;
      quarterRound(e);
    }
  }
  const out = new Uint32Array(8);
  const span = GR_WORDS / 8;
  for (let i = 0; i < 8; i += 1) {
    quarterRound(e);
    let s = e[0];
    for (let k = 0; k < span; k += 1) {
      const d = r[i * span + k];
      s = (s + d) >>> 0;
      s = rotl32(s, 5);
      s = (s ^ Math.imul(d, QR_MIX_HR)) >>> 0;
    }
    out[i] = (s ^ e[2]) >>> 0;
  }
  return out;
}
function leadingZeroBits(digest) {
  let total = 0;
  for (let i = 0; i < digest.length; i += 1) {
    total += Math.clz32(digest[i]);
    if (digest[i] !== 0) break;
  }
  return total;
}
function solveNonce(prefix, difficulty, budgetMs) {
  const base = new TextEncoder().encode(prefix);
  const buffer = new Uint8Array(base.length + 12);
  buffer.set(base);
  const deadline = Date.now() + budgetMs;
  for (let s = 0; ; s += 1) {
    const digits = String(s);
    for (let i = 0; i < digits.length; i += 1) buffer[base.length + i] = digits.charCodeAt(i);
    if (leadingZeroBits(grHash(buffer.subarray(0, base.length + digits.length))) >= difficulty) return { solution: digits, tries: s + 1 };
    if (Date.now() > deadline) return null;
  }
}

function b64urlDecode(value) {
  const normalized = String(value || '').replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(normalized + '='.repeat((4 - (normalized.length % 4)) % 4));
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i);
  return out;
}
function randomHex(bytes) {
  const buffer = new Uint8Array(bytes);
  crypto.getRandomValues(buffer);
  return [...buffer].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function openSeal(playback) {
  const version = Number.parseInt(String(playback.version || '').trim(), 10);
  let parts = playback.key_parts || [];
  if (Number.isFinite(version) && version >= 1 && version <= 20 && parts.length >= 30 && Math.max(version, 31 - version) <= parts.length) {
    parts = [parts[version - 1], parts[30 - version]];
  }
  const pieces = parts.filter(Boolean).map(b64urlDecode);
  const key = new Uint8Array(pieces.reduce((total, p) => total + p.length, 0));
  let at = 0;
  for (const piece of pieces) { key.set(piece, at); at += piece.length; }
  if (key.length !== 32) return { error: `clave de ${key.length} bytes` };
  const iv = b64urlDecode(playback.iv);
  const payload = b64urlDecode(playback.payload);
  const imported = await crypto.subtle.importKey('raw', key, { name: 'AES-GCM' }, false, ['decrypt']);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, imported, payload);
  return { record: JSON.parse(new TextDecoder().decode(plain)) };
}

async function resolvePomfy(label, tmdb, tipo, season, episode) {
  const site = 'pomfy';
  const base = 'https://pomfy.my';
  const query = `id=${tmdb}&tipo=${tipo}${tipo === 'serie' ? `&temporada=${season}&episodio=${episode}` : ''}`;
  const watchPage = tipo === 'serie'
    ? `https://api.pomfy.stream/serie/${tmdb}/${season}/${episode}`
    : `${base}/assistir/${tmdb}`;

  const sources = await ask(site, `${base}/api/watch-sources?${query}`, { headers: { Accept: 'application/json' } });
  let payload = null;
  try { payload = JSON.parse(sources.text); } catch { /* no es JSON */ }
  const source = (payload?.sources || [])[0];
  row(site, `watch-sources (${label})`, {
    http: sources.status || '—',
    state: source?.embedUrl ? 'OK' : 'sin-fuentes',
    detail: source ? `${source.kind} · ${hostOf(source.embedUrl)}${pathOf(source.embedUrl)} · ${short(source.label, 14)}` : short(sources.text, 40),
  });
  if (!source?.embedUrl) return;

  const origin = new URL(source.embedUrl).origin;
  const code = /^\/e\/([a-z0-9]{6,24})/i.exec(new URL(source.embedUrl).pathname)?.[1] || '';
  if (!code) { row(site, `código (${label})`, { state: 'sin-código', detail: pathOf(source.embedUrl) }); return; }
  const embedHeaders = {
    'Content-Type': 'application/json', Accept: 'application/json',
    'X-Embed-Origin': hostOf(watchPage), 'X-Embed-Referer': watchPage, 'X-Embed-Parent': `${origin}/e/${code}`,
  };
  const api = `${origin}/api/videos/${code}/embed`;

  const challenge = await ask(site, `${api}/captcha`, { method: 'POST', headers: embedHeaders, body: '{}' });
  let challengeJson = null;
  try { challengeJson = JSON.parse(challenge.text); } catch { /* no es JSON */ }
  const difficulty = Number(challengeJson?.pow_difficulty || 0);
  row(site, `captcha (${label})`, {
    http: challenge.status || '—',
    state: challengeJson?.pow_nonce ? 'OK' : 'sin-desafío',
    detail: `dificultad=${difficulty || '?'} · algoritmo=${challengeJson?.algorithm || '?'} · caduca=${challengeJson?.expires_in ?? '?'}s`,
  });
  if (!challengeJson?.pow_nonce || !challengeJson?.pow_token || difficulty <= 0) return;

  const started = Date.now();
  const solved = solveNonce(`${challengeJson.pow_nonce}:`, difficulty, 60_000);
  const solveMs = Date.now() - started;
  row(site, `prueba de trabajo (${label})`, {
    state: solved ? 'resuelta' : 'agotó-el-presupuesto',
    detail: solved ? `${solved.tries.toLocaleString('es')} intentos · ${solveMs} ms en workerd` : `${solveMs} ms sin solución`,
  });
  if (!solved) return;

  const fingerprint = { token: randomHex(16), viewer_id: randomHex(8), device_id: randomHex(8), confidence: 0.99 };
  const verify = await ask(site, `${api}/captcha/verify`, {
    method: 'POST', headers: embedHeaders,
    body: JSON.stringify({ pow_token: challengeJson.pow_token, solution: solved.solution, fingerprint }),
  });
  let verifyJson = null;
  try { verifyJson = JSON.parse(verify.text); } catch { /* no es JSON */ }
  row(site, `verify (${label})`, {
    http: verify.status || '—',
    state: verifyJson?.token ? 'OK' : 'rechazado',
    detail: verifyJson?.token ? `estado=${verifyJson.status || '?'} · token sí` : short(verify.text, 50),
  });
  if (!verifyJson?.token) return;

  const playback = await ask(site, `${api}/playback`, {
    method: 'POST', headers: { ...embedHeaders, 'X-Captcha-Token': verifyJson.token },
    body: JSON.stringify({ fingerprint }),
  });
  let playbackJson = null;
  try { playbackJson = JSON.parse(playback.text); } catch { /* no es JSON */ }
  const seal = playbackJson?.playback;
  row(site, `playback (${label})`, {
    http: playback.status || '—',
    state: seal ? 'sellado' : 'sin-registro',
    detail: seal ? `${seal.algorithm || '?'} · versión=${seal.version || '?'} · partes=${(seal.key_parts || []).length} · caduca=${seal.expires_at || '?'}` : short(playback.text, 50),
  });
  if (!seal) return;

  const opened = await openSeal(seal).catch((err) => ({ error: String(err?.message || err).slice(0, 50) }));
  if (!opened.record) { row(site, `descifrado (${label})`, { state: 'falló', detail: opened.error || 'sin registro' }); return; }
  const list = opened.record.sources || [];
  row(site, `descifrado (${label})`, {
    state: list.length ? 'OK' : 'sin-fuentes',
    detail: list.length
      ? `${list.length} · ${list.slice(0, 3).map((s) => `${s.label || s.quality || '?'}@${hostOf(s.url || '')}`).join(' ')} · pistas=${(opened.record.tracks || []).length}`
      : short(JSON.stringify(opened.record), 50),
  });
  const best = list.find((s) => /\.m3u8/.test(String(s.url || ''))) || list[0];
  if (!best?.url) return;
  const master = await ask(site, best.url, { headers: { Accept: 'application/vnd.apple.mpegurl,*/*', Referer: watchPage } });
  const head = master.text.slice(0, 4000);
  const langs = [...new Set([...head.matchAll(/LANGUAGE="([^"]+)"/g)].map((m) => m[1]))];
  const names = [...new Set([...head.matchAll(/NAME="([^"]+)"/g)].map((m) => m[1]))];
  row(site, `lista (${label})`, {
    http: master.status || '—',
    state: head.includes('#EXTM3U') ? 'OK' : 'no-es-hls',
    detail: head.includes('#EXTM3U')
      ? `maestro · variantes=${(head.match(/#EXT-X-STREAM-INF/g) || []).length} · LANGUAGE=${langs.join('/') || '—'} · NAME=${names.join('/') || '—'}`
      : short(master.text, 40),
  });
  row(site, `coste total (${label})`, { state: 'medido', detail: `${requests.get(site) || 0} peticiones · ${solveMs} ms de prueba de trabajo` });
}

/* ------------------------------------------------------------------ *
 * 4. AnimeDrive desde workerd (¿bloqueo geográfico o de cabeceras?)
 * ------------------------------------------------------------------ */

async function probeAnimeDrive() {
  const site = 'animedrive';
  const base = 'https://animesdrive.cloud';
  const search = await ask(site, `${base}/?s=naruto`, { headers: { Referer: `${base}/` } });
  const links = [...new Set([...unescapeSlashes(search.text).matchAll(/href=["'](https?:\/\/animesdrive[^"']*\/animes?\/[a-z0-9-]+\/?)["']/gi)].map((m) => m[1]))];
  const title = links.find((u) => /dublado/.test(u)) || links[0];
  if (!title) { row(site, 'buscador', { http: search.status || '—', state: stateOf(search), detail: short(search.text, 40) }); return; }
  const page = await ask(site, title, { headers: { Referer: `${base}/` } });
  const eps = [...new Set([...unescapeSlashes(page.text).matchAll(/href=["'](https?:\/\/animesdrive[^"']*\/episodio\/[a-z0-9-]+\/?)["']/gi)].map((m) => m[1]))];
  const epUrl = eps[0];
  if (!epUrl) { row(site, 'ficha', { http: page.status || '—', state: 'sin-episodios', detail: `eps=${eps.length}` }); return; }
  const ep = await ask(site, epUrl, { headers: { Referer: title } });
  const servers = [...new Set([...unescapeSlashes(ep.text).matchAll(/data-source-name=["']([^"']*)["']/gi)].map((m) => m[1]))];
  const media = [...new Set([...unescapeSlashes(ep.text).matchAll(/https?:\/\/[^\s"'<]+?\.(?:m3u8|mp4)[^\s"'<]*/gi)].map((m) => m[0].replace(/&amp;/g, '&')))];
  row(site, 'episodio', {
    http: ep.status || '—',
    state: media.length ? 'OK' : 'sin-medio',
    detail: `servidores=${servers.join('/') || '—'} · medios=${media.map(hostOf).join(',') || '—'}`,
  });
  const target = media[0];
  if (!target) return;
  const res = await ask(site, target, {
    headers: {
      Accept: 'video/webm,video/ogg,video/*;q=0.9,*/*;q=0.5', Referer: epUrl, Origin: base,
      'Sec-Fetch-Dest': 'video', 'Sec-Fetch-Mode': 'no-cors', 'Sec-Fetch-Site': 'cross-site', Range: 'bytes=0-1',
    },
  });
  const video = res.status >= 200 && res.status < 300 && (/video|octet-stream/i.test(res.type) || res.text.length > 4000);
  row(site, `MP4 ${hostOf(target)}`, {
    http: res.status || '—',
    state: video ? 'OK' : 'rechazado',
    detail: `${res.type || res.error || '?'} · ${res.text.length}B${res.mitigated ? ` · cf-mitigated=${res.mitigated}` : ''} · ${video ? 'sirve vídeo desde workerd' : short(res.text, 40)}`,
  });
}

/* ------------------------------------------------------------------ *
 * Entrada
 * ------------------------------------------------------------------ */

export default {
  async fetch() {
    const started = Date.now();
    const tasks = [
      ['gates', probeGates],
      ['animesdigital', probeAnimesDigital],
      ['animedrive', probeAnimeDrive],
      ['pomfy-película', () => resolvePomfy('película', MOVIE.tmdb, 'filme')],
      ['pomfy-serie', () => resolvePomfy('serie', SERIES.tmdb, 'serie', SERIES.season, SERIES.episode)],
    ];
    for (const [name, fn] of tasks) {
      try { await fn(); } catch (err) { row(name, 'cadena', { state: 'error', detail: short(String(err?.message || err), 90) }); }
    }

    const md = [
      '# Candidatas PT-BR medidas desde workerd',
      '',
      `Ejecutado el ${new Date().toISOString()} en ${((Date.now() - started) / 1000).toFixed(1)} s con \`wrangler dev\` (runtime real del addon).`,
      'Diagnóstico independiente: este Worker no lo importa el punto de entrada de producción.',
      '',
      '| Fuente | Paso | HTTP | Resultado | Detalle |',
      '|---|---|---|---|---|',
      ...rows,
      '',
      '## Peticiones por fuente',
      '',
      '| Fuente | Peticiones |',
      '|---|---|',
      ...[...requests.entries()].sort((a, b) => b[1] - a[1]).map(([site, count]) => `| ${site} | ${count} |`),
      '',
      'Controles: Matrix (TMDB 603 / tt0133093), Breaking Bad 1x01 (TMDB 1396), anime «naruto».',
      'No se imprimen URLs firmadas, tokens, códigos ni soluciones de la prueba de trabajo.',
      '',
    ];
    return new Response(md.join('\n'), { headers: { 'content-type': 'text/markdown; charset=utf-8' } });
  },
};
