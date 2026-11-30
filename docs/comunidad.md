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

## La página de aportes: `/aportar`

`lib/aportarPage.js` (marcado) + `lib/aportar.js` (lógica), enrutada en los dos
runtimes: `api/index.js` y `worker.mjs`. También responde en `/<cfg>/aportar`,
para que un enlace copiado desde una instalación configurada siga funcionando.

- **El navegador no habla con Supabase.** El formulario POSTea al addon y es el
  addon quien llama a `submit_link()` con la clave `anon`, que sigue siendo un
  secreto. Así la clave no se filtra al cliente y se puede validar antes de
  gastar la petición.
- **La obra se pide como enlace o id.** Nadie sabe de memoria un `tt0133093`,
  pero cualquiera copia la URL de IMDb o TMDB; `parseIdentity()` saca el id y, si
  viene de TMDB, también el tipo (`/movie/` o `/tv/`).
- **Validación previa con los mismos códigos que la base.** `bad-handle`,
  `identity-required`, `bad-hash`, `embed-required`, `episode-required`… se
  rechazan sin llamar a Supabase. La base sigue siendo la autoridad: lo que se
  cuela aquí lo vuelve a comprobar ella.
- **Los anfitriones del desplegable salen de `video_hosts`** (`is_active=true`,
  caché de 10 minutos). Si la base no responde se usa `HOSTS_FALLBACK`, la misma
  lista que siembra el SQL, y el formulario sigue siendo usable. El
  pseudo-anfitrión `torrent` no se ofrece: no es un visor.
- **Funciona sin JavaScript.** Los paneles condicionales se ocultan con una clase
  que añade el script; sin él se ven todos y el servidor ignora los campos que no
  aplican (una película siempre se guarda con `scope='title'`).
- **Sin `SUPABASE_URL`/`SUPABASE_ANON_KEY` la página se pinta cerrada**: aviso y
  botón desactivado, y el POST responde 503 en vez de perder el aporte.
- Límite propio de 6 envíos por IP cada 10 minutos. En el Worker es por
  instancia, así que es orientativo; **el límite de verdad es el de la base** (10
  aportes por hora y alias).
- El idioma es obligatorio en la práctica y solo hay cuatro: Latino, Castellano,
  Subtitulado y Portugués. El inglés se descarta a propósito —`hitMatches()`
  rechaza los hits con etiqueta `en`, así que guardarlo sería aceptar un enlace
  que nadie iba a ver.

## El addon

`lib/comunidad.js`, registrado como fuente `comunidad` en las cuatro listas que
vigila `test/providerRegistry.test.js`.

> **Ojo con `lib/streams.js`: no es el camino que se ejecuta.** Ese registro solo
> lo leen los tests y `scripts/sites-live.js`. Una película va por
> `core.handleStream` → `spinoffAddon.handleSpinFlixStream` →
> `fanOutSecondaryProviders`, que tiene las fuentes escritas a mano. Registrar
> `comunidad` solo en el registro la dejaba **inerte**: la base se llenaba de
> aportes aprobados que nadie servía. Por eso la llamada está en
> `lib/spinoffAddon.js` y `test/providerRegistry.test.js` lo comprueba leyendo el
> archivo, además de `test/comunidad.test.js` recorriendo el fan-out entero con la
> red cortada para todo menos para la base.

- **Una petición** a PostgREST por título y, como mucho, `MAX_EXTRACT = 3`
  aperturas de embed. Los torrents y el medio directo no gastan nada, así que
  `rowRank()` los pone delante: en el Worker el presupuesto de subpeticiones es
  lo que escasea.
- El corte lo decide `comunidad.shouldQuery(resolved, cfg)`: hace falta que la
  fuente esté configurada, que el usuario no la haya apagado en `/configure`
  (`cfg.providers`) y que haya identidad (`imdbId` o `tmdbId`). Sin id no se
  pregunta nada, porque la consulta va por id y no por título.
- Un aporte sin `language` sale **sin** `audioLabel` y Stremio no le pone
  distintivo de audio. No se inventa uno: mentir sobre el idioma es peor que no
  decirlo. Con el formulario no pasa (viene «Latino» marcado), pero sí con filas
  importadas a mano.
- Para un episodio concreto se pide temporada y número. Sin ellos la fuente se
  salta (`episode-required`) en vez de servir un pack entero como si fuera el
  capítulo.

## Pendiente y límites conocidos

1. **Nadie llama a `record_check()`.** La página recoge aportes y todo nace
   `pending`, pero sin verificador nada pasa a `approved` y el addon no sirve
   nada. Hace falta el bot: una Edge Function o un cron de GitHub Actions (patrón
   en `.github/workflows/channels-prune.yml`) que recorra `pending_queue` y
   `recheck_queue` con `SUPABASE_SERVICE_ROLE_KEY`. Mientras tanto se puede
   aprobar a mano:
   ```sql
   select public.record_check(<id>, true, null, 'extract');
   ```
2. **`file_index` / `file_name` se guardan pero no se usan.** Sirven para elegir
   un archivo dentro de un pack de temporada, pero el addon **no emite `fileIdx`
   ni `filename`** en sus hits P2P. Hay que comprobar con un cliente real de
   Stremio que el campo hace lo esperado antes de prometer nada.
3. **Numeración absoluta.** Un pack de *Black Clover* puede venir numerado
   121-170 en vez de 2×01-2×50. Resolverlo exige TMDB vivo —ya lo está desde el
   arreglo de `lib/config.js`— y una tabla de equivalencias que aún no existe.
4. **Anfitriones sin extractor.** `video_hosts.has_extractor` es explícito a
   propósito: deducirlo de `base_url` rechazaba los embeds de Byse, que no tiene
   base fija y sí tiene extractor. Con `has_extractor = false` solo se acepta un
   `.m3u8` o `.mp4` directo.
5. **Streamwish, Vidhide, Voe, Doodstream y Mega** están en `SERVER_NAMES` del
   PR #42 pero no tienen extractor: `familyOf()` devuelve `null`. Se dejan fuera
   de la siembra.
6. **`security_invoker`.** Las vistas de cola lo llevan porque una vista se
   ejecuta con los permisos de su dueño y **se salta el RLS** de las tablas que
   lee. Aun así no se concede `select` sobre ellas a `anon`/`authenticated`.
7. **Presupuesto del Worker.** Con la página de aportes el bundle pasa a
   **858 KiB comprimidos** (5758 KiB en crudo), y el plan gratuito corta en
   1 MiB. La hoja de estilo se comparte con `/configure` en `lib/pageStyles.js`
   para no pagarla dos veces; conviene tener el número presente antes de añadir
   otra página.

## Tests

- `test/comunidad.test.js` (15): la consulta de PostgREST, el orden por coste, la
  conversión a hit P2P y directo, el corte de `shouldQuery()` y **el fan-out real
  de `spinoffAddon` sirviendo los aportes** con la red cortada para todo menos
  para la base. Ese último es el que falla si se desenchufa la fuente.
- `test/aportar.test.js` (21): identidad por enlace, normalización de idioma y
  trackers, lectura del cuerpo, validación previa, el envío y sus errores, la
  página (campos, escapado, banner, paneles sin JS) y la caché de anfitriones.
  Incluye el **contrato con el SQL**: compara los parámetros que manda el
  JavaScript con la firma de `submit_link()` leída de
  `supabase/comunidad.sql`, porque renombrar un parámetro en la base rompía el
  envío en silencio.
- `test/providerRegistry.test.js` vigila que la fuente esté en las cuatro listas
  **y** enganchada en `lib/spinoffAddon.js` y en las dos rutas de `/aportar`.

`npm test`: **165/165**.
