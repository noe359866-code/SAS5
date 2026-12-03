# Auditoría de proveedores VOD — 03-12-2026

## Registro, selección y fan-out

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

## MovieNerds reincorporada

`movienerds` vuelve a estar registrada en el configurador, Core, `streams.js` y
el fan-out de `spinoffAddon.js`. Se trata como **experimental y opt-in** porque
no hay una fila de MovieNerds en los informes vivos locales. El adaptador
requiere un TMDB ID, limita la extracción a medios directos y no inventa
«Latino» cuando el audio de una fuente es desconocido. La integración local
cubre la extracción de la clave, el límite de tiempo, el contrato `{ hits }`,
los medios directos y que no se consulta si no está seleccionada; no sustituye
una medición de la web real.

La sonda común `scripts/sites-live.js` ya incluye MovieNerds desde el registro
de `streams.js`. En los controles sin TMDB ID el adaptador los omite; con el ID
disponible puede medir la búsqueda real. Una ejecución completa escribe
`.probe/sites-live.md` y `.probe/sites-live.json` desde las mismas filas. El
workflow **Adaptadores de sitios en vivo** ejecuta esa sonda en GitHub Actions.

## Reconciliación de informes vivos

Los dos artefactos actualmente presentes **no son informes equivalentes**:

| Archivo | Filas | Proveedores | Controles |
|---|---:|---:|---:|
| `.probe/sites-live.md` | 180 | 10 | 18 |
| `.probe/sites-live.json` | 48 | 3 | 16 |

El JSON cubre `allpeliculas`, `lamovie` y `animeav1`; en Markdown aparecen,
además, siete proveedores y dos controles —*The Matrix* y *Stranger Things*—
que no están en ese JSON. Aunque la sonda escribe ambos formatos de una misma
lista de filas, los archivos guardados corresponden a ejecuciones/coberturas
distintas. Por eso no se deben usar para atribuir una regresión a un adaptador.

En los 48 pares proveedor/control que sí coinciden, los recuentos de AnimeAV1
coinciden. La evidencia de la tabla es: *Naruto* (2 hits), *Ao Ashi S2* (1),
*Black Clover S2* (1) y *One Piece Film: Red* (2): seis hits aceptados en cuatro
controles. La sonda inspecciona el manifiesto únicamente para `hits[0]`; cuatro
resultados de prueba de medios no significan que solo hubiera cuatro hits.

Hay diferencias en las otras fuentes, por ejemplo `allpeliculas/Naruto`
(JSON: 1 hit; Markdown: `no-players`) y filas de LaMovie con duplicados en el
JSON. También rotan los hosts de Vimeos. Esas diferencias son compatibles con
corridas separadas y no prueban por sí solas un fallo del adaptador.

FuegoCine tiene 0 hits aceptados en los 18 controles del Markdown: tres fichas
(`Spider-Man: Un nuevo día`, `La Odisea`, `VisionQuest`) acaban en
`no-extractable-embed` y las otras quince en `no-match`. La medición positiva de
noviembre descrita en `docs/fuegocine.md` es histórica; no contradice este
resultado posterior. SeriesBL y DoramasYT también conservan en
`docs/doramas-2026-11-24.md` su evidencia de noviembre y quedan opt-in porque
son fuentes de nicho, no porque la sonda amplia las haya medido en esta pasada.

No se sustituyeron los informes divergentes por una corrida parcial. El
workflow de sitios debe producir el siguiente par comparable desde una sola
ejecución; hasta entonces, el Markdown y el JSON se conservan como evidencia de
sus respectivas pasadas.

## Verificación local

- `npm test`: 355/355 pruebas aprobadas.
- `node --test test/movienerds.test.js`: 2/2; la prueba de integración de
  MovieNerds también está en `test/spinoffAddon.test.js`. La suite por defecto
  no incluye el archivo aislado del adaptador.
