# Sonda E2E en vivo: Worker v2.3.0 + SpinFlix (`spinoff.link/pelis/`)
Fecha: 2026-11-29T02:03:59.417Z

## 1. `/manifest.json`
- HTTP **200** (16 ms) · version=`2.3.0` · types=`["movie","series","tv"]` · catalogs=**41**

## 2. Catálogos en vivo (`Películas`, `Series`, `Anime`)
- `/catalog/movie/spfx_peliculas.json` → HTTP **200** (674 ms) · metas=**24** · primero=`Espías a escondidas` (`spfx:pelicula:espias-a-escondidas-2019`)
- `/catalog/series/spfx_series.json` → HTTP **200** (468 ms) · metas=**24** · primero=`Power Rangers` (`spfx:serie:power-rangers-1993`)
- `/catalog/series/spfx_animes.json` → HTTP **200** (999 ms) · metas=**24** · primero=`Dragon Ball Super: Beerus` (`spfx:anime:dragon-ball-super-beerus-2026`)

## 3. Ficha `/meta/series/spfx:serie:power-rangers-1993.json`
- HTTP **200** (737 ms) · name=`Power Rangers` · episodios=**60** · primero=`spfx:serie:power-rangers-1993:1:1`

## 4. Resolución de `/stream` en vivo (Películas, Series y Anime)
- **Serie directa (Power Rangers 1x1)** (`/stream/series/spfx:serie:power-rangers-1993:1:1.json`): HTTP **200** (3263 ms) · streams=**1** · `SpinFlix · Lat` · `https://p8.vimeos.zip/hls2/02/00015/4ogasa29n4hf_n/master.m3u8?<firmado>`
- **Serie vía Cinemeta IMDb (tt0106064:1:1 → Power Rangers)** (`/stream/series/tt0106064:1:1.json`): HTTP **200** (3214 ms) · streams=**1** · `SpinFlix · Lat` · `https://p8.vimeos.zip/hls2/02/00015/4ogasa29n4hf_n/master.m3u8?<firmado>`
- **Película vía Cinemeta IMDb (tt6263850 → Deadpool & Wolverine)** (`/stream/movie/tt6263850.json`): HTTP **200** (2297 ms) · streams=**1** · `SpinFlix · Lat` · `https://s8.vimeos.net/hls2/02/00008/tmbjqufb955w_,n,h,.urlset/master.m3u8?<firmado>`
- **Anime directo (Boruto 1x1)** (`/stream/series/spfx:anime:boruto-naruto-next-generations-2017:1:1.json`): HTTP **200** (9002 ms) · streams=**0** · SIN STREAMS
- **Anime vía Kitsu (kitsu:13569:1 → Boruto 1x1)** (`/stream/series/kitsu:13569:1.json`): HTTP **200** (1320 ms) · streams=**0** · SIN STREAMS

ADVERTENCIA: 2 caso(s) sin streams.
