'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const ROOT = path.join(__dirname, '..');
const SCRIPT = path.join(ROOT, 'scripts', 'm3u-export.mjs');

function run(args) {
  return spawnSync(process.execPath, [SCRIPT, ...args], {
    cwd: ROOT,
    encoding: 'utf8',
    timeout: 30_000,
  });
}

describe('scripts/m3u-export.mjs', () => {
  test('valida, genera atómicamente, y evita reescribir si solo cambió la fecha', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'm3u-export-'));
    try {
      const output = path.join(dir, 'listas', 'canales.m3u');
      const first = run([`--output=${output}`]);
      assert.equal(first.status, 0, first.stderr);
      assert.match(first.stdout, /M3U escrita/);
      assert.ok(fs.existsSync(output));
      const initial = fs.readFileSync(output, 'utf8');
      assert.match(initial, /^#EXTM3U\n/);

      const second = run([`--output=${output}`]);
      assert.equal(second.status, 0, second.stderr);
      assert.match(second.stdout, /M3U sin cambios/);
      assert.equal(fs.readFileSync(output, 'utf8'), initial, 'no cambia el timestamp ni crea ruido en git');

      const check = run(['--check', `--output=${output}`]);
      assert.equal(check.status, 0, check.stderr);
      assert.match(check.stdout, /M3U actualizada y válida/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  test('--check y --dry-run detectan contenido obsoleto sin modificar el archivo', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'm3u-export-'));
    try {
      const output = path.join(dir, 'stale.m3u');
      fs.writeFileSync(output, '#EXTM3U\n#EXTINF:-1,Antigua\nhttps://old.example/live.m3u8\n');
      const before = fs.readFileSync(output, 'utf8');

      const check = run(['--check', `--output=${output}`]);
      assert.equal(check.status, 1);
      assert.match(check.stderr, /desactualizada/);
      assert.equal(fs.readFileSync(output, 'utf8'), before);

      const dry = run(['--dry-run', '--allow-large-change', `--output=${output}`]);
      assert.equal(dry.status, 0, dry.stderr);
      assert.match(dry.stdout, /DRY-RUN/);
      assert.equal(fs.readFileSync(output, 'utf8'), before);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  test('rechaza opciones de umbral inválidas sin tocar el destino', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'm3u-export-'));
    try {
      const output = path.join(dir, 'keep.m3u');
      fs.writeFileSync(output, 'keep\n');
      const result = run(['--max-drop-pct=101', `--output=${output}`]);
      assert.equal(result.status, 1);
      assert.match(result.stderr, /debe estar entre 0 y 100/);
      assert.equal(fs.readFileSync(output, 'utf8'), 'keep\n');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
