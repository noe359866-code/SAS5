'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const seedUtil = require('../lib/channelSeed');
const { COUNTRY_BY_CATEGORY, buildIndexes, pickLogo } = require('../scripts/live-logos.cjs');

describe('channelSeed: lectura segura de semillas', () => {
  test('lee arreglos JSON, permite rutas ausentes y rechaza archivos corruptos o con otro formato', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rl-seed-read-'));
    try {
      const file = path.join(dir, 'seed.json');
      assert.deepEqual(seedUtil.readJsonArrayFile(file), []);
      fs.writeFileSync(file, '[{"name":"Canal"}]');
      assert.deepEqual(seedUtil.readJsonArrayFile(file), [{ name: 'Canal' }]);
      fs.writeFileSync(file, '{roto');
      assert.throws(() => seedUtil.readJsonArrayFile(file), /JSON inválido/);
      fs.writeFileSync(file, '{"items":[]}');
      assert.throws(() => seedUtil.readJsonArrayFile(file), /se esperaba un arreglo/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('channelSeed: parseM3U', () => {
  test('conserva comas dentro del nombre y de atributos entrecomillados', () => {
    const m3u = [
      '#EXTM3U',
      '#EXTINF:-1 tvg-id="c1" tvg-name="Arte, Cultura" tvg-logo="hhttps://img.example/a,b.png" group-title="Cine, Series",Canal Uno, HD en Vivo',
      'https://cdn.example/live/uno.m3u8?PlaylistM3UCL&token=abc',
    ].join('\n');
    const items = seedUtil.parseM3U(m3u, { source: 'test' });
    assert.equal(items.length, 1);
    assert.equal(items[0].name, 'Canal Uno, HD en Vivo');
    assert.equal(items[0].group, 'Cine, Series');
    assert.equal(items[0].logo, 'https://img.example/a,b.png');
    assert.equal(items[0].url, 'https://cdn.example/live/uno.m3u8?token=abc');
    assert.equal(items[0].source, 'test');
  });

  test('lee #EXTGRP, #EXTVLCOPT (antes y después de #EXTINF) y cabeceras en línea Kodi |', () => {
    const m3u = [
      '#EXTM3U',
      '#EXTVLCOPT:http-user-agent=BeforeUA/1.0',
      '#EXTINF:-1,🇳🇮 Canal 10 Nicaragua',
      '#EXTGRP:Nicaragua',
      '#EXTVLCOPT:http-referrer=https://canal10.com.ni/',
      'https://cdn.example/c10.m3u8',
      '#EXTINF:-1,Canal Pipe',
      'https://cdn.example/pipe.m3u8|User-Agent=CustomVLC%2F3.0&Referer=https%3A%2F%2Fref.example%2F',
    ].join('\n');
    const items = seedUtil.parseM3U(m3u);
    assert.equal(items.length, 2);
    assert.equal(items[0].name, 'Canal 10 Nicaragua');
    assert.equal(items[0].group, 'Nicaragua');
    assert.equal(items[0].ua, 'BeforeUA/1.0');
    assert.equal(items[0].ref, 'https://canal10.com.ni/');
    assert.equal(items[1].url, 'https://cdn.example/pipe.m3u8');
    assert.equal(items[1].ua, 'CustomVLC/3.0');
    assert.equal(items[1].ref, 'https://ref.example/');
  });
});

describe('channelSeed: cleanStreamUrl, streamUrlKey e isNonStreamPageUrl', () => {
  test('limpia PlaylistM3UCL y utm_* sin romper el signo ? cuando es el primer parámetro', () => {
    assert.equal(
      seedUtil.cleanStreamUrl('https://host.example/live.m3u8?PlaylistM3UCL&id=42'),
      'https://host.example/live.m3u8?id=42',
    );
    assert.equal(
      seedUtil.cleanStreamUrl('https://host.example/live.m3u8?PlaylistM3UCL'),
      'https://host.example/live.m3u8',
    );
    assert.equal(
      seedUtil.cleanStreamUrl('https://host.example/live.m3u8?utm_source=x&a=1&utm_medium=y'),
      'https://host.example/live.m3u8?a=1',
    );
    // URL sin parámetros de seguimiento queda intacta bit a bit (tokens firmados).
    const signed = 'https://host.example/live.m3u8?sig=a%2Bb%3D&exp=999';
    assert.equal(seedUtil.cleanStreamUrl(signed), signed);
  });

  test('detecta páginas web sociales que no son flujos HLS directos', () => {
    assert.equal(seedUtil.isNonStreamPageUrl('https://www.twitch.tv/canal'), true);
    assert.equal(seedUtil.isNonStreamPageUrl('https://www.dailymotion.com/video/x123'), true);
    assert.equal(seedUtil.isNonStreamPageUrl('https://youtu.be/abc'), true);
    assert.equal(seedUtil.isNonStreamPageUrl('https://cdn.example/live/master.m3u8'), false);
  });

  test('streamUrlKey normaliza orden de query y origen', () => {
    assert.equal(
      seedUtil.streamUrlKey('HTTPS://CDN.EXAMPLE/a.m3u8?b=2&a=1&PlaylistM3UCL'),
      seedUtil.streamUrlKey('https://cdn.example/a.m3u8?a=1&b=2'),
    );
  });
});

describe('channelSeed: mergeSeedEntries y caché de veredictos frescos', () => {
  test('preserva canales ausentes, logos, playlistOk y respeta cuarentena', () => {
    const existing = [
      { name: 'Canal Viejo', url: 'https://a.example/old.m3u8', logo: 'https://img/old.png' },
      { name: 'Panel OK', url: 'https://p.example/1.m3u8', logo: 'https://img/p1.png', unverified: true, playlistOk: true },
    ];
    const incoming = [
      { name: 'Panel OK', url: 'https://p.example/1.m3u8', logo: '', unverified: true },
      { name: 'En Cuarentena', url: 'https://p.example/dead.m3u8', unverified: true },
      { name: 'Nuevo', url: 'https://a.example/new.m3u8', logo: '' },
    ];
    const quarantined = new Set(['https://p.example/dead.m3u8']);

    const unvMerge = seedUtil.mergeSeedEntries(existing, incoming, {
      preserveMissing: true,
      preservePlaylistOk: true,
      quarantinedUrls: quarantined,
      allowRevive: false,
    });
    assert.equal(unvMerge.added, 1);
    assert.equal(unvMerge.updated, 1);
    assert.equal(unvMerge.preserved, 1);
    assert.equal(unvMerge.skippedQuarantined, 1);
    const panelRow = unvMerge.merged.find((x) => x.url === 'https://p.example/1.m3u8');
    assert.equal(panelRow.playlistOk, true, 'conserva playlistOk: true');
    assert.equal(panelRow.logo, 'https://img/p1.png', 'no borra logo previo con vacío');

    // Con allowRevive=true (constructor verificado), un canal en cuarentena que
    // pasa la sonda entra y se reporta en revivedUrls.
    const revMerge = seedUtil.mergeSeedEntries(existing, [
      { name: 'Revivido', url: 'https://p.example/dead.m3u8', logo: '' },
    ], {
      preserveMissing: true,
      quarantinedUrls: quarantined,
      allowRevive: true,
    });
    assert.deepEqual(revMerge.revivedUrls, ['https://p.example/dead.m3u8']);
    assert.equal(revMerge.merged.some((x) => x.url === 'https://p.example/dead.m3u8'), true);
  });

  test('freshVerdicts solo guarda alive y caduca según maxAgeMs', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rl-fresh-'));
    try {
      const file = path.join(dir, 'fresh.json');
      const t0 = 1_700_000_000_000;
      seedUtil.saveFreshVerdicts(file, [
        ['https://a.example/ok.m3u8', { verdict: 'alive', segHash: 'abc123', status: 200, refUsed: 'https://a.example/' }],
        ['https://a.example/dead.m3u8', { verdict: 'dead', status: 404 }],
        ['https://a.example/unk.m3u8', { verdict: 'unknown', status: 403 }],
      ], { now: t0, source: 'unit' });

      const fresh = seedUtil.loadFreshVerdicts(file, { now: t0 + 60_000, maxAgeMs: 10 * 60_000 });
      assert.equal(fresh.size, 1);
      assert.equal(fresh.get('https://a.example/ok.m3u8').segHash, 'abc123');
      assert.equal(fresh.get('https://a.example/ok.m3u8').fresh, true);

      const expired = seedUtil.loadFreshVerdicts(file, { now: t0 + 60 * 60_000, maxAgeMs: 10 * 60_000 });
      assert.equal(expired.size, 0);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  test('readCliArg soporta --flag=valor (incluyendo = en URLs) y --flag valor', () => {
    const argv = ['restore', '--url=https://h.example/a.m3u8?k=1&b=2', '--seed', 's.json'];
    assert.equal(seedUtil.readCliArg(argv, 'url'), 'https://h.example/a.m3u8?k=1&b=2');
    assert.equal(seedUtil.readCliArg(argv, 'seed'), 's.json');
    assert.equal(seedUtil.readCliArg(argv, 'missing', 'def'), 'def');
  });
});

describe('live-logos: cobertura ampliada de países LATAM', () => {
  test('incluye todos los países de la región y desempata por channel.country', () => {
    for (const [slug, code] of [
      ['nicaragua', 'NI'],
      ['costarica', 'CR'],
      ['elsalvador', 'SV'],
      ['guatemala', 'GT'],
      ['honduras', 'HN'],
      ['panama', 'PA'],
      ['dominicana', 'DO'],
      ['puertorico', 'PR'],
      ['brasil', 'BR'],
      ['ecuador', 'EC'],
      ['bolivia', 'BO'],
      ['paraguay', 'PY'],
      ['uruguay', 'UY'],
      ['venezuela', 'VE'],
      ['usa', 'US'],
    ]) {
      assert.equal(COUNTRY_BY_CATEGORY[slug], code, slug);
    }
    const channelsCsv = [
      'id,name,alt_names,network,owners,country,categories,is_nsfw,launched,closed,replaced_by,website',
      'Canal10.ar,Canal 10,,,,AR,general,FALSE,,,,',
      'Canal10.ni,Canal 10,,,,NI,general,FALSE,,,,',
    ].join('\n');
    const logosCsv = [
      'channel,feed,in_use,tags,width,height,format,url',
      'Canal10.ar,,TRUE,,200,200,PNG,https://logos.example/ar.png',
      'Canal10.ni,,TRUE,,200,200,PNG,https://logos.example/ni.png',
    ].join('\n');
    const idx = buildIndexes(channelsCsv, logosCsv);
    assert.equal(idx.byId.size, 2);
    assert.equal(pickLogo(idx, { name: 'Canal 10', country: 'Nicaragua', topic: 'entretenimiento' }), 'https://logos.example/ni.png');
    assert.equal(pickLogo(idx, { name: 'Canal 10', category: 'argentina' }), 'https://logos.example/ar.png');
  });
});
