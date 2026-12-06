# Auditoría y descarte de canales

Fecha: 2026-12-06T00:57:01.081Z
Modo: normal
Política: 2 strikes para muerte dura · 3 para muerte blanda · tope de descarte 20 % · presupuesto 20 min

> Solo se descarta un canal con **dos sondas de acuerdo** en que está muerto y con el strike acumulado en `.probe/channels-health.json`. Timeouts, 403, 429 y 5xx son «sin veredicto» y se conservan.

## Resumen

| Fase | Antes | Después | Vivos | En observación | Sin veredicto | No sondeados | Descartados | Escrita |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| Deportes curados | 20 | **21** | 16 | — | 5 | — | 0 | sí |
| `lib/data/liveChannelsSeed.json` | 3146 | **3146** | 3083 | 52 | 11 | 0 | 0 | sí |
| `lib/data/liveChannelsTvclubSeed.json` | 213 | **213** | 213 | 0 | 0 | 0 | 0 | sí |
| `lib/data/liveChannelsEntSeed.json` | 72 | **72** | 72 | 0 | 0 | 0 | 0 | sí |
| `lib/data/liveChannelsUnverifiedSeed.json` | 622 | **621** | 404 | 0 | 217 | 0 | 1 | sí |
| `lib/data/liveChannelsMegaSeed.json` | 10104 | **10103** | 790 | 0 | 467 | 8846 | 1 | sí |

«En observación» = la sonda lo vio muerto, pero aún no acumula los strikes necesarios para descartarlo.

## 1. Deportes curados (`liveChannelsSportsSeed.json`)

- Listas de iptv-org disponibles: **8/8**
- Candidatas probadas (cadena HLS completa): **32**
- Señales vivas: **16** · conservadas sin veredicto: **5** · descartadas: **11** (0 que ya estaban en la semilla)
  - `ESPN` (iptv-org · 360tv-live1.boldmss.com/ESPN/ESPN.isml/ESPN.m3u8): maestra-http-403
  - `ESPN` (iptv-org · bantel-cdn1.iptvperu.tv:1936/btnscrtn/espn-mux/chunks.m3u8): maestra-http-403
  - `ESPN` (iptv-org · lilac19.pontiscloud.com/live/<cred>/index.m3u8): maestra-http-403
  - `ESPN 2` (iptv-org · bantel-cdn1.iptvperu.tv:1936/btnscrtn/espn2-mux/playlist.m3u8): maestra-http-403
  - `ESPN 3` (iptv-org · 360tv-live1.boldmss.com/ESPN_3/ESPN_3.isml/ESPN_3.m3u8): maestra-http-403
  - `ESPN 3` (iptv-org · bantel-cdn1.iptvperu.tv:1936/btnscrtn/espn3-mux/playlist.m3u8): maestra-http-403
  - `ESPN Deportes` (iptv-org · 168.228.44.241:9998/play/a0dz/index.m3u8): maestra-timeout
  - `Fox Sports 2` (iptv-org · tvsen7.aynascope.net/foxsports2/index.m3u8): maestra-timeout
  - `DSports (DGO)` (iptv-org · 38.187.7.252:8000/play/a03d/index.m3u8): maestra-rechazado
  - `TNT Sports` (iptv-org · 181.78.79.131:8000/play/a0mo): maestra-timeout
  - `TNT Sports` (iptv-org · 205.235.6.29:8000/play/a0xa/index.m3u8): maestra-http-404

## 2. Semillas verificadas por segmento HLS

- Veredictos `alive` reutilizados de constructores recientes: **2962/3326**
- Hosts caídos (ninguna señal viva; no se descarta nada suyo): `sistemastr.tropicalmoonmedia.com` — 15 señales conservadas

## 3. Semillas de `iptvgo.cc` (metadatos + sondeo de playlists)

- URLs únicas tras la limpieza estática: **10118**
- Canarios vivos: **3** · workers máximos: **24**
- URLs sondeadas: **1272** (playlist viva: **795** · muertas: **0** · sin veredicto: **477** · no sondeadas: 8846)
- Rotación del panel: **0** con strikes primero · **14** fijadas (Nicaragua) · cursor `0 → 1258` de **10104**
- Nota de sondeo: presupuesto-tiempo (1249 sondeadas)
- `lib/data/liveChannelsUnverifiedSeed.json`: 622 → **621** (estáticos: 1 · muertos descartados: 0 · en observación: 0 · sin veredicto: 217)
- `lib/data/liveChannelsMegaSeed.json`: 10104 → **10103** (estáticos: 1 · muertos descartados: 0 · en observación: 0 · sin veredicto: 467)

## Cuarentena

- Entradas en `.probe/channels-quarantine.json`: **0** (cada una con su entrada original; `node scripts/channels-quarantine.mjs restore` las devuelve)
- URLs con strikes pendientes en `.probe/channels-health.json`: **37**
  - 183.giatvcdn.com/giatv/giatv-quilpueo196208/quilpueo196208/playlist.m3u8 → dead (strikes: 1, blanda)
  - s2.tvdatta.com:3825/live/redtvelive.m3u8 → dead (strikes: 1, blanda)
  - 183.giatvcdn.com/giatv/giatv-MYJETIXRETRO/MYJETIXRETRO/playlist.m3u8 → dead (strikes: 1, blanda)
  - streamtv.intervenhosting.net:3718/live/kandelamedioslive.m3u8 → dead (strikes: 1, blanda)
  - redirector.dps.live/hls/turno/playlist.m3u8 → dead (strikes: 1, blanda)
  - 5ca3e84a76d30.streamlock.net/gpacifico2/mochis.smil/.m3u8 → dead (strikes: 1, blanda)
  - cloud37.ecuatel.com/iglesia2020/Stream1/playlist.m3u8 → dead (strikes: 1, blanda)
  - v2.tustreaming.cl/tnetv/index.m3u8 → dead (strikes: 1, blanda)
  - crtvg-universo-castelao-schlive.flumotion.cloud/playlist.m3u8 → dead (strikes: 1, blanda)
  - 5940924978228.streamlock.net/j_Directo2/j_Directo2/playlist.m3u8 → dead (strikes: 1, blanda)
  - … y 27 más

Duración total de la auditoría: **527.9 s**
