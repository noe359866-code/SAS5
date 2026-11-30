# Aportes de la comunidad (Supabase)

Estado: **esquema y lector listos** (29-11-2026). Falta que el operador aplique
el SQL y configure las dos variables; sin ellas la fuente no entra al fan-out.

Otras personas aportan enlaces —embeds y torrents— para películas y series. Cada
aporte queda a nombre de quien lo envió, se verifica automáticamente y solo se
publica si está vivo. El addon los sirve como una fuente más, apagable desde
`/configure`.

## Puesta en marcha

```bash
# 1. Esquema. Es idempotente: se puede ejecutar entero varias veces.
psql "$SUPABASE_DB_URL" -f supabase/comunidad.sql
#    (o pegar el archivo en el SQL Editor del panel de Supabase)

# 2. Claves del addon. Solo URL y clave anon: el RLS limita la lectura a
#    status='approved' AND is_working=true.
npx wrangler secret put SUPABASE_URL
npx wrangler secret put SUPABASE_ANON_KEY
```

`service_role` **no** va en el addon. La usan el bot y el webhook, que corren
fuera (Edge Function o Database Webhook).

### Orden de ejecución si también se aplica el PR #42

Este archivo va **primero**. El `supabase/schema.sql` del PR #42 crea un trigger
que ejecuta `set_updated_at()` pero no define la función, así que en una base
nueva falla con `function set_updated_at() does not exist`. Aquí se define en el
bloque 0. En la práctica `comunidad.sql` es un superconjunto: con él solo basta.

Si la tabla del PR #42 ya existe, el archivo la migra: añade las columnas que
faltan, quita el `NOT NULL` de `embed_url` y `host_code` (un torrent no tiene
ninguna de las dos), corrige el `scope` de las filas heredadas y añade las
restricciones nuevas comprobando `pg_constraint`, porque `ADD CONSTRAINT` no
tiene `IF NOT EXISTS`.

## El modelo

Una sola tabla, `video_host_links`, para las dos clases de aporte:

| `link_kind` | Qué lleva | Qué publica el addon |
| --- | --- | --- |
| `embed` | `host_code` + `embed_url` | medio directo si la URL ya es `.m3u8`/`.mp4`; si no, se abre con `lib/extractors.js` |
| `torrent` | `info_hash` + `trackers[]` | stream P2P: el addon ya acepta `infoHash` de 40 hexadecimales con `sources` de prefijo `tracker:` |

Los **torrents no necesitaron código nuevo**: `lib/spinoffAddon.js` ya emitía
ese formato y `validHits` ya lo validaba.

### Alcance: por qué hace falta `scope`

El esquema del PR #42 exigía `season >= 1 AND episode >= 1` en toda fila de
serie. Eso impedía lo más útil que puede aportar alguien: **un pack de
temporada completa**. Con un pack, una temporada de 8 capítulos son 1 fila en
vez de 8 idénticas.

| `scope` | `season` | `episode` | Sirve para |
| --- | --- | --- | --- |
| `episode` | ≥1 | ≥1 | el capítulo exacto |
| `season` | ≥1 | nulo | pack de la temporada |
| `title` | nulo | nulo | una película, o la serie completa |

Una película solo admite `title`. El lector pide los tres alcances a la vez en
un único `or=` de PostgREST: un pack de temporada también vale para el capítulo
que se está buscando.

### El donante es una persona

`contributors.handle` (único, `^[a-z0-9._-]{2,32}$`) con contacto opcional y
`is_blocked`. Todo aporte queda atado a su `contributor_id`, y
`contributor_stats` es una vista pública con cuántos enlaces de cada persona
siguen vivos. Borrar a un contribuidor no borra sus enlaces: pierden la autoría
(`ON DELETE SET NULL`).

## Entrada y verificación

**`submit_link()`** es la única puerta pública (`security definer`,
`search_path=public`, concedida a `anon`). Todo lo que entra por ahí nace
`status='pending'`: nadie puede publicar un enlace directamente, ni con la clave
anon. Comprueba donante, ritmo (10 aportes/hora), identidad, alcance y carga
útil, y devuelve `{ok, id, status}` o `{ok:false, error}`.

**`record_check()`** es la única puerta de verificación y solo la tiene
`service_role`. Un enlace en cola se rechaza de una; uno ya publicado aguanta
**3 fallos** antes de caer, para que un corte puntual del anfitrión no borre un
enlace bueno. Cada comprobación queda en `link_checks`.

### La regla única

El bot no intenta adivinar de qué obra es un enlace: **comprueba que esté vivo**.

| Qué ve | Resultado |
| --- | --- |
| medio directo (`.m3u8`/`.mp4`) | `approved` |
| 403 / 404 / timeout | `rejected`, `dead-embed` |
| 200 pero sin medio dentro | `rejected`, `no-media` |
| torrent sin semillas | `rejected`, `no-seeds` |
| hash que no son 40 hexadecimales | `rejected`, `bad-hash` |

`source_page_url` es **opcional**: es la única manera de que un humano pueda
comprobar la procedencia, pero un embed de Mixdrop o Filemoon no declara de qué
película es, así que exigirlo habría convertido cada aporte en una investigación.

> **Consecuencia, dicha claro:** el bot no detecta un aporte que apunta a otra
> obra. Detecta enlaces muertos. Un enlace vivo pero equivocado se publica y
> hace falta un moderador humano para quitarlo.

Puede correr **síncrono en el webhook** de Supabase (Database Webhook → Edge
Function al insertar en `video_host_links`) más una Action con cron semanal que
recorra `recheck_queue`. Patrón de cron en el repo: `.github/workflows/channels-prune.yml`.

## El addon

`lib/comunidad.js`, registrado como fuente `comunidad` en las cuatro listas que
vigila `test/providerRegistry.test.js`.

- **Una petición** a PostgREST por título y, como mucho, `MAX_EXTRACT = 3`
  aperturas de embed. Los torrents y el medio directo no gastan nada, así que
  `rowRank()` los pone delante: en el Worker el presupuesto de subpeticiones es
  lo que escasea.
- Sin `SUPABASE_URL`/`SUPABASE_ANON_KEY` la fuente **sale del fan-out**
  (`activeProviders`), en vez de gastar una llamada por título en devolver
  «no configurado».
- Un aporte sin `language` sale **sin** `audioLabel`: el resto del addon lo
  pinta como «Latino (sin verificar)», que es lo honesto.
- Para un episodio concreto se pide temporada y número. Sin ellos la fuente se
  salta (`episode-required`) en vez de servir un pack entero como si fuera el
  capítulo.

## Pendiente y límites conocidos

1. **`file_index` / `file_name` se guardan pero no se usan.** Sirven para elegir
   un archivo dentro de un pack de temporada, pero el addon **no emite `fileIdx`
   ni `filename`** en sus hits P2P. Hay que comprobar con un cliente real de
   Stremio que el campo hace lo esperado antes de prometer nada.
2. **Numeración absoluta.** Un pack de *Black Clover* puede venir numerado
   121-170 en vez de 2×01-2×50. Resolverlo exige TMDB vivo —ya lo está desde el
   arreglo de `lib/config.js`— y una tabla de equivalencias que aún no existe.
3. **Anfitriones sin extractor.** `video_hosts.has_extractor` es explícito a
   propósito: deducirlo de `base_url` rechazaba los embeds de Byse, que no tiene
   base fija y sí tiene extractor. Con `has_extractor = false` solo se acepta un
   `.m3u8` o `.mp4` directo.
4. **Streamwish, Vidhide, Voe, Doodstream y Mega** están en `SERVER_NAMES` del
   PR #42 pero no tienen extractor: `familyOf()` devuelve `null`. Se dejan fuera
   de la siembra.
5. **`security_invoker`.** Las vistas de cola lo llevan porque una vista se
   ejecuta con los permisos de su dueño y **se salta el RLS** de las tablas que
   lee. Aun así no se concede `select` sobre ellas a `anon`/`authenticated`.

## Tests

`test/comunidad.test.js` (12) cubre la consulta de PostgREST, el orden por
coste, la conversión a hit P2P y directo, y que la fuente no se consulte sin
configurar. `test/providerRegistry.test.js` vigila que esté en las cuatro
listas. `npm test`: 140/140.
