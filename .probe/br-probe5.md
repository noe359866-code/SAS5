# Candidatas PT-BR, quinta tanda: el medio desde otra red

Medido desde el runner el 2026-11-29T21:53:58.085Z en 16.3 s.
La prueba de trabajo y el sello se resuelven con `lib/bysePow.js`, el código que usará el proveedor.

| Fuente | Paso | HTTP | Resultado | Detalle |
|---|---|---|---|---|
| pomfy | Matrix (película) | 200 | OK | prueba=8189 intentos/126 ms · fuentes=1 · 1080p · caduca=15 min · edge1-waw-sprintcdn.r66nv9ed.com |
| pomfy | lista (Matrix (película)) | 200 | abierta | maestro · variantes=1 · LANGUAGE=pt/la · NAME=Português/Latine · sin-referer=200 con-referer=200 · edge1-waw-sprintcdn.r66nv9ed.com |
| pomfy | trozo (Matrix (película)) | 200 | abierto | application/vnd.apple.mpegurl · edge1-waw-sprintcdn.r66nv9ed.com · sin-referer=200 con-referer=200 |
| pomfy | Breaking Bad 1x01 | 200 | OK | prueba=8505 intentos/109 ms · fuentes=1 · 1080p · caduca=15 min · edge1-waw-sprintcdn.r66nv9ed.com |
| pomfy | lista (Breaking Bad 1x01) | 200 | abierta | maestro · variantes=1 · LANGUAGE=pt/en · NAME=Português/English · sin-referer=200 con-referer=200 · edge1-waw-sprintcdn.r66nv9ed.com |
| pomfy | trozo (Breaking Bad 1x01) | 200 | abierto | application/vnd.apple.mpegurl · edge1-waw-sprintcdn.r66nv9ed.com · sin-referer=200 con-referer=200 |
| pomfy | Stranger Things 1x01 | 200 | OK | prueba=88.907 intentos/1131 ms · fuentes=3 · 480p · caduca=15 min · edge1-frankfurt-sprintcdn.owphbf24.com |
| pomfy | lista (Stranger Things 1x01) | 200 | abierta | maestro · variantes=3 · LANGUAGE=en/pt · NAME=English/Português · sin-referer=200 con-referer=200 · edge1-frankfurt-sprintcdn.owphbf24.com |
| pomfy | trozo (Stranger Things 1x01) | 200 | abierto | application/vnd.apple.mpegurl · edge1-frankfurt-sprintcdn.owphbf24.com · sin-referer=200 con-referer=200 |
| pomfy | Naruto 1x01 (anime) | 404 | sin-fuentes | {"error":"não encontrado"} · ¿fuera del catálogo? |
| animesdigital | episodio | 200 | OK | boruto-naruto-the-movie-2 · iframes=1 · api.anivideo.net/cdn/v1.ZEqmFWzFnp2XpCHEeCPHssQqwd2AsFuf |
| animesdigital | visor STCode | 200 | OK | cdn-sv01.maximaimg.online/stream/n/naruto-shippuden-filmes-dublad |
| animesdigital | lista (anime dublado) | 200 | exige-referer | maestro · variantes=0 · LANGUAGE=— · NAME=— · sin-referer=403 con-referer=200 · cdn-sv01.maximaimg.online |
| animesdigital | trozo (anime dublado) | 206 | exige-referer | video/MP2T · cdn-sv01.maximaimg.online · sin-referer=403 con-referer=206 |

## Peticiones por fuente

| Fuente | Peticiones |
|---|---|
| pomfy | 25 |
| animesdigital | 8 |

«abierta» = el medio responde sin `Referer` desde otra red; «exige-referer» = solo con el del sitio.
No se descargan segmentos (se pide el primer byte) ni se imprimen URLs firmadas, tokens, códigos ni soluciones.
