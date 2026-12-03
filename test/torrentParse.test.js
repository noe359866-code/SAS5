'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { parseTorrentBytes } = require('../lib/torrentParse');
const { renderAportarPage } = require('../lib/aportarPage');

function bencodeStr(str) {
  const buf = Buffer.from(str, 'utf8');
  return Buffer.concat([Buffer.from(buf.length + ':', 'ascii'), buf]);
}

test('parseTorrentBytes extrae info_hash, nombre, trackers y magnet de un .torrent válido', () => {
  const infoDict = Buffer.concat([
    Buffer.from('d', 'ascii'),
    bencodeStr('length'), Buffer.from('i12345e', 'ascii'),
    bencodeStr('name'), bencodeStr('Matrix.1999.1080p.mkv'),
    bencodeStr('piece length'), Buffer.from('i262144e', 'ascii'),
    bencodeStr('pieces'), Buffer.concat([Buffer.from('20:', 'ascii'), Buffer.alloc(20, 0xaa)]),
    Buffer.from('e', 'ascii'),
  ]);

  const expectedHash = crypto.createHash('sha1').update(infoDict).digest('hex');

  const torrent = Buffer.concat([
    Buffer.from('d', 'ascii'),
    bencodeStr('announce'), bencodeStr('udp://tracker.opentrackr.org:1337/announce'),
    bencodeStr('announce-list'),
    Buffer.from('l', 'ascii'),
    Buffer.from('l', 'ascii'), bencodeStr('udp://tracker.opentrackr.org:1337/announce'), Buffer.from('e', 'ascii'),
    Buffer.from('l', 'ascii'), bencodeStr('https://tracker.example.com/announce'), Buffer.from('e', 'ascii'),
    Buffer.from('e', 'ascii'),
    bencodeStr('info'), infoDict,
    Buffer.from('e', 'ascii'),
  ]);

  const res = parseTorrentBytes(new Uint8Array(torrent));
  assert.equal(res.infoHash, expectedHash);
  assert.equal(res.name, 'Matrix.1999.1080p.mkv');
  assert.deepEqual(res.trackers, [
    'udp://tracker.opentrackr.org:1337/announce',
    'https://tracker.example.com/announce',
  ]);
  assert.ok(res.magnet.startsWith(`magnet:?xt=urn:btih:${expectedHash}`));
  assert.ok(res.magnet.includes('dn=Matrix.1999.1080p.mkv'));
  assert.ok(res.magnet.includes('tr=' + encodeURIComponent('https://tracker.example.com/announce')));
});

test('parseTorrentBytes rechaza archivos que no son .torrent válidos', () => {
  assert.throws(() => parseTorrentBytes(Buffer.from('hola mundo')), /no es un \.torrent válido/i);
  assert.throws(() => parseTorrentBytes(Buffer.from('d4:name4:teste')), /"info" válido/i);
});

test('la página /aportar incluye el selector de archivo .torrent y el visor de magnet', () => {
  const html = renderAportarPage({ configured: true });
  assert.ok(html.includes('id="torrentFile"'));
  assert.ok(html.includes('id="magnetOutput"'));
  assert.ok(html.includes('id="copyMagnet"'));
});
