'use strict';

/**
 * Sonda de canales (`lib/channelProbe.js`) contra un servidor HLS local.
 *
 * Lo que se fija aquí es la regla que hace seguro el descarte: solo `dead` es
 * un veredicto de muerte, `dead` exige confirmación, y todo lo transitorio
 * (timeout, 403, 429, 5xx, reto de Cloudflare) queda en `unknown`. Sin red
 * externa: el servidor escucha en 127.0.0.1 y se apaga al terminar cada test.
 */

const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');

const probe = require('../lib/channelProbe');

const TS_SEGMENT = Buffer.concat([Buffer.from([0x47, 0x40, 0x00, 0x10]), Buffer.alloc(1020, 0x11)]);
const FMP4_SEGMENT = Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from('ftypiso5'), Buffer.alloc(512, 0x22)]);
const AAC_SEGMENT = Buffer.concat([Buffer.from([0xff, 0xf1, 0x50, 0x80]), Buffer.alloc(512, 0x33)]);

const MEDIA = (seg = 'seg1.ts') => `#EXTM3U\n#EXT-X-VERSION:3\n#EXT-X-TARGETDURATION:6\n#EXTINF:6.0,\n${seg}\n`;
const MASTER = (variants = ['v1.m3u8', 'v2.m3u8']) =>
  `#EXTM3U\n#EXT-X-VERSION:3\n${variants.map((v, i) => `#EXT-X-STREAM-INF:BANDWIDTH=${(i + 1) * 800000}\n${v}`).join('\n')}\n`;
const HTML = '<!doctype html><html><head><title>404</title></head><body>Not Found</body></html>';
const CHALLENGE = '<html><head><title>Just a moment...</title></head><body>Checking your browser before accessing. Cloudflare</body></html>';

/** Servidor de pruebas: el handler recibe (req, res, url) y decide. */
function startServer(handler) {
  const requests = [];
  const perPath = new Map();
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    requests.push({ path: url.pathname, headers: req.headers });
    // nº de orden de esta ruta (para simular respuestas inestables)
    const n = (perPath.get(url.pathname) || 0) + 1;
    perPath.set(url.pathname, n);
    handler(req, res, url, n);
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      resolve({
        base: `http://127.0.0.1:${server.address().port}`,
        requests,
        close: () => new Promise((done) => {
          server.closeAllConnections?.();
          server.close(() => done());
        }),
      });
    });
  });
}

const send = (res, status, body, type = 'application/vnd.apple.mpegurl') => {
  res.writeHead(status, { 'content-type': type });
  res.end(body);
};

/** Opciones rápidas: sin esperas reales, para que los tests no tarden. */
const fast = (extra = {}) => ({
  timeoutMs: 2000,
  retries: 0,
  confirmDelayMs: 0,
  sleepImpl: async () => {},
  ...extra,
});

/** Router por prefijo: `${ruta}:${estado}` → respuesta. */
function router(routes) {
  return (req, res, url, n) => {
    const route = routes[url.pathname];
    if (!route) return send(res, 404, HTML, 'text/html');
    return route(req, res, url, n);
  };
}

describe('channelProbe: cadena HLS completa', () => {
  let server;
  before(async () => { server = await startServer(router({
    '/ok/master.m3u8': (req, res) => send(res, 200, MASTER()),
    '/ok/v1.m3u8': (req, res) => send(res, 200, MEDIA()),
    '/ok/v2.m3u8': (req, res) => send(res, 200, MEDIA()),
    '/ok/seg1.ts': (req, res) => send(res, 200, TS_SEGMENT, 'video/mp2t'),
    // La primera variante cae; la segunda sirve.
    '/fallback/master.m3u8': (req, res) => send(res, 200, MASTER(['rota.m3u8', 'v2.m3u8'])),
    '/fallback/rota.m3u8': (req, res) => send(res, 404, HTML, 'text/html'),
    '/fallback/v2.m3u8': (req, res) => send(res, 200, MEDIA()),
    '/fallback/seg1.ts': (req, res) => send(res, 200, TS_SEGMENT, 'video/mp2t'),
    // Maestra que no existe.
    '/gone/master.m3u8': (req, res) => send(res, 404, HTML, 'text/html'),
    // Responde 200 pero con HTML.
    '/html/master.m3u8': (req, res) => send(res, 200, HTML, 'text/html'),
    // Responde 200 con una página de reto: no prueba que el canal muriera.
    '/reto/master.m3u8': (req, res) => send(res, 200, CHALLENGE, 'text/html'),
    // Segmento fantasma: la playlist existe pero el segmento no.
    '/fantasma/master.m3u8': (req, res) => send(res, 200, MEDIA()),
    '/fantasma/seg1.ts': (req, res) => send(res, 404, HTML, 'text/html'),
    // Segmento vacío con 200.
    '/vacio/master.m3u8': (req, res) => send(res, 200, MEDIA()),
    '/vacio/seg1.ts': (req, res) => send(res, 200, Buffer.alloc(0), 'video/mp2t'),
    // Segmento bloqueado: 403 nunca es muerte.
    '/bloqueo/master.m3u8': (req, res) => send(res, 200, MEDIA()),
    '/bloqueo/seg1.ts': (req, res) => send(res, 403, 'Forbidden', 'text/plain'),
    // Playlist sin segmentos.
    '/sin-segmentos/master.m3u8': (req, res) => send(res, 200, '#EXTM3U\n#EXT-X-VERSION:3\n#EXT-X-ENDLIST\n'),
    // fMP4 con mapa de inicialización y segmento cifrado.
    '/fmp4/master.m3u8': (req, res) => send(res, 200, MEDIA('seg1.m4s')),
    '/fmp4/seg1.m4s': (req, res) => send(res, 200, FMP4_SEGMENT, 'video/mp4'),
    '/cifrado/master.m3u8': (req, res) => send(res, 200,
      '#EXTM3U\n#EXT-X-VERSION:3\n#EXT-X-KEY:METHOD=AES-128,URI="key.bin"\n#EXTINF:6,\nseg1.ts\n'),
    '/cifrado/seg1.ts': (req, res) => send(res, 200, Buffer.alloc(512, 0x5a), 'application/octet-stream'),
    // Audio AAC solo.
    '/aac/master.m3u8': (req, res) => send(res, 200, MEDIA('seg1.aac')),
    '/aac/seg1.aac': (req, res) => send(res, 200, AAC_SEGMENT, 'audio/aac'),
    // Exige Referer del propio host.
    '/referer/master.m3u8': (req, res) => {
      if (!req.headers.referer) return send(res, 403, 'Forbidden', 'text/plain');
      return send(res, 200, MEDIA());
    },
    '/referer/seg1.ts': (req, res) => {
      if (!req.headers.referer) return send(res, 403, 'Forbidden', 'text/plain');
      return send(res, 200, TS_SEGMENT, 'video/mp2t');
    },
    // Exige un User-Agent concreto.
    '/ua/master.m3u8': (req, res) => {
      if (req.headers['user-agent'] !== 'MiReproductor/1.0') return send(res, 403, 'Forbidden', 'text/plain');
      return send(res, 200, MEDIA());
    },
    '/ua/seg1.ts': (req, res) => {
      if (req.headers['user-agent'] !== 'MiReproductor/1.0') return send(res, 403, 'Forbidden', 'text/plain');
      return send(res, 200, TS_SEGMENT, 'video/mp2t');
    },
    // Inestable: 503 en la primera lectura, luego sirve.
    '/inestable/master.m3u8': (req, res, url, n) => (n === 1
      ? send(res, 503, 'Service Unavailable', 'text/plain')
      : send(res, 200, MEDIA())),
    '/inestable/seg1.ts': (req, res) => send(res, 200, TS_SEGMENT, 'video/mp2t'),
    // Se recupera entre la sonda y su confirmación: no se descarta.
    '/resucita/master.m3u8': (req, res, url, n) => (n === 1
      ? send(res, 404, HTML, 'text/html')
      : send(res, 200, MEDIA())),
    '/resucita/seg1.ts': (req, res) => send(res, 200, TS_SEGMENT, 'video/mp2t'),
    // Rate limit.
    '/limite/master.m3u8': (req, res) => send(res, 429, 'Too Many Requests', 'text/plain'),
    // Nunca responde.
    '/lento/master.m3u8': () => {},
  })); });
  after(() => server.close());

  test('maestra → variante → segmento con bytes de vídeo: alive', async () => {
    const r = await probe.verifyHlsChain(`${server.base}/ok/master.m3u8`, fast());
    assert.equal(r.verdict, 'alive');
    assert.equal(r.reason, 'ok');
    assert.equal(r.hard, false);
  });

  test('si la primera variante cae, prueba la siguiente en vez de dar el canal por muerto', async () => {
    const r = await probe.verifyHlsChain(`${server.base}/fallback/master.m3u8`, fast());
    assert.equal(r.verdict, 'alive');
    assert.ok(server.requests.some((q) => q.path === '/fallback/rota.m3u8'));
  });

  test('maestra 404: dead con evidencia dura y confirmada con una segunda sonda', async () => {
    const before = server.requests.length;
    const r = await probe.verifyHlsChain(`${server.base}/gone/master.m3u8`, fast());
    assert.equal(r.verdict, 'dead');
    assert.equal(r.hard, true);
    assert.equal(r.reason, 'maestra-http-404');
    assert.equal(r.confirmed, true);
    assert.equal(server.requests.length - before, 2, 'la muerte exige dos lecturas de acuerdo');
  });

  test('200 con HTML en vez de manifiesto: dead', async () => {
    const r = await probe.verifyHlsChain(`${server.base}/html/master.m3u8`, fast());
    assert.equal(r.verdict, 'dead');
    assert.equal(r.hard, true);
    assert.equal(r.reason, 'maestra-no-hls');
  });

  test('200 con página de reto de Cloudflare: unknown (un bloqueo no es una muerte)', async () => {
    const r = await probe.verifyHlsChain(`${server.base}/reto/master.m3u8`, fast());
    assert.equal(r.verdict, 'unknown');
    assert.equal(r.reason, 'maestra-bloqueo-html');
  });

  test('playlist viva con segmento 404 (canal fantasma): dead', async () => {
    const r = await probe.verifyHlsChain(`${server.base}/fantasma/master.m3u8`, fast());
    assert.equal(r.verdict, 'dead');
    assert.equal(r.hard, true);
    assert.equal(r.reason, 'segmento-http-404');
  });

  test('segmento vacío con 200: dead', async () => {
    const r = await probe.verifyHlsChain(`${server.base}/vacio/master.m3u8`, fast());
    assert.equal(r.verdict, 'dead');
    assert.equal(r.reason, 'segmento-vacio');
  });

  test('segmento 403: unknown — desde CI un 403 suele ser un bloqueo, no un canal muerto', async () => {
    const r = await probe.verifyHlsChain(`${server.base}/bloqueo/master.m3u8`, fast());
    assert.equal(r.verdict, 'unknown');
    assert.equal(r.reason, 'segmento-http-403');
  });

  test('playlist sin segmentos: dead', async () => {
    const r = await probe.verifyHlsChain(`${server.base}/sin-segmentos/master.m3u8`, fast());
    assert.equal(r.verdict, 'dead');
    assert.equal(r.reason, 'playlist-sin-segmentos');
  });

  test('fMP4, segmento cifrado y audio AAC se reconocen como vídeo', async () => {
    for (const path of ['/fmp4/master.m3u8', '/cifrado/master.m3u8', '/aac/master.m3u8']) {
      const r = await probe.verifyHlsChain(`${server.base}${path}`, fast());
      assert.equal(r.verdict, 'alive', path);
    }
  });

  test('un host que exige Referer: se prueba con Origin+Referer y se anota el que sirvió', async () => {
    const r = await probe.verifyHlsChain(`${server.base}/referer/master.m3u8`, fast());
    assert.equal(r.verdict, 'alive');
    assert.equal(r.refUsed, `${server.base}/`);
  });

  test('un host que exige un UA propio: se usa el declarado y se anota', async () => {
    const r = await probe.verifyHlsChain(`${server.base}/ua/master.m3u8`, fast({ ua: 'MiReproductor/1.0' }));
    assert.equal(r.verdict, 'alive');
    assert.equal(r.uaUsed, 'MiReproductor/1.0');
  });

  test('503 transitorio: se reintenta y la señal acaba viva', async () => {
    const r = await probe.verifyHlsChain(`${server.base}/inestable/master.m3u8`, fast({ retries: 1 }));
    assert.equal(r.verdict, 'alive');
  });

  test('429: unknown, nunca death', async () => {
    const r = await probe.verifyHlsChain(`${server.base}/limite/master.m3u8`, fast());
    assert.equal(r.verdict, 'unknown');
    assert.equal(r.reason, 'maestra-http-429');
  });

  test('la confirmación ve la señal viva: baja a unknown y no se descarta', async () => {
    const r = await probe.verifyHlsChain(`${server.base}/resucita/master.m3u8`, fast({ confirmDelayMs: 1 }));
    assert.equal(r.verdict, 'unknown');
    assert.match(r.reason, /^confirmacion-discrepante/);
  });

  test('timeout: unknown', async () => {
    const r = await probe.verifyHlsChain(`${server.base}/lento/master.m3u8`, fast({ timeoutMs: 150 }));
    assert.equal(r.verdict, 'unknown');
    assert.equal(r.reason, 'maestra-timeout');
  });

  test('sin presupuesto no se toca la red y el resultado es unknown', async () => {
    const before = server.requests.length;
    const r = await probe.verifyHlsChain(`${server.base}/ok/master.m3u8`, fast({ deadline: Date.now() - 1 }));
    assert.equal(r.verdict, 'unknown');
    assert.equal(r.reason, 'presupuesto-agotado');
    assert.equal(server.requests.length, before);
  });

  test('la lectura del segmento va acotada y no cuelga la conexión', async () => {
    const r = await probe.verifyHlsChain(`${server.base}/ok/master.m3u8`, fast());
    assert.equal(r.verdict, 'alive');
    const seg = server.requests.find((q) => q.path === '/ok/seg1.ts');
    assert.ok(seg, 'el segmento se pidió');
  });
});

describe('channelProbe: sondeo ligero de playlist (iptvgo.cc)', () => {
  let server;
  before(async () => { server = await startServer(router({
    '/ok.m3u8': (req, res) => send(res, 200, MEDIA()),
    '/vacia.m3u8': (req, res) => send(res, 200, '#EXTM3U\n#EXT-X-VERSION:3\n'),
    '/html.m3u8': (req, res) => send(res, 200, HTML, 'text/html'),
    '/reto.m3u8': (req, res) => send(res, 200, CHALLENGE, 'text/html'),
    '/gone.m3u8': (req, res) => send(res, 404, HTML, 'text/html'),
    '/bloqueo.m3u8': (req, res) => send(res, 403, 'Forbidden', 'text/plain'),
    '/limite.m3u8': (req, res) => send(res, 429, 'Too Many Requests', 'text/plain'),
    '/caido.m3u8': (req, res) => send(res, 503, 'Service Unavailable', 'text/plain'),
    '/lento.m3u8': () => {},
  })); });
  after(() => server.close());

  test('playlist con entradas: alive', async () => {
    const r = await probe.verifyPlaylist(`${server.base}/ok.m3u8`, fast());
    assert.equal(r.verdict, 'alive');
  });

  test('playlist vacía o HTML: dead con evidencia dura', async () => {
    assert.equal((await probe.verifyPlaylist(`${server.base}/vacia.m3u8`, fast())).reason, 'playlist-vacia');
    assert.equal((await probe.verifyPlaylist(`${server.base}/html.m3u8`, fast())).reason, 'playlist-no-hls');
    const gone = await probe.verifyPlaylist(`${server.base}/gone.m3u8`, fast());
    assert.equal(gone.verdict, 'dead');
    assert.equal(gone.hard, true);
  });

  test('reto, 403, 429, 5xx y timeout: unknown', async () => {
    for (const [path, reason] of [
      ['/reto.m3u8', 'playlist-bloqueo-html'],
      ['/bloqueo.m3u8', 'playlist-http-403'],
      ['/limite.m3u8', 'playlist-http-429'],
      ['/caido.m3u8', 'playlist-http-503'],
    ]) {
      const r = await probe.verifyPlaylist(`${server.base}${path}`, fast());
      assert.equal(r.verdict, 'unknown', path);
      assert.equal(r.reason, reason, path);
    }
    const slow = await probe.verifyPlaylist(`${server.base}/lento.m3u8`, fast({ timeoutMs: 150 }));
    assert.equal(slow.verdict, 'unknown');
    assert.equal(slow.reason, 'playlist-timeout');
  });
});

describe('channelProbe: clasificación', () => {
  test('códigos HTTP: solo 404/405/410/451 son evidencia dura', () => {
    assert.equal(probe.statusClass(200), 'ok');
    assert.equal(probe.statusClass(206), 'ok');
    for (const status of [404, 405, 410, 451]) assert.equal(probe.statusClass(status), 'hard', String(status));
    assert.equal(probe.statusClass(401), 'soft');
    for (const status of [0, 403, 408, 429, 500, 502, 503, 504]) {
      assert.equal(probe.statusClass(status), 'transient', String(status));
    }
  });

  test('errores de red: DNS y conexión rechazada son muerte blanda; timeout y red son unknown', () => {
    assert.deepEqual(probe.classifyError({ cause: { code: 'ENOTFOUND' } }), { kind: 'dns', dead: 'soft' });
    assert.deepEqual(probe.classifyError({ cause: { code: 'ECONNREFUSED' } }), { kind: 'rechazado', dead: 'soft' });
    assert.deepEqual(probe.classifyError({ cause: { code: 'EAI_AGAIN' } }), { kind: 'dns-temporal', dead: null });
    assert.deepEqual(probe.classifyError({ name: 'AbortError' }), { kind: 'timeout', dead: null });
    assert.deepEqual(probe.classifyError({ cause: { code: 'ECONNRESET' } }), { kind: 'red', dead: null });
    assert.deepEqual(probe.classifyError({ cause: { code: 'ERR_INVALID_URL' } }), { kind: 'url-invalida', dead: 'hard' });
  });

  test('un error de red sale como unknown salvo que sea evidencia de muerte', () => {
    assert.equal(probe.classifyStatus(0, { kind: 'timeout', dead: null }, 'maestra').verdict, 'unknown');
    assert.equal(probe.classifyStatus(0, { kind: 'dns', dead: 'soft' }, 'maestra').verdict, 'dead');
    assert.equal(probe.classifyStatus(0, { kind: 'dns', dead: 'soft' }, 'maestra').hard, false);
    assert.equal(probe.classifyStatus(403, null, 'segmento').verdict, 'unknown');
  });

  test('reconocimiento de segmentos', () => {
    assert.equal(probe.looksLikeVideoSegment(TS_SEGMENT), true);
    assert.equal(probe.looksLikeVideoSegment(FMP4_SEGMENT), true);
    assert.equal(probe.looksLikeVideoSegment(AAC_SEGMENT), true);
    assert.equal(probe.looksLikeVideoSegment(Buffer.from(HTML)), false);
    assert.equal(probe.looksLikeVideoSegment(Buffer.from('#EXTM3U\n#EXTINF:6,\na.ts\n')), false);
    assert.equal(probe.looksLikeVideoSegment(Buffer.alloc(0)), false);
    // Cifrado: bytes opacos que no son una página de error.
    assert.equal(probe.looksLikeVideoSegment(Buffer.alloc(512, 7), { encrypted: true }), true);
    assert.equal(probe.looksLikeVideoSegment(Buffer.from(HTML), { encrypted: true, contentType: 'text/html' }), false);
  });

  test('variantes y primer segmento', () => {
    const base = 'https://cdn.example/live/master.m3u8';
    assert.deepEqual(probe.parseVariants(MASTER(['a.m3u8', 'b.m3u8']), base), [
      'https://cdn.example/live/a.m3u8',
      'https://cdn.example/live/b.m3u8',
    ]);
    assert.deepEqual(probe.parseVariants(MASTER(['a.m3u8', 'b.m3u8', 'c.m3u8']), base, 2).length, 2);
    assert.deepEqual(probe.firstSegmentRef(MEDIA('x.ts')), { ref: 'x.ts', encrypted: false });
    assert.equal(probe.firstSegmentRef('#EXTM3U\n#EXT-X-MAP:URI="init.mp4"\n').ref, 'init.mp4');
    assert.equal(probe.firstSegmentRef('#EXTM3U\n#EXT-X-KEY:METHOD=AES-128,URI="k"\n#EXTINF:6,\na.ts\n').encrypted, true);
    assert.equal(probe.firstSegmentRef('#EXTM3U\n#EXT-X-KEY:METHOD=NONE\n#EXTINF:6,\na.ts\n').encrypted, false);
  });
});

describe('channelProbe: freno por host', () => {
  test('limita la concurrencia por host y abre el circuito si nada responde vivo', async () => {
    const gate = new probe.HostGate({ maxPerHost: 2, circuitMinProbes: 4 });
    let active = 0;
    let peak = 0;
    const run = () => gate.run('http://a.example/1.m3u8', async () => {
      active += 1;
      peak = Math.max(peak, active);
      await new Promise((r) => setTimeout(r, 5));
      active -= 1;
      return { verdict: 'unknown', reason: 'x' };
    });
    await Promise.all(Array.from({ length: 8 }, run));
    assert.equal(peak, 2, 'nunca más de maxPerHost simultáneas');
    assert.equal(gate.isOpen('a.example'), true, 'sin ninguna señal viva, el circuito se abre');
    const skipped = await gate.run('http://a.example/2.m3u8', async () => { throw new Error('no debe llamarse'); });
    assert.equal(skipped.verdict, 'unknown');
    assert.equal(skipped.reason, 'host-caido');
  });

  test('con una señal viva el circuito no se abre', async () => {
    const gate = new probe.HostGate({ maxPerHost: 2, circuitMinProbes: 3 });
    for (const verdict of ['unknown', 'dead', 'alive', 'dead']) {
      await gate.run('http://b.example/1.m3u8', async () => ({ verdict }));
    }
    assert.equal(gate.isOpen('b.example'), false);
  });
});

describe('channelProbe: mejoras de fiabilidad (variantes, ventana, Retry-After, challenge, segHash, redactUrl)', () => {
  test('si el segmento de la variante 1 falla (404), rescata el canal probando la variante 2', async () => {
    const mockFetch = async (url) => {
      if (url.endsWith('/master.m3u8')) {
        return new Response(MASTER(['v1.m3u8', 'v2.m3u8']), { status: 200 });
      }
      if (url.endsWith('/v1.m3u8')) return new Response(MEDIA('v1-dead.ts'), { status: 200 });
      if (url.endsWith('/v1-dead.ts')) return new Response('gone', { status: 404 });
      if (url.endsWith('/v2.m3u8')) return new Response(MEDIA('v2-ok.ts'), { status: 200 });
      if (url.endsWith('/v2-ok.ts')) return new Response(TS_SEGMENT, { status: 206 });
      return new Response('', { status: 404 });
    };
    const r = await probe.verifyHlsChain('https://cdn.example/master.m3u8', {
      fetchImpl: mockFetch, sleepImpl: async () => {}, confirmDelayMs: 0, retries: 0,
    });
    assert.equal(r.verdict, 'alive');
    assert.equal(r.segFormat, 'ts');
    assert.match(r.segHash, /^[0-9a-f]{16}$/);
    assert.equal(r.variants, 2);
  });

  test('en directo con ventana deslizante, si el primer segmento da 404 prueba el último', async () => {
    const mockFetch = async (url) => {
      if (url.endsWith('/live.m3u8')) {
        return new Response('#EXTM3U\n#EXTINF:6,\nold.ts\n#EXTINF:6,\nmid.ts\n#EXTINF:6,\nfresh.ts\n', { status: 200 });
      }
      if (url.endsWith('/old.ts')) return new Response('', { status: 404 });
      if (url.endsWith('/fresh.ts')) return new Response(TS_SEGMENT, { status: 206 });
      return new Response('', { status: 404 });
    };
    const r = await probe.verifyHlsChain('https://cdn.example/live.m3u8', {
      fetchImpl: mockFetch, sleepImpl: async () => {}, confirmDelayMs: 0, retries: 0,
    });
    assert.equal(r.verdict, 'alive');
    assert.equal(r.segUrl, 'https://cdn.example/fresh.ts');
  });

  test('cf-mitigated: challenge en variante o segmento devuelve unknown (nunca dead)', async () => {
    const cfVariant = async (url) => {
      if (url.endsWith('/m.m3u8')) return new Response(MASTER(['v.m3u8']), { status: 200 });
      return new Response('blocked', { status: 200, headers: { 'cf-mitigated': 'challenge' } });
    };
    const rv = await probe.verifyHlsChain('https://cdn.example/m.m3u8', {
      fetchImpl: cfVariant, sleepImpl: async () => {}, confirmDelayMs: 0, retries: 0,
    });
    assert.equal(rv.verdict, 'unknown');
    assert.equal(rv.reason, 'variante-bloqueo-html');

    const cfSeg = async (url) => {
      if (url.endsWith('/m.m3u8')) return new Response(MEDIA('s.ts'), { status: 200 });
      return new Response('<html>Just a moment... Cloudflare</html>', {
        status: 200, headers: { 'content-type': 'text/html' },
      });
    };
    const rs = await probe.verifyHlsChain('https://cdn.example/m.m3u8', {
      fetchImpl: cfSeg, sleepImpl: async () => {}, confirmDelayMs: 0, retries: 0,
    });
    assert.equal(rs.verdict, 'unknown');
    assert.equal(rs.reason, 'segmento-bloqueo-html');
  });

  test('parseRetryAfterMs y reintento respetando Retry-After (acotado)', async () => {
    assert.equal(probe.parseRetryAfterMs('2'), 2000);
    assert.equal(probe.parseRetryAfterMs('999'), probe.MAX_RETRY_AFTER_MS);
    const future = new Date(Date.now() + 1500).toUTCString();
    const ms = probe.parseRetryAfterMs(future, Date.now());
    assert.ok(ms >= 0 && ms <= 3000);

    const slept = [];
    let calls = 0;
    const mockFetch = async () => {
      calls += 1;
      if (calls === 1) return new Response('slow', { status: 429, headers: { 'retry-after': '1' } });
      return new Response(MEDIA('ok.ts'), { status: 200 });
    };
    const r = await probe.verifyPlaylist('https://cdn.example/p.m3u8', {
      fetchImpl: mockFetch,
      sleepImpl: async (d) => { slept.push(d); },
      retries: 1,
      confirmDelayMs: 0,
    });
    assert.equal(r.verdict, 'alive');
    assert.deepEqual(slept, [1000]);
  });

  test('verifyPlaylist soporta confirm: true incluso con confirmDelayMs: 0', async () => {
    let calls = 0;
    const mockFetch = async () => {
      calls += 1;
      return calls === 1 ? new Response('', { status: 404 }) : new Response(MEDIA('ok.ts'), { status: 200 });
    };
    const r = await probe.verifyPlaylist('https://cdn.example/p.m3u8', {
      fetchImpl: mockFetch, sleepImpl: async () => {}, retries: 0, confirm: true, confirmDelayMs: 0,
    });
    assert.equal(calls, 2);
    assert.equal(r.verdict, 'unknown');
    assert.match(r.reason, /confirmacion-discrepante/);
  });

  test('redactUrl conserva el puerto y enmascara credenciales /live/ y /free/', () => {
    assert.equal(
      probe.redactUrl('http://user:pass@181.78.211.244:8005/free/ReachBot/Kip/5.m3u8?token=secret'),
      '181.78.211.244:8005/free/<cred>/5.m3u8?…',
    );
    assert.equal(
      probe.redactUrl('http://iptvgo.cc/live/Alice/Secret/99.m3u8'),
      'iptvgo.cc/live/<cred>/99.m3u8',
    );
  });

  test('looksLikeDirectMpegTs exige zancada 188 estricta y rechaza HTML/HLS', () => {
    const ts = Buffer.alloc(188 * 3 + 16, 0x22);
    ts[0] = 0x47; ts[188] = 0x47; ts[376] = 0x47;
    assert.equal(probe.looksLikeDirectMpegTs(ts, 'application/octet-stream'), true);
    assert.equal(probe.looksLikeDirectMpegTs(Buffer.from('<html>' + 'x'.repeat(500)), 'text/html'), false);
    assert.equal(probe.looksLikeDirectMpegTs(Buffer.alloc(400, 0x47), 'text/plain'), false);
  });
});

