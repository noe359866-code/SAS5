'use strict';

/**
 * cinehax.org — Sitio de la familia «vidapi» (`/api/rest/v1` + `videoapp.mov`
 * → `vimeos.net`).
 */

const { createVidapiProvider } = require('./vidapi');

const provider = createVidapiProvider({
  key: 'cinehax',
  name: 'CineHax',
  base: 'https://cinehax.org',
});

module.exports = {
  BASE: provider.BASE,
  PLAYER: provider.PLAYER,
  searchCinehax: provider.search,
};
