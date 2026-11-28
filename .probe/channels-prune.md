# Auditoría y descarte de canales malos

Fecha: 2026-11-28T22:35:56.947Z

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
| `lib/data/liveChannelsSeed.json` | 1320 | **1302** | **18** | actualizada |
| `lib/data/liveChannelsTvclubSeed.json` | 374 | **372** | **2** | actualizada |
| `lib/data/liveChannelsEntSeed.json` | 19 | **18** | **1** | actualizada |

### Muestra de señales directas descartadas

- `Venus Media` (tigocloud.desdeparaguay.net/venusmedia/venusmedia/playlist.m3u8) → adulto
- `Telpin TV Pinamar` (mistserver.telpin.com.ar/hls/telpinlive/main_stream.m3u8) → segmento-http-404
- `América` (m3u.tvcluboficial.com/free/ReachBot/Kip/1068.m3u8) → segmento-http-200
- `Canal Pulpo TV` (vs20.live.opencaster.com/canalpulpotv_bdeee6e2/index.m3u8) → maestra-http-403
- `Disney Channel Latin America Panregional HD` (45.134.141.161/ARG/Disney_Channel/index.m3u8) → segmento-http-404
- `TIV Television` (videohd.live/8008/8008.m3u8) → segmento-http-404
- `Agricultura TV` (redirector.rudo.video/hls-video/ey6283je82983je9823je8jowowiekldk9838274/921t) → segmento-http-404
- `Bio Bio TV` (redirector.rudo.video/hls-video/339f69c6122f6d8f4574732c235f09b7683e31a5/bbtv) → segmento-http-404
- `Canal Chilote` (videostream.chileservidores.com/chiloe2/index.m3u8) → maestra-http-404
- `Panche Television` (vs20.live.opencaster.com/panche_3c70d368/index.m3u8) → maestra-http-403
- `Universal Comedy HD` (m3u.tvcluboficial.com/free/ReachBot/Kip/992.m3u8) → segmento-http-404
- `América` (m3u.tvcluboficial.com/free/ReachBot/Kip/1068.m3u8) → segmento-http-200
- `Totalmusic` (cdn.global.elektamedia.com/live/<cred>/SA_LIVE_hls_enc/master.m3u8) → segmento-http-404

## 3. Semillas de `iptvgo.cc` (metadatos + sondeo HTTP de playlists)

- `liveChannelsUnverifiedSeed.json`: 657 → **377** (descartados: **280**)
- `liveChannelsMegaSeed.json`: 11689 → **5982** (descartados: **5707**)
- URLs únicas de `iptvgo.cc` tras limpieza estática: **11691**
- Canarios vivos detectados: **3** · concurrencia calibrada: **56**
- URLs sondeadas por HTTP: **9446** (vivas: **3739** · muertas descartadas: **5707** · no sondeadas: 2245)
- Nota de sondeo HTTP: presupuesto-tiempo (540 s)

### Desglose de motivos de descarte (`iptvgo.cc`)

- **iptvgo-timeout**: 5314
- **iptvgo-http-503**: 393

### Muestra de canales malos descartados (`iptvgo.cc`)

- [EE. UU.] [US] AQUÍ Y AHORA FHD [sTV+] → iptvgo-http-503
- [EE. UU.] [US] AMC EN ESPAÑOL HD [sTV+] → iptvgo-http-503
- [EE. UU.] [US] BLOOMBERG TV+ 4K [sTV+] → iptvgo-http-503
- [EE. UU.] [US] BABY EINSTEIN HD [sTV+] → iptvgo-http-503
- [EE. UU.] [US] BATTERYPOP HD [sTV+] → iptvgo-http-503
- [EE. UU.] [US] BBC FOOD HD [sTV+] → iptvgo-http-503
- [EE. UU.] [US] BON APPÉTIT FHD [sTV+] → iptvgo-http-503
- [EE. UU.] [US] BBC KIDS HD [sTV+] → iptvgo-http-503
- [EE. UU.] [US] BILLIARD TV FHD [sTV+] → iptvgo-http-503
- [EE. UU.] [US] ANIME ALL DAY HD [sTV+] → iptvgo-timeout
- [EE. UU.] [US] CARS HD [sTV+] → iptvgo-timeout
- [EE. UU.] [US] BET PLUTO TV HD [sTV+] → iptvgo-timeout
- [EE. UU.] [US] BOB THE BUILDER FHD [sTV+] → iptvgo-timeout
- [EE. UU.] [US] Cine DE ORO FHD [sTV+] → iptvgo-timeout
- [EE. UU.] [US] CINEVAULT WESTERNS HD [sTV+] → iptvgo-timeout
- [Nicaragua] Canal 10 HD → iptvgo-timeout
- [Nicaragua] Canal 2 HD → iptvgo-timeout
- [Nicaragua] Canal 8 HD → iptvgo-timeout
- [Nicaragua] Canal CDN23 HD → iptvgo-timeout
- [Nicaragua] CANAL La Rock 22 HD → iptvgo-timeout
- [Nicaragua] Canal 14 HD → iptvgo-timeout
- [Nicaragua] Canal 20 WTV HD → iptvgo-timeout
- [Nicaragua] Cootel FHD → iptvgo-timeout
- [Nicaragua] Canal Vos TV FHD → iptvgo-timeout
- [EE. UU.] [US] CINEVAULT CLASSICS HD [sTV+] → iptvgo-timeout
- [EE. UU.] [US] CINEVAULT HD [sTV+] → iptvgo-timeout
- [EE. UU.] [US] DIVORCE COURT HD [sTV+] → iptvgo-timeout
- [EE. UU.] [US] DALLAS COWBOYS CHEER HD [sTV+] → iptvgo-timeout
- [Honduras] FM → iptvgo-timeout
- [EE. UU.] [US] DRAMA LIFE HD [sTV+] → iptvgo-timeout
- [EE. UU.] [US] FAMILY TIES HD [sTV+] → iptvgo-timeout
- [EE. UU.] [US] FIREMAN SAM HD [sTV+] → iptvgo-timeout
- [EE. UU.] [US] CBS SPORTS HQ FHD [sTV+] → iptvgo-timeout
- [EE. UU.] [US] FEAR ZONE FHD [sTV+] → iptvgo-timeout
- [EE. UU.] [US] ELECTRIC NOW FHD [sTV+] → iptvgo-timeout

Duración total de la auditoría: **630.0 s**
