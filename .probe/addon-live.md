# Sonda en vivo del addon desplegado

- URL base: `https://ramdonlatam.noe359866.workers.dev`
- Fecha: 2026-11-29T01:06:10.550Z

## 1. `/healthz`
- HTTP: **200** (511 ms) · runtime: `worker` · CORS: `*`
```json
{
  "ok": true,
  "addon": "net.ramdonlatam.catalogos",
  "version": "2.1.0",
  "runtime": "cloudflare-workers",
  "channelsOnly": true,
  "configurable": false,
  "catalogs": 38,
  "m3uProxyConfigured": false,
  "cache": {
    "entries": 0,
    "maxEntries": 8000,
    "inFlight": 0,
    "hits": 0,
    "misses": 0,
    "staleHits": 0,
    "evictions": 0,
    "coalesced": 0
  }
}
```

## 2. `/manifest.json`
- HTTP: **200** (37 ms) · Content-Type: `application/json; charset=utf-8` · CORS: `*`
- id: `net.ramdonlatam.catalogos` · version: `2.1.0` · name: `RamdonLatam Canales`
- types: `["tv"]` · resources: `["catalog","meta","stream"]` · idPrefixes: `["rlch:m3u:"]`
- catalogs: **38**
- primeros 5 catálogos: `tv/tv_m3u_24-7` (24/7), `tv/tv_m3u_argentina` (Argentina), `tv/tv_m3u_bolivia` (Bolivia), `tv/tv_m3u_brasil` (Brasil), `tv/tv_m3u_canada` (Canadá)

## 2b. Ruta legacy con prefijo de configuración (`/<cfg>/manifest.json`)
- HTTP: **404** (35 ms) · cuerpo: `{"error":"not_found"}`

## 3. Catálogo `tv/tv_m3u_ent` (ENT)
- HTTP: **200** (492 ms) · metas: **37**
### Canal: SportMax (`rlch:m3u:ent:sportmax`)
- `/meta`: HTTP **200** (37 ms) · name=`SportMax` · id=`rlch:m3u:ent:sportmax`
- `/stream` (%3A): HTTP **200** (37 ms) · (`:` sin codificar): HTTP **200** · streams=**3** · flags={"proxySecretRequired":null,"cacheMaxAge":240,"error":null}
- Primer stream: scheme=`https` · name=`SportMax` · title=`🔴 En vivo · ENT` · hints=`{"bingeGroup":"ramdonlatam-m3u-ent-sportmax"}` · url=`https://cdn.40mediagroup.com/live/c7eds/SportMax_AR_Feed1/SA_LIVE_hls_enc/ma`
- Prueba de reproducción directa del primer stream: HTTP **206** (145 ms) · Content-Type=`application/vnd.apple.mpegurl` · #EXTM3U=sí · bytes=186 · muestra=`#EXTM3U #EXT-X-STREAM-INF:AVERAGE-BANDWIDTH=5210000,BANDWIDTH=6490000,RESOLUTION=1920x1080,FRAME-RATE=59.940,CODECS="avc`

### Canal: ClickTV (`rlch:m3u:ent:clicktv`)
- `/meta`: HTTP **200** (34 ms) · name=`ClickTV` · id=`rlch:m3u:ent:clicktv`
- `/stream` (%3A): HTTP **200** (36 ms) · (`:` sin codificar): HTTP **200** · streams=**1** · flags={"proxySecretRequired":null,"cacheMaxAge":240,"error":null}
- Primer stream: scheme=`https` · name=`ClickTV` · title=`🔴 En vivo · ENT` · hints=`{"bingeGroup":"ramdonlatam-m3u-ent-clicktv"}` · url=`https://v2.tustreaming.cl/clicktv/playlist.m3u8`
- Prueba de reproducción directa del primer stream: HTTP **206** (542 ms) · Content-Type=`application/vnd.apple.mpegurl` · #EXTM3U=sí · bytes=185 · muestra=`#EXTM3U #EXT-X-STREAM-INF:AVERAGE-BANDWIDTH=1880000,BANDWIDTH=2360000,RESOLUTION=1280x720,FRAME-RATE=30.000,CODECS="avc1`

## 3. Catálogo `tv/tv_m3u_nicaragua` (Nicaragua)
- HTTP: **200** (34 ms) · metas: **8**
### Canal: Canal 10 (`rlch:m3u:nicaragua:canal-10`)
- `/meta`: HTTP **200** (16 ms) · name=`Canal 10` · id=`rlch:m3u:nicaragua:canal-10`
- `/stream` (%3A): HTTP **200** (15 ms) · (`:` sin codificar): HTTP **200** · streams=**1** · flags={"proxySecretRequired":null,"cacheMaxAge":240,"error":null}
- Primer stream: scheme=`https` · name=`Canal 10` · title=`🔴 En vivo · Nicaragua` · hints=`{"bingeGroup":"ramdonlatam-m3u-nicaragua-canal-10"}` · url=`https://ddycmnicl95kp.cloudfront.net/live/ja5k3h31wv9r/master.m3u8`
- Prueba de reproducción directa del primer stream: HTTP **206** (317 ms) · Content-Type=`application/vnd.apple.mpegurl` · #EXTM3U=sí · bytes=1094 · muestra=`#EXTM3U #EXT-X-VERSION:6 # variants discovered per pathway; DO NOT EDIT # transcode-03=2 transcode-02=2 (4 variants) # P`

### Canal: Canal 10 HD (`rlch:m3u:nicaragua:canal-10-hd`)
- `/meta`: HTTP **200** (34 ms) · name=`Canal 10 HD` · id=`rlch:m3u:nicaragua:canal-10-hd`
- `/stream` (%3A): HTTP **200** (20 ms) · (`:` sin codificar): HTTP **200** · streams=**1** · flags={"proxySecretRequired":null,"cacheMaxAge":240,"error":null}
- Primer stream: scheme=`http` · name=`Canal 10 HD` · title=`🔴 En vivo · Nicaragua` · hints=`{"bingeGroup":"ramdonlatam-m3u-nicaragua-canal-10-hd"}` · url=`http://m3u.tvcluboficial.com/free/ReachBot/Kip/1076.m3u8`
- Prueba de reproducción directa del primer stream: HTTP **200** (230 ms) · Content-Type=`text/plain; charset=utf-8` · #EXTM3U=sí · bytes=814 · muestra=`#EXTM3U #EXT-X-VERSION:3 #EXT-X-TARGETDURATION:6 #EXT-X-MEDIA-SEQUENCE:997977 #EXTINF:4.004000, http://ts0.tvcluboficial`

## 3. Catálogo `tv/tv_m3u_deportes` (Deportes)
- HTTP: **200** (17 ms) · metas: **100**
### Canal: AYM Sports (`rlch:m3u:deportes:aym-sports`)
- `/meta`: HTTP **200** (17 ms) · name=`AYM Sports` · id=`rlch:m3u:deportes:aym-sports`
- `/stream` (%3A): HTTP **200** (32 ms) · (`:` sin codificar): HTTP **200** · streams=**1** · flags={"proxySecretRequired":null,"cacheMaxAge":240,"error":null}
- Primer stream: scheme=`https` · name=`AYM Sports` · title=`🔴 En vivo · Deportes` · hints=`{"bingeGroup":"ramdonlatam-m3u-deportes-aym-sports"}` · url=`https://aym-as.otteravision.com/aym/as/as_1080p.m3u8`
- Prueba de reproducción directa del primer stream: HTTP **206** (107 ms) · Content-Type=`application/vnd.apple.mpegurl` · #EXTM3U=sí · bytes=611 · muestra=`#EXTM3U #EXT-X-VERSION:3 #EXT-X-TARGETDURATION:8 #EXT-X-MEDIA-SEQUENCE:78589 #EXT-X-DISCONTINUITY-SEQUENCE:132 #EXTINF:6`

### Canal: AYM Sports 3 (`rlch:m3u:deportes:aym-sports-3`)
- `/meta`: HTTP **200** (35 ms) · name=`AYM Sports 3` · id=`rlch:m3u:deportes:aym-sports-3`
- `/stream` (%3A): HTTP **200** (14 ms) · (`:` sin codificar): HTTP **200** · streams=**1** · flags={"proxySecretRequired":null,"cacheMaxAge":240,"error":null}
- Primer stream: scheme=`https` · name=`AYM Sports 3` · title=`🔴 En vivo · Deportes` · hints=`{"bingeGroup":"ramdonlatam-m3u-deportes-aym-sports-3"}` · url=`https://thm-it-roku.otteravision.com/thm/it/it.m3u8`
- Prueba de reproducción directa del primer stream: HTTP **206** (161 ms) · Content-Type=`application/vnd.apple.mpegurl` · #EXTM3U=sí · bytes=880 · muestra=`#EXTM3U #EXT-X-VERSION:3 #EXT-X-INDEPENDENT-SEGMENTS #EXT-X-STREAM-INF:BANDWIDTH=4214276,AVERAGE-BANDWIDTH=4061200,CODEC`

## 3. Catálogo `tv/tv_m3u_entretenimiento` (Entretenimiento)
- HTTP: **200** (17 ms) · metas: **100**
### Canal: 360 Rftv (Costa Rica - San José) (`rlch:m3u:entretenimiento:360-rftv-costa-rica-san-jose`)
- `/meta`: HTTP **200** (32 ms) · name=`360 Rftv (Costa Rica - San José)` · id=`rlch:m3u:entretenimiento:360-rftv-costa-rica-san-jose`
- `/stream` (%3A): HTTP **200** (32 ms) · (`:` sin codificar): HTTP **200** · streams=**1** · flags={"proxySecretRequired":null,"cacheMaxAge":240,"error":null}
- Primer stream: scheme=`https` · name=`360 Rftv (Costa Rica - San José)` · title=`🔴 En vivo · Entretenimiento` · hints=`{"bingeGroup":"ramdonlatam-m3u-entretenimiento-360-rftv-costa-rica-san-jose"}` · url=`https://acceso.mediosdecostarica.com:3638/live/360rftvcrlive.m3u8`
- Prueba de reproducción directa del primer stream: HTTP **206** (682 ms) · Content-Type=`application/vnd.apple.mpegurl` · #EXTM3U=sí · bytes=811 · muestra=`#EXTM3U #EXT-X-VERSION:3 #EXT-X-MEDIA-SEQUENCE:996 #EXT-X-TARGETDURATION:4 #EXTINF:4.004, 360rftvcrlive-996.ts #EXTINF:4`

### Canal: A&E (`rlch:m3u:entretenimiento:a-e`)
- `/meta`: HTTP **200** (30 ms) · name=`A&E` · id=`rlch:m3u:entretenimiento:a-e`
- `/stream` (%3A): HTTP **200** (29 ms) · (`:` sin codificar): HTTP **200** · streams=**1** · flags={"proxySecretRequired":null,"cacheMaxAge":240,"error":null}
- Primer stream: scheme=`http` · name=`A&E` · title=`🔴 En vivo · Entretenimiento` · hints=`{"bingeGroup":"ramdonlatam-m3u-entretenimiento-a-e"}` · url=`http://38.226.49.253:8000/play/a05u/index.m3u8`
- Prueba de reproducción directa del primer stream: HTTP **200** (329 ms) · Content-Type=`application/vnd.apple.mpegURL` · #EXTM3U=sí · bytes=133 · muestra=`#EXTM3U #EXT-X-STREAM-INF:PROGRAM-ID=1,BANDWIDTH=2727000,AVERAGE-BANDWIDTH=2347000 http://38.226.49.253:8000/play/a05u/6`

