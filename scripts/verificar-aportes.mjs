#!/usr/bin/env node
/**
 * Verificador de aportes de la comunidad.
 *
 * Recorre la cola de pendientes (o la de revisión) en Supabase, abre cada
 * enlace y anota el veredicto con `record_check()`. Es la pieza que faltaba para
 * que un aporte pase de `pending` a `approved`: sin ella el addon no sirve nada,
 * porque el RLS solo expone lo aprobado y vivo.
 *
 * Corre fuera del addon a propósito: necesita la clave **secreta**, que salta el
 * RLS y no debe estar nunca en el Worker.
 *
 *   node scripts/verificar-aportes.mjs --dry-run            # mira sin escribir
 *   node scripts/verificar-aportes.mjs                      # pendientes, 20
 *   node scripts/verificar-aportes.mjs --queue both --limit 100
 *   node scripts/verificar-aportes.mjs --id 42              # un aporte concreto
 *   node scripts/verificar-aportes.mjs --queue recheck      # revisar lo publicado
 *
 *   --timeout 12000          plazo por petición (ms)
 *   --retries 1              reintentos por sonda (0-5; VERIFICAR_RETRIES)
 *   --confirm-delay 2000     espera antes de confirmar un «muerto» (ms; VERIFICAR_CONFIRM_DELAY_MS)
 *   --retry-base 900         base de la espera exponencial (ms; VERIFICAR_RETRY_BASE_MS)
 *
 * Un «muerto» solo se anota tras una segunda sonda idéntica que lo confirme:
 * con red, 5xx, 429 o reto de Cloudflare se reintenta con `Retry-After` si el
 * servidor lo manda, y la muerte exige dos sondas independientes. Si la
 * confirmación discrepa o no se pronuncia, el aporte queda pendiente.
 *
 * Variables (en el entorno o en `.env`, que `lib/config.js` carga solo):
 *   SUPABASE_URL
 *   SUPABASE_SECRET_KEY   (o SUPABASE_SERVICE_ROLE_KEY; `sb_secret_…`)
 *   VERIFICAR_RETRIES / VERIFICAR_CONFIRM_DELAY_MS / VERIFICAR_RETRY_BASE_MS
 */
import config from '../lib/config.js';
import verificar from '../lib/verificar.js';

function argOf(argv, name, fallback = null) {
  const index = argv.indexOf(`--${name}`);
  if (index < 0) return fallback;
  const value = argv[index + 1];
  return value && !value.startsWith('--') ? value : true;
}

function resumenDe(row) {
  if (row.link_kind === 'torrent') return `torrent ${String(row.info_hash || '').slice(0, 8)}…`;
  const host = row.host_code || 'visor';
  const url = String(row.embed_url || '');
  return `${host} ${url.replace(/^https?:\/\//, '').slice(0, 42)}`;
}

async function main() {
  const argv = process.argv.slice(2);
  const dryRun = Boolean(argOf(argv, 'dry-run', false));
  const queue = String(argOf(argv, 'queue', 'pending'));
  const limit = Math.max(1, Number(argOf(argv, 'limit', 20)) || 20);
  const timeoutMs = Math.max(2000, Number(argOf(argv, 'timeout', 12000)) || 12000);
  const retries = argOf(argv, 'retries', undefined);
  const confirmDelay = argOf(argv, 'confirm-delay', undefined);
  const retryBase = argOf(argv, 'retry-base', undefined);
  const reliability = {
    ...(retries === undefined ? {} : { retries: Number(retries) }),
    ...(confirmDelay === undefined ? {} : { confirmDelayMs: Number(confirmDelay) }),
    ...(retryBase === undefined ? {} : { retryBaseMs: Number(retryBase) }),
  };
  const onlyId = argOf(argv, 'id', null);

  if (!['pending', 'recheck', 'both'].includes(queue)) {
    console.error(`--queue admite pending, recheck o both (recibí «${queue}»).`);
    process.exit(2);
  }
  if (!verificar.configured()) {
    console.error('Faltan variables. Hace falta:');
    console.error('  SUPABASE_URL          ', config.supabaseUrl || '(vacía)');
    console.error('  SUPABASE_SECRET_KEY   ', config.supabaseSecretKey ? '(lista)' : '(vacía)');
    console.error('');
    console.error('La clave secreta está en Supabase → Settings → API Keys. No vale la');
    console.error('publicable: record_check() solo la puede llamar service_role.');
    process.exit(2);
  }

  console.log(`Proyecto: ${config.supabaseUrl}`);
  console.log(`Cola: ${queue} · límite ${limit} · ${dryRun ? 'DRY-RUN (no se escribe nada)' : 'se anota con record_check()'}`);
  console.log('');

  try {
    if (onlyId) {
      const row = await verificar.fetchRow(Number(onlyId), { timeoutMs });
      if (!row) {
        console.error(`No existe el aporte ${onlyId}.`);
        process.exit(1);
      }
      const veredicto = await verificar.verifyRow(row, { timeoutMs, ...reliability });
      // Sin veredicto (ok === null) no se anota NADA: pedirle a record_check()
      // que vote «muerto» con p_ok=false dispararía un rechazo sin motivo.
      if (!dryRun && veredicto.ok !== null) {
        veredicto.recorded = await verificar.recordCheck(veredicto.id, {
          ok: veredicto.ok,
          reason: veredicto.ok
            ? null
            : (verificar.REASONS.includes(veredicto.reason) ? veredicto.reason : 'no-media'),
          kind: veredicto.kind,
          detail: veredicto.detail,
          timeoutMs,
        });
      }
      pinta(veredicto, row);
      console.log('');
      console.log(veredicto.ok === true ? '→ vivo'
        : veredicto.ok === false ? `→ muerto (${veredicto.reason})`
          : '→ sin veredicto: sigue pendiente, se reintentará');
      process.exit(veredicto.ok === true ? 0 : 1);
    }

    const tanda = await verificar.runQueue({
      kind: queue,
      limit,
      dryRun,
      timeoutMs,
      ...reliability,
      onProgress: pinta,
    });
    console.log('');
    console.log(`Revisados ${tanda.revisados} · vivos ${tanda.vivos} · muertos ${tanda.muertos}`
      + (tanda.indeterminados ? ` · sin veredicto ${tanda.indeterminados} (siguen pendientes)` : ''));
    if (dryRun && tanda.revisados) {
      console.log('Sin --dry-run se anotan en la base con record_check().');
    }
    process.exit(0);
  } catch (err) {
    console.error('');
    console.error(`No se pudo completar: ${err?.message || err}`);
    if (/HTTP 401|HTTP 403/.test(String(err?.message || ''))) {
      console.error('Eso huele a clave equivocada: hace falta la secreta, no la publicable.');
    }
    if (/PGRST204|could not find|does not exist/.test(String(err?.message || ''))) {
      console.error('Y eso a esquema sin aplicar: ejecuta supabase/comunidad.sql en el proyecto.');
    }
    if (/fetch failed|ENOTFOUND|ETIMEDOUT/.test(String(err?.message || ''))) {
      console.error('Y eso a que no se alcanza el proyecto: revisa SUPABASE_URL y la red.');
    }
    process.exit(1);
  }
}

function pinta(veredicto, row) {
  const marca = veredicto.ok === true ? '✓' : (veredicto.ok === false ? '✗' : '…');
  const confirmado = veredicto.detail?.confirmed ? ' · confirmado en 2 sondas' : '';
  const discrepancia = veredicto.detail?.discrepancy ? ' · SONDAS DISCREPAN' : '';
  const motivo = veredicto.ok === true
    ? (veredicto.detail?.extractor || veredicto.detail?.format || 'vivo')
    : (veredicto.ok === false
      ? `${veredicto.reason}${confirmado}`
      : `sin veredicto (${veredicto.detail?.note || veredicto.detail?.error || veredicto.detail?.status || 'transitorio'})${discrepancia}`);
  const extra = veredicto.recorded?.error ? ` · record_check: ${veredicto.recorded.error}` : '';
  console.log(`  ${marca} #${String(veredicto.id).padEnd(5)} ${resumenDe(row).padEnd(52)} ${motivo}${extra}`);
}

main();
