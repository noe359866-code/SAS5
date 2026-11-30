# Auditoría y descarte de canales malos

Fecha: 2026-11-30T19:18:35.232Z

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
| `lib/data/liveChannelsSeed.json` | 3190 | **3166** | **24** | actualizada |
| `lib/data/liveChannelsTvclubSeed.json` | 363 | **363** | **0** | actualizada |
| `lib/data/liveChannelsEntSeed.json` | 70 | **69** | **1** | actualizada |

### Muestra de señales directas descartadas

- `Women's Sports Network` (aegis-cloudfront-1.tubi.video/e974981b-bbcd-42a3-a6c1-6c25e14f10bd/playlistR1080p.m3u) → maestra-http-404
- `Women's Sports Network (EE.UU.) [EN]` (aegis-cloudfront-1.tubi.video/e974981b-bbcd-42a3-a6c1-6c25e14f10bd/playlist.m3u8) → maestra-http-404
- `+ Movie Accion` (live-evg13.tv360.bitel.com.pe/bitel/+movieaccion/playlist.m3u8) → maestra-http-404
- `Movie Terror` (live-evg13.tv360.bitel.com.pe/bitel/movieterror/playlist.m3u8) → maestra-http-404
- `Magic TV` (kiiroilabs.ddns.net/magickids/stream/stream.m3u8) → segmento-http-404
- `Anime TV (América Latina)` (live-evg13.tv360.bitel.com.pe/bitel/animetv/playlist.m3u8) → maestra-http-404
- `IQ Channel (Costa Rica)` (rtmp.info/iqtv/envivo/playlist.m3u8) → segmento-http-404
- `Ritmo Universal (Argentina)` (stmv6.voxtvhd.com.br/ritmouniversal/ritmouniversal/playlist.m3u8) → segmento-http-404
- `J3NEWS TV` (video01.brascast.com/d92ebb4f/d92ebb4f/playlist.m3u8) → segmento-http-404
- `Canal 7 TeleValencia (Valencia)` (play.cdn.enetres.net/9E9557EFCEBB43A89CEC8FBD3C500247022/028/playlist.m3u8) → maestra-http-401
- `Magic Kids` (kiiroilabs.ddns.net/magickids/stream/stream.m3u8) → segmento-http-404

## 3. Semillas de `iptvgo.cc` (metadatos + sondeo HTTP de playlists)

- `liveChannelsUnverifiedSeed.json`: 367 → **113** (descartados: **254**)
- `liveChannelsMegaSeed.json`: 9661 → **7242** (descartados: **2419**)
- URLs únicas de `iptvgo.cc` tras limpieza estática: **8137**
- Canarios vivos detectados: **3** · concurrencia calibrada: **5**
- URLs sondeadas por HTTP: **1278** (vivas: **384** · muertas descartadas: **894** · no sondeadas: 6859)
- Nota de sondeo HTTP: presupuesto-tiempo (780 s)

### Desglose de motivos de descarte (`iptvgo.cc`)

- **evento-vencido**: 1526
- **iptvgo-timeout**: 894

### Muestra de canales malos descartados (`iptvgo.cc`)

- [Canadá] Hong Kong @ Nov 28 4:45 AM :Fubo Canada 01 → evento-vencido
- [Canadá] Italia: Third Fourth Place Playoff @ Nov 28 5:00 AM :Fubo Canada 02 → evento-vencido
- [Canadá] Rajadamnern World Series Muay Thai @ Nov 28 7:10 AM :Fubo Canada 03 → evento-vencido
- [Canadá] Italia: Final @ Nov 28 7:30 AM :Fubo Canada 04 → evento-vencido
- [Canadá] Preston North End vs Norwich City @ Nov 28 7:30 AM :Fubo Canada 05 → evento-vencido
- [Canadá] Young Africans vs MC Alger @ Nov 28 7:55 AM :Fubo Canada 06 → evento-vencido
- [Canadá] Frosinone vs Parma @ Nov 28 8:45 AM :Fubo Canada 07 → evento-vencido
- [Canadá] 1. FC Koln vs SV 07 Elversberg @ Nov 28 9:30 AM :Fubo Canada 08 → evento-vencido
- [Canadá] 1. FSV Mainz 05 vs 1. FC Union Berlin @ Nov 28 9:30 AM :Fubo Canada 09 → evento-vencido
- [Canadá] SC Paderborn vs FC Schalke 04 @ Nov 28 9:30 AM :Fubo Canada 10 → evento-vencido
- [Canadá] Hamburger SV vs FC Bayern Munich @ Nov 28 9:30 AM :Fubo Canada 11 → evento-vencido
- [Canadá] Leeds United vs Coventry City @ Nov 28 9:45 AM :Fubo Canada 12 → evento-vencido
- [Canadá] Manchester United vs Brentford @ Nov 28 9:45 AM :Fubo Canada 13 → evento-vencido
- [Canadá] Agin Kabayel vs Nelson Hysa @ Nov 28 9:55 AM :Fubo Canada 14 → evento-vencido
- [Canadá] Manchester United vs Brentford Ipswich Town vs Aston Villa @ Nov 28 10:00 AM :Fubo Canada 15 → evento-vencido
- [Canadá] West Bromwich Albion FC vs Bristol City @ Nov 28 10:00 AM :Fubo Canada 16 → evento-vencido
- [Canadá] Zamalek vs Club Africain @ Nov 28 10:55 AM :Fubo Canada 17 → evento-vencido
- [Canadá] Angers SCO vs RC Lens @ Nov 28 11:05 AM :Fubo Canada 18 → evento-vencido
- [Canadá] Live: Boxing @ Nov 28 11:10 AM :Fubo Canada 19 → evento-vencido
- [Canadá] Torino vs Lazio @ Nov 28 11:45 AM :Fubo Canada 20 → evento-vencido
- [Canadá] Ipswich Town vs Aston Villa @ Nov 28 12:15 PM :Fubo Canada 21 → evento-vencido
- [Canadá] vs Panama @ Nov 28 12:30 PM :Fubo Canada 22 → evento-vencido
- [Canadá] VfB Stuttgart vs Eintracht Frankfurt @ Nov 28 12:30 PM :Fubo Canada 23 → evento-vencido
- [Canadá] Friendship Four, Championship: Teams TBA @ Nov 28 2:00 PM :Fubo Canada 24 → evento-vencido
- [Canadá] Internazionale vs Genoa @ Nov 28 2:30 PM :Fubo Canada 25 → evento-vencido
- [Canadá] OGC Nice vs ESTAC Troyes @ Nov 28 2:35 PM :Fubo Canada 26 → evento-vencido
- [Canadá] Le Mans FC vs Lille OSC @ Nov 28 2:35 PM :Fubo Canada 27 → evento-vencido
- [Canadá] Palmeiras vs Estudiantes de La Plata @ Nov 28 2:50 PM :Fubo Canada 28 → evento-vencido
- [Canadá] Mexico vs Haiti @ Nov 28 4:25 PM :Fubo Canada 29 → evento-vencido
- [Canadá] Youngstown Phantoms at Dubuque Fighting Saints @ Nov 28 8:05 PM :Fubo Canada 30 → evento-vencido
- [Canadá] HSBC Rugby SVNS Dubai: Day 1 vs Pool Play @ Nov 28 00:55 :TSN+ 01 → evento-vencido
- [Canadá] SPORTSCENTRE A @ Nov 28 02:00 :TSN+ 02 → evento-vencido
- [Canadá] Tangerine Raptors Basketball: Nets vs. Raptors A @ Nov 28 02:30 :TSN+ 03 → evento-vencido
- [Canadá] HSBC Rugby SVNS 3 Dubai: Day 2 vs Pool Play @ Nov 28 02:56 :TSN+ 04 → evento-vencido
- [Canadá] SPORTSCENTRE B @ Nov 28 03:00 :TSN+ 05 → evento-vencido

Duración total de la auditoría: **944.6 s**
