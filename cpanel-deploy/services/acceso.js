// Piezas comunes de las rutas de vacantes, CV y análisis: permisos por sede y resolución de vacantes.
const { dbConfigured, getPool } = require('./db');
const { getModules } = require('./modules');
const drive = require('./drive');

const { DriveError } = drive;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const h = (fn) => async (req, res, next) => {
  try {
    await fn(req, res);
  } catch (err) {
    if (res.headersSent) return undefined; // el archivo ya se estaba enviando: solo se corta la conexión
    if (err instanceof DriveError) return res.status(err.status).json({ error: err.message });
    return next(err);
  }
  return undefined;
};

const isAdmin = (req) => req.user.role === 'admin';
const can = (req, idModulo, perm) => Boolean(req.user.permissions && req.user.permissions[idModulo] && req.user.permissions[idModulo][perm]);
const dbId = (raw) => (/^\d{1,10}$/.test(String(raw)) ? Number(raw) : null);

function ensureReady(req) {
  if (!dbConfigured()) throw new DriveError(503, 'Las vacantes requieren la base de datos (DB_HOST en el servidor).');
  if (!drive.driveConfigured()) {
    throw new DriveError(503, isAdmin(req)
      ? 'Google Drive aún no está conectado: faltan GOOGLE_CLIENT_SECRET y GOOGLE_REFRESH_TOKEN en el servidor (npm run drive:auth).'
      : 'Google Drive aún no está disponible. Avisa al área de Sistemas.');
  }
}

// Módulo existente + permiso pedido (siempre incluye "ver") + carpeta raíz asignada.
async function resolveModule(req, id, perm, what) {
  if (!SLUG.test(id)) throw new DriveError(400, 'Sede no válida.');
  const mod = (await getModules()).find((m) => m.id === id);
  if (!mod) throw new DriveError(404, 'La sede no existe.');
  if (!can(req, id, 'ver')) throw new DriveError(403, 'No tienes acceso a esta sede.');
  if (perm && !can(req, id, perm)) throw new DriveError(403, `No tienes permiso para ${what} en esta sede.`);
  if (!mod.folderId) {
    throw new DriveError(409, isAdmin(req)
      ? 'Esta sede aún no tiene carpeta de Drive. Asígnala en Administración > Módulos.'
      : 'Esta sede aún no tiene carpeta de Drive. Pide al administrador que la asigne.');
  }
  return mod;
}

// Vacante por id + permiso sobre su módulo. Si no tiene acceso, responde igual que si no existiera.
async function resolveVacante(req, rawId, perm, what) {
  ensureReady(req);
  const id = dbId(rawId);
  if (id === null) throw new DriveError(400, 'Vacante no válida.');
  const [rows] = await getPool().execute(
    'SELECT id, id_modulo, titulo, descripcion_txt, requisitos_json, estado, id_carpeta_drive, creado_por, creado_en FROM vacantes WHERE id = ? LIMIT 1',
    [id]
  );
  if (!rows[0] || !can(req, rows[0].id_modulo, 'ver')) throw new DriveError(404, 'La vacante no existe.');
  const mod = await resolveModule(req, rows[0].id_modulo, perm, what);
  if (!rows[0].id_carpeta_drive) throw new DriveError(409, 'La vacante no tiene carpeta de Drive.');
  return { vac: rows[0], mod };
}

module.exports = { h, isAdmin, can, dbId, ensureReady, resolveModule, resolveVacante };
