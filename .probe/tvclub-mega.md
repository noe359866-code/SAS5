# Sonda-barrido m3u.tvcluboficial.com (para la lista M3U)

Fecha: 2026-11-28T22:15:03.512Z

player_api: HTTP 404 (404 = host de solo-streams, se barre por ids)
ids conocidos con nombre: 163 · máximo conocido: 1173 · barrido: 1..1600

| URL | HTTP | Content-Type | CORS | Server | Latencia | Nota |
|---|---|---|---|---|---|---|
| http://tvcluboficial.com/ | 521 | text/html; charset=UTF-8 | — | cloudflare | 152 ms | raíz HTTP |
| https://tvcluboficial.com/ | 521 | text/html; charset=UTF-8 | — | cloudflare | 92 ms | raíz HTTPS |
| http://m3u.tvcluboficial.com/ | 404 | application/json; charset=utf-8 | * | cloudflare | 132 ms | m3u HTTP |
| https://m3u.tvcluboficial.com/ | 404 | application/json; charset=utf-8 | * | cloudflare | 103 ms | m3u HTTPS |
| http://m3u.tvcluboficial.com/player_api.php | 404 | application/json; charset=utf-8 | * | cloudflare | 54 ms | Xtream player_api |
| http://m3u.tvcluboficial.com/get.php | 404 | application/json; charset=utf-8 | * | cloudflare | 44 ms | Xtream get.php |
| http://m3u.tvcluboficial.com/xmltv.php | 404 | application/json; charset=utf-8 | * | cloudflare | 43 ms | EPG xmltv.php |
| http://m3u.tvcluboficial.com/panel_api.php | 404 | application/json; charset=utf-8 | * | cloudflare | 62 ms | Xtream panel_api |
| http://m3u.tvcluboficial.com/playlist.m3u | 404 | application/json; charset=utf-8 | * | cloudflare | 44 ms | playlist pública |

maestra id 5 (sin nombre conocido):
```
#EXTM3U
#EXT-X-VERSION:3
#EXT-X-TARGETDURATION:6
#EXT-X-MEDIA-SEQUENCE:510088
#EXTINF:6.016611,
http://ts0.tvcluboficial.com/get_ts/ReachBot/Kip/AE/_510088.ts
#EXTINF:6.033267,
http://ts0.tvcluboficial.com/get_ts/ReachBot/Kip/AE/_510089.ts
#EXTINF:6.016622,
http://ts0.tvcluboficial.com/get_ts/ReachBot/Kip/AE/_510090.ts
#EXTINF:6.033289,
http://ts0.tvcluboficial.com/get_ts/ReachBot/Kip/AE/_510091.t
```
maestra id 6 (sin nombre conocido):
```
#EXTM3U
#EXT-X-VERSION:3
#EXT-X-TARGETDURATION:6
#EXT-X-MEDIA-SEQUENCE:2436432
#EXTINF:6.000000,
http://ts0.tvcluboficial.com/get_ts/ReachBot/Kip/Eventos3/_2436432.ts
#EXTINF:6.000000,
http://ts0.tvcluboficial.com/get_ts/ReachBot/Kip/Eventos3/_2436433.ts
#EXTINF:6.000000,
http://ts0.tvcluboficial.com/get_ts/ReachBot/Kip/Eventos3/_2436434.ts
#EXTINF:6.000000,
http://ts0.tvcluboficial.com/get_ts/Rea
```
maestra id 14 (sin nombre conocido):
```
#EXTM3U
#EXT-X-VERSION:3
#EXT-X-TARGETDURATION:6
#EXT-X-MEDIA-SEQUENCE:103119
#EXTINF:5.805811,
http://ts6.tvcluboficial.com/get_ts/ReachBot/Kip/A3Cine/_103119.ts
#EXTINF:4.104100,
http://ts6.tvcluboficial.com/get_ts/ReachBot/Kip/A3Cine/_103120.ts
#EXTINF:6.005989,
http://ts6.tvcluboficial.com/get_ts/ReachBot/Kip/A3Cine/_103121.ts
#EXTINF:4.104100,
http://ts6.tvcluboficial.com/get_ts/ReachBot/Kip/
```

| Perfil | HTTP | Content-Type | CORS | #EXTM3U | Latencia |
|---|---|---|---|---|---|
| UA Android | 200 | text/plain; charset=utf-8 | * | sí | 42 ms |
| UA navegador genérico | 200 | text/plain; charset=utf-8 | * | sí | 42 ms |
| Sin User-Agent | 200 | text/plain; charset=utf-8 | * | sí | 44 ms |
| Con Referer al host | 200 | text/plain; charset=utf-8 | * | sí | 42 ms |

## Canales por grupo

- **IDs sondeados**: 3930 (denso `1..3500` + 430 centinelas `3550..25000`)
- **IDs vivos (cadena HLS completa OK)**: **410** (rango `5..1181`)
- **Maestras rotas (200 #EXTM3U pero segmento fallido)**: 96
- **IDs inactivos (404/vacíos)**: 3424
- **Hallazgos en centinelas > 3500**: 0
- **Latencia maestra**: p50 = 44 ms · p95 = 70 ms
- **Latencia primer segmento**: p50 = 34 ms · p95 = 118 ms
- **Formato de segmentos**: MPEG-TS: 410
- **Duración total de la mega-sonda**: 6.7 s

## 4. Clúster de servidores de segmentos (`tsN.tvcluboficial.com`)

| Servidor | Vivos | Segmento roto | Latencia seg. p50 |
|---|---:|---:|---:|
| ts6.tvcluboficial.com | 214 | 71 | 33 ms |
| ts1.tvcluboficial.com | 69 | 6 | 35 ms |
| ts0.tvcluboficial.com | 46 | 9 | 36 ms |
| ts4.tvcluboficial.com | 29 | 4 | 62 ms |
| ts9.tvcluboficial.com | 31 | 1 | 38 ms |
| ts5.tvcluboficial.com | 17 | 3 | 36 ms |
| ts8.tvcluboficial.com | 4 | 2 | 82 ms |

## 5. Catálogo resultante y cobertura

- **Canales únicos válidos**: **370** (duplicados colapsados: 38)
- **Origen del nombre**: 157 conocidos · 213 por slug interno · 0 genéricos
- **Cobertura de logos**: **169/370** (46 %)
- **IDs vivos por encima del máximo previo (1173)**: 3

### Por país

- Latinoamérica: 282
- México: 18
- España: 14
- Argentina: 13
- Colombia: 11
- EE. UU.: 8
- Perú: 6
- Ecuador: 6
- Honduras: 3
- Chile: 2
- Guatemala: 2
- Costa Rica: 2
- Nicaragua: 2
- Panamá: 1

### Por tema

- entretenimiento: 119
- cine: 85
- deportes: 74
- infantil: 48
- documentales: 19
- anime: 17
- noticias: 4
- musica: 3
- religion: 1

### Muestra de maestras rotas (96 en total)

- id 8 (`AE_HD` · ts6.tvcluboficial.com): segmento HTTP 404 bytes=548
- id 9 (`APlus` · ts6.tvcluboficial.com): segmento HTTP 404 bytes=548
- id 32 (`AMC_ES` · ts6.tvcluboficial.com): segmento HTTP 404 bytes=548
- id 43 (`Animaniacs` · ts6.tvcluboficial.com): segmento HTTP 404 bytes=548
- id 45 (`Antena3` · ts6.tvcluboficial.com): segmento HTTP 404 bytes=548
- id 83 (`Bandamax` · ts6.tvcluboficial.com): segmento HTTP 404 bytes=548
- id 84 (`Bandamax_HD` · ts6.tvcluboficial.com): segmento HTTP 404 bytes=548
- id 92 (`BitMe` · ts6.tvcluboficial.com): segmento HTTP 404 bytes=548
- id 107 (`Canal5_LD` · ts6.tvcluboficial.com): segmento HTTP 404 bytes=548
- id 121 (`Toros` · ts1.tvcluboficial.com): segmento HTTP 404 bytes=548
- id 140 (`CBS_HD` · ts6.tvcluboficial.com): segmento HTTP 404 bytes=548
- id 143 (`CDFPremium_HD` · ts1.tvcluboficial.com): segmento HTTP 404 bytes=548
- id 155 (`CH_CHV` · ts6.tvcluboficial.com): segmento HTTP 404 bytes=548
- id 158 (`Cine247_Accion_HD` · ts6.tvcluboficial.com): segmento HTTP 404 bytes=548
- id 160 (`Cine247_Accion_Sagas_HD` · ts6.tvcluboficial.com): segmento HTTP 404 bytes=548
- id 167 (`Cine247_Ficcion_2_HD` · ts6.tvcluboficial.com): segmento HTTP 404 bytes=548
- id 171 (`Cine247_Infantil_Sagas` · ts6.tvcluboficial.com): segmento HTTP 404 bytes=548
- id 179 (`Cine247_Romance_HD` · ts6.tvcluboficial.com): segmento HTTP 404 bytes=548
- id 181 (`Cine247_Terror_HD` · ts6.tvcluboficial.com): segmento HTTP 404 bytes=548
- id 183 (`Cine247_Zombies` · ts6.tvcluboficial.com): segmento HTTP 404 bytes=548

### Muestra de señales duplicadas colapsadas (38 en total)

- Azteca 7: id 72 duplicado de id 71
- Azteca 7: id 74 duplicado de id 71
- beIN Sports: id 89 duplicado de id 88
- Bein Sports N: id 91 duplicado de id 90
- Las Estrellas: id 118 duplicado de id 114
- Comedy Central: id 218 duplicado de id 216
- Comedy Central: id 219 duplicado de id 216
- Disney Junior: id 286 duplicado de id 284
- DSports: id 314 duplicado de id 312
- Film Arts HD: id 420 duplicado de id 419
- F1 TV: id 427 duplicado de id 426
- FX: id 476 duplicado de id 474
- Golden HD: id 497 duplicado de id 494
- HBO 2: id 521 duplicado de id 518
- CH Mega: id 652 duplicado de id 651
- Eventos 1: id 714 duplicado de id 325
- Nick JR: id 732 duplicado de id 729
- Space: id 825 duplicado de id 823
- Space: id 826 duplicado de id 823
- Star: id 835 duplicado de id 832

semilla tvclub escrita: 373 -> 370
