# Sonda en vivo del addon desplegado

- URL base: `https://ramdonlatam.noe359866.workers.dev`
- Fecha: 2026-11-29T03:45:19.659Z

## 1. `/healthz`
- HTTP: **200** (195 ms) · runtime: `worker` · CORS: `*`
```json
{
  "ok": true,
  "addon": "net.ramdonlatam.catalogos",
  "version": "2.4.0",
  "runtime": "cloudflare-workers",
  "channelsOnly": false,
  "providers": [
    "spinflix",
    "lacartoons",
    "animeav1",
    "otakustv",
    "animeflv",
    "fuegocine",
    "allpeliculas",
    "cuevanas3",
    "hackstore",
    "pelisjuanita",
    "videoapi"
  ],
  "configurable": false,
  "catalogs": 41,
  "m3uProxyConfigured": false,
  "cache": {
    "entries": 1,
    "maxEntries": 8000,
    "inFlight": 0,
    "hits": 1,
    "misses": 3,
    "staleHits": 0,
    "evictions": 0,
    "coalesced": 0
  }
}
```

## 2. `/manifest.json`
- HTTP: **200** (58 ms) · Content-Type: `application/json; charset=utf-8` · CORS: `*`
- id: `net.ramdonlatam.catalogos` · version: `2.4.0` · name: `RamdonLatam Canales`
- types: `["movie","series","tv"]` · resources: `["catalog",{"name":"meta","types":["tv","movie","series"],"idPrefixes":["rlch:m3u:","rlch:","spfx:"]},{"name":"stream","types":["tv","movie","series"],"idPrefixes":["rlch:m3u:","rlch:","spfx:","tt","kitsu:","tmdb:"]}]` · idPrefixes: `["rlch:m3u:","rlch:","spfx:","tt","kitsu:","tmdb:"]`
- catalogs: **41**
- primeros 5 catálogos: `movie/spfx_peliculas` (Películas · SpinFlix), `series/spfx_series` (Series · SpinFlix), `series/spfx_animes` (Anime · SpinFlix), `tv/tv_m3u_argentina` (Argentina), `tv/tv_m3u_bolivia` (Bolivia)

## 2b. Ruta legacy con prefijo de configuración (`/<cfg>/manifest.json`)
- HTTP: **200** (41 ms) · cuerpo: `{"id":"net.ramdonlatam.catalogos","version":"2.4.0","name":"RamdonLatam Canales","description":"Películas, series y anime en español (SpinFlix + multi-servidor `

## 3. Catálogo `tv/tv_m3u_ent` (ENT)
- HTTP: **200** (55 ms) · metas: **37**
### Canal: SportMax (`rlch:m3u:ent:sportmax`)
- `/meta`: HTTP **200** (59 ms) · name=`SportMax` · id=`rlch:m3u:ent:sportmax`
- `/stream` (%3A): HTTP **200** (447 ms) · (`:` sin codificar): HTTP **200** · streams=**3** · flags={"proxySecretRequired":null,"cacheMaxAge":240,"error":null}
- Primer stream: scheme=`https` · name=`SportMax` · title=`🔴 En vivo · ENT` · hints=`{"notWebReady":true,"bingeGroup":"ramdonlatam-m3u-ent-sportmax"}` · url=`https://cdn.40mediagroup.com/live/c7eds/SportMax_AR_Feed1/SA_LIVE_hls_enc/ma`
- Prueba de reproducción directa del primer stream: HTTP **206** (196 ms) · Content-Type=`application/vnd.apple.mpegurl` · #EXTM3U=sí · bytes=186 · muestra=`#EXTM3U #EXT-X-STREAM-INF:AVERAGE-BANDWIDTH=5210000,BANDWIDTH=6490000,RESOLUTION=1920x1080,FRAME-RATE=59.940,CODECS="avc`

### Canal: ClickTV (`rlch:m3u:ent:clicktv`)
- `/meta`: HTTP **200** (52 ms) · name=`ClickTV` · id=`rlch:m3u:ent:clicktv`
- `/stream` (%3A): HTTP **200** (47 ms) · (`:` sin codificar): HTTP **200** · streams=**1** · flags={"proxySecretRequired":null,"cacheMaxAge":240,"error":null}
- Primer stream: scheme=`https` · name=`ClickTV` · title=`🔴 En vivo · ENT` · hints=`{"notWebReady":true,"bingeGroup":"ramdonlatam-m3u-ent-clicktv"}` · url=`https://v2.tustreaming.cl/clicktv/playlist.m3u8`
- Prueba de reproducción directa del primer stream: HTTP **206** (506 ms) · Content-Type=`application/vnd.apple.mpegurl` · #EXTM3U=sí · bytes=185 · muestra=`#EXTM3U #EXT-X-STREAM-INF:AVERAGE-BANDWIDTH=1740000,BANDWIDTH=2180000,RESOLUTION=1280x720,FRAME-RATE=30.000,CODECS="avc1`

## 3. Catálogo `tv/tv_m3u_nicaragua` (Nicaragua)
- HTTP: **200** (54 ms) · metas: **8**
### Canal: Canal 10 (`rlch:m3u:nicaragua:canal-10`)
- `/meta`: HTTP **200** (38 ms) · name=`Canal 10` · id=`rlch:m3u:nicaragua:canal-10`
- `/stream` (%3A): HTTP **200** (47 ms) · (`:` sin codificar): HTTP **200** · streams=**1** · flags={"proxySecretRequired":null,"cacheMaxAge":240,"error":null}
- Primer stream: scheme=`https` · name=`Canal 10` · title=`🔴 En vivo · Nicaragua` · hints=`{"notWebReady":true,"bingeGroup":"ramdonlatam-m3u-nicaragua-canal-10"}` · url=`https://ddycmnicl95kp.cloudfront.net/live/ja5k3h31wv9r/master.m3u8`
- Prueba de reproducción directa del primer stream: HTTP **206** (224 ms) · Content-Type=`application/vnd.apple.mpegurl` · #EXTM3U=sí · bytes=1094 · muestra=`#EXTM3U #EXT-X-VERSION:6 # variants discovered per pathway; DO NOT EDIT # transcode-03=2 transcode-02=2 (4 variants) # P`

### Canal: Canal 10 HD (`rlch:m3u:nicaragua:canal-10-hd`)
- `/meta`: HTTP **200** (72 ms) · name=`Canal 10 HD` · id=`rlch:m3u:nicaragua:canal-10-hd`
- `/stream` (%3A): HTTP **200** (46 ms) · (`:` sin codificar): HTTP **200** · streams=**1** · flags={"proxySecretRequired":null,"cacheMaxAge":240,"error":null}
- Primer stream: scheme=`http` · name=`Canal 10 HD` · title=`🔴 En vivo · Nicaragua` · hints=`{"notWebReady":true,"bingeGroup":"ramdonlatam-m3u-nicaragua-canal-10-hd"}` · url=`http://m3u.tvcluboficial.com/free/ReachBot/Kip/1076.m3u8`
- Prueba de reproducción directa del primer stream: HTTP **200** (138 ms) · Content-Type=`text/plain; charset=utf-8` · #EXTM3U=sí · bytes=814 · muestra=`#EXTM3U #EXT-X-VERSION:3 #EXT-X-TARGETDURATION:6 #EXT-X-MEDIA-SEQUENCE:999881 #EXTINF:4.004000, http://ts0.tvcluboficial`

## 3. Catálogo `tv/tv_m3u_deportes` (Deportes)
- HTTP: **200** (51 ms) · metas: **100**
### Canal: AYM Sports (`rlch:m3u:deportes:aym-sports`)
- `/meta`: HTTP **200** (29 ms) · name=`AYM Sports` · id=`rlch:m3u:deportes:aym-sports`
- `/stream` (%3A): HTTP **200** (43 ms) · (`:` sin codificar): HTTP **200** · streams=**1** · flags={"proxySecretRequired":null,"cacheMaxAge":240,"error":null}
- Primer stream: scheme=`https` · name=`AYM Sports` · title=`🔴 En vivo · Deportes` · hints=`{"notWebReady":true,"bingeGroup":"ramdonlatam-m3u-deportes-aym-sports"}` · url=`https://aym-as.otteravision.com/aym/as/as_1080p.m3u8`
- Prueba de reproducción directa del primer stream: HTTP **206** (118 ms) · Content-Type=`application/vnd.apple.mpegurl` · #EXTM3U=sí · bytes=611 · muestra=`#EXTM3U #EXT-X-VERSION:3 #EXT-X-TARGETDURATION:8 #EXT-X-MEDIA-SEQUENCE:80178 #EXT-X-DISCONTINUITY-SEQUENCE:132 #EXTINF:6`

### Canal: AYM Sports 3 (`rlch:m3u:deportes:aym-sports-3`)
- `/meta`: HTTP **200** (30 ms) · name=`AYM Sports 3` · id=`rlch:m3u:deportes:aym-sports-3`
- `/stream` (%3A): HTTP **200** (40 ms) · (`:` sin codificar): HTTP **200** · streams=**1** · flags={"proxySecretRequired":null,"cacheMaxAge":240,"error":null}
- Primer stream: scheme=`https` · name=`AYM Sports 3` · title=`🔴 En vivo · Deportes` · hints=`{"notWebReady":true,"bingeGroup":"ramdonlatam-m3u-deportes-aym-sports-3"}` · url=`https://thm-it-roku.otteravision.com/thm/it/it.m3u8`
- Prueba de reproducción directa del primer stream: HTTP **206** (125 ms) · Content-Type=`application/vnd.apple.mpegurl` · #EXTM3U=sí · bytes=880 · muestra=`#EXTM3U #EXT-X-VERSION:3 #EXT-X-INDEPENDENT-SEGMENTS #EXT-X-STREAM-INF:BANDWIDTH=4214276,AVERAGE-BANDWIDTH=4061200,CODEC`

## 3. Catálogo `tv/tv_m3u_entretenimiento` (Entretenimiento)
- HTTP: **200** (63 ms) · metas: **100**
### Canal: 360 Rftv (Costa Rica - San José) (`rlch:m3u:entretenimiento:360-rftv-costa-rica-san-jose`)
- `/meta`: HTTP **200** (30 ms) · name=`360 Rftv (Costa Rica - San José)` · id=`rlch:m3u:entretenimiento:360-rftv-costa-rica-san-jose`
- `/stream` (%3A): HTTP **200** (51 ms) · (`:` sin codificar): HTTP **200** · streams=**1** · flags={"proxySecretRequired":null,"cacheMaxAge":240,"error":null}
- Primer stream: scheme=`https` · name=`360 Rftv (Costa Rica - San José)` · title=`🔴 En vivo · Entretenimiento` · hints=`{"notWebReady":true,"bingeGroup":"ramdonlatam-m3u-entretenimiento-360-rftv-costa-rica-san-jose"}` · url=`https://acceso.mediosdecostarica.com:3638/live/360rftvcrlive.m3u8`
- Prueba de reproducción directa del primer stream: HTTP **206** (675 ms) · Content-Type=`application/vnd.apple.mpegurl` · #EXTM3U=sí · bytes=816 · muestra=`#EXTM3U #EXT-X-VERSION:3 #EXT-X-MEDIA-SEQUENCE:3440 #EXT-X-TARGETDURATION:4 #EXTINF:4.004, 360rftvcrlive-3440.ts #EXTINF`

### Canal: A&E (`rlch:m3u:entretenimiento:a-e`)
- `/meta`: HTTP **200** (60 ms) · name=`A&E` · id=`rlch:m3u:entretenimiento:a-e`
- `/stream` (%3A): HTTP **200** (46 ms) · (`:` sin codificar): HTTP **200** · streams=**1** · flags={"proxySecretRequired":null,"cacheMaxAge":240,"error":null}
- Primer stream: scheme=`http` · name=`A&E` · title=`🔴 En vivo · Entretenimiento` · hints=`{"notWebReady":true,"bingeGroup":"ramdonlatam-m3u-entretenimiento-a-e"}` · url=`http://38.226.49.253:8000/play/a05u/index.m3u8`
- Prueba de reproducción directa del primer stream: HTTP **200** (309 ms) · Content-Type=`application/vnd.apple.mpegURL` · #EXTM3U=sí · bytes=133 · muestra=`#EXTM3U #EXT-X-STREAM-INF:PROGRAM-ID=1,BANDWIDTH=2611000,AVERAGE-BANDWIDTH=2273000 http://38.226.49.253:8000/play/a05u/4`

## 4. SpinFlix en producción (`movie`, `series`, `anime`)
- **Catálogo Películas** (`/catalog/movie/spfx_peliculas.json`): HTTP **200** (407 ms) · metas=24 (1º=Espías a escondidas)
- **Catálogo Series** (`/catalog/series/spfx_series.json`): HTTP **200** (356 ms) · metas=24 (1º=Power Rangers)
- **Catálogo Anime** (`/catalog/series/spfx_animes.json`): HTTP **200** (274 ms) · metas=24 (1º=Dragon Ball Super: Beerus)
- **Meta Power Rangers** (`/meta/series/spfx:serie:power-rangers-1993.json`): HTTP **200** (623 ms) · meta=Power Rangers (videos=60)
- **Stream Power Rangers (directo)** (`/stream/series/spfx:serie:power-rangers-1993:1:1.json`): HTTP **200** (3644 ms) · streams=7 (SpinFlix · Lat → https://p2.vimeos.zip/hls2/02/00015/4ogasa29n4hf_n/master.m3u8?…)
- **Stream Power Rangers (IMDb tt0106064:1:1)** (`/stream/series/tt0106064:1:1.json`): HTTP **200** (3849 ms) · streams=7 (SpinFlix · Lat → https://p2.vimeos.zip/hls2/02/00015/4ogasa29n4hf_n/master.m3u8?…)
- **Stream Película (IMDb tt6263850)** (`/stream/movie/tt6263850.json`): HTTP **200** (4141 ms) · streams=9 (SpinFlix · Lat → https://p3.vimeos.zip/hls2/02/00008/tmbjqufb955w_,n,h,.urlset/master.?…)
- **Stream Anime (Kitsu kitsu:13051:1)** (`/stream/series/kitsu:13051:1.json`): HTTP **200** (6930 ms) · streams=6 (SpinFlix · Japonés + Subtitulado → https://s13.vimeos.net/hls2/02/00002/ky1em8h3h8jt_h/master.m3u8?…)

