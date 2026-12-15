// Consultas a la base de datos (siempre con parámetros "?", nunca concatenando texto).
const { dbConfigured, getPool } = require('./db');

const flag = (v) => Number(v) === 1; // TINYINT(1) llega como 0/1

async function getUserRow(email) {
  const [rows] = await getPool().execute(
    'SELECT email, nombre, rol, activo FROM usuarios WHERE email = ? LIMIT 1',
    [email]
  );
  return rows[0] ? { ...rows[0], activo: flag(rows[0].activo) } : null;
}

async function getModuleRows() {
  const [rows] = await getPool().execute(
    'SELECT id_modulo, nombre, icono, id_carpeta_drive FROM modulos WHERE activo = 1 ORDER BY orden, nombre'
  );
  return rows;
}

async function getPermissionRows(email) {
  const [rows] = await getPool().execute(
    'SELECT id_modulo, puede_ver, puede_subir, puede_eliminar, puede_analizar FROM permisos WHERE email = ?',
    [email]
  );
  return rows.map((r) => ({
    id_modulo: r.id_modulo,
    puede_ver: flag(r.puede_ver),
    puede_subir: flag(r.puede_subir),
    puede_eliminar: flag(r.puede_eliminar),
    puede_analizar: flag(r.puede_analizar),
  }));
}

// Fecha y hora de Lima: "2026-11-10 09:15:42"
const limaNow = () => new Date().toLocaleString('sv-SE', { timeZone: 'America/Lima' });

// Nunca interrumpe la operación del usuario: si falla, solo lo deja en la consola.
async function appendLog({ email, accion, ruta = '', archivo = '' }) {
  if (!dbConfigured()) return;
  try {
    await getPool().execute(
      'INSERT INTO log (fecha_hora, email, accion, ruta, archivo) VALUES (?, ?, ?, ?, ?)',
      [limaNow(), String(email).slice(0, 190), String(accion).slice(0, 20), String(ruta).slice(0, 255), String(archivo).slice(0, 255)]
    );
  } catch (err) {
    console.error('No se pudo escribir en el log:', err.message);
  }
}

module.exports = { getUserRow, getModuleRows, getPermissionRows, appendLog };
