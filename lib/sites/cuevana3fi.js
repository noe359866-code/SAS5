'use strict';

/**
 * cuevana3.fi — Sitio de la familia «vidapi» (`/api/rest/v1` + `videoapp.mov`
 * → `vimeos.net`).
 */

const { createVidapiProvider } = require('./vidapi');

const provider = createVidapiProvider({
  key: 'cuevana3fi',
  name: 'Cuevana 3 FI',
  base: 'https://cuevana3.fi',
});

module.exports = {
  BASE: provider.BASE,
  PLAYER: provider.PLAYER,
  searchCuevana3Fi: provider.search,
};
