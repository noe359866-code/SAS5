'use strict';

/** Configuración mínima compartida por la API Node y Cloudflare Worker. */
try {
  if (typeof process !== 'undefined' && process.cwd) require('dotenv').config();
} catch { /* Workers no necesita dotenv. */ }

function integer(value, fallback, min = 1, max = Number.MAX_SAFE_INTEGER) {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? Math.max(min, Math.min(max, parsed)) : fallback;
}

const SAFE_COOKIE_NAME_RE = /^[a-zA-Z0-9_.-]{1,64}$/;
const DEFAULT_ULTRAPELISHD_COOKIES = [
  'mmz_g_other=1',
  'mm_mk=044109deae459b51144f6108a625787a',
  'mm_member=f3ceb5db39c9708c4cdbe78d4297c4534f4c46166bbf8743b3d165884cdda980',
  'mm_in=1',
].join('; ');

function decodeBase64UrlText(raw) {
  try {
    const cleaned = String(raw || '').replace(/^uph[_:-]/i, '').trim();
    if (!cleaned || !/^[A-Za-z0-9+/_=-]+$/.test(cleaned)) return null;
    const std = cleaned.replace(/-/g, '+').replace(/_/g, '/');
    const padded = std + '='.repeat((4 - (std.length % 4)) % 4);
    if (typeof Buffer !== 'undefined') {
      return Buffer.from(padded, 'base64').toString('utf8');
    }
    return decodeURIComponent(escape(atob(padded)));
  } catch {
    return null;
  }
}

function addCookiePair(out, name, value) {
  const k = String(name || '').trim();
  const v = String(value ?? '').trim();
  if (!k || !v || v === 'deleted' || !SAFE_COOKIE_NAME_RE.test(k)) return;
  if (/[\r\n;]/.test(v)) return;
  out[k] = v;
}

/**
 * Normaliza cookies de sesión de `ultrapelishd.com` desde JSON de navegador
 * (`[{name, value, domain, expirationDate}]`), objeto `{mm_member, mm_mk}`,
 * cabecera `Cookie` (`a=1; b=2`), query (`mm_member=...&mm_mk=...`) o base64url.
 */
function parseUltrapelishdCookies(raw, env = {}, nowSec = Date.now() / 1000) {
  const out = {};

  const ingest = (input, depth = 0) => {
    if (!input || depth > 2) return;
    if (Array.isArray(input)) {
      for (const item of input) {
        if (!item || typeof item !== 'object') continue;
        if (item.domain && !/(?:^|\.)ultrapelishd\.com$/i.test(String(item.domain).trim())) continue;
        const exp = Number(item.expirationDate);
        if (Number.isFinite(exp) && exp > 0 && exp <= nowSec) continue;
        addCookiePair(out, item.name, item.value);
      }
      return;
    }
    if (typeof input === 'object') {
      if (input.ultrapelishdCookies || input.uphCookies || input.uph) {
        ingest(input.ultrapelishdCookies || input.uphCookies || input.uph, depth + 1);
        return;
      }
      for (const [k, v] of Object.entries(input)) {
        if (typeof v === 'string' || typeof v === 'number') addCookiePair(out, k, v);
      }
      return;
    }
    const text = String(input).trim();
    if (!text) return;

    if (text.startsWith('[') || text.startsWith('{')) {
      try {
        ingest(JSON.parse(text), depth + 1);
        return;
      } catch { /* probar otros formatos */ }
    }

    if (!text.includes(';') && (text.startsWith('uph_') || text.startsWith('uph-') || !text.includes('='))) {
      const decoded = decodeBase64UrlText(text);
      if (decoded && decoded !== text && (decoded.includes('mm_') || decoded.startsWith('[') || decoded.startsWith('{'))) {
        ingest(decoded, depth + 1);
        return;
      }
    }

    const sep = text.includes(';') ? ';' : (text.includes('&') ? '&' : ';');
    for (const part of text.split(sep)) {
      const eq = part.indexOf('=');
      if (eq <= 0) continue;
      const k = part.slice(0, eq).trim();
      let v = part.slice(eq + 1).trim();
      if (sep === '&') {
        try { v = decodeURIComponent(v); } catch { /* conservar literal */ }
      }
      addCookiePair(out, k, v);
    }
  };

  ingest(raw);
  if (env && typeof env === 'object') {
    addCookiePair(out, 'mm_member', env.ULTRAPELISHD_MM_MEMBER);
    addCookiePair(out, 'mm_mk', env.ULTRAPELISHD_MM_MK);
    addCookiePair(out, 'mm_in', env.ULTRAPELISHD_MM_IN);
    addCookiePair(out, 'mmz_g_other', env.ULTRAPELISHD_MMZ_G_OTHER);
  }

  if (out.mm_member) {
    if (!out.mm_in) out.mm_in = '1';
    if (!out.mmz_g_other) out.mmz_g_other = '1';
  }
  return out;
}

/**
 * Normaliza una o varias sesiones de `ultrapelishd.com` separadas por `||`
 * (o arreglos JSON concatenados `][`) para usar la segunda como respaldo.
 */
function parseUltrapelishdCookieList(raw, env = {}, nowSec = Date.now() / 1000) {
  let parts = [];
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (trimmed.includes('||')) {
      parts = trimmed.split('||').map((s) => s.trim()).filter(Boolean);
    } else if (/\]\s*\[/.test(trimmed)) {
      parts = trimmed.split(/\]\s*\[/).map((s, idx, arr) => (
        `${idx > 0 ? '[' : ''}${s}${idx < arr.length - 1 ? ']' : ''}`.trim()
      )).filter(Boolean);
    } else if (trimmed) {
      parts = [trimmed];
    }
  } else if (raw) {
    parts = [raw];
  }

  if (!parts.length) {
    const single = parseUltrapelishdCookies(raw, env, nowSec);
    return Object.keys(single).length ? [single] : [];
  }

  const list = [];
  const seenMembers = new Set();
  for (const part of parts) {
    const parsed = parseUltrapelishdCookies(part, env, nowSec);
    if (!Object.keys(parsed).length) continue;
    const member = parsed.mm_member || '';
    if (member && seenMembers.has(member)) continue;
    if (member) seenMembers.add(member);
    list.push(parsed);
  }
  return list;
}

const DISABLED_COOKIE_VALUES = new Set(['none', 'off', 'false', '0', 'disabled']);

/**
 * Región ISO-3166 de dos letras para JustWatch/TMDB. TMDB responde 422 si le
 * llega otra cosa, así que un valor inválido cae al por defecto en vez de
 * romper los estantes de plataforma.
 */
const REGION_RE = /^[A-Z]{2}$/;

function region(value, fallback) {
  const text = String(value || '').trim().toUpperCase();
  return REGION_RE.test(text) ? text : fallback;
}

/** Cadena de regiones de respaldo: `"MX,US"` → `['MX','US']` (solo válidas). */
function regionChain(value) {
  return String(value || '')
    .split(',')
    .map((part) => part.trim().toUpperCase())
    .filter((part) => REGION_RE.test(part));
}

const config = { reload, parseUltrapelishdCookies };
function reload(envLike) {
  const env = envLike || (typeof process !== 'undefined' ? process.env || {} : {});
  config.addonName = String(env.ADDON_NAME || 'RamdonLatam').trim();
  config.addonBaseUrl = String(env.ADDON_BASE_URL || '').trim().replace(/\/+$/, '');
  config.spinflixUrl = String(env.SPINFLIX_URL || 'https://lamoviebot.tvymas.workers.dev').trim().replace(/\/+$/, '');
  config.ultrapelishdUrl = String(env.ULTRAPELISHD_URL || 'https://ultrapelishd.com').trim().replace(/\/+$/, '');
  const rawUphCookies = env.ULTRAPELISHD_COOKIES;
  const explicitlyDisabled = env.ULTRAPELISHD_DISABLED === '1'
    || (typeof rawUphCookies === 'string' && DISABLED_COOKIE_VALUES.has(rawUphCookies.trim().toLowerCase()));
  if (explicitlyDisabled) {
    config.ultrapelishdCookies = {};
    config.ultrapelishdCookieList = [];
  } else {
    const hasCustomEnv = Boolean(
      (typeof rawUphCookies === 'string' && rawUphCookies.trim())
      || (rawUphCookies && typeof rawUphCookies === 'object')
      || env.ULTRAPELISHD_MM_MEMBER,
    );
    const cookieSource = hasCustomEnv ? rawUphCookies : DEFAULT_ULTRAPELISHD_COOKIES;
    config.ultrapelishdCookieList = parseUltrapelishdCookieList(cookieSource, env);
    config.ultrapelishdCookies = config.ultrapelishdCookieList[0] || {};
  }
  config.httpTimeoutMs = integer(env.HTTP_TIMEOUT_MS, 10000, 1000, 30000);
  config.streamProviderTimeoutMs = integer(env.STREAM_PROVIDER_TIMEOUT_MS, 12000, 1500, 30000);
  config.cacheTtl = integer(env.CACHE_TTL_SECONDS, 21600, 60, 86400);
  config.port = integer(env.PORT, 7000, 1, 65535);

  /* ------------------------------------------------------------------ *
   * TMDB / OMDb
   *
   * Sin estas claves `lib/tmdb.js` corta en seco (devuelve null antes de
   * hacer ninguna petición) y las fichas salen con el aviso «revisa las
   * claves». Son opcionales: el addon sigue sirviendo los estantes de la
   * lista M3U, que no dependen de TMDB.
   * ------------------------------------------------------------------ */
  config.tmdbApiKey = String(env.TMDB_API_KEY || '').trim();
  config.tmdbAccessToken = String(env.TMDB_ACCESS_TOKEN || '').trim();
  config.omdbApiKey = String(env.OMDB_API_KEY || '').trim();
  config.tmdbConfigured = Boolean(config.tmdbApiKey || config.tmdbAccessToken);
  config.omdbConfigured = Boolean(config.omdbApiKey);

  // Idioma editorial fijo: catálogos y fichas en español latino. TMDB_LANGUAGE
  // se acepta como variable heredada, pero no puede habilitar inglés.
  config.tmdbLanguage = 'es-MX';

  // Región del despliegue (JustWatch/TMDB). NI apenas tiene catálogo en
  // JustWatch, por eso existe la cadena de respaldo MX,US.
  config.watchRegion = region(env.WATCH_REGION, 'NI');
  config.watchRegionFallback = regionChain(
    env.WATCH_REGION_FALLBACK === undefined ? 'MX,US' : env.WATCH_REGION_FALLBACK,
  );

  // Votos mínimos para el estante «Mejor valoradas»: filtra títulos con una
  // sola reseña que TMDB puntúa por encima de obras consolidadas.
  config.minVoteCount = integer(env.TMDB_MIN_VOTE_COUNT, 500, 0, 1_000_000);

  /* ------------------------------------------------------------------ *
   * Aportes de la comunidad (Supabase · supabase/comunidad.sql)
   *
   * Solo hacen falta la URL del proyecto y la clave pública: el RLS limita la
   * lectura a enlaces aprobados y vivos, y las escrituras pasan por las
   * funciones `submit_link()` / `record_check()` de la base.
   *
   * Supabase convive hoy con dos nombres de clave y se aceptan los dos:
   *   antigua  SUPABASE_ANON_KEY        (JWT de rol `anon`)
   *   nueva    SUPABASE_PUBLISHABLE_KEY (`sb_publishable_…`)
   * Las dos van en la cabecera `apikey` igual, así que el código no distingue.
   *
   * La clave secreta (`SUPABASE_SECRET_KEY` / `SUPABASE_SERVICE_ROLE_KEY`,
   * `sb_secret_…`) salta el RLS. **Solo la usa el verificador de aportes**
   * (scripts/verificar-aportes.mjs), que corre fuera del addon; el addon no la
   * necesita para nada y no debe tenerla. `SUPABASE_JWKS_URL` tampoco: es para
   * validar sesiones de usuario y aquí no hay cuentas, solo un alias.
   * ------------------------------------------------------------------ */
  // Sin valores por defecto hardcodeados, ni de URL ni de clave. Este repo es
  // público: un respaldo aquí dentro haría que cualquier clon que se despliegue
  // apunte en silencio a ESTE proyecto Supabase, y además taparía la falta de
  // configuración —`comunidadGap` no podría avisar de nada y /aportar se
  // abriría para fallar después. La configuración vive en el entorno: [vars] y
  // secretos de Cloudflare en el Worker, `.env` en Node.
  config.supabaseUrl = String(env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  config.supabaseAnonKey = String(
    env.SUPABASE_ANON_KEY || env.SUPABASE_PUBLISHABLE_KEY || env.SUPABASE_KEY || '',
  ).trim();
  config.supabaseSecretKey = String(
    env.SUPABASE_SECRET_KEY || env.SUPABASE_SERVICE_ROLE_KEY || '',
  ).trim();
  config.comunidadConfigured = Boolean(config.supabaseUrl && config.supabaseAnonKey);
  // Qué falta exactamente, para que /aportar y /healthz puedan decirlo en vez de
  // dejar al usuario adivinando. Nombres de variables, nunca sus valores.
  config.comunidadGap = [
    ...(config.supabaseUrl ? [] : ['SUPABASE_URL']),
    ...(config.supabaseAnonKey ? [] : ['SUPABASE_ANON_KEY']),
  ];

  /* ------------------------------------------------------------------ *
   * Aviso a GitHub para podar los descartados
   *
   * Tras un aporte correcto, /aportar puede disparar un `repository_dispatch`
   * (`aporte-recibido`) para que el workflow «Podar aportes descartados»
   * borre de la base los aportes rechazados por el bot (y su historial, que
   * cae en cascada). Hace falta un token con permiso para crear el dispatch
   * —granular: Actions en lectura y escritura; clásico: `repo` (o
   * `public_repo` si el repo es público)— en `GITHUB_DISPATCH_TOKEN`, y el
   * repositorio como `owner/nombre` en `GITHUB_REPOSITORY`.
   *
   * Sin estas variables el aviso se omite en silencio: el borrado lo hacen
   * igualmente el cron diario del workflow y el paso final del verificador.
   * El token NO es la clave secreta de Supabase: es un token de GitHub, y
   * por lo tanto tampoco va en el bundle del cliente ni en el repo.
   * ------------------------------------------------------------------ */
  config.githubDispatchToken = String(env.GITHUB_DISPATCH_TOKEN || '').trim();
  config.githubDispatchRepo = String(env.GITHUB_REPOSITORY || '').trim().replace(/^\/+|\/+$/g, '');
  config.pruneDispatchConfigured = Boolean(
    config.githubDispatchToken && /^[\w.-]+\/[\w.-]+$/.test(config.githubDispatchRepo),
  );

  /* ------------------------------------------------------------------ *
   * Fiabilidad del verificador de aportes
   *
   * Antes de dar un enlace por muerto se exige constancia repetida: un
   * reintento con espera (y cabeceras de navegador, en el nivel HTTP) y,
   * para los rechazos, una sonda de confirmación tras `confirmDelayMs`. Una
   * discrepancia entre sondas deja el aporte pendiente, nunca lo rechaza.
   * ------------------------------------------------------------------ */
  config.verificarRetries = integer(env.VERIFICAR_RETRIES, 1, 0, 5);
  config.verificarConfirmDelayMs = integer(env.VERIFICAR_CONFIRM_DELAY_MS, 2000, 0, 60_000);
  config.verificarRetryBaseMs = integer(env.VERIFICAR_RETRY_BASE_MS, 900, 50, 10_000);

  /* ------------------------------------------------------------------ *
   * Mandos del fan-out de fuentes
   *
   * Los leen `lib/streams.js` y `lib/spinoffAddon.js`. También los borró
   * `110b70e` y, como pasaba con TMDB, los consumidores seguían ahí leyendo
   * `undefined`: `STREAM_PROVIDERS` y `FANPELIS=off` no hacían nada y la
   * concurrencia, el cooldown y los presupuestos caían siempre a su respaldo
   * interno. Se restauran con los mismos topes que tenían.
   * ------------------------------------------------------------------ */

  // null = todo el registro; una lista explícita limita el despliegue;
  // «off» apaga las fuentes por completo.
  const providerList = String(env.STREAM_PROVIDERS || '').trim().toLowerCase();
  config.streamProviders = !providerList || providerList === 'all' ? null
    : providerList === 'off' ? []
      : providerList.split(',').map((part) => part.trim()).filter(Boolean);

  config.streamMaxResults = integer(env.STREAM_MAX_RESULTS, 30, 1, 200);
  // Espera por fuente en el reintento, para que un proveedor lento no bloquee.
  config.streamFallbackTimeoutMs = integer(env.STREAM_FALLBACK_TIMEOUT_MS, 2000, 500, 4000);
  // Presupuesto del plan gratuito del Worker: pocas fuentes a la vez y un techo
  // de reloj para todo el fan-out (incluido el reintento con título alterno).
  config.streamMaxConcurrent = integer(env.STREAM_MAX_CONCURRENT, 4, 1, 14);
  config.streamRequestBudgetMs = integer(env.STREAM_REQUEST_BUDGET_MS, 9000, 1500, 20_000);
  // Una fuente que agota el plazo varias veces seguidas se deja de consultar
  // durante este tiempo. 0 = no pausar nunca.
  config.streamProviderCooldownSeconds = integer(env.STREAM_PROVIDER_COOLDOWN_SECONDS, 300, 0, 3600);
  config.streamStaleSeconds = integer(env.STREAM_STALE_SECONDS, 0, 0, 600);

  // Fanpelis: API JSON pública (3 GET, sin prueba de trabajo) que entrega
  // embeds de vimeos.net. Se desactiva con FANPELIS=off.
  config.fanpelisUrl = String(env.FANPELIS_URL || 'https://fanpelis.to').trim().replace(/\/+$/, '');
  config.fanpelisEnabled = String(env.FANPELIS || 'on').trim().toLowerCase() !== 'off';

  return config;
}

reload(null);
module.exports = config;
