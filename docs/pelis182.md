# Pelis182 (audio multilenguaje; reproductor distinto de Vimeos)

Añadido el 3-12-2026 como proveedor opcional de películas, series y anime.
El sitio consultado es [`pelis182.net`](https://pelis182.net/). La extensión
pública de CloudStream-Latino documenta y prueba su flujo de catálogo y
reproducción ([código del proveedor](https://github.com/Menorah/CloudStream-Latino/tree/main/Pelis182/src/main/kotlin/com/menorah/pelis182),
[prueba en vivo](https://github.com/Menorah/CloudStream-Latino/blob/main/Pelis182/src/test/kotlin/com/menorah/pelis182/Pelis182LiveTest.kt)).

## Flujo observado

1. Búsqueda WordPress: `/?s=<título>`.
2. Tarjetas `article.p182-card`; películas y temporadas se abren en sus fichas.
3. Las fichas publican el player en `paulinito.com/player/<id>/` (incluido en
   `data-uvpi-src` o en botones `data-iframe`). En series, se selecciona el
   botón cuya etiqueta coincide con la temporada y episodio solicitados.
4. El HTML del player declara fuentes HLS/MP4; algunas se incluyen mediante
   `JuicyCodes.Run(...)` y se recuperan decodificando su bloque Base64. Los
   HLS publicados usan URLs directas (la prueba del proveedor de CloudStream
   documenta playlists bajo `9bg.net`) y necesitan el `Referer` de Paulinito.

**No es Vimeos/Vimeus.** La integración no abre esas plataformas ni intenta
resolver retos anti-bot. Si la web responde con un challenge, el cliente HTTP
común lo rechaza y el proveedor no entrega enlaces.

## Implementación y límites

- Adaptador: `lib/sites/pelis182.js`; se registra en los proveedores, el
  configurador, `healthz` y el fan-out real de `lib/spinoffAddon.js`.
- El audio se etiqueta solo a partir de declaraciones explícitas: nombre/idioma
  del botón del servidor, campos del player (`audioLanguage`, `language`, `lang`,
  etc.) o pistas `#EXT-X-MEDIA:TYPE=AUDIO` del manifiesto HLS (solo en hosts
  medidos `9bg.net`/`paulinito.com`, no en URLs arbitrarias). Se normalizan
  Latino, Castellano, Inglés y otros códigos/nombres comunes; un servidor sin
  metadatos queda sin `audioLabel` (no se le asigna Latino por defecto) y el
  filtro estricto no lo presenta como idioma conocido. Si el manifiesto lista
  varias pistas, se conserva su lista en la etiqueta. No se deduce la resolución:
  se toma de la etiqueta de cada fuente cuando aparece. Se conservan subtítulos
  del player, excluyendo miniaturas.
- Las páginas de Pelis182 consultadas no expusieron metadatos multilingües
  verificables. Por eso, los casos de varios idiomas en `test/pelis182.test.js`
  usan fixtures sintéticos: prueban el formato de declaraciones soportado, no
  afirman que esas pistas estén disponibles hoy en el sitio.
- Las temporadas sin correspondencia exacta no se sustituyen por otra. El host
  de player se limita a `paulinito.com`; si el sitio rota a otro host, habrá que
  volver a medirlo antes de aceptarlo.
- Pruebas locales con fixtures sintéticos en `test/pelis182.test.js`; no descargan
  ni publican URLs de reproducción.
