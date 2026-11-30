-- ═══════════════════════════════════════════════════════════════════════════
--  RamdonLatam · Aportes de la comunidad (embeds + torrents)
-- ═══════════════════════════════════════════════════════════════════════════
--
--  Archivo AUTOSUFICIENTE e IDEMPOTENTE: se puede ejecutar entero varias
--  veces sin romper nada, tanto sobre una base vacía como sobre una que ya
--  tenga el `supabase/schema.sql` del PR #42.
--
--  ORDEN DE EJECUCIÓN. Si vas a aplicar también el esquema del PR #42, aplica
--  ESTE archivo primero: aquel crea un trigger que ejecuta `set_updated_at()`
--  pero no define la función, y en una base nueva falla con
--  «function set_updated_at() does not exist». Aquí se define en el bloque 0.
--  En la práctica este archivo es un superconjunto: con él solo basta.
--
--  Qué cubre:
--    0. set_updated_at()            la función que falta en el PR #42
--    1. video_hosts                 catálogo de anfitriones
--    2. video_host_links            una tabla para embeds Y torrents
--    3. contributors                quién aporta (persona identificada)
--    4. moderators                  quién puede aprobar a mano
--    5. link_checks                 historial de verificación (bot y humano)
--    6. submit_link()               única puerta pública de entrada
--    7. record_check()              única puerta de verificación
--    8. Vistas de moderación y estadística pública
--    9. RLS y permisos
--
--  Decisión de diseño: el bot NO verifica identidad de la obra. Un embed de
--  Mixdrop o Filemoon no declara de qué película es, así que comprobarlo
--  exigiría que el donante aportara `source_page_url` y que el bot la
--  visitara. Se verifica solo que el enlace esté vivo. La consecuencia, dicha
--  claro: un aporte que apunte a otra obra se publica igual; lo que se detecta
--  es el enlace muerto.
--
--  Regla única de verificación. No la implementa el SQL sino
--  scripts/verificar-aportes.mjs con lib/verificar.js:
--    medio vivo (directo, o visor que se deja abrir) → approved
--    401 / 403 / 404 / 410 / 451                     → rejected, 'dead-embed'
--    responde pero no hay medio dentro               → rejected, 'no-media'
--    torrent sin semillas                            → rejected, 'no-seeds'
--    hash que no son 40 hexadecimales                → rejected, 'bad-hash'
--    timeout / 429 / 5xx / red caída                 → sin veredicto: el aporte
--      sigue pendiente y se reintenta en el próximo repaso. Rechazar por un fallo
--      transitorio tiraría enlaces buenos, y un pending rechazado no vuelve solo.
-- ═══════════════════════════════════════════════════════════════════════════


-- ── 0. Función de updated_at (falta en el esquema del PR #42) ──────────────

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;


-- ── 1. Anfitriones ─────────────────────────────────────────────────────────
-- Catálogo al que apunta `video_host_links.host_code`. Los anfitriones que el
-- addon sabe extraer se siembran aquí; añadir otro es insertar su código y su
-- extractor en `lib/hostExtractors.js`.

create table if not exists public.video_hosts (
  host_code     text        not null,
  name          text        null,
  base_url      text        null,
  -- Qué puede hacer el addon con un visor de este anfitrión:
  --   'dedicated' → tiene extractor propio en `lib/extractors.js`
  --   'generic'   → no lo tiene; se intenta con el escáner genérico de HTML
  --   'none'      → medido como no extraíble (muro JS u ofuscado): solo se
  --                 acepta un medio directo
  -- Es un dato explícito y no se deduce de `base_url`: Byse no tiene base fija y
  -- sí tiene extractor, así que deducirlo de ahí rechazaba aportes válidos.
  extract_mode  text        not null default 'none',
  -- Se deriva de `extract_mode` con un UPDATE al final del seed, nunca se escribe
  -- a mano: la versión anterior decía que Filemoon, Vihidrive, Vimeos y Videasy
  -- tenían extractor y `lib/extractors.js` no lo tiene, así que sus aportes se
  -- aprobaban y luego no servían nada.
  has_extractor boolean     not null default false,
  constraint chk_extract_mode check (extract_mode in ('dedicated', 'generic', 'none')),
  is_active     boolean     not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint video_hosts_pkey primary key (host_code)
);

alter table public.video_hosts add column if not exists has_extractor boolean not null default false;
alter table public.video_hosts add column if not exists extract_mode  text   not null default 'none';

-- Una base que ya tenía filas: lo que estaba marcado como «tiene extractor» se
-- trata de entrada como dedicado. El seed de abajo corrige las que mentían.
update public.video_hosts set extract_mode = 'dedicated'
 where has_extractor and extract_mode = 'none';

-- ADD CONSTRAINT no tiene IF NOT EXISTS.
do $hosts$
begin
  if not exists (select 1 from pg_constraint
                  where conname = 'chk_extract_mode'
                    and conrelid = 'public.video_hosts'::regclass) then
    alter table public.video_hosts
      add constraint chk_extract_mode
      check (extract_mode in ('dedicated', 'generic', 'none'));
  end if;
end
$hosts$;

-- Seed de anfitriones. `base_url` se deja null cuando no hay una base canónica
-- segura: ninguna lógica lo usa, y es mejor un hueco que una URL inventada.
insert into public.video_hosts (host_code, name, base_url, extract_mode) values
  -- 'dedicated': extractor propio en lib/extractors.js, con su coste medido.
  ('byse',        'Byse',          null,                     'dedicated'),  -- API JSON + AES-256-GCM, 1 petición
  ('mixdrop',     'Mixdrop',       'https://mixdrop.co',     'dedicated'),  -- packer -> MDCore.wurl, 1
  ('mp4upload',   'Mp4upload',     'https://mp4upload.com',  'dedicated'),  -- src/file en el HTML, 1
  ('okru',        'Ok.ru',         'https://ok.ru',          'dedicated'),  -- data-options, 1
  ('streamtape',  'Streamtape',    'https://streamtape.com', 'dedicated'),  -- robotlink + /get_video, 2
  ('videohel',    'Videohel',      null,                     'dedicated'),  -- vurl/sources + packer, 1
  -- VidHide, VidHide Pro y FileLions comparten reproductor: el medio viene
  -- dentro de un packer de Dean Edwards, bajo las claves `hls4`/`hls2`.
  ('vidhide',     'VidHide',       null,                     'dedicated'),  -- packer -> hls4/hls2, 1
  ('vidhidepro',  'VidHide Pro',   null,                     'dedicated'),  -- ídem, 1
  ('filelions',   'FileLions',     null,                     'dedicated'),  -- ídem, 1
  -- No es un visor: el addon emite el infoHash tal cual y Stremio descarga P2P.
  ('torrent',     'Torrent (P2P)', null,                     'dedicated'),

  -- 'generic': sin extractor dedicado. Se abre la página y se busca el medio con
  -- el escáner genérico (extractGeneric); decide el verificador, no esta lista.
  ('filemoon',    'Filemoon',      'https://filemoon.sx',    'generic'),
  ('vihidrive',   'Vihidrive',     'https://vihidrive.cc',   'generic'),
  ('vimeos',      'Vimeos',        'https://vimeos.net',     'generic'),
  ('videasy',     'Videasy',       'https://videasy.net',    'generic'),
  ('doodstream',  'Doodstream',    null,                     'generic'),    -- 403 de Cloudflare medido en poseidonhd2; desde otras webs puede responder
  ('uqload',      'Uqload',        null,                     'generic'),    -- flixlatam-cuevana: «archivo caducado o eliminado»
  ('yourupload',  'YourUpload',    null,                     'generic'),    -- animeav1
  ('dropload',    'Dropload',      null,                     'generic'),    -- pelisplus
  ('netu',        'Netu',          null,                     'generic'),    -- pelisplus
  ('dhcplay',     'DHC Play',      null,                     'generic'),    -- otakustv
  ('dsvplay',     'DSVPlay',       null,                     'generic'),    -- latanime
  ('luluvid',     'Luluvid',       null,                     'generic'),    -- latanime
  ('upnshare',    'UPNShare',      null,                     'generic'),    -- animeav1
  ('embed69',     'Embed69',       null,                     'generic'),    -- flixlatam-cuevana: mostró un desafío
  ('firestream',  'Firestream',    null,                     'generic'),    -- sin medir: no aparece en ninguna investigación del repo

  -- 'none': **medidos** como no extraíbles y **descartados** para aportes
  -- nuevos (se desactivan más abajo con `is_active = false`): su visor es un
  -- muro de Cloudflare/JavaScript o va cifrado, y ofrecerlos solo generaba
  -- aportes que el verificador rechazaba. La medida está en .probe/opacos.md
  -- (sonda del 30-11-2026, `npm run probe:opacos`); no se siembra 'none' sin
  -- una sonda que lo respalde, porque estar aquí rechaza aportes.
  --
  -- Los tres primeros son el mismo reproductor: embed de 819 B, título
  -- «Loading…» y un único /main.js?v=1.1.9, sin medio ni <iframe> ni script en
  -- línea. El vídeo lo monta ese main.js.
  ('streamwish',  'Streamwish',    null,                     'none'),       -- shell de 819 B + /main.js?v=1.1.9
  -- Voe: la página carga (125 KB, sin Cloudflare), pero el medio va en un JSON
  -- cifrado con rutina propia (`<script type="application/json">` con un
  -- payload tipo "DROH!!nJjm#&…"). El único .mp4 del HTML es un clip de muestra
  -- (Big Buck Bunny en test-videos.co.uk): servirlo sería peor que rechazar el
  -- enlace, y por eso `isDirectMedia()` descarta esos clips.
  ('voe',         'Voe',           null,                     'none'),       -- medio cifrado; el .mp4 del HTML es relleno
  -- PowVideo: Cloudflare responde 403 «Just a moment…» desde una IP de centro de
  -- datos (el runner de la sonda y el Worker son ambos). Sin resolver el reto no
  -- se ve ni el HTML. Ojo: esto NO lo midió la nota original, que hablaba de un
  -- «muro JS de 100 KB» sin haberlo abierto nunca.
  ('powvideo',    'PowVideo',      null,                     'none'),       -- reto de Cloudflare (403)
  ('hglink',      'HgLink',        null,                     'none'),       -- ídem Streamwish
  ('hgcloud',     'HgCloud',       null,                     'none')        -- ídem Streamwish
on conflict (host_code) do update
  set name = excluded.name,
      base_url = excluded.base_url,
      extract_mode = excluded.extract_mode;

-- `has_extractor` se deriva, no se escribe: así no puede volver a mentir.
update public.video_hosts set has_extractor = (extract_mode = 'dedicated');

-- Los 'none' se descartan para aportes nuevos: quedan inactivos para que
-- `submit_link()` los rechace y `/aportar` no los ofrezca (la consulta de la
-- página filtra `is_active = true`). Se conservan las filas para documentar
-- la medida y para que los enlaces directos ya aprobados sigan leyendo su
-- `host_code` al servirse. Idempotente: vale tanto en base nueva como en una
-- que ya tenía estos anfitriones activos.
update public.video_hosts set is_active = false where extract_mode = 'none';

-- Dar de alta un anfitrión nuevo es una fila más arriba (o un INSERT a mano); la
-- página /aportar lee esta tabla en cada visita, así que aparece solo. Los
-- anfitriones de descarga (Mega, 1Fichier, TransferIt) se dejan fuera a
-- propósito: no son visores y el addon no reproduce descargas.


-- ── 2. Aportes: una sola tabla para embeds y torrents ──────────────────────
-- Los torrents no necesitan código nuevo en el addon: ya acepta un hit con
-- `infoHash` de 40 hexadecimales y `sources` con prefijo `tracker:` (máximo
-- 12), y eso sale como stream P2P.

create table if not exists public.video_host_links (
  id             bigserial   not null,

  -- Identidad de la obra. Basta uno de los dos.
  imdb_id        text        null,
  tmdb_id        integer     null,
  media_type     text        not null default 'movie',

  -- Alcance del aporte (ver chk_scope_shape más abajo).
  scope          text        not null default 'episode',
  season         integer     null,
  episode        integer     null,

  -- Carga útil: o embed o torrent.
  link_kind      text        not null default 'embed',
  host_code      text        null,
  embed_url      text        null,
  info_hash      text        null,
  trackers       text[]      null,
  -- Para elegir un archivo dentro de un pack de temporada. OJO: el addon aún
  -- no emite `fileIdx` ni `filename` en sus hits P2P, así que estas dos
  -- columnas se guardan pero no se usan hasta comprobar con un cliente real
  -- de Stremio que el campo hace lo que se espera. No prometer nada aquí.
  file_index     integer     null,
  file_name      text        null,

  -- Datos editoriales.
  quality        text        null,
  language       text        null,
  server_label   text        null,

  -- De dónde salió (opcional: sin esto el bot no puede comprobar identidad).
  source_page_url text       null,

  -- Moderación.
  status         text        not null default 'pending',
  reject_reason  text        null,
  contributor_id bigint      null,
  moderated_by   uuid        null,
  moderated_kind text        null,
  moderated_at   timestamptz null,

  -- Salud del enlace.
  is_working        boolean     not null default true,
  fail_count        integer     not null default 0,
  last_error        text        null,
  last_check_kind   text        null,
  last_extracted_at timestamptz null,
  last_checked_at   timestamptz null,

  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),

  constraint video_host_links_pkey primary key (id),

  constraint chk_valid_media_type check (media_type in ('movie', 'series')),
  constraint chk_valid_imdb_id    check (imdb_id is null or imdb_id ~ '^tt[0-9]{5,12}$'),
  constraint chk_valid_tmdb_id    check (tmdb_id is null or tmdb_id > 0),
  constraint chk_has_imdb_or_tmdb check (imdb_id is not null or tmdb_id is not null),

  constraint chk_link_kind   check (link_kind in ('embed', 'torrent')),
  constraint chk_status      check (status in ('pending', 'approved', 'rejected')),
  constraint chk_moder_kind  check (moderated_kind is null or moderated_kind in ('bot', 'human')),
  constraint chk_check_kind  check (last_check_kind is null or last_check_kind in ('extract', 'http-status')),
  constraint chk_reject_reason check (
    reject_reason is null
    or reject_reason in ('dead-embed', 'no-media', 'no-seeds', 'bad-hash')
  ),
  -- Un rechazo siempre dice por qué; un aprobado nunca.
  constraint chk_reason_with_status check (
    (status = 'rejected' and reject_reason is not null)
    or (status <> 'rejected' and reject_reason is null)
  ),

  -- Cada tipo de aporte exige su propia carga útil.
  constraint chk_payload_by_kind check (
    (link_kind = 'embed'   and host_code is not null and embed_url  is not null and info_hash is null)
    or
    (link_kind = 'torrent' and info_hash is not null  and embed_url is null)
  ),
  constraint chk_valid_info_hash check (
    info_hash is null or info_hash ~ '^[a-f0-9]{40}$'
  ),

  -- Alcance coherente con el tipo y con la numeración.
  --   episode → serie con S y E concretos
  --   season  → serie, pack de temporada completa (solo S)
  --   title   → la obra entera: una película, o un pack de serie completa
  constraint chk_scope check (scope in ('episode', 'season', 'title')),
  constraint chk_scope_shape check (
    (media_type = 'movie'  and scope = 'title'   and season is null     and episode is null)
    or (media_type = 'series' and scope = 'episode' and season >= 1     and episode >= 1)
    or (media_type = 'series' and scope = 'season'  and season >= 1     and episode is null)
    or (media_type = 'series' and scope = 'title'   and season is null  and episode is null)
  ),

  constraint video_host_links_host_code_fkey
    foreign key (host_code) references public.video_hosts (host_code) on update cascade
  -- La FK a `contributors` se añade en el bloque 3, cuando esa tabla ya
  -- existe: declararla aquí fallaría en una base vacía.
) tablespace pg_default;

-- Migración desde la forma del PR #42 si esa tabla ya existía. Todo es
-- idempotente: `add column if not exists` y `drop not null` no fallan si ya
-- está hecho.
alter table public.video_host_links
  add column if not exists scope            text        not null default 'episode',
  add column if not exists link_kind        text        not null default 'embed',
  add column if not exists info_hash        text        null,
  add column if not exists trackers         text[]      null,
  add column if not exists file_index       integer     null,
  add column if not exists file_name        text        null,
  add column if not exists source_page_url  text        null,
  add column if not exists status           text        not null default 'pending',
  add column if not exists reject_reason    text        null,
  add column if not exists contributor_id   bigint      null,
  add column if not exists moderated_by     uuid        null,
  add column if not exists moderated_kind   text        null,
  add column if not exists moderated_at     timestamptz null,
  add column if not exists last_check_kind  text        null;

-- En el PR #42 `embed_url` era NOT NULL y `host_code` también: un torrent no
-- tiene ninguna de las dos cosas.
alter table public.video_host_links alter column embed_url  drop not null;
alter table public.video_host_links alter column host_code  drop not null;

-- Las filas importadas por el operador (no aportes de comunidad) ya estaban
-- revisadas: se marcan aprobadas para que la lectura no las pierda.
update public.video_host_links
   set status = 'approved', moderated_kind = 'human', moderated_at = now()
 where status = 'pending' and contributor_id is null;

-- Las filas heredadas nacieron con el `default 'episode'` de la columna nueva,
-- y una película con scope='episode' incumple chk_scope_shape (además de que el
-- addon no la encontraría al leer). Se corrigen antes de añadir la restricción.
update public.video_host_links set scope = 'title' where media_type = 'movie' and scope <> 'title';
update public.video_host_links set scope = 'season'
 where media_type = 'series' and season is not null and episode is null and scope <> 'season';
update public.video_host_links set scope = 'title'
 where media_type = 'series' and season is null and episode is null and scope <> 'title';

-- Una tabla creada por el PR #42 no trae las restricciones nuevas: `create
-- table if not exists` no las añade y `add constraint` no tiene `if not
-- exists`, así que se comprueban contra pg_constraint.
do $mig$
declare
  pendiente record;
begin
  for pendiente in
    select * from (values
      ('chk_link_kind',          'link_kind in (''embed'', ''torrent'')'),
      ('chk_status',             'status in (''pending'', ''approved'', ''rejected'')'),
      ('chk_scope',              'scope in (''episode'', ''season'', ''title'')'),
      ('chk_moder_kind',         'moderated_kind is null or moderated_kind in (''bot'', ''human'')'),
      ('chk_check_kind',         'last_check_kind is null or last_check_kind in (''extract'', ''http-status'')'),
      ('chk_reject_reason',      'reject_reason is null or reject_reason in (''dead-embed'', ''no-media'', ''no-seeds'', ''bad-hash'')'),
      ('chk_reason_with_status', '(status = ''rejected'' and reject_reason is not null) or (status <> ''rejected'' and reject_reason is null)'),
      ('chk_payload_by_kind',    '(link_kind = ''embed'' and host_code is not null and embed_url is not null and info_hash is null) or (link_kind = ''torrent'' and info_hash is not null and embed_url is null)'),
      ('chk_valid_info_hash',    'info_hash is null or info_hash ~ ''^[a-f0-9]{40}$'''),
      ('chk_scope_shape',        '(media_type = ''movie'' and scope = ''title'' and season is null and episode is null) or (media_type = ''series'' and scope = ''episode'' and season >= 1 and episode >= 1) or (media_type = ''series'' and scope = ''season'' and season >= 1 and episode is null) or (media_type = ''series'' and scope = ''title'' and season is null and episode is null)')
    ) as t(nombre, definicion)
  loop
    if not exists (
      select 1 from pg_constraint
       where conname = pendiente.nombre
         and conrelid = 'public.video_host_links'::regclass
    ) then
      execute format('alter table public.video_host_links add constraint %I check (%s)',
                     pendiente.nombre, pendiente.definicion);
    end if;
  end loop;
end
$mig$;

-- Índices: se buscan por identidad + alcance, y solo entre lo publicable.
create index if not exists idx_vhl_imdb on public.video_host_links
  using btree (imdb_id, media_type, season, episode)
  where is_working = true and status = 'approved' and imdb_id is not null;

create index if not exists idx_vhl_tmdb on public.video_host_links
  using btree (tmdb_id, media_type, season, episode)
  where is_working = true and status = 'approved' and tmdb_id is not null;

create index if not exists idx_vhl_pending on public.video_host_links
  using btree (created_at)
  where status = 'pending';

create index if not exists idx_vhl_recheck on public.video_host_links
  using btree (last_checked_at nulls first)
  where status = 'approved';

-- Unicidad por tipo de aporte. `nulls not distinct` para que dos filas con
-- tmdb_id NULL y el mismo embed no se cueen como distintas.
create unique index if not exists uq_vhl_embed on public.video_host_links
  (imdb_id, tmdb_id, media_type, scope, season, episode, embed_url) nulls not distinct
  where link_kind = 'embed';

create unique index if not exists uq_vhl_torrent on public.video_host_links
  (imdb_id, tmdb_id, media_type, scope, season, episode, info_hash) nulls not distinct
  where link_kind = 'torrent';

-- El único del PR #42 mezclaba embeds y torrents y exigía embed_url; con los
-- dos parciales de arriba ya no hace falta.
alter table public.video_host_links drop constraint if exists uq_content_host_url;
-- La forma vieja de numeración obligaba a S y E en toda serie: impedía aportar
-- un pack de temporada o una serie completa.
alter table public.video_host_links drop constraint if exists chk_season_episode_by_type;

drop trigger if exists trg_video_host_links_updated_at on public.video_host_links;
create trigger trg_video_host_links_updated_at
  before update on public.video_host_links
  for each row execute function public.set_updated_at();


-- ── 3. Contribuidores: el donante es una persona, no solo un sitio ─────────

create table if not exists public.contributors (
  id           bigserial   not null,
  handle       text        not null,
  display_name text        null,
  contact      text        null,
  is_blocked   boolean     not null default false,
  note         text        null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint contributors_pkey primary key (id),
  constraint uq_contributors_handle unique (handle),
  constraint chk_handle_shape check (handle ~ '^[a-z0-9._-]{2,32}$')
);

drop trigger if exists trg_contributors_updated_at on public.contributors;
create trigger trg_contributors_updated_at
  before update on public.contributors
  for each row execute function public.set_updated_at();

-- Ahora que existe `contributors`, se puede atar el aporte a su donante.
-- Borrar a un contribuidor no borra sus enlaces: pierden la autoría.
alter table public.video_host_links
  drop constraint if exists video_host_links_contributor_fkey;
alter table public.video_host_links
  add constraint video_host_links_contributor_fkey
  foreign key (contributor_id) references public.contributors (id) on delete set null;


-- ── 4. Moderadores ─────────────────────────────────────────────────────────
-- Usuarios de Supabase Auth autorizados a aprobar o rechazar a mano. La FK a
-- auth.users existe en Supabase; si tu Postgres no lo tiene, quita la línea
-- del foreign key y deja la columna como uuid suelto.

create table if not exists public.moderators (
  user_id    uuid        not null,
  label      text        null,
  created_at timestamptz not null default now(),
  constraint moderators_pkey primary key (user_id)
);


-- ── 5. Historial de verificación ───────────────────────────────────────────

create table if not exists public.link_checks (
  id         bigserial   not null,
  link_id    bigint      not null,
  checked_by uuid        null,      -- null = el bot
  ok         boolean     not null,
  reason     text        null,      -- dead-embed | no-media | no-seeds | bad-hash
  kind       text        null,      -- extract | http-status
  detail     jsonb       null,      -- qué se vio: código HTTP, medio encontrado…
  checked_at timestamptz not null default now(),
  constraint link_checks_pkey primary key (id),
  constraint link_checks_link_fkey
    foreign key (link_id) references public.video_host_links (id) on delete cascade,
  constraint chk_link_check_reason check (
    reason is null or reason in ('dead-embed', 'no-media', 'no-seeds', 'bad-hash')
  ),
  constraint chk_link_check_kind check (
    kind is null or kind in ('extract', 'http-status')
  )
);

create index if not exists idx_link_checks_link on public.link_checks (link_id, checked_at desc);


-- ── 6. submit_link(): la única puerta pública ──────────────────────────────
-- Todo lo que entra por aquí nace `status = 'pending'`. Nadie puede publicar
-- un enlace directamente: ni el donante, ni un cliente con la clave anon.
-- `security definer` es lo que le permite insertar por encima del RLS.

create or replace function public.submit_link(
  p_handle          text,
  p_link_kind       text,
  p_media_type      text,
  p_scope           text,
  p_season          integer,
  p_episode         integer,
  p_imdb_id         text,
  p_tmdb_id         integer,
  p_host_code       text,
  p_embed_url       text,
  p_info_hash       text,
  p_trackers        text[],
  p_quality         text,
  p_language        text,
  p_source_page_url text,
  p_contact         text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_contributor public.contributors;
  v_host        public.video_hosts;
  v_recent      integer;
  v_id          bigint;
  v_handle      text;
  v_hash        text;
  v_embed       text;
begin
  -- ── Donante ────────────────────────────────────────────────────────────
  v_handle := lower(trim(coalesce(p_handle, '')));
  if v_handle !~ '^[a-z0-9._-]{2,32}$' then
    return jsonb_build_object('ok', false, 'error', 'bad-handle',
      'message', 'El nombre debe tener 2-32 caracteres: letras, números, punto, guion y guion bajo.');
  end if;

  select * into v_contributor from public.contributors where handle = v_handle;
  if not found then
    insert into public.contributors (handle, contact)
    values (v_handle, nullif(trim(coalesce(p_contact, '')), ''))
    returning * into v_contributor;
  elsif p_contact is not null and v_contributor.contact is null then
    update public.contributors
       set contact = nullif(trim(p_contact), '')
     where id = v_contributor.id
    returning * into v_contributor;
  end if;

  if v_contributor.is_blocked then
    return jsonb_build_object('ok', false, 'error', 'blocked',
      'message', 'Esta cuenta no puede aportar.');
  end if;

  -- ── Ritmo: 10 aportes por hora y persona ───────────────────────────────
  select count(*) into v_recent
    from public.video_host_links
   where contributor_id = v_contributor.id
     and created_at > now() - interval '1 hour';
  if v_recent >= 10 then
    return jsonb_build_object('ok', false, 'error', 'rate-limited',
      'message', 'Demasiados aportes seguidos. Espera un poco.');
  end if;

  -- ── Identidad de la obra ───────────────────────────────────────────────
  if nullif(trim(coalesce(p_imdb_id, '')), '') is null and p_tmdb_id is null then
    return jsonb_build_object('ok', false, 'error', 'identity-required',
      'message', 'Falta el id de la obra: IMDb (tt…) o TMDB.');
  end if;
  if p_media_type not in ('movie', 'series') then
    return jsonb_build_object('ok', false, 'error', 'bad-media-type');
  end if;

  -- ── Alcance y numeración ───────────────────────────────────────────────
  if coalesce(p_scope, 'episode') not in ('episode', 'season', 'title') then
    return jsonb_build_object('ok', false, 'error', 'bad-scope');
  end if;
  if p_media_type = 'movie' and coalesce(p_scope, 'title') <> 'title' then
    return jsonb_build_object('ok', false, 'error', 'bad-scope',
      'message', 'Una película solo admite scope=title.');
  end if;
  if p_media_type = 'series' and coalesce(p_scope, 'episode') = 'episode'
     and (p_season is null or p_episode is null or p_season < 1 or p_episode < 1) then
    return jsonb_build_object('ok', false, 'error', 'episode-required',
      'message', 'Para un episodio concreto hacen falta temporada y número válidos.');
  end if;
  if p_media_type = 'series' and coalesce(p_scope, 'episode') = 'season'
     and (p_season is null or p_season < 1) then
    return jsonb_build_object('ok', false, 'error', 'season-required');
  end if;

  -- ── Carga útil ─────────────────────────────────────────────────────────
  if coalesce(p_link_kind, 'embed') not in ('embed', 'torrent') then
    return jsonb_build_object('ok', false, 'error', 'bad-link-kind');
  end if;

  if p_link_kind = 'torrent' then
    v_hash := lower(trim(coalesce(p_info_hash, '')));
    if v_hash !~ '^[a-f0-9]{40}$' then
      return jsonb_build_object('ok', false, 'error', 'bad-hash',
        'message', 'El info_hash de un torrent son 40 caracteres hexadecimales.');
    end if;
    -- El addon solo usa los 12 primeros trackers.
    if p_trackers is not null and array_length(p_trackers, 1) > 12 then
      return jsonb_build_object('ok', false, 'error', 'too-many-trackers');
    end if;
  else
    v_embed := nullif(trim(coalesce(p_embed_url, '')), '');
    if v_embed is null or nullif(trim(coalesce(p_host_code, '')), '') is null then
      return jsonb_build_object('ok', false, 'error', 'embed-required',
        'message', 'Un embed necesita anfitrión y URL.');
    end if;
    if v_embed !~* '^https?://' then
      return jsonb_build_object('ok', false, 'error', 'bad-url');
    end if;
    select * into v_host from public.video_hosts
     where host_code = lower(trim(p_host_code));
    if not found then
      return jsonb_build_object('ok', false, 'error', 'unknown-host',
        'message', 'Ese anfitrión no está dado de alta.');
    end if;
    -- Anfitrión descartado: los 'none' (PowVideo, Voe, Streamwish, HgLink,
    -- HgCloud) están medidos como no extraíbles y se desactivan en el seed.
    -- No se acepta ni su visor ni un directo con ese host: si tienes el
    -- .m3u8/.mp4, pégalo con cualquier anfitrión recomendado. Los 'generic'
    -- sí pasan: se intentan con el escáner genérico y es el verificador quien
    -- decide si el aporte vive o muere.
    if not v_host.is_active then
      if v_host.extract_mode = 'none' then
        return jsonb_build_object('ok', false, 'error', 'host-discarded',
          'message', 'El anfitrión ' || coalesce(v_host.name, v_host.host_code)
            || ' está descartado: el addon no puede abrir su visor (medido como no extraíble).');
      end if;
      return jsonb_build_object('ok', false, 'error', 'unknown-host',
        'message', 'Ese anfitrión no está dado de alta.');
    end if;
    -- Defensa para una base que aún no aplicó la desactivación: un 'none'
    -- activo solo acepta medio directo, como antes.
    if v_host.extract_mode = 'none'
       and v_embed !~* '\.(m3u8|mp4)([?#]|$)'
       and v_embed !~* '/(m3u8|hls)/[a-z0-9_-]{8,}([?#]|$)' then
      return jsonb_build_object('ok', false, 'error', 'no-extractor',
        'message', 'El visor de ' || coalesce(v_host.name, v_host.host_code)
          || ' está medido como no extraíble: de ahí solo se acepta un .m3u8 o .mp4 directo.');
    end if;
  end if;

  -- ── Inserción: siempre pending ─────────────────────────────────────────
  begin
    insert into public.video_host_links (
      imdb_id, tmdb_id, media_type, scope, season, episode,
      link_kind, host_code, embed_url, info_hash, trackers,
      quality, language, source_page_url,
      status, contributor_id, is_working
    ) values (
      nullif(trim(coalesce(p_imdb_id, '')), ''),
      p_tmdb_id,
      p_media_type,
      coalesce(p_scope, case when p_media_type = 'movie' then 'title' else 'episode' end),
      case when p_media_type = 'series' then p_season end,
      case when p_media_type = 'series' and coalesce(p_scope, 'episode') = 'episode' then p_episode end,
      coalesce(p_link_kind, 'embed'),
      case when coalesce(p_link_kind, 'embed') = 'embed' then lower(trim(p_host_code)) end,
      case when coalesce(p_link_kind, 'embed') = 'embed' then v_embed end,
      case when p_link_kind = 'torrent' then v_hash end,
      case when p_link_kind = 'torrent' then p_trackers end,
      nullif(trim(coalesce(p_quality, '')), ''),
      nullif(trim(coalesce(p_language, '')), ''),
      nullif(trim(coalesce(p_source_page_url, '')), ''),
      'pending',
      v_contributor.id,
      true
    ) returning id into v_id;
  exception
    when unique_violation then
      return jsonb_build_object('ok', false, 'error', 'duplicate',
        'message', 'Ese enlace ya está aportado.');
  end;

  return jsonb_build_object(
    'ok', true,
    'id', v_id,
    'status', 'pending',
    'message', 'Recibido. Se comprueba automáticamente y, si está vivo, se publica.'
  );
end;
$$;

revoke all on function public.submit_link(text, text, text, text, integer, integer, text, integer, text, text, text, text[], text, text, text, text) from public;
grant execute on function public.submit_link(text, text, text, text, integer, integer, text, integer, text, text, text, text[], text, text, text, text) to anon, authenticated, service_role;


-- ── 7. record_check(): la única puerta de verificación ─────────────────────
-- Solo la usa el bot (Edge Function / webhook) con `service_role`.
--   p_ok = true  → pending pasa a approved, is_working = true, fail_count = 0
--   p_ok = false → en cola se rechaza de una; ya publicado aguanta 3 fallos
--                  antes de caer, para que un corte puntual del anfitrión no
--                  borre un enlace bueno.

create or replace function public.record_check(
  p_link_id    bigint,
  p_ok         boolean,
  p_reason     text    default null,
  p_kind       text    default null,
  p_detail     jsonb   default null,
  p_checked_by uuid    default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_link     public.video_host_links;
  v_new      text;
  v_fails    integer;
begin
  if p_checked_by is not null
     and not exists (select 1 from public.moderators where user_id = p_checked_by) then
    return jsonb_build_object('ok', false, 'error', 'not-a-moderator');
  end if;

  select * into v_link from public.video_host_links where id = p_link_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'not-found');
  end if;

  if p_ok and p_reason is not null then
    return jsonb_build_object('ok', false, 'error', 'reason-on-success');
  end if;
  if not p_ok and p_reason is null then
    return jsonb_build_object('ok', false, 'error', 'reason-required');
  end if;

  insert into public.link_checks (link_id, checked_by, ok, reason, kind, detail)
  values (p_link_id, p_checked_by, p_ok, p_reason, p_kind, p_detail);

  if p_ok then
    v_new   := case when v_link.status = 'pending' then 'approved' else v_link.status end;
    if v_link.status = 'rejected' then
      -- Un rechazo anterior era un falso negativo: vuelve a la vida.
      v_new := 'approved';
    end if;
    update public.video_host_links
       set status = v_new,
           reject_reason = null,
           is_working = true,
           fail_count = 0,
           last_error = null,
           last_check_kind = p_kind,
           last_checked_at = now(),
           moderated_kind = coalesce(case when p_checked_by is null then 'bot' else 'human' end, moderated_kind),
           moderated_by = coalesce(p_checked_by, moderated_by),
           moderated_at = now()
     where id = p_link_id;
    return jsonb_build_object('ok', true, 'id', p_link_id, 'status', v_new);
  end if;

  if v_link.status = 'pending' then
    update public.video_host_links
       set status = 'rejected',
           reject_reason = p_reason,
           is_working = false,
           last_error = p_reason,
           last_check_kind = p_kind,
           last_checked_at = now(),
           moderated_kind = case when p_checked_by is null then 'bot' else 'human' end,
           moderated_by = p_checked_by,
           moderated_at = now()
     where id = p_link_id;
    return jsonb_build_object('ok', true, 'id', p_link_id, 'status', 'rejected', 'reason', p_reason);
  end if;

  v_fails := v_link.fail_count + 1;
  update public.video_host_links
     set fail_count = v_fails,
         last_error = p_reason,
         last_check_kind = p_kind,
         last_checked_at = now(),
         is_working = v_fails < 3,
         status = case when v_fails >= 3 then 'rejected' else status end,
         reject_reason = case when v_fails >= 3 then p_reason else null end
   where id = p_link_id;

  return jsonb_build_object('ok', true, 'id', p_link_id,
    'status', case when v_fails >= 3 then 'rejected' else v_link.status end,
    'fail_count', v_fails);
end;
$$;

revoke all on function public.record_check(bigint, boolean, text, text, jsonb, uuid) from public;
grant execute on function public.record_check(bigint, boolean, text, text, jsonb, uuid) to service_role;


-- ── 8. Vistas ──────────────────────────────────────────────────────────────
-- OJO: las vistas se ejecutan con los permisos de su dueño y se SALTAN el RLS
-- de las tablas que leen. Por eso las dos colas llevan `security_invoker` y,
-- además, no se concede select sobre ellas a anon/authenticated.

-- Cola de moderación (solo service_role).
create or replace view public.pending_queue
with (security_invoker = on) as
select
  l.id,
  l.link_kind,
  l.media_type,
  l.scope,
  l.season,
  l.episode,
  l.imdb_id,
  l.tmdb_id,
  l.host_code,
  l.embed_url,
  l.info_hash,
  l.quality,
  l.language,
  l.source_page_url,
  l.created_at,
  c.handle          as contributor,
  c.contact         as contributor_contact
from public.video_host_links l
left join public.contributors c on c.id = l.contributor_id
where l.status = 'pending'
order by l.created_at;

-- Cola de re-verificación (solo service_role): lo aprobado más antiguo primero.
create or replace view public.recheck_queue
with (security_invoker = on) as
select
  l.id,
  l.link_kind,
  l.host_code,
  l.embed_url,
  l.info_hash,
  l.fail_count,
  l.last_checked_at,
  l.last_error
from public.video_host_links l
where l.status = 'approved'
order by l.last_checked_at nulls first, l.id
limit 500;

-- Estadística pública: quién aportó y cuánto sigue vivo. Esta sí es para anon.
create or replace view public.contributor_stats as
select
  c.handle,
  count(l.id)                                              as total,
  count(*) filter (where l.status = 'approved')            as publicados,
  count(*) filter (where l.status = 'pending')             as en_revision,
  count(*) filter (where l.status = 'rejected')            as rechazados,
  max(l.created_at)                                        as ultimo_aporte
from public.contributors c
left join public.video_host_links l on l.contributor_id = c.id
where c.is_blocked = false
group by c.handle;


-- ── 9. RLS y permisos ──────────────────────────────────────────────────────

alter table public.contributors      enable row level security;
alter table public.moderators        enable row level security;
alter table public.link_checks       enable row level security;
alter table public.video_host_links  enable row level security;
alter table public.video_hosts       enable row level security;

-- Lectura pública: solo lo aprobado y vivo.
drop policy if exists video_host_links_read on public.video_host_links;
create policy video_host_links_read on public.video_host_links
  for select to anon, authenticated
  using (is_working = true and status = 'approved');

-- El addon nunca inserta ni actualiza con anon: los aportes entran por
-- submit_link() (security definer) y las verificaciones por record_check()
-- (solo service_role, que salta el RLS).

drop policy if exists video_hosts_read on public.video_hosts;
create policy video_hosts_read on public.video_hosts
  for select to anon, authenticated
  using (is_active = true);

-- Con `contributor_stats` NO hay política: `CREATE POLICY` solo acepta tablas y
-- esto es una vista («"contributor_stats" is not a table»). Una vista tampoco
-- tiene RLS propio: o se ejecuta como su dueño (y entonces ve las tablas por
-- encima del RLS), o lleva `security_invoker` y hereda los permisos de quien
-- consulta. Aquí interesa lo primero a propósito —la estadística es pública y
-- solo expone handle y recuentos—, así que basta el GRANT de abajo.

-- Sin grants explícitos las vistas no se leen aunque el RLS lo permita.
grant select on public.contributor_stats to anon, authenticated;
grant select on public.video_hosts to anon, authenticated;
grant select on public.video_host_links to anon, authenticated;
-- Las colas y el historial son internos.
revoke all on public.pending_queue, public.recheck_queue, public.link_checks from anon, authenticated;
grant select on public.pending_queue, public.recheck_queue, public.link_checks to service_role;
grant select, insert, update on public.contributors to service_role;
grant select on public.moderators to service_role;
