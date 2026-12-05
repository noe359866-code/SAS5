'use strict';

/**
 * Sonda de señales de TV en vivo: abre la cadena HLS completa
 * (maestra → variante → primer segmento de vídeo) y clasifica el resultado en
 * tres veredictos, nunca en dos:
 *
 *   alive    la cadena respondió y el segmento trae bytes de vídeo/audio
 *            (incluye huella `segHash` para detectar bucles/placas wildcard)
 *   dead     el servidor respondió y dijo que no existe (404/405/410/451, HTML
 *            en vez de manifiesto, playlist sin segmentos, segmento vacío) o
 *            el host ya no resuelve/acepta conexiones. Lleva `hard` para
 *            distinguir la evidencia dura de la blanda.
 *   unknown  no se puede concluir nada: timeout, 5xx, 429, 403, red caída,
 *            página de reto de Cloudflare (`cf-mitigated` o HTML), presupuesto
 *            agotado, host caído.
 *
 * La regla que hace seguro el descarte vive aquí y no en el script: **solo
 * `dead` es un veredicto de muerte, y `dead` exige confirmación**. Una segunda
 * sonda idéntica, tras una pausa, tiene que volver a decir lo mismo; si
 * discrepa (una ve la señal viva) el resultado baja a `unknown`.
 *
 * Un 403 nunca es muerte: desde la IP de un datacenter suele ser un bloqueo
 * geográfico o de WAF que no afecta a quien ve el canal desde su casa. Por eso
 * se prueba con perfiles de cabecera (UA/referer declarados → genérico →
 * Origin+Referer del propio host) y, si sigue en 403, queda en `unknown`.
 *
 * Todo es inyectable (`fetchImpl`, `sleepImpl`, `deadline`) para poder probar
 * la cadena completa contra un servidor local sin tocar la red.
 */

const crypto = require('node:crypto');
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

/** Tope de espera al respetar la cabecera HTTP `Retry-After`. */
const MAX_RETRY_AFTER_MS = 5000;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** `ok` | `hard` | `soft` | `transient` a partir del código HTTP. */
function statusClass(status) {
  if (status === 200 || status === 206) return 'ok';
  if (HARD_DEAD_STATUS.has(status)) return 'hard';
  if (SOFT_DEAD_STATUS.has(status)) return 'soft';
  if (status === 0 || BLOCKED_STATUS.has(status) || status >= 500) return 'transient';
  // Cualquier otro código raro (400, 416…) no permite concluir nada.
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

/**
 * Interpreta la cabecera `Retry-After` (segundos o fecha HTTP). Devuelve ms
 * acotados a `[0, maxMs]` o `null` si falta o no es válida.
 */
function parseRetryAfterMs(header, nowMs = Date.now(), maxMs = MAX_RETRY_AFTER_MS) {
  if (header === null || header === undefined) return null;
  const raw = String(header).trim();
  if (!raw) return null;
  if (/^\d+(?:\.\d+)?$/.test(raw)) {
    const ms = Math.round(Number(raw) * 1000);
    return Number.isFinite(ms) ? Math.max(0, Math.min(maxMs, ms)) : null;
  }
  const at = Date.parse(raw);
  if (Number.isFinite(at)) {
    return Math.max(0, Math.min(maxMs, at - nowMs));
  }
  return null;
}

/**
 * Redacta credenciales de una URL para informes y logs, conservando el puerto
 * (`u.host`) para distinguir señales como `:8005` o `:2200`.
 */
function redactUrl(raw) {
  try {
    const u = new URL(String(raw || ''));
    const cleanPath = u.pathname.replace(/\/(live|free|movie|series)\/[^/]+\/[^/]+\//i, '/$1/<cred>/');
    return `${u.host}${cleanPath.slice(0, 56)}${u.search ? '?…' : ''}`;
  } catch {
    return String(raw || '').slice(0, 72);
  }
}

/** Huella corta (SHA-256 hex de 16 caracteres) de los primeros bytes del segmento. */
function segmentFingerprint(buf) {
  if (!buf || buf.length < 64) return '';
  return crypto.createHash('sha256').update(buf.subarray(0, 2048)).digest('hex').slice(0, 16);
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
 * Petición con lectura acotada y timeout (respetando `deadline` si viene dado).
 * Nunca lanza: devuelve `status: 0` y `errorKind` cuando la red falla.
 */
async function fetchHead(url, {
  headers = {}, maxBytes = 16384, timeoutMs = 9000, useRange = false,
  deadline = Infinity, fetchImpl = globalThis.fetch,
} = {}) {
  const remaining = Number.isFinite(deadline) ? deadline - Date.now() : timeoutMs;
  if (remaining <= 0) {
    return {
      status: 0, finalUrl: url, contentType: '', retryAfter: null, cfMitigated: '',
      buf: EMPTY, ms: 0, errorKind: { kind: 'presupuesto', dead: null }, budgetExceeded: true,
    };
  }
  const effectiveTimeout = Math.max(100, Math.min(timeoutMs, remaining));
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), effectiveTimeout);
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
      cfMitigated: res.headers?.get?.('cf-mitigated') || '',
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
      cfMitigated: '',
      buf: EMPTY,
      ms: Date.now() - t0,
      error: err,
      errorKind: classifyError(err),
    };
  } finally {
    clearTimeout(timer);
  }
}

/** ¿La respuesta es una página de reto/bloqueo (Cloudflare `cf-mitigated`, WAF…)? */
function looksLikeChallenge(text, contentType = '', cfMitigated = '') {
  if (/challenge/i.test(String(cfMitigated || ''))) return true;
  const body = String(text || '');
  if (!/html/i.test(contentType) && !/^\s*<(?:!doctype|html|head|body)/i.test(body)) return false;
  return CHALLENGE_RE.test(body.slice(0, 4096));
}

/** Identifica el formato de un segmento (`ts` | `fmp4` | `aac` | `encrypted` | `''`). */
function detectSegmentFormat(buf, { encrypted = false, contentType = '' } = {}) {
  if (!buf || buf.length < 64) return '';
  const headAscii = buf.subarray(0, 128).toString('latin1').replace(/^\uFEFF/, '').trimStart();
  if (/^(?:<!doctype\s+html|<html|<head|<body|<\?xml|\{"error"|#EXTM3U)/i.test(headAscii)) return '';
  // MPEG-TS: byte de sincronía 0x47 (en el offset 0 o con zancada de 188 bytes)
  if (buf[0] === 0x47) return 'ts';
  for (let i = 0; i + 188 < Math.min(buf.length, 376); i++) {
    if (buf[i] === 0x47 && buf[i + 188] === 0x47) return 'ts';
  }
  // fMP4 / MP4
  const boxWindow = buf.subarray(0, 32).toString('latin1');
  if (boxWindow.includes('ftyp') || boxWindow.includes('styp') || boxWindow.includes('moof') || boxWindow.includes('sidx')) {
    return 'fmp4';
  }
  // Audio AAC ADTS / ID3
  if (headAscii.startsWith('ID3') || (buf[0] === 0xff && (buf[1] & 0xf0) === 0xf0)) return 'aac';
  // Segmento cifrado con #EXT-X-KEY: los bytes son opacos, basta con que no
  // sean una página de error.
  if (encrypted && buf.length >= 128 && !/text\/html|application\/json/i.test(contentType)) return 'encrypted';
  return '';
}

/** ¿Los primeros bytes del segmento son vídeo/audio de verdad? */
function looksLikeVideoSegment(buf, opts = {}) {
  return Boolean(detectSegmentFormat(buf, opts));
}

/**
 * Comprobación estricta para flujos HTTP MPEG-TS continuos (sin `.m3u8`, p. ej.
 * `/play/aXXX` de Astra/Flussonic): exige al menos 3 paquetes consecutivos con
 * byte de sincronía `0x47` cada 188 bytes (o 2 si `Content-Type` es `video/mp2t`).
 */
function looksLikeDirectMpegTs(buf, contentType = '') {
  if (!buf || buf.length < 376) return false;
  if (/text\/(?:html|plain)|application\/(?:json|xml)/i.test(String(contentType || ''))) return false;
  const headAscii = buf.subarray(0, 64).toString('latin1').trimStart();
  if (/^(?:<!doctype|<html|<head|<body|<\?xml|\{|#EXTM3U)/i.test(headAscii)) return false;
  const isTsMime = /video\/mp2t/i.test(String(contentType || ''));
  const scanLimit = Math.min(buf.length - 189, 188);
  for (let i = 0; i <= scanLimit; i++) {
    if (buf[i] !== 0x47 || buf[i + 188] !== 0x47) continue;
    if (isTsMime) return true;
    if (i + 376 < buf.length && buf[i + 376] === 0x47) return true;
  }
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
 * absolutas (sin duplicados). Se prueban en orden: la primera cuya cadena
 * completa (variante + segmento) sirve basta.
 */
function parseVariants(text, baseUrl, max = 3) {
  const lines = String(text || '').split(/\r?\n/);
  const out = [];
  const seen = new Set();
  for (let i = 0; i < lines.length && out.length < max; i++) {
    if (!/^#EXT-X-STREAM-INF/i.test(lines[i].trim())) continue;
    for (let j = i + 1; j < lines.length; j++) {
      const line = lines[j].trim();
      if (!line || line.startsWith('#')) continue;
      const abs = resolveRef(line, baseUrl);
      if (abs && !seen.has(abs)) {
        seen.add(abs);
        out.push(abs);
      }
      break;
    }
  }
  return out;
}

/**
 * Primer y último segmento de una playlist de medios (o MAP/PART si no hay URI
 * suelta). En emisiones en vivo con ventana deslizante, el primer segmento
 * listado puede rotar y dar 404 justo al pedirlo: tener `last` evita falsos
 * muertos en ese caso.
 */
function segmentRefs(text) {
  const body = String(text || '');
  const encrypted = /#EXT-X-KEY:[^\n]*METHOD=(?!NONE)/i.test(body);
  const lines = body.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const uris = lines.filter((l) => !l.startsWith('#'));
  let first = uris[0] || '';
  let last = uris.length > 1 ? uris[uris.length - 1] : '';
  if (!first) first = (/#EXT-X-MAP:[^\n]*URI="([^"]+)"/i.exec(body) || [])[1] || '';
  if (!first) {
    const parts = [...body.matchAll(/#EXT-X-PART:[^\n]*URI="([^"]+)"/gi)].map((m) => m[1]);
    first = parts[0] || '';
    if (parts.length > 1) last = parts[parts.length - 1];
  }
  if (last === first) last = '';
  return { first, last, encrypted };
}

/** Primer segmento de una playlist de medios (compatibilidad). */
function firstSegmentRef(text) {
  const { first, encrypted } = segmentRefs(text);
  return { ref: first, encrypted };
}

/** Veredicto a partir de un código HTTP (o de un error de red). */
function classifyStatus(status, errorKind, stage, retryAfter = null) {
  if (status === 0) {
    if (errorKind?.kind === 'presupuesto') {
      return { verdict: 'unknown', reason: 'presupuesto-agotado', status: 0 };
    }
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
  return { verdict: 'unknown', reason: `${stage}-http-${status}`, status, retryAfter };
}

/** Veredicto del segmento: bytes de vídeo = vivo; reto = unknown; vacío/HTML = muerto. */
function classifySegment(seg, { encrypted = false } = {}) {
  if (seg.status === 200 || seg.status === 206) {
    const fmt = detectSegmentFormat(seg.buf, { encrypted, contentType: seg.contentType });
    if (fmt) {
      return {
        verdict: 'alive',
        reason: 'ok',
        status: seg.status,
        segFormat: fmt,
        segHash: segmentFingerprint(seg.buf),
        segUrl: seg.finalUrl || '',
      };
    }
    if (looksLikeChallenge(seg.buf.toString('utf8'), seg.contentType, seg.cfMitigated)) {
      return { verdict: 'unknown', reason: 'segmento-bloqueo-html', status: seg.status };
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
  return classifyStatus(seg.status, seg.errorKind, 'segmento', seg.retryAfter);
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

async function fetchSegmentChecked(segUrl, headers, { timeoutMs, deadline, fetchImpl, encrypted }) {
  let seg = await fetchHead(segUrl, { headers, maxBytes: 2048, timeoutMs, useRange: true, deadline, fetchImpl });
  if (seg.status === 416 && Date.now() < deadline) {
    // Algunos CDN responden 416 a un Range sobre un segmento diminuto.
    seg = await fetchHead(segUrl, { headers, maxBytes: 2048, timeoutMs, useRange: false, deadline, fetchImpl });
  }
  return classifySegment(seg, { encrypted });
}

async function probeMediaPlaylist(text, finalUrl, status, headers, opts) {
  const { first, last, encrypted } = segmentRefs(text);
  if (!first) return { verdict: 'dead', hard: true, reason: 'playlist-sin-segmentos', status };
  const firstUrl = resolveRef(first, finalUrl);
  if (!firstUrl) return { verdict: 'dead', hard: true, reason: 'segmento-malformado', status };

  const res = await fetchSegmentChecked(firstUrl, headers, { ...opts, encrypted });
  if (res.verdict === 'alive') return res;

  // En listas en vivo con ventana deslizante, el segmento #0 puede haber
  // caducado mientras se leía la playlist: si da 404/410 y hay un segmento más
  // reciente, se comprueba ese antes de dar el canal por fantasma.
  if ((res.status === 404 || res.status === 410) && last && Date.now() < opts.deadline) {
    const lastUrl = resolveRef(last, finalUrl);
    if (lastUrl && lastUrl !== firstUrl) {
      const retryLast = await fetchSegmentChecked(lastUrl, headers, { ...opts, encrypted });
      if (retryLast.verdict === 'alive' || retryLast.verdict === 'unknown') return retryLast;
    }
  }
  return res;
}

/** Una pasada por la cadena completa con un perfil de cabecera. */
async function attemptChain(url, headers, {
  timeoutMs, maxVariants, deadline = Infinity, allowDirectTs = false, fetchImpl,
}) {
  const t0 = Date.now();
  const done = (r) => ({ ...r, headers, ms: Date.now() - t0 });
  if (Date.now() >= deadline) return done({ verdict: 'unknown', reason: 'presupuesto-agotado', status: 0 });

  const master = await fetchHead(url, { headers, maxBytes: 32768, timeoutMs, useRange: false, deadline, fetchImpl });
  if (master.status !== 200 && master.status !== 206) {
    return done(classifyStatus(master.status, master.errorKind, 'maestra', master.retryAfter));
  }
  if (allowDirectTs && looksLikeDirectMpegTs(master.buf, master.contentType)) {
    return done({
      verdict: 'alive',
      reason: 'ok-mpegts',
      status: master.status,
      segFormat: 'mpegts',
      segHash: segmentFingerprint(master.buf),
      segUrl: master.finalUrl || url,
      variants: 0,
    });
  }
  const text = master.buf.toString('utf8');
  if (!isValidHlsManifest(text)) {
    if (looksLikeChallenge(text, master.contentType, master.cfMitigated)) {
      return done({ verdict: 'unknown', reason: 'maestra-bloqueo-html', status: master.status });
    }
    return done({
      verdict: 'dead',
      hard: true,
      reason: manifestProblem(text, 'maestra'),
      status: master.status,
    });
  }

  const variants = parseVariants(text, master.finalUrl, maxVariants);
  if (variants.length) {
    const failures = [];
    for (const variantUrl of variants) {
      if (Date.now() >= deadline) {
        failures.push({ verdict: 'unknown', reason: 'presupuesto-agotado', status: 0 });
        break;
      }
      const variant = await fetchHead(variantUrl, {
        headers, maxBytes: 32768, timeoutMs, useRange: false, deadline, fetchImpl,
      });
      if (variant.status !== 200 && variant.status !== 206) {
        failures.push(classifyStatus(variant.status, variant.errorKind, 'variante', variant.retryAfter));
        continue;
      }
      const variantText = variant.buf.toString('utf8');
      if (!isValidHlsManifest(variantText)) {
        if (looksLikeChallenge(variantText, variant.contentType, variant.cfMitigated)) {
          failures.push({ verdict: 'unknown', reason: 'variante-bloqueo-html', status: variant.status });
        } else {
          failures.push({
            verdict: 'dead', hard: true, reason: manifestProblem(variantText, 'variante'), status: variant.status,
          });
        }
        continue;
      }
      // Probamos también el segmento dentro del bucle: si la variante 1 tiene
      // playlist 200 pero su segmento falla, la variante 2 puede salvar el canal.
      const segResult = await probeMediaPlaylist(variantText, variant.finalUrl, variant.status, headers, {
        timeoutMs, deadline, fetchImpl,
      });
      if (segResult.verdict === 'alive') {
        return done({ ...segResult, variants: variants.length });
      }
      failures.push(segResult);
    }
    // Si alguna variante quedó sin veredicto (bloqueo, timeout) manda el `unknown`.
    const picked = failures.find((f) => f.verdict === 'unknown') || failures[0];
    return done(picked);
  }

  const segResult = await probeMediaPlaylist(text, master.finalUrl, master.status, headers, {
    timeoutMs, deadline, fetchImpl,
  });
  return done({ ...segResult, variants: 0 });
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
    segHash: result.segHash || '',
    segUrl: result.segUrl || '',
    segFormat: result.segFormat || '',
    variants: result.variants || 0,
    ms: Date.now() - t0,
    attempts,
  };
}

const UNKNOWN_BUDGET = {
  verdict: 'unknown', reason: 'presupuesto-agotado', status: 0, hard: false,
  confirmed: false, refUsed: '', uaUsed: '', segHash: '', segUrl: '',
  segFormat: '', variants: 0, ms: 0, attempts: 0,
};

async function waitBeforeRetry(retryAfter, fallbackMs, deadline, sleepImpl) {
  const parsed = parseRetryAfterMs(retryAfter);
  const desired = parsed !== null ? parsed : fallbackMs;
  const remaining = Number.isFinite(deadline) ? deadline - Date.now() : desired;
  const delay = Math.min(desired, Math.max(0, remaining));
  if (delay > 0) await sleepImpl(delay);
}

/**
 * Verificación de cadena HLS completa con disciplina de fiabilidad:
 *
 *   1. Perfiles de cabecera (declarado → genérico → Origin+Referer si hubo 403).
 *   2. Reintento con espera (respetando `Retry-After`) cuando el fallo es transitorio.
 *   3. Variantes en cascada (variante + segmento) y respaldo del último segmento
 *      ante 404 por ventana deslizante en directo.
 *   4. Confirmación: un veredicto `dead` exige una segunda sonda idéntica tras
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
    allowDirectTs = false, fetchImpl, sleepImpl = sleep,
  } = opts;
  const t0 = Date.now();
  if (Date.now() >= deadline) return { ...UNKNOWN_BUDGET };

  const chainOpts = { timeoutMs, maxVariants, deadline, allowDirectTs, fetchImpl };
  const profiles = buildProfiles(ua, ref);
  let last = null;
  let attempts = 0;

  for (let i = 0; i < profiles.length; i++) {
    if (Date.now() >= deadline) {
      return last ? finish(last, last.headers, t0, attempts) : { ...UNKNOWN_BUDGET, attempts };
    }
    const headers = profiles[i];
    let result = await attemptChain(url, headers, chainOpts);
    attempts += 1;
    let triesLeft = retries;
    let attemptIdx = i + 1;
    while (
      result.verdict === 'unknown'
      && result.reason !== 'presupuesto-agotado'
      && triesLeft > 0
      && Date.now() < deadline
    ) {
      await waitBeforeRetry(result.retryAfter, retryBaseMs * attemptIdx, deadline, sleepImpl);
      if (Date.now() >= deadline) break;
      result = await attemptChain(url, headers, chainOpts);
      attempts += 1;
      triesLeft -= 1;
      attemptIdx += 1;
    }
    if (result.verdict === 'alive') return finish(result, headers, t0, attempts);
    last = result;
    // Un 404 es un 404 con cualquier cabecera: no se gastan más perfiles.
    if (result.verdict === 'dead' && result.hard) break;
    if (result.status === 403 && !headers.Referer && !profiles.some((p) => p.Origin && p.Referer)) {
      const extra = originProfile(url, headers);
      if (extra) profiles.push(extra);
    }
  }

  if (last && last.verdict === 'dead') {
    if (confirmDelayMs > 0 && Date.now() < deadline) {
      const rem = Number.isFinite(deadline) ? deadline - Date.now() : confirmDelayMs;
      if (rem > 0) await sleepImpl(Math.min(confirmDelayMs, rem));
    }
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
  return last ? finish(last, last.headers, t0, attempts) : { ...UNKNOWN_BUDGET, attempts };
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
    confirmDelayMs = 0, confirm, retryBaseMs = 300, deadline = Infinity,
    fetchImpl, sleepImpl = sleep,
  } = opts;
  const shouldConfirm = confirm !== undefined ? Boolean(confirm) : confirmDelayMs > 0;
  const t0 = Date.now();
  if (Date.now() >= deadline) return { ...UNKNOWN_BUDGET };

  const once = async (headers) => {
    const res = await fetchHead(url, { headers, maxBytes, timeoutMs, useRange: false, deadline, fetchImpl });
    if (res.status !== 200 && res.status !== 206) {
      return { ...classifyStatus(res.status, res.errorKind, 'playlist', res.retryAfter), headers };
    }
    const text = res.buf.toString('utf8');
    if (isValidHlsManifest(text)) return { verdict: 'alive', reason: 'ok', status: res.status, headers };
    if (looksLikeChallenge(text, res.contentType, res.cfMitigated)) {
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
    if (Date.now() >= deadline) {
      return last ? finish(last, last.headers, t0, attempts) : { ...UNKNOWN_BUDGET, attempts };
    }
    const headers = profiles[i];
    let result = await once(headers);
    attempts += 1;
    let triesLeft = retries;
    let attemptIdx = i + 1;
    while (
      result.verdict === 'unknown'
      && result.reason !== 'presupuesto-agotado'
      && triesLeft > 0
      && Date.now() < deadline
    ) {
      await waitBeforeRetry(result.retryAfter, retryBaseMs * attemptIdx, deadline, sleepImpl);
      if (Date.now() >= deadline) break;
      result = await once(headers);
      attempts += 1;
      triesLeft -= 1;
      attemptIdx += 1;
    }
    if (result.verdict === 'alive') return finish(result, headers, t0, attempts);
    last = result;
    if (result.verdict === 'dead' && result.hard) break;
    if (result.status === 403 && !headers.Referer && !profiles.some((p) => p.Origin && p.Referer)) {
      const extra = originProfile(url, headers);
      if (extra) profiles.push(extra);
    }
  }

  if (last && last.verdict === 'dead' && shouldConfirm) {
    if (confirmDelayMs > 0 && Date.now() < deadline) {
      const rem = Number.isFinite(deadline) ? deadline - Date.now() : confirmDelayMs;
      if (rem > 0) await sleepImpl(Math.min(confirmDelayMs, rem));
    }
    if (Date.now() >= deadline) return { ...UNKNOWN_BUDGET, reason: 'confirmacion-sin-presupuesto', attempts };
    const confirmRes = await once(last.headers);
    attempts += 1;
    if (confirmRes.verdict === 'dead') {
      return finish({ ...confirmRes, confirmed: true }, last.headers, t0, attempts);
    }
    return finish({
      verdict: 'unknown',
      reason: `confirmacion-discrepante:${confirmRes.reason}`,
      status: confirmRes.status,
    }, last.headers, t0, attempts);
  }
  return last ? finish(last, last.headers, t0, attempts) : { ...UNKNOWN_BUDGET, attempts };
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

function isLoopbackHost(host) {
  const name = String(host || '').replace(/:\d+$/, '').toLowerCase();
  return name === 'localhost' || name === '127.0.0.1' || name === '[::1]' || name === '::1';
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
  MAX_RETRY_AFTER_MS,
  statusClass,
  classifyError,
  classifyStatus,
  classifySegment,
  parseRetryAfterMs,
  redactUrl,
  segmentFingerprint,
  detectSegmentFormat,
  looksLikeDirectMpegTs,
  fetchHead,
  looksLikeChallenge,
  looksLikeVideoSegment,
  parseVariants,
  segmentRefs,
  firstSegmentRef,
  buildProfiles,
  manifestProblem,
  verifyHlsChain,
  verifyPlaylist,
  mapLimit,
  createSemaphore,
  hostOf,
  isLoopbackHost,
  HostGate,
};
