// Vacantes (una carpeta de Drive por vacante) y CV de los postulantes.
// Seguridad: el permiso se valida por módulo en el servidor y ningún ID de Drive del navegador se usa tal cual:
// los archivos se piden por el id del postulante y se verifica que cuelguen de la carpeta de su vacante, dentro del módulo.
const express = require('express');
const { Readable, Transform, pipeline: pipe } = require('stream');
const { pipeline } = require('stream/promises');
const rateLimit = require('express-rate-limit');
const { requireAuth } = require('../middleware/auth');
const { dbConfigured, getPool } = require('../services/db');
const { getModules } = require('../services/modules');
const { appendLog } = require('../services/store');
const drive = require('../services/drive');
const { h, can, dbId, ensureReady, resolveModule, resolveVacante } = require('../services/acceso');

const { DriveError } = drive;
const router = express.Router();
const MAX_CV_MB = Number(process.env.CV_MAX_MB) || 15;
const MAX_CV_BYTES = MAX_CV_MB * 1024 * 1024;
const MAX_CVS = Number(process.env.MAX_CVS_VACANTE) || 50;
const MAX_NAME = 180;
const MAX_TITLE = 100;
const MAX_DESCRIPTION = 20000;
const CONVOCATORIA = 'convocatoria.txt';
const MIME_BY_EXT = {
  pdf: 'application/pdf',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};
const INLINE = new Set(['application/pdf', 'image/jpeg', 'image/png']);
const FORBIDDEN_CHARS = /[\x00-\x1f\x7f\/\\:*?"<>|]/g;

const writeLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 120, // se suben varios CV seguidos
  keyGenerator: (req) => req.user.email,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiadas acciones seguidas. Espera un momento.' },
});

const extOf = (name) => (name.includes('.') ? name.slice(name.lastIndexOf('.') + 1).toLowerCase() : '');
const limaMonth = () => new Date().toLocaleString('sv-SE', { timeZone: 'America/Lima' }).slice(0, 7); // "2026-12"
function cleanTitle(raw) {
  const title = typeof raw === 'string' ? raw.normalize('NFC').replace(FORBIDDEN_CHARS, ' ').replace(/\s+/g, ' ').trim() : '';
  if (!title) throw new DriveError(400, 'Escribe el título de la vacante.');
  if (title.length > MAX_TITLE) throw new DriveError(400, `El título es demasiado largo (máximo ${MAX_TITLE} caracteres).`);
  return title;
}

function cleanFileName(raw) {
  if (typeof raw !== 'string') throw new DriveError(400, 'Falta el nombre del archivo.');
  const name = raw.normalize('NFC').replace(FORBIDDEN_CHARS, '_').trim();
  if (!name || name === '.' || name === '..' || name.endsWith('.')) throw new DriveError(400, 'Nombre de archivo no válido.');
  if (name.length > MAX_NAME) throw new DriveError(400, `El nombre es demasiado largo (máximo ${MAX_NAME} caracteres).`);
  if (!MIME_BY_EXT[extOf(name)]) throw new DriveError(415, 'Solo se aceptan CV en PDF, JPG, PNG o DOCX.');
  if (name.toLowerCase() === CONVOCATORIA) throw new DriveError(400, 'Ese nombre está reservado.');
  return name;
}

const countCvs = async (idVacante) => {
  const [rows] = await getPool().execute('SELECT COUNT(*) AS n FROM postulantes WHERE id_vacante = ?', [idVacante]);
  return Number(rows[0].n);
};

router.use(requireAuth);

// ---------- Vacantes ----------
router.get('/modulos/:id/vacantes', h(async (req, res) => {
  ensureReady(req);
  const mod = await resolveModule(req, req.params.id);
  const [rows] = await getPool().execute(
    `SELECT v.id, v.titulo, v.estado, v.creado_en, COUNT(p.id) AS total_cvs, COALESCE(SUM(p.estado <> 'pendiente'), 0) AS evaluados
       FROM vacantes v LEFT JOIN postulantes p ON p.id_vacante = v.id
      WHERE v.id_modulo = ? GROUP BY v.id ORDER BY v.id DESC`,
    [mod.id]
  );
  res.json(rows.map((r) => ({ ...r, total_cvs: Number(r.total_cvs), evaluados: Number(r.evaluados) })));
}));

router.post('/modulos/:id/vacantes', writeLimiter, h(async (req, res) => {
  ensureReady(req);
  const mod = await resolveModule(req, req.params.id, 'subir', 'crear vacantes');
  const titulo = cleanTitle(req.body && req.body.titulo);
  const texto = req.body && req.body.descripcion;
  if (typeof texto !== 'string' || !texto.trim()) throw new DriveError(400, 'Pega el texto del anuncio de la vacante.');
  if (texto.length > MAX_DESCRIPTION) throw new DriveError(400, `El anuncio es demasiado largo (máximo ${MAX_DESCRIPTION} caracteres).`);
  const descripcion = texto.trim();

  const folderName = `${limaMonth()} ${titulo}`;
  if (await drive.nameTaken(mod.folderId, folderName)) {
    throw new DriveError(409, `Ya existe una vacante "${folderName}" en esta sede. Cambia el título.`);
  }
  const folder = await drive.createFolder(mod.folderId, folderName);
  try {
    await drive.uploadFile(folder.id, CONVOCATORIA, 'text/plain', Readable.from([Buffer.from(descripcion, 'utf8')]));
    const [ins] = await getPool().execute(
      'INSERT INTO vacantes (id_modulo, titulo, descripcion_txt, id_carpeta_drive, estado, creado_por) VALUES (?, ?, ?, ?, ?, ?)',
      [mod.id, titulo, descripcion, folder.id, 'abierta', req.user.email]
    );
    void appendLog({ email: req.user.email, accion: 'SUBIR', ruta: `${mod.nombre}/${folderName}`, archivo: CONVOCATORIA });
    res.status(201).json({ id: ins.insertId });
  } catch (err) {
    await drive.trashFile(folder.id).catch(() => {}); // no dejar carpetas huérfanas si algo falló
    throw err;
  }
}));

router.get('/vacantes/:id', h(async (req, res) => {
  const { vac, mod } = await resolveVacante(req, req.params.id);
  const [postulantes] = await getPool().execute(
    `SELECT p.id, p.nombre_archivo, p.mime, p.estado, p.creado_en, a.puntaje, a.recomendacion
       FROM postulantes p LEFT JOIN analisis a ON a.id_postulante = p.id WHERE p.id_vacante = ? ORDER BY p.id`,
    [vac.id]
  );
  res.json({
    id: vac.id,
    modulo: { id: mod.id, nombre: mod.nombre },
    titulo: vac.titulo,
    descripcion: vac.descripcion_txt,
    estado: vac.estado,
    creado_en: vac.creado_en,
    max_cvs: MAX_CVS,
    max_mb: MAX_CV_MB,
    requisitos: typeof vac.requisitos_json === 'string' ? JSON.parse(vac.requisitos_json) : vac.requisitos_json || null, // MariaDB entrega texto; MySQL 8, objeto
    postulantes: postulantes.map((p) => ({ ...p, puntaje: p.puntaje === null ? null : Number(p.puntaje) })),
  });
}));

// Cambia el estado y/o corrige el título y el texto del anuncio (cualquier combinación).
router.patch('/vacantes/:id', writeLimiter, h(async (req, res) => {
  const { vac, mod } = await resolveVacante(req, req.params.id, 'subir', 'modificar vacantes');
  const body = req.body || {};
  const sets = [];
  const params = [];
  const out = {};

  if (body.estado !== undefined) {
    if (body.estado !== 'abierta' && body.estado !== 'cerrada') throw new DriveError(400, 'Estado no válido.');
    sets.push('estado = ?');
    params.push(body.estado);
    out.estado = body.estado;
  }

  let titulo = vac.titulo;
  if (body.titulo !== undefined) {
    titulo = cleanTitle(body.titulo);
    if (titulo !== vac.titulo) {
      // La carpeta de Drive lleva el mes de creación como prefijo; se conserva y solo cambia el título.
      const mes = new Date(vac.creado_en).toLocaleString('sv-SE', { timeZone: 'America/Lima' }).slice(0, 7);
      const folderName = `${mes} ${titulo}`;
      if (await drive.nameTaken(mod.folderId, folderName, vac.id_carpeta_drive)) {
        throw new DriveError(409, `Ya existe una vacante "${folderName}" en esta sede. Usa otro título.`);
      }
      await drive.renameFile(vac.id_carpeta_drive, folderName);
      sets.push('titulo = ?');
      params.push(titulo);
    }
    out.titulo = titulo;
  }

  if (body.descripcion !== undefined) {
    const texto = body.descripcion;
    if (typeof texto !== 'string' || !texto.trim()) throw new DriveError(400, 'El texto del anuncio no puede quedar vacío.');
    if (texto.length > MAX_DESCRIPTION) throw new DriveError(400, `El anuncio es demasiado largo (máximo ${MAX_DESCRIPTION} caracteres).`);
    const descripcion = texto.trim();
    if (descripcion !== vac.descripcion_txt) {
      sets.push('descripcion_txt = ?');
      params.push(descripcion);
      // Copia en Drive (convocatoria.txt): se reemplaza. Si falla no se pierde nada, la base de datos manda.
      try {
        const { items } = await drive.listChildren(vac.id_carpeta_drive);
        for (const f of items.filter((i) => !i.isFolder && i.name.toLowerCase() === CONVOCATORIA)) await drive.trashFile(f.id);
        await drive.uploadFile(vac.id_carpeta_drive, CONVOCATORIA, 'text/plain', Readable.from([Buffer.from(descripcion, 'utf8')]));
      } catch (err) {
        console.error('No se pudo actualizar convocatoria.txt en Drive:', err.message);
      }
    }
    out.descripcion = descripcion;
  }

  if (out.titulo === undefined && out.descripcion === undefined && out.estado === undefined) {
    throw new DriveError(400, 'No hay nada que modificar.');
  }
  if (sets.length) await getPool().execute(`UPDATE vacantes SET ${sets.join(', ')} WHERE id = ?`, [...params, vac.id]);
  res.json(out);
}));

// ---------- CV ----------
// POST /api/vacantes/:id/cvs?name=<archivo>   (el cuerpo es el archivo en bruto; se envía a Drive sin guardarlo en disco)
router.post('/vacantes/:id/cvs', writeLimiter, h(async (req, res) => {
  const { vac, mod } = await resolveVacante(req, req.params.id, 'subir', 'subir CV');
  if (vac.estado === 'cerrada') throw new DriveError(409, 'La vacante está cerrada. Ábrela para subir más CV.');
  const name = cleanFileName(req.query.name);

  const length = Number(req.headers['content-length']);
  if (!Number.isFinite(length)) throw new DriveError(411, 'No se pudo determinar el tamaño del archivo.');
  if (length === 0) throw new DriveError(400, 'El archivo está vacío.');
  if (length > MAX_CV_BYTES) throw new DriveError(413, `El archivo supera ${MAX_CV_MB} MB.`);
  if ((await countCvs(vac.id)) >= MAX_CVS) throw new DriveError(409, `La vacante ya tiene ${MAX_CVS} CV (el máximo).`);
  if (await drive.nameTaken(vac.id_carpeta_drive, name)) {
    throw new DriveError(409, `Ya existe "${name}" en esta vacante.`);
  }

  // Aunque Content-Length mienta, a Drive nunca llegan más bytes que el límite.
  let received = 0;
  let tooBig = false;
  const limiter = new Transform({
    transform(chunk, _enc, cb) {
      received += chunk.length;
      if (received > MAX_CV_BYTES) {
        tooBig = true;
        return cb(new Error('Archivo demasiado grande'));
      }
      return cb(null, chunk);
    },
  });
  pipe(req, limiter, () => {}); // si el navegador corta la subida, el error llega a uploadFile por el stream

  let file;
  try {
    file = await drive.uploadFile(vac.id_carpeta_drive, name, MIME_BY_EXT[extOf(name)], limiter);
  } catch (err) {
    if (tooBig) throw new DriveError(413, `El archivo supera ${MAX_CV_MB} MB.`);
    throw err;
  }
  const [ins] = await getPool().execute(
    'INSERT IGNORE INTO postulantes (id_vacante, drive_file_id, nombre_archivo, mime, drive_modified) VALUES (?, ?, ?, ?, ?)',
    [vac.id, file.id, name, MIME_BY_EXT[extOf(name)], file.modifiedTime || null]
  );
  void appendLog({ email: req.user.email, accion: 'SUBIR', ruta: `${mod.nombre}/${vac.titulo}`, archivo: name });
  res.status(201).json({ id: ins.insertId, nombre_archivo: name });
}));

// Registra los CV que alguien soltó directo en la carpeta de la vacante en Drive.
router.post('/vacantes/:id/sincronizar', writeLimiter, h(async (req, res) => {
  const { vac } = await resolveVacante(req, req.params.id, 'subir', 'sincronizar');
  const { items } = await drive.listChildren(vac.id_carpeta_drive);
  const files = items.filter((f) => !f.isFolder && f.name.toLowerCase() !== CONVOCATORIA && MIME_BY_EXT[extOf(f.name)]);

  const pool = getPool();
  const [known] = await pool.execute('SELECT drive_file_id FROM postulantes WHERE id_vacante = ?', [vac.id]);
  const have = new Set(known.map((r) => r.drive_file_id));
  let room = Math.max(0, MAX_CVS - have.size);
  let agregados = 0;
  let omitidos = 0;
  for (const f of files) {
    if (!have.has(f.id)) {
      if (room === 0) {
        omitidos += 1;
        continue;
      }
      room -= 1;
      agregados += 1;
    }
    // Si el archivo ya estaba pero cambió en Drive, se actualiza su fecha (la IA lo reanalizará).
    await pool.execute(
      `INSERT INTO postulantes (id_vacante, drive_file_id, nombre_archivo, mime, drive_modified) VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE nombre_archivo = VALUES(nombre_archivo), drive_modified = VALUES(drive_modified)`,
      [vac.id, f.id, f.name.slice(0, 255), MIME_BY_EXT[extOf(f.name)], f.modifiedTime]
    );
  }
  res.json({ agregados, omitidos, total: await countCvs(vac.id) });
}));

// Vista previa / descarga. Se pide por id de postulante; el archivo debe colgar de la carpeta de su vacante.
router.get('/postulantes/:id/archivo', h(async (req, res) => {
  ensureReady(req);
  const id = dbId(req.params.id);
  if (id === null) throw new DriveError(400, 'Postulante no válido.');
  const [rows] = await getPool().execute(
    `SELECT p.drive_file_id, v.id_modulo, v.id_carpeta_drive
       FROM postulantes p JOIN vacantes v ON v.id = p.id_vacante WHERE p.id = ? LIMIT 1`,
    [id]
  );
  const row = rows[0];
  if (!row || !can(req, row.id_modulo, 'ver')) throw new DriveError(404, 'El CV no existe.');
  const mod = await resolveModule(req, row.id_modulo);
  const chain = await drive.folderChain(mod.folderId, row.id_carpeta_drive);

  const meta = await drive.getMeta(row.drive_file_id);
  if (meta.trashed) throw new DriveError(404, 'El archivo está en la papelera de Drive.');
  if (meta.mimeType === drive.FOLDER || !(meta.parents || []).includes(row.id_carpeta_drive)) {
    throw new DriveError(403, 'Ese archivo no pertenece a esta vacante.');
  }
  if (meta.size && Number(meta.size) > MAX_CV_BYTES * 2) throw new DriveError(413, 'El archivo es demasiado grande para abrirlo desde aquí.');

  const inline = INLINE.has(meta.mimeType) && req.query.download !== '1';
  const ascii = meta.name.replace(/[^\x20-\x7E]/g, '_').replace(/[\\"]/g, '_');
  const quote = String.fromCharCode(39);
  const utf8 = encodeURIComponent(meta.name).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
  const stream = await drive.openFile(row.drive_file_id);
  res.set({
    'Content-Type': meta.mimeType,
    'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename="${ascii}"; filename*=UTF-8${quote}${quote}${utf8}`,
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  // El visor de PDF del navegador no funciona dentro de un iframe con la CSP general; solo se sirven PDF e imágenes con tipo fijo.
  if (inline) res.removeHeader('Content-Security-Policy');
  void appendLog({ email: req.user.email, accion: 'VER', ruta: chain.map((c, i) => (i === 0 ? mod.nombre : c.name)).join('/'), archivo: meta.name });
  await pipeline(stream, res);
}));

// Elimina un CV: el archivo va a la papelera de Drive (recuperable) y se borra su fila y su análisis.
router.delete('/postulantes/:id', writeLimiter, h(async (req, res) => {
  ensureReady(req);
  const id = dbId(req.params.id);
  if (id === null) throw new DriveError(400, 'Postulante no válido.');
  const pool = getPool();
  const [rows] = await pool.execute('SELECT id, id_vacante, drive_file_id, nombre_archivo FROM postulantes WHERE id = ? LIMIT 1', [id]);
  const row = rows[0];
  if (!row) throw new DriveError(404, 'El CV no existe.');
  const { vac, mod } = await resolveVacante(req, row.id_vacante, 'eliminar', 'eliminar CV');

  // Solo se manda a la papelera si el archivo realmente cuelga de la carpeta de esta vacante.
  let meta = null;
  try {
    meta = await drive.getMeta(row.drive_file_id, true);
  } catch (err) {
    if (!(err instanceof DriveError && err.status === 404)) throw err; // ya no existe en Drive: solo se limpia la fila
  }
  if (meta && !meta.trashed && meta.mimeType !== drive.FOLDER && (meta.parents || []).includes(vac.id_carpeta_drive)) {
    await drive.trashFile(row.drive_file_id);
  }
  await pool.execute('DELETE FROM postulantes WHERE id = ?', [row.id]); // el análisis se borra en cascada
  void appendLog({ email: req.user.email, accion: 'ELIMINAR', ruta: mod.nombre + '/' + vac.titulo, archivo: row.nombre_archivo });
  res.status(204).end();
}));

module.exports = router;
