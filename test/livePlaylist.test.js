'use strict';

const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const live = require('../lib/liveChannels');
const { SPORTS_CHANNELS } = require('../lib/sportsChannels');
const { buildM3U, playlistChannels, playlistMeta, qualityTier, mergeInto } = require('../lib/livePlaylist');
const { hasValidChannelLogo, staticBadChannelReason } = require('../lib/liveChannelFilter');

describe('lista M3U del repo por países (listas/ramdonlatam-tv.m3u)', () => {
  test('buildM3U emite una entrada EXTINF por URL, con EXTVLCOPT si hay UA', () => {
    const { m3u, entries } = buildM3U([
      { name: 'Canal A', slug: 'canal-a', group: 'Nicaragua', logo: 'https://x/y.png',
        urls: [{ url: 'https://a/1.m3u8', ua: '', ref: '' }, { url: 'https://a/2.m3u8', ua: 'MiUA', ref: 'https://ref/' }] },
      { name: 'Canal B', slug: 'canal-b', group: 'Deportes', logo: '',
        urls: [{ url: 'https://b/1.m3u8', ua: '', ref: '' }] },
    ]);
    assert.equal(entries, 3);
    assert.ok(m3u.startsWith('#EXTM3U\n'));
    assert.match(m3u, /group-title="Nicaragua",Canal A\nhttps:\/\/a\/1\.m3u8/);
    assert.match(m3u, /tvg-id="canal-a-senal-2"[^\n]*,Canal A · señal 2\n#EXTVLCOPT:http-user-agent=MiUA\n#EXTVLCOPT:http-referrer=https:\/\/ref\/\nhttps:\/\/a\/2\.m3u8/);
    assert.match(m3u, /group-title="Deportes",Canal B/);
    const blocks = m3u.split('\n').filter((l) => l.startsWith('#EXTINF'));
    assert.equal(blocks.length, 3);
  });

  test('playlistChannels cubre las semillas y los curados, sin perder señales válidas', () => {
    const channels = playlistChannels();
    const urlsLista = channels.reduce((n, c) => n + c.urls.length, 0);
    const urlsSemillas = liveSeedUrls();
    // La fusión deduplica URLs repetidas entre semillas y descarta canales malos
    // (slots vacíos, placeholders, nombres basura): al menos 60 % de señales únicas.
    assert.ok(urlsLista >= Math.floor(urlsSemillas * 0.6),
      `se perdieron demasiadas señales: ${urlsLista} < 60% de ${urlsSemillas}`);
    assert.ok(channels.length >= Math.floor(urlsSemillas * 0.45),
      `pocos canales: ${channels.length} de ${urlsSemillas} señales brutas`);
    // Toda entrada trae grupo, nombre válido, logo HTTPS válido y al menos una URL http(s)
    for (const ch of channels) {
      assert.ok(ch.group, JSON.stringify(ch));
      assert.ok(ch.name && ch.slug, JSON.stringify(ch));
      assert.equal(
        staticBadChannelReason({ name: ch.name, category: ch.topic, url: ch.urls[0]?.url, logo: ch.logo, unverified: ch.unverified, requireLogo: true }),
        null,
        `canal inválido en playlistChannels: ${ch.group} | ${ch.name} | logo=${ch.logo}`,
      );
      assert.ok(hasValidChannelLogo(ch.logo, { httpsOnly: true }), `sin logo HTTPS válido: ${ch.group} | ${ch.name} | ${ch.logo}`);
      for (const u of ch.urls) assert.match(u.url, /^https?:\/\//, ch.name);
    }
  });

  test('los canales se agrupan por PAÍS y los nombres van limpios (sin ⚠️)', () => {
    const channels = playlistChannels();
    const nicChannels = channels.filter((c) => c.group === 'Nicaragua');
    assert.ok(nicChannels.length > 0, 'falta el grupo Nicaragua');
    for (const nic of nicChannels) {
      assert.doesNotMatch(nic.name, /\(Nicaragua\)/i, 'el país va en el grupo, no en el nombre');
    }
    // Ningún nombre lleva marcas (petición del usuario, 25-11-2026)
    for (const c of channels) assert.doesNotMatch(c.name, /⚠️|sin verificar/i, c.name);
    // Los grupos de país van primero; los temáticos («Deportes», «Cine»…) al final
    const topicIdx = channels.findIndex((c) => ['Deportes', 'Cine', 'Música'].includes(c.group));
    const countryIdx = channels.findIndex((c) => c.group === 'Nicaragua');
    assert.ok(countryIdx >= 0 && topicIdx >= 0, 'faltan grupos esperados');
    assert.ok(countryIdx < topicIdx, 'los países deben ir antes que los grupos temáticos');
  });

  test('qualityTier: segmento comprobado > playlist comprobada > sin comprobar', () => {
    assert.equal(qualityTier({ segmentVerified: true }), 0);
    assert.equal(qualityTier({ unverified: false }), 1);
    assert.equal(qualityTier({ unverified: true, playlistOk: true }), 1);
    assert.equal(qualityTier({ unverified: true }), 2);
    // Sin bandera no se marca como «sin verificar» (igual que antes de la sonda).
    assert.equal(qualityTier({}), 1);
  });

  test('mergeInto: una playlist comprobada no se presenta como señal verificada', () => {
    const merged = new Map();
    // Lo que escribe la sonda de iptvgo.cc: la playlist responde, el segmento no se pudo mirar.
    mergeInto(merged, { name: 'Canal Panel', url: 'http://panel/1.m3u8', country: 'Nicaragua' },
      { unverified: true, segmentVerified: false, playlistOk: true });
    const ch = [...merged.values()][0];
    assert.equal(ch.unverified, true, 'sigue sin verificar');
    assert.equal(ch.segmentVerified, false, 'no se afirma que el vídeo se vea');
    assert.equal(ch.playlistOk, true);
    assert.deepEqual({ seg: ch.urls[0].seg, pl: ch.urls[0].pl }, { seg: false, pl: true });
    assert.equal(qualityTier(ch), 1, 'pero ordena por delante de lo que no se ha mirado');

    // Si la misma tarjeta recibe una señal comprobada por segmento, manda esa.
    mergeInto(merged, { name: 'Canal Panel', url: 'http://cdn/2.m3u8', country: 'Nicaragua' },
      { unverified: false, segmentVerified: true });
    assert.equal(ch.segmentVerified, true);
    assert.equal(ch.unverified, false);
    assert.equal(qualityTier(ch), 0);
    assert.equal(ch.urls[1].seg, true);
  });

  test('mergeInto y playlistMeta sanean logos inválidos (http, base64, texto, espacios)', () => {
    const merged = new Map();
    mergeInto(merged, { name: 'Canal Test', url: 'https://a.example/1.m3u8', country: 'Nicaragua', logo: 'CAR: A&E' }, { unverified: false });
    mergeInto(merged, { name: 'Canal Test', url: 'https://a.example/2.m3u8', country: 'Nicaragua', logo: 'http://inseguro.example/logo.png' }, { unverified: false });
    mergeInto(merged, { name: 'Canal Test', url: 'https://a.example/3.m3u8', country: 'Nicaragua', logo: 'data:image/png;base64,AAAA' }, { unverified: false });
    const ch = [...merged.values()][0];
    assert.equal(ch.logo, '', 'descarta logos no-HTTPS o basura');
    mergeInto(merged, { name: 'Canal Test', url: 'https://a.example/4.m3u8', country: 'Nicaragua', logo: 'https://img.example/mi logo.png' }, { unverified: false });
    assert.equal(ch.logo, 'https://img.example/mi%20logo.png', 'acepta y codifica espacio en logo HTTPS');
    const badMeta = playlistMeta({ id: 'rlch:m3u:ni:x', name: 'X', group: 'Nicaragua', logo: 'CAR: A&E' });
    assert.equal(badMeta.logo, undefined);
    assert.match(badMeta.poster, /\/assets\/logo\.png$/);
  });

  test('la lista del repo está al día con las semillas', () => {
    // Si cambian las semillas, hay que regenerar: node scripts/m3u-export.mjs
    // (la Action semanal lo hace sola tras actualizar las semillas).
    const onDisk = fs.readFileSync('listas/ramdonlatam-tv.m3u', 'utf8')
      .split('\n').filter((l) => !l.startsWith('# Fecha:')).join('\n');
    const fresh = buildM3U(playlistChannels()).m3u
      .split('\n').filter((l) => !l.startsWith('# Fecha:')).join('\n');
    assert.equal(onDisk, fresh, 'lista desactualizada: corre node scripts/m3u-export.mjs');
  });
});

function liveSeedUrls() {
  const verified = require('../lib/data/liveChannelsSeed.json');
  const unverified = require('../lib/data/liveChannelsUnverifiedSeed.json');
  let mega = [];
  try { mega = require('../lib/data/liveChannelsMegaSeed.json'); } catch {}
  let tvclub = [];
  try { tvclub = require('../lib/data/liveChannelsTvclubSeed.json'); } catch {}
  let ent = [];
  try { ent = require('../lib/data/liveChannelsEntSeed.json'); } catch {}
  let sports = null;
  try { sports = require('../lib/data/liveChannelsSportsSeed.json'); } catch {}
  const sportsCount = Array.isArray(sports) && sports.length > 0
    ? sports.length
    : SPORTS_CHANNELS.filter((c) => c.fallback).length;
  return verified.length + unverified.length + mega.length + tvclub.length + ent.length + sportsCount;
}
