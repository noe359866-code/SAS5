'use strict';

/**
 * ultrapelishd.com — MovieMaster CMS ("Cinema" + `uph-member-watch` + Money Player).
 *
 * Arquitectura verificada con sondas en vivo (noviembre 2026):
 *   1. Protección anti-bot Imunify360 (`wsidchk`): desafío aritmético ligero
 *      en JS puro (sin `eval`) que entrega la cookie `wssplashchk` mediante
 *      `302 Found`, necesaria desde IPs de datacenter/Worker para consultar
 *      tanto HTML como `/api/*`.
 *   2. Buscador JSON rápido: `GET /api/suggest?q=<texto>` devuelve
 *      `{ titles: [{ title, url, year, type: "movie"|"series" }] }`.
 *   3. Verificación exacta de identidad: cada ficha y capítulo declara en
 *      `window.MMZ.t` el `id` numérico de TMDb y el tipo (`"movie"` | `"tv"`).
 *      Los capítulos siguen `/series/<slug>/season/<S>/episode/<E>`.
 *   4. Desbloqueo de sesión (`uph-member-watch`): con las cookies de miembro
 *      (`mm_member`, `mm_mk`, `mm_in=1`, `mmz_g_other=1`),
 *      `GET /api/uph-member-watch/<movie|episode>/<id>` hidrata los tokens
 *      `watch-source-*` y `watch-api-*` con su HTML real (`<iframe>`/`<video>`).
 *   5. Tres vías de extracción de medios directos:
 *      - Fuentes propias: `GET /api/play/<sourceId>` → `{ ok, hls, mp4 }`.
 *      - API cifrada MovieMaster (`api-encrypted.moviemaster.lat`):
 *        `GET /api/player-pass` → `GET /servers?tmdb=…&pass=…` →
 *        `GET /video?tmdb=…&noiframe=1&embed=<id>&r=1` → `{ url, type }`
 *        con audio etiquetado (`LAT`, `ESP`, `SUB`, `ENG`).
 *      - Visores externos en `<iframe>` (`vimeos.net`, `byse`, `mixdrop`,
 *        `mp4upload`, `okru`, `streamtape`, `videohel`).
 */

const { load } = require('cheerio');
const config = require('../config');
const requestScope = require('../requestScope');
const { timeoutError } = require('../http');
const { UA, extractEmbed } = require('../extractors');
const { isDirectMedia } = require('../directMedia');
const { mediaKind, normalizeMediaUrl } = require('../mediaParse');
const { titleScore, yearOf } = require('../providerTitles');
const { mediaOfEmbed, subDubOf, audioOf: vimeosAudioOf } = require('./pelisjuanita');

const BASE = 'https://ultrapelishd.com';
const PAPI = 'https://api-encrypted.moviemaster.lat';
const MAX_HTML = 2 * 1024 * 1024;
const CLEARANCE_TTL_MS = 20 * 60 * 1000;

const LANG_CODE_MAP = {
  lat: 'Latino',
  latino: 'Latino',
  latam: 'Latino',
  esp: 'Castellano',
  spa: 'Castellano',
  cas: 'Castellano',
  castellano: 'Castellano',
  espanol: 'Castellano',
  sub: 'Subtitulado',
  subs: 'Subtitulado',
  subtitulado: 'Subtitulado',
  vose: 'Subtitulado',
  eng: 'Inglés',
  en: 'Inglés',
  ingles: 'Inglés',
};

// Caché en memoria del pase `wssplashchk` de Imunify360 por origen (sin datos de usuario).
const clearanceByOrigin = new Map();

function resetClearanceCache() {
  clearanceByOrigin.clear();
}

function safeUrl(raw) {
  const u = new URL(raw);
  u.username = '';
  u.password = '';
  u.search = '';
  u.hash = '';
  return u.toString();
}

function normalizeAudioLabel(raw) {
  const clean = String(raw || '')
    .replace(/^lp-/, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
  if (!clean) return '';
  if (LANG_CODE_MAP[clean]) return LANG_CODE_MAP[clean];
  if (/\blat/.test(clean)) return 'Latino';
  if (/\b(?:cast|esp)/.test(clean)) return 'Castellano';
  if (/\bsub/.test(clean)) return 'Subtitulado';
  if (/\b(?:eng|ingl)/.test(clean)) return 'Inglés';
  return '';
}

function evalJsfuckNumber(expr) {
  const groups = [...String(expr || '').matchAll(/\(([^()]+)\)/g)].map((m) => m[1]);
  if (!groups.length) return NaN;
  const digits = groups.map((g) => {
    const ones = (g.match(/!\+\[\]|!!\[\]/g) || []).length;
    return String(ones);
  }).join('');
  return Number(digits);
}

/**
 * Resuelve en JS puro (sin `eval`) el splash aritmético `wsidchk` de Imunify360.
 * Devuelve `{ actionPath, params }` o `null` si el HTML no es un splash.
 */
function solveImunify360(html) {
  const text = String(html || '');
  if (!text.includes('wsidchk')) return null;

  const arrMatch = /var\s+[a-zA-Z0-9_$]+\s*=\s*\[((?:["'][^"']*["']\s*,?\s*)+)\]/.exec(text);
  const subMatch = /=\s*[a-zA-Z0-9_$]+\s*-\s*(0x[0-9a-fA-F]+|\d+)/.exec(text);
  if (!arrMatch || !subMatch) return null;

  const rawArr = [...arrMatch[1].matchAll(/["']([^"']*)["']/g)].map((m) => m[1]);
  if (!rawArr.length) return null;
  const baseOffset = Number(subMatch[1]);

  const aliasMaps = {};
  for (const m of text.matchAll(/var\s+([a-zA-Z0-9_$]+)\s*=\s*\{((?:[a-zA-Z0-9_$]+\s*:\s*(?:0x[0-9a-fA-F]+|\d+)\s*,?\s*)+)\}/g)) {
    const map = {};
    for (const kv of m[2].matchAll(/([a-zA-Z0-9_$]+)\s*:\s*(0x[0-9a-fA-F]+|\d+)/g)) {
      map[kv[1]] = Number(kv[2]);
    }
    aliasMaps[m[1]] = map;
  }

  const elseIdx = text.indexOf('}else ');
  const elseBlock = elseIdx >= 0 ? text.slice(elseIdx) : text;
  let passId = null;

  for (let shift = 0; shift < rawArr.length; shift++) {
    const cand = rawArr.slice(shift).concat(rawArr.slice(0, shift));
    const lookup = (ref) => {
      const token = ref.trim();
      if (/^(?:0x[0-9a-fA-F]+|\d+)$/.test(token)) return cand[Number(token) - baseOffset] ?? '';
      const dot = /^([a-zA-Z0-9_$]+)\.([a-zA-Z0-9_$]+)$/.exec(token);
      if (dot && aliasMaps[dot[1]] && aliasMaps[dot[1]][dot[2]] != null) {
        return cand[aliasMaps[dot[1]][dot[2]] - baseOffset] ?? '';
      }
      return '';
    };

    let hasDisplayNone = false;
    let candidateHex = null;
    for (const expr of elseBlock.matchAll(/=\s*((?:(?:[a-zA-Z0-9_$]+\([^)]+\)|["'][^"']*["'])\s*\+\s*)+(?:[a-zA-Z0-9_$]+\([^)]+\)|["'][^"']*["']))/g)) {
      let built = '';
      for (const part of expr[1].split('+').map((x) => x.trim())) {
        const lit = /^["']([^"']*)["']$/.exec(part);
        if (lit) {
          built += lit[1];
        } else {
          const call = /^[a-zA-Z0-9_$]+\(([^)]+)\)$/.exec(part);
          if (call) built += lookup(call[1]);
        }
      }
      if (built === 'display:none;') hasDisplayNone = true;
      if (/^[0-9a-f]{32}$/i.test(built)) candidateHex = built;
    }
    if (hasDisplayNone && candidateHex) {
      passId = candidateHex;
      break;
    }
  }

  // Respaldo si Imunify360 publica el `id` directamente en un `<input name="id" value="...">`.
  if (!passId) {
    passId = /name=["']id["'][^>]*value=["']([0-9a-f]{32})["']/i.exec(text)?.[1] || null;
  }
  if (!passId) return null;

  const nums = [...text.matchAll(/\+\(\([!+\[\]\s()]+\)\)/g)]
    .map((m) => evalJsfuckNumber(m[0]))
    .filter((n) => Number.isFinite(n));
  const actionPath = /["'](\/z[0-9a-f]{20,60})["']/i.exec(text)?.[1]
    || /<form[^>]+action=["'](\/z[0-9a-f]{20,60})["']/i.exec(text)?.[1];
  const pdata = /=\s*["'](https?%3A%2F%2F[^"']+)["']/i.exec(text)?.[1]
    || /name=["']pdata["'][^>]*value=["']([^"']+)["']/i.exec(text)?.[1];
  const ts = /\bname["'\]]*\s*=\s*["']ts["'][\s\S]{0,80}?=\s*["'](\d{9,12})["']/.exec(text)?.[1]
    || /["']ts["']\s*,\s*["'](\d{9,12})["']/.exec(text)?.[1]
    || /name=["']ts["'][^>]*value=["'](\d{9,12})["']/i.exec(text)?.[1];

  if (!actionPath || !pdata || !ts || nums.length < 2) return null;
  return {
    actionPath,
    params: {
      wsidchk: String(nums[0] + nums[1]),
      pdata,
      id: passId,
      ts,
      cttl: '0',
    },
  };
}

function splitSetCookieHeader(headers) {
  if (typeof headers?.getSetCookie === 'function') {
    const arr = headers.getSetCookie();
    if (Array.isArray(arr) && arr.length) return arr;
  }
  const single = headers?.get?.('set-cookie');
  if (!single) return [];
  return String(single).split(/,(?=\s*[a-zA-Z0-9_.-]+=)/);
}

function activeMemberCookieSets() {
  const list = Array.isArray(config.ultrapelishdCookieList) && config.ultrapelishdCookieList.length
    ? config.ultrapelishdCookieList
    : (config.ultrapelishdCookies && typeof config.ultrapelishdCookies === 'object' && Object.keys(config.ultrapelishdCookies).length
      ? [config.ultrapelishdCookies]
      : []);
  const scopedCookies = requestScope.ultrapelishdCookies();
  if (!scopedCookies || !Object.keys(scopedCookies).length) return list;
  return [{ ...(list[0] || {}), ...scopedCookies }, ...list.slice(1)];
}

function createSiteClient(baseOrigin, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  const origin = new URL(baseOrigin).origin;
  const jar = new Map();

  const cached = clearanceByOrigin.get(origin);
  if (cached && cached.expiresAt > Date.now() && cached.wssplashchk) {
    jar.set('wssplashchk', cached.wssplashchk);
  }
  const cookieSets = activeMemberCookieSets();
  let activeCookieIdx = 0;

  const applyMemberCookies = (cookiesObj) => {
    for (const k of ['mm_member', 'mm_mk', 'mm_in', 'mmz_g_other', 'mm_session']) {
      jar.delete(k);
    }
    for (const [k, v] of Object.entries(cookiesObj || {})) {
      if (k && v) jar.set(k, String(v));
    }
  };

  if (cookieSets.length) {
    applyMemberCookies(cookieSets[0]);
  }

  const absorbCookies = (headers) => {
    for (const raw of splitSetCookieHeader(headers)) {
      const first = String(raw || '').split(';')[0];
      const eq = first.indexOf('=');
      if (eq <= 0) continue;
      const k = first.slice(0, eq).trim();
      const v = first.slice(eq + 1).trim();
      if (!k || !v || v === 'deleted') continue;
      // No sobrescribir cookies de miembro configuradas explícitamente salvo wssplashchk/mm_session.
      if ((k === 'mm_member' || k === 'mm_mk') && jar.has(k)) continue;
      jar.set(k, v);
      if (k === 'wssplashchk') {
        clearanceByOrigin.set(origin, {
          wssplashchk: v,
          expiresAt: Date.now() + CLEARANCE_TTL_MS,
        });
      }
    }
  };

  const buildCookieHeader = (targetUrl) => {
    try {
      const u = new URL(targetUrl);
      if (u.origin !== origin) return '';
    } catch {
      return '';
    }
    return [...jar.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
  };

  const rawRequest = async (url, opts = {}) => {
    const remaining = deadline - Date.now();
    if (remaining <= 0) throw timeoutError(url, timeoutMs);
    const budget = requestScope.countSubrequest();
    if (budget.exceeded) {
      const err = new Error(`Presupuesto global de subpeticiones agotado (${budget.max}) al consultar ${safeUrl(url)}`);
      err.requestLimit = true;
      throw err;
    }

    const perCallMs = Math.min(remaining, opts.timeoutMs || remaining);
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, perCallMs);

    try {
      const cookie = opts.omitCookies ? '' : buildCookieHeader(url);
      const headers = {
        'User-Agent': UA,
        Accept: opts.accept || 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'es-MX,es;q=0.9,en;q=0.8',
        ...(cookie ? { Cookie: cookie } : {}),
        ...(opts.headers || {}),
      };
      const res = await fetch(url, {
        method: opts.method || 'GET',
        redirect: 'manual',
        headers,
        signal: controller.signal,
        ...(opts.body !== undefined ? { body: opts.body } : {}),
      });
      if (!opts.omitCookies && new URL(url).origin === origin) {
        absorbCookies(res.headers);
      }
      if ((res.headers.get('cf-mitigated') || '').toLowerCase() === 'challenge') {
        if (res.body) await res.body.cancel().catch(() => {});
        const err = new Error(`Challenge de Cloudflare al consultar ${safeUrl(url)}`);
        err.status = res.status;
        err.challenge = true;
        throw err;
      }
      const text = await res.text();
      if (opts.maxBytes && text.length > opts.maxBytes) {
        throw new Error(`Respuesta demasiado grande de ${safeUrl(url)}`);
      }
      return {
        status: res.status,
        ok: res.ok,
        location: res.headers.get('location') || '',
        text,
      };
    } catch (err) {
      if (timedOut) throw timeoutError(url, perCallMs);
      throw err;
    } finally {
      clearTimeout(timer);
    }
  };

  const fetchSite = async (url, opts = {}) => {
    let cur = url;
    let triedRootWarmup = false;

    for (let hop = 0; hop < 5; hop++) {
      const res = await rawRequest(cur, opts);

      if ([301, 302, 307, 308].includes(res.status) && res.location) {
        const next = new URL(res.location, cur);
        if (next.origin !== new URL(cur).origin) {
          const err = new Error(`HTTP ${res.status} al consultar ${safeUrl(cur)}`);
          err.status = res.status;
          err.location = res.location;
          throw err;
        }
        cur = next.href;
        continue;
      }

      const solved = solveImunify360(res.text);
      if (solved && new URL(cur).origin === origin) {
        const qs = new URLSearchParams(solved.params).toString();
        await rawRequest(`${origin}${solved.actionPath}?${qs}`, {
          headers: { Referer: cur },
        });
        continue;
      }

      // `/api/*` responde 403 desde datacenter hasta que se resuelve el splash HTML en `/`.
      if (res.status === 403 && !jar.has('wssplashchk') && !triedRootWarmup && new URL(cur).origin === origin) {
        triedRootWarmup = true;
        const rootRes = await rawRequest(`${origin}/`);
        const rootSolved = solveImunify360(rootRes.text);
        if (rootSolved) {
          const qs = new URLSearchParams(rootSolved.params).toString();
          await rawRequest(`${origin}${rootSolved.actionPath}?${qs}`, {
            headers: { Referer: `${origin}/` },
          });
          continue;
        }
      }

      return { ...res, finalUrl: cur };
    }
    return rawRequest(cur, opts);
  };

  return {
    deadline,
    remainingMs: () => Math.max(0, deadline - Date.now()),
    hasMemberSession: () => Boolean(jar.get('mm_member')),
    rotateMemberSession: () => {
      if (activeCookieIdx + 1 >= cookieSets.length) return false;
      activeCookieIdx += 1;
      applyMemberCookies(cookieSets[activeCookieIdx]);
      return Boolean(jar.get('mm_member'));
    },
    fetchSite,
    fetchExternalJson: async (url, opts = {}) => {
      const res = await rawRequest(url, {
        ...opts,
        omitCookies: true,
        accept: 'application/json',
      });
      let data = null;
      try { data = JSON.parse(res.text); } catch { data = null; }
      return { status: res.status, ok: res.ok, data };
    },
  };
}

/** Candidatos devueltos por `GET /api/suggest?q=<texto>`. */
function candidatesOfSuggest(payload, base = BASE) {
  const list = Array.isArray(payload?.titles) ? payload.titles : [];
  const out = [];
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    let url;
    try { url = new URL(String(item.url || ''), base); } catch { continue; }
    const isMovie = /^\/movie\/[^/]+\/?$/i.test(url.pathname);
    const isSeries = /^\/series\/[^/]+\/?$/i.test(url.pathname);
    if (!isMovie && !isSeries) continue;
    const kind = item.type === 'movie' || isMovie ? 'movie' : 'series';
    const title = String(item.title || '').trim();
    if (!title) continue;
    const path = url.pathname.replace(/\/+$/, '');
    if (out.some((x) => x.path === path)) continue;
    out.push({
      url: `${url.origin}${path}`,
      path,
      title,
      year: yearOf(item.year),
      kind,
    });
  }
  return out;
}

/** Respaldo sobre `GET /search?q=<texto>` HTML. */
function candidatesOfSearchHtml(html, base = BASE) {
  const $ = load(String(html || ''), { xml: { xmlMode: false, decodeEntities: true } });
  const out = [];
  for (const el of $('a.cd[href], a[href^="/movie/"], a[href^="/series/"]').toArray()) {
    const node = $(el);
    let url;
    try { url = new URL(node.attr('href') || '', base); } catch { continue; }
    const isMovie = /^\/movie\/[^/]+\/?$/i.test(url.pathname);
    const isSeries = /^\/series\/[^/]+\/?$/i.test(url.pathname);
    if (!isMovie && !isSeries) continue;
    const path = url.pathname.replace(/\/+$/, '');
    if (out.some((x) => x.path === path)) continue;
    const title = node.find('.cd-t').first().text().replace(/\s+/g, ' ').trim()
      || node.attr('title')
      || node.text().replace(/\s+/g, ' ').trim();
    if (!title) continue;
    const metaText = node.find('.cd-m').text();
    out.push({
      url: `${url.origin}${path}`,
      path,
      title,
      year: yearOf(metaText),
      kind: isMovie ? 'movie' : 'series',
    });
  }
  return out;
}

function rankCandidates(candidates, resolved) {
  if (!Array.isArray(candidates) || !resolved) return [];
  const wantedKind = resolved.mediaType === 'movie' ? 'movie' : 'series';
  const wantedTitles = [
    resolved.title,
    resolved.altTitle,
    ...(Array.isArray(resolved.aliases) ? resolved.aliases : []),
  ].map((v) => String(v || '').trim()).filter(Boolean);
  const wantedYear = yearOf(resolved.year);

  const scored = [];
  for (const item of candidates) {
    if (item.kind !== wantedKind) continue;
    const tScore = wantedTitles.length ? titleScore([item.title], wantedTitles) : 1;
    if (wantedTitles.length && tScore === 0) continue;
    let total = tScore * 10;
    if (wantedYear && item.year) {
      const diff = Math.abs(wantedYear - item.year);
      if (diff === 0) total += 4;
      else if (diff === 1) total += 2;
      else if (wantedKind === 'movie' && diff >= 3) total -= 5;
    }
    scored.push({ item, total });
  }
  scored.sort((a, b) => b.total - a.total);
  return scored.map((s) => s.item);
}

/** Lee `window.MMZ = { ..., t: { "id": <tmdbId>, "k": "movie"|"tv", "n": "..." } }`. */
function extractMmzMeta(html) {
  const source = String(html || '');
  const tJsonMatch = /window\.MMZ\s*=[\s\S]{0,600}?\bt\s*:\s*(\{"id"\s*:\s*\d+\s*,\s*"k"\s*:\s*"(?:movie|tv)"[\s\S]*?\})\s*\}/.exec(source)
    || /\bt\s*:\s*(\{"id"\s*:\s*\d+\s*,\s*"k"\s*:\s*"(?:movie|tv)"[^}]*\})/.exec(source);
  if (tJsonMatch) {
    try {
      const t = JSON.parse(tJsonMatch[1]);
      const id = Number(t?.id);
      if (Number.isSafeInteger(id) && id > 0) {
        return {
          tmdbId: id,
          kind: t.k === 'movie' ? 'movie' : 'series',
          title: String(t.n || '').trim() || null,
        };
      }
    } catch { /* probar expresión regular directa */ }
  }
  const regexMatch = /(?:"t"|\bt)\s*:\s*\{\s*"id"\s*:\s*(\d+)\s*,\s*"k"\s*:\s*"(movie|tv)"(?:\s*,\s*"n"\s*:\s*"((?:\\.|[^"\\])*)")?/.exec(source);
  if (!regexMatch) return null;
  return {
    tmdbId: Number(regexMatch[1]),
    kind: regexMatch[2] === 'movie' ? 'movie' : 'series',
    title: regexMatch[3] || null,
  };
}

/** Extrae la configuración `#mp-config`, el gate `[data-uph-watch]` y los botones `.srv` por idioma. */
function extractPlayerModel(html) {
  const $ = load(String(html || ''), { xml: { xmlMode: false, decodeEntities: true } });
  let mpConfig = {};
  const mpRaw = $('#mp-config').first().html();
  if (mpRaw) {
    try { mpConfig = JSON.parse(mpRaw); } catch { mpConfig = {}; }
  }

  const gateEl = $('[data-uph-watch]').first();
  const gateUrl = gateEl.length ? String(gateEl.attr('data-uph-watch') || '').trim() : '';

  const player = $('[data-player]').first();
  if (!player.length) {
    return {
      gateUrl,
      apiBase: String(mpConfig.api || '/api/play/'),
      papi: String(mpConfig.papi || PAPI).replace(/\/+$/, ''),
      passEndpoint: String(mpConfig.pass || '/api/player-pass'),
      hosts: Array.isArray(mpConfig.hosts) ? mpConfig.hosts : [],
      buttons: [],
    };
  }

  const panelAudio = new Map();
  for (const el of player.find('.dd-o.lng[data-panel]').toArray()) {
    const btn = $(el);
    const panelId = String(btn.attr('data-panel') || '').trim();
    if (!panelId) continue;
    const code = btn.find('.lng-c').first().text().trim();
    const labelText = btn.find('.dd-t').first().text().trim();
    const audio = normalizeAudioLabel(code) || normalizeAudioLabel(labelText) || normalizeAudioLabel(panelId);
    if (audio) panelAudio.set(panelId, audio);
  }

  const buttons = [];
  for (const panelEl of player.find('.dd-s[id]').toArray()) {
    const panel = $(panelEl);
    const panelId = String(panel.attr('id') || '').trim();
    const audioLabel = panelAudio.get(panelId) || normalizeAudioLabel(panelId) || 'Latino';

    for (const srvEl of panel.find('button.srv[data-embed], .dd-o.srv[data-embed]').toArray()) {
      const srv = $(srvEl);
      const embed = String(srv.attr('data-embed') || '').trim();
      if (!embed) continue;
      buttons.push({
        key: embed,
        embed,
        host: String(srv.attr('data-host') || '').trim(),
        sourceId: Number(srv.attr('data-source') || 0) || 0,
        kind: String(srv.attr('data-kind') || 'embed').trim(),
        quality: srv.find('.q').first().text().trim() || '',
        serverName: srv.find('.dd-t').first().text().trim() || '',
        audioLabel,
      });
    }
  }

  if (!buttons.length) {
    const facade = player.find('.facade[data-embed]').not('.trailer').first();
    if (facade.length) {
      const defaultAudio = [...panelAudio.values()][0] || 'Latino';
      buttons.push({
        key: String(facade.attr('data-embed') || '').trim(),
        embed: String(facade.attr('data-embed') || '').trim(),
        host: String(facade.attr('data-host') || '').trim(),
        sourceId: Number(facade.attr('data-source') || 0) || 0,
        kind: String(facade.attr('data-kind') || 'embed').trim(),
        quality: '',
        serverName: '',
        audioLabel: defaultAudio,
      });
    }
  }

  return {
    gateUrl,
    apiBase: String(mpConfig.api || '/api/play/'),
    papi: String(mpConfig.papi || PAPI).replace(/\/+$/, ''),
    passEndpoint: String(mpConfig.pass || '/api/player-pass'),
    hosts: Array.isArray(mpConfig.hosts) ? mpConfig.hosts : [],
    buttons,
  };
}

function isOpaqueWatchToken(embedValue) {
  return /^watch-(?:source|api)-[a-z0-9_-]+$/i.test(String(embedValue || '').trim());
}

/** Sustituye `watch-source-*` y `watch-api-*` por `{ html, host }` devueltos por `uph-member-watch`. */
function hydratePlayerSources(model, sources) {
  if (!model || !sources || typeof sources !== 'object') return false;
  let hydrated = 0;

  if (!model.buttons.length) {
    for (const [key, entry] of Object.entries(sources)) {
      const html = typeof entry === 'string' ? entry.trim() : String(entry?.html || '').trim();
      if (!html) continue;
      const srcMatch = /^watch-source-(\d+)$/i.exec(key);
      const langInHtml = /[?&]lang=([A-Za-z]+)/.exec(html)?.[1] || '';
      model.buttons.push({
        key,
        embed: html,
        host: String(entry?.host || '').trim(),
        sourceId: srcMatch ? Number(srcMatch[1]) : (Number(entry?.sourceId || entry?.id || 0) || 0),
        kind: 'embed',
        quality: String(entry?.quality || '').trim(),
        serverName: '',
        audioLabel: normalizeAudioLabel(entry?.lang || entry?.audio || langInHtml) || 'Latino',
      });
      hydrated += 1;
    }
    return hydrated > 0;
  }

  for (const btn of model.buttons) {
    if (!isOpaqueWatchToken(btn.embed)) {
      if (btn.embed.startsWith('<')) hydrated += 1;
      continue;
    }
    const entry = sources[btn.embed] || sources[btn.key];
    if (entry && typeof entry.html === 'string' && entry.html.trim()) {
      btn.embed = entry.html.trim();
      if (entry.host) btn.host = String(entry.host).trim();
      hydrated += 1;
    } else {
      btn.embed = '';
    }
  }
  return hydrated > 0;
}

/** Analiza el HTML de `data-embed` (`<video>` o `<iframe>`, incluyendo `apiRef` de MovieMaster). */
function parseEmbedHtml(embedHtml, papi = PAPI) {
  const raw = String(embedHtml || '').trim();
  if (!raw || !raw.startsWith('<')) return null;
  const $ = load(raw, { xml: { xmlMode: false, decodeEntities: true } });

  const video = $('video').first();
  if (video.length) {
    const src = video.attr('src') || video.find('source[src]').first().attr('src') || '';
    const subtitles = [];
    for (const tr of video.find('track[src]').toArray()) {
      const t = $(tr);
      const subUrl = t.attr('src');
      if (subUrl && /^https?:\/\//i.test(subUrl)) {
        subtitles.push({
          id: `uph-sub-${subtitles.length + 1}`,
          url: subUrl,
          lang: t.attr('srclang') || 'spa',
          label: t.attr('label') || 'Español',
        });
      }
    }
    return src ? { kind: 'video', src, subtitles } : null;
  }

  const iframe = $('iframe').first();
  if (!iframe.length) return null;
  const src = String(iframe.attr('src') || '').trim();
  const dataPass = String(iframe.attr('data-pass') || '').trim();
  if (!src) return null;
  if (/youtube(?:-nocookie)?\.com|youtu\.be/i.test(src)) return null;

  const cleanPapi = String(papi || PAPI).replace(/\/+$/, '');
  try {
    const u = new URL(src);
    const at = `${u.origin}${u.pathname}`;
    const prefix = `${cleanPapi}/embed/`;
    if (at.startsWith(prefix)) {
      const [type, tmdb, s, e] = at.slice(prefix.length).split('/');
      if (/^\d+$/.test(tmdb || '') && (type === 'movie' || (type === 'tv' && Number(s) > 0 && Number(e) > 0))) {
        const qs = `tmdb=${tmdb}&type=${type}${type === 'tv' ? `&season=${Number(s)}&episode=${Number(e)}` : ''}`;
        return {
          kind: 'papi',
          src,
          qs,
          type,
          tmdbId: Number(tmdb),
          season: type === 'tv' ? Number(s) : null,
          episode: type === 'tv' ? Number(e) : null,
          lang: String(u.searchParams.get('lang') || '').toUpperCase(),
          passUrl: dataPass,
        };
      }
    }
  } catch { /* seguir como iframe genérico */ }

  return { kind: 'iframe', src, passUrl: dataPass };
}

function episodeHrefFromSeriesHtml(html, base, season, episode) {
  const $ = load(String(html || ''), { xml: { xmlMode: false, decodeEntities: true } });
  const pattern = new RegExp(`/season/${Number(season)}/episode/${Number(episode)}(?:[/?#]|$)`, 'i');
  for (const el of $('a[href*="/episode/"]').toArray()) {
    const href = $(el).attr('href') || '';
    if (pattern.test(href)) {
      try { return new URL(href, base).href; } catch { /* ignorar */ }
    }
  }
  return null;
}

async function resolvePlayEndpoint(client, base, apiBase, btn, pageUrl, workTitle) {
  if (!(btn.sourceId > 0)) return [];
  const prefix = apiBase.endsWith('/') ? apiBase : `${apiBase}/`;
  const playUrl = new URL(`${prefix}${btn.sourceId}`, base).href;
  const res = await client.fetchSite(playUrl, {
    accept: 'application/json',
    headers: { Referer: pageUrl },
  });
  if (!res.ok) return [];
  let data = null;
  try { data = JSON.parse(res.text); } catch { return []; }
  if (!data?.ok) return [];

  const out = [];
  if (typeof data.hls === 'string' && isDirectMedia(data.hls)) {
    out.push({
      provider: 'ultrapelishd',
      playbackOrigin: base,
      title: workTitle,
      url: data.hls,
      quality: 'HLS',
      resolution: btn.quality || '1080p',
      audioLabel: btn.audioLabel || 'Latino',
    });
  }
  if (data.mp4 && typeof data.mp4 === 'object') {
    const entries = Object.entries(data.mp4)
      .sort((a, b) => (parseInt(b[0], 10) || 0) - (parseInt(a[0], 10) || 0));
    for (const [qualLabel, mp4Url] of entries) {
      if (typeof mp4Url !== 'string' || !isDirectMedia(mp4Url)) continue;
      out.push({
        provider: 'ultrapelishd',
        playbackOrigin: base,
        title: workTitle,
        url: mp4Url,
        quality: 'MP4',
        resolution: /\d{3,4}p/i.test(qualLabel) ? qualLabel : (btn.quality || '1080p'),
        audioLabel: btn.audioLabel || 'Latino',
      });
    }
  }
  return out;
}

async function resolvePassToken(client, base, passEndpoint, pageUrl, passCache) {
  const rel = String(passEndpoint || '').trim();
  if (!rel) return '';
  if (passCache.has(rel)) return passCache.get(rel);
  const passUrl = new URL(rel, base).href;
  const res = await client.fetchSite(passUrl, {
    accept: 'application/json',
    headers: { Referer: pageUrl },
  });
  let token = '';
  if (res.ok) {
    try {
      const parsed = JSON.parse(res.text);
      token = String(parsed?.pass || '').trim();
    } catch { token = ''; }
  }
  passCache.set(rel, token);
  return token;
}

async function resolveMovieMasterApi(client, base, model, papiRef, pageUrl, workTitle, passCache) {
  const papi = model.papi || PAPI;
  const passPath = papiRef.passUrl || model.passEndpoint;
  const pass = await resolvePassToken(client, base, passPath, pageUrl, passCache);

  const buildServersUrl = (p) => `${papi}/servers?${papiRef.qs}${p ? `&pass=${encodeURIComponent(p)}` : ''}`;
  const apiHeaders = { Origin: base, Referer: `${base}/` };

  let srvRes = await client.fetchExternalJson(buildServersUrl(pass), { headers: apiHeaders });
  if ((srvRes.status === 401 || srvRes.status === 403) && passPath) {
    const renewSep = passPath.includes('?') ? '&' : '?';
    const renewed = await resolvePassToken(client, base, `${passPath}${renewSep}renew=1`, pageUrl, passCache);
    if (renewed && renewed !== pass) {
      srvRes = await client.fetchExternalJson(buildServersUrl(renewed), { headers: apiHeaders });
    }
  }
  if (srvRes.ok && srvRes.data?.pendiente && !(srvRes.data?.servers?.length) && client.remainingMs() > 2200) {
    await new Promise((r) => setTimeout(r, 850));
    srvRes = await client.fetchExternalJson(buildServersUrl(pass), { headers: apiHeaders });
  }
  if (!srvRes.ok || !Array.isArray(srvRes.data?.servers)) return [];

  const validServers = srvRes.data.servers
    .map((s, idx) => ({ ...s, _order: idx }))
    .filter((s) => s && s.id && s.type !== 'iframe');

  validServers.sort((a, b) => (
    ((a.mode === 'proxy') - (b.mode === 'proxy'))
    || ((a.detras ? 1 : 0) - (b.detras ? 1 : 0))
    || (a._order - b._order)
  ));

  const perLang = new Map();
  const picked = [];
  for (const s of validServers) {
    if (picked.length >= 5 || requestScope.remainingSubrequests() <= 3) break;
    const langKey = String(s.lang || 'LAT').toUpperCase();
    const count = perLang.get(langKey) || 0;
    if (count >= 2) continue;
    perLang.set(langKey, count + 1);
    picked.push(s);
  }

  const resolvedVideos = await Promise.all(picked.map(async (srv) => {
    try {
      const videoUrl = `${papi}/video?${papiRef.qs}&noiframe=1&embed=${encodeURIComponent(srv.id)}&r=1`;
      const vRes = await client.fetchExternalJson(videoUrl, { headers: apiHeaders });
      if (!vRes.ok || !vRes.data?.url || vRes.data.type === 'iframe') return null;
      const mediaUrl = normalizeMediaUrl(vRes.data.url, papi) || String(vRes.data.url);
      if (!isDirectMedia(mediaUrl)) return null;
      const effectiveType = String(vRes.data.type || srv.type || '').toLowerCase();
      const isMp4 = effectiveType === 'mp4' || mediaKind(mediaUrl) === 'mp4';
      const audioLabel = normalizeAudioLabel(srv.lang) || normalizeAudioLabel(papiRef.lang) || 'Latino';
      let originHost = papi;
      try {
        const mu = new URL(mediaUrl);
        if (/(?:^|\.)moviemaster\.lat$/i.test(mu.hostname)) originHost = base;
      } catch { /* usar papi */ }
      return {
        provider: 'ultrapelishd',
        playbackOrigin: originHost,
        title: workTitle,
        url: mediaUrl,
        quality: isMp4 ? 'MP4' : 'HLS',
        resolution: '1080p',
        audioLabel,
      };
    } catch {
      return null;
    }
  }));

  return resolvedVideos.filter(Boolean);
}

async function resolveExternalIframe(client, base, parsed, btn, pageUrl, workTitle, passCache) {
  let iframeUrl = parsed.src;
  if (parsed.passUrl) {
    const pass = await resolvePassToken(client, base, parsed.passUrl, pageUrl, passCache);
    if (pass) {
      try {
        const u = new URL(iframeUrl);
        u.searchParams.set('pass', pass);
        iframeUrl = u.toString();
      } catch { /* conservar URL */ }
    }
  }

  let host = '';
  try { host = new URL(iframeUrl).hostname.toLowerCase(); } catch { return []; }

  if (/(?:^|\.)vimeos\.net$/i.test(host)) {
    try {
      const rem = client.remainingMs();
      if (rem <= 400) return [];
      const budget = requestScope.countSubrequest();
      if (budget.exceeded) return [];
      const htmlRes = await fetch(iframeUrl, {
        headers: { 'User-Agent': UA, Referer: pageUrl, Accept: 'text/html,*/*;q=0.8' },
        signal: AbortSignal.timeout(Math.min(rem, 4000)),
      });
      if (!htmlRes.ok) return [];
      const embedHtml = await htmlRes.text();
      const media = mediaOfEmbed(embedHtml);
      if (!media?.master || !isDirectMedia(media.master)) return [];
      const audio = vimeosAudioOf(subDubOf(embedHtml)) || btn.audioLabel || 'Latino';
      return [{
        provider: 'ultrapelishd',
        playbackOrigin: new URL(iframeUrl).origin,
        title: workTitle,
        url: media.master,
        quality: 'HLS',
        resolution: media.resolution || btn.quality || '1080p',
        audioLabel: audio,
        ...(media.expiresAt ? { expiresAt: media.expiresAt } : {}),
        subtitles: media.subtitles || [],
      }];
    } catch {
      return [];
    }
  }

  const rem = client.remainingMs();
  if (rem <= 500) return [];
  const extracted = await extractEmbed(iframeUrl, {
    provider: 'ultrapelishd',
    timeoutMs: Math.min(rem, 4500),
    referer: pageUrl,
  });
  if (!extracted?.ok || !Array.isArray(extracted.sources)) return [];
  return extracted.sources
    .filter((s) => s?.url && isDirectMedia(s.url))
    .map((s) => ({
      provider: 'ultrapelishd',
      playbackOrigin: (() => { try { return new URL(iframeUrl).origin; } catch { return base; } })(),
      title: workTitle,
      url: s.url,
      quality: s.kind === 'mp4' || mediaKind(s.url) === 'mp4' ? 'MP4' : 'HLS',
      resolution: s.label || btn.quality || null,
      audioLabel: btn.audioLabel || 'Latino',
      subtitles: extracted.subtitles || [],
    }));
}

async function searchUltraPelisHd(_query, resolved, queryTitle, timeoutMs = config.streamProviderTimeoutMs) {
  if (!resolved) return { skipped: 'identity-required' };
  if (queryTitle && resolved.title && queryTitle !== resolved.title) {
    return { skipped: 'alternative-already-checked' };
  }
  const isMovie = resolved.mediaType === 'movie';
  if (!isMovie && !(Number(resolved.season) > 0 && Number(resolved.episode) > 0)) {
    return { skipped: 'episode-required' };
  }

  const base = (config.ultrapelishdUrl || BASE).replace(/\/+$/, '');
  const client = createSiteClient(base, timeoutMs);
  if (!client.hasMemberSession() && Number.isFinite(requestScope.remainingSubrequests())) {
    return { hits: [], reason: 'login-required' };
  }

  const searchTerms = [...new Set(
    [resolved.title, resolved.altTitle, ...(Array.isArray(resolved.aliases) ? resolved.aliases : [])]
      .map((t) => String(t || '').trim())
      .filter((t) => t.length >= 2),
  )].slice(0, 2);

  if (!searchTerms.length) return { hits: [], reason: 'no-title' };

  const collected = [];
  for (const term of searchTerms) {
    const suggestUrl = `${base}/api/suggest?q=${encodeURIComponent(term)}`;
    const sugRes = await client.fetchSite(suggestUrl, {
      accept: 'application/json',
      headers: { Referer: `${base}/` },
      maxBytes: 256 * 1024,
    });
    if (sugRes.ok) {
      try {
        const parsed = JSON.parse(sugRes.text);
        for (const c of candidatesOfSuggest(parsed, base)) {
          if (!collected.some((x) => x.path === c.path)) collected.push(c);
        }
      } catch { /* respuesta no JSON */ }
    }
    if (rankCandidates(collected, resolved).length > 0) break;
  }

  if (!rankCandidates(collected, resolved).length && client.remainingMs() > 2500) {
    const searchUrl = `${base}/search?q=${encodeURIComponent(searchTerms[0])}`;
    const htmlRes = await client.fetchSite(searchUrl, {
      headers: { Referer: `${base}/` },
      maxBytes: MAX_HTML,
    });
    if (htmlRes.ok) {
      for (const c of candidatesOfSearchHtml(htmlRes.text, base)) {
        if (!collected.some((x) => x.path === c.path)) collected.push(c);
      }
    }
  }

  const ranked = rankCandidates(collected, resolved);
  if (!ranked.length) return { hits: [], reason: 'no-candidates' };

  let targetHtml = null;
  let targetUrl = null;

  for (const cand of ranked.slice(0, 2)) {
    if (client.remainingMs() <= 800) break;
    if (isMovie) {
      const pageRes = await client.fetchSite(cand.url, {
        headers: { Referer: `${base}/` },
        maxBytes: MAX_HTML,
      });
      if (!pageRes.ok) continue;
      const mmz = extractMmzMeta(pageRes.text);
      if (resolved.tmdbId && mmz?.tmdbId && mmz.tmdbId !== Number(resolved.tmdbId)) continue;
      targetHtml = pageRes.text;
      targetUrl = pageRes.finalUrl || cand.url;
      break;
    }

    const season = Number(resolved.season);
    const episode = Number(resolved.episode);
    const directEpUrl = `${cand.url}/season/${season}/episode/${episode}`;
    const epRes = await client.fetchSite(directEpUrl, {
      headers: { Referer: `${cand.url}` },
      maxBytes: MAX_HTML,
    });

    if (epRes.ok) {
      const mmz = extractMmzMeta(epRes.text);
      if (resolved.tmdbId && mmz?.tmdbId && mmz.tmdbId !== Number(resolved.tmdbId)) continue;
      targetHtml = epRes.text;
      targetUrl = epRes.finalUrl || directEpUrl;
      break;
    }

    if (epRes.status === 404 && client.remainingMs() > 1500) {
      const seriesRes = await client.fetchSite(cand.url, {
        headers: { Referer: `${base}/` },
        maxBytes: MAX_HTML,
      });
      if (!seriesRes.ok) continue;
      const mmz = extractMmzMeta(seriesRes.text);
      if (resolved.tmdbId && mmz?.tmdbId && mmz.tmdbId !== Number(resolved.tmdbId)) continue;
      const altEpHref = episodeHrefFromSeriesHtml(seriesRes.text, base, season, episode);
      if (altEpHref && altEpHref !== directEpUrl) {
        const altRes = await client.fetchSite(altEpHref, {
          headers: { Referer: cand.url },
          maxBytes: MAX_HTML,
        });
        if (altRes.ok) {
          targetHtml = altRes.text;
          targetUrl = altRes.finalUrl || altEpHref;
          break;
        }
      }
    }
  }

  if (!targetHtml || !targetUrl) return { hits: [], reason: 'not-found' };

  let model = extractPlayerModel(targetHtml);
  const needsUnlock = (!model.buttons.length && Boolean(model.gateUrl))
    || model.buttons.some((b) => isOpaqueWatchToken(b.embed));

  if (needsUnlock && model.gateUrl) {
    if (!client.hasMemberSession()) {
      const hasReadyButton = model.buttons.some((b) => !isOpaqueWatchToken(b.embed) && b.embed.startsWith('<'));
      if (!hasReadyButton) return { hits: [], reason: 'login-required' };
    } else {
      const gateFullUrl = new URL(model.gateUrl, base).href;
      let gateRes = await client.fetchSite(gateFullUrl, {
        accept: 'application/json',
        headers: { Referer: targetUrl },
        maxBytes: 512 * 1024,
      });
      while ((gateRes.status === 401 || !gateRes.ok) && client.rotateMemberSession()) {
        gateRes = await client.fetchSite(gateFullUrl, {
          accept: 'application/json',
          headers: { Referer: targetUrl },
          maxBytes: 512 * 1024,
        });
      }
      if (gateRes.status === 401 || !gateRes.ok) {
        return { hits: [], reason: 'login-required' };
      }
      let gateJson = null;
      try { gateJson = JSON.parse(gateRes.text); } catch { gateJson = null; }
      if (typeof gateJson?.html === 'string' && gateJson.html.includes('data-player')) {
        const parsedGateModel = extractPlayerModel(gateJson.html);
        if (parsedGateModel.buttons.length) {
          model = {
            ...model,
            ...parsedGateModel,
            apiBase: parsedGateModel.apiBase || model.apiBase,
            papi: parsedGateModel.papi || model.papi,
            passEndpoint: parsedGateModel.passEndpoint || model.passEndpoint,
          };
        }
      }
      if (gateJson?.sources && typeof gateJson.sources === 'object') {
        hydratePlayerSources(model, gateJson.sources);
      }
      if (!model.buttons.length) {
        return { hits: [], reason: 'sources-unavailable' };
      }
    }
  }

  if (!model.buttons.length) return { hits: [], reason: 'no-players' };

  const epSuffix = isMovie
    ? ''
    : ` S${String(resolved.season).padStart(2, '0')}E${String(resolved.episode).padStart(2, '0')}`;
  const workTitle = `${resolved.title || 'Título'}${epSuffix}`;

  const hits = [];
  const passCache = new Map();
  const handledPapiQs = new Set();
  let externalEmbedAttempts = 0;

  for (const btn of model.buttons) {
    if (client.remainingMs() <= 400 || requestScope.remainingSubrequests() <= 2) break;

    let resolvedFromOwnApi = false;
    if (btn.sourceId > 0 && client.hasMemberSession()) {
      const ownHits = await resolvePlayEndpoint(client, base, model.apiBase, btn, targetUrl, workTitle);
      if (ownHits.length) {
        hits.push(...ownHits);
        resolvedFromOwnApi = true;
      }
    }

    if (resolvedFromOwnApi || !btn.embed || isOpaqueWatchToken(btn.embed)) continue;

    const parsed = parseEmbedHtml(btn.embed, model.papi);
    if (!parsed) continue;

    if (parsed.kind === 'video') {
      const mediaUrl = normalizeMediaUrl(parsed.src, targetUrl) || parsed.src;
      if (isDirectMedia(mediaUrl)) {
        hits.push({
          provider: 'ultrapelishd',
          playbackOrigin: base,
          title: workTitle,
          url: mediaUrl,
          quality: mediaKind(mediaUrl) === 'mp4' ? 'MP4' : 'HLS',
          resolution: btn.quality || '1080p',
          audioLabel: btn.audioLabel || 'Latino',
          subtitles: parsed.subtitles || [],
        });
      }
      continue;
    }

    if (parsed.kind === 'papi') {
      if (handledPapiQs.has(parsed.qs)) continue;
      handledPapiQs.add(parsed.qs);
      const papiHits = await resolveMovieMasterApi(client, base, model, parsed, targetUrl, workTitle, passCache);
      hits.push(...papiHits);
      continue;
    }

    if (parsed.kind === 'iframe' && externalEmbedAttempts < 3) {
      externalEmbedAttempts += 1;
      const extHits = await resolveExternalIframe(client, base, parsed, btn, targetUrl, workTitle, passCache);
      hits.push(...extHits);
    }
  }

  return { hits, ...(hits.length ? {} : { reason: 'no-playable-streams' }) };
}

module.exports = {
  BASE,
  PAPI,
  solveImunify360,
  candidatesOfSuggest,
  candidatesOfSearchHtml,
  rankCandidates,
  extractMmzMeta,
  extractPlayerModel,
  hydratePlayerSources,
  parseEmbedHtml,
  resetClearanceCache,
  searchUltraPelisHd,
};
