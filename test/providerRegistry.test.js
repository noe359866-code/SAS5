'use strict';

/**
 * Coherencia del registro de fuentes de vídeo.
 *
 * Una fuente nueva se escribe en cinco sitios que no se ven entre sí: el
 * registro con su buscador (`lib/streams.js`), los idiomas que se le suponen
 * (`lib/streamChoices.js`), la lista del configurador (`lib/userConfig.js`), la
 * del `healthz` (`lib/core.js`) y el fan-out que de verdad se ejecuta
 * (`lib/spinoffAddon.js`). Si uno se olvida, la fuente o no se consulta, o se
 * consulta y sus enlaces se descartan por idioma, o no se puede apagar. Este
 * archivo lo comprueba en CI (`npm test`) para todas, y en particular para la
 * primera fuente en portugués brasileño (Pomfy, 29-11-2026) y para los aportes
 * de la comunidad (30-11-2026), que estuvieron registrados sin estar llamados.
 */

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const streams = require('../lib/streams');
const choice = require('../lib/streamChoices');
const core = require('../lib/core');
const userConfig = require('../lib/userConfig');

test('las cuatro listas del registro coinciden y toda fuente tiene buscador', () => {
  assert.deepEqual(Object.keys(streams.SEARCHERS).sort(), [...streams.PROVIDER_KEYS].sort(),
    'cada fuente registrada tiene su buscador y no sobra ninguno');
  assert.deepEqual(Object.keys(choice.PROVIDER_LANGUAGES), streams.PROVIDER_KEYS,
    'los idiomas se declaran en el mismo orden que el registro');
  for (const key of streams.PROVIDER_KEYS) {
    assert.equal(choice.providerType(key), 'direct', `${key} es una fuente directa`);
    assert.ok(userConfig.PROVIDER_KEYS.includes(key), `${key} se puede elegir en /configure`);
    assert.ok(core.STREAM_PROVIDERS_LIST.includes(key), `${key} se anuncia en healthz`);
  }
  assert.equal(choice.providerType('retired-indexer'), null);
});

test('Pomfy está registrada en las cuatro listas, en su grupo y con sus idiomas', () => {
  assert.ok(streams.PROVIDER_KEYS.includes('pomfy'));
  assert.equal(typeof streams.SEARCHERS.pomfy, 'function');
  assert.deepEqual(choice.PROVIDER_LANGUAGES.pomfy, ['pt', 'lat'],
    'dobla al portugués y a veces trae pista latina; nunca castellano ni subtitulado');
  assert.ok(core.STREAM_PROVIDERS_LIST.includes('pomfy'));
  const entry = userConfig.VOD_PROVIDERS.find((provider) => provider.key === 'pomfy');
  assert.equal(entry.group, 'brasil');
  assert.ok(userConfig.PROVIDER_GROUPS.some((group) => group.key === 'brasil'),
    'el configurador tiene una sección para las fuentes en portugués');
  assert.equal(userConfig.PROVIDER_KEYS.includes('pomfy'), true);
  assert.equal(streams.PROVIDER_NAMES.pomfy, 'Pomfy (dublado PT-BR)');
});

test('Pelis182 está registrado como fuente en español latino sin reproductor Vimeos', () => {
  assert.ok(streams.PROVIDER_KEYS.includes('pelis182'));
  assert.equal(typeof streams.SEARCHERS.pelis182, 'function');
  assert.deepEqual(choice.PROVIDER_LANGUAGES.pelis182, ['lat']);
  assert.ok(core.STREAM_PROVIDERS_LIST.includes('pelis182'));
  const entry = userConfig.VOD_PROVIDERS.find((provider) => provider.key === 'pelis182');
  assert.equal(entry.group, 'otros');
  assert.equal(streams.PROVIDER_NAMES.pelis182, 'Pelis182');
  const spinoff = fs.readFileSync(path.join(__dirname, '..', 'lib', 'spinoffAddon.js'), 'utf8');
  assert.match(spinoff, /searchPelis182\(effectiveResolved\.title/, 'la fuente participa en el fan-out real del addon');
  const adapter = fs.readFileSync(path.join(__dirname, '..', 'lib', 'sites', 'pelis182.js'), 'utf8');
  assert.match(adapter, /paulinito\.com/i);
  assert.doesNotMatch(adapter, /vimeos?\.net/i, 'el adaptador no abre Vimeos/Vimeus');
});

test('el portugués es un idioma del addon: se reconoce, se filtra y se puede preferir', () => {
  assert.ok(choice.LANGUAGES.includes('pt'), 'sin «pt» un enlace doblado se descartaría siempre');
  assert.deepEqual(choice.hitLanguages({ audioLabel: 'Dublado' }), ['pt']);
  assert.deepEqual(choice.hitLanguages({ audioLabel: 'Dublado / Latino' }), ['lat', 'pt']);
  assert.equal(choice.hitMatches({ audioLabel: 'Dublado' }, null), true);
  assert.equal(choice.hitMatches({ audioLabel: 'Dublado / Latino' }, null), true);
  assert.equal(choice.hitMatches({ audioLabel: 'Inglés' }, null), false, 'el original solo sigue fuera');
  assert.equal(choice.hitMatches({ audioLabel: 'Dublado' }, { streamLanguages: ['sub'] }), false);

  const option = userConfig.AUDIO_OPTIONS.find((item) => item.key === 'pt');
  assert.equal(option.label, 'Portugués');
  assert.ok(userConfig.normalize({ audio: 'pt' }).audio === 'pt', 'la preferencia viaja en la URL');
  assert.equal(userConfig.normalize({ audio: 'klingon' }).audio, userConfig.DEFAULTS.audio);

  const dublado = { provider: 'pomfy', audioLabel: 'Dublado', url: 'https://cdn/master.m3u8', resolution: '1080p' };
  const latino = { provider: 'spinflix', audioLabel: 'Latino', url: 'https://cdn/lat.m3u8', resolution: '1080p' };
  assert.equal(userConfig.audioPreferenceRank(dublado, { audio: 'pt' }), 0);
  assert.equal(userConfig.audioPreferenceRank(latino, { audio: 'pt' }), 1);
  assert.equal(userConfig.audioPreferenceRank(dublado, { audio: 'lat' }), 1);
  assert.equal(userConfig.audioPreferenceRank(dublado, { audio: 'all' }), 0);
  // Las preferencias reordenan, nunca descartan.
  assert.deepEqual(userConfig.filterVodHits([latino, dublado], { audio: 'pt' }), [latino, dublado]);
  // Y la fuente se puede apagar explícitamente.
  assert.deepEqual(userConfig.filterVodHits([latino, dublado], { providers: ['pomfy'] }), [dublado]);
});

test('el configurador ofrece la preferencia en portugués y la fuente', () => {
  const page = require('../lib/configurePage');
  const html = page.renderConfigurePage({ origin: 'https://addon.example', cfg: userConfig.normalize({}), version: core.VERSION });
  assert.match(html, /Doblaje brasileño primero/, 'la opción de audio está en la página');
  assert.match(html, /Portugués \(Brasil\)/, 'la sección de fuentes en portugués está en la página');
  assert.match(html, /Pomfy/, 'la fuente se puede apagar desde la página');
});

test('los distintivos de calidad salen del nombre sintético del proveedor', () => {
  const { badgeLine } = require('../lib/badges');
  assert.equal(badgeLine('Interestelar 2014 1080p WEB-DL Latino Fanpelis', ['Interestelar', 'Interstellar']), '1080p · WEB-DL · LAT');
  assert.equal(badgeLine('Matrix 1999 2160p HDR10+ BluRay Dublado Pomfy', ['Matrix']), '2160p · HDR10+ · BluRay · PT');
  assert.equal(badgeLine('Breaking Bad 2008 S05E14 720p Subtitulado', ['Breaking Bad']), '720p · SUB');
  // Con los distintivos apagados la fila anuncia el formato, que es lo único seguro.
  assert.equal(badgeLine('Interestelar 2014 1080p WEB-DL Latino', ['Interestelar'], []), '');
  assert.equal(badgeLine('Interestelar 2014 1080p WEB-DL Latino', ['Interestelar'], ['audio']), 'LAT');
  assert.equal(badgeLine('', ['Interestelar']), '');
});

test('la comunidad está enganchada al fan-out que se ejecuta, no solo al registro', () => {
  // `lib/streams.js` es un registro que solo leen los tests y `scripts/`: el
  // camino real de una película es core.js -> spinoffAddon.js, que tiene su
  // propio fan-out con las fuentes escritas a mano. Registrar `comunidad` en el
  // registro y olvidarse de spinoffAddon la dejaba inerte: la base se llenaba de
  // aportes aprobados que nadie servía. Se comprueba leyendo el archivo porque
  // `fanOutSecondaryProviders` no está exportado y ejecutarlo llamaría a todas
  // las webs de verdad.
  const spinoff = fs.readFileSync(path.join(__dirname, '..', 'lib', 'spinoffAddon.js'), 'utf8');
  assert.match(spinoff, /require\('\.\/comunidad'\)/, 'spinoffAddon debe cargar la fuente');
  assert.match(spinoff, /comunidad\.shouldQuery\(/, 'la llamada va detrás del corte configurado + identidad');
  assert.match(spinoff, /comunidad\.searchComunidad\(/, 'y dentro del fan-out, no fuera');

  // El corte vive en la fuente, que es donde se puede probar sin red.
  const comunidad = require('../lib/comunidad');
  assert.equal(typeof comunidad.shouldQuery, 'function');
  assert.equal(typeof comunidad.enabledFor, 'function');

  // La página de aportes y la ruta existen en los dos runtimes.
  const api = fs.readFileSync(path.join(__dirname, '..', 'api', 'index.js'), 'utf8');
  const worker = fs.readFileSync(path.join(__dirname, '..', 'worker.mjs'), 'utf8');
  assert.match(api, /app\.get\('\/aportar'/);
  assert.match(api, /app\.post\('\/aportar'/);
  assert.match(worker, /pathname === '\/aportar'/);
  assert.match(worker, /aportePost/, 'el Worker deja pasar el POST solo de esa ruta');
});
