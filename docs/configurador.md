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
4. **Que no se pueda romper la reproducción.** Ningún filtro deja cero opciones
   si había alguna.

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
| `audio` | `all` \| `lat` \| `cast` \| `sub` \| `pt` | idioma preferido en VOD (reordena, no descarta). `pt` es el doblaje brasileño, desde el 29-11-2026 ([pomfy.md](pomfy.md)) |
| `quality` | `all` \| `1080p` \| `720p` \| `480p` | tope de calidad en VOD (con respaldo) |
| `providers` / `omitProviders` | claves de `VOD_PROVIDERS` | webs VOD consultadas para `tt…`, `tmdb:…`, `kitsu:…`, `spfx:…` |

Claves desconocidas (`lang`, `region`, `platforms`, `studios`, `streams` de
versiones retiradas) se ignoran: el enlace sigue instalando el addon completo.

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
