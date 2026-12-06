'use strict';

const { describe, test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');

const execFileAsync = promisify(execFile);
const ROOT = path.join(__dirname, '..');
const ADD_SCRIPT = path.join(ROOT, 'scripts', 'channels-add.mjs');
const QUARANTINE_SCRIPT = path.join(ROOT, 'scripts', 'channels-quarantine.mjs');

function makeUniqueTs(tag) {
  const buf = Buffer.alloc(188 * 4, 0x11);
  buf[0] = 0x47;
  buf[188] = 0x47;
  buf[376] = 0x47;
  buf[564] = 0x47;
  Buffer.from(String(tag)).copy(buf, 8);
  return buf;
}

const SLATE_TS = makeUniqueTs('STATIC_WILDCARD_SLATE');

let server;
let base;
const tempDirs = [];

function mkTmp() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rl-add-'));
  tempDirs.push(dir);
  return dir;
}

async function runCli(script, args, cwd = ROOT) {
  const { stdout, stderr } = await execFileAsync(process.execPath, [script, ...args], {
    cwd, encoding: 'utf8', timeout: 20_000,
  });
  return { stdout, stderr };
}

before(async () => {
  server = http.createServer((req, res) => {
    const u = req.url || '/';
    if (u === '/remote.m3u') {
      res.writeHead(200, { 'Content-Type': 'audio/x-mpegurl' });
      return res.end([
        '#EXTM3U',
        '#EXTINF:-1 tvg-logo="https://img.example/r1.png" group-title="Nicaragua",Canal Remoto, HD',
        `${base}/ok/remoto/master.m3u8`,
        '#EXTINF:-1 tvg-logo="https://img.example/dead.png" group-title="Cine",Canal Muerto',
        `${base}/dead/master.m3u8`,
        '#EXTINF:-1 tvg-logo="https://img.example/web.png" group-title="Deportes",Solo Web',
        'https://www.twitch.tv/ejemplo',
      ].join('\n'));
    }
    if (u === '/play/a01') {
      res.writeHead(200, { 'Content-Type': 'text/html' });
      return res.end('<html>not m3u8</html>');
    }
    if (u === '/play/a01/index.m3u8') {
      res.writeHead(200, { 'Content-Type': 'application/vnd.apple.mpegurl' });
      return res.end('#EXTM3U\n#EXTINF:6,\n/ok/play/seg.ts\n');
    }
    if (u === '/raw-ts') {
      res.writeHead(200, { 'Content-Type': 'video/mp2t' });
      return res.end(makeUniqueTs('raw-continuous'));
    }
    if (u === '/geo/master.m3u8') {
      res.writeHead(403);
      return res.end('geo blocked');
    }
    if (u === '/dead/master.m3u8') {
      res.writeHead(404);
      return res.end('not found');
    }
    if (u === '/need-ref/master.m3u8') {
      if (req.headers.referer !== 'https://player.example/' || req.headers['user-agent'] !== 'PlayerUA/2') {
        res.writeHead(403);
        return res.end('forbidden');
      }
      res.writeHead(200, { 'Content-Type': 'application/vnd.apple.mpegurl' });
      return res.end('#EXTM3U\n#EXTINF:6,\n/ok/needref/seg.ts\n');
    }
    const okMaster = /^\/ok\/([^/]+)\/master\.m3u8$/.exec(u);
    if (okMaster) {
      res.writeHead(200, { 'Content-Type': 'application/vnd.apple.mpegurl' });
      return res.end(`#EXTM3U\n#EXTINF:6,\n/ok/${okMaster[1]}/seg.ts\n`);
    }
    const okSeg = /^\/ok\/([^/]+)\/seg\.ts$/.exec(u);
    if (okSeg) {
      res.writeHead(200, { 'Content-Type': 'video/mp2t' });
      return res.end(makeUniqueTs(okSeg[1]));
    }
    const slateMaster = /^\/slate\/(\d+)\.m3u8$/.exec(u);
    if (slateMaster) {
      res.writeHead(200, { 'Content-Type': 'application/vnd.apple.mpegurl' });
      return res.end(`#EXTM3U\n#EXTINF:6,\n/slate/${slateMaster[1]}.ts\n`);
    }
    if (/^\/slate\/\d+\.ts$/.test(u)) {
      res.writeHead(200, { 'Content-Type': 'video/mp2t' });
      return res.end(SLATE_TS);
    }
    res.writeHead(404);
    res.end();
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  for (const d of tempDirs) fs.rmSync(d, { recursive: true, force: true });
});

describe('channels-add.mjs CLI', () => {
  test('añade un canal individual verificado, evita duplicados y limpia cuarentena/strikes', async () => {
    const dir = mkTmp();
    const seedPath = path.join(dir, 'seed.json');
    const ledgerPath = path.join(dir, 'ledger.json');
    const quarantinePath = path.join(dir, 'quarantine.json');
    const freshPath = path.join(dir, 'fresh.json');
    const url = `${base}/ok/c10/master.m3u8`;

    fs.writeFileSync(seedPath, '[]\n');
    fs.writeFileSync(ledgerPath, JSON.stringify({
      version: 1, updatedAt: new Date().toISOString(),
      urls: { [url]: { strikes: 2, hard: true, lastReason: 'maestra-http-404' } },
    }));
    fs.writeFileSync(quarantinePath, JSON.stringify({
      version: 1, updatedAt: new Date().toISOString(),
      items: [{ seed: seedPath, name: 'Canal 10', url, reason: 'maestra-http-404', strikes: 2 }],
    }));

    const { stdout } = await runCli(ADD_SCRIPT, [
      '--name=Canal 10',
      `--url=${url}`,
      '--logo=https://img.example/canal10.png',
      '--category=nicaragua',
      `--seed=${seedPath}`,
      `--ledger=${ledgerPath}`,
      `--quarantine=${quarantinePath}`,
      `--fresh-verdicts=${freshPath}`,
      '--confirm-ms=0',
      '--json',
    ]);
    const res = JSON.parse(stdout);
    assert.equal(res.added, 1);
    assert.equal(res.revivedQuarantine, 1);
    assert.equal(res.revivedLedger, 1);

    const saved = JSON.parse(fs.readFileSync(seedPath, 'utf8'));
    assert.equal(saved.length, 1);
    assert.equal(saved[0].name, 'Canal 10');
    assert.equal(saved[0].category, 'nicaragua');

    assert.equal(JSON.parse(fs.readFileSync(quarantinePath, 'utf8')).items.length, 0);
    assert.deepEqual(JSON.parse(fs.readFileSync(ledgerPath, 'utf8')).urls, {});
    assert.ok(JSON.parse(fs.readFileSync(freshPath, 'utf8')).entries[url]);

    // Repetir el mismo canal lo detecta como duplicado
    const dup = JSON.parse((await runCli(ADD_SCRIPT, [
      '--name=Canal 10', `--url=${url}`, `--seed=${seedPath}`, '--confirm-ms=0', '--json',
    ])).stdout);
    assert.equal(dup.added, 0);
    assert.equal(dup.duplicates, 1);

    await assert.rejects(runCli(ADD_SCRIPT, [
      '--name=Canal 10', `--url=${url}`, `--seed=${seedPath}`, '--confirm-ms=0', '--require-add', '--json',
    ]), (err) => {
      assert.equal(err.code, 1);
      assert.match(err.stderr, /no se añadió ningún canal nuevo aceptado/i);
      const summary = JSON.parse(err.stdout);
      assert.equal(summary.added, 0);
      assert.equal(summary.duplicates, 1);
      return true;
    });
  });

  test('importa lista M3U remota y local con comas, pipe headers, /play/<id> -> index.m3u8 y --allow-mpegts', async () => {
    const dir = mkTmp();
    const seedPath = path.join(dir, 'seed.json');
    fs.writeFileSync(seedPath, '[]\n');

    // Dry-run primero: no escribe
    const dry = JSON.parse((await runCli(ADD_SCRIPT, [
      `--m3u=${base}/remote.m3u`,
      `--seed=${seedPath}`,
      '--confirm-ms=0',
      '--dry-run',
      '--json',
    ])).stdout);
    assert.equal(dry.dryRun, true);
    assert.equal(dry.added, 1);
    assert.equal(dry.rejectedDead, 1);
    assert.equal(dry.rejectedStatic, 1, 'twitch.tv se filtra como pagina-web');
    assert.equal(JSON.parse(fs.readFileSync(seedPath, 'utf8')).length, 0);

    // Importación local con pipe headers, /play/a01, MPEG-TS directo y geo 403
    const localM3u = path.join(dir, 'local.m3u');
    fs.writeFileSync(localM3u, [
      '#EXTM3U',
      '#EXTINF:-1 tvg-logo="https://img.example/ref.png" group-title="Cine",Canal con Referer',
      `${base}/need-ref/master.m3u8|User-Agent=PlayerUA%2F2&Referer=https%3A%2F%2Fplayer.example%2F`,
      '#EXTINF:-1 tvg-logo="https://img.example/play.png" group-title="Deportes",Flussonic Play',
      `${base}/play/a01`,
      '#EXTINF:-1 tvg-logo="https://img.example/ts.png" group-title="Noticias",Directo TS',
      `${base}/raw-ts`,
      '#EXTINF:-1 tvg-logo="https://img.example/geo.png" group-title="Nicaragua",Canal Geo',
      `${base}/geo/master.m3u8`,
    ].join('\n'));

    const real = JSON.parse((await runCli(ADD_SCRIPT, [
      `--m3u=${localM3u}`,
      `--seed=${seedPath}`,
      '--allow-mpegts',
      '--allow-unknown',
      '--confirm-ms=0',
      '--json',
    ])).stdout);
    assert.equal(real.added, 4);
    const saved = JSON.parse(fs.readFileSync(seedPath, 'utf8'));
    const playRow = saved.find((e) => e.name === 'Flussonic Play');
    assert.equal(playRow.url, `${base}/play/a01/index.m3u8`, 'promociona /play/<id> a HLS');
    const refRow = saved.find((e) => e.name === 'Canal con Referer');
    assert.equal(refRow.ref, 'https://player.example/');
    assert.equal(refRow.ua, 'PlayerUA/2');
    const geoRow = saved.find((e) => e.name === 'Canal Geo');
    assert.equal(geoRow.unverified, true);
  });

  test('bloquea un host que devuelve la misma placa/bucle wildcard (--slate-check-local)', async () => {
    const dir = mkTmp();
    const seedPath = path.join(dir, 'seed.json');
    const m3u = path.join(dir, 'slate.m3u');
    fs.writeFileSync(seedPath, '[]\n');
    const lines = ['#EXTM3U'];
    for (let i = 1; i <= 5; i++) {
      lines.push(`#EXTINF:-1 tvg-logo="https://img.example/s${i}.png" group-title="Cine",Falso ${i}`);
      lines.push(`${base}/slate/${i}.m3u8`);
    }
    fs.writeFileSync(m3u, lines.join('\n'));

    const res = JSON.parse((await runCli(ADD_SCRIPT, [
      `--m3u=${m3u}`,
      `--seed=${seedPath}`,
      '--slate-min-urls=4',
      '--slate-check-local',
      '--allow-unknown',
      '--confirm-ms=0',
      '--json',
    ])).stdout);
    assert.equal(res.added, 0, 'ni con --allow-unknown entran canales de un host wildcard');
    assert.equal(res.slateHosts.length, 1);
    assert.equal(res.slateHosts[0].topCount, 5);
  });

  test('rechaza por defecto canales sin nombre real o sin imagen HTTPS válida (y permite --allow-no-logo)', async () => {
    const dir = mkTmp();
    const seedPath = path.join(dir, 'seed.json');
    const m3u = path.join(dir, 'dirty.m3u');
    fs.writeFileSync(seedPath, '[]\n');
    fs.writeFileSync(m3u, [
      '#EXTM3U',
      '#EXTINF:-1 group-title="Cine",Canal Inventado Sin Imagen XYZ',
      `${base}/ok/nologo/master.m3u8`,
      '#EXTINF:-1 tvg-logo="http://inseguro.example/a.png" group-title="Cine",Canal HTTP Logo XYZ',
      `${base}/ok/httplogo/master.m3u8`,
      '#EXTINF:-1 tvg-logo="data:image/png;base64,AAAA" group-title="Cine",Canal Base64 XYZ',
      `${base}/ok/b64logo/master.m3u8`,
      '#EXTINF:-1 tvg-logo="CAR: A&E" group-title="Cine",Canal Texto Logo XYZ',
      `${base}/ok/badlogo/master.m3u8`,
      '#EXTINF:-1 tvg-logo="https://img.example/ok.png" group-title="Cine",Sin nombre',
      `${base}/ok/noname/master.m3u8`,
      '#EXTINF:-1 tvg-logo="https://img.example/ok.png" group-title="Cine",TV HD',
      `${base}/ok/baretvh/master.m3u8`,
      '#EXTINF:-1 tvg-logo="https://img.example/ok.png" group-title="Cine",tvclub 9999',
      `${base}/ok/tvclub/master.m3u8`,
      '#EXTINF:-1 tvg-logo="https://img.example/ok.png" group-title="Cine",',
      `${base}/ok/emptyname/master.m3u8`,
      '#EXTINF:-1 group-title="Deportes",ESPN',
      `${base}/ok/espnlocal/master.m3u8`,
      '#EXTINF:-1 tvg-logo="https://img.example/mi canal.png" group-title="Nicaragua",Canal Bueno Real',
      `${base}/ok/good/master.m3u8`,
    ].join('\n'));

    const res = JSON.parse((await runCli(ADD_SCRIPT, [
      `--m3u=${m3u}`,
      `--seed=${seedPath}`,
      '--confirm-ms=0',
      '--json',
    ])).stdout);
    assert.equal(res.added, 2, 'solo entran Canal Bueno Real y ESPN (logo completado localmente)');
    assert.equal(res.rejectedNoLogo, 4, 'sin imagen, http://, base64 y texto no-URL');
    assert.equal(res.rejectedStatic, 3, 'Sin nombre, TV HD y tvclub 9999 (la vacía la descarta parseM3U)');
    assert.ok(res.logosAdded >= 1, 'ESPN hereda logo HTTPS del índice local');
    const saved = JSON.parse(fs.readFileSync(seedPath, 'utf8'));
    const good = saved.find((c) => c.name === 'Canal Bueno Real');
    assert.equal(good.logo, 'https://img.example/mi%20canal.png');
    const espn = saved.find((c) => c.name === 'ESPN');
    assert.match(espn.logo, /^https:\/\//);

    // Con --allow-no-logo sí puede entrar un canal individual sin imagen si se pide explícitamente
    const optOut = JSON.parse((await runCli(ADD_SCRIPT, [
      '--name=Canal Manual Sin Logo XYZ',
      `--url=${base}/ok/optout/master.m3u8`,
      '--category=nicaragua',
      '--allow-no-logo',
      `--seed=${seedPath}`,
      '--confirm-ms=0',
      '--json',
    ])).stdout);
    assert.equal(optOut.added, 1);
  });
});

describe('channels-quarantine.mjs: soporte --flag=valor y --reason', () => {
  test('acepta --seed=..., --url=..., --reason=... y --older-than-days=...', async () => {
    const dir = mkTmp();
    const seedA = path.join(dir, 'a.json');
    const seedB = path.join(dir, 'b.json');
    const qPath = path.join(dir, 'q.json');
    const lPath = path.join(dir, 'l.json');
    fs.writeFileSync(seedA, '[]\n');
    fs.writeFileSync(seedB, '[]\n');
    fs.writeFileSync(lPath, JSON.stringify({ version: 1, updatedAt: new Date().toISOString(), urls: {} }));
    const oldIso = new Date(Date.now() - 90 * 86400 * 1000).toISOString();
    const nowIso = new Date().toISOString();
    fs.writeFileSync(qPath, JSON.stringify({
      version: 1,
      updatedAt: nowIso,
      items: [
        {
          at: nowIso, seed: seedA, name: 'DNS Temp', url: 'https://a.example:8005/1.m3u8?k=1',
          reason: 'maestra-dns', kind: 'blanda', status: 0, strikes: 3,
          entry: { name: 'DNS Temp', category: 'cine', url: 'https://a.example:8005/1.m3u8?k=1' },
        },
        {
          at: oldIso, seed: seedB, name: 'Antiguo 404', url: 'https://b.example/2.m3u8',
          reason: 'maestra-http-404', kind: 'dura', status: 404, strikes: 2,
          entry: { name: 'Antiguo 404', category: 'cine', url: 'https://b.example/2.m3u8' },
        },
      ],
    }));

    const listed = (await runCli(QUARANTINE_SCRIPT, [
      'list', `--seed=${seedA}`, `--quarantine=${qPath}`, `--ledger=${lPath}`,
    ])).stdout;
    assert.match(listed, /DNS Temp/);
    assert.match(listed, /a\.example:8005/, 'conserva el puerto al redactar');
    assert.doesNotMatch(listed, /Antiguo 404/);

    await runCli(QUARANTINE_SCRIPT, [
      'restore', '--reason=maestra-dns', `--quarantine=${qPath}`, `--ledger=${lPath}`,
    ]);
    assert.equal(JSON.parse(fs.readFileSync(seedA, 'utf8')).length, 1);
    assert.equal(JSON.parse(fs.readFileSync(qPath, 'utf8')).items.length, 1);

    await runCli(QUARANTINE_SCRIPT, [
      'purge', '--older-than-days=60', `--quarantine=${qPath}`, `--ledger=${lPath}`,
    ]);
    assert.equal(JSON.parse(fs.readFileSync(qPath, 'utf8')).items.length, 0);
  });
});
