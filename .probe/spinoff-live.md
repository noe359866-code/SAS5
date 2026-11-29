# Sonda E2E en vivo: Worker v2.3.0 + SpinFlix (`spinoff.link/pelis/`)
Fecha: 2026-11-29T02:07:45.830Z

## 1. `/manifest.json`
- HTTP **200** (22 ms) · version=`2.3.0` · types=`["movie","series","tv"]` · catalogs=**41**

## 2. Catálogos en vivo (`Películas`, `Series`, `Anime`)
- `/catalog/movie/spfx_peliculas.json` → HTTP **200** (496 ms) · metas=**24** · primero=`Espías a escondidas` (`spfx:pelicula:espias-a-escondidas-2019`)
- `/catalog/series/spfx_series.json` → HTTP **200** (481 ms) · metas=**24** · primero=`Power Rangers` (`spfx:serie:power-rangers-1993`)
- `/catalog/series/spfx_animes.json` → HTTP **200** (417 ms) · metas=**24** · primero=`Dragon Ball Super: Beerus` (`spfx:anime:dragon-ball-super-beerus-2026`)

## 3. Ficha `/meta/series/spfx:serie:power-rangers-1993.json`
- HTTP **200** (699 ms) · name=`Power Rangers` · episodios=**60** · primero=`spfx:serie:power-rangers-1993:1:1`

## 4. Resolución de `/stream` en vivo (Películas, Series y Anime)
- **Serie directa (Power Rangers 1x1)** (`/stream/series/spfx:serie:power-rangers-1993:1:1.json`): HTTP **200** (2784 ms) · streams=**1** · `SpinFlix · Lat` · `https://s12.vimeos.net/hls2/02/00015/4ogasa29n4hf_n/master.m3u8?<firmado>`
- **Serie vía Cinemeta IMDb (tt0106064:1:1 → Power Rangers)** (`/stream/series/tt0106064:1:1.json`): HTTP **200** (2018 ms) · streams=**1** · `SpinFlix · Lat` · `https://s12.vimeos.net/hls2/02/00015/4ogasa29n4hf_n/master.m3u8?<firmado>`
- **Película vía Cinemeta IMDb (tt6263850 → Deadpool & Wolverine)** (`/stream/movie/tt6263850.json`): HTTP **200** (2555 ms) · streams=**1** · `SpinFlix · Lat` · `https://s8.vimeos.net/hls2/02/00008/tmbjqufb955w_,n,h,.urlset/master.m3u8?<firmado>`
- **Anime directo (Boruto 1x1)** (`/stream/series/spfx:anime:boruto-naruto-next-generations-2017:1:1.json`): HTTP **200** (9429 ms) · streams=**1** · `SpinFlix · Japonés + Subtitulado` · `https://s13.vimeos.net/hls2/02/00002/ky1em8h3h8jt_h/master.m3u8?<firmado>`
- **Anime vía Kitsu (kitsu:13051:1 → Boruto 1x1)** (`/stream/series/kitsu:13051:1.json`): HTTP **200** (3155 ms) · streams=**1** · `SpinFlix · Japonés + Subtitulado` · `https://s13.vimeos.net/hls2/02/00002/ky1em8h3h8jt_h/master.m3u8?<firmado>`
