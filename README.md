# RamdonLatam Canales

Addon gratuito para Stremio dedicado a canales de TV en vivo: sus catálogos y fichas son solo de TV (nada de estantes de películas o series), aunque sigue resolviendo enlaces de películas y series para las fichas que vienen de otros addons (Cinemeta, TMDB, Kitsu). Es configurable desde [`/configure`](#configurador-configure).

## Catálogos del addon

Los catálogos de Stremio reproducen los `group-title` de la M3U: países (Nicaragua, México, EE. UU., España…), además de grupos temáticos y especiales como Deportes, Cine, Música y 24/7. Cada grupo es paginado y entrega los mismos nombres, logos y señales que la lista. El addon incluye fichas y resolución de streams para canales `tv`.

## Configurador (`/configure`)

El addon es **configurable**: cada instalación puede llevar su propia selección codificada en la URL (`https://<host>/<segmento>/manifest.json`, donde `<segmento>` es base64url de un JSON compacto). No hace falta cuenta ni base de datos: Stremio guarda la URL y la configuración viaja en cada petición.

Abre `/configure` (o pulsa **Configurar** en Stremio) para elegir:

| Ajuste | Qué cambia en el addon |
| --- | --- |
| País o región principal | Ese estante va primero y el manifest se llama `RamdonLatam · <país>` |
| Estantes del addon | Solo los `group-title` marcados se publican como catálogos |
| Orden de los canales | Recomendado, alfabético o verificados primero |
| Canales por página | 24, 50, 100 (defecto) o 200 por estante |
| Señales por canal | Cuántas opciones alternativas (1–8) aparecen al reproducir |
| Solo señales verificadas | Oculta canales cuya emisión no se comprobó en CI |
| Idioma preferido | Latino, castellano o subtitulado primero en películas y series |
| Calidad máxima | Tope 1080p/720p/480p en películas y series |
| Fuentes activas | Qué webs VOD se consultan para `tt…`, `tmdb:…`, `kitsu:…` y `spfx:…` |

Detalles de implementación:

- `lib/userConfig.js` normaliza, codifica y decodifica la selección; ignora claves desconocidas (los enlaces antiguos siguen funcionando) y serializa siempre la lista más corta (`groups` u `omit`) para que la URL sea compartible.
- `lib/addonRoute.js` interpreta el prefijo `/<segmento>/…` con las mismas reglas en Node/Vercel y en el Worker: configuración personal, sesión heredada de UltraPelisHD, ruta normal o JSON roto (`404 invalid_config`).
- `lib/configurePage.js` genera la página; la sirven `/configure`, `/<segmento>/configure` y `/` cuando el cliente pide HTML. `/` sigue redirigiendo al manifest para Stremio.
- Ningún filtro puede dejar al usuario sin reproducción: si el tope de calidad no lo cumple ningún enlace, se ofrecen los disponibles.

## Enmascaramiento de enlaces en Cloudflare Worker

Las URLs de stream de los canales no se devuelven directamente a Stremio: el Worker entrega rutas opacas cifradas y retransmite el HLS, reescribiendo también las URLs de manifiestos, segmentos y claves. Para habilitarlo, configura una clave privada de al menos 24 caracteres:

```sh
openssl rand -hex 32 | npx wrangler secret put M3U_PROXY_SECRET
```

Para desarrollo local, guarda la clave privada en `.dev.vars` o `.env` (usa `.dev.vars.example` como guía). **No la publiques en Git.** Sin esta clave, la API de streams de la M3U no devuelve los enlaces directos.

Esto oculta los orígenes en la respuesta del addon, pero no puede impedir por completo que alguien copie el catálogo, reutilice una URL proxy o inspeccione solicitudes desde un cliente que reproduce el canal. Como la lista M3U de este repositorio es pública, tampoco se puede impedir que copien su contenido mientras siga siendo accesible públicamente.

- **Manifest:** `/manifest.json`
- **Instalación en Stremio:** `stremio://<host>/manifest.json`
- **Lista M3U completa:** [`listas/ramdonlatam-tv.m3u`](listas/ramdonlatam-tv.m3u)
- **M3U pública:** `https://raw.githubusercontent.com/noe359866-code/SAS5/main/listas/ramdonlatam-tv.m3u`

La M3U combina semillas de canales, agrupa los canales por país o tema y conserva señales alternativas como entradas separadas. Los catálogos del Worker usan directamente esa misma fuente. Se regenera con `npm run m3u:export`; las semillas están en `lib/data/liveChannels*.json`. El exportador valida que haya un `EXTINF` y una URL HTTP(S) por señal, escribe atómicamente y bloquea reducciones mayores al 50 % o crecimientos mayores a 4× frente a la lista previa. Para cambios intencionales grandes, usa `--allow-large-change`; `--check` revisa si está al día y `--dry-run` muestra el resultado sin escribir.

## Desarrollo local

Requiere Node.js 18 o posterior.

```sh
npm install
npm start
```

El servidor expone las rutas del addon más el configurador:

- `http://localhost:7000/configure` — página de configuración (también en `/<segmento>/configure`).
- `http://localhost:7000/` — la página si la abre un navegador; redirige al manifest para Stremio.
- `http://localhost:7000/manifest.json`, `/catalog/…`, `/meta/…`, `/stream/…`, `/healthz`.

Para desarrollar/desplegar en Cloudflare Workers:

```sh
npm run dev:worker
npm run deploy
```

Configura el secret `M3U_PROXY_SECRET` en el Worker antes de habilitar la reproducción enmascarada.

## Comprobaciones

```sh
npm test
npm run m3u:check
npm run m3u:export
```

Los tests comprueban que el manifest solo declara catálogos `tv`, que sus catálogos corresponden a los grupos de la M3U, que los enlaces del proxy ocultan los orígenes y —en `test/configure.test.js`— que el configurador funciona de punta a punta: codificación de la URL, manifest/catálogos/streams filtrados, rutas en Node y en el Worker, y la página ejecutada en un navegador simulado con jsdom.

## Fuentes y actualización de listas

Las listas se alimentan de fuentes M3U públicas y de semillas mantenidas en `lib/data/`. No todas las fuentes están disponibles en todo momento; las URLs de canales pueden caducar o dejar de funcionar. La lista M3U es un índice de enlaces de terceros, no aloja ni retransmite vídeo.

La Action «Actualizar canales y descartar caídos» (lunes y jueves) regenera las semillas, verifica cada señal y descarta solo lo que tiene evidencia de muerte acumulada: dos sondas de acuerdo en la misma ejecución, strikes en dos ejecuciones, host sano y guardas por semilla. Lo transitorio (timeout, 403, 429, 5xx) se conserva, y lo descartado queda en una cuarentena que se puede restaurar.

Para incorporar una lista M3U nueva, usa la Action **«Importar lista M3U de canales»** (workflow_dispatch), no la auditoría completa. Primero puedes marcar `dry_run`; luego la Action prueba la cadena HLS, exige logos HTTPS, regenera y comprueba la M3U, ejecuta pruebas enfocadas y publica solo si todo pasa. Si no encuentra canales nuevos aceptados, el informe incluye los conteos de duplicados, filtros, logos y señales muertas/sin veredicto, y no publica cambios.

```sh
npm run channels:audit       # audita sin escribir nada
npm run channels:prune       # audita y escribe
npm run channels:quarantine  # lista lo descartado
npm run channels:add -- --m3u=https://ejemplo.com/lista.m3u --require-add --export
```

Detalles en [`docs/verificador-canales.md`](docs/verificador-canales.md).
