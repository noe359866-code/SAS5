'use strict';

/**
 * API de Stremio: configurador, manifest, catálogos, fichas, streams y proxy M3U.
 *
 * Todas las rutas aceptan el prefijo de configuración personal
 * (`/<segmento>/manifest.json`, `/<segmento>/catalog/…`, `/<segmento>/configure`):
 * `lib/addonRoute.js` lo interpreta y `lib/userConfig.js` lo aplica.
 */
const path = require('node:path');
const { Readable } = require('node:stream');
const express = require('express');
const addonInterface = require('../addon');
const core = require('../lib/core');
const m3uProxy = require('../lib/m3uProxy');
const config = require('../lib/config');
const requestScope = require('../lib/requestScope');
const { parseAddonPath } = require('../lib/addonRoute');
const configurePage = require('../lib/configurePage');
const aportar = require('../lib/aportar');

const app = express();
app.disable('x-powered-by');

app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, POST, OPTIONS');
  res.setHeader('Access-Control-Max-Age', '86400');
  if (req.method === 'OPTIONS') return res.status(204).end();
  return next();
});

function requestOrigin(req) {
  const host = req.headers['x-forwarded-host'] || req.headers.host || `localhost:${config.port}`;
  const proto = req.headers['x-forwarded-proto'] || (req.secure ? 'https' : 'http');
  return `${proto}://${host}`;
}

function wantsHtml(req) {
  return /(?:^|[\s,;])text\/html/i.test(String(req.headers.accept || ''));
}

// Vercel puede enviar la ruta real en x-matched-path; además toda petición puede
// llegar con el prefijo de configuración (o de sesión) que Stremio guardó.
app.use((req, res, next) => {
  const matchedPath = req.headers['x-matched-path'];
  if (matchedPath && (req.url === '/api' || req.url.startsWith('/api?'))) req.url = matchedPath;
  const qIndex = req.url.indexOf('?');
  const rawPath = qIndex >= 0 ? req.url.slice(0, qIndex) : req.url;
  const search = qIndex >= 0 ? req.url.slice(qIndex) : '';

  const route = parseAddonPath(rawPath);
  req.addonRoute = route;

  if (route.redirectTo) return res.redirect(302, `${route.redirectTo}${search}`);
  if (route.invalidConfig) {
    return res.status(404).json({
      error: 'invalid_config',
      hint: 'El enlace de configuración está roto. Abre /configure para generar uno nuevo.',
    });
  }
  if (route.pathname !== rawPath) req.url = `${route.pathname}${search}`;
  if (route.cookies) {
    return requestScope.run(() => next(), { ultrapelishdCookies: route.cookies });
  }
  return next();
});

function currentConfig(req) {
  return req.addonRoute?.cfg || null;
}

function sendProxyResponse(res, response) {
  res.status(response.status);
  response.headers.forEach((value, name) => res.setHeader(name, value));
  if (!response.body) return res.end();
  return Readable.fromWeb(response.body).pipe(res);
}

async function streamResult(type, id, req, cfg) {
  const result = await core.handleStream(type, id, cfg);
  if (!id.startsWith('rlch:')) return result;
  const secret = process.env.M3U_PROXY_SECRET;
  if (!secret || String(secret).length < 24) {
    return result;
  }
  try {
    result.streams = await m3uProxy.maskedStreams(result.streams, { origin: requestOrigin(req), secret });
  } catch (error) {
    console.error('[API m3uProxy]', error?.message);
  }
  return result;
}

/** Página de configuración: la misma en `/configure` y `/<cfg>/configure`. */
function configureResponse(req, res) {
  const html = configurePage.renderConfigurePage({
    origin: requestOrigin(req),
    cfg: currentConfig(req),
    version: addonInterface.manifest.version,
    addonName: config.addonName,
  });
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=300');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'no-referrer');
  return res.send(html);
}

app.get('/configure', configureResponse);

/* ------------------------------------------------------------------ *
 * Aportes de la comunidad (/aportar)
 * ------------------------------------------------------------------ */

/** Cuerpo crudo del POST. No hay body parser global y esta es la única ruta que
 *  lo necesita; el tope evita que un envío enorme ocupe memoria. */
function readRawBody(req, limitBytes = 32 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let tooBig = false;
    req.on('data', (chunk) => {
      if (tooBig) return;
      size += chunk.length;
      if (size > limitBytes) {
        tooBig = true;
        reject(new Error('body_too_large'));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => { if (!tooBig) resolve(Buffer.concat(chunks).toString('utf8')); });
    req.on('error', (err) => { if (!tooBig) reject(err); });
  });
}

function clientIp(req) {
  const forwarded = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return forwarded || req.socket?.remoteAddress || '';
}

function pageHeaders(res, cacheSeconds) {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', cacheSeconds > 0 ? `public, max-age=${cacheSeconds}` : 'no-store');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'no-referrer');
}

function aportePage(req, extra = {}) {
  return aportar.renderPage({
    origin: requestOrigin(req),
    addonName: config.addonName,
    version: addonInterface.manifest.version,
    ...extra,
  });
}

app.get('/aportar', async (req, res) => {
  pageHeaders(res, 60);
  res.send(await aportePage(req));
});

app.post('/aportar', async (req, res) => {
  let bodyText = '';
  try {
    bodyText = await readRawBody(req);
  } catch (err) {
    pageHeaders(res, 0);
    if (err?.message === 'body_too_large') {
      return res.status(413).send(await aportePage(req, {
        result: { ok: false, title: 'Formulario demasiado grande', message: 'El envío pasa de 32 KB.' },
      }));
    }
    return res.status(400).end();
  }

  const outcome = await aportar.handleSubmission({
    bodyText,
    contentType: String(req.headers['content-type'] || ''),
    ip: clientIp(req),
    // Sin ctx que aparcar: Node mantiene vivo el proceso hasta que el aviso
    // termina (el dispatch es corto y nunca rechaza).
    afterAccept: (promise) => { promise.catch(() => {}); },
  });
  const result = aportar.bannerOf(outcome.result);

  if (/application\/json/i.test(String(req.headers.accept || ''))) {
    return res.status(outcome.status).json(outcome.result?.ok
      ? { ok: true, id: outcome.result.id, status: outcome.result.status }
      : { ok: false, error: outcome.result?.error, message: result.message });
  }

  pageHeaders(res, 0);
  res.status(outcome.status).send(await aportePage(req, { values: outcome.values, result }));
});

app.get('/', (req, res) => {
  if (wantsHtml(req)) return configureResponse(req, res);
  return res.redirect(302, `${req.addonRoute?.prefix || ''}/manifest.json`);
});

app.get('/healthz', (req, res) => res.json({
  ok: true,
  addon: addonInterface.manifest.id,
  version: addonInterface.manifest.version,
  catalogs: core.buildManifest(null, currentConfig(req)).catalogs.length,
  channelsOnly: false,
  providers: core.STREAM_PROVIDERS_LIST,
  configurable: true,
  configure: '/configure',
  config: currentConfig(req) ? core.userConfig.compact(currentConfig(req)) : null,
  m3uProxyConfigured: Boolean(process.env.M3U_PROXY_SECRET),
  comunidad: {
    configured: config.comunidadConfigured,
    missing: config.comunidadGap || [],
    aportar: '/aportar',
  },
  ultrapelishdSessionConfigured: Boolean(
    config.ultrapelishdCookies?.mm_member || req.addonRoute?.cookies?.mm_member,
  ),
}));

app.get('/assets/logo.png', (_req, res) => {
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.sendFile(path.join(__dirname, '..', 'assets', 'logo.png'));
});

app.get(['/manifest.json', '/api/manifest.json'], (req, res) => {
  res.setHeader('Cache-Control', 'public, max-age=300');
  res.json(core.buildManifest(`${requestOrigin(req)}/assets/logo.png`, currentConfig(req)));
});

async function catalogRoute(req, res) {
  const type = req.params.type;
  const id = req.params.id;
  const extra = { ...req.query };
  if (req.params.extra) {
    const rawExtra = req.params.extra.includes('=')
      ? req.params.extra
      : (() => { try { return decodeURIComponent(req.params.extra); } catch { return req.params.extra; } })();
    Object.assign(extra, Object.fromEntries(new URLSearchParams(rawExtra)));
  }
  const result = await core.handleCatalog(type, id, currentConfig(req), extra);
  res.setHeader('Cache-Control', `public, max-age=${result.cacheMaxAge || 60}`);
  res.json(result);
}
app.get('/catalog/:type/:id.json', catalogRoute);
app.get('/catalog/:type/:id/:extra.json', catalogRoute);
app.get('/meta/:type/:id.json', async (req, res) => {
  res.setHeader('Cache-Control', 'public, max-age=300');
  res.json(await core.handleMeta(req.params.type, req.params.id, currentConfig(req)));
});
app.get('/stream/:type/:id.json', async (req, res) => {
  const result = await streamResult(req.params.type, req.params.id, req, currentConfig(req));
  res.setHeader('Cache-Control', core.streamCacheControl(result.cacheMaxAge));
  res.json(result);
});
app.get('/__channel/:token', async (req, res) => {
  try {
    const response = await m3uProxy.proxyRequest(req, req.params.token, {
      secret: process.env.M3U_PROXY_SECRET,
      origin: requestOrigin(req),
    });
    return sendProxyResponse(res, response);
  } catch {
    return res.status(502).end();
  }
});

app.use((_req, res) => res.status(404).json({ error: 'not_found' }));
app.use((err, _req, res, _next) => {
  console.error('[API]', err && err.message);
  if (!res.headersSent) res.status(500).json({ error: 'internal_error' });
});

module.exports = app;
