'use strict';

/**
 * Aviso a GitHub tras un aporte correcto.
 *
 * `/aportar` llama a `submit_link()` en la base; los enlaces muertos los marca
 * como `rejected` el verificador (`scripts/verificar-aportes.mjs`), y este
 * módulo dispara el workflow «Podar aportes descartados»
 * (`.github/workflows/podar-descartados.yml`) para que borre esos rechazos
 * junto con su historial (cae en cascada por `link_checks.link_fkey`).
 *
 * Es **fire-and-forget**: si GitHub no responde, el aporte ya está guardado
 * igualmente. El cron diario del workflow —y el paso final del verificador—
 * son la red de seguridad, así que esto no tiene que funcionar siempre ni
 * bloquear nada: quien lo llama decide si espera o lo aparca con `waitUntil`.
 *
 * Nunca lanza. Sin `GITHUB_DISPATCH_TOKEN` o `GITHUB_REPOSITORY` devuelve
 * `{ ok: false, skipped: 'not-configured' }` sin tocar la red.
 *
 * Lleva un límite por proceso (uno cada 5 minutos) para que una ráfaga de
 * envíos no dispare una ejecución por enlace: el podado es idempotente, así
 * que con una basta para la tanda entera.
 */
const config = require('./config');

const EVENT_TYPE = 'aporte-recibido';
const API_BASE = 'https://api.github.com';
/** Una ejecución por tanda de aportes, no una por enlace. */
const MIN_INTERVAL_MS = 5 * 60 * 1000;
let lastDispatch = 0;

function configured() {
  return Boolean(config.pruneDispatchConfigured);
}

/** Solo para los tests: el límite es por proceso. */
function resetPruneThrottle() {
  lastDispatch = 0;
}

/**
 * Dispara `repository_dispatch`. Devuelve `{ ok }` con el motivo si no sale.
 *
 * @param {object} [options]
 * @param {number} [options.timeoutMs]     espera máxima (por defecto 4 s)
 * @param {number} [options.minIntervalMs] mínimo entre avisos (por defecto 5 min)
 */
async function dispatchAporteRecibido({ timeoutMs = 4000, minIntervalMs = MIN_INTERVAL_MS } = {}) {
  if (!configured()) return { ok: false, skipped: 'not-configured' };
  const now = Date.now();
  if (now - lastDispatch < minIntervalMs) return { ok: false, skipped: 'throttled' };
  // Se anota antes de salir: si GitHub tarda o falla, la siguiente tanda no
  // debe machacarlo con reintentos por cada envío.
  lastDispatch = now;
  try {
    const response = await fetch(`${API_BASE}/repos/${config.githubDispatchRepo}/dispatches`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.githubDispatchToken}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'ramdonlatam-aportar',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ event_type: EVENT_TYPE }),
      signal: AbortSignal.timeout(Math.max(500, timeoutMs)),
    });
    if (response.status === 204) return { ok: true };
    const body = await response.text().catch(() => '');
    return { ok: false, status: response.status, error: body.slice(0, 200) || `http-${response.status}` };
  } catch (err) {
    return { ok: false, error: err?.name === 'TimeoutError' ? 'timeout' : 'fetch-error' };
  }
}

module.exports = { EVENT_TYPE, MIN_INTERVAL_MS, configured, resetPruneThrottle, dispatchAporteRecibido };
