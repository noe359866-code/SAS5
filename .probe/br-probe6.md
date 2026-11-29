# Candidatas PT-BR, sexta tanda: forma del medio

Medido desde el runner el 2026-11-29T21:11:58.543Z en 13.7 s.
La prueba de trabajo y el sello se abren con `lib/bysePow.js`; el filtro de enlaces es el de producción (`lib/directMedia.js`).

| Fuente | Paso | HTTP | Resultado | Detalle |
|---|---|---|---|---|
| pomfy | Matrix (película) | 200 | fuentes | fuentes=1 · campos=kind,label,description,embedUrl,token · kind=byse mode=? label=Servidor 1 · cdn=pomfy-cdn.shop |
| pomfy | Matrix (película) · prueba | — | resuelta | dificultad=16 · 10.885 intentos · 118 ms |
| pomfy | Matrix (película) · sello | 200 | abierto | campos=sources,tracks,poster_url,generated_at,expires_at · fuentes=1 · pistas=0 · versión=18 · caduca=15 min |
| pomfy | Matrix (película) · fuente | — | pasa-directMedia | label=1080p quality=x height=1080 mime=application/vnd.apple.mpegurl kbps=2197 · r66nv9ed.com/hls2/02/12024/,h3gxdwio2wlo_x,lang/por/h3gxdwio2wlo_por,.urlset/*?t&s&e&f&srv&asn&sp&p |
| pomfy | Matrix (película) · lista | 200 | OK | variantes=1 · LANGUAGE=pt/la · NAME=Português/Latine · referer=no hace falta · #EXTM3U #EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID |
| pomfy | Breaking Bad 1x01 | 200 | fuentes | fuentes=1 · campos=kind,label,description,embedUrl,token · kind=byse mode=? label=Servidor 1 · cdn=pomfy-cdn.shop |
| pomfy | Breaking Bad 1x01 · prueba | — | resuelta | dificultad=16 · 55.848 intentos · 485 ms |
| pomfy | Breaking Bad 1x01 · sello | 200 | abierto | campos=sources,tracks,poster_url,generated_at,expires_at · fuentes=1 · pistas=0 · versión=1 · caduca=15 min |
| pomfy | Breaking Bad 1x01 · fuente | — | pasa-directMedia | label=1080p quality=x height=1080 mime=application/vnd.apple.mpegurl kbps=2679 · r66nv9ed.com/hls2/01/10982/,yyd28sf1yssp_x,lang/por/yyd28sf1yssp_por,.urlset/*?t&s&e&f&srv&asn&sp&p |
| pomfy | Breaking Bad 1x01 · lista | 200 | OK | variantes=1 · LANGUAGE=pt/en · NAME=Português/English · referer=no hace falta · #EXTM3U #EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID |
| pomfy | Stranger Things 1x01 | 200 | fuentes | fuentes=1 · campos=kind,label,description,embedUrl,token · kind=byse mode=? label=Servidor 1 · cdn=pomfy-cdn.shop |
| pomfy | Stranger Things 1x01 · prueba | — | resuelta | dificultad=16 · 202.873 intentos · 1758 ms |
| pomfy | Stranger Things 1x01 · sello | 200 | abierto | campos=sources,tracks,poster_url,generated_at,expires_at · fuentes=3 · pistas=0 · versión=8 · caduca=15 min |
| pomfy | Stranger Things 1x01 · fuente | — | pasa-directMedia | label=480p quality=n height=480 mime=application/vnd.apple.mpegurl kbps=1112 · owphbf24.com/hls2/07/10613/l7lk3koxrwk9_,n,h,x,.urlset/*?t&s&e&f&srv&asn&sp&p |
| pomfy | Stranger Things 1x01 · fuente | — | pasa-directMedia | label=720p quality=h height=720 mime=application/vnd.apple.mpegurl kbps=2327 · owphbf24.com/hls2/07/10613/l7lk3koxrwk9_,n,h,x,.urlset/*?t&s&e&f&srv&asn&sp&p |
| pomfy | Stranger Things 1x01 · fuente | — | pasa-directMedia | label=1080p quality=x height=1080 mime=application/vnd.apple.mpegurl kbps=2665 · owphbf24.com/hls2/07/10613/l7lk3koxrwk9_,n,h,x,.urlset/*?t&s&e&f&srv&asn&sp&p |
| pomfy | Stranger Things 1x01 · lista | 200 | OK | variantes=3 · LANGUAGE=en/pt · NAME=English/Português · referer=no hace falta · #EXTM3U #EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID |
| pomfy | El Señor de los Anillos 2x01 | 404 | sin-fuentes | {"error":"não encontrado"} |
| animesdigital | ficha | 200 | OK | boruto-naruto-the-movie-2 · eps=1 · audio-en-la-página=dublado+legendado |
| animesdigital | visor | 200 | OK | maximaimg.online/stream/n/*/08.mp4/* · directMedia=sí |
| animesdigital | lista | 200 | OK | variantes=0 · segmentos=68 · caduca=no declarada · #EXTM3U #EXT-X-TARGETDURATION:10 #EXT-X-ALLOW-CACHE:YES #EXT |

## Peticiones por fuente

| Fuente | Peticiones |
|---|---|
| pomfy | 16 |
| animesdigital | 5 |

Las rutas van con los tramos largos enmascarados (`*`): dicen la forma sin publicar enlaces firmados, tokens ni códigos.
