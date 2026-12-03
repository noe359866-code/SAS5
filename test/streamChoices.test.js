'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const choice = require('../lib/streamChoices');
const streams = require('../lib/streams');
const user = require('../lib/userConfig');
const config = require('../lib/config');

test('audio: solo marca Latino explícito y reconoce el inglés para rechazarlo', () => {
  assert.deepEqual(choice.hitLanguages({ title: 'The French Connection 1080p', titles: ['The French Connection'] }), ['unknown']);
  assert.deepEqual(choice.hitLanguages({ title: 'S.W.A.T. 1080p Latino English', titles: ['S.W.A.T.'] }), ['lat', 'en']);
  assert.deepEqual(choice.hitLanguages({ title: 'Blade Runner 2049 Subtitulado', titles: ['Blade Runner 2049'] }), ['unknown']);
  assert.deepEqual(choice.hitLanguages({ url: 'https://x', audioLabel: 'Castellano' }), ['es']);
  assert.deepEqual(choice.hitLanguages({ url: 'https://x', audioLabel: 'Español latino' }), ['lat']);
  assert.deepEqual(choice.hitLanguages({ url: 'https://example.org/a', provider: 'unregistered-provider' }), ['unknown']);
  assert.deepEqual(choice.hitLanguages({ url: 'https://example.org/a', provider: 'fanpelis' }), ['unknown']);
  assert.deepEqual(choice.hitLanguages({ url: 'https://example.org/a', provider: 'spinflix' }), ['unknown']);
});

test('el filtro general bloquea inglés/dual/desconocido y Pelis182 admite sus idiomas declarados', () => {
  const latino = { title: 'Movie 1080p Latino', titles: ['Movie'] };
  const dual = { title: 'Movie 1080p Latino English', titles: ['Movie'] };
  const english = { title: 'Movie 1080p English', titles: ['Movie'] };
  const unknown = { title: 'Movie 1080p', titles: ['Movie'] };
  const directLatino = { provider: 'spinflix', url: 'https://cdn.example/movie.m3u8', audioLabel: 'Latino' };
  const unverifiableDirect = { provider: 'unregistered-provider', url: 'https://cdn.example/movie.m3u8' };
  assert.equal(choice.hitMatches(latino, null), true);
  assert.equal(choice.hitMatches(dual, null), false);
  assert.equal(choice.hitMatches(english, null), false);
  assert.equal(choice.hitMatches({ audioLabel: 'Castellano' }, null), true);
  assert.equal(choice.hitMatches({ audioLabel: 'Subtitulado en español' }, null), true);
  assert.equal(choice.hitMatches({ audioLabel: 'Subtitulado' }, null), true);
  assert.equal(choice.hitMatches(unknown, null), false);
  assert.equal(choice.hitMatches({ ...directLatino, audioLabel: 'Latino + Inglés' }, null), false);
  assert.equal(choice.hitMatches({ provider: 'pelis182', audioLabel: 'Inglés' }, null), true);
  assert.equal(choice.hitMatches({ provider: 'pelis182', audioLabel: 'Francés' }, null), true);
  assert.equal(choice.hitMatches({ provider: 'pelis182', audioLabel: 'Deutsch' }, null), true);
  assert.equal(choice.hitMatches({ provider: 'pelis182', url: 'https://cdn.example/unknown.m3u8' }, null), false,
    'sin idioma declarado Pelis182 no recibe una etiqueta inventada ni pasa el filtro');
  assert.equal(choice.hitMatches({ provider: 'spinflix', audioLabel: 'Inglés' }, null), false);
  assert.deepEqual(choice.hitLanguages({ audioLabel: 'fr-CA' }), ['fr']);
  assert.equal(choice.hitMatches(directLatino, null), true);
  assert.equal(choice.hitMatches(unverifiableDirect, null), false);
  assert.equal(choice.hitMatches(latino, { streamLanguages: [] }), false);
  assert.equal(choice.hitMatches({ audioLabel: 'Subtitulado' }, { streamLanguages: ['sub'] }), true);
  assert.equal(choice.hitMatches(latino, { streamLanguages: ['sub'] }), false);
  assert.equal(choice.hitMatches(latino, { streamTypes: ['direct'] }), true);
});

test('configuración: solo las fuentes directas y sin selectores de tipo/idioma', () => {
  // El filtro del proveedor no se configura desde la URL; `audio` solo cambia
  // el orden. `normalize` ignora claves antiguas/desconocidas, como `lang` o
  // `streamLanguages`, para no alterar esa política desde un enlace instalado.
  const cfg = user.normalize({ lang: 'en', providers: ['fanpelis', 'retired-indexer'], streamLanguages: ['en'] });
  assert.equal('lang' in cfg, false);
  assert.deepEqual(cfg.providers, ['fanpelis'], 'una fuente retirada no se reactiva');
  assert.equal('streamTypes' in cfg, false);
  assert.equal('streamLanguages' in cfg, false);
  assert.deepEqual(streams.PROVIDER_KEYS, ['fanpelis', 'spinflix',
    'cuevanas3', 'allpeliculas', 'lamovie', 'hackstore', 'allcalidad', 'movienerds', 'pelis182',
    'animeflv', 'animeav1', 'otakustv', 'seriesbl', 'fuegocine', 'pelisjuanita', 'doramasyt', 'videoapi',
    'pomfy', 'comunidad']);
  assert.deepEqual(Object.keys(streams.SEARCHERS).sort(), [...streams.PROVIDER_KEYS].sort());
  assert.deepEqual(Object.keys(choice.PROVIDER_LANGUAGES), streams.PROVIDER_KEYS);
  for (const key of streams.PROVIDER_KEYS) assert.equal(choice.providerType(key), 'direct');
  assert.equal(choice.providerType('retired-indexer'), null);
});

test('las fuentes vigentes siguen activas por defecto; se respetan las listas explícitas y off', (t) => {
  t.after(() => config.reload());
  config.reload({});
  // 'comunidad' no está: sin SUPABASE_URL/SUPABASE_ANON_KEY se quita del
  // fan-out para no gastar una llamada por título en devolver «no configurado».
  assert.deepEqual(streams.activeProviders(null), ['fanpelis', 'spinflix',
    'cuevanas3', 'allpeliculas', 'lamovie', 'hackstore', 'allcalidad', 'pelis182',
    'animeflv', 'animeav1', 'otakustv', 'pelisjuanita', 'videoapi', 'pomfy']);
  assert.deepEqual(streams.activeProviders({ streams: [] }), []);
  assert.deepEqual(streams.activeProviders({ streams: ['pelisjuanita'] }), ['pelisjuanita']);
  config.reload({ STREAM_PROVIDERS: 'all', FANPELIS: 'off' });
  assert.deepEqual(streams.activeProviders(null), ['spinflix',
    'cuevanas3', 'allpeliculas', 'lamovie', 'hackstore', 'allcalidad', 'pelis182',
    'animeflv', 'animeav1', 'otakustv', 'pelisjuanita', 'videoapi', 'pomfy']);
  assert.deepEqual(streams.activeProviders({ streams: ['fanpelis'] }), []);
  config.reload({ STREAM_PROVIDERS: 'fanpelis,spinflix' });
  assert.deepEqual(streams.activeProviders(null), ['fanpelis', 'spinflix']);
  config.reload({ STREAM_PROVIDERS: 'off' });
  assert.deepEqual(streams.activeProviders(null), []);
  assert.deepEqual(streams.activeProviders({ streams: ['pelisjuanita'] }), []);
});

test('los enlaces antiguos conservan su selección válida y nunca reactivan una fuente retirada', (t) => {
  t.after(() => config.reload());
  // `fuegocine` salió de esta lista el 19-11-2026: se volvió a añadir con un
  // adaptador nuevo (API del buscador + visor que declara el audio).
  // 19-11-2026: se retiraron GnulaHD, VideoApp, PelisPlus, GnulaOne y Ultra
  // porque ninguna publicó un medio utilizable en las validaciones en vivo
  // (ver docs/fuentes-retiradas.md).
  const retired = ['flixlatam', 'playlatin', 'animeonlineninja', 'cuevana3', 'cinecalidad', 'tioplus',
    'gnulahd', 'videoapp', 'pelisplus', 'gnulaone', 'ultra',
    'tubeonline', 'mirandogratis'];
  for (const key of retired) assert.equal(choice.providerType(key), null);
  // `decodeConfig` pasó a ser `decodeSegment`, que devuelve el tipo de
  // segmento además de la configuración ya normalizada.
  const readSegment = (segment) => user.decodeSegment(segment).cfg;
  // Simula una URL instalada antes del retiro, sin pasar por el encoder actual.
  const decode = (keys) => readSegment(Buffer.from(JSON.stringify({ country: 'mexico', providers: keys })).toString('base64url'));
  const cfg = decode([...retired, 'spinflix', 'fanpelis', 'spinflix']);
  assert.equal(cfg.country, 'tv_m3u_mexico');
  // 'videoapp' ya no es una fuente retirada: es un alias de videoapi (sus
  // espejos videoapp.mov / videoapp.zip), así que sí se reactiva con ese nombre.
  // El orden es el canónico de userConfig.PROVIDER_KEYS, que no es el del
  // registro de lib/streams.js: normalize ordena, activeProviders filtra.
  assert.deepEqual(cfg.providers, ['spinflix', 'videoapi', 'fanpelis']);
  assert.deepEqual(readSegment(user.encodeConfig(cfg)).providers, ['spinflix', 'videoapi', 'fanpelis']);

  config.reload({});
  assert.deepEqual(streams.activeProviders(cfg), ['fanpelis', 'spinflix', 'videoapi']);
  config.reload({ STREAM_PROVIDERS: [...retired, 'spinflix'].join(',') });
  assert.deepEqual(streams.activeProviders(null), ['spinflix']);
  // El despliegue manda sobre la selección: si el operador solo dejó spinflix,
  // una URL antigua que pide fanpelis no lo reactiva.
  assert.deepEqual(streams.activeProviders(decode(['fanpelis', ...retired])), []);

  // Lista antigua de solo fuentes retiradas (sin 'videoapp', que hoy es alias):
  // selección vacía = todas, el mismo fallback que antes.
  const sinAlias = retired.filter((key) => key !== 'videoapp');
  assert.equal(decode(sinAlias).providers, null);
  assert.deepEqual(streams.activeProviders(decode(sinAlias)), ['spinflix']);
  config.reload({ STREAM_PROVIDERS: sinAlias.join(',') });
  assert.deepEqual(streams.activeProviders(decode(sinAlias)), ['fanpelis', 'spinflix',
    'cuevanas3', 'allpeliculas', 'lamovie', 'hackstore', 'allcalidad', 'pelis182',
    'animeflv', 'animeav1', 'otakustv', 'pelisjuanita', 'videoapi', 'pomfy']);
  assert.deepEqual(decode([]).providers, [], 'una lista vacía explícita apaga todas las fuentes');
  assert.deepEqual(streams.activeProviders(decode([])), [], 'la lista vacía no vuelve al conjunto por defecto');
  config.reload({ STREAM_PROVIDERS: 'off' });
  assert.deepEqual(streams.activeProviders(decode(sinAlias)), []);
});
