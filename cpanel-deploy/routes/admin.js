// API del panel de administración. Solo rol "admin" y solo con base de datos configurada.
const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { dbConfigured } = require('../services/db');
const { appendLog } = require('../services/store');
const store = require('../services/adminStore');

const router = express.Router();
const DOMAIN = (process.env.ALLOWED_DOMAIN || 'soldelpacifico.com.pe').toLowerCase();
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
const bad = (msg) => new HttpError(400, msg);

// Envuelve cada ruta: errores de validación -> JSON claro; el resto -> manejador general (500).
const h = (fn) => async (req, res, next) => {
  try {
    await fn(req, res);
  } catch (err) {
    if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
    return next(err);
  }
};
const onDuplicate = (promise, msg) =>
  promise.catch((err) => {
    throw err && err.code === 'ER_DUP_ENTRY' ? new HttpError(409, msg) : err;
  });

// ---------- Validaciones ----------
function parseEmail(v) {
  const email = String(v || '').trim().toLowerCase();
  if (email.length > 190 || !/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(email)) throw bad('El correo no es válido.');
  if (!email.endsWith(`@${DOMAIN}`)) throw bad(`El correo debe terminar en @${DOMAIN}.`);
  return email;
}
function parseText(v, max, label) {
  const s = String(v === undefined || v === null ? '' : v).trim();
  if (!s || s.length > max) throw bad(`${label} es obligatorio (máximo ${max} caracteres).`);
  return s;
}
function parseRole(v) {
  if (v !== 'admin' && v !== 'user') throw bad('El rol debe ser admin o user.');
  return v;
}
function parseModuleId(v) {
  const s = String(v || '').trim();
  if (!s || s.length > 60 || !SLUG.test(s)) throw bad('No pude armar un código válido para el área. Usa letras y números.');
  return s;
}
function parseIcon(v) {
  const s = String(v || 'folder').trim();
  if (!/^[a-z0-9-]{1,40}$/.test(s)) throw bad('El icono no es válido.');
  return s;
}
function parseOrden(v) {
  const n = Number.parseInt(v, 10);
  return Number.isNaN(n) ? 0 : Math.max(0, Math.min(999, n));
}
// Acepta el enlace de la carpeta de Drive o el ID suelto. Devuelve solo el ID (o null si va vacío).
function parseFolderId(v) {
  const raw = String(v === undefined || v === null ? '' : v).trim();
  if (!raw) return null;
  const m = raw.match(/\/folders\/([A-Za-z0-9_-]{10,})/) || raw.match(/[?&]id=([A-Za-z0-9_-]{10,})/) || raw.match(/^([A-Za-z0-9_-]{10,})$/);
  if (!m) throw bad('No pude leer el ID de la carpeta. Pega el enlace de la carpeta de Drive o su ID.');
  return m[1];
}
function slugify(s) {
  return String(s)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' y ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}
// Solo conserva áreas existentes donde puede ver; subir y eliminar valen únicamente con "ver".
async function normalizePerms(raw, role) {
  if (role === 'admin') return {}; // el administrador accede a todo
  const valid = new Set((await store.listModules()).map((m) => m.id_modulo));
  const out = {};
  const entries = raw && typeof raw === 'object' ? Object.entries(raw) : [];
  for (const [id, p] of entries) {
    if (!valid.has(id)) throw bad(`El área "${id}" no existe.`);
    if (!p || p.ver !== true) continue;
    out[id] = { ver: true, subir: p.subir === true, eliminar: p.eliminar === true, analizar: p.analizar === true };
  }
  return out;
}
const audit = (req, ruta, archivo) => appendLog({ email: req.user.email, accion: 'ADMIN', ruta, archivo });

// ---------- Acceso ----------
router.use(requireAuth);
router.use((req, res, next) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Solo el administrador puede entrar aquí.' });
  if (!dbConfigured()) {
    return res.status(409).json({ error: 'La administración necesita la base de datos. Configura DB_HOST, DB_NAME, DB_USER y DB_PASSWORD.' });
  }
  return next();
});

// ---------- Usuarios ----------
router.get('/users', h(async (req, res) => res.json(await store.listUsers())));

router.post('/users', h(async (req, res) => {
  const b = req.body || {};
  const email = parseEmail(b.email);
  const rol = parseRole(b.rol);
  const user = { email, nombre: parseText(b.nombre, 120, 'El nombre'), rol, activo: b.activo !== false, permisos: await normalizePerms(b.permisos, rol) };
  await onDuplicate(store.saveUser(user, { isNew: true }), 'Ya existe un usuario con ese correo.');
  await audit(req, 'usuarios/crear', email);
  res.status(201).json({ ok: true });
}));

router.put('/users/:email', h(async (req, res) => {
  const b = req.body || {};
  const email = parseEmail(req.params.email);
  const rol = parseRole(b.rol);
  const activo = b.activo !== false;
  if (email === req.user.email && (rol !== 'admin' || !activo)) {
    throw bad('No puedes quitarte tu propio acceso de administrador.');
  }
  const user = { email, nombre: parseText(b.nombre, 120, 'El nombre'), rol, activo, permisos: await normalizePerms(b.permisos, rol) };
  if (!(await store.saveUser(user, { isNew: false }))) throw new HttpError(404, 'El usuario no existe.');
  await audit(req, 'usuarios/editar', email);
  res.json({ ok: true });
}));

router.delete('/users/:email', h(async (req, res) => {
  const email = parseEmail(req.params.email);
  if (email === req.user.email) throw bad('No puedes eliminar tu propio usuario.');
  if (!(await store.deleteUser(email))) throw new HttpError(404, 'El usuario no existe.');
  await audit(req, 'usuarios/eliminar', email);
  res.status(204).end();
}));

// ---------- Áreas y carpetas de Drive ----------
router.get('/modules', h(async (req, res) => res.json(await store.listModules())));

router.post('/modules', h(async (req, res) => {
  const b = req.body || {};
  const nombre = parseText(b.nombre, 120, 'El nombre');
  const m = {
    id_modulo: parseModuleId(b.id_modulo ? b.id_modulo : slugify(nombre)),
    nombre,
    icono: parseIcon(b.icono),
    id_carpeta_drive: parseFolderId(b.id_carpeta_drive),
    orden: parseOrden(b.orden),
    activo: b.activo !== false,
  };
  await onDuplicate(store.createModule(m), 'Ya existe un área con ese nombre.');
  await audit(req, 'areas/crear', m.id_modulo);
  res.status(201).json(m);
}));

router.put('/modules/:id', h(async (req, res) => {
  const b = req.body || {};
  const m = {
    id_modulo: parseModuleId(req.params.id),
    nombre: parseText(b.nombre, 120, 'El nombre'),
    icono: parseIcon(b.icono),
    id_carpeta_drive: parseFolderId(b.id_carpeta_drive),
    orden: parseOrden(b.orden),
    activo: b.activo !== false,
  };
  if (!(await store.updateModule(m))) throw new HttpError(404, 'El área no existe.');
  await audit(req, 'areas/editar', m.id_modulo);
  res.json(m);
}));

router.delete('/modules/:id', h(async (req, res) => {
  const id = parseModuleId(req.params.id);
  if (!(await store.deleteModule(id))) throw new HttpError(404, 'El área no existe.');
  await audit(req, 'areas/eliminar', id);
  res.status(204).end();
}));


// ---------- Registro de actividad ----------
router.get('/log', h(async (req, res) => {
  const q = req.query;
  const date = (v, label) => {
    if (v === undefined || v === '') return '';
    if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) throw bad(`La fecha "${label}" no es válida.`);
    return v;
  };
  const accion = typeof q.accion === 'string' ? q.accion : '';
  if (accion && !/^[A-Z_]{1,20}$/.test(accion)) throw bad('La acción no es válida.');
  const email = typeof q.email === 'string' ? q.email.trim().slice(0, 190) : '';
  res.json(await store.listLog({
    desde: date(q.desde, 'desde'),
    hasta: date(q.hasta, 'hasta'),
    email,
    accion,
    page: Number.parseInt(q.page, 10),
    pageSize: 50,
  }));
}));

module.exports = router;
