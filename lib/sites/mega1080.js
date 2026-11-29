'use strict';

/**
 * mega1080.me — API JSON `/api/rest` con visor Vimeos (misma variante `rest`
 * que `allcalidad.re`), verificada en vivo el 29-11-2026:
 *
 *   buscar    -> { data: { posts: [{_id, title, overview}] } }
 *   episodios -> { data: [{_id, season_number, episode_number}] }
 *   player    -> { data: { embeds: [{url: "https://vimeos.net/embed-….html",
 *                                    lang: "latino", quality: "Full HD"}] } }
 */

const { createVimeosJsonProvider } = require('./vimeosJson');

const provider = createVimeosJsonProvider({
  key: 'mega1080',
  name: 'Mega1080',
  base: 'https://mega1080.me',
  api: 'https://mega1080.me/api/rest',
  dialect: 'rest',
  maxRequests: 8,
});

module.exports = {
  BASE: provider.BASE,
  API: provider.API,
  pickPost: provider.pickPost,
  pickEpisode: provider.pickEpisode,
  audioOf: provider.audioOf,
  embedsOf: provider.embedsOf,
  searchMega1080: provider.search,
};
