# Auditoría y descarte de canales malos

Fecha: 2026-11-29T01:20:31.723Z

## 1. Deportes curados (`liveChannelsSportsSeed.json`)
- Candidatas probadas (HLS completo con segmento): **36**
- Señales deportivas vivas guardadas: **20**
- Señales deportivas caídas descartadas: **15**
  - `ESPN` (iptv-org · barinaslive1.boldmss.com/ESPN/ESPN.isml/ESPN.m3u8): maestra-http-403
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

## 2. Semillas verificadas por segmento HLS

| Semilla | Antes | Después | Descartados | Nota |
|---|---:|---:|---:|---|
| `lib/data/liveChannelsSeed.json` | 3098 | **3082** | **16** | actualizada |
| `lib/data/liveChannelsTvclubSeed.json` | 372 | **366** | **6** | actualizada |
| `lib/data/liveChannelsEntSeed.json` | 70 | **70** | **0** | actualizada |

### Muestra de señales directas descartadas

- `Disney Channel` (m3u.tvcluboficial.com/free/ReachBot/Kip/280.m3u8) → segmento-http-404
- `Macross TV` (183.giatvcdn.com/giatvplayout7/giatv-210686/playlist.m3u8) → variante-timeout
- `Canal 6 Viento Recio` (stmvideo6.livecastv.com/vientorecio/vientorecio/playlist.m3u8) → segmento-http-404
- `TVE` (186.33.1.71/play/a0h0/index.m3u8) → maestra-http-404
- `Loading` (stmv1.srvif.com/loadingtv/loadingtv/playlist.m3u8) → segmento-http-404
- `Primer TV` (200.194.238.229/live/primer/playlist.m3u8) → segmento-http-404
- `TV Curuca` (stmv1.srvif.com/tvcurucasp/tvcurucasp/playlist.m3u8) → segmento-http-404
- `TV São Luís` (stmv1.srvif.com/tvsaoluis8/tvsaoluis8/playlist.m3u8) → segmento-http-404
- `NinaTV` (tv1.ninatv.cl/web/stream.m3u8) → segmento-http-404
- `NSTV` (sistemastr.tropicalmoonmedia.com/live/2C7CA6CECC9B8F8C3A07315FDA110936/21.m3u8) → segmento-http-404
- `Canal 5` (m3u.tvcluboficial.com/free/ReachBot/Kip/106.m3u8) → segmento-http-404
- `Disney Channel` (m3u.tvcluboficial.com/free/ReachBot/Kip/280.m3u8) → segmento-http-404
- `Imagen Television` (m3u.tvcluboficial.com/free/ReachBot/Kip/576.m3u8) → segmento-http-404
- `MTV` (m3u.tvcluboficial.com/free/ReachBot/Kip/673.m3u8) → segmento-http-404
- `TVCDeportes` (m3u.tvcluboficial.com/free/ReachBot/Kip/965.m3u8) → segmento-http-404
- `Liga 1 Max HD` (m3u.tvcluboficial.com/free/ReachBot/Kip/1070.m3u8) → segmento-http-404

## 3. Semillas de `iptvgo.cc` (metadatos + sondeo HTTP de playlists)

- `liveChannelsUnverifiedSeed.json`: 657 → **250** (descartados: **407**)
- `liveChannelsMegaSeed.json`: 11727 → **10110** (descartados: **1617**)
- URLs únicas de `iptvgo.cc` tras limpieza estática: **11736**
- Canarios vivos detectados: **3** · concurrencia calibrada: **9**
- URLs sondeadas por HTTP: **2256** (vivas: **631** · muertas descartadas: **1625** · no sondeadas: 9480)
- Nota de sondeo HTTP: presupuesto-tiempo (780 s)

### Desglose de motivos de descarte (`iptvgo.cc`)

- **iptvgo-timeout**: 1625

### Muestra de canales malos descartados (`iptvgo.cc`)

- [Nicaragua] Canal 10 HD → iptvgo-timeout
- [Nicaragua] Canal 2 HD → iptvgo-timeout
- [Nicaragua] Canal 8 HD → iptvgo-timeout
- [Nicaragua] Canal CDN23 HD → iptvgo-timeout
- [Nicaragua] Canal 12 HD → iptvgo-timeout
- [Nicaragua] Canal 11 HD → iptvgo-timeout
- [Nicaragua] CANAL La Rock 22 HD → iptvgo-timeout
- [EE. UU.] #11 St. Cloud State vs Vermont @ Nov 28 11:00 AM :Disney+ USA 78 → iptvgo-timeout
- [México] @prende → iptvgo-timeout
- [Nicaragua] Canal 14 HD → iptvgo-timeout
- [Nicaragua] Canal 20 WTV HD → iptvgo-timeout
- [Nicaragua] Cootel FHD → iptvgo-timeout
- [Nicaragua] Canal Vos TV FHD → iptvgo-timeout
- [Honduras] FM → iptvgo-timeout
- [EE. UU.] #17 Merrimack vs Clarkson @ Nov 28 4:30 PM :Disney+ USA 228 → iptvgo-timeout
- [EE. UU.] #17 Oklahoma vs #23 Missouri @ Nov 28 1:15 PM :Disney+ USA 168 → iptvgo-timeout
- [entretenimiento] #19 Louisville vs Kentucky @ Nov 28 6:00 PM :Disney+ SE 08 → iptvgo-timeout
- [EE. UU.] #19 Louisville vs Kentucky @ Nov 28 9:00 AM :Disney+ USA 35 → iptvgo-timeout
- [EE. UU.] #25 Baylor vs Seton Hall (Championship) @ Nov 28 5:00 PM :Disney+ USA 237 → iptvgo-timeout
- [EE. UU.] #3 East Stroudsburg vs #2 Kutztown (PA) (Second Round) @ Nov 28 9:00 AM :Disney+ USA 33 → iptvgo-timeout
- [entretenimiento] #3 East Stroudsburg vs #2 Kutztown (PA) (Second Round) @ Nov 28 6:00 PM :Disney+ SE 06 → iptvgo-timeout
- [EE. UU.] #3 SMU vs #4 Louisville @ Nov 28 10:00 AM :Disney+ USA 49 → iptvgo-timeout
- [EE. UU.] #24 Stanford vs Georgia Tech @ Nov 28 12:00 PM :Disney+ USA 127 → iptvgo-timeout
- [entretenimiento] #3 Northwest Missouri State vs #2 Harding (Second Round) @ Nov 28 8:00 PM :Disney+ SE 41 → iptvgo-timeout
- [EE. UU.] #4 Central Washington vs #1 CSU-Pueblo (Second Round) @ Nov 28 12:00 PM :Disney+ USA 119 → iptvgo-timeout
- [EE. UU.] #4 Findlay vs #1 Ferris State (Second Round) @ Nov 28 10:00 AM :Disney+ USA 62 → iptvgo-timeout
- [entretenimiento] #4 Findlay vs #1 Ferris State (Second Round) @ Nov 28 7:00 PM :Disney+ SE 32 → iptvgo-timeout
- [EE. UU.] #4 UCLA vs #1 Georgetown (Third Round) @ Nov 28 2:00 PM :Disney+ USA 175 → iptvgo-timeout
- [EE. UU.] #4 Wisconsin vs #1 SMU (Third Round) @ Nov 28 4:00 PM :Disney+ USA 207 → iptvgo-timeout
- [EE. UU.] #4 Northeastern vs #10 Cornell @ Nov 29 11:00 AM :Disney+ USA 249 → iptvgo-timeout
- [entretenimiento] #4 Notre Dame vs Syracuse @ Nov 28 6:00 PM :Disney+ SE 16 → iptvgo-timeout
- [EE. UU.] #5 Tennessee vs Vanderbilt @ Nov 28 4:00 PM :Disney+ USA 221 → iptvgo-timeout
- [EE. UU.] #7 Denver vs #13 Boston University @ Nov 28 3:00 PM :Disney+ USA 192 → iptvgo-timeout
- [EE. UU.] 2026 Bayou Classic @ Nov 28 14:00 PM :Peacock Event 09 → iptvgo-timeout
- [EE. UU.] 2026 Mosconi Cup (Clash of the Colleges) @ Nov 28 4:00 PM :Disney+ USA 220 → iptvgo-timeout

Duración total de la auditoría: **920.9 s**
