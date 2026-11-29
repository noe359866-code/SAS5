'use strict';

/**
 * seriesyonkis.cx — CMS `/wp-api/v1` con visor Vimeos (misma familia `wpa`
 * que Cuevana 3, Allpelículas, LaMovie y HackStore), verificada en vivo el
 * 29-11-2026 en películas y series.
 */

const { createVimeosJsonProvider } = require('./vimeosJson');

const provider = createVimeosJsonProvider({
  key: 'seriesyonkis',
  name: 'SeriesYonkis',
  base: 'https://seriesyonkis.cx',
  api: 'https://seriesyonkis.cx/wp-api/v1',
  dialect: 'wpa',
  maxRequests: 8,
});

module.exports = {
  BASE: provider.BASE,
  API: provider.API,
  pickPost: provider.pickPost,
  pickEpisode: provider.pickEpisode,
  audioOf: provider.audioOf,
  embedsOf: provider.embedsOf,
  searchSeriesyonkis: provider.search,
};
