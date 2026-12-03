# Mega-sonda completa: tvcluboficial.com

Fecha: 2026-12-03T21:26:51.839Z

## 1. Hosts y endpoints

| URL | HTTP | Content-Type | CORS | Server | Latencia | Nota |
|---|---|---|---|---|---|---|
| http://tvcluboficial.com/ | 521 | text/html; charset=UTF-8 | — | cloudflare | 178 ms | raíz HTTP |
| https://tvcluboficial.com/ | 521 | text/html; charset=UTF-8 | — | cloudflare | 129 ms | raíz HTTPS |
| http://m3u.tvcluboficial.com/ | 404 | application/json; charset=utf-8 | * | cloudflare | 120 ms | m3u HTTP |
| https://m3u.tvcluboficial.com/ | 404 | application/json; charset=utf-8 | * | cloudflare | 97 ms | m3u HTTPS |
| http://m3u.tvcluboficial.com/player_api.php | 404 | application/json; charset=utf-8 | * | cloudflare | 50 ms | Xtream player_api |
| http://m3u.tvcluboficial.com/get.php | 404 | application/json; charset=utf-8 | * | cloudflare | 50 ms | Xtream get.php |
| http://m3u.tvcluboficial.com/xmltv.php | 404 | application/json; charset=utf-8 | * | cloudflare | 46 ms | EPG xmltv.php |
| http://m3u.tvcluboficial.com/panel_api.php | 404 | application/json; charset=utf-8 | * | cloudflare | 61 ms | Xtream panel_api |
| http://m3u.tvcluboficial.com/playlist.m3u | 404 | application/json; charset=utf-8 | * | cloudflare | 66 ms | playlist pública |

## 2. Requisitos de acceso (canal muestra id 1)

| Perfil | HTTP | Content-Type | CORS | #EXTM3U | Latencia |
|---|---|---|---|---|---|
| UA Android | 200 | text/plain; charset=utf-8 | * | sí | 46 ms |
| UA navegador genérico | 200 | text/plain; charset=utf-8 | * | sí | 50 ms |
| Sin User-Agent | 200 | text/plain; charset=utf-8 | * | sí | 49 ms |
| Con Referer al host | 200 | text/plain; charset=utf-8 | * | sí | 49 ms |

## 3. Resumen del barrido

- **IDs sondeados**: 25000 (denso `1..3500` + 430 centinelas `3550..25000` + 21070 expandidos)
- **IDs vivos (cadena HLS completa OK)**: **25000** (rango `1..25000`)
- **Maestras rotas (200 #EXTM3U pero segmento fallido)**: 0
- **IDs inactivos (404/vacíos)**: 0
- **Hallazgos en centinelas > 3500**: 430
- **Latencia maestra**: p50 = 48 ms · p95 = 56 ms
- **Latencia primer segmento**: p50 = 28 ms · p95 = 46 ms
- **Formato de segmentos**: MPEG-TS: 25000
- **Duración total de la mega-sonda**: 60.5 s

## 4. Clúster de servidores de segmentos (`tsN.tvcluboficial.com`)

| Servidor | Vivos | Segmento roto | Latencia seg. p50 |
|---|---:|---:|---:|
| ts2.tvcluboficial.com | 25000 | 0 | 28 ms |

## 5. Catálogo resultante y cobertura

- **Canales únicos válidos**: **24999** (duplicados colapsados: 1)
- **Origen del nombre**: 152 conocidos · 0 por slug interno · 24847 genéricos
- **Cobertura de logos**: **81/24999** (0 %)
- **IDs vivos por encima del máximo previo (1173)**: 23827

### Por país

- Latinoamérica: 24974
- Argentina: 12
- México: 7
- Chile: 2
- España: 2
- Colombia: 2

### Por tema

- entretenimiento: 24880
- deportes: 41
- infantil: 38
- anime: 17
- cine: 13
- documentales: 10

### Nuevos IDs descubiertos por encima de 1181

- id 1182: `sin-slug` (ts2.tvcluboficial.com, MPEG-TS, 28 ms)
- id 1183: `sin-slug` (ts2.tvcluboficial.com, MPEG-TS, 28 ms)
- id 1184: `sin-slug` (ts2.tvcluboficial.com, MPEG-TS, 27 ms)
- id 1185: `sin-slug` (ts2.tvcluboficial.com, MPEG-TS, 29 ms)
- id 1186: `sin-slug` (ts2.tvcluboficial.com, MPEG-TS, 26 ms)
- id 1187: `sin-slug` (ts2.tvcluboficial.com, MPEG-TS, 28 ms)
- id 1188: `sin-slug` (ts2.tvcluboficial.com, MPEG-TS, 28 ms)
- id 1189: `sin-slug` (ts2.tvcluboficial.com, MPEG-TS, 28 ms)
- id 1190: `sin-slug` (ts2.tvcluboficial.com, MPEG-TS, 27 ms)
- id 1191: `sin-slug` (ts2.tvcluboficial.com, MPEG-TS, 27 ms)
- id 1192: `sin-slug` (ts2.tvcluboficial.com, MPEG-TS, 27 ms)
- id 1193: `sin-slug` (ts2.tvcluboficial.com, MPEG-TS, 27 ms)
- id 1194: `sin-slug` (ts2.tvcluboficial.com, MPEG-TS, 28 ms)
- id 1195: `sin-slug` (ts2.tvcluboficial.com, MPEG-TS, 31 ms)
- id 1196: `sin-slug` (ts2.tvcluboficial.com, MPEG-TS, 32 ms)
- id 1197: `sin-slug` (ts2.tvcluboficial.com, MPEG-TS, 30 ms)
- id 1198: `sin-slug` (ts2.tvcluboficial.com, MPEG-TS, 27 ms)
- id 1199: `sin-slug` (ts2.tvcluboficial.com, MPEG-TS, 33 ms)
- id 1200: `sin-slug` (ts2.tvcluboficial.com, MPEG-TS, 27 ms)
- id 1201: `sin-slug` (ts2.tvcluboficial.com, MPEG-TS, 33 ms)
- id 1202: `sin-slug` (ts2.tvcluboficial.com, MPEG-TS, 30 ms)
- id 1203: `sin-slug` (ts2.tvcluboficial.com, MPEG-TS, 27 ms)
- id 1204: `sin-slug` (ts2.tvcluboficial.com, MPEG-TS, 31 ms)
- id 1205: `sin-slug` (ts2.tvcluboficial.com, MPEG-TS, 28 ms)
- id 1206: `sin-slug` (ts2.tvcluboficial.com, MPEG-TS, 27 ms)
- id 1207: `sin-slug` (ts2.tvcluboficial.com, MPEG-TS, 28 ms)
- id 1208: `sin-slug` (ts2.tvcluboficial.com, MPEG-TS, 28 ms)
- id 1209: `sin-slug` (ts2.tvcluboficial.com, MPEG-TS, 29 ms)
- id 1210: `sin-slug` (ts2.tvcluboficial.com, MPEG-TS, 26 ms)
- id 1211: `sin-slug` (ts2.tvcluboficial.com, MPEG-TS, 33 ms)
- id 1212: `sin-slug` (ts2.tvcluboficial.com, MPEG-TS, 33 ms)
- id 1213: `sin-slug` (ts2.tvcluboficial.com, MPEG-TS, 29 ms)
- id 1214: `sin-slug` (ts2.tvcluboficial.com, MPEG-TS, 27 ms)
- id 1215: `sin-slug` (ts2.tvcluboficial.com, MPEG-TS, 32 ms)
- id 1216: `sin-slug` (ts2.tvcluboficial.com, MPEG-TS, 29 ms)
- id 1217: `sin-slug` (ts2.tvcluboficial.com, MPEG-TS, 26 ms)
- id 1218: `sin-slug` (ts2.tvcluboficial.com, MPEG-TS, 33 ms)
- id 1219: `sin-slug` (ts2.tvcluboficial.com, MPEG-TS, 28 ms)
- id 1220: `sin-slug` (ts2.tvcluboficial.com, MPEG-TS, 27 ms)
- id 1221: `sin-slug` (ts2.tvcluboficial.com, MPEG-TS, 29 ms)

### Muestra de señales duplicadas colapsadas (1 en total)

- DSports: id 314 duplicado de id 312

semilla tvclub escrita: 337 -> 24999
