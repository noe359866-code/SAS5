'use strict';

/**
 * Byse protegido: prueba de trabajo y sello AES-256-GCM.
 *
 * El visor Byse tiene dos formas. La que el addon ya resolvía
 * (`lib/extractors.js` → `lib/mediaParse.js#decryptPlayback`) contesta
 * `GET /api/videos/<code>` con el registro sellado directamente. La que sirven
 * los CDN de Pomfy (`pomfy-cdn.shop`, medido el 29-11-2026 en
 * `.probe/br-worker.md`) no: exige cuatro llamadas y una **prueba de trabajo**.
 *
 *   POST /api/videos/<code>/embed/details    ficha (opcional, solo metadatos)
 *   POST /api/videos/<code>/embed/captcha    → { pow_nonce, pow_difficulty, pow_token }
 *   POST /api/videos/<code>/embed/captcha/verify  → { status:"ok", token }
 *   POST /api/videos/<code>/embed/playback   (X-Captcha-Token) → { playback }
 *
 * El hash de la prueba **no es SHA-256** aunque el campo `algorithm` lo nombre
 * así: es el `gr()` del reproductor, un ChaCha20 sembrado con sus cuatro
 * constantes que llena una tabla de 512 palabras, la baraja dos pasadas y
 * mezcla ocho grupos de 64 palabras. Se busca el menor `s ≥ 0` cuyo digesto de
 * `"<pow_nonce>:<s>"` empiece con `pow_difficulty` bits a cero (16-18 en las
 * muestras: 5 627 y 20 096 intentos, 61 y 246 ms en workerd).
 *
 * El sello se abre con AES-256-GCM: la clave son dos de las treinta
 * `key_parts` que elige la `version` del sello (la v-ésima y la 31-v, en
 * base64url sin relleno), y los últimos 16 bytes del `payload` son la etiqueta.
 *
 * Todo es JS entero y WebCrypto, así que corre igual en Node ≥ 18 y en workerd.
 */

const { base64ToBytes, concatBytes, decryptPlayback } = require('./mediaParse');

const QR_MIX_LR = 2654435761;
const QR_MIX_HR = 2246822519;
const GR_WORDS = 512;
const GR_ROUNDS = 2;
const GR_INIT = [1779033703, 3144134277, 1013904242, 2773480762];

/** Predicado de la prueba: presupuesto por defecto, corto a propósito. */
const POW_BUDGET_MS = 6_000;
const POW_MAX_DIFFICULTY = 24;

const rotl32 = (value, bits) => (((value << bits) | (value >>> (32 - bits))) >>> 0);

/** Ronda de un cuarto de ChaCha20, con la escalera (16, 12, 8, 7). */
function quarterRound(state) {
  state[0] = (state[0] + state[1]) >>> 0; state[3] = rotl32(state[3] ^ state[0], 16);
  state[2] = (state[2] + state[3]) >>> 0; state[1] = rotl32(state[1] ^ state[2], 12);
  state[0] = (state[0] + state[1]) >>> 0; state[3] = rotl32(state[3] ^ state[0], 8);
  state[2] = (state[2] + state[3]) >>> 0; state[1] = rotl32(state[1] ^ state[2], 7);
}

/** Digesto de 256 bits del reproductor (`gr()`), como ocho palabras de 32 bits. */
function grHash(bytes) {
  const state = new Uint32Array(GR_INIT);
  for (let i = 0; i < bytes.length; i += 1) {
    state[0] = (state[0] + bytes[i]) >>> 0;
    state[0] = rotl32(state[0], 7);
    quarterRound(state);
  }
  for (let i = 0; i < 8; i += 1) quarterRound(state);

  const table = new Uint32Array(GR_WORDS);
  for (let i = 0; i < GR_WORDS; i += 1) {
    quarterRound(state);
    table[i] = (state[0] ^ state[2]) >>> 0;
  }
  for (let round = 0; round < GR_ROUNDS; round += 1) {
    for (let s = 0; s < GR_WORDS; s += 1) {
      const at = table[s] & (GR_WORDS - 1);
      let mixed = (table[s] + table[at]) >>> 0;
      mixed = rotl32(mixed, 13);
      mixed = (mixed ^ Math.imul(table[(s + 1) & (GR_WORDS - 1)], QR_MIX_LR)) >>> 0;
      table[s] = mixed;
      state[0] = (state[0] ^ mixed) >>> 0;
      quarterRound(state);
    }
  }

  const digest = new Uint32Array(8);
  const span = GR_WORDS / 8;
  for (let i = 0; i < 8; i += 1) {
    quarterRound(state);
    let acc = state[0];
    for (let k = 0; k < span; k += 1) {
      const word = table[i * span + k];
      acc = (acc + word) >>> 0;
      acc = rotl32(acc, 5);
      acc = (acc ^ Math.imul(word, QR_MIX_HR)) >>> 0;
    }
    digest[i] = (acc ^ state[2]) >>> 0;
  }
  return digest;
}

/** Ceros a la izquierda del digesto, palabra a palabra (una palabra nula vale 32). */
function leadingZeroBits(digest) {
  let total = 0;
  for (let i = 0; i < digest.length; i += 1) {
    total += Math.clz32(digest[i]);
    if (digest[i] !== 0) break;
  }
  return total;
}

const encoder = new TextEncoder();

/** Cumple `<prefix><solution>` la dificultad pedida. */
function powMeets(prefix, solution, difficulty) {
  if (!(difficulty > 0)) return true;
  return leadingZeroBits(grHash(encoder.encode(`${prefix}${solution}`))) >= difficulty;
}

/**
 * Resuelve la prueba: el menor `s` cuyo digesto de `<prefix><s>` empieza con
 * `difficulty` bits a cero. Devuelve `null` si se agota el presupuesto, que el
 * proveedor traduce en un descarte (`reason: 'pow-budget'`), nunca en un lance.
 */
function solvePow(prefix, difficulty, { budgetMs = POW_BUDGET_MS, now = Date.now } = {}) {
  if (!(difficulty > 0)) return { solution: '0', tries: 0, ms: 0 };
  if (difficulty > POW_MAX_DIFFICULTY) return null;
  const started = now();
  const deadline = started + budgetMs;
  for (let candidate = 0; ; candidate += 1) {
    const solution = String(candidate);
    if (leadingZeroBits(grHash(encoder.encode(`${prefix}${solution}`))) >= difficulty) {
      return { solution, tries: candidate + 1, ms: now() - started };
    }
    if (now() > deadline) return null;
  }
}

/** Huella del espectador: el reproductor la deriva del navegador; basta la forma. */
function viewerFingerprint(random = globalThis.crypto?.getRandomValues?.bind(globalThis.crypto)) {
  const hex = (bytes) => {
    if (!random) return '0'.repeat(bytes * 2);
    const buffer = new Uint8Array(bytes);
    random(buffer);
    return [...buffer].map((value) => value.toString(16).padStart(2, '0')).join('');
  };
  return { token: hex(16), viewer_id: hex(8), device_id: hex(8), confidence: 0.99 };
}

/**
 * Abre el sello de reproducción. Primero la regla de la versión (dos partes de
 * treinta); si el sello no trae versión útil, se delega en el descifrado por
 * fuerza bruta de ordenaciones que ya usa el visor Byse simple.
 */
async function openPlaybackSeal(playback, subtle = globalThis.crypto?.subtle) {
  if (!playback || typeof playback !== 'object' || !subtle) return null;
  // El CDN nombra el algoritmo de la *prueba de trabajo* («sha256-leading-zero-bits»)
  // y el del sello por separado; si declara otro cifrado, no se intenta.
  if (playback.algorithm && playback.algorithm !== 'AES-256-GCM') return null;
  const parts = Array.isArray(playback.key_parts) ? playback.key_parts : [];
  const version = Number.parseInt(String(playback.version ?? '').trim(), 10);
  const nonce = base64ToBytes(playback.iv);
  const data = base64ToBytes(playback.payload);
  if (!nonce || !data || data.length <= 16) return null;

  if (Number.isInteger(version) && version >= 1 && version <= 20 && parts.length >= 30
    && Math.max(version, 31 - version) <= parts.length) {
    const key = concatBytes([parts[version - 1], parts[30 - version]].map(base64ToBytes).filter(Boolean));
    if (key.length === 32) {
      try {
        const imported = await subtle.importKey('raw', key, 'AES-GCM', false, ['decrypt']);
        const plain = await subtle.decrypt({ name: 'AES-GCM', iv: nonce }, imported, data);
        return JSON.parse(new TextDecoder().decode(plain));
      } catch { /* se prueba la ordenación inversa */ }
      const reversed = concatBytes([parts[30 - version], parts[version - 1]].map(base64ToBytes).filter(Boolean));
      if (reversed.length === 32) {
        try {
          const imported = await subtle.importKey('raw', reversed, 'AES-GCM', false, ['decrypt']);
          const plain = await subtle.decrypt({ name: 'AES-GCM', iv: nonce }, imported, data);
          return JSON.parse(new TextDecoder().decode(plain));
        } catch { /* cae al descifrado genérico */ }
      }
    }
  }
  return decryptPlayback({ ...playback, algorithm: playback.algorithm || 'AES-256-GCM' }, subtle);
}

/** Cuándo caduca el medio sellado, en segundos de Unix (o `null`). */
function sealExpiresAt(playback) {
  const raw = String(playback?.expires_at || '').trim();
  if (!raw) return null;
  const when = Date.parse(raw);
  return Number.isFinite(when) ? Math.floor(when / 1000) : null;
}

module.exports = {
  grHash,
  leadingZeroBits,
  powMeets,
  solvePow,
  viewerFingerprint,
  openPlaybackSeal,
  sealExpiresAt,
  POW_BUDGET_MS,
  POW_MAX_DIFFICULTY,
};
