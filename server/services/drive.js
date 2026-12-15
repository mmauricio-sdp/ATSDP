// Google Drive con OAuth de una cuenta corporativa: lectura, creación de carpetas, subida y papelera.
// Seguridad: el navegador nunca decide qué carpeta se ve; cada carpeta o archivo pedido
// se verifica subiendo por sus padres hasta la carpeta raíz configurada para el módulo.
const FOLDER = 'application/vnd.google-apps.folder';
const ID_RE = /^[A-Za-z0-9_-]{10,}$/;
const CACHE_TTL_MS = 5 * 60 * 1000;
const MAX_DEPTH = 12;
// Carpetas grandes (OC/OS con ~1000 archivos): una consulta a Drive trae hasta 1000. El tope por carpeta es DRIVE_MAX_ITEMS (5000 por defecto, máximo 20000).
const LIST_PAGE_SIZE = 1000;
const LIST_PAGES = Math.ceil(Math.min(Math.max(Number(process.env.DRIVE_MAX_ITEMS) || 5000, LIST_PAGE_SIZE), 20000) / LIST_PAGE_SIZE);

class DriveError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

let client;

// Conexión con OAuth (Client ID + Secret + Refresh Token de una cuenta corporativa con acceso a las carpetas).
// El token se genera una sola vez con: npm run drive:auth
const driveConfigured = () => Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.GOOGLE_REFRESH_TOKEN);
const isValidId = (id) => typeof id === 'string' && ID_RE.test(id);

function api() {
  if (client) return client;
  const { drive, auth } = require('@googleapis/drive'); // paquete liviano (no el googleapis completo)
  const oauth = new auth.OAuth2(process.env.GOOGLE_CLIENT_ID, process.env.GOOGLE_CLIENT_SECRET);
  oauth.setCredentials({ refresh_token: process.env.GOOGLE_REFRESH_TOKEN }); // el access_token se renueva solo
  client = drive({ version: 'v3', auth: oauth });
  return client;
}

// Convierte errores de Google en mensajes claros.
function wrap(err) {
  if (err instanceof DriveError) return err;
  const status = Number(err && (err.code || err.status || (err.response && err.response.status))) || 0;
  const detail = `${(err && err.message) || ''} ${JSON.stringify((err && err.response && err.response.data) || '')}`;
  if (/insufficient.{0,30}scope|ACCESS_TOKEN_SCOPE_INSUFFICIENT/i.test(detail)) {
    return new DriveError(502, 'El token de Drive es de solo lectura. Genera uno nuevo con npm run drive:auth (permiso completo de Drive).');
  }
  if (status === 404) return new DriveError(404, 'No se encontró en Drive, o la cuenta conectada no tiene acceso.');
  if (status === 403) return new DriveError(403, 'Drive rechazó el acceso (permisos o límite de uso).');
  if (status === 401 || /invalid_grant|invalid_client|unauthorized/i.test(String((err && err.message) || ''))) {
    return new DriveError(502, 'No se pudo autenticar con Google. El token de Drive venció o fue revocado: genera uno nuevo con npm run drive:auth.');
  }
  console.error('Error de Drive:', err && err.message);
  return new DriveError(502, 'No se pudo consultar Google Drive. Inténtalo de nuevo.');
}

const metaCache = new Map(); // id -> { at, meta }

// fresh: ignora la caché (las operaciones que modifican deben ver el estado real).
async function getMeta(id, fresh = false) {
  const hit = metaCache.get(id);
  if (!fresh && hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.meta;
  let res;
  try {
    res = await api().files.get({ fileId: id, fields: 'id,name,mimeType,parents,trashed,size,modifiedTime', supportsAllDrives: true });
  } catch (err) {
    throw wrap(err);
  }
  remember(res.data);
  return res.data;
}

function remember(meta) {
  if (metaCache.size > 3000) metaCache.clear();
  metaCache.set(meta.id, { at: Date.now(), meta });
}

// Cadena de carpetas desde la raíz del módulo hasta folderId (raíz primero).
// Si folderId no está dentro de la raíz, falla: así nadie sale de su módulo con un ID inventado.
async function folderChain(rootId, folderId) {
  const chain = [];
  let current = folderId;
  for (let i = 0; i < MAX_DEPTH; i += 1) {
    let meta;
    try {
      meta = await getMeta(current);
    } catch (err) {
      // Si al subir dejamos de ver la carpeta padre sin haber pasado por la raíz, estamos fuera del módulo.
      if (i > 0 && err instanceof DriveError && err.status === 404) throw new DriveError(403, 'Esa carpeta no pertenece a este módulo.');
      throw err;
    }
    if (meta.trashed) throw new DriveError(404, 'La carpeta está en la papelera de Drive.');
    chain.unshift(meta);
    if (current === rootId) return chain;
    current = meta.parents && meta.parents[0];
    if (!current) break;
  }
  throw new DriveError(403, 'Esa carpeta no pertenece a este módulo.');
}

// Hijos de una carpeta: carpetas primero y orden natural (01, 02, ... 10).
// foldersOnly: solo subcarpetas (lo usa el selector de destino al mover archivos).
async function listChildren(folderId, { foldersOnly = false } = {}) {
  if (!isValidId(folderId)) throw new DriveError(400, 'Carpeta no válida.');
  const items = [];
  let pageToken;
  for (let page = 0; page < LIST_PAGES; page += 1) {
    let res;
    try {
      res = await api().files.list({
        q: `'${folderId}' in parents and trashed = false${foldersOnly ? ` and mimeType = '${FOLDER}'` : ''}`,
        fields: 'nextPageToken, files(id,name,mimeType,size,modifiedTime,parents)',
        orderBy: 'folder,name_natural',
        pageSize: LIST_PAGE_SIZE,
        pageToken,
        supportsAllDrives: true,
        includeItemsFromAllDrives: true,
      });
    } catch (err) {
      throw wrap(err);
    }
    for (const f of res.data.files || []) {
      // Las subcarpetas que trae el listado se guardan en caché (la consulta excluye la papelera): al entrar a una,
      // folderChain ya la conoce y solo falta listar su contenido (antes eran varias consultas en serie).
      // Los archivos no: abrir, renombrar o eliminar siguen consultando su estado a Drive.
      if (f.mimeType === FOLDER) remember({ id: f.id, name: f.name, mimeType: f.mimeType, parents: f.parents, trashed: false });
      items.push({
        id: f.id,
        name: f.name,
        mimeType: f.mimeType,
        isFolder: f.mimeType === FOLDER,
        size: f.size ? Number(f.size) : null,
        modifiedTime: f.modifiedTime || null,
      });
    }
    pageToken = res.data.nextPageToken;
    if (!pageToken) return { items, truncated: false };
  }
  return { items, truncated: true };
}

async function openFile(fileId) {
  try {
    const res = await api().files.get({ fileId, alt: 'media', supportsAllDrives: true }, { responseType: 'stream' });
    return res.data;
  } catch (err) {
    throw wrap(err);
  }
}

// ---- Escritura (subir, renombrar, copiar, mover, papelera) ----
// Requiere un refresh token con el permiso completo de Drive (npm run drive:auth).
const escapeQ = (s) => s.replace(/\\/g, '\\\\').replace(/'/g, "\\'");

// ¿Ya hay algo con ese nombre en la carpeta? (exceptId: el propio archivo al renombrar)
async function nameTaken(folderId, name, exceptId) {
  if (!isValidId(folderId)) throw new DriveError(400, 'Carpeta no válida.');
  let res;
  try {
    res = await api().files.list({
      q: `'${folderId}' in parents and name = '${escapeQ(name)}' and trashed = false`,
      fields: 'files(id)',
      pageSize: 5,
      supportsAllDrives: true,
      includeItemsFromAllDrives: true,
    });
  } catch (err) {
    throw wrap(err);
  }
  return (res.data.files || []).some((f) => f.id !== exceptId);
}

// body: stream legible con el contenido (se envía a Drive sin guardarlo en el servidor).
async function uploadFile(parentId, name, mimeType, body) {
  try {
    const res = await api().files.create({
      requestBody: { name, parents: [parentId] },
      media: { mimeType, body },
      fields: 'id,name,mimeType,size,modifiedTime',
      supportsAllDrives: true,
    });
    return res.data;
  } catch (err) {
    throw wrap(err);
  }
}

async function renameFile(id, name) {
  try {
    const res = await api().files.update({ fileId: id, requestBody: { name }, fields: 'id,name', supportsAllDrives: true });
    metaCache.delete(id);
    return res.data;
  } catch (err) {
    throw wrap(err);
  }
}

// Envía a la papelera de Drive (no borra definitivamente: se puede recuperar desde Drive).
async function trashFile(id) {
  try {
    await api().files.update({ fileId: id, requestBody: { trashed: true }, fields: 'id', supportsAllDrives: true });
    metaCache.delete(id);
  } catch (err) {
    throw wrap(err);
  }
}

// Crea una subcarpeta dentro de parentId (la verificación de que parentId es de un módulo la hace quien llama).
async function createFolder(parentId, name) {
  try {
    const res = await api().files.create({
      requestBody: { name, mimeType: FOLDER, parents: [parentId] },
      fields: 'id,name',
      supportsAllDrives: true,
    });
    return res.data;
  } catch (err) {
    throw wrap(err);
  }
}

module.exports = {
  FOLDER,
  DriveError,
  driveConfigured,
  isValidId,
  getMeta,
  folderChain,
  listChildren,
  openFile,
  nameTaken,
  uploadFile,
  createFolder,
  trashFile,
};
