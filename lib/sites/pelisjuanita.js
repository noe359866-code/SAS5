'use strict';

/**
 * pelisjuanita.org — Instancia principal de la familia «vidapi» (`/api/rest/v1`
 * + `videoapp.mov` → visor `vimeos.net`). El recorrido compartido reside en
 * `lib/sites/vidapi.js`.
 */

const {
  PLAYER,
  audioOf,
  candidatesOf,
  pick,
  playerUrlOf,
  episodeOf,
  seasonOf,
  frameOf,
  subDubOf,
  subtitlesOfEmbed,
  mediaOfEmbed,
  createVidapiProvider,
} = require('./vidapi');

const provider = createVidapiProvider({
  key: 'pelisjuanita',
  name: 'PelisJuanita',
  base: 'https://pelisjuanita.org',
  player: PLAYER,
});

module.exports = {
  BASE: provider.BASE,
  PLAYER: provider.PLAYER,
  audioOf,
  candidatesOf,
  pick,
  playerUrlOf,
  episodeOf,
  seasonOf,
  frameOf,
  subDubOf,
  subtitlesOfEmbed,
  mediaOfEmbed,
  searchPelisJuanita: provider.search,
};
