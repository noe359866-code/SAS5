# Candidatas PT-BR, cuarta tanda

Medido desde el runner el 2026-11-29T21:01:55.331Z en 5.1 s.
Se comprueba con `probeHls` del addon: un `OK` significa integrable tal cual.

| Fuente | Paso | HTTP | Resultado | Detalle |
|---|---|---|---|---|
| animesdigital | buscador /?s= | 200 | OK | fichas=20 · boruto-naruto-the-movie-2 |
| animesdigital | ficha /anime/a/{slug} | 200 | OK | eps=1 · audio=dublado/legendado · 101335 |
| animesdigital | episodio /video/a/{id} | 200 | OK | iframes=1 (marcados=1) · cdn=/cdn/v1.ZEqmFWzFnp2XpCHEeCPHssQqwd2AsFufCTU5jM · lista-directa=no · otros=— |
| animesdigital | visor api.anivideo.net | 200 | OK | file:=1 · listas=1 · m3u8-en-html=1 · text/html 9664B · cdn-sv01.maximaimg.online/stream/n/naruto-shippuden-filmes-dublado/08.m |
| animesdigital | lista cdn-sv01.maximaimg.online | — | OK | HLS · idiomas=ninguno · segmentos=572 |
| animedrive | episodio /episodio/{slug} | 200 | OK | servidores=Dublado · medios=mangas.cloud |
| animedrive | MP4 mangas.cloud (reproductor (GET completo)) | 403 | rechazado | text/html · 4548B · <!DOCTYPE html> <!--[if lt IE 7]> <html  |
| animedrive | MP4 mangas.cloud (reproductor (Range)) | 403 | rechazado | text/html · 4548B · <!DOCTYPE html> <!--[if lt IE 7]> <html  |
| animedrive | MP4 mangas.cloud (sin nada (GET completo)) | 403 | rechazado | text/html · 4548B · <!DOCTYPE html> <!--[if lt IE 7]> <html  |

## Peticiones por fuente

| Fuente | Peticiones |
|---|---|
| animedrive | 6 |
| animesdigital | 4 |

Control: anime «naruto». No se descargan segmentos: de cada lista se leen las primeras líneas y de cada variante, el principio.
