# Configurador del addon (`/configure`)

Estado: **activo desde el 29-11-2026**. Sustituye a la página estática
`public/configure.html`, que estaba retirada del enrutado y además no ejecutaba
ni una línea de su propio script (referenciaba `typesEl`, `platformsEl` y
`genresEl`, inexistentes: `ReferenceError` en carga, cero URLs generadas).

## Qué hace falta para que una configuración «funcione al 100 %»

1. **Que la página se sirva.** Antes, `/configure` se reescribía a `/` y
   terminaba en un `302` al manifest en Node/Vercel; en el Worker solo existía
   como archivo estático que nadie enrutaba.
2. **Que la página funcione.** Sin errores de script, sin dependencias externas
   y con respaldo para navegadores sin `TextEncoder` ni `:has()`.
3. **Que el addon aplique lo elegido.** Antes el prefijo `/<segmento>/…` se
   recortaba y se tiraba: cualquier configuración devolvía el mismo manifest.
4. **Que los filtros sean predecibles.** El tope de calidad conserva el respaldo
   de resultados; la selección de fuentes es estricta y una lista explícita vacía
   puede dejar la respuesta sin streams, si eso eligió la persona.

## Ruta de la configuración

```
https://<host>/<segmento>/manifest.json      ← lo que se instala en Stremio
https://<host>/<segmento>/configure          ← la página con esa selección cargada
https://<host>/<segmento>/catalog/tv/<id>.json
https://<host>/<segmento>/stream/tv/<id>.json
```

`<segmento>` = base64url (sin padding) de un JSON compacto. Solo se serializan
las claves que cambian algo, y de cada lista se publica la variante más corta:

```json
{"omit":["cine"],"country":"nicaragua","verified":true,"sort":"name",
 "perPage":50,"signals":2,"audio":"lat","quality":"720p",
 "omitProviders":["vimeus"]}
```

| Clave | Valores | Efecto |
| --- | --- | --- |
| `groups` / `omit` | slugs de estante (`mexico`, `deportes`…) | catálogos publicados en el manifest y accesibles |
| `country` | slug de estante de país | va primero; el manifest pasa a llamarse `RamdonLatam · <país>` |
| `verified` | `true` | solo canales con señal comprobada en CI |
| `sort` | `default` \| `name` \| `verified` | orden dentro de cada estante |
| `perPage` | 24 \| 50 \| 100 \| 200 | canales por página (`skip` sigue paginando) |
| `signals` | 1–8 | señales alternativas por canal |
| `audio` | `all` \| `lat` \| `cast` \| `sub` \| `pt` \| `en` \| `other` | idioma preferido en VOD (reordena, no descarta). `pt` es el doblaje brasileño; `en` prioriza inglés y `other`, otros idiomas |
| `quality` | `all` \| `1080p` \| `720p` \| `480p` | tope de calidad en VOD (con respaldo) |
| `providers` / `omitProviders` | claves de `VOD_PROVIDERS` | webs VOD consultadas para `tt…`, `tmdb:…`, `kitsu:…`, `spfx:…` |
| `vod` | claves de estante (`netflix`, `genero_drama`, `tendencias`…) | estantes de películas/series publicados en el manifest. Vacío = ninguno |

Se conservan aliases históricos: `streams` / `sources` valen como selección de
fuentes y `lang` / `language` como preferencia de audio. Campos que ya no tienen
uso —por ejemplo `region`, `platforms`, `studios`, `streamTypes` o
`streamLanguages`— se ignoran para mantener compatibles los enlaces antiguos.

La clave se llama `vod` y no `shelves` porque `shelves` ya era un alias histórico
de `groups` (los estantes de países de la lista M3U): reutilizarla se comía la
selección de países.

### Selección VOD y valores por defecto

`providers: null` (sin selección en la URL) significa el conjunto normal del
addon. `seriesbl`, `fuegocine`, `doramasyt` y `movienerds` quedan fuera de ese
conjunto y solo se consultan al activarlas expresamente: SeriesBL y DoramasYT
son catálogos de nicho y no se midieron en la última sonda amplia; FuegoCine no
obtuvo hits aceptados en sus 18 controles. MovieNerds requiere un TMDB ID y
sigue experimental: el 03-12 devolvió candidatos en 18/18 controles, pero el
primer medio de Naruto, Ao Ashi S2 y Black Clover S2 respondió HTTP 404.

Una lista explícita `providers: []` significa **ninguna fuente**. Se serializa y
se conserva en la URL; no equivale a «sin configuración». El botón **Restablecer**
borra esa selección y vuelve al conjunto predeterminado, no a «todas las fuentes».

La selección se aplica antes de iniciar las consultas a cada proveedor y luego
se vuelve a aplicar al filtrar los resultados. También se cruza con el allowlist
del despliegue (`STREAM_PROVIDERS`); `STREAM_PROVIDERS=off` apaga todas las
fuentes. Así, una fuente desmarcada no consume peticiones de búsqueda, incluidas
las rutas de IDs directos de SpinFlix.

## Estantes de películas y series (TMDB)

Desde el 29-11-2026 el addon vuelve a publicar estantes de películas y series,
conviviendo con los de la lista M3U. Hay 45 seleccionables en `/configure`,
agrupados en tres bloques:

| Bloque | Estantes | Qué consulta |
| --- | --- | --- |
| Películas y series | tendencias, populares, top, en cines, próximos, en emisión, anime, en TV hoy | TMDB (TVMaze para el último, sin clave) |
| Por plataforma | 30 servicios (Netflix, Prime, Disney+, Max, ViX, Claro video…) | `discover` + `with_watch_providers` |
| Series por género | acción, comedia, crimen, drama, misterio, sci-fi + miniseries | `discover/tv` + `with_genres` |

Cada estante produce hasta dos filas, `cine_<clave>` y `tv_<clave>`, con el
mismo nombre corto («Netflix», no «Películas · Netflix»): Stremio las separa por
pestaña de tipo y el prefijo costaría ~11 bytes por catálogo.

**Necesitan clave.** Sin `TMDB_API_KEY` (o `TMDB_ACCESS_TOKEN`) `lib/tmdb.js`
corta antes de hacer ninguna petición y las filas salen vacías, así que:

- `/configure` avisa de que el despliegue no tiene clave;
- el manifest **no** declara el recurso `meta` para `movie`/`series`, porque
  `lib/meta.js` devolvería una ficha mínima que culpa a la configuración y
  taparía a Cinemeta. Con `null`, Stremio sigue con el siguiente addon de
  metadatos.

**Región.** `WATCH_REGION` (por diseño `NI`) casi no tiene catálogo en
JustWatch. Para los estantes de plataforma se prueba la región propia y las de
`WATCH_REGION_FALLBACK` (`MX,US`) y **gana la que más títulos trae**, no la
primera que devuelva algo; en cuanto una llena la página se deja de preguntar.
La región elegida se cachea (`platform-region:v2:…`) para que las páginas
siguientes sean coherentes con la primera. Nunca se concatenan listas de varias
regiones: mezclarlas cambia la longitud de cada página y repite títulos entre
distintos `skip`.

## Límite de 8 KB del manifest

El addonCollection API de Stremio rechaza manifests de más de 8 KB. Con 38
estantes de la M3U + 45 de TMDB (hasta 90 filas) es imposible publicarlo todo,
así que `assembleCatalogs()` (`lib/catalogs.js`) rellena hasta el tope:

1. mide el manifest con `catalogs: []` —`core.buildManifest()` pasa ese
   `overheadBytes`— y reserva 128 bytes de margen para lo que crece fuera
   (`ADDON_NAME`, el país en el nombre, el logo);
2. añade catálogos en orden de prioridad: **canales primero** (nunca se
   sacrifican) y detrás los estantes TMDB que el usuario activó;
3. lo que no cabe se descarta y se registra en la consola del Worker.

El coste se cuenta en **bytes UTF-8**, no en caracteres: «Próximos estrenos» y
«Acción y Aventura» llevan tildes que en UTF-8 son dos bytes.

Dos decisiones de ahorro vienen de aquí:

- los nombres son cortos y se repiten entre película y serie (~11 bytes menos
  por catálogo);
- **no se emite `extraSupported`**. En `stremio-core`
  (`src/types/addon/manifest.rs`) `ManifestExtra` es un enum *untagged*: si el
  catálogo trae `extra` casa con la variante `Full` y `extraSupported` ni se
  lee. Declararlo además de `extra` eran 35 bytes por catálogo tirados —1330
  bytes en el manifest actual—.

Coste medido: 5843 bytes por defecto (38 estantes de TV), ~6350 con tres
estantes TMDB activados. Caben unos 14 estantes TMDB (~60 filas) antes de que
empiece el descarte; marcar los 45 deja fuera los últimos.

`test/manifestBudget.test.js` fija ese contrato: el tope se cumple por defecto y
con todo activado, los canales entran siempre, lo descartado se informa, y el
presupuesto se mide en bytes.

## Clasificación del primer segmento (`lib/addonRoute.js`)

Mismas reglas en `api/index.js` (Node/Vercel) y `worker.mjs` (Cloudflare):

| Segmento | Resultado |
| --- | --- |
| JSON objeto base64url | configuración personal (`cfg`) |
| JSON objeto con `mm_member`/`mm_mk` | sesión UltraPelisHD (mandan las cookies) |
| `uph_<base64>` o `mm_member=…; mm_mk=…` en crudo | sesión UltraPelisHD |
| JSON objeto roto (`{"groups":[`) | `404 invalid_config` con pista |
| cualquier otra cosa | addon por defecto (tolerancia histórica) |

`/<segmento>` a secas responde `302` a `/<segmento>/manifest.json`.

## Caché

La URL incluye el segmento, así que la caché de Cloudflare y la de los navegadores
no mezclan instalaciones. En memoria, `handleSpinFlixStream` añade
`userConfig.signature(cfg)` a su clave para que dos selecciones distintas no
compartan enlaces resueltos.

## Página

`lib/configurePage.js` es la única fuente: genera HTML + CSS + JS en línea, con
los datos reales del addon inyectados en `<script type="application/json">`
(estantes con recuento de canales y verificados, fuentes VOD, valores por
diseño). No hay archivo estático que pueda divergir ni peticiones a terceros.

Comportamiento garantizado por `test/configure.test.js` (jsdom):

- arranca sin errores y con la URL limpia;
- cada control cambia el segmento y el resumen en vivo;
- atajos «Todos», «Solo LatAm», «Solo temáticas», «Ninguno», «Restablecer»;
- buscador de estantes sin importar acentos («mexi» → México);
- copiar URL, instalar con `stremio://`, `history.replaceState` para compartir;
- sin estantes activos no se genera URL instalable: se avisa;
- si el HTML llega sin datos, lo dice en vez de romperse en silencio.
