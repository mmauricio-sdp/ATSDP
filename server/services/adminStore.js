// Consultas del panel de administración (siempre con parámetros "?").
const { getPool } = require('./db');

const flag = (v) => Number(v) === 1;

async function withTx(fn) {
  const conn = await getPool().getConnection();
  try {
    await conn.beginTransaction();
    const out = await fn(conn);
    await conn.commit();
    return out;
  } catch (err) {
    try {
      await conn.rollback();
    } catch {
      /* la conexión ya se cerró */
    }
    throw err;
  } finally {
    conn.release();
  }
}

// ---------- Usuarios y permisos ----------
async function listUsers() {
  const pool = getPool();
  const [users] = await pool.execute('SELECT email, nombre, rol, activo, creado_en FROM usuarios ORDER BY nombre, email');
  const [perms] = await pool.execute('SELECT email, id_modulo, puede_ver, puede_subir, puede_eliminar, puede_analizar FROM permisos');
  const byEmail = {};
  for (const p of perms) {
    if (!byEmail[p.email]) byEmail[p.email] = {};
    byEmail[p.email][p.id_modulo] = { ver: flag(p.puede_ver), subir: flag(p.puede_subir), eliminar: flag(p.puede_eliminar), analizar: flag(p.puede_analizar) };
  }
  return users.map((u) => ({
    email: u.email,
    nombre: u.nombre,
    rol: u.rol,
    activo: flag(u.activo),
    creado_en: u.creado_en,
    permisos: byEmail[u.email] || {},
  }));
}

// Crea o actualiza al usuario y REEMPLAZA sus permisos, todo en una transacción.
// Devuelve false si se pidió actualizar a alguien que no existe.
async function saveUser({ email, nombre, rol, activo, permisos }, { isNew }) {
  return withTx(async (conn) => {
    if (isNew) {
      await conn.execute('INSERT INTO usuarios (email, nombre, rol, activo) VALUES (?, ?, ?, ?)', [email, nombre, rol, activo ? 1 : 0]);
    } else {
      const [found] = await conn.execute('SELECT email FROM usuarios WHERE email = ?', [email]);
      if (found.length === 0) return false;
      await conn.execute('UPDATE usuarios SET nombre = ?, rol = ?, activo = ? WHERE email = ?', [nombre, rol, activo ? 1 : 0, email]);
    }
    await conn.execute('DELETE FROM permisos WHERE email = ?', [email]);
    for (const [idModulo, p] of Object.entries(permisos)) {
      await conn.execute(
        'INSERT INTO permisos (email, id_modulo, puede_ver, puede_subir, puede_eliminar, puede_analizar) VALUES (?, ?, 1, ?, ?, ?)',
        [email, idModulo, p.subir ? 1 : 0, p.eliminar ? 1 : 0, p.analizar ? 1 : 0]
      );
    }
    return true;
  });
}

async function deleteUser(email) {
  const [res] = await getPool().execute('DELETE FROM usuarios WHERE email = ?', [email]); // permisos: ON DELETE CASCADE
  return res.affectedRows > 0;
}

// ---------- Áreas (módulos) y su carpeta de Drive ----------
async function listModules() {
  const [rows] = await getPool().execute(
    'SELECT id_modulo, nombre, icono, id_carpeta_drive, orden, activo FROM modulos ORDER BY orden, nombre'
  );
  return rows.map((r) => ({ ...r, orden: Number(r.orden), activo: flag(r.activo) }));
}

async function createModule(m) {
  await getPool().execute(
    'INSERT INTO modulos (id_modulo, nombre, icono, id_carpeta_drive, orden, activo) VALUES (?, ?, ?, ?, ?, ?)',
    [m.id_modulo, m.nombre, m.icono, m.id_carpeta_drive, m.orden, m.activo ? 1 : 0]
  );
}

async function updateModule(m) {
  const pool = getPool();
  const [found] = await pool.execute('SELECT id_modulo FROM modulos WHERE id_modulo = ?', [m.id_modulo]);
  if (found.length === 0) return false;
  await pool.execute(
    'UPDATE modulos SET nombre = ?, icono = ?, id_carpeta_drive = ?, orden = ?, activo = ? WHERE id_modulo = ?',
    [m.nombre, m.icono, m.id_carpeta_drive, m.orden, m.activo ? 1 : 0, m.id_modulo]
  );
  return true;
}

async function deleteModule(id) {
  const [res] = await getPool().execute('DELETE FROM modulos WHERE id_modulo = ?', [id]); // permisos: ON DELETE CASCADE
  return res.affectedRows > 0;
}

// ---------- Registro de actividad ----------
async function listLog({ desde, hasta, email, accion, page, pageSize }) {
  const where = [];
  const params = [];
  if (desde) { where.push('fecha_hora >= ?'); params.push(`${desde} 00:00:00`); }
  if (hasta) { where.push('fecha_hora <= ?'); params.push(`${hasta} 23:59:59`); }
  if (email) { where.push('email LIKE ?'); params.push(`%${email.replace(/[\\%_]/g, '\\$&')}%`); }
  if (accion) { where.push('accion = ?'); params.push(accion); }
  const clause = where.length ? `WHERE ${where.join(' AND ')}` : ''; // solo texto fijo, sin datos del usuario

  const limit = Math.max(1, Math.min(200, Number(pageSize) || 50));
  const current = Math.max(1, Number(page) || 1);
  const offset = (current - 1) * limit; // enteros ya validados: se escriben directo (LIMIT con "?" falla en algunos MySQL)

  const pool = getPool();
  const [countRows] = await pool.execute(`SELECT COUNT(*) AS total FROM log ${clause}`, params);
  const [rows] = await pool.execute(
    `SELECT id, fecha_hora, email, accion, ruta, archivo FROM log ${clause} ORDER BY id DESC LIMIT ${limit} OFFSET ${offset}`,
    params
  );
  return { rows: rows.map((r) => ({ ...r, id: Number(r.id) })), total: Number(countRows[0].total), page: current, pageSize: limit };
}

module.exports = { listUsers, saveUser, deleteUser, listModules, createModule, updateModule, deleteModule, listLog };
