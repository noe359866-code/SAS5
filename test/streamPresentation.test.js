'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { toDirectStream } = require('../lib/streams');
const { playlistChannels, playlistStreams } = require('../lib/livePlaylist');

test('la presentación distingue audio, episodio, formato, subtítulos y opciones sin modificar reproducción', () => {
  const hit = { titles: ['Mi serie'], title: 'Mi serie S02E03 1080p Latino', provider: 'fanpelis',
    audioLabel: 'Latino', quality: 'HLS', url: 'https://cdn.example/a.m3u8?token=abc',
    playbackOrigin: 'https://player.example', subtitles: [{ url: 'https://cdn.example/es.vtt', lang: 'es' }] };
  const stream = toDirectStream(hit, null, 1, 2);
  assert.equal(stream.name, 'Mi serie');
  assert.match(stream.title, /^T2E3 · 🎧 Latino\n/);
  assert.match(stream.title, /1080p/);
  assert.match(stream.title, /HLS/);
  assert.match(stream.title, /💬 Subtítulos/);
  assert.match(stream.title, /Opción 2/);
  assert.doesNotMatch(stream.title, /fanpelis/i);
  assert.equal(stream.url, hit.url);
  assert.deepEqual(stream.subtitles, hit.subtitles);
  assert.deepEqual(stream.behaviorHints.proxyHeaders.request, { Origin: hit.playbackOrigin, Referer: `${hit.playbackOrigin}/` });
});

test('sin audio declarado no se inventa el idioma y sin distintivos se muestra el formato', () => {
  const stream = toDirectStream({ title: 'Obra', titles: ['Obra'], quality: 'MP4', url: 'https://cdn.example/a.mp4' }, { badges: [] });
  assert.equal(stream.title, '🎧 Audio no indicado\nMP4');
});

test('las señales en vivo muestran grupo, nivel de comprobación y alternativas', () => {
  const channel = playlistChannels().find(c => c.urls.length > 1);
  assert.ok(channel);
  const rows = playlistStreams(channel.id, { signals: 2 });
  assert.equal(rows.length, 2);
  assert.match(rows[0].title, /🔴 En vivo/);
  assert.match(rows[0].title, /\n(?:✅ Señal verificada|🟡 Playlist comprobada|⚠️ Sin verificar) · Opción 1/);
  assert.match(rows[1].title, /Opción 2/);
  assert.equal(rows[0].url, channel.urls[0].url);
  assert.doesNotMatch(playlistStreams(channel.id, { signals: 1 })[0].title, /Opción/);
});
