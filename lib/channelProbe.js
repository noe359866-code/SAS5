'use strict';

/**
 * Sonda de señales de TV en vivo: abre la cadena HLS completa
 * (maestra → variante → primer segmento de vídeo) y clasifica el resultado en
 * tres veredictos, nunca en dos:
 *
 *   alive    la cadena respondió y el segmento trae bytes de vídeo/audio
 *   dead     el servidor respondió y dijo que no existe (404/405/410/451, HTML
 *            en vez de manifiesto, playlist sin segmentos, segmento vacío) o
 *            el host ya no resuelve/acepta conexiones. Lleva `hard` para
 *            distinguir la evidencia dura de la blanda.
 *   unknown  no se puede concluir nada: timeout, 5xx, 429, 403, red caída,
 *            página de reto de Cloudflare, presupuesto agotado, host caído.
 *
 * La regla que hace seguro el descarte vive aquí y no en el script: **solo
 * `dead` es un veredicto de muerte, y `dead` exige confirmación**. Una segunda
 * sonda idéntica, tras una pausa, tiene que volver a decir lo mismo; si
 * discrepa (una ve la señal viva) el resultado baja a `unknown`. Es la misma
 * disciplina que ya usa el verificador de aportes (`lib/verificar.js`), donde
 * "ningún enlace se rechaza por una única lectura".
 *
 * Un 403 nunca es muerte: desde la IP de un datacenter suele ser un bloqueo
 * geográfico o de WAF que no afecta a quien ve el canal desde su casa. Por eso
 * se prueba con perfiles de cabecera (UA/referer declarados → genérico →
 * Origin+Referer del propio host) y, si sigue en 403, queda en `unknown`.
 *
 * Todo es inyectable (`fetchImpl`, `sleepImpl`, `deadline`) para poder probar
 * la cadena completa contra un servidor local sin tocar la red.
 */

const { isValidHlsManifest } = require('./liveChannelFilter');

const GENERIC_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const EMPTY = Buffer.alloc(0);

/** El servidor respondió y dijo «no existe»: evidencia dura. */
const HARD_DEAD_STATUS = new Set([404, 405, 410, 451]);
/** El servidor respondió y dijo «no autorizado»: evidencia blanda (la URL
 *  lleva credenciales y dejó de valer, pero un WAF también puede devolverlo). */
const SOFT_DEAD_STATUS = new Set([401]);
/** Bloqueos y límites: nunca son muerte. */
const BLOCKED_STATUS = new Set([403, 408, 425, 429]);

/** Páginas de reto/bloqueo servidas con 200: no prueban que el canal muriera. */
const CHALLENGE_RE = /just a moment|cf-browser-verification|attention required|access denied|cloudflare|ddos-guard|captcha|are you a robot|verifying you are human|unusual traffic|request blocked|forbidden/i;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** `ok` | `hard` | `soft` | `transient` a partir del código HTTP. */
function statusClass(status) {
  if (status === 200 || status === 206) return 'ok';
  if (HARD_DEAD_STATUS.has(status)) return 'hard';
  if (SOFT_DEAD_STATUS.has(status)) return 'soft';
  if (status === 0 || BLOCKED_STATUS.has(status) || status >= 500) return 'transient';
  // Cualquier otro código raro (400, 416, 451…) no permite concluir nada.
  return 'transient';
}

/**
 * Clasifica un error de red. `dead` marca si el error, por sí solo, es
 * evidencia de muerte (`hard`) o de muerte probable (`soft`); `null` significa
 * que no se puede concluir nada.
 */
function classifyError(err) {
  const name = err?.name || '';
  const code = err?.cause?.code || err?.code || '';
  if (name === 'AbortError' || name === 'TimeoutError'
      || code === 'UND_ERR_CONNECT_TIMEOUT' || code === 'ETIMEDOUT') {
    return { kind: 'timeout', dead: null };
  }
  if (code === 'ENOTFOUND') return { kind: 'dns', dead: 'soft' };
  if (code === 'EAI_AGAIN') return { kind: 'dns-temporal', dead: null };
  if (code === 'ECONNREFUSED') return { kind: 'rechazado', dead: 'soft' };
  if (/^(?:CERT_|ERR_TLS|DEPTH_ZERO_SELF_SIGNED|UNABLE_TO_VERIFY|SELF_SIGNED)/.test(code)) {
    return { kind: 'tls', dead: 'soft' };
  }
  if (code === 'ERR_INVALID_URL' || code === 'ERR_UNSUPPORTED_PROTOCOL') {
    return { kind: 'url-invalida', dead: 'hard' };
  }
  return { kind: 'red', dead: null };
}

/** Lee como máximo `maxBytes` y cancela el stream: no se queda colgado en
 *  flujos continuos ni retiene conexiones abiertas. */
async function readBounded(res, maxBytes) {
  const chunks = [];
  let total = 0;
  if (res.body && typeof res.body.getReader === 'function') {
    const reader = res.body.getReader();
    try {
      while (total < maxBytes) {
        const { done, value } = await reader.read();
        if (done || !value) break;
        chunks.push(Buffer.from(value));
        total += value.byteLength;
        if (total >= maxBytes) break;
      }
    } finally {
      await reader.cancel().catch(() => {});
    }
  } else if (typeof res.arrayBuffer === 'function') {
    chunks.push(Buffer.from(await res.arrayBuffer()).subarray(0, maxBytes));
  }
  return Buffer.concat(chunks).subarray(0, maxBytes);
}

/**
 * Petición con lectura acotada y timeout. Nunca lanza: devuelve `status: 0` y
 * `errorKind` cuando la red falla.
 */
async function fetchHead(url, {
  headers = {}, maxBytes = 16384, timeoutMs = 9000, useRange = false, fetchImpl = globalThis.fetch,
} = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const t0 = Date.now();
  try {
    const reqHeaders = { 'User-Agent': GENERIC_UA, Accept: '*/*', ...headers };
    if (useRange && !reqHeaders.Range) {
      reqHeaders.Range = `bytes=0-${Math.max(255, maxBytes - 1)}`;
    }
    const res = await fetchImpl(url, { redirect: 'follow', headers: reqHeaders, signal: controller.signal });
    const buf = await readBounded(res, maxBytes);
    return {
      status: res.status,
      finalUrl: res.url || url,
      contentType: res.headers?.get?.('content-type') || '',
      retryAfter: res.headers?.get?.('retry-after') || null,
      buf,
      ms: Date.now() - t0,
      errorKind: null,
    };
  } catch (err) {
    return {
      status: 0,
      finalUrl: url,
      contentType: '',
      retryAfter: null,
      buf: EMPTY,
      ms: Date.now() - t0,
      error: err,
      errorKind: classifyError(err),
    };
  } finally {
    clearTimeout(timer);
  }
}

/** ¿La respuesta es una página de reto/bloqueo (Cloudflare, WAF…)? */
function looksLikeChallenge(text, contentType = '') {
  const body = String(text || '');
  if (!/html/i.test(contentType) && !/^\s*<(?:!doctype|html|head|body)/i.test(body)) return false;
  return CHALLENGE_RE.test(body.slice(0, 4096));
}

/** ¿Los primeros bytes del segmento son vídeo/audio de verdad? */
function looksLikeVideoSegment(buf, { encrypted = false, contentType = '' } = {}) {
  if (!buf || buf.length < 64) return false;
  const headAscii = buf.subarray(0, 128).toString('latin1').replace(/^\uFEFF/, '').trimStart();
  if (/^(?:<!doctype\s+html|<html|<head|<body|<\?xml|\{"error"|#EXTM3U)/i.test(headAscii)) return false;
  // MPEG-TS: byte de sincronía 0x47 (en el offset 0 o con zancada de 188 bytes)
  if (buf[0] === 0x47) return true;
  for (let i = 0; i + 188 < Math.min(buf.length, 376); i++) {
    if (buf[i] === 0x47 && buf[i + 188] === 0x47) return true;
  }
  // fMP4 / MP4
  const boxWindow = buf.subarray(0, 32).toString('latin1');
  if (boxWindow.includes('ftyp') || boxWindow.includes('styp') || boxWindow.includes('moof') || boxWindow.includes('sidx')) {
    return true;
  }
  // Audio AAC ADTS / ID3
  if (headAscii.startsWith('ID3') || (buf[0] === 0xff && (buf[1] & 0xf0) === 0xf0)) return true;
  // Segmento cifrado con #EXT-X-KEY: los bytes son opacos, basta con que no
  // sean una página de error.
  if (encrypted && buf.length >= 128 && !/text\/html|application\/json/i.test(contentType)) return true;
  return false;
}

function resolveRef(ref, baseUrl) {
  try {
    return new URL(String(ref || '').trim(), baseUrl).toString();
  } catch {
    return null;
  }
}

/**
 * Variantes de una maestra, en el orden en que las declara, como URLs
 * absolutas. Se prueban en orden: la primera que sirve la cadena completa
 * basta, y si una cae se intenta la siguiente en vez de dar el canal por muerto.
 */
function parseVariants(text, baseUrl, max = 3) {
  const lines = String(text || '').split(/\r?\n/);
  const out = [];
  for (let i = 0; i < lines.length && out.length < max; i++) {
    if (!/^#EXT-X-STREAM-INF/i.test(lines[i].trim())) continue;
    for (let j = i + 1; j < lines.length; j++) {
      const line = lines[j].trim();
      if (!line || line.startsWith('#')) continue;
      const abs = resolveRef(line, baseUrl);
      if (abs) out.push(abs);
      break;
    }
  }
  return out;
}

/** Primer segmento de una playlist de medios (o el MAP/PART si no hay URI suelta). */
function firstSegmentRef(text) {
  const body = String(text || '');
  const encrypted = /#EXT-X-KEY:[^\n]*METHOD=(?!NONE)/i.test(body);
  const lines = body.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  let ref = lines.find((l) => !l.startsWith('#')) || '';
  if (!ref) ref = (/#EXT-X-MAP:[^\n]*URI="([^"]+)"/i.exec(body) || [])[1] || '';
  if (!ref) ref = (/#EXT-X-PART:[^\n]*URI="([^"]+)"/i.exec(body) || [])[1] || '';
  return { ref, encrypted };
}

/** Veredicto a partir de un código HTTP (o de un error de red). */
function classifyStatus(status, errorKind, stage) {
  if (status === 0) {
    if (errorKind?.dead === 'hard') {
      return { verdict: 'dead', hard: true, reason: `${stage}-${errorKind.kind}`, status };
    }
    if (errorKind?.dead === 'soft') {
      return { verdict: 'dead', hard: false, reason: `${stage}-${errorKind.kind}`, status };
    }
    return { verdict: 'unknown', reason: `${stage}-${errorKind?.kind || 'sin-respuesta'}`, status };
  }
  const cls = statusClass(status);
  if (cls === 'hard') return { verdict: 'dead', hard: true, reason: `${stage}-http-${status}`, status };
  if (cls === 'soft') return { verdict: 'dead', hard: false, reason: `${stage}-http-${status}`, status };
  return { verdict: 'unknown', reason: `${stage}-http-${status}`, status };
}

/** Veredicto del primer segmento: bytes de vídeo = vivo; vacío o HTML = muerto. */
function classifySegment(seg, { encrypted = false } = {}) {
  if (seg.status === 200 || seg.status === 206) {
    if (looksLikeVideoSegment(seg.buf, { encrypted, contentType: seg.contentType })) {
      return { verdict: 'alive', reason: 'ok', status: seg.status };
    }
    if (!seg.buf || seg.buf.length < 64) {
      return { verdict: 'dead', hard: true, reason: 'segmento-vacio', status: seg.status };
    }
    const head = seg.buf.subarray(0, 128).toString('utf8').trimStart();
    if (/^(?:<!doctype\s+html|<html|<head|<body|<\?xml|\{|#EXTM3U)/i.test(head)
        || /text\/html|application\/json/i.test(seg.contentType)) {
      return { verdict: 'dead', hard: true, reason: 'segmento-no-video', status: seg.status };
    }
    // Bytes que no se reconocen: puede ser un formato que la sonda no sabe
    // mirar (WebVTT, audio exótico…). No se descarta por eso.
    return { verdict: 'unknown', reason: 'segmento-no-reconocible', status: seg.status };
  }
  return classifyStatus(seg.status, seg.errorKind, 'segmento');
}

/**
 * Motivo por el que un cuerpo no es un manifiesto con entradas. Distingue
 * «esto no es HLS» (HTML, JSON, vacío) de «es HLS pero no anuncia nada».
 */
function manifestProblem(text, stage) {
  const body = String(text || '');
  if (!body.trim()) return `${stage}-vacia`;
  if (/#EXTM3U/i.test(body)) return stage === 'maestra' ? 'playlist-sin-segmentos' : `${stage}-vacia`;
  return `${stage}-no-hls`;
}

/** Perfiles de cabecera: declarados por la fuente → genérico. */
function buildProfiles(ua = '', ref = '') {
  const declared = {};
  if (ua) declared['User-Agent'] = ua;
  if (ref) declared.Referer = ref;
  const profiles = [];
  if (Object.keys(declared).length) profiles.push(declared);
  profiles.push({});
  return profiles;
}

/** Tercer perfil para hosts que exigen Origin+Referer propios (403 sin ellos). */
function originProfile(url, headers = {}) {
  try {
    const origin = new URL(url).origin;
    return { ...headers, Origin: origin, Referer: `${origin}/` };
  } catch {
    return null;
  }
}

/** Una pasada por la cadena completa con un perfil de cabecera. */
async function attemptChain(url, headers, { timeoutMs, maxVariants, fetchImpl }) {
  const t0 = Date.now();
  const done = (r) => ({ ...r, headers, ms: Date.now() - t0 });

  const master = await fetchHead(url, { headers, maxBytes: 32768, timeoutMs, useRange: false, fetchImpl });
  if (master.status !== 200 && master.status !== 206) {
    return done(classifyStatus(master.status, master.errorKind, 'maestra'));
  }
  const text = master.buf.toString('utf8');
  if (!isValidHlsManifest(text)) {
    if (looksLikeChallenge(text, master.contentType)) {
      return done({ verdict: 'unknown', reason: 'maestra-bloqueo-html', status: master.status });
    }
    return done({
      verdict: 'dead',
      hard: true,
      reason: manifestProblem(text, 'maestra'),
      status: master.status,
    });
  }

  let media = { text, finalUrl: master.finalUrl, status: master.status };
  const variants = parseVariants(text, master.finalUrl, maxVariants);
  if (variants.length) {
    const failures = [];
    let served = false;
    for (const variantUrl of variants) {
      const variant = await fetchHead(variantUrl, { headers, maxBytes: 32768, timeoutMs, useRange: false, fetchImpl });
      if (variant.status !== 200 && variant.status !== 206) {
        failures.push(classifyStatus(variant.status, variant.errorKind, 'variante'));
        continue;
      }
      const variantText = variant.buf.toString('utf8');
      if (!isValidHlsManifest(variantText)) {
        failures.push({
          verdict: 'dead', hard: true, reason: manifestProblem(variantText, 'variante'), status: variant.status,
        });
        continue;
      }
      media = { text: variantText, finalUrl: variant.finalUrl, status: variant.status };
      served = true;
      break;
    }
    if (!served) {
      // Si alguna variante quedó sin veredicto (bloqueo, timeout) no se puede
      // concluir nada: manda el `unknown` sobre el `dead`.
      const picked = failures.find((f) => f.verdict === 'unknown') || failures[0];
      return done(picked);
    }
  }

  const { ref, encrypted } = firstSegmentRef(media.text);
  if (!ref) return done({ verdict: 'dead', hard: true, reason: 'playlist-sin-segmentos', status: media.status });
  const segUrl = resolveRef(ref, media.finalUrl);
  if (!segUrl) return done({ verdict: 'dead', hard: true, reason: 'segmento-malformado', status: media.status });

  let seg = await fetchHead(segUrl, { headers, maxBytes: 2048, timeoutMs, useRange: true, fetchImpl });
  if (seg.status === 416) {
    // Algunos CDN responden 416 a un Range sobre un segmento diminuto.
    seg = await fetchHead(segUrl, { headers, maxBytes: 2048, timeoutMs, useRange: false, fetchImpl });
  }
  return done(classifySegment(seg, { encrypted }));
}

function finish(result, headers, t0, attempts) {
  return {
    verdict: result.verdict,
    reason: result.reason,
    status: result.status ?? 0,
    hard: Boolean(result.hard),
    confirmed: Boolean(result.confirmed),
    refUsed: headers?.Referer || '',
    uaUsed: headers?.['User-Agent'] || '',
    ms: Date.now() - t0,
    attempts,
  };
}

const UNKNOWN_BUDGET = {
  verdict: 'unknown', reason: 'presupuesto-agotado', status: 0, hard: false,
  confirmed: false, refUsed: '', uaUsed: '', ms: 0, attempts: 0,
};

/**
 * Verificación de cadena HLS completa con disciplina de fiabilidad:
 *
 *   1. Perfiles de cabecera (declarado → genérico → Origin+Referer si hubo 403).
 *   2. Reintento con espera cuando el fallo es transitorio (`unknown`).
 *   3. Confirmación: un veredicto `dead` exige una segunda sonda idéntica tras
 *      `confirmDelayMs`. Si la confirmación ve la señal viva o no da veredicto,
 *      el resultado baja a `unknown` y no se descarta nada.
 *
 * Nunca lanza. `deadline` (epoch ms) corta el trabajo: lo que no se alcanza a
 * mirar queda en `unknown`, nunca en `dead`.
 */
async function verifyHlsChain(url, opts = {}) {
  const {
    ua = '', ref = '', timeoutMs = 9000, maxVariants = 3, retries = 1,
    confirmDelayMs = 1500, retryBaseMs = 400, deadline = Infinity,
    fetchImpl, sleepImpl = sleep,
  } = opts;
  const t0 = Date.now();
  if (Date.now() >= deadline) return { ...UNKNOWN_BUDGET };

  const chainOpts = { timeoutMs, maxVariants, fetchImpl };
  const profiles = buildProfiles(ua, ref);
  let last = null;
  let attempts = 0;

  for (let i = 0; i < profiles.length; i++) {
    const headers = profiles[i];
    let result = await attemptChain(url, headers, chainOpts);
    attempts += 1;
    if (result.verdict === 'unknown' && retries > 0 && Date.now() < deadline) {
      await sleepImpl(retryBaseMs * (i + 1));
      result = await attemptChain(url, headers, chainOpts);
      attempts += 1;
    }
    if (result.verdict === 'alive') return finish(result, headers, t0, attempts);
    last = result;
    // Un 404 es un 404 con cualquier cabecera: no se gastan más perfiles.
    if (result.verdict === 'dead' && result.hard) break;
    if (result.status === 403 && !headers.Referer) {
      const extra = originProfile(url, headers);
      if (extra) profiles.push(extra);
    }
  }

  if (last.verdict === 'dead') {
    if (confirmDelayMs > 0) await sleepImpl(confirmDelayMs);
    if (Date.now() >= deadline) return { ...UNKNOWN_BUDGET, reason: 'confirmacion-sin-presupuesto', attempts };
    const confirm = await attemptChain(url, last.headers, chainOpts);
    attempts += 1;
    if (confirm.verdict === 'dead') {
      return finish({ ...confirm, confirmed: true }, last.headers, t0, attempts);
    }
    return finish({
      verdict: 'unknown',
      reason: `confirmacion-discrepante:${confirm.reason}`,
      status: confirm.status,
    }, last.headers, t0, attempts);
  }
  return finish(last, last.headers, t0, attempts);
}

/**
 * Sondeo ligero de una playlist (solo la maestra): lo que se puede permitir un
 * panel que limita conexiones, como iptvgo.cc. Devuelve los mismos veredictos
 * que `verifyHlsChain`, pero `alive` significa solo «la playlist responde con
 * un manifiesto HLS con entradas», no «el vídeo se ve».
 */
async function verifyPlaylist(url, opts = {}) {
  const {
    ua = '', ref = '', timeoutMs = 5000, maxBytes = 8192, retries = 1,
    confirmDelayMs = 0, retryBaseMs = 300, deadline = Infinity,
    fetchImpl, sleepImpl = sleep,
  } = opts;
  const t0 = Date.now();
  if (Date.now() >= deadline) return { ...UNKNOWN_BUDGET };

  const once = async (headers) => {
    const res = await fetchHead(url, { headers, maxBytes, timeoutMs, useRange: false, fetchImpl });
    if (res.status !== 200 && res.status !== 206) {
      return { ...classifyStatus(res.status, res.errorKind, 'playlist'), headers };
    }
    const text = res.buf.toString('utf8');
    if (isValidHlsManifest(text)) return { verdict: 'alive', reason: 'ok', status: res.status, headers };
    if (looksLikeChallenge(text, res.contentType)) {
      return { verdict: 'unknown', reason: 'playlist-bloqueo-html', status: res.status, headers };
    }
    return {
      verdict: 'dead',
      hard: true,
      reason: manifestProblem(text, 'playlist'),
      status: res.status,
      headers,
    };
  };

  const profiles = buildProfiles(ua, ref);
  let last = null;
  let attempts = 0;
  for (let i = 0; i < profiles.length; i++) {
    const headers = profiles[i];
    let result = await once(headers);
    attempts += 1;
    if (result.verdict === 'unknown' && retries > 0 && Date.now() < deadline) {
      await sleepImpl(retryBaseMs * (i + 1));
      result = await once(headers);
      attempts += 1;
    }
    if (result.verdict === 'alive') return finish(result, headers, t0, attempts);
    last = result;
    if (result.verdict === 'dead' && result.hard) break;
    if (result.status === 403 && !headers.Referer) {
      const extra = originProfile(url, headers);
      if (extra) profiles.push(extra);
    }
  }

  if (last.verdict === 'dead' && confirmDelayMs > 0) {
    await sleepImpl(confirmDelayMs);
    if (Date.now() >= deadline) return { ...UNKNOWN_BUDGET, reason: 'confirmacion-sin-presupuesto', attempts };
    const confirm = await once(last.headers);
    attempts += 1;
    if (confirm.verdict === 'dead') return finish({ ...confirm, confirmed: true }, last.headers, t0, attempts);
    return finish({
      verdict: 'unknown',
      reason: `confirmacion-discrepante:${confirm.reason}`,
      status: confirm.status,
    }, last.headers, t0, attempts);
  }
  return finish(last, last.headers, t0, attempts);
}

/** Mapa con concurrencia limitada; conserva el orden de entrada. */
async function mapLimit(items, limit, worker) {
  const results = new Array(items.length);
  let next = 0;
  const count = Math.max(1, Math.min(limit, items.length || 1));
  await Promise.all(Array.from({ length: count }, async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await worker(items[i], i);
    }
  }));
  return results;
}

function createSemaphore(max) {
  let active = 0;
  const queue = [];
  return {
    async acquire() {
      if (active < max) { active += 1; return; }
      await new Promise((resolve) => queue.push(resolve));
      active += 1;
    },
    release() {
      active -= 1;
      const next = queue.shift();
      if (next) next();
    },
  };
}

function hostOf(url) {
  try { return new URL(String(url)).host; } catch { return ''; }
}

/**
 * Freno por host: limita las peticiones simultáneas a un mismo host y abre el
 * circuito cuando las primeras sondas no dan ni una señal viva. Con el
 * circuito abierto no se insiste: lo que queda por mirar sale como `unknown`
 * (`host-caido`), que nunca descarta.
 */
class HostGate {
  constructor({ maxPerHost = 6, circuitMinProbes = 12 } = {}) {
    this.maxPerHost = maxPerHost;
    this.circuitMinProbes = circuitMinProbes;
    this.sems = new Map();
    this.stats = new Map();
  }

  statsFor(host) {
    let s = this.stats.get(host);
    if (!s) { s = { probes: 0, alive: 0, dead: 0, unknown: 0 }; this.stats.set(host, s); }
    return s;
  }

  isOpen(host) {
    const s = this.stats.get(host);
    return Boolean(s && s.probes >= this.circuitMinProbes && s.alive === 0);
  }

  record(host, verdict) {
    const s = this.statsFor(host);
    s.probes += 1;
    if (verdict === 'alive') s.alive += 1;
    else if (verdict === 'dead') s.dead += 1;
    else s.unknown += 1;
  }

  async run(url, fn) {
    const host = hostOf(url);
    if (!host) return fn();
    if (this.isOpen(host)) return { ...UNKNOWN_BUDGET, reason: 'host-caido' };
    let sem = this.sems.get(host);
    if (!sem) { sem = createSemaphore(this.maxPerHost); this.sems.set(host, sem); }
    await sem.acquire();
    try {
      if (this.isOpen(host)) return { ...UNKNOWN_BUDGET, reason: 'host-caido' };
      const result = await fn();
      this.record(host, result?.verdict);
      return result;
    } finally {
      sem.release();
    }
  }
}

module.exports = {
  GENERIC_UA,
  HARD_DEAD_STATUS,
  SOFT_DEAD_STATUS,
  BLOCKED_STATUS,
  UNKNOWN_BUDGET,
  statusClass,
  classifyError,
  classifyStatus,
  classifySegment,
  fetchHead,
  looksLikeChallenge,
  looksLikeVideoSegment,
  parseVariants,
  firstSegmentRef,
  buildProfiles,
  manifestProblem,
  verifyHlsChain,
  verifyPlaylist,
  mapLimit,
  createSemaphore,
  hostOf,
  HostGate,
};
