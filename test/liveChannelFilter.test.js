'use strict';

const { test, describe } = require('node:test');
const assert = require('node:assert/strict');

const {
  isBlockedChannelUrl,
  sanitizeChannelLogo,
  hasValidChannelLogo,
  isExpiredEvent,
  isEmptyEventSlot,
  staticBadChannelReason,
  badChannelReason,
  isValidHlsManifest,
} = require('../lib/liveChannelFilter');

describe('liveChannelFilter: descarte de canales malos', () => {
  test('detecta hosts bloqueados o URLs no HTTP', () => {
    assert.equal(isBlockedChannelUrl('http://tv.m3uts.xyz/stream/secure/abc/1.m3u8'), true);
    assert.equal(isBlockedChannelUrl('ftp://example.com/1.m3u8'), true);
    assert.equal(isBlockedChannelUrl(''), true);
    assert.equal(isBlockedChannelUrl('https://cdn.40mediagroup.com/live/master.m3u8'), false);
  });

  test('descarta placeholders, dummy y carátulas info sin tocar canales reales con Info', () => {
    assert.equal(staticBadChannelReason({ name: 'CFL 04: No Scheduled Event', url: 'http://x/1.m3u8' }), 'placeholder');
    assert.equal(staticBadChannelReason({ name: '24/7 Dummy', url: 'http://x/2.m3u8' }), 'placeholder');
    assert.equal(staticBadChannelReason({ name: 'Netflix Series info', url: 'http://x/3.m3u8' }), 'placeholder');
    assert.equal(staticBadChannelReason({ name: 'Paramount+ Original info HD', url: 'http://x/4.m3u8' }), 'placeholder');
    assert.equal(staticBadChannelReason({ name: 'Radio-Canada INFO', url: 'http://x/5.m3u8' }), null);
    assert.equal(staticBadChannelReason({ name: 'France Info', url: 'http://x/6.m3u8' }), null);
    // Siglas alfanuméricas reales (A24, H2, 13C, E40) son canales válidos; números sueltos («5») no.
    assert.equal(staticBadChannelReason({ name: 'A24', url: 'http://x/7.m3u8' }), null);
    assert.equal(staticBadChannelReason({ name: 'H2', url: 'http://x/8.m3u8' }), null);
    assert.equal(staticBadChannelReason({ name: '13C', url: 'http://x/9.m3u8' }), null);
    assert.equal(staticBadChannelReason({ name: '5', url: 'http://x/10.m3u8' }), 'nombre-invalido');
  });

  test('descarta casillas numeradas vacías de eventos solo cuando no están verificadas', () => {
    assert.equal(isEmptyEventSlot('MAX ES 05'), true);
    assert.equal(isEmptyEventSlot('Peacock Event 14'), true);
    assert.equal(isEmptyEventSlot('Fubo Canada 22'), true);
    assert.equal(isEmptyEventSlot('ESPN+ 120'), true);
    assert.equal(isEmptyEventSlot('Hockeyettan 05', ' :Hockeyettan  05'), true);
    assert.equal(isEmptyEventSlot('ESPN 2'), false);
    assert.equal(isEmptyEventSlot('DAZN 1'), false);
    assert.equal(isEmptyEventSlot('Canal 10 HD'), false);
    // Si una señal está verificada por segmento, no se descarta por nombre de casilla
    assert.equal(staticBadChannelReason({ name: 'MAX ES 05', url: 'http://x/1.m3u8', unverified: false }), null);
  });

  test('descarta eventos puntuales con fecha vencida y conserva los del día o futuros', () => {
    const now = Date.parse('2026-11-28T20:00:00Z');
    assert.equal(isExpiredEvent('NCAAF 075: Samford vs Auburn @ Nov 21 3:30 PM', now), true);
    assert.equal(isExpiredEvent('NWSL: Washington Spirit vs Denver @ Jul 26 6:54 PM', now), true);
    assert.equal(badChannelReason({
      name: 'UCLA vs St Johns @ Nov 24 16:30 PM',
      url: 'http://x/1.m3u8',
    }, now), 'evento-vencido');
    assert.equal(isExpiredEvent('NBA: Lakers vs Celtics @ Nov 28 8:00 PM', now), false);
    assert.equal(isExpiredEvent('NFL Sunday @ Nov 29 1:00 PM', now), false);
  });

  test('valida manifiestos HLS con entradas reales y rechaza vacíos o HTML', () => {
    assert.equal(isValidHlsManifest('#EXTM3U\n#EXTINF:6,\nseg1.ts\n'), true);
    assert.equal(isValidHlsManifest('#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=2000000\n720p.m3u8\n'), true);
    assert.equal(isValidHlsManifest('#EXTM3U\n#EXT-X-VERSION:3\n'), false);
    assert.equal(isValidHlsManifest('<html>404 Not Found</html>'), false);
  });

  test('una playlist truncada por la lectura acotada cuenta si ya anuncia entradas', () => {
    // La sonda lee solo los primeros bytes: puede no llegar a la primera URI.
    assert.equal(isValidHlsManifest('#EXTM3U\n#EXT-X-VERSION:3\n#EXT-X-TARGETDURATION:6\n#EXTINF:6.0,'), true);
    assert.equal(isValidHlsManifest('#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=2000000,RESOLUTION=1280x720'), true);
    assert.equal(isValidHlsManifest('#EXTM3U\n#EXT-X-PART:DURATION=1.0,URI="seg1.mp4"'), true);
    // Un manifiesto con BOM (algunos paneles lo añaden) también vale.
    assert.equal(isValidHlsManifest('\uFEFF#EXTM3U\n#EXTINF:6,\nseg1.ts\n'), true);
    // Pero una playlist vacía de verdad (solo MAP, sin segmentos) no es una emisión.
    assert.equal(isValidHlsManifest('#EXTM3U\n#EXT-X-VERSION:6\n#EXT-X-MAP:URI="init.mp4"\n#EXT-X-ENDLIST\n'), false);
    assert.equal(isValidHlsManifest('#EXTM3U\n#EXT-X-ENDLIST\n'), false);
    assert.equal(isValidHlsManifest(''), false);
  });

  test('rechaza nombres anónimos, genéricos, vacíos o URLs y conserva marcas cortas reales', () => {
    for (const bad of [
      'tvclub 12345', 'TVCLUB 7', 'stream 4', 'channel 12', 'server 2', 'feed 3',
      'sin nombre', 'No Name', 'Unnamed', 'Unknown', 'untitled', 'N/A', 'null', 'undefined',
      'TV', 'TV HD', 'TV [Opc.3]', 'FM', 'HD', 'SDT', 'RADIO', 'LIVE', 'CANAL',
    ]) {
      assert.equal(badChannelReason({ name: bad, url: 'https://cdn.example/live.m3u8' }), 'nombre-generico', bad);
    }
    for (const urlName of ['https://cdn.example/a.m3u8', 'www.ejemplo.com', 'canal.m3u8', '192.168.1.10', '', '   ', '1234']) {
      assert.equal(badChannelReason({ name: urlName, url: 'https://cdn.example/live.m3u8' }), 'nombre-invalido', urlName);
    }
    for (const ok of [
      'TV Club Cine', 'FX', 'TN', 'DW', 'ID', 'H2', 'CW', 'A24', '24h', 'L1',
      'Canal 2', 'Canal 5', 'Canal 10', 'TV 3', 'Extra HD', 'TV Perú', 'Bolivia TV HD', 'Açai TV',
    ]) {
      assert.equal(badChannelReason({ name: ok, url: 'https://cdn.example/live.m3u8' }), null, ok);
    }
  });

  test('sanitizeChannelLogo y requireLogo validan imágenes HTTPS reales', () => {
    assert.equal(sanitizeChannelLogo('https://img.example/a.png'), 'https://img.example/a.png');
    assert.equal(sanitizeChannelLogo('hhttps://img.example/mi logo.png'), 'https://img.example/mi%20logo.png');
    assert.equal(sanitizeChannelLogo('http://img.example/a.png'), '');
    assert.equal(sanitizeChannelLogo('http://img.example/a.png', { httpsOnly: false }), 'http://img.example/a.png');
    assert.equal(sanitizeChannelLogo('data:image/png;base64,AAAA'), '');
    assert.equal(sanitizeChannelLogo('CAR: A&E'), '');
    assert.equal(sanitizeChannelLogo('https://example.com/'), '');
    assert.equal(sanitizeChannelLogo('https://localhost/logo.png'), '');
    assert.equal(sanitizeChannelLogo('https://127.0.0.1/logo.png'), '');
    assert.equal(sanitizeChannelLogo(`https://img.example/${'a'.repeat(1100)}.png`), '');
    assert.equal(hasValidChannelLogo('https://img.example/ok.webp'), true);
    assert.equal(hasValidChannelLogo(''), false);

    assert.equal(
      staticBadChannelReason({ name: 'Canal 10', url: 'https://cdn.example/10.m3u8', logo: '', requireLogo: true }),
      'sin-imagen',
    );
    assert.equal(
      staticBadChannelReason({ name: 'Canal 10', url: 'https://cdn.example/10.m3u8', logo: 'http://img.example/10.png', requireLogo: true }),
      'sin-imagen',
    );
    assert.equal(
      staticBadChannelReason({ name: 'Canal 10', url: 'https://cdn.example/10.m3u8', logo: 'https://img.example/10.png', requireLogo: true }),
      null,
    );
  });
});
