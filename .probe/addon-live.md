# Sonda en vivo del addon desplegado

- URL base: `https://ramdonlatam.noe359866.workers.dev`
- Fecha: 2026-11-29T20:30:13.621Z

## 1. `/healthz`
- HTTP: **200** (821 ms) · runtime: `worker` · CORS: `*`
```json
{
  "ok": true,
  "addon": "net.ramdonlatam.catalogos",
  "version": "2.5.0",
  "runtime": "cloudflare-workers",
  "channelsOnly": false,
  "providers": [
    "spinflix",
    "vimeus",
    "videoapi",
    "lacartoons",
    "animeav1",
    "otakustv",
    "animeflv",
    "fuegocine",
    "ultrapelishd",
    "allpeliculas",
    "cuevanas3",
    "hackstore",
    "allcalidad",
    "lamovie",
    "mega1080",
    "seriesyonkis",
    "fanpelis",
    "pelisjuanita",
    "allcalidadcc",
    "cinehax",
    "cuevana3fi",
    "pelispedianl"
  ],
  "configurable": false,
  "catalogs": 38,
  "m3uProxyConfigured": false,
  "ultrapelishdSessionConfigured": true,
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

## 1b. `/configure`
- HTTP: **200** (97 ms) · Content-Type: `text/html`
- Tamaño: **10758 bytes** · trae datos del addon: `false` · estantes en la página: `0`
- ERROR: el configurador no se sirve correctamente: `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Configurar · RamdonLatam</title>
  <style>
    :root {
      --bg: #000000;
      --glass: rgba(28, 28, 30, 0.72);
      --glass-hover: rgba(44, 44, 46, `
- Manifest personal `/eyJncm91cHMiOlsiZGVwb3J0ZXMiXX0/manifest.json`: HTTP **200** · catálogos **38** · nombre `RamdonLatam Canales`

## 2. `/manifest.json`
- HTTP: **200** (17 ms) · Content-Type: `application/json; charset=utf-8` · CORS: `*`
- id: `net.ramdonlatam.catalogos` · version: `2.5.0` · name: `RamdonLatam Canales`
- types: `["movie","series","tv"]` · resources: `["catalog",{"name":"meta","types":["tv"],"idPrefixes":["rlch:m3u:","rlch:"]},{"name":"stream","types":["tv","movie","series"],"idPrefixes":["rlch:m3u:","rlch:","tt","kitsu:","tmdb:","spfx:"]}]` · idPrefixes: `["rlch:m3u:","rlch:","tt","kitsu:","tmdb:","spfx:"]`
- catalogs: **38**
- primeros 5 catálogos: `tv/tv_m3u_argentina` (Argentina), `tv/tv_m3u_bolivia` (Bolivia), `tv/tv_m3u_brasil` (Brasil), `tv/tv_m3u_canada` (Canadá), `tv/tv_m3u_caribe` (Caribe)

## 2b. Ruta legacy con prefijo de configuración (`/<cfg>/manifest.json`)
- HTTP: **200** (28 ms) · cuerpo: `{"id":"net.ramdonlatam.catalogos","version":"2.5.0","name":"RamdonLatam Canales","description":"Películas, series y anime en español (MP4 · HLS · P2P) + canales`

## 3. Catálogo `tv/tv_m3u_ent` (ENT)
- HTTP: **200** (19 ms) · metas: **37**
### Canal: SportMax (`rlch:m3u:ent:sportmax`)
- `/meta`: HTTP **200** (20 ms) · name=`SportMax` · id=`rlch:m3u:ent:sportmax`
- `/stream` (%3A): HTTP **200** (79 ms) · (`:` sin codificar): HTTP **200** · streams=**3** · flags={"proxySecretRequired":null,"cacheMaxAge":240,"error":null}
- Primer stream: scheme=`https` · name=`SportMax` · title=`🔴 En vivo · ENT` · hints=`{"notWebReady":true,"bingeGroup":"ramdonlatam-m3u-ent-sportmax"}` · url=`https://cdn.40mediagroup.com/live/c7eds/SportMax_AR_Feed1/SA_LIVE_hls_enc/ma`
- Prueba de reproducción directa del primer stream: HTTP **206** (101 ms) · Content-Type=`application/vnd.apple.mpegurl` · #EXTM3U=sí · bytes=186 · muestra=`#EXTM3U #EXT-X-STREAM-INF:AVERAGE-BANDWIDTH=5220000,BANDWIDTH=6500000,RESOLUTION=1920x1080,FRAME-RATE=59.940,CODECS="avc`

### Canal: ClickTV (`rlch:m3u:ent:clicktv`)
- `/meta`: HTTP **200** (45 ms) · name=`ClickTV` · id=`rlch:m3u:ent:clicktv`
- `/stream` (%3A): HTTP **200** (716 ms) · (`:` sin codificar): HTTP **200** · streams=**1** · flags={"proxySecretRequired":null,"cacheMaxAge":240,"error":null}
- Primer stream: scheme=`https` · name=`ClickTV` · title=`🔴 En vivo · ENT` · hints=`{"notWebReady":true,"bingeGroup":"ramdonlatam-m3u-ent-clicktv"}` · url=`https://v2.tustreaming.cl/clicktv/playlist.m3u8`
- Prueba de reproducción directa del primer stream: HTTP **206** (441 ms) · Content-Type=`application/vnd.apple.mpegurl` · #EXTM3U=sí · bytes=185 · muestra=`#EXTM3U #EXT-X-STREAM-INF:AVERAGE-BANDWIDTH=2050000,BANDWIDTH=2570000,RESOLUTION=1280x720,FRAME-RATE=30.000,CODECS="avc1`

## 3. Catálogo `tv/tv_m3u_nicaragua` (Nicaragua)
- HTTP: **200** (72 ms) · metas: **8**
### Canal: Canal 10 (`rlch:m3u:nicaragua:canal-10`)
- `/meta`: HTTP **200** (22 ms) · name=`Canal 10` · id=`rlch:m3u:nicaragua:canal-10`
- `/stream` (%3A): HTTP **200** (34 ms) · (`:` sin codificar): HTTP **200** · streams=**1** · flags={"proxySecretRequired":null,"cacheMaxAge":240,"error":null}
- Primer stream: scheme=`https` · name=`Canal 10` · title=`🔴 En vivo · Nicaragua` · hints=`{"notWebReady":true,"bingeGroup":"ramdonlatam-m3u-nicaragua-canal-10"}` · url=`https://ddycmnicl95kp.cloudfront.net/live/ja5k3h31wv9r/master.m3u8`
- Prueba de reproducción directa del primer stream: HTTP **206** (200 ms) · Content-Type=`application/vnd.apple.mpegurl` · #EXTM3U=sí · bytes=1094 · muestra=`#EXTM3U #EXT-X-VERSION:6 # variants discovered per pathway; DO NOT EDIT # transcode-03=2 transcode-02=2 (4 variants) # P`

### Canal: Canal 10 HD (`rlch:m3u:nicaragua:canal-10-hd`)
- `/meta`: HTTP **200** (54 ms) · name=`Canal 10 HD` · id=`rlch:m3u:nicaragua:canal-10-hd`
- `/stream` (%3A): HTTP **200** (34 ms) · (`:` sin codificar): HTTP **200** · streams=**1** · flags={"proxySecretRequired":null,"cacheMaxAge":240,"error":null}
- Primer stream: scheme=`http` · name=`Canal 10 HD` · title=`🔴 En vivo · Nicaragua` · hints=`{"notWebReady":true,"bingeGroup":"ramdonlatam-m3u-nicaragua-canal-10-hd"}` · url=`http://m3u.tvcluboficial.com/free/ReachBot/Kip/1076.m3u8`
- Prueba de reproducción directa del primer stream: HTTP **200** (166 ms) · Content-Type=`text/plain; charset=utf-8` · #EXTM3U=sí · bytes=823 · muestra=`#EXTM3U #EXT-X-VERSION:3 #EXT-X-TARGETDURATION:6 #EXT-X-MEDIA-SEQUENCE:1011929 #EXTINF:6.006000, http://ts0.tvcluboficia`

## 3. Catálogo `tv/tv_m3u_deportes` (Deportes)
- HTTP: **200** (22 ms) · metas: **100**
### Canal: AYM Sports (`rlch:m3u:deportes:aym-sports`)
- `/meta`: HTTP **200** (451 ms) · name=`AYM Sports` · id=`rlch:m3u:deportes:aym-sports`
- `/stream` (%3A): HTTP **200** (36 ms) · (`:` sin codificar): HTTP **200** · streams=**1** · flags={"proxySecretRequired":null,"cacheMaxAge":240,"error":null}
- Primer stream: scheme=`https` · name=`AYM Sports` · title=`🔴 En vivo · Deportes` · hints=`{"notWebReady":true,"bingeGroup":"ramdonlatam-m3u-deportes-aym-sports"}` · url=`https://aym-as.otteravision.com/aym/as/as_1080p.m3u8`
- Prueba de reproducción directa del primer stream: HTTP **206** (207 ms) · Content-Type=`application/vnd.apple.mpegurl` · #EXTM3U=sí · bytes=611 · muestra=`#EXTM3U #EXT-X-VERSION:3 #EXT-X-TARGETDURATION:8 #EXT-X-MEDIA-SEQUENCE:90231 #EXT-X-DISCONTINUITY-SEQUENCE:150 #EXTINF:6`

### Canal: AYM Sports 3 (`rlch:m3u:deportes:aym-sports-3`)
- `/meta`: HTTP **200** (15 ms) · name=`AYM Sports 3` · id=`rlch:m3u:deportes:aym-sports-3`
- `/stream` (%3A): HTTP **200** (16 ms) · (`:` sin codificar): HTTP **200** · streams=**1** · flags={"proxySecretRequired":null,"cacheMaxAge":240,"error":null}
- Primer stream: scheme=`https` · name=`AYM Sports 3` · title=`🔴 En vivo · Deportes` · hints=`{"notWebReady":true,"bingeGroup":"ramdonlatam-m3u-deportes-aym-sports-3"}` · url=`https://thm-it-roku.otteravision.com/thm/it/it.m3u8`
- Prueba de reproducción directa del primer stream: HTTP **206** (79 ms) · Content-Type=`application/vnd.apple.mpegurl` · #EXTM3U=sí · bytes=880 · muestra=`#EXTM3U #EXT-X-VERSION:3 #EXT-X-INDEPENDENT-SEGMENTS #EXT-X-STREAM-INF:BANDWIDTH=4214276,AVERAGE-BANDWIDTH=4061200,CODEC`

## 3. Catálogo `tv/tv_m3u_entretenimiento` (Entretenimiento)
- HTTP: **200** (65 ms) · metas: **100**
### Canal: 360 Rftv (Costa Rica - San José) (`rlch:m3u:entretenimiento:360-rftv-costa-rica-san-jose`)
- `/meta`: HTTP **200** (18 ms) · name=`360 Rftv (Costa Rica - San José)` · id=`rlch:m3u:entretenimiento:360-rftv-costa-rica-san-jose`
- `/stream` (%3A): HTTP **200** (44 ms) · (`:` sin codificar): HTTP **200** · streams=**1** · flags={"proxySecretRequired":null,"cacheMaxAge":240,"error":null}
- Primer stream: scheme=`https` · name=`360 Rftv (Costa Rica - San José)` · title=`🔴 En vivo · Entretenimiento` · hints=`{"notWebReady":true,"bingeGroup":"ramdonlatam-m3u-entretenimiento-360-rftv-costa-rica-san-jose"}` · url=`https://acceso.mediosdecostarica.com:3638/live/360rftvcrlive.m3u8`
- Prueba de reproducción directa del primer stream: HTTP **206** (605 ms) · Content-Type=`application/vnd.apple.mpegurl` · #EXTM3U=sí · bytes=837 · muestra=`#EXTM3U #EXT-X-VERSION:3 #EXT-X-MEDIA-SEQUENCE:18887 #EXT-X-TARGETDURATION:4 #EXTINF:4.004, 360rftvcrlive-18887.ts #EXTI`

### Canal: A&E (`rlch:m3u:entretenimiento:a-e`)
- `/meta`: HTTP **200** (20 ms) · name=`A&E` · id=`rlch:m3u:entretenimiento:a-e`
- `/stream` (%3A): HTTP **200** (21 ms) · (`:` sin codificar): HTTP **200** · streams=**1** · flags={"proxySecretRequired":null,"cacheMaxAge":240,"error":null}
- Primer stream: scheme=`http` · name=`A&E` · title=`🔴 En vivo · Entretenimiento` · hints=`{"notWebReady":true,"bingeGroup":"ramdonlatam-m3u-entretenimiento-a-e"}` · url=`http://38.226.49.253:8000/play/a05u/index.m3u8`
- Prueba de reproducción directa del primer stream: HTTP **200** (294 ms) · Content-Type=`application/vnd.apple.mpegURL` · #EXTM3U=sí · bytes=133 · muestra=`#EXTM3U #EXT-X-STREAM-INF:PROGRAM-ID=1,BANDWIDTH=2282000,AVERAGE-BANDWIDTH=2149000 http://38.226.49.253:8000/play/a05u/2`

## 4. SpinFlix en producción (`movie`, `series`, `anime`)
- **Catálogo Películas** (`/catalog/movie/spfx_peliculas.json`): HTTP **200** (18 ms) · metas=0 (1º=—)
- **Catálogo Series** (`/catalog/series/spfx_series.json`): HTTP **200** (47 ms) · metas=0 (1º=—)
- **Catálogo Anime** (`/catalog/series/spfx_animes.json`): HTTP **200** (18 ms) · metas=0 (1º=—)
- **Meta Power Rangers** (`/meta/series/spfx:serie:power-rangers-1993.json`): HTTP **200** (54 ms) · —
- **Stream Power Rangers (directo)** (`/stream/series/spfx:serie:power-rangers-1993:1:1.json`): HTTP **200** (8338 ms) · streams=8 (480p SD
▶ HLS · Lat → https://p2.vimeos.zip/hls2/02/00015/4ogasa29n4hf_n/master.m3u8?…)
- **Stream Power Rangers (IMDb tt0106064:1:1)** (`/stream/series/tt0106064:1:1.json`): HTTP **200** (4300 ms) · streams=7 (480p SD
▶ HLS · Lat → https://p2.vimeos.zip/hls2/02/00015/4ogasa29n4hf_n/master.m3u8?…)
- **Stream Película (IMDb tt6263850)** (`/stream/movie/tt6263850.json`): HTTP **200** (3706 ms) · streams=10 (1080p FHD
▶ HLS · Lat → https://p3.vimeos.zip/hls2/02/00008/tmbjqufb955w_,n,h,.urlset/master.?…)
- **Stream Anime (Kitsu kitsu:13051:1)** (`/stream/series/kitsu:13051:1.json`): HTTP **200** (12977 ms) · streams=6 (720p HD
▶ HLS · Sub → https://s13.vimeos.net/hls2/02/00002/ky1em8h3h8jt_h/master.m3u8?…)

