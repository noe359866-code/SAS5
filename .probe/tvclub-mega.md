# Mega-sonda completa: tvcluboficial.com

Fecha: 2026-12-06T00:52:06.678Z

## 1. Hosts y endpoints

| URL | HTTP | Content-Type | CORS | Server | Latencia | Nota |
|---|---|---|---|---|---|---|
| http://tvcluboficial.com/ | 521 | text/html; charset=UTF-8 | — | cloudflare | 246 ms | raíz HTTP |
| https://tvcluboficial.com/ | 521 | text/html; charset=UTF-8 | — | cloudflare | 142 ms | raíz HTTPS |
| http://m3u.tvcluboficial.com/ | 404 | application/json; charset=utf-8 | * | cloudflare | 191 ms | m3u HTTP |
| https://m3u.tvcluboficial.com/ | 404 | application/json; charset=utf-8 | * | cloudflare | 154 ms | m3u HTTPS |
| http://m3u.tvcluboficial.com/player_api.php | 404 | application/json; charset=utf-8 | * | cloudflare | 69 ms | Xtream player_api |
| http://m3u.tvcluboficial.com/get.php | 404 | application/json; charset=utf-8 | * | cloudflare | 68 ms | Xtream get.php |
| http://m3u.tvcluboficial.com/xmltv.php | 404 | application/json; charset=utf-8 | * | cloudflare | 69 ms | EPG xmltv.php |
| http://m3u.tvcluboficial.com/panel_api.php | 404 | application/json; charset=utf-8 | * | cloudflare | 68 ms | Xtream panel_api |
| http://m3u.tvcluboficial.com/playlist.m3u | 404 | application/json; charset=utf-8 | * | cloudflare | 67 ms | playlist pública |

## 2. Alerta: modo wildcard/placa detectado

- ⚠️ **3/3 IDs canario imposibles** (999991, 999997, 888883) respondieron `alive` (edge: ts2.tvcluboficial.com; segHash: 795c02bc2266022f).
- El panel está devolviendo un bucle/placa catch-all para cualquier ID (como una cuenta caducada).
- Se cancela el barrido masivo y **se conserva intacta** `lib/data/liveChannelsTvclubSeed.json`.
