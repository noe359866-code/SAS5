# Candidatas PT-BR medidas desde workerd

Ejecutado el 2026-11-29T21:02:30.094Z en 32.7 s con `wrangler dev` (runtime real del addon).
Diagnóstico independiente: este Worker no lo importa el punto de entrada de producción.

| Fuente | Paso | HTTP | Resultado | Detalle |
|---|---|---|---|---|
| animefire-api | /animes/pesquisar | 403 | http-403 | text/html · 6316B · 36 ms · API JSON con audio declarado |
| animesfhd | /api/series | 403 | http-403 | text/html · 4916B · 89 ms · API JSON con audios por ficha |
| startflix | / | 200 | responde | text/html · 67704B · 721 ms · catálogo (WordPress) |
| painel-aso | /filme/tt0133093 | 200 | responde | text/html · 12277B · 482 ms · panel por IMDb, reproductores Byse |
| pobreflix | /api | — | TypeError | — · 0B · 2751 ms · API JSON con tmdb_id y audio |
| redeflixapi | /filme/603 | 403 | http-403 | text/html · 4920B · 50 ms · reproductor por TMDB, pista dublado/legendado |
| superflixapi | /filme/603 | 200 | desafío-en-el-cuerpo | text/html · 17710B · 510 ms · reproductor por TMDB |
| redecanais | /pesquisar/ | 403 | desafío-cf | text/html · 5749B · 57 ms · buscador del sitio · cf-mitigated=challenge |
| topcine | / | 403 | http-403 | text/html · 4916B · 53 ms · catálogo (su visor está tras Turnstile) |
| azullog | /filme/603 | 403 | http-403 | text/html · 4914B · 47 ms · visor por TMDB |
| streambetter | /filme/603 | 200 | desafío-en-el-cuerpo | text/html · 3850B · 4263 ms · reproductor por TMDB |
| videasy-br | /superflix/sources-with-title | — | TimeoutError | — · 0B · 15001 ms · HLS multi-áudio cifrado |
| animesdigital | buscador | 200 | OK | fichas=20 · boruto-naruto-the-movie-2 |
| animesdigital | ficha | 200 | OK | eps=1 |
| animesdigital | episodio | 200 | OK | iframes=1 · visor=api.anivideo.net/cdn/v1.ZEqmFWzFnp2XpCHEeCPHssQqwd2AsFufCTU5 |
| animesdigital | visor STCode | 200 | OK | file:=1 · cdn-sv01.maximaimg.online/stream/n/naruto-shippuden-filmes-dublado/08 |
| animesdigital | lista | 200 | OK | maestro · variantes=0 · idiomas=ninguno |
| animedrive | episodio | 200 | OK | servidores=Dublado · medios=mangas.cloud |
| animedrive | MP4 mangas.cloud | 403 | rechazado | text/html · 4548B · <!DOCTYPE html> <!--[if lt IE 7]> <html  |
| pomfy | watch-sources (película) | 200 | OK | byse · pomfy-cdn.shop/e/h3gxdwio2wlo · Servidor 1 |
| pomfy | captcha (película) | 200 | OK | dificultad=16 · algoritmo=sha256-leading-zero-bits · caduca=1800s |
| pomfy | prueba de trabajo (película) | — | resuelta | 20.096 intentos · 246 ms en workerd |
| pomfy | verify (película) | 200 | OK | estado=ok · token sí |
| pomfy | playback (película) | 200 | sellado | AES-256-GCM · versión=18 · partes=30 · caduca=2026-11-29T21:17:27.635986727Z |
| pomfy | descifrado (película) | — | OK | 1 · 1080p@edge1-waw-sprintcdn.r66nv9ed.com · pistas=0 |
| pomfy | lista (película) | 200 | OK | maestro · variantes=1 · LANGUAGE=pt/la · NAME=Português/Latine |
| pomfy | coste total (película) | — | medido | 5 peticiones · 246 ms de prueba de trabajo |
| pomfy | watch-sources (serie) | 200 | OK | byse · pomfy-cdn.shop/e/yyd28sf1yssp · Servidor 1 |
| pomfy | captcha (serie) | 200 | OK | dificultad=16 · algoritmo=sha256-leading-zero-bits · caduca=1800s |
| pomfy | prueba de trabajo (serie) | — | resuelta | 5627 intentos · 61 ms en workerd |
| pomfy | verify (serie) | 200 | OK | estado=ok · token sí |
| pomfy | playback (serie) | 200 | sellado | AES-256-GCM · versión=8 · partes=30 · caduca=2026-11-29T21:17:29.125622237Z |
| pomfy | descifrado (serie) | — | OK | 1 · 1080p@edge1-waw-sprintcdn.r66nv9ed.com · pistas=0 |
| pomfy | lista (serie) | 200 | OK | maestro · variantes=1 · LANGUAGE=pt/en · NAME=Português/English |
| pomfy | coste total (serie) | — | medido | 10 peticiones · 61 ms de prueba de trabajo |

## Peticiones por fuente

| Fuente | Peticiones |
|---|---|
| pomfy | 10 |
| animesdigital | 5 |
| animedrive | 4 |
| animefire-api | 1 |
| animesfhd | 1 |
| startflix | 1 |
| painel-aso | 1 |
| pobreflix | 1 |
| redeflixapi | 1 |
| superflixapi | 1 |
| redecanais | 1 |
| topcine | 1 |
| azullog | 1 |
| streambetter | 1 |
| videasy-br | 1 |

Controles: Matrix (TMDB 603 / tt0133093), Breaking Bad 1x01 (TMDB 1396), anime «naruto».
No se imprimen URLs firmadas, tokens, códigos ni soluciones de la prueba de trabajo.
