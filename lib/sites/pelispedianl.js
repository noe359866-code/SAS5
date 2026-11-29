'use strict';

/**
 * pelispedia.nl — Sitio de la familia «vidapi» (`/api/rest/v1` + `videoapp.mov`
 * → `vimeos.net`).
 */

const { createVidapiProvider } = require('./vidapi');

const provider = createVidapiProvider({
  key: 'pelispedianl',
  name: 'Pelispedia',
  base: 'https://pelispedia.nl',
});

module.exports = {
  BASE: provider.BASE,
  PLAYER: provider.PLAYER,
  searchPelispediaNl: provider.search,
};
