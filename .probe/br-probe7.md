# Candidatas PT-BR, séptima tanda: alcance y estructura

Medido desde el runner el 2026-11-29T21:13:22.629Z en 10.7 s.
Las filas «crudo» vuelcan el elemento real (recortado) para escribir los selectores del adaptador.

| Fuente | Paso | HTTP | Resultado | Detalle |
|---|---|---|---|---|
| pomfy | película · Matrix | 200 | con-fuente | fuentes=1 · kind=byse · etiqueta=Servidor 1 |
| pomfy | película · El origen | 404 | sin-fuente | {"error":"não encontrado"} |
| pomfy | película · El club de la pelea | 200 | con-fuente | fuentes=1 · kind=byse · etiqueta=Servidor 1 |
| pomfy | película · Batman: el caballero de la noche | 200 | con-fuente | fuentes=2 · kind=byse/flyfile · etiqueta=Servidor 1/Servidor 2 |
| pomfy | película · Parásitos | 200 | con-fuente | fuentes=1 · kind=byse · etiqueta=Servidor 1 |
| pomfy | película · Alien: Romulus | 404 | sin-fuente | {"error":"não encontrado"} |
| pomfy | película · Intensa-Mente 2 | 200 | con-fuente | fuentes=2 · kind=byse/flyfile · etiqueta=Servidor 1/Servidor 2 |
| pomfy | película · Intensa-Mente (orig.) | 404 | sin-fuente | {"error":"não encontrado"} |
| pomfy | película · Barbie | 200 | con-fuente | fuentes=1 · kind=byse · etiqueta=Servidor 1 |
| pomfy | película · Venom: el último baile | 200 | con-fuente | fuentes=1 · kind=byse · etiqueta=Servidor 1 |
| pomfy | ALCANCE películas | — | 9 de 10 | Matrix, El origen, El club de la pelea, Batman: el caballero de la noche, Parásitos, Alien: Romulus, Intensa-Mente 2, Intensa-Mente (orig.), Barbie, Venom: el último baile |
| pomfy | serie · Breaking Bad | 200 | con-fuente | fuentes=1 · kind=byse · etiqueta=Servidor 1 |
| pomfy | serie · Stranger Things | 200 | con-fuente | fuentes=1 · kind=byse · etiqueta=Servidor 1 |
| pomfy | serie · Juego de tronos | 200 | con-fuente | fuentes=1 · kind=byse · etiqueta=Servidor 1 |
| pomfy | serie · La casa del dragón | 200 | con-fuente | fuentes=2 · kind=byse/flyfile · etiqueta=Servidor 1/Servidor 2 |
| pomfy | serie · The Witcher | 200 | con-fuente | fuentes=1 · kind=byse · etiqueta=Servidor 1 |
| pomfy | serie · Los anillos de poder | 404 | sin-fuente | {"error":"não encontrado"} |
| pomfy | serie · Rick y Morty | 200 | con-fuente | fuentes=1 · kind=byse · etiqueta=Servidor 1 |
| pomfy | serie · Naruto (anime) | 404 | sin-fuente | {"error":"não encontrado"} |
| pomfy | serie · Naruto Shippuden | 404 | sin-fuente | {"error":"não encontrado"} |
| pomfy | serie · Ataque a los titanes | 404 | sin-fuente | {"error":"não encontrado"} |
| pomfy | ALCANCE series/anime | — | 7 de 10 | incluye tres animes por TMDB |
| pomfy | forma de la respuesta | — | campos | ["mode","sources"] |
| animesdigital | buscador | 200 | OK | 31 enlaces · text/html |
| animesdigital | ficha · enlace | — | crudo | — |
| animesdigital | ficha · slugs | — | encontrados=14 | naruto-shippuden-the-last-2, naruto-shippuden-movie-6-road-to-ninja-2, naruto-shippuden-movie-5-blood-prison-2, naruto-shippuden-movie-4-the-lost-tower-2, naruto-shippuden-movie-3-hi-no-ishi-wo-tsugu-mono-2, naruto-shippuden-the-movie-2 |
| animesdigital | ficha a/d · naruto-shippuden-the-last-2 | 200 | OK | 34475B · dublado=true · legendado=true |
| animesdigital | ficha · título | — | crudo | <title>Naruto Shippuden: The Last Dublado - Animes Online</title> |
| animesdigital | ficha · og:title | — | crudo | <meta property="og:title" content="Naruto Shippuden: The Last Dublado - Animes Online" /> |
| animesdigital | ficha · audio declarado | — | crudo | — |
| animesdigital | ficha · episodios | — | enlaces=0 | ninguno |
| animesdigital | ficha · episodio crudo | — | crudo | — |
| animesdigital | ficha · paginación | — | no | — |
| animesdigital | ficha · numeración | — | sin número en el texto | el orden del listado es la numeración |
| animesdigital | alcance · naruto | 200 | con-fichas | fichas=20 · dobladas=0 · p.ej. boruto-naruto-the-movie-2 |
| animesdigital | alcance · naruto shippuden | 200 | con-fichas | fichas=14 · dobladas=0 · p.ej. naruto-shippuden-the-last-2 |
| animesdigital | alcance · one piece | 200 | con-fichas | fichas=7 · dobladas=2 · p.ej. one-piece-heroines |
| animesdigital | alcance · dragon ball | 200 | con-fichas | fichas=18 · dobladas=3 · p.ej. dragon-ball-super-beerus-dublado |
| animesdigital | alcance · jujutsu kaisen | 200 | con-fichas | fichas=8 · dobladas=3 · p.ej. jujutsu-kaisen-3-dublado-todos-episodios |
| animesdigital | alcance · demon slayer | 200 | sin-fichas | fichas=0 · dobladas=0 |
| animesdigital | alcance · boruto | 200 | con-fichas | fichas=4 · dobladas=1 · p.ej. boruto-naruto-the-movie-2 |
| animesdigital | alcance · black clover | 200 | con-fichas | fichas=5 · dobladas=0 · p.ej. black-clover-2-2 |
| animesdigital | alcance · my hero academia | 200 | sin-fichas | fichas=0 · dobladas=0 |
| animesdigital | alcance · chainsaw man | 200 | con-fichas | fichas=2 · dobladas=1 · p.ej. chainsaw-man-dublado |
| animesdigital | ALCANCE buscador | — | 8 de 10 | títulos de anime populares |

## Peticiones por fuente

| Fuente | Peticiones |
|---|---|
| pomfy | 21 |
| animesdigital | 12 |

No se imprimen enlaces de vídeo firmados, tokens, códigos ni soluciones de la prueba de trabajo.
