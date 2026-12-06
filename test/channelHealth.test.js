'use strict';

/**
 * Política de descarte (`lib/channelHealth.js`): strikes, guardas, cuarentena.
 *
 * Lo que se fija aquí es que un canal solo cae con evidencia acumulada: una
 * muerte aislada no borra nada, lo transitorio no suma, un host caído no
 * descarta, y todo lo descartado queda en cuarentena con su entrada original.
 */

const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const health = require('../lib/channelHealth');

const URL_A = 'http://a.example/live/1.m3u8';
const URL_B = 'http://b.example/live/2.m3u8';
const dead = (hard = true, reason = 'maestra-http-404') => ({ verdict: 'dead', hard, reason, status: 404 });
const alive = () => ({ verdict: 'alive', reason: 'ok', status: 200 });
const unknown = (reason = 'maestra-timeout') => ({ verdict: 'unknown', reason, status: 0 });

describe('channelHealth: strikes', () => {
  test('una muerte aislada no descarta: hace falta acumular strikes', () => {
    const ledger = health.emptyLedger();
    const first = health.applyVerdict(ledger, URL_A, dead());
    assert.equal(first.action, 'keep');
    assert.equal(first.strikes, 1);
    assert.equal(first.need, 2);
    const second = health.applyVerdict(ledger, URL_A, dead());
    assert.equal(second.action, 'discard');
    assert.equal(second.strikes, 2);
  });

  test('la evidencia blanda (DNS, conexión rechazada, 401) exige más strikes', () => {
    const ledger = health.emptyLedger();
    assert.equal(health.applyVerdict(ledger, URL_A, dead(false, 'maestra-dns')).action, 'keep');
    assert.equal(health.applyVerdict(ledger, URL_A, dead(false, 'maestra-dns')).action, 'keep');
    assert.equal(health.applyVerdict(ledger, URL_A, dead(false, 'maestra-dns')).action, 'discard');
  });

  test('lo transitorio no suma ni resta: un timeout entre dos muertes no borra el historial', () => {
    const ledger = health.emptyLedger();
    health.applyVerdict(ledger, URL_A, dead());
    const middle = health.applyVerdict(ledger, URL_A, unknown());
    assert.equal(middle.action, 'keep');
    assert.equal(middle.strikes, 1, 'el timeout no cambia el contador');
    assert.equal(health.applyVerdict(ledger, URL_A, dead()).action, 'discard');
  });

  test('una señal viva borra el historial', () => {
    const ledger = health.emptyLedger();
    health.applyVerdict(ledger, URL_A, dead());
    assert.equal(health.applyVerdict(ledger, URL_A, alive()).action, 'keep');
    assert.equal(ledger.urls[URL_A], undefined);
    assert.equal(health.applyVerdict(ledger, URL_A, dead()).action, 'keep', 'vuelve a contar desde cero');
  });

  test('lo que no se sondeó se conserva sin tocar el contador', () => {
    const ledger = health.emptyLedger();
    health.applyVerdict(ledger, URL_A, dead());
    const r = health.applyVerdict(ledger, URL_A, null);
    assert.equal(r.action, 'keep');
    assert.equal(r.strikes, 1);
    assert.equal(ledger.urls[URL_A].lastUnknownReason, 'no-sondeada');
  });

  test('un host caído no descarta nada suyo', () => {
    const ledger = health.emptyLedger();
    health.applyVerdict(ledger, URL_A, dead());
    const r = health.applyVerdict(ledger, URL_A, dead(), { hostDown: true });
    assert.equal(r.action, 'keep');
    assert.equal(r.strikes, 1, 'la muerte no cuenta si el host entero está caído');
  });

  test('lo transitorio no crea historial: el libro mayor solo guarda lo que ha fallado', () => {
    const ledger = health.emptyLedger();
    assert.equal(health.applyVerdict(ledger, URL_A, unknown()).entry, null);
    assert.equal(health.applyVerdict(ledger, URL_A, null).entry, null);
    assert.equal(health.applyVerdict(ledger, URL_A, dead(), { hostDown: true }).entry, null);
    assert.deepEqual(ledger.urls, {});
  });

  test('una URL repetida en varias semillas se decide una sola vez', () => {
    const ledger = health.emptyLedger();
    const verdicts = new Map([[URL_A, dead()]]);
    const decisions = health.decideAll([URL_A, URL_A, URL_A], verdicts, ledger);
    assert.equal(decisions.get(URL_A).strikes, 1);
    assert.equal(decisions.size, 1);
  });
});

describe('channelHealth: salud por host', () => {
  test('muchas URLs y ninguna viva: el host está caído', () => {
    const verdicts = new Map();
    for (let i = 0; i < 6; i++) verdicts.set(`http://caido.example/${i}.m3u8`, dead());
    const { down } = health.summarizeHosts(verdicts);
    assert.equal(down.has('caido.example'), true);
  });

  test('con una señal viva el host no se da por caído', () => {
    const verdicts = new Map();
    for (let i = 0; i < 6; i++) verdicts.set(`http://sano.example/${i}.m3u8`, i === 0 ? alive() : dead());
    const { down } = health.summarizeHosts(verdicts);
    assert.equal(down.has('sano.example'), false);
  });

  test('con pocas sondas no se extrapolan conclusiones', () => {
    const verdicts = new Map([[URL_A, dead()], [URL_B, dead()]]);
    const { down } = health.summarizeHosts(verdicts);
    assert.equal(down.size, 0);
  });

  test('un host que solo da timeouts también se considera caído (no se insiste)', () => {
    const verdicts = new Map();
    for (let i = 0; i < 6; i++) verdicts.set(`http://lento.example/${i}.m3u8`, unknown());
    const { down } = health.summarizeHosts(verdicts);
    assert.equal(down.has('lento.example'), true);
  });
});

describe('channelHealth: reparto de una semilla', () => {
  const item = (name, url) => ({ name, slug: name.toLowerCase(), category: 'cine', logo: '', url, ua: '', ref: '' });

  test('descarta lo estático, lo muerto con strikes y conserva lo demás', () => {
    const items = [
      item('Basura', 'http://x/1.m3u8'),
      item('Muerto', URL_A),
      item('Vivo', URL_B),
      item('Sin veredicto', 'http://c.example/3.m3u8'),
      item('No sondeado', 'http://d.example/4.m3u8'),
    ];
    const verdicts = new Map([[URL_A, dead()], [URL_B, alive()], ['http://c.example/3.m3u8', unknown()]]);
    const ledger = health.emptyLedger();
    health.applyVerdict(ledger, URL_A, dead());
    const decisions = health.decideAll([URL_A, URL_B, 'http://c.example/3.m3u8'], verdicts, ledger);
    const quarantine = health.emptyQuarantine();
    const { kept, discarded, stats } = health.partitionSeed(items, {
      decisions,
      verdicts,
      staticReasonOf: (it) => (it.name === 'Basura' ? 'placeholder' : null),
      seedPath: 'lib/data/seed.json',
      quarantine,
    });
    assert.deepEqual(kept.map((it) => it.name), ['Vivo', 'Sin veredicto', 'No sondeado']);
    assert.deepEqual(discarded.map((d) => d.item.name), ['Basura', 'Muerto']);
    assert.equal(discarded[0].kind, 'estatico');
    assert.equal(discarded[1].kind, 'muerte-dura');
    assert.deepEqual(
      { static: stats.static, dead: stats.dead, alive: stats.alive, unknown: stats.unknown, unprobed: stats.unprobed },
      { static: 1, dead: 1, alive: 1, unknown: 1, unprobed: 1 },
    );
    assert.equal(quarantine.items.length, 1, 'lo estático no se pone en cuarentena: es determinista');
    assert.equal(quarantine.items[0].url, URL_A);
    assert.equal(quarantine.items[0].entry.name, 'Muerto');
  });

  test('dos ejecuciones: la primera muerte conserva el canal, la segunda lo descarta', () => {
    const items = [item('Canal', URL_A)];
    const verdicts = new Map([[URL_A, dead()]]);
    const ledger = health.emptyLedger();
    const run = () => {
      const decisions = health.decideAll([URL_A], verdicts, ledger);
      return health.partitionSeed(items, { decisions, verdicts, seedPath: 's.json' });
    };
    assert.equal(run().kept.length, 1, 'una sola muerte no basta');
    assert.equal(run().kept.length, 0, 'dos muertes confirmadas sí');
  });
});

describe('channelHealth: guardas de escritura', () => {
  test('bloquea un descarte masivo aunque las muertes sean reales', () => {
    const g = health.writeGuard({ before: 1000, after: 700, discarded: 300, minFloor: 50, maxDiscardPct: 20 });
    assert.equal(g.ok, false);
    assert.match(g.reason, /descarte excesivo/);
  });

  test('bloquea si la semilla quedaría por debajo del piso', () => {
    const g = health.writeGuard({ before: 100, after: 10, discarded: 90, minFloor: 50, maxDiscardPct: 100 });
    assert.equal(g.ok, false);
    assert.match(g.reason, /umbral mínimo/);
  });

  test('un descarte pequeño pasa', () => {
    assert.equal(health.writeGuard({ before: 1000, after: 990, discarded: 10, minFloor: 50, maxDiscardPct: 20 }).ok, true);
  });
});

describe('channelHealth: libro mayor y cuarentena en disco', () => {
  const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'channels-health-'));

  test('el libro mayor sobrevive entre ejecuciones y olvida lo que ya no está', () => {
    const dir = tmp();
    const file = path.join(dir, 'health.json');
    const now = Date.parse('2026-12-01T00:00:00Z');
    const ledger = health.emptyLedger(now);
    health.applyVerdict(ledger, URL_A, dead(), { now });
    health.applyVerdict(ledger, URL_B, dead(), { now });
    // Un fallo transitorio posterior queda anotado sobre el historial existente.
    health.applyVerdict(ledger, URL_B, unknown(), { now });
    health.saveLedger(file, ledger, now);

    const reloaded = health.loadLedger(file, now);
    assert.equal(reloaded.urls[URL_A].strikes, 1);
    assert.equal(reloaded.urls[URL_B].strikes, 1);
    assert.equal(reloaded.urls[URL_B].lastUnknownReason, 'maestra-timeout');

    // Mucho después y sin que ninguna semilla mencione ya esas URLs: se olvidan.
    const later = now + 60 * 86400 * 1000;
    const removed = health.pruneLedger(reloaded, new Set(), { now: later });
    assert.equal(removed, 2);
    assert.deepEqual(reloaded.urls, {});
  });

  test('lo que sigue en una semilla no se olvida aunque lleve tiempo sin mirarse', () => {
    const now = Date.parse('2026-12-01T00:00:00Z');
    const ledger = health.emptyLedger(now);
    health.applyVerdict(ledger, URL_A, dead(), { now });
    const removed = health.pruneLedger(ledger, new Set([URL_A]), { now: now + 90 * 86400 * 1000 });
    assert.equal(removed, 0);
    assert.equal(ledger.urls[URL_A].strikes, 1);
  });

  test('un libro mayor corrupto en modo compatible se inicia de cero, pero el verificador puede fallar en modo estricto', () => {
    const dir = tmp();
    const file = path.join(dir, 'health.json');
    fs.writeFileSync(file, '{esto no es json');
    assert.deepEqual(health.loadLedger(file).urls, {});
    assert.deepEqual(health.loadLedger(path.join(dir, 'no-existe.json')).urls, {});
    assert.throws(() => health.loadLedger(file, Date.now(), { strict: true }), /No se pudo leer el libro mayor/);
    assert.deepEqual(health.loadLedger(path.join(dir, 'no-existe.json'), Date.now(), { strict: true }).urls, {});
  });

  test('la cuarentena deduplica por semilla+URL y se puede vaciar', () => {
    const q = health.emptyQuarantine();
    health.quarantineAdd(q, { seed: 'a.json', url: URL_A, reason: 'x', entry: { name: 'A' } });
    health.quarantineAdd(q, { seed: 'a.json', url: URL_A, reason: 'y', entry: { name: 'A' } });
    health.quarantineAdd(q, { seed: 'b.json', url: URL_A, reason: 'z', entry: { name: 'A' } });
    assert.equal(q.items.length, 2);
    assert.equal(q.items[0].reason, 'y', 'la última decisión manda');
    const taken = health.quarantineTake(q, { seed: 'a.json' });
    assert.equal(taken.length, 1);
    assert.equal(q.items.length, 1);
    assert.equal(q.items[0].seed, 'b.json');
  });
});

describe('scripts del verificador: interfaz', () => {
  const root = path.join(__dirname, '..');

  test('channels-prune-probe.mjs --help explica las opciones y sale con 0', () => {
    const out = execFileSync(process.execPath, ['scripts/channels-prune-probe.mjs', '--help'], { cwd: root, encoding: 'utf8' });
    assert.match(out, /--dry-run/);
    assert.match(out, /--strikes-hard/);
  });

  test('un argumento inválido sale con 2 y no toca nada', () => {
    assert.throws(() => execFileSync(process.execPath, ['scripts/channels-prune-probe.mjs', '--only=inventado'], {
      cwd: root, encoding: 'utf8', stdio: 'pipe',
    }), (err) => err.status === 2);
  });

  test('channels-quarantine.mjs list funciona sin cuarentena', () => {
    const out = execFileSync(process.execPath, ['scripts/channels-quarantine.mjs', 'list'], { cwd: root, encoding: 'utf8' });
    assert.match(out, /vacía|No hay nada/);
  });
});

describe('channelHealth: rotación justa, detección de placa y maxGrowthFactor', () => {
  test('rotateWithPriority prioriza strikes pendientes, luego fijadas y rota el resto con wrap-around', () => {
    const urls = ['u1', 'u2', 'u3', 'u4', 'u5', 'u6'];
    const ledger = health.emptyLedger();
    ledger.urls.u5 = { strikes: 1, hard: true };
    const isPinned = (u) => u === 'u2';

    const r1 = health.rotateWithPriority(urls, { ledger, cursorKey: 'iptvgo', isPinned });
    assert.deepEqual(r1.ordered, ['u5', 'u2', 'u1', 'u3', 'u4', 'u6']);
    assert.equal(r1.pendingCount, 1);
    assert.equal(r1.pinnedCount, 1);
    assert.equal(r1.poolSize, 4);

    health.advanceCursor(ledger, 'iptvgo', r1.startCursor, 2, r1.poolSize);
    assert.equal(ledger.cursors.iptvgo, 2);

    const r2 = health.rotateWithPriority(urls, { ledger, cursorKey: 'iptvgo', isPinned });
    assert.deepEqual(r2.ordered, ['u5', 'u2', 'u4', 'u6', 'u1', 'u3']);

    // Persiste cursors al guardar y cargar el libro mayor
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rl-cur-'));
    try {
      const f = path.join(dir, 'ledger.json');
      health.saveLedger(f, ledger);
      const reloaded = health.loadLedger(f);
      assert.equal(reloaded.cursors.iptvgo, 2);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  test('detectSlateHosts marca un host con segHash idéntico masivo e ignora espejos aislados y loopback', () => {
    const verdicts = new Map();
    for (let i = 0; i < 12; i++) {
      verdicts.set(`http://panel.example/free/${i}.m3u8`, { verdict: 'alive', segHash: 'deadbeef00000001' });
    }
    // Un host legítimo con un par de espejos iguales y el resto únicos
    for (let i = 0; i < 12; i++) {
      verdicts.set(`http://real.example/${i}.m3u8`, {
        verdict: 'alive',
        segHash: i < 2 ? 'same000000000001' : `uniq0000000000${String(i).padStart(2, '0')}`,
      });
    }
    // Loopback ignorado por defecto
    for (let i = 0; i < 12; i++) {
      verdicts.set(`http://127.0.0.1:9999/${i}.m3u8`, { verdict: 'alive', segHash: 'localmock0000001' });
    }
    const found = health.detectSlateHosts(verdicts, { minUrls: 10, minShare: 0.8 });
    assert.equal(found.has('panel.example'), true);
    assert.equal(found.has('real.example'), false);
    assert.equal(found.has('127.0.0.1:9999'), false);

    const withLocal = health.detectSlateHosts(verdicts, { minUrls: 10, minShare: 0.8, includeLoopback: true });
    assert.equal(withLocal.has('127.0.0.1:9999'), true);
  });

  test('writeGuard bloquea crecimiento anómalo cuando maxGrowthFactor está definido', () => {
    const ok = health.writeGuard({ before: 337, after: 420, discarded: 0, minFloor: 80, maxGrowthFactor: 4 });
    assert.equal(ok.ok, true);
    const bad = health.writeGuard({ before: 337, after: 24999, discarded: 0, minFloor: 80, maxGrowthFactor: 4 });
    assert.equal(bad.ok, false);
    assert.match(bad.reason, /crecimiento anómalo/);
  });
});

