// Resuelve un usuario con sus permisos por módulo.
//  - Con base de datos (DB_HOST definido): tablas usuarios + permisos.
//  - Sin base de datos: variables ADMIN_EMAILS y DEV_USERS (modo de prueba / PC local).
// ADMIN_EMAILS siempre funciona como llave de emergencia, incluso si la base falla.
const { dbConfigured } = require('./db');
const { getUserRow, getModuleRows, getPermissionRows } = require('./store');
const { DEFAULT_MODULE_IDS } = require('./modules');

const ALL = { ver: true, subir: true, eliminar: true, analizar: true };
const NONE = { ver: false, subir: false, eliminar: false, analizar: false };

const splitList = (raw, sep) =>
  String(raw || '').split(sep).map((s) => s.trim().toLowerCase()).filter(Boolean);
const adminEmails = () => splitList(process.env.ADMIN_EMAILS, ',');

// permissions[idModulo] = { ver, subir, eliminar, analizar }   |   modules = ids donde puede ver
function buildUser({ email, name = '', role, moduleIds, perms }) {
  const permissions = {};
  for (const id of moduleIds) permissions[id] = role === 'admin' ? { ...ALL } : perms[id] || { ...NONE };
  return { email, name, role, active: true, permissions, modules: moduleIds.filter((id) => permissions[id].ver) };
}

const emergencyAdmin = (email, moduleIds) => buildUser({ email, role: 'admin', moduleIds, perms: {} });

function findEnvUser(key) {
  if (adminEmails().includes(key)) return emergencyAdmin(key, DEFAULT_MODULE_IDS);
  for (const chunk of String(process.env.DEV_USERS || '').split(';')) {
    const [rawEmail, rawModules = ''] = chunk.split('=');
    if ((rawEmail || '').trim().toLowerCase() !== key) continue;
    const perms = {};
    for (const id of splitList(rawModules, '|')) {
      if (DEFAULT_MODULE_IDS.includes(id)) perms[id] = { ver: true, subir: true, eliminar: false, analizar: true };
    }
    return buildUser({ email: key, role: 'user', moduleIds: DEFAULT_MODULE_IDS, perms });
  }
  return null;
}

async function findUser(email) {
  const key = String(email || '').toLowerCase();
  if (!dbConfigured()) return findEnvUser(key);

  let row, modules, permRows;
  try {
    [row, modules, permRows] = await Promise.all([getUserRow(key), getModuleRows(), getPermissionRows(key)]);
  } catch (err) {
    if (adminEmails().includes(key)) {
      console.error('Base de datos no disponible; entra como administrador de emergencia:', err.message);
      return emergencyAdmin(key, DEFAULT_MODULE_IDS);
    }
    throw err; // los demás reciben "intenta de nuevo" (503), no se les cierra la sesión
  }

  const moduleIds = modules.map((m) => m.id_modulo);
  if (!row || !row.activo) return adminEmails().includes(key) ? emergencyAdmin(key, moduleIds) : null;

  const role = row.rol === 'admin' ? 'admin' : 'user';
  const perms = {};
  for (const p of permRows) {
    if (!moduleIds.includes(p.id_modulo)) continue;
    // subir, eliminar y analizar solo valen si también puede ver
    perms[p.id_modulo] = { ver: p.puede_ver, subir: p.puede_ver && p.puede_subir, eliminar: p.puede_ver && p.puede_eliminar, analizar: p.puede_ver && p.puede_analizar };
  }
  return buildUser({ email: key, name: row.nombre, role, moduleIds, perms });
}

module.exports = { findUser };
