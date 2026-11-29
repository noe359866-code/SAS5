# Candidatas PT-BR (estilo Vimeus)

Medido desde el runner el 2026-11-29T20:48:31.426Z en 9.8 s.

| Fuente | Paso | HTTP | Resultado | Detalle |
|---|---|---|---|---|
| animefire | API /animes/pesquisar | 403 | sin-json | text/html · <!DOCTYPE html><html lang="en-US"><head><title>Jus |
| animesfhd | API /series?q= | 403 | sin-json | text/html · <!DOCTYPE html> <!--[if lt IE 7]> <html class="no- |
| startflix | buscador /?s= | 403 | sin-fichas | text/html · <!DOCTYPE html><html lang="en-US"><head><title>Jus |
| videasy-br | api /superflix/sources-with-title | 403 | OK | payload=4545B (cifrado) |
| redecanais | buscador /pesquisar/?p= | 403 | sin-fichas | text/html · <!DOCTYPE html><html lang="en-US"><head><title>Jus |
| topcine | buscador /?s= | 403 | sin-fichas | text/html · <!DOCTYPE html> <!--[if lt IE 7]> <html class="no- |
| pomfy | API /api/catalogo-ids | 200 | sin-json | application/json · {"filmes":[3933,59440,1480665,1811599,1506401,9479 |
| videasy-br | descifrado enc-dec.app | 400 | sin-fuentes | application/json · {"status":400,"result":"","error":"Expected body: text, id,  |
| pomfy | API /api/watch-sources | 200 | OK | claves=mode/sources · byse=true · m3u8=false · pow=false · 253B |
| superflixapi | catálogo superflixapi.boats | 200 | OK | ids=24328 · tiene Matrix=true |
| animesdigital | buscador /?s= | 200 | OK | fichas=20 · boruto-naruto-the-movie-2 naruto-shippuden-the-last-2 naruto-shippuden-movie-6-road-to-ninja-2 |
| superflixapi | reproductor /filme/{tmdb} superflixapi.boats | 200 | bloqueado | sin-medio · barrera=turnstile · text/html 17708B |
| superflixapi | reproductor /serie/{tmdb}/{s}/{e} superflixapi.boats | 200 | bloqueado | sin-medio · barrera=turnstile · text/html 17719B |
| animedrive | buscador /?s= | 200 | OK | fichas=13 · /anime/naruto-shippuuden-dublado |
| animesdigital | ficha /anime/a/{slug} | 200 | OK | eps=1 · a/101335 |
| superflixapi | catálogo superflixapi.fun | 200 | OK | ids=24328 · tiene Matrix=true |
| animesdigital | episodio /video/{kind}/{id} | 200 | sin-medio | text/html · <!DOCTYPE html> <html lang="pt-BR"> <head> <meta c |
| superflixapi | reproductor /filme/{tmdb} superflixapi.fun | 200 | bloqueado | sin-medio · barrera=turnstile · text/html 17708B |
| superflixapi | reproductor /serie/{tmdb}/{s}/{e} superflixapi.fun | 200 | bloqueado | sin-medio · barrera=turnstile · text/html 17719B |
| animedrive | ficha → episodios | 200 | OK | eps=500 · /episodio/naruto-shippuden-dublado-episodio-01 |
| pobreflix | catálogo pobreflixtvfree.cc | 0 | TypeError | TypeError ·  |
| animedrive | episodio | 200 | OK | 1 medios · mp4 · mangas.cloud |
| pobreflix | catálogo pobreflixtv.gay | 0 | TypeError | TypeError ·  |
| pobreflix | catálogo www.pobreflixtv.sale | 401 | sin-json | application/json · { "errorCode": "2S290\/6", "errorMessage |

## Peticiones por fuente

| Fuente | Peticiones |
|---|---|
| pobreflix | 3 |
| animefire | 1 |
| animesfhd | 1 |
| startflix | 1 |
| superflixapi | 6 |
| animesdigital | 3 |
| videasy-br | 2 |
| redecanais | 1 |
| animedrive | 3 |
| topcine | 1 |
| pomfy | 2 |

Controles: película Matrix (TMDB 603 / tt0133093), serie Breaking Bad 1x01 (TMDB 1396), anime «naruto» 1x01.
No se descargan segmentos de vídeo ni se imprimen URLs firmadas: de un HLS solo se leen las primeras líneas.
