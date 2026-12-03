# Auditoría de proveedores VOD — 03-12-2026

## Selección y fan-out

La selección personal se combina con el allowlist del despliegue antes de
iniciar búsquedas. `lib/spinoffAddon.js` aplica esa lista a cada proveedor y a
cada espejo de VidAPI; `lib/streams.js` y el filtro final de hits usan el mismo
conjunto efectivo. También se condicionó la lectura de detalle de SpinFlix en
rutas `spfx:*`: si SpinFlix está desmarcada, esa ruta ya no consulta su API para
resolver el slug.

Los defaults dejan apagadas las fuentes opt-in `seriesbl`, `fuegocine`,
`doramasyt` y `movienerds`. Una selección explícita `providers: []` se preserva
al codificar y decodificar la URL y produce cero consultas; **Restablecer**
vuelve al conjunto predeterminado. El allowlist del despliegue sigue siendo un
límite adicional y `STREAM_PROVIDERS=off` apaga todas las fuentes.

Las claves del configurador, `core.STREAM_PROVIDERS_LIST`, `streams.SEARCHERS`
y las rutas del fan-out se cotejan en `test/providerRegistry.test.js`. Las
pruebas de integración también comprueban las peticiones: al elegir solo
AllCalidad no se llama a Vimeus ni a SpinFlix; al elegir solo Vimeus no se llama
a AllCalidad. Una ruta de ID SpinFlix con esa fuente desmarcada tampoco pide su
ficha.

## Sonda comparable y artefactos

La ejecución completa de **Adaptadores de sitios en vivo** fue el [run
47017273657](https://github.com/noe359866-code/SAS5/actions/runs/47017273657),
disparado por `94c94b4` y terminado correctamente el 03-12 a las 02:17:57 UTC.
El commit de salida `db57b49` guarda el par producido por esa ejecución.

La matriz fija 18 controles y declara un TMDB ID explícito para cada uno,
incluidos tipo y temporada/episodio en series. Esto evita que MovieNerds —que
solo busca por TMDB— figure como cero por falta de identidad. La sonda anota el
ID en JSON y Markdown; ambos formatos se escriben desde la misma lista de filas
y el workflow versiona los dos. El test del registro comprueba que cada uno de
los 18 controles tenga ID y que el workflow añada ambos artefactos al `git add`.

| Artefacto actual | Filas | Proveedores | Controles |
|---|---:|---:|---:|
| `.probe/sites-live.md` | 198 | 11 | 18 |
| `.probe/sites-live.json` | 198 | 11 | 18 |

Las 198 parejas control/proveedor, sus IDs TMDB y sus recuentos coinciden entre
ambos archivos; todas llevan un TMDB ID. Son 18 controles de título y 16
identidades TMDB distintas: *Inception*
/ *El Origen* comparten `movie:27205`, e *Inside Out 2* / *Intensa-Mente 2*
comparten `movie:1022789`. Los alias se conservan para medir las variantes de
título que reciben los proveedores que buscan por nombre. Esta matriz cubre los
11 proveedores de `scripts/sites-live.js`, no todo el catálogo del addon:
Pelis182 se mide por su workflow aparte y no se agrega a este denominador.

Antes de este run, los archivos que había en el checkout eran distintos: el
Markdown tenía 180 filas (10 proveedores, 18 controles) y el JSON 48 (3
proveedores, 16 controles). Eran ejecuciones/coberturas diferentes y no se
usaron como un mismo lote. El workflow ahora guarda el JSON junto al Markdown,
por lo que ese desajuste queda corregido; los recuentos siguientes pertenecen
solo al par nuevo.

## Resultados del lote común

«Hits» cuenta resultados aceptados por el adaptador en esas consultas, no
medios únicos ni reproducción confirmada. El muestreo del manifiesto comprueba
solo el primer enlace de cada proveedor/control y no descarga segmentos.

| Proveedor | Hits aceptados | Controles con ≥1 hit |
|---|---:|---:|
| Allpelículas | 13 | 13/18 |
| AnimeAV1 | 6 | 4/18 |
| AnimeFLV | 2 | 2/18 |
| Cuevana 3 | 14 | 14/18 |
| Fanpelis | 8 | 8/18 |
| FuegoCine | 0 | 0/18 |
| LaMovie | 14 | 14/18 |
| MovieNerds | 126 | 18/18 |
| PelisJuanita | 13 | 13/18 |
| Pomfy | 11 | 11/18 |
| SpinFlix | 13 | 13/18 |

### MovieNerds

Con ID TMDB en los 18 controles, MovieNerds devolvió 126 candidatos HLS en los
18. Los 126 incluyen las dos parejas de alias indicadas arriba, que consultan
16 identidades distintas. De esos registros, 76 declaran audio «Subtitulado» y
50 no declaran audio; ninguno se etiqueta como «Latino» por inferencia. En la
comprobación de medio publicado, 15 de los 18 primeros enlaces respondieron
HTTP 200 con tipo HLS; los primeros enlaces de *Naruto*, *Ao Ashi Season 2* y
*Black Clover 2nd Season* respondieron HTTP 404 con HTML. No se probaron todos
los candidatos de esos controles ni se descargó ningún segmento; un 200 del
manifiesto tampoco acredita la reproducción de la película o del episodio.
Por esos fallos observados, MovieNerds sigue **experimental y opt-in**, no una
fuente ya validada de extremo a extremo.

El adaptador requiere TMDB, acepta solo medios directos y no inventa «Latino»
cuando el audio de una fuente es desconocido. Las pruebas locales cubren la
extracción de la clave, el límite de tiempo, el contrato `{ hits }` y que no se
consulte si la fuente está desmarcada; no sustituyen estas verificaciones en
vivo ni una prueba completa de reproducción.

### FuegoCine y otras fuentes

FuegoCine tuvo **0 hits aceptados en 18 controles**: *Spider-Man: Un nuevo
día*, *La Odisea* y *VisionQuest* acabaron en `no-extractable-embed`; los otros
15, en `no-match`. Se mantiene registrado, pero opt-in y apagado por defecto.
La medición positiva del 19-11 descrita en `docs/fuegocine.md` es histórica y
no contradice este resultado posterior.

AnimeAV1 tuvo seis hits en cuatro controles: *Naruto* (2), *Ao Ashi Season 2*
(1), *Black Clover 2nd Season* (1) y *One Piece Film: Red* (2). Pomfy tuvo 11
hits en 11 controles con los IDs TMDB del lote actual; su medición de noviembre
usó solo siete controles con ID y no es una base comparable para inferir una
tendencia. SeriesBL y DoramasYT no forman parte de los 11 proveedores de esta
sonda; sus notas de noviembre en `docs/doramas-2026-11-24.md` siguen siendo
evidencia histórica, no mediciones de este lote.

## Verificación

- `npm test`: 355/355 pruebas aprobadas.
- `node --test test/movienerds.test.js`: 2/2; la integración también se cubre
en `test/spinoffAddon.test.js`.
- Los workflows de **Tests** y **Adaptadores de sitios en vivo** pasaron para
  `94c94b4`; el último dejó el par comparable en `db57b49`.
