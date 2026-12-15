// Módulos (sedes de RRHH): de la tabla "modulos" si hay base de datos; si no, los 2 por defecto.
const { dbConfigured } = require('./db');
const { getModuleRows } = require('./store');

const DEFAULT_MODULES = [
  { id: 'rrhh-sur', nombre: 'RRHH Sur', icono: 'users' },
  { id: 'rrhh-centro', nombre: 'RRHH Centro', icono: 'users' },
];
const DEFAULT_MODULE_IDS = DEFAULT_MODULES.map((m) => m.id);

// Sin base de datos (PC local) las carpetas se pueden asignar con DRIVE_FOLDERS="rrhh-sur=<enlace o ID>;rrhh-centro=<enlace o ID>".
function envFolders() {
  const out = {};
  for (const chunk of String(process.env.DRIVE_FOLDERS || '').split(';')) {
    const [id, raw = ''] = chunk.split('=');
    const m = raw.match(/\/folders\/([A-Za-z0-9_-]{10,})/) || raw.trim().match(/^([A-Za-z0-9_-]{10,})$/);
    if (id && m) out[id.trim()] = m[1];
  }
  return out;
}

async function getModules() {
  if (!dbConfigured()) {
    const folders = envFolders();
    return DEFAULT_MODULES.map((m) => ({ ...m, folderId: folders[m.id] || null }));
  }
  try {
    const rows = await getModuleRows();
    return rows.map((m) => ({ id: m.id_modulo, nombre: m.nombre, icono: m.icono || 'folder', folderId: m.id_carpeta_drive }));
  } catch (err) {
    console.error('No se pudieron leer los módulos de la base de datos:', err.message);
    return DEFAULT_MODULES;
  }
}

module.exports = { getModules, DEFAULT_MODULE_IDS };
