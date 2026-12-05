'use strict';

/**
 * Orden estricto del despliegue en Cloudflare Workers: un solo trabajador
 * (`ramdonlatam`) en el plan gratuito. Si wrangler.toml se desvía de estas
 * reglas (otro nombre, bindings de pago, techos por encima del plan free),
 * este test falla antes de que el error llegue al panel de Cloudflare.
 */

const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const toml = fs.readFileSync(path.join(__dirname, '..', 'wrangler.toml'), 'utf8');

describe('despliegue Cloudflare Workers (plan gratuito)', () => {
  test('un solo trabajador: wrangler declara exactamente ramdonlatam', () => {
    const names = [...toml.matchAll(/^name\s*=\s*"([^"]+)"/gm)].map((m) => m[1]);
    assert.deepEqual(names, ['ramdonlatam'],
      'wrangler.toml debe declarar un único worker llamado ramdonlatam (otro nombre crea un segundo worker)');
  });

  test('sin bindings de pago o cuota (KV, DO, Queues, D1, R2, Vectorize, AI, Workflows, Hyperdrive)', () => {
    // Solo cuentan las líneas activas: los comentarios pueden nombrarlos.
    const active = toml.split('\n').filter((l) => !l.trim().startsWith('#')).join('\n');
    for (const banned of ['kv_namespaces', 'durable_objects', 'queues', 'd1_databases',
      'r2_buckets', 'vectorize_indexes', 'hyperdrive', '[ai]', '[workflows]']) {
      assert.ok(!active.includes(banned), `binding prohibido en el plan gratuito: ${banned}`);
    }
  });

  test('runtime fijado: compatibility_date y nodejs_compat', () => {
    assert.match(toml, /^compatibility_date\s*=\s*"20\d\d-/m);
    assert.match(toml, /compatibility_flags\s*=\s*\[[^\]]*"nodejs_compat"/);
    assert.match(toml, /^main\s*=\s*"worker\.mjs"/m);
  });

  test('los assets estáticos (gratis e ilimitados) ganan antes que el Worker', () => {
    assert.match(toml, /\[assets\][\s\S]*?directory\s*=\s*"\.\/public"/);
    assert.match(toml, /\[assets\][\s\S]*?run_worker_first\s*=\s*false/);
  });

  test('el secreto del proxy se configura fuera del archivo versionado', () => {
    assert.match(toml, /wrangler secret put M3U_PROXY_SECRET/);
    const active = toml.split('\n').filter((line) => !line.trim().startsWith('#')).join('\n');
    assert.ok(!/^M3U_PROXY_SECRET\s*=/m.test(active), 'el secreto no debe estar en [vars]');
  });

  test('la URL de Supabase viaja en [vars]: se despliega sola', () => {
    // No es un secreto: es la URL pública del proyecto, y sin la clave no sirve
    // para nada. Si no está aquí hay que ponerla a mano en Cloudflare en cada
    // instalación, y /aportar sale cerrado sin que nadie sepa por qué.
    const active = toml.split('\n').filter((l) => !l.trim().startsWith('#')).join('\n');
    assert.match(active, /^SUPABASE_URL\s*=\s*"https:\/\/[a-z0-9]+\.supabase\.co"\s*$/m,
      'SUPABASE_URL debe estar en [vars] de wrangler.toml');
  });

  test('la clave publishable puede ir en [vars], pero la decisión consta por escrito', () => {
    // `sb_publishable_…` es pública por diseño: Supabase la piensa para el
    // navegador y el RLS es quien protege los datos. Tenerla en [vars] evita un
    // paso manual en cada instalación. Lo que no vale es que sea una decisión
    // implícita: el archivo tiene que decirlo, y tiene que decir también cómo
    // se rota si algún día se quiere privada de verdad.
    const active = toml.split('\n').filter((l) => !l.trim().startsWith('#')).join('\n');
    if (/^SUPABASE_PUBLISHABLE_KEY\s*=/m.test(active)) {
      assert.match(toml, /clave pública|sb_publishable_…/,
        'si la clave publishable va en [vars], wrangler.toml debe explicar que es pública por diseño');
      assert.match(toml, /SUPABASE_ANON_KEY|secret/,
        'y debe recordar el nombre alternativo aceptado como secret');
    }
  });

  test('la clave SECRETA de Supabase no se versiona en ningún sitio', () => {
    // Esta sí salta el RLS. Solo la usa el verificador, fuera del Worker.
    const active = toml.split('\n').filter((l) => !l.trim().startsWith('#')).join('\n');
    for (const prohibida of ['SUPABASE_SECRET_KEY', 'SUPABASE_SERVICE_ROLE_KEY']) {
      assert.ok(!new RegExp(`^${prohibida}\\s*=`, 'm').test(active),
        `${prohibida} no debe estar en wrangler.toml`);
    }
    // Recorre todo lo versionado: ni wrangler, ni plantillas, ni código, ni docs.
    const archivos = require('node:child_process')
      .execSync('git ls-files', { cwd: path.join(__dirname, '..'), encoding: 'utf8' })
      .split('\n').filter((f) => f && !f.startsWith('.probe/'));
    for (const f of archivos) {
      let contenido;
      try { contenido = fs.readFileSync(path.join(__dirname, '..', f), 'utf8'); } catch { continue; }
      assert.doesNotMatch(contenido, /sb_secret_[A-Za-z0-9_-]{8,}/,
        `${f}: hay una clave secreta de Supabase versionada`);
      // [^\S\n] y no \s: \s se come el salto de línea y el \S de después
      // agarra el primer carácter del renglón siguiente (falso positivo con
      // `SUPABASE_SECRET_KEY=` vacío, que es justo lo correcto en una plantilla).
      assert.ok(!/^SUPABASE_SECRET_KEY[^\S\n]*=[^\S\n]*\S/m.test(contenido),
        `${f}: SUPABASE_SECRET_KEY tiene valor; debe ir solo en secretos de Actions`);
    }
  });

  test('ni la URL ni la clave de Supabase se hardcodean en el código', () => {
    // Regresión real (1dca1ca): el código llevaba la URL y la clave como
    // respaldo de `env.X || '…'`. Consecuencias: cualquier clon de este repo
    // público que se despliegue apunta en silencio a ESTE proyecto; falta de
    // configuración queda tapada porque `comunidadGap` nunca avisa; y nueve
    // tests que ejercitan el estado «sin configurar» dejan de probar nada.
    const fuentes = require('node:child_process')
      .execSync('git ls-files lib api worker.mjs scripts', { cwd: path.join(__dirname, '..'), encoding: 'utf8' })
      .split('\n').filter(Boolean);
    assert.ok(fuentes.length > 20, 'el listado de fuentes no puede estar vacío');
    for (const f of fuentes) {
      let contenido;
      try { contenido = fs.readFileSync(path.join(__dirname, '..', f), 'utf8'); } catch { continue; }
      assert.doesNotMatch(contenido, /sb_publishable_[A-Za-z0-9_-]{8,}/,
        `${f}: clave de Supabase hardcodeada en el código`);
      assert.doesNotMatch(contenido, /https:\/\/[a-z0-9]+\.supabase\.co/,
        `${f}: URL de un proyecto Supabase hardcodeada; la configuración viene del entorno`);
    }
  });

  test('la marca pública del worker coincide con su nombre', () => {
    const worker = fs.readFileSync(path.join(__dirname, '..', 'worker.mjs'), 'utf8');
    assert.match(worker, /net\.ramdonlatam\.catalogos/, 'worker.mjs debe anunciar el addon net.ramdonlatam.catalogos');
  });

  test('semillas de canales caben en el límite gzip de Cloudflare Workers (1 MiB) y sin relleno wildcard', () => {
    const zlib = require('node:zlib');
    const dataDir = path.join(__dirname, '..', 'lib', 'data');
    const files = fs.readdirSync(dataDir).filter((f) => /^liveChannels.*Seed\.json$/.test(f));
    assert.ok(files.length >= 6);
    let combined = '';
    for (const f of files) {
      const raw = fs.readFileSync(path.join(dataDir, f), 'utf8');
      combined += raw;
      const rows = JSON.parse(raw);
      const generic = rows.filter((r) => /^tvclub\s+\d+$/i.test(String(r?.name || '').trim())).length;
      assert.equal(generic, 0, `${f} no debe contener nombres anónimos «tvclub N» (encontrados: ${generic})`);
    }
    const gzKiB = zlib.gzipSync(Buffer.from(combined, 'utf8')).length / 1024;
    // El Worker + dependencias ocupa ~373 KiB gzip; tope de 630 KiB para semillas
    // mantiene la subida total por debajo del límite gratuito de 1024 KiB.
    assert.ok(gzKiB < 630, `semillas demasiado grandes: ${gzKiB.toFixed(1)} KiB gzip (límite de seguridad 630 KiB)`);
  });
});
