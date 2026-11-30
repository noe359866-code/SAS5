# Auditoría y descarte de canales malos

Fecha: 2026-11-30T20:09:19.518Z

## 1. Deportes curados (`liveChannelsSportsSeed.json`)
- Candidatas probadas (HLS completo con segmento): **37**
- Señales deportivas vivas guardadas: **21**
- Señales deportivas caídas descartadas: **16**
  - `ESPN` (iptv-org · bantel-cdn1.iptvperu.tv/btnscrtn/espn-mux/chunks.m3u8): maestra-http-403
  - `ESPN` (iptv-org · lilac19.pontiscloud.com/live/<cred>/index.m3u8): maestra-http-403
  - `ESPN` (fallback · 181.78.211.244/play/a08q/index.m3u8): maestra-timeout
  - `ESPN 2` (iptv-org · bantel-cdn1.iptvperu.tv/btnscrtn/espn2-mux/playlist.m3u8): maestra-http-403
  - `ESPN 2` (fallback · 38.211.118.56/play/a0fa/index.m3u8): maestra-timeout
  - `ESPN 3` (iptv-org · bantel-cdn1.iptvperu.tv/btnscrtn/espn3-mux/playlist.m3u8): maestra-http-403
  - `ESPN Deportes` (iptv-org · 168.228.44.241/play/a0dz/index.m3u8): maestra-timeout
  - `Fox Sports 1` (fallback · 85.237.89.160/usa-s/FOX-SPORTS-1/index.m3u8): maestra-timeout
  - `Fox Sports 2` (iptv-org · tvsen7.aynascope.net/foxsports2/index.m3u8): maestra-timeout
  - `Fox Deportes` (fallback · live-manifest.production-public.tubi.io/live/d906efca-1302-4e29-b0d9-9a1d7a305d69/playlist.m3u): maestra-http-404
  - `DSports (DGO)` (iptv-org · 38.187.7.252/play/a03d/index.m3u8): maestra-timeout
  - `DAZN` (iptv-org · 45.134.141.161/ARG/Formula_1_HD/index.m3u8): segmento-http-404

## 2. Semillas verificadas por segmento HLS

| Semilla | Antes | Después | Descartados | Nota |
|---|---:|---:|---:|---|
| `lib/data/liveChannelsSeed.json` | 3175 | **3155** | **20** | actualizada |
| `lib/data/liveChannelsTvclubSeed.json` | 363 | **362** | **1** | actualizada |
| `lib/data/liveChannelsEntSeed.json` | 70 | **69** | **1** | actualizada |

### Muestra de señales directas descartadas

- `Dazn F1` (45.134.141.161/ARG/Formula_1_HD/index.m3u8) → segmento-http-404
- `AXN (Brazil)` (170.83.16.50/AXN/index.m3u8) → segmento-http-404
- `Movie Terror` (live-evg13.tv360.bitel.com.pe/bitel/movieterror/playlist.m3u8) → variante-http-404
- `Los Angeles TV Radio` (stmv6.voxtvhd.com.br/losangeles/losangeles/playlist.m3u8) → segmento-http-404
- `RumbaTV HD` (191.97.55.72/play/a0035/index.m3u8) → maestra-http-404
- `Tropi TV (Argentina)` (stmv3.voxtvhd.com.br/tropixtrema/tropixtrema/playlist.m3u8) → segmento-http-404
- `PSN Canal 45.2` (srspsn2.live/live/livestream.m3u8) → segmento-http-404
- `TSi` (181.114.57.246/play/9w2G3HTtuTmrtgPZ/index.m3u8) → segmento-http-404
- `Expresa TV` (5ca9af4645e15.streamlock.net/teleradio/teleradio.smil/playlist.m3u8) → variante-http-404
- `Bio Bio TV` (redirector.rudo.video/hls-video/339f69c6122f6d8f4574732c235f09b7683e31a5/bbtv) → segmento-http-404
- `Universal Reality HD` (m3u.tvcluboficial.com/free/ReachBot/Kip/1006.m3u8) → segmento-http-404
- `Totalmusic 80s` (stream.elektamedia.com/live/<cred>/SA_LIVE_hls_enc/master.m3u8) → segmento-http-404

## 3. Semillas de `iptvgo.cc` (metadatos + sondeo HTTP de playlists)

- `liveChannelsUnverifiedSeed.json`: 657 → **199** (descartados: **458**)
- `liveChannelsMegaSeed.json`: 10658 → **8309** (descartados: **2349**)
- URLs únicas de `iptvgo.cc` tras limpieza estática: **10668**
- Canarios vivos detectados: **2** · concurrencia calibrada: **12**
- URLs sondeadas por HTTP: **3082** (vivas: **724** · muertas descartadas: **2358** · no sondeadas: 7586)
- Nota de sondeo HTTP: presupuesto-tiempo (780 s)

### Desglose de motivos de descarte (`iptvgo.cc`)

- **iptvgo-timeout**: 2358

### Muestra de canales malos descartados (`iptvgo.cc`)

- [Nicaragua] Canal 10 HD → iptvgo-timeout
- [Nicaragua] Canal 2 HD → iptvgo-timeout
- [Nicaragua] Canal 8 HD → iptvgo-timeout
- [Nicaragua] Canal CDN23 HD → iptvgo-timeout
- [Nicaragua] Canal 12 HD → iptvgo-timeout
- [Nicaragua] CANAL La Rock 22 HD → iptvgo-timeout
- [Nicaragua] Canal 14 HD → iptvgo-timeout
- [Nicaragua] Canal 20 WTV HD → iptvgo-timeout
- [EE. UU.] #3 Texas vs Texas A&M @ Nov 30 4:00 AM :Disney+ USA 03 → iptvgo-timeout
- [entretenimiento] #3 Duke vs #2 Virginia (Third Round) @ Nov 30 10:00 PM :Disney+ SE 02 → iptvgo-timeout
- [entretenimiento] #3 Texas Tech vs #2 Wake Forest (Third Round) @ Dec 1 12:00 AM :Disney+ SE 03 → iptvgo-timeout
- [EE. UU.] #3 Colorado vs #2 Baylor (Third Round) @ Nov 30 8:00 PM :Disney+ USA 42 → iptvgo-timeout
- [entretenimiento] #3 Colorado vs #2 Baylor (Third Round) @ Dec 1 2:00 AM :Disney+ SE 09 → iptvgo-timeout
- [EE. UU.] #3 Duke vs #2 Virginia (Third Round) @ Nov 30 4:00 PM :Disney+ USA 11 → iptvgo-timeout
- [México] @prende → iptvgo-timeout
- [EE. UU.] #3 Texas Tech vs #2 Wake Forest (Third Round) @ Nov 30 6:00 PM :Disney+ USA 19 → iptvgo-timeout
- [Nicaragua] Cootel FHD → iptvgo-timeout
- [EE. UU.] #4 Kansas vs #1 Michigan State (Third Round) @ Nov 30 6:00 PM :Disney+ USA 24 → iptvgo-timeout
- [entretenimiento] #4 Purdue vs #1 Ohio State (Third Round) @ Dec 1 12:00 AM :Disney+ SE 04 → iptvgo-timeout
- [entretenimiento] #4 Kansas vs #1 Michigan State (Third Round) @ Dec 1 12:00 AM :Disney+ SE 05 → iptvgo-timeout
- [Nicaragua] Canal Vos TV FHD → iptvgo-timeout
- [EE. UU.] #4 Notre Dame vs Syracuse @ Nov 30 3:00 AM :Disney+ USA 01 → iptvgo-timeout
- [Honduras] FM → iptvgo-timeout
- [EE. UU.] #4 Purdue vs #1 Ohio State (Third Round) @ Nov 30 6:00 PM :Disney+ USA 15 → iptvgo-timeout
- [EE. UU.] #5 Florida State vs #1 Vanderbilt (Third Round) @ Nov 30 7:00 PM :Disney+ USA 29 → iptvgo-timeout
- [entretenimiento] #5 Florida State vs #1 Vanderbilt (Third Round) @ Dec 1 1:00 AM :Disney+ SE 08 → iptvgo-timeout
- [entretenimiento] #5 Stanford vs #1 North Carolina (Third Round) @ Dec 1 12:00 AM :Disney+ SE 06 → iptvgo-timeout
- [EE. UU.] #5 Stanford vs #1 North Carolina (Third Round) @ Nov 30 6:00 PM :Disney+ USA 23 → iptvgo-timeout
- [EE. UU.] #5 Washington vs #1 Indiana (Third Round) @ Nov 30 7:00 PM :Disney+ USA 30 → iptvgo-timeout
- [EE. UU.] #6 Utah State vs #2 Notre Dame (Third Round) @ Nov 30 6:00 PM :Disney+ USA 17 → iptvgo-timeout
- [entretenimiento] #6 Utah State vs #2 Notre Dame (Third Round) @ Dec 1 12:00 AM :Disney+ SE 07 → iptvgo-timeout
- [EE. UU.] 24 Hour Free Movies FHD ▪PLEx▪ → iptvgo-timeout
- [Argentina] 10 TV Neuquén → iptvgo-timeout
- [EE. UU.] 25m Champs Day 1 AM @ Nov 30 21:00 PM :Peacock Event 04 → iptvgo-timeout
- [EE. UU.] 21 Jump Street HD → iptvgo-timeout

Duración total de la auditoría: **963.1 s**
