# Auditoría y descarte de canales malos

Fecha: 2026-11-30T22:00:43.791Z

## 1. Deportes curados (`liveChannelsSportsSeed.json`)
- Candidatas probadas (HLS completo con segmento): **37**
- Señales deportivas vivas guardadas: **19**
- Señales deportivas caídas descartadas: **17**
  - `ESPN` (iptv-org · 360tv-live1.boldmss.com/ESPN/ESPN.isml/ESPN.m3u8): maestra-http-403
  - `ESPN` (iptv-org · bantel-cdn1.iptvperu.tv/btnscrtn/espn-mux/chunks.m3u8): maestra-http-403
  - `ESPN` (iptv-org · lilac19.pontiscloud.com/live/<cred>/index.m3u8): maestra-http-403
  - `ESPN` (fallback · 181.78.211.244/play/a08q/index.m3u8): maestra-timeout
  - `ESPN 2` (iptv-org · bantel-cdn1.iptvperu.tv/btnscrtn/espn2-mux/playlist.m3u8): maestra-http-403
  - `ESPN 2` (fallback · 38.211.118.56/play/a0fa/index.m3u8): maestra-timeout
  - `ESPN 3` (iptv-org · 360tv-live1.boldmss.com/ESPN_3/ESPN_3.isml/ESPN_3.m3u8): maestra-http-403
  - `ESPN 3` (iptv-org · bantel-cdn1.iptvperu.tv/btnscrtn/espn3-mux/playlist.m3u8): maestra-http-403
  - `ESPN Deportes` (iptv-org · 168.228.44.241/play/a0dz/index.m3u8): maestra-timeout
  - `Fox Sports 1` (fallback · 85.237.89.160/usa-s/FOX-SPORTS-1/index.m3u8): maestra-timeout
  - `Fox Sports 2` (iptv-org · tvsen7.aynascope.net/foxsports2/index.m3u8): maestra-timeout
  - `Fox Deportes` (fallback · live-manifest.production-public.tubi.io/live/d906efca-1302-4e29-b0d9-9a1d7a305d69/playlist.m3u): maestra-http-404

## 2. Semillas verificadas por segmento HLS

| Semilla | Antes | Después | Descartados | Nota |
|---|---:|---:|---:|---|
| `lib/data/liveChannelsSeed.json` | 3182 | **3162** | **20** | actualizada |
| `lib/data/liveChannelsTvclubSeed.json` | 364 | **363** | **1** | actualizada |
| `lib/data/liveChannelsEntSeed.json` | 69 | **63** | **6** | actualizada |

### Muestra de señales directas descartadas

- `UFC (EE.UU.) [EN][Opc.3]` (45.185.163.75/play/a0hs/index.m3u8) → maestra-http-404
- `Magic TV` (kiiroilabs.ddns.net/magickids/stream/stream.m3u8) → segmento-http-404
- `Millenium 109 FM` (videoserver.tmcreativos.com/nqvnhujhrx/nqvnhujhrx.m3u8) → segmento-http-404
- `Radio Zona 90.3` (live.tvcontrolcp.com/radiozona/index.m3u8) → segmento-http-404
- `El Centro TV` (v1.tustreaming.cl/diarioelcentrotv/index.m3u8) → segmento-http-404
- `Sicardi TV La Plata (Buenos Aires)` (vivo.solumedia.com/sicarditv/sicarditv.m3u8) → segmento-http-404
- `TCM 10 HD` (live.tcm10.com.br/tcm10hd/stream.m3u8) → segmento-http-404
- `Canal TV Radio Maya TGBA` (s.emisoras.tv/radiomaya/index.m3u8) → segmento-http-404
- `Gospel Cartoon` (stmv1.srvif.com/gospelcartoon/gospelcartoon/playlist.m3u8) → segmento-http-404
- `Galicia TV` (crtvg-europa.flumotion.cloud/playlist_dvr.m3u8) → segmento-http-404
- `VH 1` (m3u.tvcluboficial.com/free/ReachBot/Kip/1016.m3u8) → segmento-http-404
- `ENT Life` (cdn.global.elektamedia.com/live/<cred>/SA_LIVE_hls_enc/master.m3u8) → segmento-http-404
- `ENT Extreme` (cdn.40mediagroup.com/live/<cred>/SA_LIVE_hls_enc/master.m3u8) → segmento-http-404
- `ENT Extreme` (cdn.global.elektamedia.com/live/<cred>/SA_LIVE_hls_enc/master.m3u8) → segmento-http-404
- `Totalmusic Concerts` (cdn.40mediagroup.com/live/<cred>/SA_LIVE_hls_enc/master.m3u8) → segmento-http-404
- `Totalmusic Concerts` (cdn.global.elektamedia.com/live/<cred>/SA_LIVE_hls_enc/master.m3u8) → segmento-http-404
- `Magic Kids` (kiiroilabs.ddns.net/magickids/stream/stream.m3u8) → segmento-http-404

## 3. Semillas de `iptvgo.cc` (metadatos + sondeo HTTP de playlists)

- `liveChannelsUnverifiedSeed.json`: 657 → **336** (descartados: **321**)
- `liveChannelsMegaSeed.json`: 10658 → **9114** (descartados: **1544**)
- URLs únicas de `iptvgo.cc` tras limpieza estática: **10668**
- Canarios vivos detectados: **3** · concurrencia calibrada: **9**
- URLs sondeadas por HTTP: **2526** (vivas: **975** · muertas descartadas: **1551** · no sondeadas: 8142)
- Nota de sondeo HTTP: presupuesto-tiempo (780 s)

### Desglose de motivos de descarte (`iptvgo.cc`)

- **iptvgo-timeout**: 1551

### Muestra de canales malos descartados (`iptvgo.cc`)

- [Nicaragua] Canal 10 HD → iptvgo-timeout
- [Nicaragua] Canal 8 HD → iptvgo-timeout
- [Nicaragua] Canal CDN23 HD → iptvgo-timeout
- [Nicaragua] Canal 13 HD → iptvgo-timeout
- [Nicaragua] CANAL La Rock 22 HD → iptvgo-timeout
- [entretenimiento] #3 Colorado vs #2 Baylor (Third Round) @ Dec 1 2:00 AM :Disney+ SE 09 → iptvgo-timeout
- [México] @prende → iptvgo-timeout
- [Nicaragua] Canal 14 HD → iptvgo-timeout
- [Nicaragua] Canal 20 WTV HD → iptvgo-timeout
- [EE. UU.] #3 Colorado vs #2 Baylor (Third Round) @ Nov 30 8:00 PM :Disney+ USA 42 → iptvgo-timeout
- [Nicaragua] Cootel FHD → iptvgo-timeout
- [EE. UU.] #3 Duke vs #2 Virginia (Third Round) @ Nov 30 4:00 PM :Disney+ USA 11 → iptvgo-timeout
- [Nicaragua] Canal Vos TV FHD → iptvgo-timeout
- [Honduras] FM → iptvgo-timeout
- [entretenimiento] #3 Texas Tech vs #2 Wake Forest (Third Round) @ Dec 1 12:00 AM :Disney+ SE 03 → iptvgo-timeout
- [EE. UU.] #4 Kansas vs #1 Michigan State (Third Round) @ Nov 30 6:00 PM :Disney+ USA 24 → iptvgo-timeout
- [EE. UU.] #3 Texas vs Texas A&M @ Nov 30 4:00 AM :Disney+ USA 03 → iptvgo-timeout
- [EE. UU.] #4 Notre Dame vs Syracuse @ Nov 30 3:00 AM :Disney+ USA 01 → iptvgo-timeout
- [EE. UU.] #4 Purdue vs #1 Ohio State (Third Round) @ Nov 30 6:00 PM :Disney+ USA 15 → iptvgo-timeout
- [entretenimiento] #4 Purdue vs #1 Ohio State (Third Round) @ Dec 1 12:00 AM :Disney+ SE 04 → iptvgo-timeout
- [entretenimiento] #5 Florida State vs #1 Vanderbilt (Third Round) @ Dec 1 1:00 AM :Disney+ SE 08 → iptvgo-timeout
- [EE. UU.] #5 Stanford vs #1 North Carolina (Third Round) @ Nov 30 6:00 PM :Disney+ USA 23 → iptvgo-timeout
- [entretenimiento] #5 Stanford vs #1 North Carolina (Third Round) @ Dec 1 12:00 AM :Disney+ SE 06 → iptvgo-timeout
- [EE. UU.] #3 Texas Tech vs #2 Wake Forest (Third Round) @ Nov 30 6:00 PM :Disney+ USA 19 → iptvgo-timeout
- [EE. UU.] #5 Tennessee vs Vanderbilt @ Nov 30 4:00 AM :Disney+ USA 02 → iptvgo-timeout
- [EE. UU.] #5 Washington vs #1 Indiana (Third Round) @ Nov 30 7:00 PM :Disney+ USA 30 → iptvgo-timeout
- [entretenimiento] #4 Kansas vs #1 Michigan State (Third Round) @ Dec 1 12:00 AM :Disney+ SE 05 → iptvgo-timeout
- [entretenimiento] #6 Utah State vs #2 Notre Dame (Third Round) @ Dec 1 12:00 AM :Disney+ SE 07 → iptvgo-timeout
- [EE. UU.] #6 Utah State vs #2 Notre Dame (Third Round) @ Nov 30 6:00 PM :Disney+ USA 17 → iptvgo-timeout
- [EE. UU.] #5 Florida State vs #1 Vanderbilt (Third Round) @ Nov 30 7:00 PM :Disney+ USA 29 → iptvgo-timeout
- [EE. UU.] 25m Champs Day 1 AM @ Nov 30 21:00 PM :Peacock Event 04 → iptvgo-timeout
- [Chile] 24 Horas (HD) → iptvgo-timeout
- [Honduras] 29 Teleceiba → iptvgo-timeout
- [Puerto Rico] 3ABN → iptvgo-timeout
- [Puerto Rico] 3ABN Caribbean → iptvgo-timeout

Duración total de la auditoría: **920.2 s**
