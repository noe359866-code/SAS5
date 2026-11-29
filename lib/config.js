'use strict';

/** Configuración mínima compartida por la API Node y Cloudflare Worker. */
try {
  if (typeof process !== 'undefined' && process.cwd) require('dotenv').config();
} catch { /* Workers no necesita dotenv. */ }

function integer(value, fallback, min = 1, max = Number.MAX_SAFE_INTEGER) {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? Math.max(min, Math.min(max, parsed)) : fallback;
}

const config = { reload };
function reload(envLike) {
  const env = envLike || (typeof process !== 'undefined' ? process.env || {} : {});
  config.addonName = String(env.ADDON_NAME || 'RamdonLatam').trim();
  config.addonBaseUrl = String(env.ADDON_BASE_URL || '').trim().replace(/\/+$/, '');
  config.spinflixUrl = String(env.SPINFLIX_URL || 'https://lamoviebot.tvymas.workers.dev').trim().replace(/\/+$/, '');
  config.httpTimeoutMs = integer(env.HTTP_TIMEOUT_MS, 10000, 1000, 30000);
  config.streamProviderTimeoutMs = integer(env.STREAM_PROVIDER_TIMEOUT_MS, 12000, 1500, 30000);
  config.cacheTtl = integer(env.CACHE_TTL_SECONDS, 21600, 60, 86400);
  config.port = integer(env.PORT, 7000, 1, 65535);
  return config;
}

reload(null);
module.exports = config;
