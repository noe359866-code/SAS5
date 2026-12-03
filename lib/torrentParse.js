'use strict';

/**
 * Parser mínimo de archivos .torrent (Bencode) + SHA-1 puro en JS.
 * Funciona tanto en Node.js (tests) como en el navegador (sin depender de crypto.subtle).
 */

function sha1(bytes) {
  const len = bytes.length;
  const bitLen = len * 8;
  const padLen = ((len + 8) >> 6 << 6) + 64;
  const buf = new Uint8Array(padLen);
  buf.set(bytes);
  buf[len] = 0x80;
  // Longitud en bits (big-endian 64-bit; suficiente para archivos < 512 MB)
  const hi = Math.floor(bitLen / 0x100000000);
  const lo = bitLen >>> 0;
  const view = new DataView(buf.buffer);
  view.setUint32(padLen - 8, hi, false);
  view.setUint32(padLen - 4, lo, false);

  let h0 = 0x67452301;
  let h1 = 0xefcdab89;
  let h2 = 0x98badcfe;
  let h3 = 0x10325476;
  let h4 = 0xc3d2e1f0;
  const w = new Int32Array(80);

  for (let offset = 0; offset < padLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getInt32(offset + i * 4, false);
    }
    for (let i = 16; i < 80; i++) {
      const n = w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16];
      w[i] = (n << 1) | (n >>> 31);
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;

    for (let i = 0; i < 80; i++) {
      let f, k;
      if (i < 20) {
        f = (b & c) | (~b & d);
        k = 0x5a827999;
      } else if (i < 40) {
        f = b ^ c ^ d;
        k = 0x6ed9eba1;
      } else if (i < 60) {
        f = (b & c) | (b & d) | (c & d);
        k = 0x8f1bbcdc;
      } else {
        f = b ^ c ^ d;
        k = 0xca62c1d6;
      }
      const temp = (((a << 5) | (a >>> 27)) + f + e + k + w[i]) | 0;
      e = d;
      d = c;
      c = (b << 30) | (b >>> 2);
      b = a;
      a = temp;
    }

    h0 = (h0 + a) | 0;
    h1 = (h1 + b) | 0;
    h2 = (h2 + c) | 0;
    h3 = (h3 + d) | 0;
    h4 = (h4 + e) | 0;
  }

  const out = new Uint8Array(20);
  const outView = new DataView(out.buffer);
  outView.setUint32(0, h0, false);
  outView.setUint32(4, h1, false);
  outView.setUint32(8, h2, false);
  outView.setUint32(12, h3, false);
  outView.setUint32(16, h4, false);
  return out;
}

function toHex(bytes) {
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

function decodeUtf8(bytes) {
  if (!(bytes instanceof Uint8Array)) return '';
  return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
}

function parseTorrentBytes(input) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (!bytes.length || bytes[0] !== 0x64 /* 'd' */) {
    throw new Error('El archivo no es un .torrent válido (no empieza por un diccionario Bencode).');
  }

  let pos = 0;
  let infoStart = -1;
  let infoEnd = -1;

  function readValue(depth, isRootDict) {
    if (pos >= bytes.length) throw new Error('Archivo .torrent truncado.');
    const ch = bytes[pos];

    // Entero: i<num>e
    if (ch === 0x69 /* 'i' */) {
      pos++;
      const end = bytes.indexOf(0x65 /* 'e' */, pos);
      if (end === -1) throw new Error('Entero Bencode sin cierre.');
      const num = Number(decodeUtf8(bytes.subarray(pos, end)));
      pos = end + 1;
      return num;
    }

    // Lista: l...e
    if (ch === 0x6c /* 'l' */) {
      pos++;
      const arr = [];
      while (pos < bytes.length && bytes[pos] !== 0x65 /* 'e' */) {
        arr.push(readValue(depth + 1, false));
      }
      if (pos >= bytes.length) throw new Error('Lista Bencode sin cierre.');
      pos++;
      return arr;
    }

    // Diccionario: d...e
    if (ch === 0x64 /* 'd' */) {
      pos++;
      const obj = Object.create(null);
      while (pos < bytes.length && bytes[pos] !== 0x65 /* 'e' */) {
        const keyBytes = readValue(depth + 1, false);
        if (!(keyBytes instanceof Uint8Array)) {
          throw new Error('Clave de diccionario Bencode inválida.');
        }
        const key = decodeUtf8(keyBytes);
        const valStart = pos;
        const val = readValue(depth + 1, false);
        const valEnd = pos;
        if (isRootDict && key === 'info') {
          infoStart = valStart;
          infoEnd = valEnd;
        }
        obj[key] = val;
      }
      if (pos >= bytes.length) throw new Error('Diccionario Bencode sin cierre.');
      pos++;
      return obj;
    }

    // Cadena de bytes: <len>:<data>
    if (ch >= 0x30 && ch <= 0x39) {
      const colon = bytes.indexOf(0x3a /* ':' */, pos);
      if (colon === -1) throw new Error('Cadena Bencode sin separador.');
      const len = Number(decodeUtf8(bytes.subarray(pos, colon)));
      if (!Number.isInteger(len) || len < 0) throw new Error('Longitud de cadena Bencode inválida.');
      pos = colon + 1;
      if (pos + len > bytes.length) throw new Error('Cadena Bencode truncada.');
      const slice = bytes.subarray(pos, pos + len);
      pos += len;
      return slice;
    }

    throw new Error('Token Bencode inesperado en la posición ' + pos + '.');
  }

  const root = readValue(0, true);
  if (infoStart === -1 || infoEnd <= infoStart || !root.info || typeof root.info !== 'object') {
    throw new Error('El archivo .torrent no contiene un diccionario "info" válido.');
  }

  const infoHash = toHex(sha1(bytes.subarray(infoStart, infoEnd)));
  const name = root.info.name instanceof Uint8Array ? decodeUtf8(root.info.name).trim() : '';

  const trackers = [];
  const seen = new Set();
  function addTracker(raw) {
    if (!(raw instanceof Uint8Array)) return;
    const url = decodeUtf8(raw).trim();
    if (!url || seen.has(url)) return;
    seen.add(url);
    trackers.push(url);
  }

  if (root.announce) addTracker(root.announce);
  if (Array.isArray(root['announce-list'])) {
    for (const tier of root['announce-list']) {
      if (Array.isArray(tier)) {
        for (const item of tier) addTracker(item);
      } else {
        addTracker(tier);
      }
    }
  }

  const limitedTrackers = trackers.slice(0, 12);
  let magnet = 'magnet:?xt=urn:btih:' + infoHash;
  if (name) magnet += '&dn=' + encodeURIComponent(name);
  for (const tr of limitedTrackers) {
    magnet += '&tr=' + encodeURIComponent(tr);
  }

  return {
    infoHash,
    name,
    trackers: limitedTrackers,
    magnet,
  };
}

module.exports = {
  sha1,
  parseTorrentBytes,
};
