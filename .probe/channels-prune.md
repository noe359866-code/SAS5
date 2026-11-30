# Auditoría y descarte de canales malos

Fecha: 2026-11-30T20:33:18.774Z

## 1. Deportes curados (`liveChannelsSportsSeed.json`)
- Candidatas probadas (HLS completo con segmento): **37**
- Señales deportivas vivas guardadas: **21**
- Señales deportivas caídas descartadas: **15**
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
  - `TNT Sports` (iptv-org · 181.78.79.131/play/a0mo): maestra-timeout

## 2. Semillas verificadas por segmento HLS

| Semilla | Antes | Después | Descartados | Nota |
|---|---:|---:|---:|---|
| `lib/data/liveChannelsSeed.json` | 3152 | **3126** | **26** | actualizada |
| `lib/data/liveChannelsTvclubSeed.json` | 364 | **357** | **7** | actualizada |
| `lib/data/liveChannelsEntSeed.json` | 69 | **69** | **0** | actualizada |

### Muestra de señales directas descartadas

- `Gen TV` (srv3.zcast.com.br/gentv/gentv/playlist.m3u8) → segmento-http-404
- `rumba TV cine` (tv.sistemasandinos.org/rumbatv/video.m3u8) → segmento-http-404
- `Disney Channel` (m3u.tvcluboficial.com/free/ReachBot/Kip/280.m3u8) → segmento-http-404
- `Los Pingüinos de Madagascar` (m3u.tvcluboficial.com/free/ReachBot/Kip/626.m3u8) → segmento-http-404
- `Radio Conexion Web TV` (tuvideoonline.com.ar/live/radioconexionlive.m3u8) → segmento-http-404
- `Radio Fantástica 98.9 FM (Ecuador)` (190.107.232.9/livestream/stream.m3u8) → segmento-http-404
- `Bio Bio TV` (jireh-7-hls-video-us-isp.dps.live/hls-video/339f69c6122f6d8f4574732c235f09b7683e31a5/bbtv) → segmento-http-404
- `MVS Noticias` (stream-252390.castr.net/6900191ab6167d6d573a18ae/live_5b7e7bb0b6bf11f09ec4b3e7e) → segmento-http-404
- `TV Estrella` (s.emisoras.tv/tve/index.m3u8) → segmento-http-404
- `Canal 7 TeleValencia (Valencia)` (play.cdn.enetres.net/9E9557EFCEBB43A89CEC8FBD3C500247022/028/playlist.m3u8) → maestra-http-401
- `Az Clic` (m3u.tvcluboficial.com/free/ReachBot/Kip/64.m3u8) → segmento-http-404
- `beIN Sports` (m3u.tvcluboficial.com/free/ReachBot/Kip/88.m3u8) → segmento-http-404
- `CNNen Espanol` (m3u.tvcluboficial.com/free/ReachBot/Kip/208.m3u8) → segmento-http-404
- `Disney Channel` (m3u.tvcluboficial.com/free/ReachBot/Kip/280.m3u8) → segmento-http-404
- `Los Pingüinos de Madagascar` (m3u.tvcluboficial.com/free/ReachBot/Kip/626.m3u8) → segmento-http-404
- `Studio Universal HD` (m3u.tvcluboficial.com/free/ReachBot/Kip/848.m3u8) → segmento-http-404
- `Univision Tlnovelas` (m3u.tvcluboficial.com/free/ReachBot/Kip/1013.m3u8) → segmento-http-404

## 3. Semillas de `iptvgo.cc` (metadatos + sondeo HTTP de playlists)

- `liveChannelsUnverifiedSeed.json`: 657 → **297** (descartados: **360**)
- `liveChannelsMegaSeed.json`: 10658 → **9625** (descartados: **1033**)
- URLs únicas de `iptvgo.cc` tras limpieza estática: **10668**
- Canarios vivos detectados: **3** · concurrencia calibrada: **6**
- URLs sondeadas por HTTP: **1685** (vivas: **644** · muertas descartadas: **1041** · no sondeadas: 8983)
- Nota de sondeo HTTP: presupuesto-tiempo (780 s)

### Desglose de motivos de descarte (`iptvgo.cc`)

- **iptvgo-timeout**: 1041

### Muestra de canales malos descartados (`iptvgo.cc`)

- [Nicaragua] Canal 10 HD → iptvgo-timeout
- [Nicaragua] Canal 8 HD → iptvgo-timeout
- [Nicaragua] Canal CDN23 HD → iptvgo-timeout
- [Nicaragua] Canal 12 HD → iptvgo-timeout
- [Nicaragua] CANAL La Rock 22 HD → iptvgo-timeout
- [Nicaragua] Canal 14 HD → iptvgo-timeout
- [Nicaragua] Canal 20 WTV HD → iptvgo-timeout
- [entretenimiento] #3 Colorado vs #2 Baylor (Third Round) @ Dec 1 2:00 AM :Disney+ SE 09 → iptvgo-timeout
- [Nicaragua] Cootel FHD → iptvgo-timeout
- [Nicaragua] Canal Vos TV FHD → iptvgo-timeout
- [EE. UU.] #3 Colorado vs #2 Baylor (Third Round) @ Nov 30 8:00 PM :Disney+ USA 42 → iptvgo-timeout
- [Honduras] FM → iptvgo-timeout
- [México] @prende → iptvgo-timeout
- [entretenimiento] #3 Duke vs #2 Virginia (Third Round) @ Nov 30 10:00 PM :Disney+ SE 02 → iptvgo-timeout
- [EE. UU.] #3 Duke vs #2 Virginia (Third Round) @ Nov 30 4:00 PM :Disney+ USA 11 → iptvgo-timeout
- [EE. UU.] #3 Texas vs Texas A&M @ Nov 30 4:00 AM :Disney+ USA 03 → iptvgo-timeout
- [entretenimiento] #3 Texas Tech vs #2 Wake Forest (Third Round) @ Dec 1 12:00 AM :Disney+ SE 03 → iptvgo-timeout
- [entretenimiento] #4 Kansas vs #1 Michigan State (Third Round) @ Dec 1 12:00 AM :Disney+ SE 05 → iptvgo-timeout
- [EE. UU.] #4 Kansas vs #1 Michigan State (Third Round) @ Nov 30 6:00 PM :Disney+ USA 24 → iptvgo-timeout
- [EE. UU.] #3 Texas Tech vs #2 Wake Forest (Third Round) @ Nov 30 6:00 PM :Disney+ USA 19 → iptvgo-timeout
- [entretenimiento] #5 Florida State vs #1 Vanderbilt (Third Round) @ Dec 1 1:00 AM :Disney+ SE 08 → iptvgo-timeout
- [EE. UU.] #5 Florida State vs #1 Vanderbilt (Third Round) @ Nov 30 7:00 PM :Disney+ USA 29 → iptvgo-timeout
- [entretenimiento] #4 Purdue vs #1 Ohio State (Third Round) @ Dec 1 12:00 AM :Disney+ SE 04 → iptvgo-timeout
- [entretenimiento] #5 Stanford vs #1 North Carolina (Third Round) @ Dec 1 12:00 AM :Disney+ SE 06 → iptvgo-timeout
- [EE. UU.] #4 Purdue vs #1 Ohio State (Third Round) @ Nov 30 6:00 PM :Disney+ USA 15 → iptvgo-timeout
- [EE. UU.] #4 Notre Dame vs Syracuse @ Nov 30 3:00 AM :Disney+ USA 01 → iptvgo-timeout
- [EE. UU.] #5 Stanford vs #1 North Carolina (Third Round) @ Nov 30 6:00 PM :Disney+ USA 23 → iptvgo-timeout
- [entretenimiento] #6 Utah State vs #2 Notre Dame (Third Round) @ Dec 1 12:00 AM :Disney+ SE 07 → iptvgo-timeout
- [EE. UU.] #6 Utah State vs #2 Notre Dame (Third Round) @ Nov 30 6:00 PM :Disney+ USA 17 → iptvgo-timeout
- [EE. UU.] #5 Washington vs #1 Indiana (Third Round) @ Nov 30 7:00 PM :Disney+ USA 30 → iptvgo-timeout
- [EE. UU.] 25m Champs Day 1 AM @ Nov 30 21:00 PM :Peacock Event 04 → iptvgo-timeout
- [Chile] 24 Horas (HD) → iptvgo-timeout
- [EE. UU.] 24 Hour Free Movies FHD ▪PLEx▪ → iptvgo-timeout
- [Honduras] 29 Teleceiba → iptvgo-timeout
- [Puerto Rico] 3ABN → iptvgo-timeout

Duración total de la auditoría: **936.6 s**
