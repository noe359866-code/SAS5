#!/usr/bin/env node
/**
 * Poda los aportes descartados de la comunidad.
 *
 * Borra de `video_host_links` las filas que rechazó el bot
 * (`status='rejected' and moderated_kind='bot'`) junto con su historial de
 * comprobaciones, que cae en cascada (`link_checks_link_fkey ... on delete
 * cascade`). Los rechazos hechos a mano por un moderador
 * (`moderated_kind='human'`) se conservan siempre.
 *
 * Cuándo corre (tres sitios, el mismo script):
 *   1. Tras cada aporte: `/aportar` dispara un `repository_dispatch`
 *      (`aporte-recibido`) y `.github/workflows/podar-descartados.yml` llama
 *      a este script.
 *   2. Como red de seguridad: un cron diario en el mismo workflow.
 *   3. Al final del verificador: `verificar-aportes.yml` lo ejecuta tras cada
 *      tanda, para que lo que la tanda rechazó no se acumule.
 *
 * Corre **fuera del addon** porque necesita la clave **secreta** (salta el
 * RLS), igual que el verificador. Nunca borrará un aporte vivo ni uno
 * pendiente: el filtro es exacto.
 *
 *   node scripts/podar-descartados.mjs            # cuenta y borra
 *   node scripts/podar-descartados.mjs --dry-run  # solo cuenta, no borra
 *
 * Variables (en el entorno o en `.env`, que `lib/config.js` carga solo):
 *   SUPABASE_URL
 *   SUPABASE_SECRET_KEY   (o SUPABASE_SERVICE_ROLE_KEY; `sb_secret_…`)
 */
import config from '../lib/config.js';
import verificar from '../lib/verificar.js';

function argOf(argv, name, fallback = null) {
  const index = argv.indexOf(`--${name}`);
  if (index < 0) return fallback;
  const value = argv[index + 1];
  return value && !value.startsWith('--') ? value : true;
}

async function main() {
  const argv = process.argv.slice(2);
  const dryRun = Boolean(argOf(argv, 'dry-run', false));
  const timeoutMs = Math.max(2000, Number(argOf(argv, 'timeout', 15000)) || 15000);

  if (!verificar.configured()) {
    console.error('Faltan variables. Hace falta:');
    console.error('  SUPABASE_URL          ', config.supabaseUrl || '(vacía)');
    console.error('  SUPABASE_SECRET_KEY   ', config.supabaseSecretKey ? '(lista)' : '(vacía)');
    console.error('');
    console.error('La clave secreta está en Supabase → Settings → API Keys. La clave');
    console.error('publicable no vale: el DELETE necesita saltar el RLS.');
    process.exit(2);
  }

  console.log(`Proyecto: ${config.supabaseUrl}`);
  console.log(`Filtro:   status=rejected y moderated_kind=bot (rechazados por el bot)`);
  console.log(dryRun ? 'DRY-RUN: no se borra nada.' : 'Se borran junto con su historial (link_checks cae en cascada).');
  console.log('');

  try {
    const resultado = await verificar.pruneRejected({ dryRun, timeoutMs });
    if (dryRun) {
      console.log(`Descartados por el bot que caerían: ${resultado.antes === null ? '(sin conteo)' : resultado.antes}`);
      console.log('DRY-RUN: no se ha borrado nada.');
      return;
    }
    const borrados = resultado.deleted === null ? resultado.antes : resultado.deleted;
    console.log(`Descartados por el bot borrados: ${borrados}`);
    console.log('Los rechazos hechos a mano por un moderador se han conservado.');
  } catch (err) {
    console.error(`No se pudo podar: ${err?.message || err}`);
    process.exit(1);
  }
}

main();
