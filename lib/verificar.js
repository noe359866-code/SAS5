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

/** ¿El medio directo responde? Un `.mp4` se prueba con un rango de bytes. */
async function probeDirect(url, timeoutMs = 12000) {
  if (/\.m3u8(\?|$)/i.test(url)) {
    const probed = await extractors.probeHls(url, { timeoutMs });
    if (probed.ok) return { ok: true, kind: 'extract', detail: { format: 'hls', resolution: probed.resolution || null } };
    // `not-hls` es definitivo (responde otra cosa); el resto no.
    return probed.reason === 'not-hls'
      ? { ok: false, reason: 'no-media', kind: 'http-status', detail: { reason: probed.reason } }
      : transitorio({ reason: probed.reason });
  }
  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: { ...HTML_HEADERS, Range: 'bytes=0-1023' },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) {
      return DEAD_STATUS.has(response.status)
        ? { ok: false, reason: 'dead-embed', kind: 'http-status', detail: { status: response.status } }
        : transitorio({ status: response.status });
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

/** Abre un visor: extractor dedicado y, si no lo hay, el genérico. */
async function openEmbed(embed, timeoutMs = 12000) {
  let out;
  try {
    out = await extractors.extractEmbed(embed, { provider: 'verificador', timeoutMs });
  } catch (err) {
    // `extractEmbed` relanza cuando hay que parar: 403, timeout o un reto.
    if (err?.status && DEAD_STATUS.has(err.status)) {
      return { ok: false, reason: 'dead-embed', kind: 'http-status', detail: { status: err.status } };
    }
    return transitorio({ error: err?.timeout ? 'timeout' : (err?.status ? `http-${err.status}` : 'fetch-error') });
  }
  if (out.ok && out.sources?.length) {
    return {
      ok: true,
      kind: 'extract',
      detail: { extractor: out.extractor, sources: out.sources.length, first: out.sources[0]?.url?.slice(0, 120) },
    };
  }
  if (out.reason !== 'unsupported-host') {
    // Opaco, sin fuente dentro, o un fallo que no es de vida o muerte.
    return {
      ok: false,
      reason: out.reason === 'opaque-player' ? 'no-media' : 'no-media',
      kind: 'extract',
      detail: { extractor: out.extractor || null, reason: out.reason },
    };
  }
  try {
    const generic = await extractors.extractGeneric(embed, { timeoutMs });
    if (generic.ok && generic.sources?.length) {
      return {
        ok: true,
        kind: 'extract',
        detail: { extractor: 'generic', sources: generic.sources.length, first: generic.sources[0]?.url?.slice(0, 120) },
      };
    }
    return { ok: false, reason: 'no-media', kind: 'extract', detail: { extractor: 'generic', reason: generic.reason } };
  } catch (err) {
    if (err?.status && DEAD_STATUS.has(err.status)) {
      return { ok: false, reason: 'dead-embed', kind: 'http-status', detail: { status: err.status } };
    }
    return transitorio({ error: err?.timeout ? 'timeout' : (err?.status ? `http-${err.status}` : 'fetch-error') });
  }
}

/**
 * Verifica un aporte. Devuelve `{ id, ok, reason, kind, detail }`, que es justo
 * lo que quiere `record_check()`. `ok: null` significa «sin veredicto» (fallo
 * transitorio): no se anota nada y el aporte sigue pendiente para el siguiente
 * repaso. Nunca lanza: un enlace roto no puede tirar la tanda entera.
 */
async function verifyRow(row, { timeoutMs = 12000 } = {}) {
  const id = Number(row?.id);
  const fail = (reason, kind, detail) => ({ id, ok: false, reason, kind, detail });

  if (!Number.isFinite(id) || id <= 0) return { id: null, ok: false, reason: 'no-media', kind: null, detail: { error: 'fila sin id' } };

  if (row.link_kind === 'torrent') {
    const hash = String(row.info_hash || '').toLowerCase();
    if (!/^[a-f0-9]{40}$/.test(hash)) return fail('bad-hash', null, { hash: hash.slice(0, 64) });
    const scraped = await scrapeSeeds(hash, row.trackers, timeoutMs).catch(() => ({ seeds: null, reason: 'scrape-error' }));
    if (scraped.seeds === 0) return fail('no-seeds', null, scraped);
    // Sin tracker HTTP no hay forma de contar semillas desde aquí. Se aprueba con
    // el detalle a la vista: mejor un torrent que quizá no descargue que ninguno,
    // y si alguien lo marca como muerto, `record_check` lo retira a los 3 fallos.
    return {
      id,
      ok: true,
      reason: null,
      kind: null,
      detail: {
        seeds: scraped.seeds ?? null,
        leechers: scraped.leechers ?? null,
        tracker: scraped.tracker || null,
        note: scraped.reason || null,
      },
    };
  }

  const embed = String(row.embed_url || '').trim();
  if (!/^https?:\/\//i.test(embed)) return fail('no-media', null, { error: 'sin embed_url' });
  if (isDirectMedia(embed)) return probeDirect(embed, timeoutMs).then((r) => ({ id, ...r }));
  return openEmbed(embed, timeoutMs).then((r) => ({ id, ...r }));
}

/**
 * Recorre una cola, verifica y anota. Con `dryRun` no escribe nada en la base,
 * que es como se prueba esto por primera vez.
 */
async function runQueue({ kind = 'pending', limit = 20, dryRun = false, timeoutMs = 12000, onProgress = null } = {}) {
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
    const veredicto = await verifyRow(row, { timeoutMs });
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
  scrapeSeeds,
  probeDirect,
  openEmbed,
  verifyRow,
  runQueue,
};
