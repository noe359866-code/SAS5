# Pomfy (portugués brasileño)

Fuente registrada el 29-11-2026. Adaptador en `lib/sites/pomfy.js`, prueba de
trabajo y sello en `lib/bysePow.js`, pruebas en `test/pomfy.test.js` y
`test/bysePow.test.js`, sondas en `scripts/br-probe{4,5,6,7}.mjs` y
`scripts/br-worker-probe.mjs` (resultados en `.probe/br-worker.md` y
`.probe/br-probe{4,5,6,7}.md`).

Es la primera fuente del addon en **portugués brasileño** y la que más se
parece a Vimeus: contesta por identificador de TMDB, declara la calidad y
entrega un HLS firmado, todo sin ejecutar JavaScript.

## Cómo está montado el sitio

| Paso | Qué se pide | Qué se usa |
|---|---|---|
| Fuentes | `GET https://pomfy.my/api/watch-sources?id=<tmdb>&tipo=filme` (serie: `&tipo=serie&temporada=<S>&episodio=<E>`) | `{ mode, sources: [{ kind, label, description, embedUrl, token }] }`; `kind` es `byse` o `flyfile`. Fuera del catálogo: 404 `{"error":"não encontrado"}` |
| Visor | `embedUrl` = `https://pomfy-cdn.shop/e/<código>` | su API **no** sirve el registro por GET: `/api/videos/<código>` → 404 `{"error":"video not found"}`. Hay que pasar por el recorrido protegido |
| Desafío | `POST <cdn>/api/videos/<código>/embed/captcha` con `{}` | `{ pow_nonce, pow_difficulty, pow_token, expires_in, algorithm }` |
| Prueba | — (CPU local) | el menor `s ≥ 0` cuyo hash de `"<pow_nonce>:<s>"` empieza con `pow_difficulty` bits a cero |
| Verificación | `POST …/embed/captcha/verify` | `{ pow_token, solution, fingerprint }` → `{ status:"ok", token }` |
| Sello | `POST …/embed/playback` con `X-Captcha-Token` | `{ playback: { algorithm, iv, payload, key_parts[30], version, expires_at } }` |
| Medio | AES-256-GCM sobre `payload` | `{ poster_url, generated_at, sources: [{ url, label, quality, mime_type, height, bitrate_kbps }], tracks }` |
| Lista | CDN de Sprint: `…sprintcdn.<dominio>/hls2/…/.urlset/master.m3u8?t=…` | maestro con variantes y `#EXT-X-MEDIA:TYPE=AUDIO … LANGUAGE="pt",NAME="Português"` |

Las tres llamadas al visor llevan `X-Embed-Origin` (host de la página de
reproducción), `X-Embed-Referer` (`pomfy.my/assistir/<tmdb>` en películas,
`api.pomfy.stream/serie/<tmdb>/<S>/<E>` en series) y `X-Embed-Parent`
(`<cdn>/e/<código>`). La huella del espectador (`token`, `viewer_id`,
`device_id`, `confidence`) solo necesita la forma: valores aleatorios valen.

### La prueba de trabajo no es SHA-256

El campo `algorithm` dice `sha256-leading-zero-bits`, pero el hash del
reproductor es otra cosa: un ChaCha20 sembrado con sus cuatro constantes que
llena una tabla de 512 palabras, la baraja dos pasadas y mezcla ocho grupos de
64 palabras para dar 256 bits. `lib/bysePow.js#grHash` lo reproduce; calcular
SHA-256 nunca encuentra una solución. Es la misma función que usa el cliente de
referencia (GoAnime, `internal/scraper/providers/pomfy/pow.go`), comprobada
contra sus vectores.

### El sello

La clave son **dos de las treinta** `key_parts`: la `version` del sello (1-20)
dice cuáles, la v-ésima y la 31-v, cada una de 16 bytes en base64url. Los
últimos 16 bytes de `payload` son la etiqueta GCM. Sin `version` el sello no se
abre: el descifrado por ordenaciones que usa el visor Byse simple
(`lib/mediaParse.js#decryptPlayback`, dos partes) no puede probar treinta.

## Decisiones del adaptador

- **Identidad**: solo TMDB. Sin `tmdbId` el resultado es `no-tmdb-id`; una serie
  sin temporada y episodio, `episode-required`. Un 404 de la API es `no-match`
  (la obra no está en el catálogo) y no se abre el visor.
- **Audio**: lo declara el maestro, no el sello. Se lee con `probeHls` (una
  petición) y se publica *Dublado* si hay pista `pt`, *Dublado / Latino* si
  además hay `la`. Si el maestro no trae portugués, el resultado es
  `audio-unverified` y no se publica nada: una fuente brasileña puede servir la
  versión original. El inglés presente en el mismo maestro (`LANGUAGE="en"`) no
  se anuncia, porque no quita el doblaje.
- **Calidad**: se elige la fuente de mayor `height` del sello y la resolución se
  confirma en el maestro (`RESOLUTION` de la mejor variante).
- **Caducidad**: el sello vive ~15 minutos, que se publica como `expiresAt` para
  que la caché de la respuesta no sobreviva al enlace.
- **Medio abierto**: el CDN de Sprint sirvió maestro, variantes y primer trozo
  **sin `Referer`** y desde dos redes distintas (workerd y runner), así que no
  hace falta cabecera de reproducción; de todos modos se declara
  `playbackOrigin: https://pomfy.my`.

## Por qué no se resuelve en el Worker

La prueba de trabajo es CPU pura y el Worker de producción está en el plan Free
de Cloudflare, cuyo techo son **10 ms de CPU por invocación** (ver
[fuentes-retiradas.md](fuentes-retiradas.md)). Lo medido en workerd y en el
runner, con dificultad 16 en todas las muestras:

| Título | Intentos | Tiempo |
|---|---|---|
| Stranger Things 1x01 | 202 873 | 1 758 ms |
| Breaking Bad 1x01 | 55 848 | 485 ms |
| Matrix | 10 885 | 118 ms |
| Stranger Things 1x01 (workerd) | 20 096 | 246 ms |
| Breaking Bad 1x01 (workerd) | 5 627 | 61 ms |

Es entre 6 y 250 veces el presupuesto completo de una invocación, y un exceso de
CPU en Cloudflare aborta **toda** la petición, no solo esta fuente. Por eso el
adaptador se descarta solo cuando el presupuesto está acotado:
`requestScope.remainingSubrequests()` es finito únicamente en `worker.mjs`, que es
la misma señal que ya usa `lib/sites/ultrapelishd.js`. En el Worker devuelve
`{ hits: [], reason: 'pow-cpu-limit' }` sin gastar ni una petición; en Node
(Express/Vercel) y en las pruebas, resuelve.

El techo propio es `POW_BUDGET_MS = 6000`. Empezó en 2 500 ms y la validación en
vivo lo subió: con ese techo, una de cada cuatro obras se quedó sin enlace
(`pow-budget {"difficulty":16}` en *Intensa-Mente 2*,
`.probe/sites-live.md`), porque la distribución tiene cola larga. Si el sitio
subiera la dificultad a 18 (2⁸ veces más trabajo), el resultado sería
`pow-budget` en vez de bloquear la respuesta.

## Alcance medido

`.probe/br-probe7.md` (runner, 29-11-2026), 20 obras populares por TMDB:

| Grupo | Con fuente | Sin fuente |
|---|---|---|
| Películas (10) | 9 | *El origen*, *Alien: Romulus*, *Intensa-Mente* (orig.) — 404 |
| Series (7) | 7 | *Los anillos de poder* — 404 |
| Anime (3) | 0 | *Naruto*, *Naruto Shippuden*, *Ataque a los titanes* — 404 |

Es cine y serie de imagen real; el anime no está (lo cubre AnimesDigital, ver
[brasil-2026-11-29.md](brasil-2026-11-29.md)). Algunas obras traen una segunda
fuente `flyfile`, que no se resuelve: el visor Byse es el único que publica un
medio reproducible.

## Medición en vivo

[Run 46313871964](https://github.com/noe359866-code/SAS5/actions/runs/46313871964)
(`Adaptadores de sitios en vivo`, 29-11-2026): la sonda llama al adaptador real
(`scripts/sites-live.js` → `searchPomfy`), no a `curl`. De los siete controles con
TMDB, cinco publicaron un HLS doblado y el enlace se comprobó después con un GET
sin cabeceras: 200 `application/vnd.apple.mpegurl`.

| Control | Resultado | ms |
|---|---|---:|
| *Matrix* | 1 hit HLS, **Dublado / Latino** | 2 021 |
| *Spider-Man: Un nuevo día* | 1 hit HLS, Dublado | 1 827 |
| *Breaking Bad* T1E1 | 1 hit HLS, Dublado | 2 330 |
| *Deadpool & Wolverine* | 1 hit HLS, Dublado | 3 043 |
| *Stranger Things* T1E1 | 1 hit HLS, Dublado | 2 604 |
| *Alien: Romulus* | `no-match` (fuera del catálogo) | 100 |
| *Intensa-Mente 2* | `pow-budget {difficulty:16}` con el techo de 2 500 ms | 2 851 |

Ese último fallo es el que subió `POW_BUDGET_MS` a 6 000: la prueba tiene cola
larga y con 2,5 s se perdía una obra de cada cuatro. En ese run, los controles
sin TMDB (*Naruto*, *La Odisea*, *Ao Ashi*…) dieron `no-tmdb-id`, que era lo
esperado: esta fuente no busca por título.

## Actualización de la matriz amplia (03-12-2026)

La [sonda 47017273657](https://github.com/noe359866-code/SAS5/actions/runs/47017273657)
fija un TMDB ID para cada uno de sus 18 controles. Pomfy devolvió 11 hits en 11
controles; el primer enlace de cada uno respondió HTTP 200 con tipo HLS. Los
otros siete controles dieron `no-match`. Esto amplía la cobertura de la prueba
del 29-11 (cinco hits de siete controles con ID), por lo que no debe leerse
como una mejora directa entre dos muestras con denominadores distintos. La
sonda solo comprueba el primer manifiesto, no sus segmentos.

## Presupuesto

Cinco peticiones por título (fuentes, desafío, verificación, sello y maestro) y
de 43 ms a 1,8 s de CPU; en la validación en vivo, 1,8-3,0 s de extremo a
extremo por obra resuelta. La respuesta se cachea hasta ~14,5 minutos
(`computeStreamTtl` con el `expiresAt` del sello), así que la prueba de trabajo
no se repite en cada petición de la misma obra.
