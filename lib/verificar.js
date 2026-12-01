'use strict';

/**
 * Verificador de aportes: la pieza que decide si un enlace vive o muere.
 *
 * Sin esto la base se queda llena de filas `pending` y el addon no sirve nada,
 * porque el RLS solo expone `status = 'approved' and is_working = true`. Es el
 * trabajo que `supabase/comunidad.sql` dejó fuera a propósito: el SQL guarda y
 * cuenta, y comprobar enlaces es trabajo de un runtime con red.
 *
 * Corre **fuera del addon** (`scripts/verificar-aportes.mjs`, a mano o con cron)
 * porque necesita la clave secreta, que salta el RLS y nunca debe estar en el
 * Worker. Las reglas son las que documenta el SQL:
 *
 *   medio directo (.m3u8/.mp4) que responde → approved
 *   403 / 404 / 410 / timeout               → rejected, 'dead-embed'
 *   responde pero no hay medio dentro       → rejected, 'no-media'
 *   torrent sin semillas                    → rejected, 'no-seeds'
 *   hash que no son 40 hexadecimales        → rejected, 'bad-hash'
 *
 * Un visor sin extractor dedicado se intenta con `extractGeneric()`: se abre la
 * página y se busca el medio en el HTML. Así los anfitriones 'generic'
 * (Filemoon, Doodstream, Firestream y los demás) no hay que juzgarlos a priori:
 * decide lo que responda cada enlace.
 *
 * Fiabilidad del veredicto (lo importante de este archivo):
 *
 *   - «Vivo» cierra el aporte con una sola lectura.
 *   - Lo transitorio (5xx, 429, timeout, red caída, reto de Cloudflare) se
 *     reintenta `VERIFICAR_RETRIES` veces con espera exponencial y jitter,
 *     y si el anfitrión manda `Retry-After` se respeta (tope 8 s).
 *   - Cualquier veredicto de muerte (401/403/404/410/451, `no-media`,
 *     `no-seeds`) exige una **confirmación**: una segunda sonda idéntica tras
 *     `VERIFICAR_CONFIRM_DELAY_MS`. Si discrepa o no da veredicto, el aporte
 *     queda pendiente (`ok: null`) y no se anota nada: ningún enlace se
 *     rechaza por una única lectura.
 *   - Los reintentos y la confirmación van con cabeceras de navegador
 *     completas (`BROWSER_HEADERS`), que es lo que distingue a un Chrome real
 *     de un script tras un cortafuegos de datacenter.
 *   - Los rechazos deterministas que no dependen de la red (hash mal
 *     formado, `embed_url` ausente o no HTTP, fila sin id) no llevan
 *     confirmación: se rechazan a la primera, como siempre.
 *
 * `detail.attempts` deja constancia de cada sonda (intento, ms, resultado)
 * para poder auditar por qué un enlace se dio por bueno o por muerto.
 */
const config = require('./config');
const { isDirectMedia } = require('./directMedia');
// Se llama por el módulo (`extractors.extractEmbed`) y no por referencia suelta
// a propósito: así los tests pueden simular los extractores con `t.mock.method`.
const extractors = require('./extractors');
const { HTML_HEADERS } = extractors;

/** Motivos que admite `record_check()`; cualquier otro lo rechaza la base. */
const REASONS = ['dead-embed', 'no-media', 'no-seeds', 'bad-hash'];
/**
 * Estados que significan «el enlace está muerto», sin duda razonable.
 *
 * Todo lo demás que falle —un 429 por rate limit, un 5xx, un timeout, una caída
 * de red— es **transitorio**: no se anota nada y el aporte sigue pendiente para
 * el siguiente repaso. Rechazar de una sería tirar enlaces buenos porque el
 * anfitrión iba lento ese minuto, y un `pending` rechazado por
 * `record_check()` no vuelve a la cola solo.
 */
const DEAD_STATUS = new Set([401, 403, 404, 410, 451]);
/** Toda respuesta que no sea de muerte ni un «vivo» se reintenta (con espera,
 * y honorando `Retry-After` cuando venga); solo «vivo» corta el bucle sin más.
 */
/** Cabeceras de navegador para los reintentos HTTP: lo que distingue a un
 * Chrome real de un script a ojos de un cortafuegos de datacenter. */
const BROWSER_HEADERS = {
  'User-Agent': HTML_HEADERS['User-Agent'],
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
  'Accept-Language': 'es-MX,es;q=0.9,en;q=0.8',
  'Sec-Ch-Ua': '"Google Chrome";v="131", "Chromium";v="131", "Not_A Brand";v="24"',
  'Sec-Ch-Ua-Mobile': '?0',
  'Sec-Ch-Ua-Platform': '"Windows"',
  'Sec-Fetch-Dest': 'document',
  'Sec-Fetch-Mode': 'navigate',
  'Sec-Fetch-Site': 'none',
  'Sec-Fetch-User': '?1',
  'Upgrade-Insecure-Requests': '1',
};
const MAX_RETRY_AFTER_MS = 8000;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** `Retry-After` en milisegundos: número de segundos o fecha HTTP. */
function parseRetryAfter(value) {
  if (value === null || value === undefined) return null;
  const text = String(value).trim();
  if (!text) return null;
  const seconds = Number(text);
  if (Number.isFinite(seconds)) return Math.max(0, Math.min(MAX_RETRY_AFTER_MS, seconds * 1000));
  const at = Date.parse(text);
  if (!Number.isNaN(at)) return Math.max(0, Math.min(MAX_RETRY_AFTER_MS, at - Date.now()));
  return null;
}

/**
 * Espera antes del siguiente intento: `Retry-After` si el servidor lo dio (con
 * tope), y si no, exponencial con jitter. Sin jitter, dos aportes que fallan a
 * la vez vuelven a fallar a la vez.
 */
function backoffMs(attempt, retryAfterValue, opts = {}) {
  const ra = parseRetryAfter(retryAfterValue);
  if (ra !== null) return ra;
  const base = Math.min(5000, (opts.retryBaseMs ?? config.verificarRetryBaseMs) * 2 ** attempt);
  return Math.round(base * (0.75 + Math.random() * 0.5));
}

/**
 * Opciones de fiabilidad, normalizadas. Acepta la forma antigua
 * `probeDirect(url, 12000)` (un número es `timeoutMs`) y objetos de opciones.
 * Los ausentes caen a la configuración (`VERIFICAR_RETRIES`,
 * `VERIFICAR_CONFIRM_DELAY_MS`, `VERIFICAR_RETRY_BASE_MS`).
 */
function probeOptions(options) {
  const raw = typeof options === 'number'
    ? { timeoutMs: options }
    : (options && typeof options === 'object' ? options : {});
  const num = (value, fallback, min, max) => {
    if (value === undefined || value === null || value === '') return fallback;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? Math.max(min, Math.min(max, parsed)) : fallback;
  };
  return {
    timeoutMs: num(raw.timeoutMs, config.streamProviderTimeoutMs || 12000, 1000, 60000),
    retries: num(raw.retries, config.verificarRetries, 0, 5),
    confirmDelayMs: num(raw.confirmDelayMs, config.verificarConfirmDelayMs, 0, 60000),
    retryBaseMs: num(raw.retryBaseMs, config.verificarRetryBaseMs, 50, 10000),
  };
}

/** Resumen compacto de un intento, para `detail.attempts` (sin URLs ni cabeceras). */
function summarizeAttempt(attempt, ms, result) {
  const status = result?.detail?.status ?? null;
  const reason = result?.reason ?? null;
  return {
    attempt,
    ms: Math.max(0, Math.round(ms)),
    ok: result?.ok ?? null,
    ...(reason ? { reason } : {}),
    ...(status ? { status } : {}),
  };
}

const withAttempts = (result, attempts) => ({
  ...result,
  detail: { ...(result.detail || {}), attempts },
});

/**
 * Envuelve una sonda con la disciplina de fiabilidad acordada:
 *
 *   1. Reintentos (`retries`, por defecto 1): cada intento es una sonda
 *      completa; lo que no se resuelve se repite con espera exponencial y,
 *      cuando hay `Retry-After`, se respeta. «Vivo» corta el bucle.
 *   2. Confirmación: un veredicto de muerte (`ok: false`) exige una segunda
 *      sonda igual tras `confirmDelayMs`. Si la confirmación discrepa o no da
 *      veredicto, el aporte queda pendiente (`ok: null`) y no se anota nada;
 *      un enlace se rechaza solo cuando dos sondas independientes ven lo
 *      mismo. Un 401/403 sigue siendo motivo de rechazo, pero ya nunca por
 *      una única lectura.
 *
 * Nunca lanza: devuelve siempre el veredicto (o `ok: null`).
 */
async function probeWithReliability(probeFn, opts) {
  const attempts = [];
  let result = null;
  for (let attempt = 0; attempt <= opts.retries; attempt++) {
    if (attempt > 0) await sleep(backoffMs(attempt - 1, result?.retryAfter, opts));
    const started = Date.now();
    result = await probeFn(attempt);
    attempts.push(summarizeAttempt(attempt + 1, Date.now() - started, result));
    if (result.ok !== null) break; // vivo o muerto: a la confirmación (o listo)
  }
  if (result.ok === false) {
    if (opts.confirmDelayMs) await sleep(opts.confirmDelayMs);
    const started = Date.now();
    const confirm = await probeFn('confirm');
    attempts.push(summarizeAttempt('confirm', Date.now() - started, confirm));
    if (confirm.ok === true) {
      // Una sonda dice vivo y otra muerto: ningún rechazo con una discrepancia.
      return {
        ok: null, reason: null, kind: null,
        detail: {
          transient: true, discrepancy: true, attempts,
          note: 'dos sondas discrepan (una ve vivo el enlace): se deja pendiente',
        },
      };
    }
    if (confirm.ok !== false) {
      return {
        ok: null, reason: null, kind: null,
        detail: {
          transient: true, discrepancy: true, attempts,
          note: 'la confirmación no dio veredicto: se deja pendiente',
        },
      };
    }
    const { retryAfter, ...confirmVerdict } = confirm;
    return {
      ...confirmVerdict,
      detail: { ...(confirmVerdict.detail || {}), confirmed: true, attempts },
    };
  }
  const { retryAfter, ...verdict } = result;
  return withAttempts(verdict, attempts);
}

/** Un fallo del que no se puede concluir nada. */
function transitorio(detail) {
  return { ok: null, reason: null, kind: null, detail: { transient: true, ...detail } };
}

/** ¿Está configurado el verificador? Hace falta la clave secreta, no la pública. */
function configured() {
  return Boolean(config.supabaseUrl && config.supabaseSecretKey);
}

function postgrest(pathname, key) {
  const base = String(config.supabaseUrl || '').replace(/\/+$/, '');
  return {
    url: `${base}${pathname}`,
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      Accept: 'application/json',
    },
  };
}

/**
 * Cola de trabajo. `pending_queue` y `recheck_queue` son vistas con
 * `security_invoker`, así que quien consulta tiene que ver las tablas: la clave
 * secreta puede, la pública no (y no debe).
 */
async function fetchQueue(kind = 'pending', { limit = 20, timeoutMs = 15000 } = {}) {
  const view = kind === 'recheck' ? 'recheck_queue' : 'pending_queue';
  const { url, headers } = postgrest(`/rest/v1/${view}?limit=${Math.max(1, limit | 0)}`, config.supabaseSecretKey);
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(timeoutMs) });
  if (!response.ok) {
    const body = await response.text().catch(() => '');
    throw new Error(`${view} → HTTP ${response.status}${body ? `: ${body.slice(0, 200)}` : ''}`);
  }
  const rows = await response.json();
  if (!Array.isArray(rows)) return [];
  // La cola de pendientes trae todo el aporte; la de revisión solo lo justo.
  return rows.filter((row) => row && Number(row.id) > 0);
}

/** Una fila de `video_host_links` a partir de un id suelto. */
async function fetchRow(id, { timeoutMs = 15000 } = {}) {
  const { url, headers } = postgrest(
    `/rest/v1/video_host_links?id=eq.${encodeURIComponent(id)}&select=*`,
    config.supabaseSecretKey,
  );
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(timeoutMs) });
  if (!response.ok) throw new Error(`video_host_links → HTTP ${response.status}`);
  const rows = await response.json();
  return Array.isArray(rows) ? rows[0] || null : null;
}

/** `record_check()` con la clave secreta. Devuelve lo que diga la función. */
async function recordCheck(id, { ok, reason = null, kind = null, detail = null, timeoutMs = 15000 } = {}) {
  const { url, headers } = postgrest('/rest/v1/rpc/record_check', config.supabaseSecretKey);
  const response = await fetch(url, {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      p_link_id: Number(id),
      p_ok: Boolean(ok),
      p_reason: reason,
      p_kind: kind,
      p_detail: detail,
      p_checked_by: null,
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(`record_check(${id}) → HTTP ${response.status}: ${body?.message || ''}`.trim());
  }
  return body;
}

/** Lo que trae `content-range` en una respuesta con `Prefer: count=exact`. */
function parseCount(contentRange) {
  const match = /\/(\d+)\s*$/.exec(String(contentRange || ''));
  return match ? Number(match[1]) : null;
}

/**
 * Borra los descartados por el bot: `status='rejected' and moderated_kind='bot'`.
 *
 * Los rechazos hechos a mano por un moderador (`moderated_kind='human'`) se
 * conservan siempre: son la trazabilidad de una decisión consciente. El
 * historial de comprobaciones (`link_checks`) cae en cascada por la FK
 * `link_checks_link_fkey ... on delete cascade`, así que no hace falta borrarlo
 * aparte. Lo que se pierde es el recuento de «rechazados» en `contributor_stats`
 * y la posibilidad de revivir la fila con `record_check(id, ok)`: es lo que se
 * pidió, y por eso solo alcanza a lo que rechazó el bot.
 *
 * Con `dryRun: true` no borra nada: cuenta lo que caería y lo informa.
 */
async function pruneRejected({ dryRun = false, timeoutMs = 15000 } = {}) {
  if (!configured()) {
    throw new Error('Faltan SUPABASE_URL y la clave secreta (SUPABASE_SECRET_KEY o SUPABASE_SERVICE_ROLE_KEY).');
  }
  const filter = 'status=eq.rejected&moderated_kind=eq.bot';
  const signal = AbortSignal.timeout(Math.max(1000, timeoutMs));

  // Conteo previo: sirve para el dry-run y para informar del ANTES.
  const countTarget = postgrest(`/rest/v1/video_host_links?${filter}&select=id`, config.supabaseSecretKey);
  const head = await fetch(countTarget.url, {
    method: 'HEAD',
    headers: { ...countTarget.headers, Prefer: 'count=exact' },
    signal,
  });
  if (!head.ok) throw new Error(`video_host_links (conteo) → HTTP ${head.status}`);
  const antes = parseCount(head.headers?.get?.('content-range'));
  if (dryRun) return { dryRun: true, antes, deleted: 0 };

  const del = postgrest(`/rest/v1/video_host_links?${filter}`, config.supabaseSecretKey);
  const response = await fetch(del.url, {
    method: 'DELETE',
    headers: { ...del.headers, Prefer: 'count=exact' },
    signal,
  });
  if (!response.ok) {
    const body = await response.text().catch(() => '');
    throw new Error(`DELETE video_host_links → HTTP ${response.status}${body ? `: ${body.slice(0, 200)}` : ''}`);
  }
  const deleted = parseCount(response.headers?.get?.('content-range'));
  // Si PostgREST no devuelve el recuento en la cabecera, lo coherente es
  // reportar lo que había: el DELETE cubre exactamente el mismo filtro.
  return { dryRun: false, antes, deleted: deleted ?? antes ?? 0 };
}

/** Semillas de un torrent, si algún tracker es HTTP y responde al scrape. */
async function scrapeSeeds(infoHash, trackers, timeoutMs = 8000) {
  const httpTrackers = (Array.isArray(trackers) ? trackers : [])
    .filter((tracker) => typeof tracker === 'string' && /^https?:\/\//i.test(tracker));
  if (!httpTrackers.length) return { seeds: null, reason: 'no-http-tracker' };

  // El scrape pide el hash en crudo, 20 bytes escapados byte a byte.
  const bytes = Buffer.from(infoHash, 'hex');
  const raw = [...bytes].map((b) => `%${b.toString(16).padStart(2, '0').toUpperCase()}`).join('');
  for (const tracker of httpTrackers.slice(0, 3)) {
    const sep = tracker.includes('?') ? '&' : '?';
    try {
      const response = await fetch(`${tracker}${sep}info_hash=${raw}&compact=1&numwant=0`, {
        headers: { 'User-Agent': HTML_HEADERS['User-Agent'] },
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!response.ok) continue;
      const body = Buffer.from(await response.arrayBuffer());
      // Respuesta bencode: `complete` son las semillas; `incomplete` los que
      // están a medias. Se lee con una expresión, sin parser de bencode.
      const complete = /8:completei(\d+)e/.exec(body.toString('latin1'));
      const incomplete = /10:incompletei(\d+)e/.exec(body.toString('latin1'));
      if (complete || incomplete) {
        return {
          seeds: Number(complete?.[1] ?? 0),
          leechers: Number(incomplete?.[1] ?? 0),
          tracker,
        };
      }
    } catch {
      // Tracker caído o lento: se prueba el siguiente.
    }
  }
  return { seeds: null, reason: 'scrape-failed' };
}

/**
 * Clasifica el `reason` que devuelve un extractor o el escáner genérico
 * cuando no pudo sacar fuentes:
 *
 *   http-4xx/5xx  → muerto (401/403/404/410/451) o transitorio (429, 5xx y
 *                   cualquier otro estado): NUNCA «no-media» por red.
 *   timeout/fetch-error → transitorio, no se concluye nada.
 *
 * Devuelve `null` para los motivos que sí significan «se respondió, pero no
 * hay medio» (`no-source`, `opaque-player`, …), que juzga quien llama.
 */
function classifyExtractorReason(reason) {
  const text = String(reason || '');
  const http = /^http-(\d{3})$/.exec(text);
  if (http) {
    const status = Number(http[1]);
    if (DEAD_STATUS.has(status)) {
      return { ok: false, reason: 'dead-embed', kind: 'http-status', detail: { status, via: 'extract' } };
    }
    return transitorio({ status });
  }
  if (text === 'timeout' || text === 'fetch-error' || text === 'request-limit') {
    return transitorio({ reason: text });
  }
  return null;
}

/** Detalle compacto de un error lanzado (sin URLs ni tokens). */
function thrownDetail(err) {
  return {
    error: err?.timeout ? 'timeout' : (err?.status ? `http-${err.status}` : 'fetch-error'),
    ...(err?.status ? { status: err.status } : {}),
  };
}

/**
 * ¿El medio directo responde? Una **sola pasada**: el primer intento va con
 * cabeceras normales; los reintentos y la confirmación van con cabeceras de
 * navegador completas. El bucle de reintentos/confirmación es cosa de
 * `probeWithReliability()`.
 */
async function probeDirectOnce(url, opts, attempt) {
  const browser = attempt ? { ...BROWSER_HEADERS } : {};
  if (/\.m3u8(\?|$)/i.test(url)) {
    let probed;
    try {
      probed = await extractors.probeHls(url, {
        timeoutMs: opts.timeoutMs,
        ...(attempt ? { headers: BROWSER_HEADERS } : {}),
      });
    } catch (err) {
      if (err?.status && DEAD_STATUS.has(err.status)) {
        return { ok: false, reason: 'dead-embed', kind: 'http-status', detail: { status: err.status }, retryAfter: err?.retryAfter ?? null };
      }
      return { ...transitorio(thrownDetail(err)), retryAfter: err?.retryAfter ?? null };
    }
    if (probed.ok) {
      return { ok: true, kind: 'extract', detail: { format: 'hls', resolution: probed.resolution || null } };
    }
    // `not-hls` es definitivo (responde otra cosa); el resto no.
    return probed.reason === 'not-hls'
      ? { ok: false, reason: 'no-media', kind: 'http-status', detail: { reason: probed.reason } }
      : transitorio({ reason: probed.reason });
  }
  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: { ...HTML_HEADERS, Range: 'bytes=0-1023', ...browser },
      signal: AbortSignal.timeout(opts.timeoutMs),
    });
    const ra = response.headers?.get?.('retry-after') ?? null;
    const mitigated = String(response.headers?.get?.('cf-mitigated') || '').toLowerCase();
    // Un reto de Cloudflare devuelve 200 con su encabezado: no se puede ni
    // debe rechazar; se trata como transitorio con todas las de la ley.
    if (mitigated === 'challenge') return { ...transitorio({ challenge: true }), retryAfter: ra };
    if (!response.ok) {
      return DEAD_STATUS.has(response.status)
        ? { ok: false, reason: 'dead-embed', kind: 'http-status', detail: { status: response.status }, retryAfter: ra }
        : { ...transitorio({ status: response.status }), retryAfter: ra };
    }
    const type = String(response.headers.get('content-type') || '');
    // Un visor que devuelve HTML en vez de vídeo no es un medio directo.
    if (/text\/html/i.test(type)) return { ok: false, reason: 'no-media', kind: 'http-status', detail: { type } };
    return { ok: true, kind: 'http-status', detail: { status: response.status, type } };
  } catch (err) {
    const status = err?.status;
    if (status && DEAD_STATUS.has(status)) {
      return { ok: false, reason: 'dead-embed', kind: 'http-status', detail: { status } };
    }
    return transitorio({ error: err?.timeout ? 'timeout' : (status ? `http-${status}` : 'fetch-error') });
  }
}

/**
 * ¿El medio directo responde? Envoltorio fiable sobre `probeDirectOnce()`:
 * reintenta lo transitorio y exige confirmación antes de rechazar.
 * Acepta `12000` a secas (forma antigua) u opciones
 * `{ timeoutMs, retries, confirmDelayMs, retryBaseMs }`.
 */
async function probeDirect(url, options = 12000) {
  const opts = probeOptions(options);
  return probeWithReliability((attempt) => probeDirectOnce(url, opts, attempt), opts);
}

/** Abre un visor en una sola pasada; extraído para el bucle de fiabilidad. */
async function openEmbedOnce(embed, opts, attempt) {
  const browser = attempt ? { headers: BROWSER_HEADERS } : {};
  let out;
  try {
    out = await extractors.extractEmbed(embed, { provider: 'verificador', timeoutMs: opts.timeoutMs, ...browser });
  } catch (err) {
    // `extractEmbed` relanza cuando hay que parar: 403, timeout o un reto.
    if (err?.status && DEAD_STATUS.has(err.status)) {
      return { ok: false, reason: 'dead-embed', kind: 'http-status', detail: { status: err.status }, retryAfter: err?.retryAfter ?? null };
    }
    return { ...transitorio(thrownDetail(err)), retryAfter: err?.retryAfter ?? null };
  }
  if (out.ok && out.sources?.length) {
    return {
      ok: true,
      kind: 'extract',
      detail: { extractor: out.extractor, sources: out.sources.length, first: out.sources[0]?.url?.slice(0, 120) },
    };
  }
  const classifiedOut = classifyExtractorReason(out.reason);
  if (classifiedOut) return classifiedOut;
  if (out.reason !== 'unsupported-host') {
    // Opaco, sin fuente dentro, o un fallo que no es de vida o muerte.
    return {
      ok: false,
      reason: 'no-media',
      kind: 'extract',
      detail: { extractor: out.extractor || null, reason: out.reason },
    };
  }
  try {
    const generic = await extractors.extractGeneric(embed, { timeoutMs: opts.timeoutMs, ...browser });
    if (generic.ok && generic.sources?.length) {
      return {
        ok: true,
        kind: 'extract',
        detail: { extractor: 'generic', sources: generic.sources.length, first: generic.sources[0]?.url?.slice(0, 120) },
      };
    }
    const classifiedGeneric = classifyExtractorReason(generic.reason);
    if (classifiedGeneric) return classifiedGeneric;
    return { ok: false, reason: 'no-media', kind: 'extract', detail: { extractor: 'generic', reason: generic.reason } };
  } catch (err) {
    if (err?.status && DEAD_STATUS.has(err.status)) {
      return { ok: false, reason: 'dead-embed', kind: 'http-status', detail: { status: err.status }, retryAfter: err?.retryAfter ?? null };
    }
    return { ...transitorio(thrownDetail(err)), retryAfter: err?.retryAfter ?? null };
  }
}

/**
 * Abre un visor: extractor dedicado y, si no lo hay, el genérico. Envoltorio
 * fiable sobre `openEmbedOnce()`: reintentos y confirmación antes de rechazar.
 * Acepta `12000` a secas (forma antigua) u opciones.
 */
async function openEmbed(embed, options = 12000) {
  const opts = probeOptions(options);
  return probeWithReliability((attempt) => openEmbedOnce(embed, opts, attempt), opts);
}

/**
 * Verifica un aporte. Devuelve `{ id, ok, reason, kind, detail }`, que es justo
 * lo que quiere `record_check()`. `ok: null` significa «sin veredicto» (fallo
 * transitorio o discrepancia entre sondas): no se anota nada y el aporte sigue
 * pendiente para el siguiente repaso. Nunca lanza: un enlace roto no puede
 * tirar la tanda entera.
 *
 * Opciones: `{ timeoutMs, retries, confirmDelayMs, retryBaseMs }`. Un número a
 * secas sigue valiendo como `timeoutMs`. Lo no pasado cae a la configuración
 * (`VERIFICAR_RETRIES` / `VERIFICAR_CONFIRM_DELAY_MS` / `VERIFICAR_RETRY_BASE_MS`).
 */
async function verifyRow(row, options = {}) {
  const opts = probeOptions(options);
  const { timeoutMs } = opts;
  const id = Number(row?.id);
  const fail = (reason, kind, detail) => ({ id, ok: false, reason, kind, detail });

  if (!Number.isFinite(id) || id <= 0) return { id: null, ok: false, reason: 'no-media', kind: null, detail: { error: 'fila sin id' } };

  if (row.link_kind === 'torrent') {
    const hash = String(row.info_hash || '').toLowerCase();
    if (!/^[a-f0-9]{40}$/.test(hash)) return fail('bad-hash', null, { hash: hash.slice(0, 64) });
    // Las semillas también se confirman antes de rechazar: un tracker que
    // contesta 0 semillas una vez puede estar saturado o contar de otra manera.
    const veredicto = await probeWithReliability(async () => {
      const scraped = await scrapeSeeds(hash, row.trackers, timeoutMs)
        .catch(() => ({ seeds: null, reason: 'scrape-error' }));
      if (scraped.seeds === 0) return { ok: false, reason: 'no-seeds', kind: null, detail: scraped };
      // Sin tracker HTTP no hay forma de contar semillas desde aquí. Se aprueba
      // con el detalle a la vista: mejor un torrent que quizá no descargue que
      // ninguno, y si alguien lo marca como muerto, `record_check` lo retira.
      return {
        ok: true,
        kind: null,
        detail: {
          seeds: scraped.seeds ?? null,
          leechers: scraped.leechers ?? null,
          tracker: scraped.tracker || null,
          note: scraped.reason || null,
        },
      };
    }, opts);
    return { id, ...veredicto };
  }

  const embed = String(row.embed_url || '').trim();
  if (!/^https?:\/\//i.test(embed)) return fail('no-media', null, { error: 'sin embed_url' });
  if (isDirectMedia(embed)) return probeDirect(embed, opts).then((r) => ({ id, ...r }));
  return openEmbed(embed, opts).then((r) => ({ id, ...r }));
}

/**
 * Recorre una cola, verifica y anota. Con `dryRun` no escribe nada en la base,
 * que es como se prueba esto por primera vez.
 */
async function runQueue({ kind = 'pending', limit = 20, dryRun = false, timeoutMs = 12000, onProgress = null, retries, confirmDelayMs, retryBaseMs } = {}) {
  if (!configured()) {
    throw new Error('Faltan SUPABASE_URL y la clave secreta (SUPABASE_SECRET_KEY o SUPABASE_SERVICE_ROLE_KEY).');
  }
  const rows = kind === 'both'
    ? [...await fetchQueue('pending', { limit, timeoutMs }), ...await fetchQueue('recheck', { limit, timeoutMs })]
    : await fetchQueue(kind, { limit, timeoutMs });

  const seen = new Set();
  const resultados = [];
  for (const row of rows) {
    if (seen.has(Number(row.id))) continue;
    seen.add(Number(row.id));
    const veredicto = await verifyRow(row, { timeoutMs, retries, confirmDelayMs, retryBaseMs });
    let anotado = null;
    if (veredicto.ok === null) {
      const entrada = { ...veredicto, recorded: null };
      resultados.push(entrada);
      if (onProgress) onProgress(entrada, row);
      continue;
    }
    if (!dryRun) {
      try {
        anotado = await recordCheck(veredicto.id, {
          ok: veredicto.ok,
          reason: veredicto.ok ? null : (REASONS.includes(veredicto.reason) ? veredicto.reason : 'no-media'),
          kind: veredicto.kind,
          detail: veredicto.detail,
          timeoutMs,
        });
      } catch (err) {
        anotado = { ok: false, error: err?.message || 'record_check falló' };
      }
    }
    const entrada = { ...veredicto, recorded: anotado };
    resultados.push(entrada);
    if (onProgress) onProgress(entrada, row);
  }
  return {
    revisados: resultados.length,
    vivos: resultados.filter((r) => r.ok === true).length,
    muertos: resultados.filter((r) => r.ok === false).length,
    // Sin veredicto: fallo transitorio, se dejan pendientes para el próximo repaso.
    indeterminados: resultados.filter((r) => r.ok === null).length,
    resultados,
  };
}

module.exports = {
  REASONS,
  DEAD_STATUS,
  configured,
  fetchQueue,
  fetchRow,
  recordCheck,
  pruneRejected,
  scrapeSeeds,
  probeDirect,
  openEmbed,
  verifyRow,
  runQueue,
};
