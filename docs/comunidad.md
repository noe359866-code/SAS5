# Aportes de la comunidad (Supabase)

Estado (30-11-2026): **esquema, lector, página `/aportar` y verificador
listos**. El circuito está completo; lo que falta son los dos secretos en el
sitio donde corra cada pieza.

Otras personas aportan enlaces —embeds y torrents— para películas y series. Cada
aporte queda a nombre de quien lo envió, se verifica automáticamente y solo se
publica si está vivo. El addon los sirve como una fuente más, apagable desde
`/configure`.

Las cuatro piezas y dónde vive cada una:

| Pieza | Dónde | Qué clave |
| --- | --- | --- |
| Esquema y reglas | `supabase/comunidad.sql` | — |
| Página de aportes | `/aportar` (`lib/aportar*.js`) | pública |
| Fuente que sirve | `lib/comunidad.js` + `lib/spinoffAddon.js` | pública |
| Verificador | `scripts/verificar-aportes.mjs` + `lib/verificar.js` | **secreta** |
| Poda de descartados | `scripts/podar-descartados.mjs` + `.github/workflows/podar-descartados.yml` | **secreta** |

## Puesta en marcha

```bash
# 1. Esquema. Es idempotente: se puede ejecutar entero varias veces, también
#    encima de una base que ya tenga la versión anterior (migra lo que falta).
psql "$SUPABASE_DB_URL" -f supabase/comunidad.sql
#    (o pegar el archivo en el SQL Editor del panel de Supabase)

# 2. Clave PÚBLICA del addon. Solo esta: la URL del proyecto ya viaja en
#    [vars] de wrangler.toml, así que se despliega sola y no se configura a mano.
#    El RLS limita la lectura a status='approved' AND is_working=true.
npx wrangler secret put SUPABASE_ANON_KEY        # o SUPABASE_PUBLISHABLE_KEY

# 3. Clave SECRETA, solo donde corra el verificador (nunca en el Worker):
#    en local o en .env, y en GitHub → Settings → Secrets → Actions.
node scripts/verificar-aportes.mjs --dry-run     # mira sin escribir nada
node scripts/verificar-aportes.mjs               # verifica y anota
```

### Por qué `/aportar` sale «cerrado»

El mensaje 🔒 **Los aportes están cerrados** significa una sola cosa:
`config.comunidadConfigured` es `false`, es decir, faltan `SUPABASE_URL` o la
clave pública en **ese runtime**.

La trampa habitual es el `.env`. Ese archivo lo lee `dotenv` **solo en Node**
(`server.js`), y está en `.gitignore`: nunca se commitea y nunca llega a
Cloudflare. El Worker desplegado en `*.workers.dev` no lo ve, así que una
instalación que funciona en `localhost:7000` puede salir cerrada en producción.
Son dos configuraciones distintas:

| Runtime | de dónde lee las variables |
| --- | --- |
| Express (`node server.js`) | `.env` local o el entorno del proceso |
| Worker (`*.workers.dev`) | `[vars]` de `wrangler.toml` + secretos de Cloudflare |

Para saber qué falta sin adivinar:

```bash
curl -s https://<tu-worker>.workers.dev/healthz | jq .comunidad
# {"configured":false,"missing":["SUPABASE_ANON_KEY"],"aportar":"/aportar"}
```

`missing` nombra las variables ausentes, nunca sus valores —y el banner de
`/aportar` dice lo mismo. Si `missing` sale vacío y `configured` sigue en
`false`, el despliegue es anterior a este diagnóstico: vuelve a desplegar.

La URL ya no puede faltar en el Worker porque va en `[vars]` de
`wrangler.toml`. Si se cambia de proyecto Supabase se edita ahí, no en
Cloudflare. La clave sigue siendo un secreto y se pone una vez; sobrevive a los
despliegues posteriores, incluidos los de Workers Builds.

### Los dos nombres de clave

Supabase convive con dos juegos y `lib/config.js` acepta los dos:

| Nombre | Formato | Para qué |
| --- | --- | --- |
| `SUPABASE_ANON_KEY` | JWT antiguo | addon: leer y enviar aportes |
| `SUPABASE_PUBLISHABLE_KEY` | `sb_publishable_…` | ídem (nombre nuevo) |
| `SUPABASE_SECRET_KEY` | `sb_secret_…` | **solo** el verificador |
| `SUPABASE_SERVICE_ROLE_KEY` | JWT antiguo | ídem (nombre viejo) |

`SUPABASE_JWKS_URL` no hace falta: sirve para validar sesiones de usuario y aquí
no hay cuentas, solo un alias. Por lo mismo **no se instala `@supabase/server`**:
es un paquete de auth (JWKS, OAuth, middleware) que no resuelve nada de esto y
medido en el bundle suma **+178 KiB comprimidos**, dejando el Worker en
1036 KiB de un tope de 1 MiB del plan gratuito. No desplegaría. El addon habla
con PostgREST por `fetch`, que funciona igual en Node y en workerd sin
dependencias.

La clave pública puede ir en el `.env` local (está en `.gitignore`, y el repo es
público). La secreta, en ningún sitio que se commitee.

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

El verificador no intenta adivinar de qué obra es un enlace: **comprueba que esté
vivo**. Lo implementa `lib/verificar.js` (el SQL solo guarda y cuenta).

| Qué ve | Resultado |
| --- | --- |
| medio vivo: `.m3u8` que responde, `.mp4` que responde, o visor que se deja abrir | `approved` |
| 401 / 403 / 404 / 410 / 451 | `rejected`, `dead-embed` |
| responde pero dentro no hay medio | `rejected`, `no-media` |
| torrent con 0 semillas en un tracker HTTP | `rejected`, `no-seeds` |
| hash que no son 40 hexadecimales | `rejected`, `bad-hash` |
| timeout, 429, 5xx, red caída | **sin veredicto**: no se anota nada |

El último caso es el que más importa y no estaba en el diseño original. Un fallo
transitorio **no** rechaza el aporte: se deja pendiente y se reintenta en la
siguiente tanda. Rechazar de una habría tirado enlaces buenos porque el
anfitrión iba lento ese minuto, y un `pending` que `record_check()` marca
`rejected` no vuelve solo a la cola.

### Fiabilidad del veredicto

Ningún enlace se rechaza por una única lectura. La disciplina de doble sonda de
`lib/verificar.js` es esta:

- Lo transitorio (5xx, 429, timeout, red caída, reto de Cloudflare —la cabecera
  `cf-mitigated: challenge`—) se **reintenta** `VERIFICAR_RETRIES` veces
  (defecto **1**) con espera exponencial y jitter; si el anfitrión manda
  `Retry-After` se respeta (en segundos o como fecha HTTP, con tope de 8 s).
- Todo veredicto de muerte —401/403/404/410/451, `no-media`, `no-seeds`— exige
  una **confirmación**: una segunda sonda idéntica tras `VERIFICAR_CONFIRM_DELAY_MS`
  (defecto **2 s**). Si discrepa (una sonda ve vivo y otra muerto) o no da
  veredicto, el aporte queda pendiente y no se anota nada. Un 401/403 sigue
  siendo motivo de rechazo, pero ya nunca por una sola lectura.
- Los reintentos y la confirmación van con **cabeceras de navegador completas**
  (`Sec-Fetch-*`, `Sec-Ch-Ua*`, `Accept-Language`…), que es lo que distingue a
  un Chrome real de un script tras un cortafuegos de datacenter.
- `detail.attempts` deja constancia de cada sonda (intento, ms, resultado — sin
  URLs) para auditar después por qué se aprobó o se rechazó un enlace.
- Un motivo de tipo `http-NNN`/`fetch-error`/`timeout` devuelto por un extractor
  o por el escáner genérico no se traduce en «no-media»: 401/403/404/410/451 →
  `dead-embed` (tras confirmación) y el resto → transitorio (pendiente).
- Los rechazos **deterministas** (hash que no son 40 hexadecimales, `embed_url`
  ausente o que no es HTTP/HTTPS) no llevan confirmación: no dependen de la red.
- La misma regla vale para la línea de comandos: sin veredicto (`ok: null`) el
  `--id` no llama a `record_check()` (antes sí lo hacía, y `Boolean(null)`
  habría votado «muerto» — un rechazo sin motivo).
- Los tres mandos (`VERIFICAR_RETRIES`, `VERIFICAR_CONFIRM_DELAY_MS`,
  `VERIFICAR_RETRY_BASE_MS`) son exclusivos del verificador: el Worker no los usa.

Nada de esto cambia los motivos que anota: siguen siendo los de
`record_check()` (`dead-embed`, `no-media`, `no-seeds`, `bad-hash`).

De un torrent sin tracker HTTP no se pueden contar semillas (los trackers UDP no
se raspan desde aquí sin un socket crudo). Se aprueba con `detail.seeds = null` y
la nota a la vista: mejor un torrent que quizá no descargue que ninguno, y si
alguien lo marca como muerto, `record_check()` lo retira a los tres fallos.

`source_page_url` es **opcional**: es la única manera de que un humano pueda
comprobar la procedencia, pero un embed de Mixdrop o Filemoon no declara de qué
película es, así que exigirlo habría convertido cada aporte en una investigación.

> **Consecuencia, dicha claro:** el verificador no detecta un aporte que apunta a
> otra obra. Detecta enlaces muertos. Un enlace vivo pero equivocado se publica y
> hace falta un moderador humano para quitarlo.

### Dónde corre

```bash
node scripts/verificar-aportes.mjs --dry-run          # mira sin escribir
node scripts/verificar-aportes.mjs --queue both --limit 100
node scripts/verificar-aportes.mjs --id 42            # un aporte concreto
```

Y en GitHub Actions: `.github/workflows/verificar-aportes.yml`, cada 6 horas los
pendientes y una vez al día el repaso de lo publicado. Necesita `SUPABASE_URL` y
`SUPABASE_SECRET_KEY` en los secretos del repo; sin ellos avisa con un *warning*
y termina en verde, para no llenar el correo de cruces rojas. Los `schedule` de
GitHub solo corren en la rama por defecto: **no hace nada hasta fusionarse en
`main`**.

No corre dentro del addon a propósito: hace falta la clave secreta, que salta el
RLS, y en el Worker no debe estar.

### Poda de descartados

Lo que el bot rechaza no tiene por qué quedarse en la base para siempre. El
mismo script que corre como paso final del verificador,
`scripts/podar-descartados.mjs`, hace un `DELETE` sobre `video_host_links` con el
filtro exacto `status='rejected' and moderated_kind='bot'`:

- El historial de comprobaciones (`link_checks`) cae en cascada por la FK
  `link_checks_link_fkey ... on delete cascade`.
- Los rechazos hechos **a mano** por un moderador (`moderated_kind='human'`) se
  conservan siempre: son la trazabilidad de una decisión consciente.
- Lo que se pierde: el recuento de «rechazados» en `contributor_stats` y la
  posibilidad de revivir esas filas con `record_check(id, ok)`. Es lo que se
  pidió; por eso el filtro alcanza solo a lo que rechazó el bot.

Corre en tres sitios, siempre el mismo código, con las mismas dos claves del
verificador (`SUPABASE_URL` + `SUPABASE_SECRET_KEY`; sin ellas, warning y verde):

1. **Tras cada aporte** — `/aportar` dispara un `repository_dispatch`
   (`aporte-recibido`) y `.github/workflows/podar-descartados.yml` hace el
   borrado. Para que el aviso salga del despliegue hacen falta dos variables en
   el runtime del addon (el token es de **GitHub**, no de Supabase):
   `GITHUB_DISPATCH_TOKEN` — granular: «Actions» en lectura y escritura sobre
   este repo; clásico: `repo` o `public_repo` — y `GITHUB_REPOSITORY` como
   `owner/nombre`. En el Worker la URL repo va en `[vars]` de `wrangler.toml` y
   el token con `npx wrangler secret put GITHUB_DISPATCH_TOKEN`. Sin ellas el
   aviso se omite en silencio y sigue el cron. El aviso lleva un límite por
   proceso (uno cada 5 minutos) para que una ráfaga de envíos no genere una
   ejecución por enlace.
2. **Cron diario a las 06:17 UTC** — `schedule` en el mismo workflow, por si el
   aviso no llegó o el token nunca se puso.
3. **Paso final del verificador** — `verificar-aportes.yml` ejecuta el podado
   tras cada tanda (`if: always()`), así que lo que la tanda acaba de rechazar
   no se acumula.

Y a mano:

```bash
node scripts/podar-descartados.mjs --dry-run   # solo cuenta, no borra
node scripts/podar-descartados.mjs             # cuenta y borra
```

Para el disparo por aporte hace falta un token con permiso para crear
`repository_dispatch`. Ojo: tanto los `schedule` como los `repository_dispatch`
solo ejecutan workflows presentes en la rama por defecto — esto no hace nada
hasta fusionarse en `main`. El workflow manual (`workflow_dispatch`, con opción
`dry-run`) sí se puede lanzar desde cualquier rama una vez presente en ella.

## Los anfitriones: `video_hosts.extract_mode`

Tres niveles, porque «tiene extractor» era un sí/no que no daba para la realidad:

| `extract_mode` | Qué hace el addon | Cuáles |
| --- | --- | --- |
| `dedicated` | Extractor propio en `lib/extractors.js`, con su coste medido. **Se ofrecen primero** («Recomendados · funcionan mejor») | Byse, Mixdrop, Mp4upload, Ok.ru, Streamtape, Videohel, VidHide, VidHide Pro, FileLions (+ `torrent`, que no es visor) |
| `generic` | Abre la página y busca el medio en el HTML con `extractGeneric()`. **Se ofrecen después** («Pueden funcionar · se comprueban al enviar») | Filemoon, Vihidrive, Vimeos, Videasy, Doodstream, Uqload, YourUpload, Dropload, Netu, DHC Play, DSVPlay, Luluvid, UPNShare, Embed69, Firestream |
| `none` | Nada: está medido como no extraíble. **Descartados**: no se ofrecen en `/aportar` y `submit_link()` los rechaza con `host-discarded` | Streamwish, Voe, PowVideo, HgLink, HgCloud |

VidHide, VidHide Pro y FileLions estaban en `none` y salieron: comparten
reproductor y publican el medio dentro de un packer de Dean Edwards, bajo las
claves `hls4`/`hls2`. La receta viene de `VidHideExtractor.kt` del proyecto
[streamflix-reborn2/streamflix](https://git.gay/streamflix-reborn2/streamflix),
que los resuelve en Android así: una petición, desempaquetar y leer esas claves.
Aquí no hizo falta código nuevo de desempaquetado —`fromPacker()` ya vivía en
`lib/mediaParse.js`—; lo que los bloqueaba era la lista `OPAQUE` de
`lib/extractors.js`, que cortaba **antes** de hacer ninguna petición.

**PowVideo y Voe salieron de la lista y volvieron, y el viaje valió la pena: ahora
están medidos.** De PowVideo no había una sola sonda; lo único documentado era que
sus embeds aparecían en una ficha (`.probe/players-v6.json`), y de ahí salió la nota
«Cloudflare 403 o muro JS de 100 KB por petición», que nadie comprobó. De Voe había
peor: un **404 de 118 KB** con el embed ya caducado, leído como «opaco».

Salieron a `generic` con el argumento de que, sin medida, la clasificación honesta
era «no lo sé». La sonda del 30-11-2026 (`.probe/opacos.md`, `npm run probe:opacos`)
dijo esto:

| Visor | Medida | Veredicto |
| --- | --- | --- |
| Streamwish / HgLink / HgCloud | 200 · 819 B · «Loading…» · 1 script `/main.js?v=1.1.9` | `opaco`: el vídeo lo monta ese `main.js`, no hay nada que leer |
| Voe | 200 · 125 KB · salta a `caseyseemavoid.com` · medio en un JSON cifrado | `hay-api`: el medio existe, va cifrado con rutina propia |
| PowVideo | 403 · «Just a moment…» · `cf-mitigated: challenge` | `sin-medida`: reto de Cloudflare desde IP de centro de datos |

Así que los dos volvieron a `none`, pero ya no por una corazonada: por su medida. En
el caso de Voe la sonda encontró además algo que cambió el addon: el único `.mp4` de
su HTML es un **clip de muestra** (Big Buck Bunny en `test-videos.co.uk`). Ese archivo
responde 200 y es vídeo de verdad, así que el verificador lo habría aprobado y en
Stremio habría salido un corto de diez segundos en vez de la película. Un enlace
rechazado se nota; servir relleno, no. Por eso `isDirectMedia()` descarta ahora los
clips de muestra.

**La regla, escrita:** no se siembra `none` sin una sonda en `.probe/` que lo
respalde, y no se saca de `OPAQUE` sin otra que diga que sí. Para eso está
`npm run probe:opacos`, que abre el embed, sigue su salto de HTML, desempaqueta su
`main.js` y distingue medio real de relleno:

```sh
npm run probe:opacos                 # los cinco de la lista, con varios candidatos
npm run probe:opacos -- <embed>…     # los enlaces que tú elijas
```

Y como el sandbox donde se programa no tiene salida a esos dominios, la sonda corre
en GitHub Actions: el workflow `Sonda de visores opacos` la lanza al empujar el
script y devuelve el informe a la rama, con el HTML medido en `.probe/html/`. Ahí se
puede leer el payload cifrado de Voe sin volver a pedirlo.

Vale la pena desconfiar de la medida que los había condenado: en
`.probe/poseidonhd2.md` siete visores distintos (voesx, doodstream, streamwish,
vidhide, vidara, filemoon, netu) respondieron con páginas de entre 10810 y
10823 bytes —todas a menos de 13 bytes entre sí— y todos se anotaron como
`opaque (JS / Cloudflare)`. Siete reproductores diferentes no sirven páginas del
mismo tamaño; eso es una página anti-bots repetida siete veces. Los cinco que
siguen en `none` tienen ya su propia sonda, que es la que vale; la de las páginas
iguales no medía nada.

**El booleano `has_extractor` se deriva** con `update … set has_extractor =
(extract_mode = 'dedicated')` al final del seed, no se escribe a mano. La versión
anterior decía que Filemoon, Vihidrive, Vimeos y Videasy tenían extractor y
`lib/extractors.js` no lo tiene: `submit_link()` los aceptaba, `rowRank()` los
ponía delante, `extractEmbed()` devolvía `unsupported-host` y el aporte
**aprobado no servía nada**. Un enlace muerto en Stremio con aspecto de vivo.

La lista `generic` sale de la investigación del repo (`docs/poseidonhd2.md`,
`docs/animeav1.md`, `docs/pelisplus.md`, `docs/otakustv.md`,
`docs/flixlatam-cuevana.md`), no de oídas. Dos salvedades dichas claro:

- **Doodstream** dio 403 de Cloudflare en la medición de poseidonhd2. Está en
  `generic` porque desde otras webs puede responder, y porque decide el
  verificador, no la lista: si no sale medio, se rechaza solo.
- **Firestream** no aparece en ninguna investigación del repo. Se da de alta
  porque las webs lo usan, pero está sin medir.

`base_url` se deja `null` cuando no hay una base canónica segura: ninguna lógica
lo usa y es mejor un hueco que una URL inventada. Los anfitriones de descarga
(Mega, 1Fichier, TransferIt) se quedan fuera: no son visores y el addon no
reproduce descargas.

Dar de alta uno nuevo es una fila en el seed o un `INSERT` a mano; `/aportar` lee
la tabla en cada visita (caché de 10 minutos), así que aparece solo.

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
  pseudo-anfitrión `torrent` no se ofrece: no es un visor. Tampoco se ofrecen
  los `none` (PowVideo, Voe, Streamwish, HgLink, HgCloud): están medidos como
  no extraíbles, el seed los desactiva y un POST que los nombre se rechaza
  con `host-discarded` sin gastar la petición. El selector agrupa lo que queda
  de mejor a peor: «Recomendados · funcionan mejor» (`dedicated`) y «Pueden
  funcionar · se comprueban al enviar» (`generic`).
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

### La interfaz

Cuatro tarjetas seguidas eran una tira larga sin más referencia que los números:
ni se sabía cuánto quedaba, ni cómo iba a quedar el aporte. La página lleva
ahora tres cosas, todas de mejora progresiva —sin JavaScript se ve igual de
completa, solo que sin el resumen:

- **Índice de pasos** (`<nav class="stepnav">`) con anclas a `#paso-1…4`, pegado
  bajo la cabecera en escritorio y desplazable en horizontal en el móvil. Marca
  `aria-current="step"` con un `IntersectionObserver` y `data-done="1"` cuando el
  paso ya tiene lo que necesita (1: visor + URL o hash; 2: obra; 4: alias). El 3
  son detalles opcionales y no se marca nunca: un paso «pendiente» que no hace
  falta es ruido.
- **Resumen en vivo** en el lateral: visor, obra, episodio y una previsualización
  de la fila tal como la pintará Stremio (`tt0133093 · Mixdrop · Latino · 1080p`).
  El donante enviaba a ciegas; esto es lo primero que ve de su propio aporte.
- **Barra inferior** en móvil con el envío siempre a mano. Usa
  `<button form="aporteForm">`, así que sigue habiendo **un solo** `<form>`.

Además: el banner de resultado recibe el foco al volver del POST (si no, quien
navega con teclado aterriza arriba y no sabe si entró), la referencia se puede
copiar con un botón que solo existe con JavaScript, y hay enlace de salto al
formulario para lectores de pantalla.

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

1. **Los anfitriones `generic` están sin medir.** `extractGeneric()` se prueba en
   la suite con HTML de pega, pero no contra Doodstream, Firestream o los demás
   de verdad: este entorno no tiene salida a esos dominios. Quien los mide es el
   verificador en su primera tanda real, y no hay riesgo de publicar basura: lo
   que no dé medio se rechaza solo. Para saber cuáles merecen un extractor
   dedicado, aporta un par de enlaces de cada uno y mira qué dice
   `node scripts/verificar-aportes.mjs --dry-run`.
2. **Semillas de torrent, solo por tracker HTTP.** Los trackers UDP (la mayoría
   hoy) no se raspan sin un socket crudo, que ni el Worker ni Actions dan. Un
   torrent sin tracker HTTP se aprueba con `detail.seeds = null`: si no descarga,
   los tres fallos de `record_check()` lo retiran.
3. **`file_index` / `file_name` se guardan pero no se usan.** Sirven para elegir
   un archivo dentro de un pack de temporada, pero el addon **no emite `fileIdx`
   ni `filename`** en sus hits P2P. Hay que comprobar con un cliente real de
   Stremio que el campo hace lo esperado antes de prometer nada.
4. **Numeración absoluta.** Un pack de *Black Clover* puede venir numerado
   121-170 en vez de 2×01-2×50. Resolverlo exige TMDB vivo —ya lo está desde el
   arreglo de `lib/config.js`— y una tabla de equivalencias que aún no existe.
5. **Los anfitriones `none` están descartados, y ahora se sabe por qué.**
   Streamwish, HgLink y HgCloud son el mismo reproductor: 819 B con un
   `/main.js?v=1.1.9` y nada dentro. Voe cifra el medio con una rutina propia y
   solo publica un clip de relleno. PowVideo devuelve un reto de Cloudflare a
   cualquier IP de centro de datos (el runner y el Worker). Es la lista
   `OPAQUE` de `lib/extractors.js`. Ya no se ofrecen en `/aportar` y
   `submit_link()` los rechaza con `host-discarded`: aportar su visor solo
   generaba un rechazo del verificador. Lo que **no** vale es meter ahí
   un anfitrión sin sonda —pasó con VidHide, y con PowVideo y Voe al revés—: el
   criterio es `.probe/opacos.md`, no una corazonada.

   Si alguien tiene el `.m3u8`/`.mp4` directo de uno de estos anfitriones, lo
   pega con cualquier recomendado elegido: el addon lo sirve tal cual sin
   abrir ningún visor. Para una base que aún no aplicó la desactivación, la
   regla vieja sigue viva como defensa: un `none` activo solo acepta medio
   directo (extensión seguida de fin de cadena, `?` o `#`, o la forma
   `/m3u8/<token>` que `isDirectMedia()` ya da por buena).
6. **`security_invoker`.** Las vistas de cola lo llevan porque una vista se
   ejecuta con los permisos de su dueño y **se salta el RLS** de las tablas que
   lee. Aun así no se concede `select` sobre ellas a `anon`/`authenticated`.
7. **Presupuesto del Worker.** El bundle está en **859.35 KiB comprimidos**
   (5762 KiB en crudo) y el plan gratuito corta en 1 MiB. La hoja de estilo se
   comparte con `/configure` en `lib/pageStyles.js` para no pagarla dos veces, y
   el verificador no cuenta porque vive fuera del Worker. Quedan unos 165 KiB de
   margen: conviene tener el número presente antes de añadir otra página.
8. **Identidad sin comprobar.** El verificador no visita `source_page_url`, así
   que un enlace vivo pero de otra obra se publica. Es la decisión de diseño que
   sigue en pie; cambiarla exige hacer obligatorio ese campo y visitarlo.

## Tests

- `test/comunidad.test.js` (15): la consulta de PostgREST, el orden por coste, la
  conversión a hit P2P y directo, el corte de `shouldQuery()` y **el fan-out real
  de `spinoffAddon` sirviendo los aportes** con la red cortada para todo menos
  para la base. Ese último es el que falla si se desenchufa la fuente.
- `test/aportar.test.js` (40): identidad por enlace, normalización de idioma y
  trackers, lectura del cuerpo, validación previa, el envío y sus errores, la
  página (campos, escapado, banner, paneles sin JS), la caché de anfitriones y
  el descarte de los `none` (no se ofrecen, se rechazan con `host-discarded`
  sin gastar la petición, y el selector agrupa de mejor a peor). Tres
  **contratos con el SQL**: los parámetros que se mandan contra la firma de
  `submit_link()`, la lista de respaldo de anfitriones contra el seed, y que
  el seed desactiva los `none` con `host-discarded` en la función. Además, el
  mensaje de `no-extractor` tiene que nombrar el anfitrión.
- `test/verificar.test.js` (39): el criterio de vida o muerte por tipo de enlace,
  el scrape de trackers, que un fallo transitorio **no** rechace el aporte, que lo
  sin veredicto no se anote, el `--dry-run`, los motivos que
  `record_check()` acepta (otro contrato con el SQL) y la disciplina de doble
  sonda: reintento ante 5xx/429 con `Retry-After` respetado, muerte solo tras
  confirmación, discrepancia → pendiente, reto de Cloudflare nunca rechaza,
  clasificación de motivos de extractor (`http-5xx`/`fetch-error` → pendiente;
  `http-404` → `dead-embed`), constancia en `detail.attempts`.
- `test/podar.test.js` (13): el podado —que el filtro viaja exacto
  (`rejected` + `moderated_kind='bot'`), que el `--dry-run` no borra, que el
  historial cae en cascada (contrato con la FK del SQL), que un fallo del DELETE
  se ve rojo— y el aviso por `repository_dispatch` tras un aporte: solo con
  token configurado, nunca tumba el envío, un aviso por tanda y nada si el
  aporte fue rechazado.
- `test/providerRegistry.test.js` vigila que la fuente esté en las cuatro listas
  **y** enganchada en `lib/spinoffAddon.js` y en las dos rutas de `/aportar`.

`npm test`: **260/260**.
