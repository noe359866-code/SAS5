# Sonda en vivo: MP4, descargas y servidores adicionales
Fecha: 2026-11-29T02:19:13.826Z

## 1. Endpoints documentados en `lamoviebot.tvymas.workers.dev`
### `/` → HTTP 200 (103 ms)
```json
{
  "api": "LaMovie (lamovie.org) Scraper & Extractor",
  "base": "https://lamovie.org",
  "developer": {
    "facebook": "https://www.facebook.com/jjma49/",
    "telegram": "https://t.me/GATESCCN"
  },
  "endpoints": {
    "uso": "https://lamoviebot.tvymas.workers.dev/?uso",
    "peliculas": "https://lamoviebot.tvymas.workers.dev/peliculas",
    "peliculas_page": "https://lamoviebot.tvymas.workers.dev/peliculas?page={N}",
    "pelicula_detalle": "https://lamoviebot.tvymas.workers.dev/pelicula/{slug_o_id}",
    "series": "https://lamoviebot.tvymas.workers.dev/series",
    "series_page": "https://lamoviebot.tvymas.workers.dev/series?page={N}",
    "serie_detalle": "https://lamoviebot.tvymas.workers.dev/serie/{slug_o_id}",
    "serie_episodio": "https://lamoviebot.tvymas.workers.dev/serie/{slug_o_id}/{temporada}/{episodio}",
    "animes": "https://lamoviebot.tvymas.workers.dev/animes",
    "animes_page": "https://lamoviebot.tvymas.workers.dev/animes?page={N}",
    "anime_detalle": "https://lamoviebot.tvymas.workers.dev/anime/{slug_o_id}",
    "anime_episodio": "https://lamoviebot.tvymas.workers.dev/anime/{slug_o_id}/{temporada}/{episodio}",
    "generos": "https://lamoviebot.tvymas.workers.dev/generos",
    "genero_items": "https://lamoviebot.tvymas.workers.dev/generos/{tipo}/{genero}?page={N}",
    "search": "https://lamoviebot.tvymas.workers.dev/search?q={texto}&page={N}",
    "streamurl": "https://lamoviebot.tvymas.workers.dev/streamurl?url={embed_url}",
    "streamproxy": "https://lamoviebot.tvymas.workers.dev/streamproxy?url={m3u8_url}&ref={referer}"
  },
  "tmdb": "Metadatos enriquecidos con TMDB (tmdb_id, poster, rating, overview, géneros)"
}
```
### `/?uso` → HTTP 200 (43 ms)
```json
{
  "api": "LaMovie (lamovie.org) Scraper & Extractor",
  "base": "https://lamovie.org",
  "developer": {
    "facebook": "https://www.facebook.com/jjma49/",
    "telegram": "https://t.me/GATESCCN"
  },
  "endpoints": {
    "uso": "https://lamoviebot.tvymas.workers.dev/?uso",
    "peliculas": "https://lamoviebot.tvymas.workers.dev/peliculas",
    "peliculas_page": "https://lamoviebot.tvymas.workers.dev/peliculas?page={N}",
    "pelicula_detalle": "https://lamoviebot.tvymas.workers.dev/pelicula/{slug_o_id}",
    "series": "https://lamoviebot.tvymas.workers.dev/series",
    "series_page": "https://lamoviebot.tvymas.workers.dev/series?page={N}",
    "serie_detalle": "https://lamoviebot.tvymas.workers.dev/serie/{slug_o_id}",
    "serie_episodio": "https://lamoviebot.tvymas.workers.dev/serie/{slug_o_id}/{temporada}/{episodio}",
    "animes": "https://lamoviebot.tvymas.workers.dev/animes",
    "animes_page": "https://lamoviebot.tvymas.workers.dev/animes?page={N}",
    "anime_detalle": "https://lamoviebot.tvymas.workers.dev/anime/{slug_o_id}",
    "anime_episodio": "https://lamoviebot.tvymas.workers.dev/anime/{slug_o_id}/{temporada}/{episodio}",
    "generos": "https://lamoviebot.tvymas.workers.dev/generos",
    "genero_items": "https://lamoviebot.tvymas.workers.dev/generos/{tipo}/{genero}?page={N}",
    "search": "https://lamoviebot.tvymas.workers.dev/search?q={texto}&page={N}",
    "streamurl": "https://lamoviebot.tvymas.workers.dev/streamurl?url={embed_url}",
    "streamproxy": "https://lamoviebot.tvymas.workers.dev/streamproxy?url={m3u8_url}&ref={referer}"
  },
  "tmdb": "Metadatos enriquecidos con TMDB (tmdb_id, poster, rating, overview, géneros)"
}
```
## 2. Todos los campos de `embeds` / descargas en Película, Serie y Anime
### `/pelicula/deadpool-wolverine-2024` → HTTP 200 (499 ms)
- Top keys: ["title","slug","post_id","url","image","backdrop","genres","quality","year","rating","description","original_title","release_date","runtime","tmdb_id","imdb_id","tmdb_title","overview_tmdb","tagline","poster_tmdb","votes","status","genres_tmdb","embeds"]
- embeds keys: ["video"]
```json
{
  "embeds": {
    "video": [
      {
        "server": "online",
        "name": "Online",
        "language": "latino",
        "quality": "Full HD",
        "type": "video",
        "link": "https://vimeos.net/embed-tmbjqufb955w.html",
        "stream_url": "https://lamoviebot.tvymas.workers.dev/streamurl?url=https%3A%2F%2Fvimeos.net%2Fembed-tmbjqufb955w.html"
      },
      {
        "server": "online",
        "name": "Online",
        "language": "latino",
        "quality": "Full HD",
        "type": "video",
        "link": "https://videoapp.zip/e/movie/533535",
        "stream_url": "https://lamoviebot.tvymas.workers.dev/streamurl?url=https%3A%2F%2Fvideoapp.zip%2Fe%2Fmovie%2F533535"
      }
    ]
  }
}
```
### `/pelicula/espias-a-escondidas-2019` → HTTP 200 (555 ms)
- Top keys: ["title","slug","post_id","url","image","backdrop","genres","quality","year","rating","description","original_title","release_date","runtime","tmdb_id","imdb_id","tmdb_title","overview_tmdb","tagline","poster_tmdb","votes","status","genres_tmdb","embeds"]
- embeds keys: ["video"]
```json
{
  "embeds": {
    "video": [
      {
        "server": "lamovie",
        "name": "LaMovie",
        "language": "latino - ingles - portugues",
        "quality": "Dual 1080p",
        "type": "video",
        "link": "https://vimeos.net/embed-nlyug9y3pz5b.html",
        "stream_url": "https://lamoviebot.tvymas.workers.dev/streamurl?url=https%3A%2F%2Fvimeos.net%2Fembed-nlyug9y3pz5b.html"
      },
      {
        "server": "lamovie",
        "name": "LaMovie",
        "language": "latino - ingles - portugues",
        "quality": "Dual 1080p",
        "type": "video",
        "link": "https://videoapp.zip/e/movie/431693",
        "stream_url": "https://lamoviebot.tvymas.workers.dev/streamurl?url=https%3A%2F%2Fvideoapp.zip%2Fe%2Fmovie%2F431693"
      }
    ]
  }
}
```
### `/serie/power-rangers-1993/1/1` → HTTP 200 (909 ms)
- Top keys: ["type","title","serie_slug","season","episode","post_id","serie_post_id","url","overview","still","rating","air_date","embeds"]
- embeds keys: ["video"]
```json
{
  "embeds": {
    "video": [
      {
        "server": "lamovie",
        "name": "LaMovie",
        "language": "latino",
        "quality": "480p",
        "type": "video",
        "link": "https://vimeos.net/embed-4ogasa29n4hf.html",
        "stream_url": "https://lamoviebot.tvymas.workers.dev/streamurl?url=https%3A%2F%2Fvimeos.net%2Fembed-4ogasa29n4hf.html"
      },
      {
        "server": "lamovie",
        "name": "LaMovie",
        "language": "latino",
        "quality": "480p",
        "type": "video",
        "link": "https://videoapp.zip/e/tv/2328/1/1",
        "stream_url": "https://lamoviebot.tvymas.workers.dev/streamurl?url=https%3A%2F%2Fvideoapp.zip%2Fe%2Ftv%2F2328%2F1%2F1"
      }
    ]
  }
}
```
### `/anime/boruto-naruto-next-generations-2017/1/1` → HTTP 200 (2120 ms)
- Top keys: ["type","title","serie_slug","season","episode","post_id","serie_post_id","url","overview","still","rating","air_date","embeds"]
- embeds keys: ["video"]
```json
{
  "embeds": {
    "video": [
      {
        "server": "online",
        "name": "Online",
        "language": "japonés - subtítulos latino",
        "quality": "HD 720p",
        "type": "video",
        "link": "https://vimeos.net/embed-ky1em8h3h8jt.html",
        "stream_url": "https://lamoviebot.tvymas.workers.dev/streamurl?url=https%3A%2F%2Fvimeos.net%2Fembed-ky1em8h3h8jt.html"
      },
      {
        "server": "online",
        "name": "Online",
        "language": "japonés - subtítulos latino",
        "quality": "HD 720p",
        "type": "video",
        "link": "https://videoapp.zip/e/anime/70881/1/1",
        "stream_url": "https://lamoviebot.tvymas.workers.dev/streamurl?url=https%3A%2F%2Fvideoapp.zip%2Fe%2Fanime%2F70881%2F1%2F1"
      }
    ]
  }
}
```
## 3. `/streamurl` completo, `vimeos.net` HTML/descarga y `videoapp.zip`
### `/streamurl` completo → HTTP 200
```json
{
  "videos": {
    "hls": [
      "https://p8.vimeos.zip/hls2/02/00015/4ogasa29n4hf_n/master.m3u8?t=<redacted>&s=1795918758&e=43200&v=466020347&srv=s12&i=0.0&sp=0&r=e"
    ],
    "hls_status": [
      {
        "url": "https://p8.vimeos.zip/hls2/02/00015/4ogasa29n4hf_n/master.m3u8?t=<redacted>&s=1795918758&e=43200&v=466020347&srv=s12&i=0.0&sp=0&r=e",
        "status": "bloqueado 403"
      }
    ]
  },
  "qualities": [
    {
      "quality": "Auto / Original",
      "resolution": null,
      "bandwidth": null,
      "url": "https://p8.vimeos.zip/hls2/02/00015/4ogasa29n4hf_n/master.m3u8?t=<redacted>&s=1795918758&e=43200&v=466020347&srv=s12&i=0.0&sp=0&r=e",
      "proxy_url": "https://lamoviebot.tvymas.workers.dev/streamproxy?url=https%3A%2F%2Fp8.vimeos.zip%2Fhls2%2F02%2F00015%2F4ogasa29n4hf_n%2Fmaster.m3u8%3Ft%3DYZeMfuCblhUbobzOK4W3sRFe-hOxT4TXIbPRwgo8iA0%26s%3D1795918758%26e%3D43200%26v%3D466020347%26srv%3Ds12%26i%3D0.0%26sp%3D0%26r%3De&ref=https%3A%2F%2Fvimeos.net%2Fembed-4ogasa29n4hf.html"
    }
  ]
}
```
- **vimeos embed HTML**: HTTP **200** (368 ms, 21946B) · mp4=[] · iframes=[] · hosts=[] · muestra=`<!DOCTYPE html> <html lang="es"> <head> <meta charset="UTF-8" /> <meta name="viewport" content="width=device-width, initial-scale=1.0" /> <link rel="icon" type="image/x-icon" href="/favicon.ico"> <title>vimeos</title> <!-- <script src="/video77.js?v=1"></script> --> <!-- <script disable-devtool-auto src="https:/`
- **vimeos /d/ download page**: HTTP **200** (376 ms, 9710B) · mp4=[] · iframes=[] · hosts=[] · muestra=`<!DOCTYPE html> <html> <head> <meta charset="utf-8"> <title> Lamovie </title> <meta http-equiv="X-UA-Compatible" content="IE=edge"> <meta name="viewport" content="width=device-width, initial-scale=1, shrink-`
- **vimeos file page**: HTTP **200** (234 ms, 11354B) · mp4=[] · iframes=[] · hosts=[] · muestra=`<!DOCTYPE html> <html> <head> <meta charset="utf-8"> <title> Ver azlpa 770e0d0c9f25f157ec0b20e47e33494e7824bf17 </title> <META NAME="description" CONTENT="Ver video azlpa 770e0d0c9f25f157ec0b20e47e33494e7824bf17"> `
- **videoapp.zip TV (Referer lamovie.org)**: HTTP **200** (346 ms, 22644B) · mp4=[] · iframes=["https://vimeos.net/embed-4ogasa29n4hf.html?cf=eyJhbGciOiJIUzI1NiIsImtpZCI6Im1haW4iLCJ0eXAiOiJWSURBUEktQ0YifQ.eyJhZHMiOjEsImFvIjpbImh0dHBzOi8vdmlkZW9hcHAuemlwIiwiaHR0cHM6Ly9sYW1vdmllLm9yZyJdLCJhcCI6ImRlZmF1bHQiLCJjIjp7ImFjY2VudCI6IiMwMGQwODQiLCJpY29uIjoiI2ZmZmZmZiIsInNlY29uZGFyeSI6IiMxMTE4MjcifSwiY2siOiJzZXJpZSIsImN0IjozMCwiY3YiOjU1LCJkbSI6MSwiZWUiOiJodHRwczovL3ZpZGVvYXBwLnppcC9fL3IiLCJlcCI6MSwiZXBpc29kZSI6MSwiZXIiOnRydWUsImV4cCI6MTc5NTk0MDM2MCwiZmciOnsiYW4iOmZhbHNlLCJhcCI6ZmFsc2UsImhjIjpmYWxzZSwiaHQiOmZhbHNlLCJxcyI6dHJ1ZSwicnMiOnRydWUsInNhIjowLCJzaSI6ZmFsc2UsInN0Ijp0cnVlLCJ0aCI6ZmFsc2V9LCJpYXQiOjE3OTU5MTg3NjAsImtpZCI6Im1haW4iLCJtIjoiZnJlZSIsIm1pIjp7ImNhdGFsb2dfa2luZCI6InNlcmllIiwiZXBpc29kZSI6MSwibWVkaWFfdHlwZSI6InR2Iiwic2Vhc29uIjoxLCJ0aXRsZSI6IlBvd2VyIFJhbmdlcnMiLCJ0bWRiIjoyMzI4LCJ0eXBlIjoidHYifSwibXQiOiJ0diIsIm8iOjMsIm9yaWdpbiI6Imh0dHBzOi8vbGFtb3ZpZS5vcmciLCJwIjoiZGUxYTc2MGMtN2EzYy00YTM4LWI0ODctYTA3OTFmYzY5ZmQ1IiwicGkiOjAsInBtIjpbImh0dHBzOi8vdmlkZW9hcHAuemlwIiwiaHR0cHM6Ly9sYW1vdmllLm9yZyJdLCJwdWJsaWNfcG9zdF9tZXNzYWdlIjpmYWxzZSwicnIiOjAsInNlIjoxLCJzZWFzb24iOjEsInNpZCI6InBzXzZlYjZmZDkyYjkxOTRhY2M5MjM0NGMwN2Y2YzY5MjQyIiwic2siOiJjaW5lbWF0aWMiLCJ0IjoiUG93ZXIgUmFuZ2VycyIsInRtZGIiOjIzMjgsInYiOjEsInZpcCI6MCwieGMiOjB9.WOiJgA8nF5NAoKm4Ks4F5uv2QYyPoSJjS-xr6k3aIJI"] · hosts=[] · muestra=`<!doctype html> <html lang="es"> <head> <meta charset="utf-8"> <meta name="viewport" content="width=device-width, initial-scale=1"> <meta name="robots" content="noindex, nofollow"> <meta name="referrer" content="origin"> <link rel="icon" href="/favicon.ico" sizes="any"> <title>Power Rangers</title> <style> :root{--prim`
- **videoapp.zip Movie (Referer lamovie.org)**: HTTP **200** (214 ms, 22665B) · mp4=[] · iframes=["https://vimeos.net/embed-tmbjqufb955w.html?cf=eyJhbGciOiJIUzI1NiIsImtpZCI6Im1haW4iLCJ0eXAiOiJWSURBUEktQ0YifQ.eyJhZHMiOjEsImFvIjpbImh0dHBzOi8vdmlkZW9hcHAuemlwIiwiaHR0cHM6Ly9sYW1vdmllLm9yZyJdLCJhcCI6ImRlZmF1bHQiLCJjIjp7ImFjY2VudCI6IiMwMGQwODQiLCJpY29uIjoiI2ZmZmZmZiIsInNlY29uZGFyeSI6IiMxMTE4MjcifSwiY2siOiJtb3ZpZSIsImN0IjozMCwiY3YiOjU1LCJkbSI6MSwiZWUiOiJodHRwczovL3ZpZGVvYXBwLnppcC9fL3IiLCJlciI6dHJ1ZSwiZXhwIjoxNzk1OTQwMzYwLCJmZyI6eyJhbiI6ZmFsc2UsImFwIjpmYWxzZSwiaGMiOmZhbHNlLCJodCI6ZmFsc2UsInFzIjp0cnVlLCJycyI6dHJ1ZSwic2EiOjAsInNpIjpmYWxzZSwic3QiOnRydWUsInRoIjpmYWxzZX0sImlhdCI6MTc5NTkxODc2MCwia2lkIjoibWFpbiIsIm0iOiJmcmVlIiwibWkiOnsiY2F0YWxvZ19raW5kIjoibW92aWUiLCJlcGlzb2RlIjpudWxsLCJtZWRpYV90eXBlIjoibW92aWUiLCJzZWFzb24iOm51bGwsInRpdGxlIjoiRGVhZHBvb2wgJiBXb2x2ZXJpbmUiLCJ0bWRiIjo1MzM1MzUsInR5cGUiOiJtb3ZpZSJ9LCJtdCI6Im1vdmllIiwibyI6Mywib3JpZ2luIjoiaHR0cHM6Ly9sYW1vdmllLm9yZyIsInAiOiJkZTFhNzYwYy03YTNjLTRhMzgtYjQ4Ny1hMDc5MWZjNjlmZDUiLCJwaSI6MCwicG0iOlsiaHR0cHM6Ly92aWRlb2FwcC56aXAiLCJodHRwczovL2xhbW92aWUub3JnIl0sInB1YmxpY19wb3N0X21lc3NhZ2UiOmZhbHNlLCJyciI6MCwic2lkIjoicHNfY2U5MmU1OTFhYWM5NGIxM2E0ZjAyMmYyNDBjN2QyOTciLCJzayI6ImNpbmVtYXRpYyIsInQiOiJEZWFkcG9vbCAmIFdvbHZlcmluZSIsInRtZGIiOjUzMzUzNSwidiI6MSwidmlwIjowLCJ4YyI6MH0.K3VAWg71M46Dq7857jkAjGaIR5mbNxZeX_OFDQkwSYs"] · hosts=[] · muestra=`<!doctype html> <html lang="es"> <head> <meta charset="utf-8"> <meta name="viewport" content="width=device-width, initial-scale=1"> <meta name="robots" content="noindex, nofollow"> <meta name="referrer" content="origin"> <link rel="icon" href="/favicon.ico" sizes="any"> <title>Deadpool &amp; Wolverine</title> <style> :`
- **lamovie.org WP API player (post 19173)**: HTTP **200** (276 ms, 9287B) · mp4=[] · iframes=[] · hosts=[] · muestra=`{"error":false,"message":"ok","data":{"embeds":[{"format":null,"language":"Latino","legacyLanguageLabel":"latino","medium":"embed","provider":"online","quality":"Full HD","qualityLabel":"full hd","resolution":null,"server":"Online","size":null,"subtitle":false,"url":"https:\/\/vimeos.net\/embed-tmbjqufb955w.html","sid"`
- **allpeliculas.la search deadpool**: HTTP **200** (424 ms, 4367B) · mp4=[] · iframes=[] · hosts=[] · muestra=`{"error":false,"message":"","tcp":false,"time":"0.153s","data":{"posts":[{"_id":27576,"title":"Deadpool &amp; Wolverine (2024)","overview":"Un Wade Wilson ap\u00e1tico se esfuerza en la vida civil. Sus d\u00edas como el mercenario moralmente flexible Deadpool quedaron atr\u00e1s. Cuando su mundo natal se enfrenta a una`
- **cuevanas3.pro search deadpool**: HTTP **200** (1014 ms, 4336B) · mp4=[] · iframes=[] · hosts=[] · muestra=`{"error":false,"message":"","data":{"posts":[{"_id":39639,"title":"Deadpool &amp; Wolverine (2024)","overview":"Un Wade Wilson ap\u00e1tico se esfuerza en la vida civil. Sus d\u00edas como el mercenario moralmente flexible Deadpool quedaron atr\u00e1s. Cuando su mundo natal se enfrenta a una amenaza existencial, Wade d`
- **hackstore.mx search deadpool**: HTTP **200** (638 ms, 5994B) · mp4=[] · iframes=[] · hosts=[] · muestra=`{"error":false,"message":"","tcp":false,"time":"0.135s","data":{"posts":[{"_id":145973,"title":"Deadpool 2 (2018)","overview":"El mercenario mutante malhablado Wade Wilson (alias Deadpool), re\u00fane a un equipo de mutantes para proteger a un joven con habilidades sobrenaturales del brutal cyborg Cable, que viaja a tr`

## 4. Proveedores adicionales del repositorio (en vivo)
### Deadpool & Wolverine (movie)
- **fanpelis** (848 ms): hits=**0** (reason=no-match)
- **cuevanas3** (2113 ms): hits=**1** [HLS/Latino → s8.vimeos.neturlset/master.m3u8]
- **allpeliculas** (2055 ms): hits=**2** [HLS/Latino → vimeos.zipurlset/master.m3u8], [HLS/Latino → vimeos.zipurlset/master.m3u8]
- **lamovie** (2027 ms): hits=**2** [HLS/Latino → s8.vimeos.neturlset/master.m3u8], [HLS/Latino → s8.vimeos.neturlset/master.m3u8]
- **hackstore** (2531 ms): hits=**2** [HLS/Latino → s8.vimeos.neturlset/master.m3u8], [HLS/Latino → s8.vimeos.neturlset/master.m3u8]
- **allcalidad** (2356 ms): hits=**2** [HLS/Latino → s8.vimeos.neturlset/master.m3u8], [HLS/Latino → vimeos.zipurlset/master.m3u8]
- **pelisjuanita** (1256 ms): hits=**1** [HLS/Subtitulado → s8.vimeos.neturlset/master.m3u8]
- **videoapi** (545 ms): hits=**1** [HLS/Subtitulado → s8.vimeos.neturlset/master.m3u8]
- **fuegocine** (616 ms): hits=**0** (reason=no-match)
- **animeav1** (1283 ms): hits=**0** (reason=no-match)
- **animeflv** (820 ms): hits=**0** (reason=no-match)
- **otakustv** (880 ms): hits=**0** (reason=no-match)

### Power Rangers 1x1 (series)
- **fanpelis** (507 ms): hits=**0** (reason=no-match)
- **cuevanas3** (1376 ms): hits=**0** (reason=no-match)
- **allpeliculas** (1472 ms): hits=**0** (reason=no-match)
- **lamovie** (3097 ms): hits=**2** [HLS/Latino → p8.vimeos.zipn4hf_n/master.m3u8], [HLS/Latino → p8.vimeos.zipn4hf_n/master.m3u8]
- **hackstore** (1450 ms): hits=**0** (reason=no-match)
- **allcalidad** (1036 ms): hits=**0** (reason=no-match)
- **pelisjuanita** (1466 ms): hits=**1** [HLS/Subtitulado → p8.vimeos.zipn4hf_n/master.m3u8]
- **videoapi** (477 ms): hits=**1** [HLS/Subtitulado → p8.vimeos.zipn4hf_n/master.m3u8]
- **fuegocine** (442 ms): hits=**0** (reason=no-match)
- **animeav1** (1024 ms): hits=**0** (reason=no-match)
- **animeflv** (861 ms): hits=**0** (reason=no-match)
- **otakustv** (915 ms): hits=**0** (reason=no-match)

### Naruto 1x1 (anime)
- **fanpelis** (1035 ms): hits=**1** [HLS/Latino → s11.vimeos.net8i9k_h/master.m3u8]
- **cuevanas3** (1887 ms): hits=**1** [HLS/Latino → s11.vimeos.net8i9k_h/master.m3u8]
- **allpeliculas** (1147 ms): hits=**0** (reason=no-players)
- **lamovie** (2233 ms): hits=**2** [HLS/Latino → s11.vimeos.net8i9k_h/master.m3u8], [HLS/Latino → s11.vimeos.net8i9k_h/master.m3u8]
- **hackstore** (1679 ms): hits=**2** [HLS/Latino → s11.vimeos.net8i9k_h/master.m3u8], [HLS/Latino → s11.vimeos.net8i9k_h/master.m3u8]
- **allcalidad** (529 ms): hits=**0** (reason=no-match)
- **pelisjuanita** (1308 ms): hits=**1** [HLS/Subtitulado → s11.vimeos.net8i9k_h/master.m3u8]
- **videoapi** (236 ms): hits=**0** (reason=no-players)
- **fuegocine** (456 ms): hits=**0** (reason=no-match)
- **animeav1** (2603 ms): hits=**2** [HLS/Latino → player.zilla-networks.com3ffba750add380655e], [HLS/Subtitulado → player.zilla-networks.combff13779e158d7733c]
- **animeflv** (616 ms): hits=**0** (reason=no-match)
- **otakustv** (1045 ms): hits=**1** [HLS/Subtitulado → edge1-frankfurt-sprintcdn.owphbf24.comcwz0_h/master.m3u8]

