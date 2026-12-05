'use strict';

/**
 * pomfy.my — API de embeds por TMDB ID en **portugués brasileño**.
 *
 * Es la fuente PT-BR con la forma que ya usa el addon: contesta por identificador
 * de TMDB (no por título), declara la calidad y el visor entrega un HLS firmado.
 * Estructura medida el 29-11-2026 desde workerd y desde el runner
 * (`.probe/br-worker.md`, `.probe/br-probe5.md`, `.probe/br-probe6.md`,
 * `.probe/br-probe7.md`):
 *
 *   fuentes   `GET https://pomfy.my/api/watch-sources?id=<tmdb>&tipo=filme`
 *             (serie: `&tipo=serie&temporada=<S>&episodio=<E>`) →
 *             `{ mode, sources: [{ kind, label, description, embedUrl, token }] }`.
 *             `kind` es `byse` (el que se resuelve aquí) o `flyfile`. Fuera del
 *             catálogo contesta 404 `{"error":"não encontrado"}`.
 *             Alcance medido: 9 de 10 películas y 7 de 10 series populares; los
 *             tres animes probados no están (404), así que es cine y serie.
 *   visor     `embedUrl` = `https://pomfy-cdn.shop/e/<código>`. Su API no sirve
 *             el registro sellado por GET (`/api/videos/<código>` → 404): exige
 *             el recorrido protegido de Byse, en `lib/bysePow.js`:
 *             `embed/captcha` → prueba de trabajo → `embed/captcha/verify` →
 *             `embed/playback` (con `X-Captcha-Token`).
 *   sello     `{ playback: { algorithm, iv, payload, key_parts[30], version,
 *             expires_at } }` → AES-256-GCM →
 *             `{ poster_url, generated_at, sources, tracks }` con
 *             `sources: [{ url, label, quality, mime_type, height, bitrate_kbps }]`.
 *             Caduca a los ~15 minutos, que es el `expiresAt` del enlace.
 *   medio     CDN de Sprint (`…sprintcdn.<dominio>/hls2/…/.urlset/master.m3u8?t=…`)
 *             que **responde sin `Referer` desde otra red**: maestro, variantes y
 *             primer trozo dieron 200 tanto desde workerd como desde el runner.
 *             El audio va declarado en el maestro (`#EXT-X-MEDIA … LANGUAGE="pt",
 *             NAME="Português"`), a veces junto a `la` (latino) o `en` (original).
 *
 * **Coste.** La prueba de trabajo es CPU pura: dificultad 16 en todas las
 * muestras, entre 4 621 y 202 873 intentos (43 ms y 1 758 ms). El Worker de
 * producción está en el plan Free de Cloudflare, cuyo techo son **10 ms de CPU**
 * por invocación (ver `docs/fuentes-retiradas.md`), así que esta fuente se
 * resuelve solo donde el presupuesto no está acotado: `requestScope` declara un
 * techo finito de subpeticiones únicamente en `worker.mjs`, y esa es la señal que
 * se usa aquí (el mismo criterio que `lib/sites/ultrapelishd.js`). En el Worker
 * devuelve `reason: 'pow-cpu-limit'` en vez de quemar el presupuesto de toda la
 * petición; en Node (Express/Vercel) y en las pruebas, resuelve.
 */

const config = require('../config');
const requestScope = require('../requestScope');
const { providerHttp, isNotFound, stopProvider } = require('../providerHttp');
const { UA, probeHls } = require('../extractors');
const { solvePow, viewerFingerprint, openPlaybackSeal, sealExpiresAt } = require('../bysePow');

const BASE = 'https://pomfy.my';
// Página de reproducción que el visor espera ver en `X-Embed-Referer`.
const SERIES_ORIGIN = 'https://api.pomfy.stream';
const HEADERS = {
  'User-Agent': UA,
  Accept: 'application/json,text/plain;q=0.9,*/*;q=0.8',
  'Accept-Language': 'pt-BR,pt;q=0.9',
};
/**
 * Techo de la prueba de trabajo. Con dificultad 16 la media es ~0,6 s, pero la
 * cola es larga (202 873 intentos = 1 758 ms medidos) y con 2 500 ms una de cada
 * cuatro obras se quedó sin enlace en la validación en vivo
 * (`.probe/sites-live.md`: `pow-budget {"difficulty":16}` en *Intensa-Mente 2*).
 * Se sube a 6 s, que sigue siendo la mitad del plazo del proveedor.
 */
const POW_BUDGET_MS = 6_000;
/** Fuentes del visor que se recorren antes de dar la búsqueda por cerrada. */
const MAX_EMBEDS = 2;

/** ¿Hay presupuesto de CPU sin acotar? Solo fuera del Worker (plan Free: 10 ms). */
const cpuUnbounded = () => !Number.isFinite(requestScope.remainingSubrequests());

/** URL de la API de fuentes por identificador de TMDB. */
function watchSourcesUrl(resolved) {
  const tmdbId = Number(resolved?.tmdbId);
  if (!Number.isSafeInteger(tmdbId) || tmdbId <= 0) return null;
  if (resolved.mediaType === 'movie') return `${BASE}/api/watch-sources?id=${tmdbId}&tipo=filme`;
  const season = Number(resolved?.season);
  const episode = Number(resolved?.episode);
  if (!(season > 0 && episode > 0)) return null;
  return `${BASE}/api/watch-sources?id=${tmdbId}&tipo=serie&temporada=${season}&episodio=${episode}`;
}

/** Página que el visor declara como origen de la reproducción. */
function watchPageUrl(resolved) {
  const tmdbId = Number(resolved?.tmdbId);
  return resolved.mediaType === 'movie'
    ? `${BASE}/assistir/${tmdbId}`
    : `${SERIES_ORIGIN}/serie/${tmdbId}/${Number(resolved.season)}/${Number(resolved.episode)}`;
}

/** Código del embed Byse (`/e/<código>`) y el origen de su API. */
function embedParts(embedUrl) {
  try {
    const url = new URL(embedUrl);
    const code = /^\/e\/([a-z0-9]{6,32})\/?$/i.exec(url.pathname)?.[1];
    return code ? { origin: url.origin, code } : null;
  } catch { return null; }
}

/** Cabeceras que el visor Byse pide para aceptar la petición. */
function embedHeaders(watchPage, origin, code) {
  return {
    ...HEADERS,
    'Content-Type': 'application/json',
    'X-Embed-Origin': new URL(watchPage).host,
    'X-Embed-Referer': watchPage,
    'X-Embed-Parent': `${origin}/e/${code}`,
  };
}

/** Fuentes del listado, con el visor Byse delante. */
function rankedSources(payload) {
  const list = Array.isArray(payload?.sources) ? payload.sources : [];
  return list
    .filter((entry) => entry && typeof entry.embedUrl === 'string' && embedParts(entry.embedUrl))
    .sort((a, b) => {
      const score = (entry) => (/byse/i.test(String(entry.kind || '')) ? 0 : 1);
      return score(a) - score(b);
    })
    .slice(0, MAX_EMBEDS);
}

/** Fuentes del sello, normalizadas: mayor altura delante, HLS como desempate. */
function sealedSources(record) {
  const raw = record?.sources;
  const list = Array.isArray(raw) ? raw : (raw && typeof raw === 'object' ? Object.values(raw) : []);
  return list
    .map((entry) => {
      const url = typeof entry === 'string' ? entry : String(entry?.url || entry?.file || entry?.src || entry?.hls || '');
      if (!/^https:\/\//.test(url)) return null;
      const height = Number(entry?.height) || Number(/(\d{3,4})p/.exec(String(entry?.label || ''))?.[1]) || 0;
      const isHls = /mpegurl|m3u8/i.test(`${entry?.mime_type || ''} ${url}`);
      return { url, height, isHls, label: String(entry?.label || ''), quality: String(entry?.quality || '') };
    })
    .filter(Boolean)
    .sort((a, b) => b.height - a.height || Number(b.isHls) - Number(a.isHls));
}

/** Pistas de subtítulos del sello, en la forma que publica el addon. */
function sealedSubtitles(record) {
  const raw = record?.tracks;
  const list = Array.isArray(raw) ? raw : [];
  const out = [];
  for (const track of list) {
    const url = String(track?.url || track?.file || track?.src || '');
    if (!/^https:\/\//.test(url)) continue;
    const language = String(track?.language || track?.lang || '').toLowerCase();
    const label = String(track?.label || '').trim();
    const lang = /^pt/.test(language) ? 'pt' : /^(es|spa)/.test(language) ? 'es' : /^en/.test(language) ? 'en' : 'und';
    if (String(track?.kind || '').toLowerCase() === 'thumbnails') continue;
    if (!out.some((entry) => entry.url === url)) out.push({ url, lang, title: label || 'Subtítulos' });
  }
  return out;
}

const PT_CODES = ['pt', 'pt-br', 'pt-pt', 'por', 'portuguese'];
const LAT_CODES = ['la', 'lat', 'es', 'es-419', 'es-mx', 'spa', 'spanish'];

/**
 * Etiqueta de audio a partir de las pistas que declara el maestro.
 *
 * El sello no trae idioma: solo el maestro lo dice (`LANGUAGE="pt"`). Se publica
 * «Dublado» cuando hay portugués, y «Dublado / Latino» cuando además hay una
 * pista en español latino (medido en Matrix: `LANGUAGE="pt",NAME="Português"` y
 * `LANGUAGE="la",NAME="Latine"` en el mismo maestro). Devuelve `null` si no hay
 * portugués, que es lo que hace que la fuente no se anuncie como PT-BR.
 */
function audioLabelOf(languages = []) {
  const codes = [...new Set((Array.isArray(languages) ? languages : []).map((code) => String(code || '').trim().toLowerCase()).filter(Boolean))];
  if (!codes.length) return null;
  if (!codes.some((code) => PT_CODES.includes(code))) return null;
  return codes.some((code) => LAT_CODES.includes(code)) ? 'Dublado / Latino' : 'Dublado';
}

/**
 * Recorrido protegido de un embed Byse: desafío → prueba de trabajo → verificación
 * → sello → registro descifrado. Nunca lanza por un fallo del visor: devuelve
 * `{ reason }` para que el proveedor lo anote, y solo repropaga los errores que
 * `stopProvider` marca como fin de búsqueda (plazo, 403, desafío de Cloudflare).
 */
async function openProtectedEmbed(http, source, watchPage, { powBudgetMs = POW_BUDGET_MS } = {}) {
  const parts = embedParts(source.embedUrl);
  if (!parts) return { reason: 'no-embed-code' };
  const { origin, code } = parts;
  const headers = embedHeaders(watchPage, origin, code);
  const api = `${origin}/api/videos/${code}/embed`;

  let challenge;
  try {
    challenge = await http.json(`${api}/captcha`, { method: 'POST', headers, body: '{}' });
  } catch (err) {
    if (stopProvider(err)) throw err;
    return { reason: isNotFound(err, api) ? 'no-players' : 'captcha-failed' };
  }
  const difficulty = Number(challenge?.pow_difficulty);
  const nonce = String(challenge?.pow_nonce || '');
  if (!nonce || !(difficulty > 0)) return { reason: 'no-challenge' };

  const solved = solvePow(`${nonce}:`, difficulty, { budgetMs: powBudgetMs });
  if (!solved) return { reason: 'pow-budget', notes: { difficulty } };

  const fingerprint = viewerFingerprint();
  let verify;
  try {
    verify = await http.json(`${api}/captcha/verify`, {
      method: 'POST', headers,
      body: JSON.stringify({ pow_token: challenge.pow_token, solution: solved.solution, fingerprint }),
    });
  } catch (err) {
    if (stopProvider(err)) throw err;
    return { reason: 'pow-rejected' };
  }
  if (!verify?.token) return { reason: 'pow-rejected', notes: { difficulty, tries: solved.tries } };

  let playback;
  try {
    playback = await http.json(`${api}/playback`, {
      method: 'POST', headers: { ...headers, 'X-Captcha-Token': String(verify.token) },
      body: JSON.stringify({ fingerprint }),
    });
  } catch (err) {
    if (stopProvider(err)) throw err;
    return { reason: 'no-seal' };
  }
  const seal = playback?.playback;
  if (!seal) return { reason: 'no-seal' };

  const record = await openPlaybackSeal(seal).catch(() => null);
  if (!record) return { reason: 'seal-unreadable', notes: { version: seal.version || null } };
  return { record, seal, tries: solved.tries, difficulty };
}

/**
 * Busca en Pomfy por identificador de TMDB y devuelve enlaces HLS con audio en
 * portugués comprobado en el maestro.
 */
async function searchPomfy(_query, resolved, queryTitle, timeoutMs = config.streamProviderTimeoutMs) {
  if (!resolved) return { skipped: 'identity-required' };
  if (queryTitle && resolved.title && queryTitle !== resolved.title) return { skipped: 'alternative-already-checked' };
  if (resolved.mediaType !== 'movie' && !(Number(resolved.season) > 0 && Number(resolved.episode) > 0)) {
    return { skipped: 'episode-required' };
  }
  const sourcesUrl = watchSourcesUrl(resolved);
  if (!sourcesUrl) return { hits: [], reason: 'no-tmdb-id' };
  // La prueba de trabajo no cabe en los 10 ms de CPU del plan Free del Worker.
  if (!cpuUnbounded()) return { hits: [], reason: 'pow-cpu-limit' };

  const http = providerHttp(timeoutMs, 8);
  const deadline = Date.now() + timeoutMs;
  const watchPage = watchPageUrl(resolved);

  let payload;
  try {
    payload = await http.json(sourcesUrl, { headers: HEADERS });
  } catch (err) {
    if (isNotFound(err, sourcesUrl)) return { hits: [], reason: 'no-match' };
    if (stopProvider(err)) throw err;
    return { hits: [], reason: 'fetch-error' };
  }

  const sources = rankedSources(payload);
  if (!sources.length) return { hits: [], reason: 'no-players' };

  const series = resolved.mediaType !== 'movie';
  const ep = series ? ` S${String(resolved.season).padStart(2, '0')}E${String(resolved.episode).padStart(2, '0')}` : '';
  const title = `${resolved.title || 'Pomfy'}${ep} Pomfy`;
  let last = null;

  for (const source of sources) {
    if (Date.now() + 250 >= deadline) break;
    const opened = await openProtectedEmbed(http, source, watchPage).catch((err) => {
      if (stopProvider(err)) throw err;
      return { reason: 'embed-failed' };
    });
    if (!opened?.record) { last = opened; continue; }

    const media = sealedSources(opened.record);
    if (!media.length) { last = { reason: 'no-source' }; continue; }
    const best = media[0];

    const remaining = deadline - Date.now();
    if (remaining <= 250) { last = { reason: 'hls-unverified' }; break; }

    // El audio y la resolución solo los declara el maestro: se lee (una petición)
    // antes de publicar, porque sin portugués comprobado la fuente no es PT-BR.
    let probed = null;
    try {
      probed = await probeHls(best.url, { timeoutMs: Math.max(500, Math.min(remaining, 6000)) });
    } catch { probed = null; }
    if (!probed?.ok) { last = { reason: 'hls-unverified' }; continue; }

    const audio = audioLabelOf(probed.audio);
    if (!audio) { last = { reason: 'audio-unverified', notes: { languages: probed.audio || [] } }; continue; }

    const expiresAt = sealExpiresAt(opened.seal);
    const subtitles = sealedSubtitles(opened.record);
    return {
      hits: [{
        provider: 'pomfy',
        playbackOrigin: BASE,
        title,
        url: best.url,
        quality: 'HLS',
        resolution: probed.resolution || (best.height ? `${best.height}p` : null),
        audioLabel: audio,
        ...(expiresAt ? { expiresAt: expiresAt * 1000 } : {}),
        ...(subtitles.length ? { subtitles } : {}),
      }],
      notes: { difficulty: opened.difficulty, tries: opened.tries, sealed: media.length, source: String(source.label || source.kind || '') },
    };
  }

  return { hits: [], reason: last?.reason || 'no-extractable-embed', ...(last?.notes ? { notes: last.notes } : {}) };
}

module.exports = {
  BASE,
  SERIES_ORIGIN,
  POW_BUDGET_MS,
  cpuUnbounded,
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
};
