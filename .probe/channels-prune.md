# Auditoría y descarte de canales

Fecha: 2026-12-03T21:32:02.987Z
Modo: normal
Política: 2 strikes para muerte dura · 3 para muerte blanda · tope de descarte 20 % · presupuesto 20 min

> Solo se descarta un canal con **dos sondas de acuerdo** en que está muerto y con el strike acumulado en `.probe/channels-health.json`. Timeouts, 403, 429 y 5xx son «sin veredicto» y se conservan.

## Resumen

| Fase | Antes | Después | Vivos | En observación | Sin veredicto | No sondeados | Descartados | Escrita |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| Deportes curados | 20 | **20** | 15 | — | 5 | — | 0 | sí |
| `lib/data/liveChannelsSeed.json` | 3139 | **3139** | 3124 | 4 | 11 | 0 | 0 | sí |
| `lib/data/liveChannelsTvclubSeed.json` | 24999 | **24999** | 24999 | 0 | 0 | 0 | 0 | sí |
| `lib/data/liveChannelsEntSeed.json` | 69 | **69** | 69 | 0 | 0 | 0 | 0 | sí |
| `lib/data/liveChannelsUnverifiedSeed.json` | 657 | **657** | 409 | 0 | 248 | 0 | 0 | sí |
| `lib/data/liveChannelsMegaSeed.json` | 10732 | **10732** | 671 | 0 | 473 | 9588 | 0 | sí |

«En observación» = la sonda lo vio muerto, pero aún no acumula los strikes necesarios para descartarlo.

## 1. Deportes curados (`liveChannelsSportsSeed.json`)

- Listas de iptv-org disponibles: **8/8**
- Candidatas probadas (cadena HLS completa): **37**
- Señales vivas: **15** · conservadas sin veredicto: **5** · descartadas: **17** (0 que ya estaban en la semilla)
  - `ESPN` (iptv-org · 360tv-live1.boldmss.com/ESPN/ESPN.isml/ESPN.m3u8): maestra-http-403
  - `ESPN` (iptv-org · bantel-cdn1.iptvperu.tv/btnscrtn/espn-mux/chunks.m3u8): maestra-http-403
  - `ESPN` (iptv-org · lilac19.pontiscloud.com/live/<cred>/index.m3u8): maestra-http-403
  - `ESPN` (fallback · 181.78.211.244/play/a08q/index.m3u8): maestra-rechazado
  - `ESPN 2` (iptv-org · bantel-cdn1.iptvperu.tv/btnscrtn/espn2-mux/playlist.m3u8): maestra-http-403
  - `ESPN 2` (fallback · 38.211.118.56/play/a0fa/index.m3u8): maestra-timeout
  - `ESPN 3` (iptv-org · 360tv-live1.boldmss.com/ESPN_3/ESPN_3.isml/ESPN_3.m3u8): maestra-http-403
  - `ESPN 3` (iptv-org · bantel-cdn1.iptvperu.tv/btnscrtn/espn3-mux/playlist.m3u8): maestra-http-403
  - `ESPN Deportes` (iptv-org · 168.228.44.241/play/a0dz/index.m3u8): maestra-timeout
  - `Fox Sports 1` (fallback · 85.237.89.160/usa-s/FOX-SPORTS-1/index.m3u8): maestra-rechazado
  - `Fox Sports 2` (iptv-org · tvsen7.aynascope.net/foxsports2/index.m3u8): maestra-timeout
  - `Fox Deportes` (fallback · live-manifest.production-public.tubi.io/live/d906efca-1302-4e29-b0d9-9a1d7a305d69/playlist.m3u): maestra-http-404

## 2. Semillas verificadas por segmento HLS


## 3. Semillas de `iptvgo.cc` (metadatos + sondeo de playlists)

- URLs únicas tras la limpieza estática: **10735**
- Canarios vivos: **3** · workers máximos: **24**
- URLs sondeadas: **1147** (playlist viva: **673** · muertas: **0** · sin veredicto: **474** · no sondeadas: 9588)
- Nota de sondeo: presupuesto-tiempo (1146 sondeadas)
- `lib/data/liveChannelsUnverifiedSeed.json`: 657 → **657** (estáticos: 0 · muertos descartados: 0 · en observación: 0 · sin veredicto: 248)
- `lib/data/liveChannelsMegaSeed.json`: 10732 → **10732** (estáticos: 0 · muertos descartados: 0 · en observación: 0 · sin veredicto: 473)

## Cuarentena

- Entradas en `.probe/channels-quarantine.json`: **0** (cada una con su entrada original; `node scripts/channels-quarantine.mjs restore` las devuelve)
- URLs con strikes pendientes en `.probe/channels-health.json`: **6**

Duración total de la auditoría: **997.2 s**
