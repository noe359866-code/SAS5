# Auditoría y descarte de canales malos

Fecha: 2026-11-28T23:40:27.054Z

## 1. Deportes curados (`liveChannelsSportsSeed.json`)
- Candidatas probadas (HLS completo con segmento): **38**
- Señales deportivas vivas guardadas: **20**
- Señales deportivas caídas descartadas: **17**
  - `ESPN` (iptv-org · barinaslive1.boldmss.com/ESPN/ESPN.isml/ESPN.m3u8): maestra-http-403
  - `ESPN` (iptv-org · bantel-cdn1.iptvperu.tv/btnscrtn/espn-mux/chunks.m3u8): maestra-http-403
  - `ESPN` (iptv-org · lilac19.pontiscloud.com/live/<cred>/index.m3u8): maestra-http-403
  - `ESPN` (fallback · 181.78.211.244/play/a08q/index.m3u8): maestra-timeout
  - `ESPN 2` (iptv-org · barinaslive1.boldmss.com/ESPN_2/ESPN_2.isml/ESPN_2.m3u8): maestra-http-403
  - `ESPN 2` (iptv-org · bantel-cdn1.iptvperu.tv/btnscrtn/espn2-mux/playlist.m3u8): maestra-http-403
  - `ESPN 2` (fallback · 38.211.118.56/play/a0fa/index.m3u8): maestra-timeout
  - `ESPN 3` (iptv-org · barinaslive1.boldmss.com/ESPN_3/ESPN_3.isml/ESPN_3.m3u8): maestra-http-403
  - `ESPN 3` (iptv-org · bantel-cdn1.iptvperu.tv/btnscrtn/espn3-mux/playlist.m3u8): maestra-http-403
  - `ESPN Deportes` (iptv-org · 168.228.44.241/play/a0dz/index.m3u8): maestra-timeout
  - `Fox Sports 1` (fallback · 85.237.89.160/usa-s/FOX-SPORTS-1/index.m3u8): maestra-timeout
  - `Fox Sports 2` (iptv-org · tvsen7.aynascope.net/foxsports2/index.m3u8): maestra-timeout

## 2. Semillas verificadas por segmento HLS

| Semilla | Antes | Después | Descartados | Nota |
|---|---:|---:|---:|---|
| `lib/data/liveChannelsSeed.json` | 3114 | **3082** | **32** | actualizada |
| `lib/data/liveChannelsTvclubSeed.json` | 373 | **369** | **4** | actualizada |
| `lib/data/liveChannelsEntSeed.json` | 70 | **67** | **3** | actualizada |

### Muestra de señales directas descartadas

- `ESPN 5` (170.247.204.9/play/a0cc/index.m3u8) → variante-http-404
- `Canal 5 Del Pueblo (Alcorta / Santa Fe / Argentina)` (stmv4.voxtvhd.com.br/canal5pueblo/canal5pueblo/playlist.m3u8) → segmento-http-404
- `Ciudades del Ocio TV (España)` (cloudvideo.servers10.com/8024/index.m3u8) → segmento-http-404
- `Nosotros Los Guapos` (m3u.tvcluboficial.com/free/ReachBot/Kip/739.m3u8) → segmento-http-404
- `Video KAPC` (stmv2.voxtvhd.com.br/videokapc/videokapc/playlist.m3u8) → segmento-http-404
- `AXN (Brazil)` (170.83.16.50/AXN/index.m3u8) → segmento-http-404
- `Maxc TV` (183.giatvcdn.com/giatvplayout7/giatv-208138/playlist.m3u8) → segmento-http-404
- `Cumbia Mix (Argentina)` (cloud.tvomix.com/CUMBIAMIX/index.m3u8) → segmento-http-404
- `Metropoli Medios TV (Ecuador)` (eu1.servers10.com/8214/index.m3u8) → segmento-http-404
- `J3NEWS TV` (video01.brascast.com/d92ebb4f/d92ebb4f/playlist.m3u8) → segmento-http-404
- `Nosotros Los Guapos` (m3u.tvcluboficial.com/free/ReachBot/Kip/739.m3u8) → segmento-http-404
- `Universal Reality HD` (m3u.tvcluboficial.com/free/ReachBot/Kip/1006.m3u8) → segmento-http-404
- `Univision` (m3u.tvcluboficial.com/free/ReachBot/Kip/1009.m3u8) → segmento-http-404
- `Telefe Internacional` (m3u.tvcluboficial.com/free/ReachBot/Kip/1166.m3u8) → segmento-http-404
- `TL+ Santa Ana` (cdn.40mediagroup.com/live/<cred>/SA_LIVE_hls_enc/master.m3u8) → segmento-http-404
- `TL+ Santa Ana` (cdn.global.elektamedia.com/live/<cred>/SA_LIVE_hls_enc/master.m3u8) → segmento-http-404
- `Canal 5 del Pueblo` (stmv4.voxtvhd.com.br/canal5pueblo/canal5pueblo/playlist.m3u8) → segmento-http-404

## 3. Semillas de `iptvgo.cc` (metadatos + sondeo HTTP de playlists)

- `liveChannelsUnverifiedSeed.json`: 657 → **367** (descartados: **290**)
- `liveChannelsMegaSeed.json`: 11729 → **9661** (descartados: **2068**)
- URLs únicas de `iptvgo.cc` tras limpieza estática: **11731**
- Canarios vivos detectados: **3** · concurrencia calibrada: **44**
- URLs sondeadas por HTTP: **3073** (vivas: **1005** · muertas descartadas: **2068** · no sondeadas: 8658)
- Nota de sondeo HTTP: rate-limit-panel (canarios dejaron de responder; se conservan los restantes)

### Desglose de motivos de descarte (`iptvgo.cc`)

- **iptvgo-timeout**: 2021
- **iptvgo-http-503**: 47

### Muestra de canales malos descartados (`iptvgo.cc`)

- [EE. UU.] [US] BAYWATCH HD [sTV+] → iptvgo-http-503
- [EE. UU.] [US] AQUÍ Y AHORA FHD [sTV+] → iptvgo-timeout
- [EE. UU.] [US] ANIME ALL DAY HD [sTV+] → iptvgo-timeout
- [Nicaragua] Canal 10 HD → iptvgo-timeout
- [Nicaragua] Canal 2 HD → iptvgo-timeout
- [Nicaragua] Canal 8 HD → iptvgo-timeout
- [Nicaragua] Canal CDN23 HD → iptvgo-timeout
- [Nicaragua] CANAL La Rock 22 HD → iptvgo-timeout
- [Nicaragua] Canal 14 HD → iptvgo-timeout
- [Nicaragua] Canal 20 WTV HD → iptvgo-timeout
- [Nicaragua] Cootel FHD → iptvgo-timeout
- [Nicaragua] Canal Vos TV FHD → iptvgo-timeout
- [Honduras] FM → iptvgo-timeout
- [EE. UU.] [US] 21 JUMP STREET HD [sTV+] → iptvgo-timeout
- [EE. UU.] [US] 60 DAYS IN BY A&E HD [sTV+] → iptvgo-timeout
- [EE. UU.] [US] ALIEN NATION BY DUST FHD [sTV+] → iptvgo-timeout
- [EE. UU.] [US] AMC EN ESPAÑOL HD [sTV+] → iptvgo-timeout
- [EE. UU.] [US] AMERICAN PICKERS by HISTORY FHD [sTV+] → iptvgo-timeout
- [EE. UU.] [US] BARNEY AND FRIENDS FHD [sTV+] → iptvgo-timeout
- [EE. UU.] [US] BET PLUTO TV HD [sTV+] → iptvgo-timeout
- [EE. UU.] [US] BBC KIDS HD [sTV+] → iptvgo-timeout
- [EE. UU.] [US] BLOOMBERG TV+ 4K [sTV+] → iptvgo-timeout
- [EE. UU.] [US] BOB THE BUILDER FHD [sTV+] → iptvgo-timeout
- [EE. UU.] [US] CINEVAULT WESTERNS HD [sTV+] → iptvgo-timeout
- [EE. UU.] [US] CINEVAULT HD [sTV+] → iptvgo-timeout
- [EE. UU.] [US] CARS HD [sTV+] → iptvgo-timeout
- [EE. UU.] [US] DALLAS COWBOYS CHEER HD [sTV+] → iptvgo-timeout
- [EE. UU.] [US] CINEVAULT CLASSICS HD [sTV+] → iptvgo-timeout
- [EE. UU.] [US] DIVORCE COURT HD [sTV+] → iptvgo-timeout
- [EE. UU.] [US] DANCE MOMS by LIFETIME FHD [sTV+] → iptvgo-timeout
- [EE. UU.] [US] DRAMA LIFE HD [sTV+] → iptvgo-timeout
- [EE. UU.] [US] Cine ROMANTICO HD [sTV+] → iptvgo-timeout
- [EE. UU.] [US] FAMILY TIES HD [sTV+] → iptvgo-timeout
- [EE. UU.] [US] FEAR ZONE FHD [sTV+] → iptvgo-timeout
- [EE. UU.] [US] DRAFTKINGS NETWORK FHD [sTV+] → iptvgo-timeout

Duración total de la auditoría: **454.3 s**
