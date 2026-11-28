# Auditoría y descarte de canales malos

Fecha: 2026-11-28T23:27:44.403Z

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
| `lib/data/liveChannelsSeed.json` | 3238 | **3200** | **38** | actualizada |
| `lib/data/liveChannelsTvclubSeed.json` | 372 | **370** | **2** | actualizada |
| `lib/data/liveChannelsEntSeed.json` | 63 | **61** | **2** | actualizada |

### Muestra de señales directas descartadas

- `DSports` (201.240.104.137/play/dtvmas/index.m3u8) → maestra-http-404
- `DSports 2` (201.240.104.137/play/dtv2/index.m3u8) → maestra-http-404
- `MTV HD` (201.240.104.137/play/mtvm/index.m3u8) → maestra-http-404
- `TNT HD [Opc.2]` (201.240.104.137/play/a088/index.m3u8) → maestra-http-404
- `Warner Channel HD [Opc.2]` (201.240.104.137/play/wch/index.m3u8) → maestra-http-404
- `Tooncast Brazil` (170.83.16.50/TOONCAST/index.m3u8) → segmento-http-404
- `Canal Locomotion - Segunda señal [No 24/7]` (183.giatvcdn.com/giatvplayout7/giatv-210075/playlist.m3u8) → segmento-http-404
- `Canal Metropolitano de Noticias` (stmv5.samcast.com.br/claudio8701/claudio8701/playlist.m3u8) → segmento-http-404
- `Escúchame Radio TV [No 24/7](Nicaragua)` (stmv1.transmissaodigital.com/pedro9800/pedro9800/playlist.m3u8) → segmento-http-404
- `Novo Tempo` (186.219.52.187/novo_tempo/index.m3u8) → segmento-http-404
- `Sony HD` (m3u.tvcluboficial.com/free/ReachBot/Kip/818.m3u8) → segmento-http-404
- `VH 1` (m3u.tvcluboficial.com/free/ReachBot/Kip/1016.m3u8) → segmento-http-404
- `ENT Movies` (cdn.40mediagroup.com/live/<cred>/SA_LIVE_hls_enc/master.m3u8) → segmento-http-404
- `ENT Movies` (stream.elektamedia.com/live/<cred>/SA_LIVE_hls_enc/master.m3u8) → segmento-http-404

## 3. Semillas de `iptvgo.cc` (metadatos + sondeo HTTP de playlists)

- `liveChannelsUnverifiedSeed.json`: 657 → **194** (descartados: **463**)
- `liveChannelsMegaSeed.json`: 11729 → **9985** (descartados: **1744**)
- URLs únicas de `iptvgo.cc` tras limpieza estática: **11731**
- Canarios vivos detectados: **3** · concurrencia calibrada: **96**
- URLs sondeadas por HTTP: **2228** (vivas: **484** · muertas descartadas: **1744** · no sondeadas: 9503)
- Nota de sondeo HTTP: rate-limit-panel (canarios dejaron de responder; se conservan los restantes)

### Desglose de motivos de descarte (`iptvgo.cc`)

- **iptvgo-http-503**: 1069
- **iptvgo-timeout**: 675

### Muestra de canales malos descartados (`iptvgo.cc`)

- [EE. UU.] [US] ALL BABIES CHANNEL HD [sTV+] → iptvgo-http-503
- [EE. UU.] [US] ALL WEDDINGS by WE TV HD [sTV+] → iptvgo-http-503
- [EE. UU.] [US] ANIME ALL DAY HD [sTV+] → iptvgo-http-503
- [EE. UU.] [US] AT HOME WITH FAMILY HANDYMAN HD [sTV+] → iptvgo-http-503
- [EE. UU.] [US] AX MEN by HISTORY FHD [sTV+] → iptvgo-http-503
- [EE. UU.] [US] AMC EN ESPAÑOL HD [sTV+] → iptvgo-http-503
- [EE. UU.] [US] BACKSTAGE FHD [sTV+] → iptvgo-http-503
- [EE. UU.] [US] BRING IT! FHD [sTV+] → iptvgo-http-503
- [EE. UU.] [US] CBS NEWS HD [sTV+] → iptvgo-http-503
- [EE. UU.] [US] BLOOMBERG TV+ 4K [sTV+] → iptvgo-http-503
- [EE. UU.] [US] BRAT TV FHD [sTV+] → iptvgo-http-503
- [EE. UU.] [US] BBC EARTH FHD [sTV+] → iptvgo-http-503
- [EE. UU.] [US] CANELA.TV FHD [sTV+] → iptvgo-http-503
- [EE. UU.] [US] Canal ViX [sTV+] → iptvgo-http-503
- [EE. UU.] [US] BBC HOME & GARDEN HD [sTV+] → iptvgo-http-503
- [EE. UU.] [US] CRIME THRILLHER FHD [sTV+] → iptvgo-http-503
- [EE. UU.] [US] DRAMA LIFE HD [sTV+] → iptvgo-http-503
- [EE. UU.] [US] CRIMES CULTS KILLERS by A&E FHD [sTV+] → iptvgo-http-503
- [EE. UU.] [US] DEAL ZONE BY HISTORY FHD [sTV+] → iptvgo-http-503
- [EE. UU.] [US] CINEVAULT HD [sTV+] → iptvgo-http-503
- [EE. UU.] [US] BON APPÉTIT FHD [sTV+] → iptvgo-http-503
- [EE. UU.] [US] Barbie and Friends HD [sTV+] → iptvgo-http-503
- [EE. UU.] [US] DANGER TV HD [sTV+] → iptvgo-http-503
- [EE. UU.] [US] beIN SPORTS XTRA FHD [sTV+] → iptvgo-http-503
- [EE. UU.] [US] BBC FOOD HD [sTV+] → iptvgo-http-503
- [EE. UU.] [US] COMO DICE EL DICHO FHD [sTV+] → iptvgo-http-503
- [EE. UU.] [US] BET PLUTO TV HD [sTV+] → iptvgo-http-503
- [EE. UU.] [US] DALLAS COWBOYS CHEER HD [sTV+] → iptvgo-http-503
- [EE. UU.] [US] CAUGHT ON TAPE by A&E FHD [sTV+] → iptvgo-http-503
- [EE. UU.] [US] COURT TV FHD [sTV+] → iptvgo-http-503
- [EE. UU.] [US] CBC NEWS INTERNATIONAL FHD [sTV+] → iptvgo-http-503
- [EE. UU.] [US] CINEVAULT WESTERNS HD [sTV+] → iptvgo-http-503
- [EE. UU.] [US] Cine ROMANTICO HD [sTV+] → iptvgo-http-503
- [EE. UU.] [US] Cine DE ORO FHD [sTV+] → iptvgo-http-503
- [EE. UU.] [US] CRIME 24/7 FHD [sTV+] → iptvgo-http-503

Duración total de la auditoría: **310.9 s**
