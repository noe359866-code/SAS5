# Verificador y descartador de canales

Cómo se decide qué canales viven en las semillas y en `listas/ramdonlatam-tv.m3u`,
y por qué un canal solo se borra cuando hay evidencia de sobra.

- Sonda: [`lib/channelProbe.js`](../lib/channelProbe.js)
- Política de descarte: [`lib/channelHealth.js`](../lib/channelHealth.js)
- Ingesta y fusión de semillas: [`lib/channelSeed.js`](../lib/channelSeed.js)
- Verificador y poda: [`scripts/channels-prune-probe.mjs`](../scripts/channels-prune-probe.mjs)
- Añadir canales (manual / M3U): [`scripts/channels-add.mjs`](../scripts/channels-add.mjs)
- Cuarentena: [`scripts/channels-quarantine.mjs`](../scripts/channels-quarantine.mjs)
- Workflow: [`.github/workflows/channels-prune.yml`](../.github/workflows/channels-prune.yml)

## Qué hace

En cada ejecución (dos veces por semana, lunes y jueves, o a mano):

1. **Deportes curados**: prueba la cadena HLS completa de las coincidencias de
   `iptv-org` y de las URL de respaldo de `lib/sportsChannels.js`, y escribe
   `lib/data/liveChannelsSportsSeed.json` con un objetivo de tres señales por
   canal. Las señales vivas van primero; las que ya estaban y no dieron
   veredicto se conservan marcadas «sin verificar», incluso si se supera el cupo.
2. **Semillas directas** (`liveChannelsSeed.json`, `liveChannelsTvclubSeed.json`,
   `liveChannelsEntSeed.json`): limpia entradas basura y verifica la cadena HLS
   completa de cada URL única.
3. **Semillas de `iptvgo.cc`** (`liveChannelsUnverifiedSeed.json`,
   `liveChannelsMegaSeed.json`): limpia eventos vencidos, casillas vacías y
   placeholders, y sondea cada playlist con un pool que se adapta a lo que
   responde el panel.
4. Escribe el informe en `.probe/channels-prune.md` y `.probe/channels-prune.json`.

## Los tres veredictos

`lib/channelProbe.js` abre la cadena **maestra → variante → primer segmento de
vídeo** y clasifica el resultado:

| Veredicto | Cuándo | Qué se hace |
| --- | --- | --- |
| `alive` | La cadena responde y el segmento trae bytes de vídeo/audio | Se conserva; se olvida cualquier historial de fallos |
| `dead` | El servidor respondió que no existe (404/405/410/451), o devolvió HTML en vez de manifiesto, o la playlist no tiene segmentos, o el segmento está vacío; también si el host ya no resuelve o rechaza conexiones | Suma un strike; con los strikes necesarios, se descarta |
| `unknown` | Timeout, 5xx, 429, **403**, red caída, página de reto de Cloudflare, sin presupuesto, host caído | Se conserva. No suma ni resta |

Un **403 nunca es muerte**: desde la IP de un datacenter suele ser un bloqueo
geográfico o de WAF que no afecta a quien ve el canal desde su casa. Por eso,
antes de darlo por perdido, se prueba con el UA/referer declarados, con uno
genérico y con `Origin`+`Referer` del propio host.

Si la primera variante de la maestra falla (en su playlist **o** en su
segmento), se prueba la siguiente: una variante caída no condena al canal.
En directos con ventana deslizante, si el primer segmento da 404/410 se prueba
el último segmento listado antes de considerar muerto el canal. Además se
respeta `Retry-After` en 429/503 y la cabecera `cf-mitigated: challenge` de
Cloudflare se clasifica siempre como `unknown` en maestra, variante y segmento.

### Protección contra paneles wildcard / placas en bucle

Cada respuesta `alive` guarda una huella corta SHA-256 (`segHash`) de los
primeros bytes del segmento. Si un mismo host devuelve exactamente la misma
huella en muchas URLs distintas (por defecto ≥ 12 URLs y ≥ 80 % de sus
respuestas vivas), se marca como **placa/bucle wildcard** (`host-bucle-placeholder`):

- Los constructores (`tvclub-mega-probe.mjs`, `live-lists-probe.mjs`) y
  `channels-add.mjs` bloquean la entrada de canales falsos de ese host.
- `tvclub-mega-probe.mjs` comprueba primero 3 IDs imposibles (`999991`, `999997`,
  `888883`), frena la expansión si ≥ 25 % de centinelas responden, nunca emite
  nombres anónimos `tvclub <id>` y aplica tope de crecimiento (`maxGrowthFactor`).
- En `channels-prune-probe.mjs`, sus veredictos `alive` se degradan a `unknown`
  para no limpiar strikes falsamente y se emite un aviso `::warning::`.

## Cuándo se descarta

Descartar es irreversible, así que exige acumular evidencia:

1. **Confirmación en la misma ejecución.** Un veredicto `dead` exige una
   segunda sonda idéntica tras una pausa. Si la confirmación ve la señal viva, o
   no da veredicto, el resultado baja a `unknown` y no se descarta nada.
2. **Strikes entre ejecuciones.** Cada muerte suma un strike en
   `.probe/channels-health.json`. El canal cae al acumular:
   - `strikesHard` (por defecto 2) con evidencia dura: 404, playlist vacía,
     segmento fantasma…
   - `strikesSoft` (por defecto 3) con evidencia blanda: DNS, conexión
     rechazada, TLS, 401.
3. **El host tiene que estar sano.** Un host con al menos 5 URLs sondeadas,
   ninguna viva y un 80 % de fallos se considera **caído**: sus muertes no
   cuentan. Un proveedor que se cae no son «N canales muertos».
4. **La tanda tiene que ser creíble.** Si más de la mitad de lo sondeado
   responde «muerto», la tanda no se cree: se anota en el informe y no se
   aplica ningún strike.
5. **Guardas por semilla.** Si el descarte supera el 20 % de la semilla, o la
   semilla quedaría por debajo de su piso, **no se escribe** y el informe lo
   dice. El porcentaje incluye tanto las muertes como las bajas de filtros
   estáticos (nombre, URL, placeholder o logo); una limpieza de metadatos no
   puede saltarse la guarda.
6. **Deportes: nada vivo, nada escrito.** Si ninguna candidata de deportes
   respondió, la semilla se queda como estaba en vez de quedar toda marcada
   «sin verificar».

Sin libro mayor no hay descartes: los strikes no llegan a acumularse. Es un
fallo seguro por diseño. Si el archivo existe pero su JSON está corrupto o no
es un arreglo/objeto del tipo esperado, el verificador se detiene y conserva
las semillas: ya no interpreta una lectura fallida como una semilla vacía. Las
semillas, el libro mayor, la cuarentena y los informes se reemplazan mediante
escritura atómica.

La regeneración de la M3U valida la estructura antes de publicar y evita
reescribirla si solo cambió la fecha. También bloquea una caída superior al
50 % o un crecimiento superior a 4× frente a la lista previa; los umbrales se
pueden ajustar con `--max-drop-pct`, `--max-growth-factor` o, para un cambio
intencional, `--allow-large-change`. `node scripts/m3u-export.mjs --check`
comprueba que el archivo versionado esté sincronizado con las semillas. Para
importar una lista externa se usa la Action independiente **«Importar lista
M3U de canales»**: así una importación no queda acoplada a la tanda completa de
sondas. La Action exige al menos un canal nuevo aprobado, publica un informe
de conteos, valida la M3U regenerada y solo publica después de las pruebas
específicas de importación y playlist. Los constructores de `iptvgo.cc` usan
además una guarda de reducción de semillas
(40 % para mega y 50 % para la semilla regional, configurable con
`CHANNELS_REGEN_MAX_DISCARD_PCT`); si se dispara, dejan intacta la versión
previa y el informe explica el motivo.

## Qué se conserva siempre

- Lo que no se alcanzó a sondear (presupuesto agotado, host con el circuito
  abierto).
- Lo que respondió 403, 429, 5xx o un timeout.
- Lo que estaba en la semilla de deportes y esta vez no dio veredicto: se
  conserva marcado como «sin verificar», no como señal comprobada.
- La semilla de deportes entera si ninguna candidata respondió viva.

## Cuarentena

Lo descartado por muerte confirmada no se pierde: cada entrada va a
`.probe/channels-quarantine.json` con su motivo, su fecha y **su entrada
original**.

Lo que se descarta por un filtro estático (basura, eventos vencidos,
placeholders, nombres inválidos) no es una muerte: en las semillas directas no
entra en la cuarentena, y en las de `iptvgo.cc` entra pero `restore` lo omite
mientras siga cayendo en el mismo filtro. Se recupera regenerando las semillas
desde su fuente.

```sh
node scripts/channels-quarantine.mjs list
node scripts/channels-quarantine.mjs list --seed=lib/data/liveChannelsSeed.json --reason=dns
node scripts/channels-quarantine.mjs restore --seed=lib/data/liveChannelsSeed.json
node scripts/channels-quarantine.mjs restore --reason=maestra-dns
node scripts/channels-quarantine.mjs restore --all --dry-run
node scripts/channels-quarantine.mjs purge --older-than-days=60
```

`restore` reinserta la entrada en su semilla (si la URL no está ya y no vuelve
a caer en un filtro estático) y borra sus strikes, para que la próxima
auditoría lo juzgue desde cero. También cubre los canales de deportes. Acepta
tanto `--flag=valor` como `--flag valor`.

## Añadir y actualizar canales

- **Alta manual o por lotes M3U**:
  ```sh
  npm run channels:add -- --name="Canal 10" --url="https://host/live.m3u8" --logo="https://img/c10.png" --category=nicaragua --export
  npm run channels:add -- --m3u=mi-lista.m3u --default-category=nicaragua --enrich-logos --require-add --export
  npm run channels:add -- --m3u=https://ejemplo.com/lista.m3u --dry-run
  ```
  Exige nombre válido (no vacío, no genérico como `TV`/`FM`/`Sin nombre`/`tvclub N`
  ni URLs) e imagen `https://` válida (tras intentar completarla con logos locales
  de las semillas y, con `--enrich-logos`, desde `iptv-org/database`; rechaza
  `http://`, `data:image;base64` y texto no-URL; usa `--allow-no-logo` solo para
  excepciones manuales). Todos los constructores de CI y la poda (`--require-logo`)
  aplican la misma regla. Limpia nombres y parámetros de seguimiento (`PlaylistM3UCL`, `utm_*`),
  soporta comas en el nombre, `#EXTGRP:`, `#EXTVLCOPT:` y cabeceras en línea
  estilo Kodi (`url|User-Agent=...&Referer=...`), descarta páginas web no HLS
  (`twitch.tv`, `dailymotion.com`, `youtube.com`…), promociona rutas
  `/play/<id>` a `/play/<id>/index.m3u8`, verifica con `lib/channelProbe.js`,
  bloquea hosts wildcard y limpia cuarentena/strikes cuando una URL revive.
  Para importarla desde GitHub Actions, usa la Action independiente
  **«Importar lista M3U de canales»**; primero puedes probarla con `dry_run`.
- **Fusión incremental**: los constructores (`live-lists-probe`, `ent-probe`,
  `tvclub-mega-probe`) fusionan de forma aditiva sin borrar canales previos
  ante fallos puntuales; `iptvgo-seed-build` e `iptvgo-mega-build` conservan
  `playlistOk: true` y omiten URLs actualmente en cuarentena.
- **Caché de veredictos frescos** (`FRESH_VERDICTS_PATH=.probe/fresh-verdicts.json`):
  los constructores comparten sus `alive` recientes (con `segHash`) dentro de
  la misma ejecución de CI para que `channels-prune-probe.mjs` no resondee dos
  veces las mismas señales vivas. `dead` y `unknown` nunca se cachean.

## `iptvgo.cc`: playlist comprobada ≠ señal verificada

Desde CI los segmentos del panel dan 403, así que lo único que se puede
comprobar es que la playlist responda con un manifiesto HLS con entradas. Por
eso esas semillas siguen marcadas `unverified: true` y lo que se anota es
`playlistOk: true` (y si la playlist responde `dead`, se limpia a `false`):

- Las URLs se sondean con **rotación justa** persistida en `ledger.cursors.iptvgo`:
  primero las URLs con strikes pendientes, luego Nicaragua (fijada siempre) y
  después la siguiente ventana del panel, de modo que el 100 % del catálogo se
  audita en tandas sucesivas en vez de repetir siempre las mismas ~1.100 URLs.
- En la lista M3U y en los catálogos, un canal con `playlistOk` ordena por
  delante de los que no se han mirado, pero **no** cuenta como «señal
  verificada» ni entra en el filtro «solo señales verificadas».
- En la fila del stream aparece «🟡 Playlist comprobada» en vez de «⚠️ Sin
  verificar».

## Cómo ejecutarlo

```sh
node scripts/channels-prune-probe.mjs --dry-run          # audita sin escribir nada
node scripts/channels-prune-probe.mjs                    # audita y escribe
node scripts/channels-prune-probe.mjs --only=direct,iptvgo
node scripts/channels-prune-probe.mjs --strikes-hard=3 --max-discard-pct=10
node scripts/channels-prune-probe.mjs --skip-iptvgo-http # solo limpieza estática
```

Opciones: `--dry-run`, `--only=sports,direct,iptvgo`, `--strikes-hard=N`,
`--strikes-soft=N`, `--max-discard-pct=N`, `--max-dead-ratio=N`,
`--budget-ms=N`, `--iptvgo-budget-ms=N`, `--concurrency=N`, `--per-host=N`,
`--timeout-ms=N`, `--confirm-ms=N`, `--skip-iptvgo-http`.

Variables de entorno equivalentes: `SKIP_IPTVGO_HTTP=1`, `IPTVGO_BUDGET_MS`,
`CHANNELS_PRUNE_BUDGET_MS`, `CHANNELS_PRUNE_CONCURRENCY`,
`CHANNELS_PRUNE_TIMEOUT_MS`, `CHANNELS_PRUNE_CONFIRM_MS`,
`CHANNELS_PRUNE_SPORTS_LISTS` (listas de iptv-org alternativas, separadas por
comas) y `CHANNELS_PRUNE_SPORTS_FALLBACKS=0` (no añadir las URL de respaldo).

En `--dry-run` la columna «Después» del resumen es el tamaño que tendría cada
semilla si se escribiera; la columna «Escrita» dice que no se escribió nada.

## Qué escribe

| Archivo | Contenido |
| --- | --- |
| `lib/data/liveChannels*.json` | Semillas podadas (solo si pasan las guardas) |
| `.probe/channels-prune.md` | Informe legible: resumen, motivos, muestras |
| `.probe/channels-prune.json` | El mismo informe en JSON, para auditar |
| `.probe/channels-health.json` | Libro mayor de strikes |
| `.probe/channels-quarantine.json` | Lo descartado, con su entrada original |

Los informes nunca llevan credenciales: las rutas `/live/usuario/clave/` se
redactan.

## Qué cambió respecto al verificador anterior

El verificador anterior descartaba con **una sola lectura** y contaba como
muerto todo lo que no respondiera. En la ejecución del 30-11-2026 eso borró
1.551 canales de `iptvgo.cc` por `timeout` — incluido todo Nicaragua — cuando
lo que ocurría era que el panel limitaba la IP de CI. No había forma de
recuperarlos.

Ahora:

- lo transitorio es `unknown` y se conserva;
- una muerte exige confirmación y strikes acumulados;
- un host caído o una tanda sospechosa no descarta nada;
- hay guardas de proporción y piso por semilla;
- hay cuarentena y restauración;
- se prueban varias variantes de la maestra;
- los canales de deportes descartados también van a la cuarentena;
- `iptvgo.cc` ya no se presenta como «verificado» con solo responder la
  playlist.

Consecuencia práctica: **la primera ejecución tras este cambio no descarta
nada** (el libro mayor empieza vacío) y un canal tarda dos ejecuciones en
caer. Los canales de Nicaragua que se borraron por error vuelven en la
siguiente ejecución, porque los constructores regeneran las semillas desde el
panel antes de la auditoría.

## Límites

- Un canal que solo falla desde la IP de CI (bloqueo geográfico) se conserva:
  es lo correcto para quien lo ve desde su país, pero mantiene en la lista
  señales que desde CI no se pueden reproducir.
- La evidencia blanda (DNS, conexión rechazada) tarda tres ejecuciones en
  descartar.
- Un host con menos de 5 URLs no se beneficia de la regla de «host caído»: sus
  muertes se juzgan una a una.
