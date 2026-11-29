'use strict';

/**
 * allcalidad.cc — Sitio de la familia «vidapi» (`/api/rest/v1` + `videoapp.mov`
 * → `vimeos.net`), distinto de `allcalidad.re` (`/api/rest`).
 */

const { createVidapiProvider } = require('./vidapi');

const provider = createVidapiProvider({
  key: 'allcalidadcc',
  name: 'AllCalidad CC',
  base: 'https://allcalidad.cc',
});

module.exports = {
  BASE: provider.BASE,
  PLAYER: provider.PLAYER,
  searchAllcalidadCc: provider.search,
};
