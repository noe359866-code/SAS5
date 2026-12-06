'use strict';

/**
 * Escrituras atómicas para los artefactos regenerados por las sondas.
 *
 * El temporal se crea en el mismo directorio que el destino, se sincroniza y
 * luego se renombra: un corte del proceso no deja un JSON/M3U truncado que la
 * siguiente ejecución confunda con datos válidos.
 */

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

function writeFileAtomicSync(filePath, data, { mode } = {}) {
  const target = path.resolve(String(filePath));
  const dir = path.dirname(target);
  fs.mkdirSync(dir, { recursive: true });

  let fileMode = mode;
  if (fileMode === undefined) {
    try { fileMode = fs.statSync(target).mode & 0o777; } catch { fileMode = 0o666; }
  }

  const temp = path.join(
    dir,
    `.${path.basename(target)}.${process.pid}.${crypto.randomBytes(6).toString('hex')}.tmp`,
  );
  let fd = null;
  try {
    fd = fs.openSync(temp, 'wx', fileMode);
    fs.writeFileSync(fd, data);
    fs.fsyncSync(fd);
    fs.closeSync(fd);
    fd = null;
    fs.renameSync(temp, target);

    // Persiste también el cambio de nombre cuando el sistema de archivos lo
    // permite. Algunos entornos (p. ej. ciertos volúmenes temporales) no
    // admiten fsync sobre directorios; el archivo ya quedó guardado igualmente.
    let dirFd = null;
    try {
      dirFd = fs.openSync(dir, 'r');
      fs.fsyncSync(dirFd);
    } catch { /* best effort */ }
    finally {
      if (dirFd !== null) {
        try { fs.closeSync(dirFd); } catch { /* best effort */ }
      }
    }
  } catch (err) {
    if (fd !== null) {
      try { fs.closeSync(fd); } catch { /* ignore cleanup error */ }
    }
    try { fs.unlinkSync(temp); } catch { /* temporal inexistente o ya movido */ }
    throw err;
  }
  return target;
}

function writeJsonAtomicSync(filePath, value, { space = 1, mode } = {}) {
  const json = JSON.stringify(value, null, space);
  if (json === undefined) throw new TypeError('No se puede serializar el valor como JSON');
  return writeFileAtomicSync(filePath, `${json}\n`, { mode });
}

module.exports = { writeFileAtomicSync, writeJsonAtomicSync };
