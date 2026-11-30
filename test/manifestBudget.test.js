'use strict';

/**
 * El addonCollection API de Stremio rechaza manifests de más de 8 KB. Como el
 * addon tiene 30 plataformas × 2 tipos + géneros + los estantes de la lista M3U,
 * publicar todo es imposible: `assembleCatalogs()` rellena hasta el tope y
 * descarta el resto. Estos tests fijan ese contrato.
 */
const test = require('node:test');
const assert = require('node:assert/strict');

const core = require('../lib/core');
const catalogs = require('../lib/catalogs');
const config = require('../lib/config');
const userConfig = require('../lib/userConfig');

const MAX = catalogs.MANIFEST_MAX_BYTES;

/** Bytes UTF-8 reales, que es lo que viaja por HTTP. */
function bytes(manifest) {
  return new TextEncoder().encode(JSON.stringify(manifest)).length;
}

test('el manifest por defecto cabe en 8 KB y solo trae canales', () => {
  const manifest = core.buildManifest(null, null);
  assert.ok(manifest.catalogs.length > 0, 'sin estantes el addon no sirve para nada');
  assert.ok(
    manifest.catalogs.every((catalog) => catalog.type === 'tv'),
    'recién instalado no debe ofrecer filas de TMDB (ni gastar bytes en ellas)',
  );
  assert.ok(bytes(manifest) <= MAX, `por defecto ocupa ${bytes(manifest)} de ${MAX}`);
});

test('activar todos los estantes sigue cabiendo: lo que no entra se descarta', () => {
  // Con claves, para que el manifest declare también el recurso meta de VOD y
  // el presupuesto se mida en el caso más caro.
  config.reload({ TMDB_API_KEY: 'budget-test' });
  try {
    const cfg = userConfig.normalize({ vod: catalogs.SHELF_KEYS });
    assert.equal(cfg.shelves.length, catalogs.SHELF_KEYS.length, 'todas las claves son válidas');

    const manifest = core.buildManifest(null, cfg);
    const size = bytes(manifest);
    assert.ok(size <= MAX, `con todo activado ocupa ${size} de ${MAX}`);

    const ids = new Set(manifest.catalogs.map((catalog) => catalog.id));
    // Los canales no se sacrifican nunca: son lo que el addon promete.
    assert.ok(ids.has('tv_m3u_nicaragua'), 'la TV en vivo entra siempre');
    // Y sí entra algo de TMDB: la petición del usuario era poder ver esas filas.
    assert.ok(
      manifest.catalogs.some((catalog) => catalog.type === 'movie'),
      'al menos un estante de películas debe caber',
    );
  } finally {
    config.reload(null);
  }
});

test('assembleCatalogs informa de lo que descartó en vez de callarlo', () => {
  config.reload({ TMDB_API_KEY: 'budget-test' });
  try {
    const cfg = userConfig.normalize({ vod: catalogs.SHELF_KEYS });
    const overhead = bytes({ ...core.buildManifest(null, cfg), catalogs: [] });
    const { catalogs: chosen, dropped } = catalogs.assembleCatalogs(cfg, overhead);

    const all = catalogs.buildDefs(cfg).map((def) => def.id);
    const kept = new Set(chosen.map((catalog) => catalog.id));
    // Todo lo declarado acaba publicado o descartado: nada desaparece en silencio.
    assert.deepEqual(
      [...new Set([...kept, ...dropped])].sort(),
      [...new Set(all)].sort(),
    );
    assert.ok(dropped.length > 0, 'con 60+ estantes pedidos algo tiene que quedar fuera');
    assert.ok(
      dropped.every((id) => !id.startsWith('tv_m3u_')),
      'ningún estante de la lista M3U debe quedar fuera',
    );
  } finally {
    config.reload(null);
  }
});

test('el presupuesto se mide en bytes, no en caracteres', () => {
  // «Próximos estrenos» y «Acción y Aventura» llevan tildes: en UTF-8 cada una
  // son dos bytes. Contar caracteres dejaría pasar un manifest que Stremio
  // rechazaría.
  const nombre = 'Próximos estrenos';
  assert.ok(new TextEncoder().encode(nombre).length > nombre.length);

  const def = catalogs.buildDefs(userConfig.normalize({ vod: ['proximos'] }))
    .find((candidate) => candidate.id === 'cine_proximos');
  assert.equal(def.name, nombre);

  const cfg = userConfig.normalize({ vod: ['proximos'] });
  const manifest = core.buildManifest(null, cfg);
  const declared = manifest.catalogs.find((catalog) => catalog.id === 'cine_proximos');
  assert.ok(declared, 'el estante pedido se publica');
  assert.ok(bytes(manifest) <= MAX);
});

test('no se declara extraSupported: stremio-core no lo lee cuando hay extra', () => {
  // En src/types/addon/manifest.rs `ManifestExtra` es un enum untagged: si el
  // catálogo trae `extra` casa con la variante Full y `extraSupported` se
  // ignora. Declararlo son 35 bytes por catálogo tirados.
  for (const cfg of [null, userConfig.normalize({ vod: catalogs.SHELF_KEYS })]) {
    for (const catalog of core.buildManifest(null, cfg).catalogs) {
      assert.equal(catalog.extraSupported, undefined, `sobra en ${catalog.id}`);
    }
  }
});

test('la selección de estantes viaja en la URL de configuración', () => {
  const cfg = userConfig.normalize({ vod: ['netflix', 'genero_drama', 'tendencias'] });
  const segment = userConfig.encodeConfig(cfg);
  assert.ok(segment, 'una selección no por defecto genera segmento');

  const decoded = userConfig.decodeSegment(segment);
  assert.equal(decoded.kind, 'config');
  assert.deepEqual(decoded.cfg.shelves, ['netflix', 'genero_drama', 'tendencias']);

  // Sin selección no hay segmento: el enlace por defecto sigue siendo corto.
  assert.equal(userConfig.encodeConfig(userConfig.normalize({})), '');
});

test('un estante desactivado no resuelve aunque llegue la petición', async () => {
  config.reload({ TMDB_API_KEY: 'budget-test' });
  const tmdb = require('../lib/tmdb');
  const original = tmdb.catalogItems;
  let calls = 0;
  tmdb.catalogItems = async () => { calls += 1; return [{ id: 1 }]; };
  try {
    const cfg = userConfig.normalize({ vod: ['tendencias'] });
    // `cine_netflix` existe pero este usuario no lo activó.
    assert.deepEqual(await catalogs.resolveCatalog('movie', 'cine_netflix', cfg, {}), []);
    assert.equal(calls, 0, 'no debe gastar una petición de TMDB en un estante apagado');
    assert.ok(userConfig.shelfEnabled(cfg, 'cine_tendencias'));
    assert.ok(!userConfig.shelfEnabled(cfg, 'cine_netflix'));
  } finally {
    tmdb.catalogItems = original;
    config.reload(null);
  }
});
