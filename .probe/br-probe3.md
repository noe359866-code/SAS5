# Candidatas PT-BR, tercera tanda

Medido desde el runner el 2026-11-29T20:55:33.465Z en 4.9 s.
Se resuelve con el código del addon (`EXTRACTORS.byse`, `probeHls`): un `OK` significa integrable tal cual.

| Fuente | Paso | HTTP | Resultado | Detalle |
|---|---|---|---|---|
| pomfy | /api/watch-sources (película) | 200 | OK | 1 · modo=direct · kind=byse · etiqueta=Servidor 1 · pomfy-cdn.shop/e/h3gxdwio2wlo · token=sí · desc=Mais rápido e com boa qualidad |
| pomfy | código (película) | — | OK | 12 caracteres en pomfy-cdn.shop |
| animesdigital | buscador /?s= | 200 | OK | fichas=20 · boruto-naruto-the-movie-2 |
| pomfy | CDN /api/videos/{code} (película) | 404 | sin-playback | claves=error · playback=no · {"error":"video not found"}  |
| animedrive | buscador /?s= | 200 | OK | fichas=13 · /anime/naruto-shippuuden-dublado |
| animesdigital | ficha /anime/a/{slug} | 200 | OK | eps=1 · 101335 |
| pomfy | CDN /embed/details (película) | 200 | responde | claves=id/code/title/poster_url/description/created_at/owner_private/embed_frame_url · {"id":60122079,"code":"h3gxdwio2wlo","title":"Matr |
| animesdigital | episodio /video/a/{id} | 200 | OK | anivideo=1 (/cdn/v1.ZEqmFWzFnp2XpCHEeCPHssQqwd2AsFufCTU5jM) · listas=0 · iframes=1 · hosts=animesdigital.org,www.googletagmanager.com,llvpn.com,rankmath.com,cdn.jsdelivr.net,fonts.googleapis.com |
| pomfy | CDN /embed/captcha (película) | 200 | responde | claves=pow_nonce/pow_difficulty/pow_token/expires_in/algorithm · dificultad=16 · nonce=sí |
| pomfy | /api/watch-sources (serie) | 200 | OK | 1 · modo=direct · kind=byse · etiqueta=Servidor 1 · pomfy-cdn.shop/e/yyd28sf1yssp · token=sí · desc=Mais rápido e com boa qualidad |
| pomfy | código (serie) | — | OK | 12 caracteres en pomfy-cdn.shop |
| pomfy | CDN /api/videos/{code} (serie) | 404 | sin-playback | claves=error · playback=no · {"error":"video not found"}  |
| pomfy | CDN /embed/details (serie) | 200 | responde | claves=id/code/title/poster_url/description/created_at/owner_private/embed_frame_url · {"id":54912897,"code":"yyd28sf1yssp","title":"Brea |
| animesdigital | visor api.anivideo.net | 200 | sin-lista | listas=0 · declaradas=6 · text/html 9664B · <head> <title>STCode Player</t |
| pomfy | CDN /embed/captcha (serie) | 200 | responde | claves=pow_nonce/pow_difficulty/pow_token/expires_in/algorithm · dificultad=16 · nonce=sí |
| animedrive | ficha → episodios | 200 | OK | eps=500 · /episodio/naruto-shippuden-dublado-episodio-01 |
| animedrive | episodio /episodio/{slug} | 200 | OK | servidores=1(Dublado) · bloques=1 · video=1 · medios=mangas.cloud |
| animedrive | MP4 mangas.cloud (sin-cabeceras) | 403 | rechazado | text/html |
| animedrive | MP4 mangas.cloud (referer-del-sitio) | 403 | rechazado | text/html |
| animedrive | MP4 mangas.cloud (referer-del-episodio) | 403 | rechazado | text/html |
| animedrive | MP4 mangas.cloud (origin+referer) | 403 | rechazado | text/html |

## Peticiones por fuente

| Fuente | Peticiones |
|---|---|
| pomfy | 8 |
| animedrive | 7 |
| animesdigital | 4 |

Controles: Matrix (TMDB 603), Breaking Bad 1x01 (TMDB 1396), anime «naruto».
No se descargan segmentos de vídeo (solo el primer byte de un MP4) ni se imprimen URLs firmadas, tokens o códigos.
