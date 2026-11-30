'use strict';

/**
 * Analizador único de rutas del addon.
 *
 * Stremio instala una URL completa (`https://host/<segmento>/manifest.json`) y
 * después pide todo colgando de ese prefijo: `/<segmento>/catalog/...`,
 * `/<segmento>/stream/...`, `/<segmento>/configure`. Este módulo decide, una
 * sola vez y con las mismas reglas en Node/Vercel (`api/index.js`) y en el
 * Cloudflare Worker (`worker.mjs`), qué significa el primer segmento:
 *
 *  - configuración personal en base64url (`lib/userConfig.js`),
 *  - sesión de UltraPelisHD (enlaces antiguos, en crudo o `uph_<base64>`),
 *  - nada reconocible → se sirve el addon por defecto (tolerancia histórica),
 *  - JSON roto → `invalidConfig`, para responder un error claro.
 *
 * Devuelve además la ruta ya sin prefijo, para que los handlers no cambien.
 */

const config = require('./config');
const userConfig = require('./userConfig');

/** Primeros segmentos que nunca son configuración. */
const RESERVED = new Set([
  'catalog', 'meta', 'stream', 'assets', '__channel', 'healthz',
  'manifest.json', 'configure', 'aportar', 'internal', 'favicon.ico', 'robots.txt',
]);

/** Sub-rutas del addon que pueden ir detrás de un prefijo de configuración. */
const ADDON_SUBROUTE_RE = /^\/(?:manifest\.json|healthz|configure|aportar|catalog\/.+|meta\/.+|stream\/.+)$/;

/**
 * Claves que delatan una sesión. Sin este filtro, cualquier objeto JSON
 * (`{"country":"mexico"}`) parecería una lista de cookies —`parseCookies`
 * acepta pares `clave=valor` sueltos— y la configuración personal se perdería.
 */
const SESSION_KEYS = ['mm_member', 'mm_mk', 'uph', 'uphCookies', 'ultrapelishdCookies'];

function safeDecode(value) {
  try { return decodeURIComponent(value); } catch { return value; }
}

function result(overrides = {}) {
  return {
    pathname: '/',
    prefix: '',
    segment: '',
    cfg: null,
    cookies: null,
    invalidConfig: false,
    configure: false,
    root: false,
    redirectTo: null,
    ...overrides,
  };
}

function parseCookies(segment) {
  try {
    const parsed = config.parseUltrapelishdCookies(segment);
    return parsed && Object.keys(parsed).length ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * Clasifica el primer segmento de la ruta.
 *
 * @returns {{cfg: object|null, cookies: object|null, invalid: boolean}}
 */
function classifySegment(segment) {
  const decoded = userConfig.decodeSegment(segment);
  const cookies = parseCookies(segment);
  const session = cookies && SESSION_KEYS.some((key) => cookies[key]) ? cookies : null;

  if (session) return { cfg: null, cookies: session, invalid: false };
  if (decoded.kind === 'config') return { cfg: decoded.cfg, cookies: null, invalid: false };
  if (cookies) return { cfg: null, cookies, invalid: false };
  return { cfg: null, cookies: null, invalid: decoded.kind === 'invalid' };
}

/**
 * @param {string} rawPathname ruta sin query y sin barras finales
 * @returns {object} descripción de la ruta (ver `result`)
 */
function parseAddonPath(rawPathname) {
  const pathname = String(rawPathname || '/').replace(/\/+$/, '') || '/';

  if (pathname === '/' || pathname === '/api') return result({ pathname: '/', root: true });
  if (pathname === '/configure') return result({ pathname: '/configure', configure: true });

  const match = /^\/([^/]+)(\/.*)?$/.exec(pathname);
  if (!match) return result({ pathname });

  const rawSegment = match[1];
  const rest = match[2] || '';
  const segment = safeDecode(rawSegment);
  if (RESERVED.has(segment.toLowerCase())) return result({ pathname });

  const prefix = `/${rawSegment}`;
  const classified = classifySegment(segment);

  if (!rest) {
    // `/<segmento>` a secas: si trae configuración o sesión, se completa al manifest.
    if (classified.cookies || classified.cfg) {
      return result({
        pathname, prefix, segment,
        cfg: classified.cfg,
        cookies: classified.cookies,
        redirectTo: `${prefix}/manifest.json`,
      });
    }
    return result({ pathname });
  }

  if (classified.invalid && ADDON_SUBROUTE_RE.test(rest)) {
    return result({ pathname: rest, prefix, segment, invalidConfig: true });
  }

  if (classified.cfg || classified.cookies) {
    return result({
      pathname: rest,
      prefix,
      segment,
      cfg: classified.cfg,
      cookies: classified.cookies,
      configure: rest === '/configure',
    });
  }

  // Prefijo desconocido delante de una ruta del addon: tolerancia histórica.
  if (ADDON_SUBROUTE_RE.test(rest)) return result({ pathname: rest, prefix, segment });

  return result({ pathname });
}

module.exports = { parseAddonPath, classifySegment, RESERVED, ADDON_SUBROUTE_RE, SESSION_KEYS };
