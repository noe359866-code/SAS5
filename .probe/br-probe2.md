# Candidatas PT-BR, segunda tanda

Medido desde el runner el 2026-11-29T20:52:37.599Z en 9.4 s.
Se resuelve con el código del addon (`extractEmbed`, `probeHls`): un `OK` significa integrable tal cual.

| Fuente | Paso | HTTP | Resultado | Detalle |
|---|---|---|---|---|
| redeflix | película redeflixapi.click/filme/603 | 403 | sin-ticket | text/html · 4919B |
| redeflix | serie redeflixapi.click/serie/1396/1/1 | 403 | sin-ticket | text/html · 4919B |
| redeflix | película redeflixapi.bar/filme/603 | 403 | sin-ticket | text/html · 4917B |
| painel | película /filme/tt0133093 | 403 | bloqueado:turnstile | reproductores=0 · hosts=— · audio=? · 5720B |
| redeflix | serie redeflixapi.bar/serie/1396/1/1 | 403 | sin-ticket | text/html · 4917B |
| painel | serie /embed/1396 | 403 | bloqueado:turnstile | reproductores=0 · hosts=— · audio=? · 5705B |
| pomfy | API /api/catalogo-ids | 200 | OK | filmes=1038 · series=255 · Matrix=true · BreakingBad=true |
| pomfy | API /watch-sources (película) | 200 | OK | 1 fuentes · modo=direct · claves=kind/label/description/embedUrl/token · hosts=? |
| vidsrc.sh | /embed/movie/tt0133093 | 200 | sin-medio | sin medio en el HTML · iframes=— · 80618B |
| pomfy | API /watch-sources (serie) | 200 | OK | 1 fuentes · modo=direct · claves=kind/label/description/embedUrl/token · hosts=? |
| animesdigital | buscador /?s= | 200 | OK | fichas=20 · a/naruto-shippuden-the-last-2 |
| animedrive | buscador /?s= | 200 | OK | fichas=13 · /anime/naruto-shippuuden-dublado |
| vidsrc.sh | /embed/tv/1396/1/1 | 200 | sin-medio | sin medio en el HTML · iframes=— · 80637B |
| animesdigital | ficha /anime/{kind}/{slug} | 200 | sin-episodios | eps=0 · paginación=0 · audio=dublado/legendado ·  |
| vidsrc.buzz | /embed/movie/603 | 200 | sin-medio | sin medio en el HTML · iframes=— · 109492B |
| vsembed.ru | /embed/movie/tt0133093 | 200 | sin-medio | sin medio en el HTML · iframes=— · 80618B |
| animedrive | ficha → episodios | 200 | OK | eps=500 · audio=dublado/legendado |
| animedrive | episodio /episodio/{slug} | 200 | OK | medios=1 · mp4@mangas.cloud · calidades=? |
| animedrive | medio mangas.cloud (con-referer) | 403 | no-es-medio | text/html |
| animedrive | medio mangas.cloud (sin-referer) | 403 | no-es-medio | text/html |
| streambetter.lat | /filme/603 | 200 | bloqueado:turnstile | sin medio en el HTML · barrera=turnstile · iframes=— · 3850B |
| azullog.top | /filme/603 | 403 | sin-medio | sin medio en el HTML · iframes=— · 4913B |
| embedwave.cc | /embed/movie/603 | 200 | sin-medio | sin medio en el HTML · iframes=web.nxsha.app · 8301B |

## Peticiones por fuente

| Fuente | Peticiones |
|---|---|
| animedrive | 5 |
| redeflix | 4 |
| pomfy | 3 |
| painel | 2 |
| animesdigital | 2 |
| vidsrc.sh | 2 |
| vidsrc.buzz | 1 |
| vsembed.ru | 1 |
| streambetter.lat | 1 |
| azullog.top | 1 |
| embedwave.cc | 1 |

Controles: Matrix (TMDB 603 / tt0133093), Breaking Bad 1x01 (TMDB 1396), anime «naruto».
No se descargan segmentos de vídeo ni se imprimen URLs firmadas ni tickets.
