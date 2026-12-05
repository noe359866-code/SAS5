/**
 * Logos para la semilla de canales en vivo, desde la base pública
 * iptv-org/database (channels.csv + logos.csv, vía api.github.com en crudo —
 * alcanzable tanto desde el sandbox como desde Actions).
 *
 * El casado es conservador: nombre (o alt_names) normalizado idéntico,
 * desempatando por país/categoría de la semilla y prefiriendo canales
 * abiertos con logo en uso. Si nada casa, el canal sigue con el póster de
 * respaldo del addon. Nunca lanza sobre un canal concreto.
 */

const { sanitizeChannelLogo } = require('../lib/liveChannelFilter');
const { CHANNEL_LOGOS } = require('../lib/sportsChannels');

const CHANNELS_CSV = 'https://api.github.com/repos/iptv-org/database/contents/data/channels.csv';
const LOGOS_CSV = 'https://api.github.com/repos/iptv-org/database/contents/data/logos.csv';

const UA = 'catalogos-plus-sonda (github.com/noe359866-code/SAS5)';

async function fetchRaw(url) {
  const res = await fetch(url, {
    headers: { Accept: 'application/vnd.github.raw', 'User-Agent': UA },
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} en ${url.split('/').pop()}`);
  return res.text();
}

/** CSV con comillas dobles y escape "" (RFC 4180 básico). */
function parseCsv(text) {
  const rows = [[]];
  let cur = '', inQ = false;
  const src = String(text || '').replace(/\r/g, '');
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQ) {
      if (ch === '"') {
        if (src[i + 1] === '"') { cur += '"'; i++; } else inQ = false;
      } else cur += ch;
    } else if (ch === '"') inQ = true;
    else if (ch === ',') { rows[rows.length - 1].push(cur); cur = ''; }
    else if (ch === '\n') { rows[rows.length - 1].push(cur); rows.push([]); cur = ''; }
    else cur += ch;
  }
  if (cur || rows[rows.length - 1].length > 1) rows[rows.length - 1].push(cur);
  return rows.filter((r) => r.length > 1 && r.some((c) => c !== ''));
}

/** Normaliza para casar: sin acentos, sin [Opc.N], sin calidad, '+'→'plus'. */
const norm = (s) => String(s || '')
  .replace(/\s*\[Opc\.?\s*\d+\]\s*/gi, ' ')
  .replace(/\s*#\d+\b/g, ' ')
  .replace(/\+/g, ' plus ')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .replace(/\(([^)]*)\)/g, ' $1 ')
  .replace(/\b(fhd|uhd|hd|sd|sdt|4k|8k|hevc|tv|canal|channel)\b/g, ' ')
  .replace(/[^a-z0-9]+/g, ' ')
  .trim().replace(/\s+/g, ' ');

/** Normalización relajada: quita matices de huso horario o feed regional sin borrar números de canal. */
const normLoose = (s) => norm(
  String(s || '')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[+-]\s*\d+\s*h(?:oras?)?\b/gi, ' ')
    .replace(/\b(?:sur|norte|este|oeste|centro|panregional|latam|latinoamerica|latino|lat|internacional|nacional|en\s+espanol|espanol|mexico|argentina|chile|colombia|peru|venezuela|ecuador|brasil|brazil|espana|usa|ee\.?\s*uu\.?)\b/gi, ' '),
);

const COUNTRY_BY_CATEGORY = {
  argentina: 'AR',
  bolivia: 'BO',
  brasil: 'BR',
  brazil: 'BR',
  canada: 'CA',
  chile: 'CL',
  colombia: 'CO',
  'costa-rica': 'CR',
  costarica: 'CR',
  cuba: 'CU',
  ecuador: 'EC',
  'el-salvador': 'SV',
  elsalvador: 'SV',
  salvador: 'SV',
  espana: 'ES',
  'estados-unidos': 'US',
  usa: 'US',
  guatemala: 'GT',
  honduras: 'HN',
  mexico: 'MX',
  nicaragua: 'NI',
  panama: 'PA',
  paraguay: 'PY',
  peru: 'PE',
  'puerto-rico': 'PR',
  puertorico: 'PR',
  'rep-dominicana': 'DO',
  'republica-dominicana': 'DO',
  dominicana: 'DO',
  uruguay: 'UY',
  venezuela: 'VE',
};
const COUNTRY_BY_TAG = {
  ...COUNTRY_BY_CATEGORY,
  'costa rica': 'CR',
  'el salvador': 'SV',
  'estados unidos': 'US',
  'puerto rico': 'PR',
  'rep dominicana': 'DO',
  'republica dominicana': 'DO',
  'ee uu': 'US',
  eeuu: 'US',
  spain: 'ES',
};
const IPTV_CATEGORY = {
  deportes: 'sports',
  cine: 'movies',
  infantil: 'kids',
  anime: 'animation',
  documentales: 'documentary',
  musica: 'music',
  noticias: 'news',
  entretenimiento: 'entertainment',
  novelas: 'series',
  cultura: 'culture',
  comedia: 'comedy',
  religioso: 'religious',
  variedades: 'general',
};

function buildIndexes(channelsText, logosText) {
  const channels = parseCsv(channelsText);
  channels.shift();
  const byName = new Map();
  const byId = new Map();
  for (const r of channels) {
    const [id, name, alt, , , country, cats, , , closed] = r;
    if (!id) continue;
    byId.set(id, { id, name, country, cats: cats || '', closed: closed || '' });
    for (const n of [name, ...(alt || '').split(';')]) {
      const k = norm(n);
      if (!k) continue;
      if (!byName.has(k)) byName.set(k, []);
      byName.get(k).push(id);
    }
  }
  const logoByCh = new Map();
  const logos = parseCsv(logosText);
  logos.shift();
  for (const r of logos) {
    const [ch, feed, inUse, , w, , , url] = r;
    const cleanUrl = sanitizeChannelLogo(url, { httpsOnly: true });
    if (inUse !== 'TRUE' || !cleanUrl) continue;
    if (!logoByCh.has(ch)) logoByCh.set(ch, []);
    logoByCh.get(ch).push({ feed: feed || '', w: +w || 0, url: cleanUrl });
  }
  for (const arr of logoByCh.values()) {
    arr.sort((a, b) => (a.feed ? 1 : 0) - (b.feed ? 1 : 0) || b.w - a.w);
  }
  return { byName, byId, logoByCh };
}

function pickLogo(idx, channel) {
  const tag = (/\(([^)]*)\)/.exec(channel.name) || [])[1] || '';
  let ids = idx.byName.get(norm(channel.name)) || [];
  if (!ids.length) ids = byNameLookupLoose(idx, channel.name);
  if (!ids.length) return '';
  const catKey = norm(channel.category || '').replace(/\s+/g, '-');
  const countryKey = norm(channel.country || '');
  const wantCC = COUNTRY_BY_CATEGORY[channel.category]
    || COUNTRY_BY_CATEGORY[catKey]
    || COUNTRY_BY_TAG[countryKey]
    || COUNTRY_BY_TAG[norm(tag)]
    || '';
  const wantCat = IPTV_CATEGORY[channel.category] || IPTV_CATEGORY[channel.topic] || '';
  const scored = ids.map((id) => {
    const c = idx.byId.get(id);
    let s = 0;
    if (c.closed) s -= 5;
    if (wantCC && c.country === wantCC) s += 2;
    if (wantCat && c.cats.split(';').includes(wantCat)) s += 1;
    if (idx.logoByCh.has(id)) s += 1;
    return { id, s };
  }).sort((a, b) => b.s - a.s || (a.id < b.id ? -1 : 1));
  return idx.logoByCh.get(scored[0].id)?.[0]?.url || '';
}

/** Segunda pasada: sin paréntesis, sin sufijos de feed/huso y sin espacios («A3 Series» → «a3series»). */
function byNameLookupLoose(idx, name) {
  const candidates = [
    norm(String(name).replace(/\([^)]*\)/g, ' ')),
    normLoose(name),
  ];
  for (const bare of candidates) {
    if (!bare || bare.length < 2) continue;
    if (idx.byName.has(bare)) return idx.byName.get(bare);
    const compact = bare.replace(/\s+/g, '');
    if (compact.length >= 3 && idx.byName.has(compact)) return idx.byName.get(compact);
  }
  return [];
}

/**
 * Índice local de logos HTTPS reutilizables (curados de deportes + semillas
 * existentes). No requiere red y evita descartar señales válidas cuyo logo ya
 * consta en otra semilla.
 */
function buildLocalLogoIndex(extraSeeds = []) {
  const exact = new Map();
  const loose = new Map();
  const put = (name, rawLogo) => {
    const logo = sanitizeChannelLogo(rawLogo, { httpsOnly: true });
    if (!logo) return;
    const k = norm(name);
    if (k && k.length >= 2 && !exact.has(k)) exact.set(k, logo);
    const kl = normLoose(name);
    if (kl && kl.length >= 3 && !loose.has(kl)) loose.set(kl, logo);
  };
  for (const [key, url] of Object.entries(CHANNEL_LOGOS || {})) {
    put(key.replace(/-/g, ' '), url);
  }
  // Alias frecuentes en listas comunitarias donde se cae el '&' o cambia la abreviatura.
  const aliasPairs = [
    ['espn plus', 'espn'],
    ['fox sports sur', 'fox sports'],
    ['fox sports 2 sur', 'fox sports 2'],
    ['fox sports 3 sur', 'fox sports 3'],
    ['tnt sports hd', 'tnt sports'],
  ];
  for (const [alias, ref] of aliasPairs) {
    const u = exact.get(ref);
    if (u && !exact.has(alias)) exact.set(alias, u);
  }
  for (const list of extraSeeds || []) {
    if (!Array.isArray(list)) continue;
    for (const c of list) {
      if (c && c.name && c.logo) put(c.name, c.logo);
    }
  }
  return { exact, loose };
}

function pickLocalLogo(localIdx, name) {
  if (!localIdx || !name) return '';
  const k = norm(name);
  if (k && localIdx.exact.has(k)) return localIdx.exact.get(k);
  const kl = normLoose(name);
  if (kl && kl.length >= 3 && localIdx.loose.has(kl)) return localIdx.loose.get(kl);
  return '';
}

/** Rellena logos faltantes usando solo el índice local (sin red) y sanea todos a HTTPS. */
function enrichSeedFromLocalLogos(seed, extraSeeds = []) {
  const localIdx = buildLocalLogoIndex(extraSeeds);
  let withLogo = 0;
  for (const ch of seed) {
    const current = sanitizeChannelLogo(ch.logo, { httpsOnly: true });
    const logo = current || pickLocalLogo(localIdx, ch.name) || '';
    ch.logo = logo;
    if (logo) withLogo++;
  }
  return withLogo;
}

/**
 * Rellena `logo` en cada canal de la semilla (in place).
 * `previous` (semilla anterior) conserva logos HTTPS cuando el casado nuevo falla.
 * `extraSeeds` opcional: otras semillas del repo para reutilizar logos ya validados.
 * `texts` opcional: { channelsText, logosText } ya descargados (p. ej. con
 * `gh api` desde el sandbox). Devuelve cuántos canales quedaron con logo HTTPS.
 */
async function enrichSeedWithLogos(seed, previous = [], texts = null, { extraSeeds = [] } = {}) {
  const { channelsText, logosText } = texts
    || await (async () => {
      const [channelsText, logosText] = await Promise.all([fetchRaw(CHANNELS_CSV), fetchRaw(LOGOS_CSV)]);
      return { channelsText, logosText };
    })();
  const idx = buildIndexes(channelsText, logosText);
  const localIdx = buildLocalLogoIndex([previous, ...extraSeeds]);
  const prevLogo = new Map();
  const prevByUrl = new Map();
  for (const c of previous || []) {
    const cleanPrev = sanitizeChannelLogo(c?.logo, { httpsOnly: true });
    if (!cleanPrev) continue;
    prevLogo.set(`${c.category || c.country || ''}:${c.slug}`, cleanPrev);
    if (c.url) prevByUrl.set(c.url, cleanPrev);
  }
  let withLogo = 0;
  for (const ch of seed) {
    // Prioridad: logo HTTPS declarado por la lista, luego iptv-org, luego el de
    // la semilla anterior y por último coincidencia local entre semillas/curados.
    const own = sanitizeChannelLogo(ch.logo, { httpsOnly: true });
    const logo = own
      || pickLogo(idx, ch)
      || prevByUrl.get(ch.url)
      || prevLogo.get(`${ch.category || ch.country || ''}:${ch.slug}`)
      || pickLocalLogo(localIdx, ch.name)
      || '';
    ch.logo = logo;
    if (logo) withLogo++;
  }
  return withLogo;
}

module.exports = {
  enrichSeedWithLogos,
  enrichSeedFromLocalLogos,
  buildLocalLogoIndex,
  pickLocalLogo,
  buildIndexes,
  pickLogo,
  COUNTRY_BY_CATEGORY,
};
