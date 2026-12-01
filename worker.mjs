import config from './lib/config.js';
import core from './lib/core.js';
import cache from './lib/cache.js';
import logoData from './lib/logoData.js';
import m3uProxy from './lib/m3uProxy.js';
import requestScope from './lib/requestScope.js';
import configurePage from './lib/configurePage.js';
import aportar from './lib/aportar.js';
import { parseAddonPath } from './lib/addonRoute.js';

const LOGO_BYTES = Uint8Array.from(atob(logoData.base64), (char) => char.charCodeAt(0));
const RUNTIME_HEADER = 'X-Catalogos-Runtime';
const WORKER_MAX_SUBREQUESTS = 45;

function headers(extra = {}) {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, HEAD, POST, OPTIONS',
    'Access-Control-Allow-Headers': '*',
    'Access-Control-Max-Age': '86400',
    [RUNTIME_HEADER]: 'worker',
    ...extra,
  };
}

function json(data, status = 200, cacheSeconds = 0, method = 'GET') {
  return new Response(method === 'HEAD' ? null : JSON.stringify(data), {
    status,
    headers: headers({
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': cacheSeconds > 0 ? `public, max-age=${cacheSeconds}` : 'no-store',
    }),
  });
}

function html(body, { cacheSeconds = 300, method = 'GET', status = 200 } = {}) {
  return new Response(method === 'HEAD' ? null : body, {
    status,
    headers: headers({
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': cacheSeconds > 0 ? `public, max-age=${cacheSeconds}` : 'no-store',
      'X-Frame-Options': 'SAMEORIGIN',
      'Referrer-Policy': 'no-referrer',
    }),
  });
}

function safeDecode(value) {
  try { return decodeURIComponent(value); } catch { return null; }
}

/** ¿El cliente prefiere HTML? (navegador abriendo el addon o /configure). */
function wantsHtml(request) {
  return /(?:^|[\s,;])text\/html/i.test(request.headers.get('Accept') || '');
}

function workerRuntime(ctx) {
  return ctx && typeof ctx.waitUntil === 'function'
    ? { waitUntil: (promise) => ctx.waitUntil(promise) }
    : {};
}

async function streamResult(type, id, request, env, ctx, cfg) {
  const result = await core.handleStream(type, id, cfg, workerRuntime(ctx));
  if (!id.startsWith('rlch:')) return result;
  const secret = env?.M3U_PROXY_SECRET;
  if (!secret || String(secret).length < 24) {
    return result;
  }
  try {
    result.streams = await m3uProxy.maskedStreams(result.streams, {
      origin: new URL(request.url).origin,
      secret,
    });
  } catch (error) {
    console.error('[Worker m3uProxy]', error?.message);
  }
  return result;
}

/** Página de configuración, con la selección de la URL ya cargada. */
function configureResponse(request, route, method) {
  const origin = new URL(request.url).origin;
  const body = configurePage.renderConfigurePage({
    origin,
    cfg: route.cfg,
    version: core.VERSION,
    addonName: config.addonName,
  });
  return html(body, { method });
}

/**
 * `/aportar`: GET pinta el formulario, POST lo envía.
 *
 * El cuerpo del POST no pasa por ningún parser global: se lee crudo y lo
 * interpreta `lib/aportar.js`, igual que en el runtime Express.
 */
async function aporteResponse(request, method, origin, ctx) {
  const page = (extra) => aportar.renderPage({
    origin,
    addonName: config.addonName,
    version: core.VERSION,
    ...extra,
  });

  if (method !== 'POST') return html(await page(), { cacheSeconds: 60, method });

  const bodyText = await request.text().catch(() => '');
  const outcome = await aportar.handleSubmission({
    bodyText,
    contentType: request.headers.get('content-type') || '',
    ip: request.headers.get('cf-connecting-ip')
      || String(request.headers.get('x-forwarded-for') || '').split(',')[0].trim(),
    // El aviso a GitHub sigue su curso aunque la respuesta ya haya salido.
    afterAccept: (promise) => { if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(promise); },
  });
  const result = aportar.bannerOf(outcome.result);

  if (/application\/json/i.test(request.headers.get('accept') || '')) {
    return json(outcome.result?.ok
      ? { ok: true, id: outcome.result.id, status: outcome.result.status }
      : { ok: false, error: outcome.result?.error, message: result.message }, outcome.status);
  }
  return html(await page({ values: outcome.values, result }), { cacheSeconds: 0, status: outcome.status });
}

async function route(request, env, ctx, parsedRoute) {
  const url = new URL(request.url);
  const method = request.method;
  if (method === 'OPTIONS') return new Response(null, { status: 204, headers: headers() });
  // El resto del addon es de lectura; solo el formulario de aportes escribe.
  const aportePost = method === 'POST' && url.pathname.replace(/\/+$/, '') === '/aportar';
  if (!['GET', 'HEAD'].includes(method) && !aportePost) return json({ error: 'method_not_allowed' }, 405);
  const origin = url.origin;
  const cfg = parsedRoute.cfg || null;

  const token = m3uProxy.tokenFromPath(parsedRoute.rawPathname);
  if (token) {
    return m3uProxy.proxyRequest(request, token, { secret: env?.M3U_PROXY_SECRET, origin });
  }
  const pathname = parsedRoute.pathname;

  if (parsedRoute.invalidConfig) {
    return json({
      error: 'invalid_config',
      hint: 'El enlace de configuración está roto. Abre /configure para generar uno nuevo.',
    }, 404);
  }

  // `/<segmento>` a secas (sesión o configuración sin ruta): se completa al manifest.
  if (parsedRoute.redirectTo) {
    return new Response(null, {
      status: 302,
      headers: headers({ Location: `${origin}${parsedRoute.redirectTo}` }),
    });
  }

  if (pathname === '/configure') {
    return configureResponse(request, parsedRoute, method);
  }

  if (pathname === '/aportar') {
    return aporteResponse(request, method, origin, ctx);
  }

  if (pathname === '/' || pathname === '/api') {
    if (wantsHtml(request)) return configureResponse(request, parsedRoute, method);
    const prefix = parsedRoute.prefix || '';
    return new Response(null, { status: 302, headers: headers({ Location: `${origin}${prefix}/manifest.json` }) });
  }
  if (pathname === '/healthz') {
    return json({
      ok: true,
      addon: 'net.ramdonlatam.catalogos',
      version: core.VERSION,
      runtime: 'cloudflare-workers',
      channelsOnly: false,
      providers: core.STREAM_PROVIDERS_LIST,
      configurable: true,
      configure: '/configure',
      config: cfg ? core.userConfig.compact(cfg) : null,
      catalogs: core.buildManifest(null, cfg).catalogs.length,
      m3uProxyConfigured: Boolean(env?.M3U_PROXY_SECRET),
      // Diagnóstico de los aportes: nombres de variables, nunca sus valores.
      comunidad: {
        configured: config.comunidadConfigured,
        missing: config.comunidadGap || [],
        aportar: '/aportar',
      },
      ultrapelishdSessionConfigured: Boolean(
        config.ultrapelishdCookies?.mm_member || parsedRoute.cookies?.mm_member,
      ),
      cache: cache.stats(),
    }, 200, 0, method);
  }
  if (pathname === '/assets/logo.png') {
    return new Response(method === 'HEAD' ? null : LOGO_BYTES, {
      status: 200,
      headers: headers({ 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=86400' }),
    });
  }
  if (pathname === '/manifest.json' || pathname === '/api/manifest.json') {
    return json(core.buildManifest(`${origin}/assets/logo.png`, cfg), 200, 300, method);
  }

  const catalogMatch = /^\/catalog\/([^/]+)\/([^/]+?)(?:\/(.+?))?\.json$/.exec(pathname);
  if (catalogMatch) {
    const type = safeDecode(catalogMatch[1]);
    const id = safeDecode(catalogMatch[2]);
    if (!type || !id) return json({ error: 'invalid_id' }, 400);
    const extra = Object.fromEntries(url.searchParams);
    if (catalogMatch[3]) {
      const rawExtra = catalogMatch[3].includes('=')
        ? catalogMatch[3]
        : (safeDecode(catalogMatch[3]) || catalogMatch[3]);
      Object.assign(extra, Object.fromEntries(new URLSearchParams(rawExtra)));
    }
    const result = await core.handleCatalog(type, id, cfg, extra);
    return json(result, 200, result.cacheMaxAge || 60, method);
  }

  const metaMatch = /^\/meta\/([^/]+)\/(.+)\.json$/.exec(pathname);
  if (metaMatch) {
    const type = safeDecode(metaMatch[1]);
    const id = safeDecode(metaMatch[2]);
    if (!type || !id) return json({ error: 'invalid_id' }, 400);
    const result = await core.handleMeta(type, id, cfg);
    return json(result, 200, result.cacheMaxAge || 60, method);
  }

  const streamMatch = /^\/stream\/([^/]+)\/(.+)\.json$/.exec(pathname);
  if (streamMatch) {
    const type = safeDecode(streamMatch[1]);
    const id = safeDecode(streamMatch[2]);
    if (!type || !id) return json({ error: 'invalid_id' }, 400);
    const result = await streamResult(type, id, request, env, ctx, cfg);
    const cacheSecs = id.startsWith('rlch:') && env?.M3U_PROXY_SECRET ? 0 : (result.cacheMaxAge || 0);
    return json(result, 200, cacheSecs, method);
  }

  return json({ error: 'not_found' }, 404, 0, method);
}

export default {
  fetch(request, env, ctx) {
    try { config.reload(env || {}); } catch (error) { console.error('[Worker config]', error?.message); }
    const url = new URL(request.url);
    const rawPathname = url.pathname.replace(/\/+$/, '') || '/';
    const parsed = parseAddonPath(rawPathname);
    return requestScope.run(
      () => route(request, env, ctx, { ...parsed, rawPathname }),
      {
        maxSubrequests: WORKER_MAX_SUBREQUESTS,
        ultrapelishdCookies: parsed.cookies,
      },
    ).catch((error) => {
      console.error('[Worker request]', error?.message);
      return json({ error: 'internal_error' }, 500);
    });
  },
};
