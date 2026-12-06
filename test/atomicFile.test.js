'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { writeFileAtomicSync, writeJsonAtomicSync } = require('../lib/atomicFile');

describe('atomicFile', () => {
  test('crea directorios, reemplaza de forma atómica y no deja temporales', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'channel-atomic-'));
    try {
      const file = path.join(dir, 'nested', 'seed.json');
      writeJsonAtomicSync(file, [{ name: 'Canal 1' }]);
      assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')), [{ name: 'Canal 1' }]);
      writeFileAtomicSync(file, 'contenido completo\n');
      assert.equal(fs.readFileSync(file, 'utf8'), 'contenido completo\n');
      assert.deepEqual(fs.readdirSync(path.dirname(file)), ['seed.json']);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  test('rechaza valores que no se pueden serializar como JSON', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'channel-atomic-'));
    try {
      assert.throws(() => writeJsonAtomicSync(path.join(dir, 'empty.json'), undefined), /serializar/);
      assert.deepEqual(fs.readdirSync(dir), []);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
