'use strict';

/**
 * El verificador y descartador de canales, de punta a punta y sin red externa.
 *
 * Se levanta un servidor HLS local, se escriben semillas de prueba en un
 * directorio temporal y se ejecuta `scripts/channels-prune-probe.mjs` como lo
 * hace la Action. Lo que se fija aquí:
 *
 *   - una primera muerte NO descarta: hace falta una segunda ejecución;
 *   - lo transitorio (5xx, 403) se conserva y no suma strikes;
 *   - un descarte masivo bloquea la escritura de la semilla (guarda);
 *   - lo descartado queda en cuarentena y se puede restaurar;
 *   - `--dry-run` no escribe nada;
 *   - iptvgo.cc: la playlist comprobada no se presenta como «verificada»;
 *   - deportes: la lista aporta señales nuevas, una muerte no descarta, y un
 *     día sin red no degrada la semilla a «sin verificar».
 */

const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');

const ROOT = path.join(__dirname, '..');
const SCRIPT = path.join(ROOT, 'scripts', 'channels-prune-probe.mjs');
const QUARANTINE_SCRIPT = path.join(ROOT, 'scripts', 'channels-quarantine.mjs');

const TS_SEGMENT = Buffer.concat([Buffer.from([0x47, 0x40, 0x00, 0x10]), Buffer.alloc(1020, 0x11)]);
const MASTER = '#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=800000\nv.m3u8\n';
const MEDIA = '#EXTM3U\n#EXT-X-VERSION:3\n#EXTINF:6.0,\nseg.ts\n';

let server;
let serverOk;
let base;
let baseOk;

const handler = (req, res) => {
    const p = new URL(req.url, 'http://x').pathname;
    const hls = (body) => { res.writeHead(200, { 'content-type': 'application/vnd.apple.mpegurl' }); res.end(body); };
    if (p.startsWith('/ok/')) {
      if (p.endsWith('master.m3u8')) return hls(MASTER);
      if (p.endsWith('v.m3u8')) return hls(MEDIA);
      if (p.endsWith('seg.ts')) { res.writeHead(200, { 'content-type': 'video/mp2t' }); return res.end(TS_SEGMENT); }
    }
    if (p.startsWith('/playlist/')) return hls(MEDIA);
    // La misma lista, servida desde el otro origen: así una prueba puede tener
    // señales sanas y caídas en hosts distintos.
    if (p === '/sports.m3u' || p === '/sports-ok.m3u') {
      const origin = p === '/sports-ok.m3u' ? baseOk : base;
      res.writeHead(200, { 'content-type': 'application/x-mpegurl' });
      return res.end([
        '#EXTM3U',
        '#EXTINF:-1 tvg-logo="http://logo/espn.png",ESPN Latin America (1080p)',
        `${origin}/ok/espn-lista/master.m3u8`,
        '#EXTINF:-1,ESPN 2 Latin America',
        `${origin}/ok/espn2-lista/master.m3u8`,
        '#EXTINF:-1,Canal que no es de deportes',
        `${origin}/ok/otro/master.m3u8`,
      ].join('\n'));
    }
    if (p.startsWith('/dead/')) { res.writeHead(404, { 'content-type': 'text/html' }); return res.end('<html>404</html>'); }
    if (p.startsWith('/caido/')) { res.writeHead(503); return res.end('Service Unavailable'); }
    if (p.startsWith('/bloqueado/')) { res.writeHead(403); return res.end('Forbidden'); }
    res.writeHead(404); res.end('x');
};

before(async () => {
  server = http.createServer(handler);
  serverOk = http.createServer(handler);
  await Promise.all([
    new Promise((resolve) => server.listen(0, '127.0.0.1', resolve)),
    new Promise((resolve) => serverOk.listen(0, '127.0.0.1', resolve)),
  ]);
  base = `http://127.0.0.1:${server.address().port}`;
  baseOk = `http://127.0.0.1:${serverOk.address().port}`;
});

after(() => Promise.all([server, serverOk].map((s) => new Promise((resolve) => {
  s.closeAllConnections?.();
  s.close(() => resolve());
}))));

function workspace() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'channels-prune-'));
  fs.mkdirSync(path.join(dir, 'lib', 'data'), { recursive: true });
  return dir;
}

function writeSeed(dir, name, items) {
  fs.writeFileSync(path.join(dir, 'lib', 'data', name), `${JSON.stringify(items, null, 1)}\n`);
}

function readSeed(dir, name) {
  return JSON.parse(fs.readFileSync(path.join(dir, 'lib', 'data', name), 'utf8'));
}

function run(script, args, cwd, env = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [script, ...args], {
      cwd,
      env: { ...process.env, CHANNELS_PRUNE_CONCURRENCY: '8', ...env },
    });
    let out = '';
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { out += d; });
    child.on('close', (code) => (code === 0 ? resolve(out) : reject(new Error(`exit ${code}\n${out}`))));
  });
}

// Pausa de confirmación corta: el comportamiento es el mismo y el test no
// espera 1,5 s por cada canal muerto.
const prune = (dir, args = []) => run(SCRIPT, [
  '--only=direct,iptvgo', '--concurrency=8', '--confirm-ms=40', ...args,
], dir);
const report = (dir) => JSON.parse(fs.readFileSync(path.join(dir, '.probe', 'channels-prune.json'), 'utf8'));

const direct = (i, kind, origin = base) => ({
  name: `Canal ${kind} ${i}`, slug: `canal-${kind}-${i}`, category: 'cine', logo: '',
  url: `${origin}/${kind}/${i}/master.m3u8`, ua: '', ref: '',
});
const panel = (i, kind, country = 'Nicaragua') => ({
  name: `Panel ${kind} ${i}`, slug: `panel-${kind}-${i}`, category: 'cine', country, logo: '',
  url: `${base}/${kind}/${i}.m3u8`, ua: '', ref: '', unverified: true,
});

/** Semillas de prueba: 40 vivas, 10 muertas, 5 con 5xx y 5 con 403. */
function seedWorkspace() {
  const dir = workspace();
  const seed = [];
  for (let i = 0; i < 40; i++) seed.push(direct(i, 'ok'));
  for (let i = 0; i < 10; i++) seed.push(direct(i, 'dead'));
  for (let i = 0; i < 5; i++) seed.push(direct(i, 'caido'));
  for (let i = 0; i < 5; i++) seed.push(direct(i, 'bloqueado'));
  writeSeed(dir, 'liveChannelsSeed.json', seed);

  const tvclub = [];
  for (let i = 0; i < 55; i++) {
    tvclub.push({
      name: `TV ${i}`, slug: `tv-${i}`, topic: 'cine', country: 'México', logo: '',
      url: `${base}/ok/tv${i}/master.m3u8`,
    });
  }
  writeSeed(dir, 'liveChannelsTvclubSeed.json', tvclub);

  const ent = [];
  for (let i = 0; i < 5; i++) {
    ent.push({
      name: `ENT ${i}`, slug: `ent-${i}`, topic: 'cine', country: 'ENT', logo: '',
      url: `${base}/ok/ent${i}/master.m3u8`, unverified: false,
    });
  }
  writeSeed(dir, 'liveChannelsEntSeed.json', ent);

  const unv = [];
  for (let i = 0; i < 60; i++) unv.push(panel(i, 'playlist'));
  for (let i = 0; i < 5; i++) unv.push(panel(i, 'dead'));
  writeSeed(dir, 'liveChannelsUnverifiedSeed.json', unv);

  const mega = [];
  for (let i = 0; i < 520; i++) {
    mega.push({
      name: `Mega ${i}`, slug: `mega-${i}`, topic: 'cine', country: 'México', logo: '',
      url: `${base}/playlist/m${i}.m3u8`, unverified: true,
    });
  }
  writeSeed(dir, 'liveChannelsMegaSeed.json', mega);
  return dir;
}

describe('channels-prune-probe: flujo completo', () => {
  test('una primera muerte no descarta; lo transitorio se conserva; la segunda ejecución descarta y pone en cuarentena', async () => {
    const dir = seedWorkspace();

    // ── Primera ejecución: nada se descarta ──
    await prune(dir);
    assert.equal(readSeed(dir, 'liveChannelsSeed.json').length, 60, 'una sola muerte no borra canales');
    assert.equal(readSeed(dir, 'liveChannelsUnverifiedSeed.json').length, 65);
    const first = report(dir);
    const seedRow = first.direct.seeds.find((s) => s.path.endsWith('liveChannelsSeed.json'));
    assert.equal(seedRow.stats.alive, 40);
    assert.equal(seedRow.stats.pending, 10, 'los 404 quedan en observación');
    assert.equal(seedRow.stats.unknown, 10, '5xx y 403 no son veredicto');
    assert.equal(seedRow.stats.dead, 0);

    const ledger = JSON.parse(fs.readFileSync(path.join(dir, '.probe', 'channels-health.json'), 'utf8'));
    const entries = Object.values(ledger.urls);
    assert.equal(entries.filter((e) => e.strikes === 1 && e.last === 'dead').length, 15, '10 directas + 5 del panel');
    assert.equal(entries.length, 15, 'lo transitorio no suma strikes ni ensucia el libro mayor');

    // iptvgo: la playlist responde, pero eso no es «señal verificada».
    const unv = readSeed(dir, 'liveChannelsUnverifiedSeed.json');
    assert.equal(unv.filter((x) => x.playlistOk === true).length, 60);
    assert.equal(unv.every((x) => x.unverified === true), true);

    // ── Segunda ejecución: los muertos acumulan su segundo strike ──
    await prune(dir);
    assert.equal(readSeed(dir, 'liveChannelsSeed.json').length, 50, 'caen los 10 muertos; 5xx y 403 siguen');
    assert.equal(readSeed(dir, 'liveChannelsUnverifiedSeed.json').length, 60);
    const names = readSeed(dir, 'liveChannelsSeed.json').map((x) => x.name);
    assert.equal(names.some((n) => /caido|bloqueado/.test(n)), true, 'lo transitorio nunca se descarta');

    const quarantine = JSON.parse(fs.readFileSync(path.join(dir, '.probe', 'channels-quarantine.json'), 'utf8'));
    assert.equal(quarantine.items.length, 15);
    const q = quarantine.items.find((item) => item.seed.endsWith('liveChannelsSeed.json'));
    assert.equal(q.reason, 'maestra-http-404');
    assert.equal(q.strikes, 2);
    assert.equal(q.entry.name, q.name, 'la cuarentena guarda la entrada original');

    // ── Restaurar devuelve los canales y borra sus strikes ──
    await run(QUARANTINE_SCRIPT, ['restore', '--all'], dir);
    assert.equal(readSeed(dir, 'liveChannelsSeed.json').length, 60);
    assert.equal(readSeed(dir, 'liveChannelsUnverifiedSeed.json').length, 65);
    const afterRestore = JSON.parse(fs.readFileSync(path.join(dir, '.probe', 'channels-health.json'), 'utf8'));
    assert.equal(Object.values(afterRestore.urls).filter((e) => e.strikes >= 2).length, 0);
  });

  test('--dry-run no escribe semillas, libro mayor ni cuarentena', async () => {
    const dir = seedWorkspace();
    await prune(dir, ['--dry-run']);
    assert.equal(readSeed(dir, 'liveChannelsSeed.json').length, 60);
    assert.equal(fs.existsSync(path.join(dir, '.probe', 'channels-health.json')), false);
    assert.equal(fs.existsSync(path.join(dir, '.probe', 'channels-quarantine.json')), false);
    assert.equal(report(dir).dryRun, true);
    assert.equal(report(dir).direct.seeds[0].written, false);
  });

  test('un descarte masivo bloquea la escritura de la semilla', async () => {
    const dir = workspace();
    const seed = [];
    for (let i = 0; i < 60; i++) seed.push(direct(i, 'ok'));
    for (let i = 0; i < 20; i++) seed.push(direct(i, 'dead'));
    writeSeed(dir, 'liveChannelsSeed.json', seed);
    await prune(dir);
    await prune(dir);
    assert.equal(readSeed(dir, 'liveChannelsSeed.json').length, 80, 'la guarda del 20 % impide escribir');
    const row = report(dir).direct.seeds.find((s) => s.path.endsWith('liveChannelsSeed.json'));
    assert.equal(row.written, false);
    assert.match(row.guard.reason, /descarte excesivo/);
    assert.ok(report(dir).warnings.some((w) => /descarte excesivo/.test(w)));
  });

  test('un host entero caído no descarta sus canales', async () => {
    const dir = workspace();
    const seed = [];
    // 50 señales de un host que solo devuelve 503: proveedor caído, no canales
    // muertos. Las 10 vivas viven en otro host, para que no se contamine.
    for (let i = 0; i < 50; i++) seed.push(direct(i, 'caido'));
    for (let i = 0; i < 10; i++) seed.push(direct(i, 'ok', baseOk));
    writeSeed(dir, 'liveChannelsSeed.json', seed);
    await prune(dir);
    assert.equal(readSeed(dir, 'liveChannelsSeed.json').length, 60);
    const row = report(dir).direct.seeds.find((s) => s.path.endsWith('liveChannelsSeed.json'));
    assert.equal(row.stats.hostDown, 50, 'las 50 señales del host caído se conservan sin strikes');
    assert.ok(report(dir).direct.downHosts.length >= 1);
  });

  test('la guarda de descarte incluye entradas que fallan filtros estáticos', async () => {
    const dir = workspace();
    const seed = Array.from({ length: 75 }, (_, i) => direct(i, 'ok'));
    for (let i = 0; i < 25; i++) {
      seed.push({
        name: `Canal URL inválida ${i}`, slug: `canal-invalido-${i}`, category: 'cine', logo: '',
        url: `ftp://invalid.example/${i}.m3u8`,
      });
    }
    writeSeed(dir, 'liveChannelsSeed.json', seed);
    await run(SCRIPT, ['--only=direct', '--concurrency=8', '--confirm-ms=0'], dir);

    assert.equal(readSeed(dir, 'liveChannelsSeed.json').length, 100, 'no se escribe la poda estática del 25 %');
    const row = report(dir).direct.seeds.find((s) => s.path.endsWith('liveChannelsSeed.json'));
    assert.equal(row.stats.static, 25);
    assert.equal(row.written, false);
    assert.match(row.guard.reason, /descarte excesivo: 25/);
  });

  test('el verificador se detiene ante JSON de semilla corrupto y no lo trata como una lista vacía', async () => {
    const dir = workspace();
    const file = path.join(dir, 'lib', 'data', 'liveChannelsSeed.json');
    const corrupt = '[{ canal roto';
    fs.writeFileSync(file, corrupt);

    await assert.rejects(prune(dir), /Semilla JSON inválida/);
    assert.equal(fs.readFileSync(file, 'utf8'), corrupt);
  });

  test('un filtro estático masivo en iptvgo también bloquea la escritura', async () => {
    const dir = workspace();
    const seed = [];
    for (let i = 0; i < 60; i++) seed.push(panel(i, 'playlist'));
    for (let i = 0; i < 20; i++) {
      seed.push({ ...panel(i, 'playlist'), name: `No events ${i}`, slug: `no-events-${i}` });
    }
    writeSeed(dir, 'liveChannelsUnverifiedSeed.json', seed);
    await run(SCRIPT, ['--only=iptvgo', '--skip-iptvgo-http'], dir);

    assert.equal(readSeed(dir, 'liveChannelsUnverifiedSeed.json').length, 80);
    const row = report(dir).iptvgo.seeds.find((s) => s.path.endsWith('liveChannelsUnverifiedSeed.json'));
    assert.equal(row.stats.static, 20);
    assert.equal(row.written, false);
    assert.match(row.guard.reason, /descarte excesivo: 25/);
  });
});

describe('channels-prune-probe: deportes curados', () => {
  // Sin las URL de respaldo (apuntan a internet) la prueba es hermética.
  const sports = (dir, args = [], env = {}) => run(SCRIPT, ['--only=sports', '--confirm-ms=40', ...args], dir, {
    CHANNELS_PRUNE_SPORTS_FALLBACKS: '0', ...env,
  });
  const entry = (slug, name, kind) => ({
    name, slug, topic: 'deportes', country: '', logo: '',
    url: `${base}/${kind}/${slug}/master.m3u8`, ref: '', unverified: false,
  });
  // `base` se fija en `before()`, después de definir las suites: se evalúa aquí.
  const sportsList = () => `${base}/sports.m3u`;

  test('la lista aporta señales vivas; una muerte no descarta hasta la segunda ejecución, y queda en cuarentena', async () => {
    const dir = workspace();
    writeSeed(dir, 'liveChannelsSportsSeed.json', [
      entry('espn', 'ESPN', 'ok'),
      entry('espn2', 'ESPN 2', 'dead'),
      entry('fox-sports-1', 'Fox Sports 1', 'caido'),
    ]);
    const find = (kind, slug) => readSeed(dir, 'liveChannelsSportsSeed.json')
      .find((e) => e.url === `${base}/${kind}/${slug}/master.m3u8`);

    // ── Primera ejecución: la muerte se conserva, la lista rescata el canal ──
    await sports(dir, [], { CHANNELS_PRUNE_SPORTS_LISTS: sportsList() });
    let seed = readSeed(dir, 'liveChannelsSportsSeed.json');
    assert.equal(seed.length, 5, '3 que estaban + 2 nuevas de la lista');
    assert.equal(find('ok', 'espn').unverified, false);
    assert.equal(find('dead', 'espn2').unverified, true, 'una sola muerte no descarta');
    assert.equal(find('caido', 'fox-sports-1').unverified, true, 'un 5xx se conserva');
    assert.equal(find('ok', 'espn2-lista').unverified, false, 'la lista aporta una señal viva');
    assert.equal(seed.some((e) => /otro/.test(e.url)), false, 'lo que no es de deportes no entra');
    assert.equal(seed.every((e) => e.topic === 'deportes' && e.country === ''), true);
    const first = report(dir).sports;
    assert.equal(first.listsOk, 1);
    assert.equal(first.alive, 3);
    assert.equal(first.droppedKnown, 0);

    // ── Segunda ejecución: el 404 acumula su segundo strike y cae ──
    await sports(dir, [], { CHANNELS_PRUNE_SPORTS_LISTS: sportsList() });
    seed = readSeed(dir, 'liveChannelsSportsSeed.json');
    assert.equal(seed.length, 4);
    assert.equal(find('dead', 'espn2'), undefined, 'la muerte confirmada se descarta');
    assert.equal(find('caido', 'fox-sports-1').unverified, true, 'lo transitorio nunca se descarta');
    assert.equal(find('ok', 'espn2-lista').unverified, false);

    const quarantine = JSON.parse(fs.readFileSync(path.join(dir, '.probe', 'channels-quarantine.json'), 'utf8'));
    assert.equal(quarantine.items.length, 1);
    assert.equal(quarantine.items[0].seed, 'lib/data/liveChannelsSportsSeed.json');
    assert.equal(quarantine.items[0].kind, 'deportes');
    assert.equal(quarantine.items[0].strikes, 2);
    assert.equal(quarantine.items[0].entry.slug, 'espn2', 'la cuarentena guarda la entrada original');

    // ── Restaurar lo devuelve ──
    await run(QUARANTINE_SCRIPT, ['restore', '--all'], dir);
    assert.equal(readSeed(dir, 'liveChannelsSportsSeed.json').length, 5);
  });

  test('si ninguna señal responde, la semilla no se degrada a «sin verificar»', async () => {
    const dir = workspace();
    writeSeed(dir, 'liveChannelsSportsSeed.json', [
      entry('espn', 'ESPN', 'dead'),
      entry('espn2', 'ESPN 2', 'dead'),
      entry('fox-sports-1', 'Fox Sports 1', 'caido'),
    ]);
    const file = path.join(dir, 'lib', 'data', 'liveChannelsSportsSeed.json');
    const before = fs.readFileSync(file, 'utf8');

    await sports(dir, [], { CHANNELS_PRUNE_SPORTS_LISTS: `${base}/no-existe.m3u` });

    assert.equal(fs.readFileSync(file, 'utf8'), before, 'la semilla queda idéntica');
    const r = report(dir).sports;
    assert.equal(r.listsOk, 0);
    assert.equal(r.alive, 0);
    assert.equal(r.written, false);
    assert.match(r.guard.reason, /ninguna señal respondió viva/);
    assert.ok(report(dir).warnings.some((w) => /ninguna señal respondió viva/.test(w)));
  });

  test('una señal viva nueva entra aunque el canal tenga tres señales antiguas sin verificar', async () => {
    const dir = workspace();
    // Tres señales de ESPN que hoy no dan veredicto (5xx): se conservan, pero
    // no pueden tapar una URL nueva que sí funciona.
    writeSeed(dir, 'liveChannelsSportsSeed.json', [
      entry('espn', 'ESPN', 'caido'),
      { ...entry('espn', 'ESPN', 'caido'), url: `${base}/caido/espn-b/master.m3u8` },
      { ...entry('espn', 'ESPN', 'caido'), url: `${base}/caido/espn-c/master.m3u8` },
    ]);
    await sports(dir, [], { CHANNELS_PRUNE_SPORTS_LISTS: `${baseOk}/sports-ok.m3u` });

    const seed = readSeed(dir, 'liveChannelsSportsSeed.json');
    const alive = seed.find((e) => e.url === `${baseOk}/ok/espn-lista/master.m3u8`);
    assert.ok(alive, 'la señal viva de la lista entra');
    assert.equal(alive.unverified, false);
    assert.equal(seed.filter((e) => e.slug === 'espn').length, 4, 'se conserva la señal previa aunque se exceda el cupo');
    assert.equal(seed.filter((e) => e.unverified === true).length, 3, 'las antiguas se conservan sin verificar');

    assert.equal(fs.existsSync(path.join(dir, '.probe', 'channels-quarantine.json')) &&
      JSON.parse(fs.readFileSync(path.join(dir, '.probe', 'channels-quarantine.json'), 'utf8')).items.length > 0, false);
  });

  test('reutiliza --fresh-verdicts sin resondear URLs vivas y degrada hosts con placa (--slate-check-local)', async () => {
    const dir = workspace();
    const seedItems = Array.from({ length: 55 }, (_, i) => ({
      name: `Canal ${i}`, slug: `canal-${i}`, category: 'cine', logo: '',
      url: `${baseOk}/ok/fresh-${i}/master.m3u8`,
    }));
    writeSeed(dir, 'liveChannelsSeed.json', seedItems);

    const freshPath = path.join(dir, '.probe', 'fresh.json');
    fs.mkdirSync(path.dirname(freshPath), { recursive: true });
    const entries = {};
    for (let i = 0; i < 55; i++) {
      entries[seedItems[i].url] = {
        verdict: 'alive', reason: 'ok', status: 200,
        segHash: `uniqhash${String(i).padStart(8, '0')}`,
        ts: Date.now(), source: 'test',
      };
    }
    fs.writeFileSync(freshPath, JSON.stringify({ version: 1, entries }));

    await prune(dir, [`--fresh-verdicts=${freshPath}`]);
    const r = report(dir).direct;
    assert.equal(r.freshReused, 55, 'reutiliza los 55 veredictos frescos sin repetir HTTP');
    assert.equal(r.seeds.find((s) => s.path === 'lib/data/liveChannelsSeed.json').stats.alive, 55);

    // Ahora probamos detección de placa wildcard con --slate-check-local
    const slateDir = workspace();
    const slateItems = Array.from({ length: 55 }, (_, i) => ({
      name: `Slate ${i}`, slug: `slate-${i}`, category: 'cine', logo: '',
      url: `${baseOk}/ok/slate-${i}/master.m3u8`,
    }));
    writeSeed(slateDir, 'liveChannelsSeed.json', slateItems);
    await prune(slateDir, ['--slate-check-local', '--slate-min-urls=10']);
    const rs = report(slateDir).direct;
    assert.equal(rs.slateHosts.length, 1, 'detecta el host con segHash idéntico');
    const row = rs.seeds.find((s) => s.path === 'lib/data/liveChannelsSeed.json');
    assert.equal(row.stats.alive, 0, 'ningún canal del host wildcard se reporta alive');
    assert.equal(row.stats.unknown, 55, 'se degradan a unknown sin descartar');
  });
});
