'use strict';

/** Validaciones y guardas para la lista de canales regenerada en M3U. */

function countM3uEntries(text) {
  return String(text || '').split(/\r?\n/).filter((line) => /^#EXTINF:/i.test(line.trim())).length;
}

function normalizeGeneratedM3u(text) {
  const lines = String(text || '').replace(/^\uFEFF/, '').split(/\r?\n/)
    .filter((line) => !/^#\s*Fecha:/i.test(line.trimEnd()));
  return `${lines.join('\n').replace(/\n+$/, '')}\n`;
}

function fail(message) {
  throw new Error(`M3U de canales inválido: ${message}`);
}

/**
 * Comprueba que el modelo de canales y el texto exportado tengan una entrada
 * EXTINF y una URL HTTP(S) por cada señal, sin campos que puedan inyectar
 * nuevas líneas en una playlist.
 */
function validateGeneratedM3u(channels, m3u, expectedEntries) {
  if (!Array.isArray(channels)) fail('la fuente no es una lista de canales');
  if (!Number.isInteger(expectedEntries) || expectedEntries < 0) fail('recuento esperado inválido');
  if (typeof m3u !== 'string' || !m3u.startsWith('#EXTM3U\n')) fail('falta la cabecera #EXTM3U');

  const control = /[\u0000-\u001f\u007f]/;
  let sourceEntries = 0;
  for (let i = 0; i < channels.length; i++) {
    const channel = channels[i];
    if (!channel || typeof channel !== 'object' || Array.isArray(channel)) {
      fail(`canal ${i + 1} no es un objeto`);
    }
    if (!String(channel.name || '').trim() || !String(channel.group || '').trim()) {
      fail(`canal ${i + 1} no tiene nombre o grupo`);
    }
    if (!Array.isArray(channel.urls) || channel.urls.length === 0) {
      fail(`canal ${i + 1} no tiene señales`);
    }
    for (const [field, value] of [
      ['nombre', channel.name], ['grupo', channel.group], ['slug', channel.slug || ''],
      ['logo', channel.logo || ''],
    ]) {
      if (control.test(String(value))) fail(`${field} del canal ${i + 1} contiene caracteres de control`);
    }
    if (channel.logo && !/^https:\/\//i.test(String(channel.logo))) {
      fail(`logo del canal ${i + 1} no usa HTTPS`);
    }
    for (const [j, signal] of channel.urls.entries()) {
      if (!signal || typeof signal.url !== 'string' || !signal.url.trim()) {
        fail(`señal ${j + 1} del canal ${i + 1} no tiene URL`);
      }
      for (const [field, value] of [
        ['URL', signal.url], ['User-Agent', signal.ua || ''], ['Referer', signal.ref || ''],
      ]) {
        if (control.test(String(value))) fail(`${field} de la señal ${j + 1} del canal ${i + 1} contiene caracteres de control`);
      }
      let parsed;
      try { parsed = new URL(signal.url); } catch { fail(`URL inválida en la señal ${j + 1} del canal ${i + 1}`); }
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        fail(`la señal ${j + 1} del canal ${i + 1} no usa HTTP(S)`);
      }
      sourceEntries += 1;
    }
  }
  if (sourceEntries !== expectedEntries) {
    fail(`el constructor contó ${expectedEntries} señales pero la fuente contiene ${sourceEntries}`);
  }

  let extinf = 0;
  let urls = 0;
  let waitingForUrl = false;
  for (const rawLine of m3u.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    if (/^#EXTINF:/i.test(line)) {
      if (waitingForUrl) fail('una entrada EXTINF no tiene URL');
      extinf += 1;
      waitingForUrl = true;
      continue;
    }
    if (/^https?:\/\//i.test(line)) {
      if (!waitingForUrl) fail('hay una URL sin una entrada EXTINF previa');
      urls += 1;
      waitingForUrl = false;
      continue;
    }
    if (!line.startsWith('#')) fail(`línea inesperada: ${line.slice(0, 80)}`);
  }
  if (waitingForUrl) fail('la última entrada EXTINF no tiene URL');
  if (extinf !== expectedEntries || urls !== expectedEntries) {
    fail(`recuento inconsistente: ${extinf} EXTINF, ${urls} URL y ${expectedEntries} esperadas`);
  }
  return { channels: channels.length, entries: expectedEntries };
}

/**
 * Frena una regeneración que reduzca de forma brusca la lista publicada. La
 * comparación usa las entradas EXTINF de la versión anterior y admite una
 * opción explícita para cambios intencionales de gran tamaño.
 */
function guardM3uChange(previousText, nextEntries, {
  maxDropPct = 50,
  maxGrowthFactor = 4,
  allowLargeChange = false,
} = {}) {
  const before = countM3uEntries(previousText);
  const after = Number(nextEntries);
  const dropLimit = Number(maxDropPct);
  const growthLimit = Number(maxGrowthFactor);
  if (!Number.isInteger(after) || after < 0) throw new TypeError('nextEntries debe ser un entero no negativo');
  if (!Number.isFinite(dropLimit) || dropLimit < 0 || dropLimit > 100) {
    throw new RangeError('maxDropPct debe estar entre 0 y 100');
  }
  if (!(growthLimit > 0) || Number.isNaN(growthLimit)) {
    throw new RangeError('maxGrowthFactor debe ser mayor que 0');
  }
  const changePct = before ? ((after - before) / before) * 100 : null;
  if (allowLargeChange || before === 0) {
    return { ok: true, before, after, changePct, reason: '' };
  }
  const minAllowed = before * (1 - dropLimit / 100);
  if (after < minAllowed) {
    const droppedPct = ((before - after) / before) * 100;
    return {
      ok: false, before, after, changePct,
      reason: `reducción excesiva: ${droppedPct.toFixed(1)} % > ${dropLimit} %`,
    };
  }
  if (after > before * growthLimit) {
    return {
      ok: false, before, after, changePct,
      reason: `crecimiento anómalo: ${before} → ${after} (>${growthLimit}×; posible fuente wildcard)`,
    };
  }
  return { ok: true, before, after, changePct, reason: '' };
}

module.exports = {
  countM3uEntries,
  normalizeGeneratedM3u,
  validateGeneratedM3u,
  guardM3uChange,
};
