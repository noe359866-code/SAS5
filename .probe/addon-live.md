# Sonda en vivo del addon desplegado

- URL base: `https://ramdonlatam.noe359866.workers.dev`
- Fecha: 2026-11-29T02:07:41.156Z

## 1. `/healthz`
- HTTP: **200** (482 ms) · runtime: `worker` · CORS: `*`
```json
{
  "ok": true,
  "addon": "net.ramdonlatam.catalogos",
  "version": "2.2.0",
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
- HTTP: **200** (31 ms) · Content-Type: `application/json; charset=utf-8` · CORS: `*`
- id: `net.ramdonlatam.catalogos` · version: `2.2.0` · name: `RamdonLatam Canales`
- types: `["tv"]` · resources: `["catalog","meta","stream"]` · idPrefixes: `["rlch:m3u:","rlch:"]`
- catalogs: **38**
- primeros 5 catálogos: `tv/tv_m3u_argentina` (Argentina), `tv/tv_m3u_bolivia` (Bolivia), `tv/tv_m3u_brasil` (Brasil), `tv/tv_m3u_canada` (Canadá), `tv/tv_m3u_caribe` (Caribe)

## 2b. Ruta legacy con prefijo de configuración (`/<cfg>/manifest.json`)
- HTTP: **200** (42 ms) · cuerpo: `{"id":"net.ramdonlatam.catalogos","version":"2.2.0","name":"RamdonLatam Canales","description":"Canales de TV en vivo agrupados igual que la lista M3U: por país`

## 3. Catálogo `tv/tv_m3u_ent` (ENT)
- HTTP: **200** (34 ms) · metas: **37**
### Canal: SportMax (`rlch:m3u:ent:sportmax`)
- `/meta`: HTTP **200** (34 ms) · name=`SportMax` · id=`rlch:m3u:ent:sportmax`
- `/stream` (%3A): HTTP **200** (520 ms) · (`:` sin codificar): HTTP **200** · streams=**3** · flags={"proxySecretRequired":null,"cacheMaxAge":240,"error":null}
- Primer stream: scheme=`https` · name=`SportMax` · title=`🔴 En vivo · ENT` · hints=`{"notWebReady":true,"bingeGroup":"ramdonlatam-m3u-ent-sportmax"}` · url=`https://cdn.40mediagroup.com/live/c7eds/SportMax_AR_Feed1/SA_LIVE_hls_enc/ma`
- Prueba de reproducción directa del primer stream: HTTP **206** (368 ms) · Content-Type=`application/vnd.apple.mpegurl` · #EXTM3U=sí · bytes=186 · muestra=`#EXTM3U #EXT-X-STREAM-INF:AVERAGE-BANDWIDTH=5210000,BANDWIDTH=6500000,RESOLUTION=1920x1080,FRAME-RATE=59.940,CODECS="avc`

### Canal: ClickTV (`rlch:m3u:ent:clicktv`)
- `/meta`: HTTP **200** (36 ms) · name=`ClickTV` · id=`rlch:m3u:ent:clicktv`
- `/stream` (%3A): HTTP **200** (37 ms) · (`:` sin codificar): HTTP **200** · streams=**1** · flags={"proxySecretRequired":null,"cacheMaxAge":240,"error":null}
- Primer stream: scheme=`https` · name=`ClickTV` · title=`🔴 En vivo · ENT` · hints=`{"notWebReady":true,"bingeGroup":"ramdonlatam-m3u-ent-clicktv"}` · url=`https://v2.tustreaming.cl/clicktv/playlist.m3u8`
- Prueba de reproducción directa del primer stream: HTTP **206** (616 ms) · Content-Type=`application/vnd.apple.mpegurl` · #EXTM3U=sí · bytes=185 · muestra=`#EXTM3U #EXT-X-STREAM-INF:AVERAGE-BANDWIDTH=2060000,BANDWIDTH=2580000,RESOLUTION=1280x720,FRAME-RATE=30.000,CODECS="avc1`

## 3. Catálogo `tv/tv_m3u_nicaragua` (Nicaragua)
- HTTP: **200** (10 ms) · metas: **8**
### Canal: Canal 10 (`rlch:m3u:nicaragua:canal-10`)
- `/meta`: HTTP **200** (29 ms) · name=`Canal 10` · id=`rlch:m3u:nicaragua:canal-10`
- `/stream` (%3A): HTTP **200** (12 ms) · (`:` sin codificar): HTTP **200** · streams=**1** · flags={"proxySecretRequired":null,"cacheMaxAge":240,"error":null}
- Primer stream: scheme=`https` · name=`Canal 10` · title=`🔴 En vivo · Nicaragua` · hints=`{"notWebReady":true,"bingeGroup":"ramdonlatam-m3u-nicaragua-canal-10"}` · url=`https://ddycmnicl95kp.cloudfront.net/live/ja5k3h31wv9r/master.m3u8`
- Prueba de reproducción directa del primer stream: HTTP **206** (235 ms) · Content-Type=`application/vnd.apple.mpegurl` · #EXTM3U=sí · bytes=1094 · muestra=`#EXTM3U #EXT-X-VERSION:6 # variants discovered per pathway; DO NOT EDIT # transcode-03=2 transcode-02=2 (4 variants) # P`

### Canal: Canal 10 HD (`rlch:m3u:nicaragua:canal-10-hd`)
- `/meta`: HTTP **200** (30 ms) · name=`Canal 10 HD` · id=`rlch:m3u:nicaragua:canal-10-hd`
- `/stream` (%3A): HTTP **200** (39 ms) · (`:` sin codificar): HTTP **200** · streams=**1** · flags={"proxySecretRequired":null,"cacheMaxAge":240,"error":null}
- Primer stream: scheme=`http` · name=`Canal 10 HD` · title=`🔴 En vivo · Nicaragua` · hints=`{"notWebReady":true,"bingeGroup":"ramdonlatam-m3u-nicaragua-canal-10-hd"}` · url=`http://m3u.tvcluboficial.com/free/ReachBot/Kip/1076.m3u8`
- Prueba de reproducción directa del primer stream: HTTP **200** (128 ms) · Content-Type=`text/plain; charset=utf-8` · #EXTM3U=sí · bytes=814 · muestra=`#EXTM3U #EXT-X-VERSION:3 #EXT-X-TARGETDURATION:6 #EXT-X-MEDIA-SEQUENCE:998708 #EXTINF:6.006000, http://ts0.tvcluboficial`

## 3. Catálogo `tv/tv_m3u_deportes` (Deportes)
- HTTP: **200** (11 ms) · metas: **100**
### Canal: AYM Sports (`rlch:m3u:deportes:aym-sports`)
- `/meta`: HTTP **200** (26 ms) · name=`AYM Sports` · id=`rlch:m3u:deportes:aym-sports`
- `/stream` (%3A): HTTP **200** (412 ms) · (`:` sin codificar): HTTP **200** · streams=**1** · flags={"proxySecretRequired":null,"cacheMaxAge":240,"error":null}
- Primer stream: scheme=`https` · name=`AYM Sports` · title=`🔴 En vivo · Deportes` · hints=`{"notWebReady":true,"bingeGroup":"ramdonlatam-m3u-deportes-aym-sports"}` · url=`https://aym-as.otteravision.com/aym/as/as_1080p.m3u8`
- Prueba de reproducción directa del primer stream: HTTP **206** (83 ms) · Content-Type=`application/vnd.apple.mpegurl` · #EXTM3U=sí · bytes=611 · muestra=`#EXTM3U #EXT-X-VERSION:3 #EXT-X-TARGETDURATION:8 #EXT-X-MEDIA-SEQUENCE:79204 #EXT-X-DISCONTINUITY-SEQUENCE:132 #EXTINF:6`

### Canal: AYM Sports 3 (`rlch:m3u:deportes:aym-sports-3`)
- `/meta`: HTTP **200** (14 ms) · name=`AYM Sports 3` · id=`rlch:m3u:deportes:aym-sports-3`
- `/stream` (%3A): HTTP **200** (38 ms) · (`:` sin codificar): HTTP **200** · streams=**1** · flags={"proxySecretRequired":null,"cacheMaxAge":240,"error":null}
- Primer stream: scheme=`https` · name=`AYM Sports 3` · title=`🔴 En vivo · Deportes` · hints=`{"notWebReady":true,"bingeGroup":"ramdonlatam-m3u-deportes-aym-sports-3"}` · url=`https://thm-it-roku.otteravision.com/thm/it/it.m3u8`
- Prueba de reproducción directa del primer stream: HTTP **206** (139 ms) · Content-Type=`application/vnd.apple.mpegurl` · #EXTM3U=sí · bytes=880 · muestra=`#EXTM3U #EXT-X-VERSION:3 #EXT-X-INDEPENDENT-SEGMENTS #EXT-X-STREAM-INF:BANDWIDTH=4214276,AVERAGE-BANDWIDTH=4061200,CODEC`

## 3. Catálogo `tv/tv_m3u_entretenimiento` (Entretenimiento)
- HTTP: **200** (12 ms) · metas: **100**
### Canal: 360 Rftv (Costa Rica - San José) (`rlch:m3u:entretenimiento:360-rftv-costa-rica-san-jose`)
- `/meta`: HTTP **200** (33 ms) · name=`360 Rftv (Costa Rica - San José)` · id=`rlch:m3u:entretenimiento:360-rftv-costa-rica-san-jose`
- `/stream` (%3A): HTTP **200** (33 ms) · (`:` sin codificar): HTTP **200** · streams=**1** · flags={"proxySecretRequired":null,"cacheMaxAge":240,"error":null}
- Primer stream: scheme=`https` · name=`360 Rftv (Costa Rica - San José)` · title=`🔴 En vivo · Entretenimiento` · hints=`{"notWebReady":true,"bingeGroup":"ramdonlatam-m3u-entretenimiento-360-rftv-costa-rica-san-jose"}` · url=`https://acceso.mediosdecostarica.com:3638/live/360rftvcrlive.m3u8`
- Prueba de reproducción directa del primer stream: HTTP **206** (625 ms) · Content-Type=`application/vnd.apple.mpegurl` · #EXTM3U=sí · bytes=816 · muestra=`#EXTM3U #EXT-X-VERSION:3 #EXT-X-MEDIA-SEQUENCE:1934 #EXT-X-TARGETDURATION:5 #EXTINF:4.771, 360rftvcrlive-1934.ts #EXTINF`

### Canal: A&E (`rlch:m3u:entretenimiento:a-e`)
- `/meta`: HTTP **200** (10 ms) · name=`A&E` · id=`rlch:m3u:entretenimiento:a-e`
- `/stream` (%3A): HTTP **200** (13 ms) · (`:` sin codificar): HTTP **200** · streams=**1** · flags={"proxySecretRequired":null,"cacheMaxAge":240,"error":null}
- Primer stream: scheme=`http` · name=`A&E` · title=`🔴 En vivo · Entretenimiento` · hints=`{"notWebReady":true,"bingeGroup":"ramdonlatam-m3u-entretenimiento-a-e"}` · url=`http://38.226.49.253:8000/play/a05u/index.m3u8`
- Prueba de reproducción directa del primer stream: HTTP **200** (298 ms) · Content-Type=`application/vnd.apple.mpegURL` · #EXTM3U=sí · bytes=133 · muestra=`#EXTM3U #EXT-X-STREAM-INF:PROGRAM-ID=1,BANDWIDTH=2499000,AVERAGE-BANDWIDTH=2131000 http://38.226.49.253:8000/play/a05u/5`

