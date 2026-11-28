# Auditoría y descarte de canales malos

Fecha: 2026-11-28T22:18:10.676Z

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
| `lib/data/liveChannelsSeed.json` | 1316 | **1296** | **20** | actualizada |
| `lib/data/liveChannelsTvclubSeed.json` | 370 | **368** | **2** | actualizada |
| `lib/data/liveChannelsEntSeed.json` | 22 | **21** | **1** | actualizada |

### Muestra de señales directas descartadas

- `H2` (m3u.tvcluboficial.com/free/ReachBot/Kip/509.m3u8) → nombre-invalido
- `A24` (m3u.tvcluboficial.com/free/ReachBot/Kip/1163.m3u8) → nombre-invalido
- `13C` (origin.dpsgo.com/ssai/event/GI-9cp_bT8KcerLpZwkuhw/master.m3u8) → nombre-invalido
- `13T` (origin.dpsgo.com/ssai/event/f4TrySe8SoiGF8Lu3EIq1g/master.m3u8) → nombre-invalido
- `A24 Paraguay` (a24-live.argosworkspace.com/a24/index.m3u8) → nombre-invalido
- `E40` (copacotf.desdeparaguay.net/e40tv/e40tv_py_alta/playlist.m3u8?…) → nombre-invalido
- `Venus Media` (tigocloud.desdeparaguay.net/venusmedia/venusmedia/playlist.m3u8) → adulto
- `Xtrema TV Cna Deportes 2` (stmv6.voxtvhd.com.br/cnardeportes/cnardeportes/playlist.m3u8) → segmento-http-404
- `Canal VM Latino` (59ef525c24caa.streamlock.net/vmtv/vmlatino/playlist.m3u8) → variante-http-404
- `Canal 7 TeleValencia` (play.cdn.enetres.net/9E9557EFCEBB43A89CEC8FBD3C500247022/028/playlist.m3u8) → maestra-http-401
- `Golf Channel HD` (m3u.tvcluboficial.com/free/ReachBot/Kip/504.m3u8) → segmento-http-404
- `Universal Comedy HD` (m3u.tvcluboficial.com/free/ReachBot/Kip/992.m3u8) → segmento-http-404
- `Totalmusic 80s` (cdn.40mediagroup.com/live/<cred>/SA_LIVE_hls_enc/master.m3u8) → segmento-http-404

## 3. Semillas de `iptvgo.cc` (metadatos + sondeo HTTP de playlists)

- `liveChannelsUnverifiedSeed.json`: 657 → **500** (descartados: **157**)
- `liveChannelsMegaSeed.json`: 11548 → **11231** (descartados: **317**)
- URLs únicas de `iptvgo.cc` tras limpieza estática: **11550**
- Canarios vivos detectados: **3** · concurrencia calibrada: **18**
- URLs sondeadas por HTTP: **1280** (vivas: **963** · muertas descartadas: **317** · no sondeadas: 10270)
- Nota de sondeo HTTP: presupuesto-tiempo (360 s)

### Desglose de motivos de descarte (`iptvgo.cc`)

- **iptvgo-timeout**: 317

### Muestra de canales malos descartados (`iptvgo.cc`)

- [Nicaragua] Canal 10 HD → iptvgo-timeout
- [Nicaragua] Canal Vos TV FHD → iptvgo-timeout
- [EE. UU.] [US] ALONE BY HISTORY FHD [sTV+] → iptvgo-timeout
- [EE. UU.] [US] AMC EN ESPAÑOL HD [sTV+] → iptvgo-timeout
- [EE. UU.] [US] ANIME ALL DAY HD [sTV+] → iptvgo-timeout
- [EE. UU.] [US] AQUÍ Y AHORA FHD [sTV+] → iptvgo-timeout
- [EE. UU.] [US] BBC KIDS HD [sTV+] → iptvgo-timeout
- [EE. UU.] [US] BET PLUTO TV HD [sTV+] → iptvgo-timeout
- [EE. UU.] [US] BLOOMBERG TV+ 4K [sTV+] → iptvgo-timeout
- [EE. UU.] [US] BOB THE BUILDER FHD [sTV+] → iptvgo-timeout
- [EE. UU.] [US] BRING IT! FHD [sTV+] → iptvgo-timeout
- [EE. UU.] [US] CARS HD [sTV+] → iptvgo-timeout
- [EE. UU.] [US] Cine DE ORO FHD [sTV+] → iptvgo-timeout
- [EE. UU.] [US] CINEVAULT CLASSICS HD [sTV+] → iptvgo-timeout
- [EE. UU.] [US] CINEVAULT HD [sTV+] → iptvgo-timeout
- [EE. UU.] [US] CINEVAULT WESTERNS HD [sTV+] → iptvgo-timeout
- [EE. UU.] [US] CRIMES CULTS KILLERS by A&E FHD [sTV+] → iptvgo-timeout
- [EE. UU.] [US] DALLAS COWBOYS CHEER HD [sTV+] → iptvgo-timeout
- [EE. UU.] [US] DIVORCE COURT HD [sTV+] → iptvgo-timeout
- [EE. UU.] [US] DRAMA LIFE HD [sTV+] → iptvgo-timeout
- [EE. UU.] [US] ELECTRIC NOW FHD [sTV+] → iptvgo-timeout
- [EE. UU.] [US] FAMILY TIES HD [sTV+] → iptvgo-timeout
- [EE. UU.] [US] FEAR ZONE FHD [sTV+] → iptvgo-timeout
- [EE. UU.] [US] FIREMAN SAM HD [sTV+] → iptvgo-timeout
- [EE. UU.] [US] Holiday MOVIE FAVORITES BY LIFETIME FHD [sTV+] → iptvgo-timeout
- [EE. UU.] [US] JUST FOR LAUGHS GAGS HD [sTV+] → iptvgo-timeout
- [EE. UU.] [US] KIDOODLE.TV HD [sTV+] → iptvgo-timeout
- [EE. UU.] [US] LOVE & HIP HOP HD [sTV+] → iptvgo-timeout
- [EE. UU.] [US] MILLION DOLLAR LISTING HD [sTV+] → iptvgo-timeout
- [EE. UU.] [US] MTV PLUTO TV HD [sTV+] → iptvgo-timeout
- [Puerto Rico] 99 Music FM → iptvgo-timeout
- [Puerto Rico] A&E LA → iptvgo-timeout
- [Chile] ADN Radio (UHD) → iptvgo-timeout
- [Puerto Rico] Animal Planet Latin → iptvgo-timeout
- [México] Bandamax → iptvgo-timeout

Duración total de la auditoría: **440.7 s**
