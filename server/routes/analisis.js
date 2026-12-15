// Requisitos de la vacante y análisis de CV con IA. El puntaje lo calcula el servidor (services/scoring.js).
// Nada corre en segundo plano: el cliente analiza de a UNO y cada petición es corta.
const express = require('express');
const rateLimit = require('express-rate-limit');
const { requireAuth } = require('../middleware/auth');
const { getPool } = require('../services/db');
const { appendLog } = require('../services/store');
const drive = require('../services/drive');
const ia = require('../services/ia');
const { calcular, CATEGORIAS } = require('../services/scoring');
const { h, isAdmin, dbId, ensureReady, resolveVacante } = require('../services/acceso');

const { DriveError } = drive;
const router = express.Router();
const MAX_FILE_BYTES = (Number(process.env.CV_MAX_MB) || 15) * 1024 * 1024;
const MAX_REQUISITOS = 15;
const enCurso = new Set(); // postulantes que se están analizando ahora: evita cobrar dos veces por doble clic

const limiter = (limit) =>
  rateLimit({
    windowMs: 60 * 1000,
    limit,
    keyGenerator: (req) => req.user.email,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Demasiadas acciones seguidas. Espera un momento.' },
  });
const analyzeLimiter = limiter(40);
const requisitosLimiter = limiter(20);

const parseJson = (v) => {
  if (v === null || v === undefined) return null;
  if (typeof v !== 'string') return v; // MySQL 8 ya entrega el objeto
  try {
    return JSON.parse(v);
  } catch {
    return null;
  }
};

function ensureIA(req) {
  if (!ia.iaConfigured()) {
    throw new DriveError(503, isAdmin(req)
      ? 'La IA aún no está conectada: falta ANTHROPIC_API_KEY en el servidor.'
      : 'La IA aún no está disponible. Avisa al área de Sistemas.');
  }
}

// Si la vacante no tiene criterios, la IA los saca del anuncio (1 llamada por vacante) y quedan guardados.
// El reclutador puede revisarlos y ajustarlos después en la pantalla de la vacante.
const preparando = new Set();
async function prepararCriterios(req, vac, mod) {
  if (preparando.has(vac.id)) throw new DriveError(409, 'Se están preparando los criterios de la vacante. Inténtalo en unos segundos.');
  preparando.add(vac.id);
  try {
    const pool = getPool();
    const [actual] = await pool.execute('SELECT requisitos_json FROM vacantes WHERE id = ?', [vac.id]);
    const ya = parseJson(actual[0] && actual[0].requisitos_json);
    if (ya && Array.isArray(ya.requisitos) && ya.requisitos.length > 0) return ya; // otro análisis ya los dejó listos
    let out;
    try {
      out = await ia.extraerRequisitos({ titulo: vac.titulo, descripcion: vac.descripcion_txt });
    } catch (err) {
      throw iaToHttp(err);
    }
    const guardado = { requisitos: out.requisitos, keywords_clave: out.keywords_clave, origen: 'ia_auto' };
    await pool.execute('UPDATE vacantes SET requisitos_json = ? WHERE id = ? AND requisitos_json IS NULL', [JSON.stringify(guardado), vac.id]);
    void appendLog({ email: req.user.email, accion: 'ANALIZAR', ruta: mod.nombre + '/' + vac.titulo, archivo: 'criterios automaticos' });
    return guardado;
  } finally {
    preparando.delete(vac.id);
  }
}

// Errores de configuración de la IA cortan el lote (503); el resto se informa por CV.
const iaToHttp = (err) => (err instanceof ia.IAError ? new DriveError(err.fatal ? 503 : 502, err.message) : err);

router.use(requireAuth);

// ---------- Requisitos ----------
// Propone requisitos desde el anuncio. NO guarda: el reclutador los revisa y confirma con PUT.
router.post('/vacantes/:id/requisitos/extraer', requisitosLimiter, h(async (req, res) => {
  const { vac, mod } = await resolveVacante(req, req.params.id, 'analizar', 'analizar');
  ensureIA(req);
  let out;
  try {
    out = await ia.extraerRequisitos({ titulo: vac.titulo, descripcion: vac.descripcion_txt });
  } catch (err) {
    throw iaToHttp(err);
  }
  void appendLog({ email: req.user.email, accion: 'ANALIZAR', ruta: `${mod.nombre}/${vac.titulo}`, archivo: 'requisitos' });
  res.json({ requisitos: out.requisitos, keywords_clave: out.keywords_clave });
}));

function validarRequisitos(body) {
  const lista = body && body.requisitos;
  if (!Array.isArray(lista) || lista.length < 1 || lista.length > MAX_REQUISITOS) {
    throw new DriveError(400, `Debe haber entre 1 y ${MAX_REQUISITOS} requisitos.`);
  }
  const usados = new Set();
  let maxN = 0;
  for (const r of lista) {
    const m = r && typeof r.id === 'string' ? /^req_(\d{1,3})$/.exec(r.id) : null;
    if (m) maxN = Math.max(maxN, Number(m[1]));
  }
  const requisitos = lista.map((r) => {
    const nombre = r && typeof r.nombre === 'string' ? r.nombre.trim() : '';
    if (!nombre || nombre.length > 200) throw new DriveError(400, 'Cada requisito necesita un nombre (máximo 200 caracteres).');
    if (!Number.isInteger(r.peso) || r.peso < 1 || r.peso > 100) throw new DriveError(400, 'Cada peso debe ser un entero entre 1 y 100.');
    if (!CATEGORIAS.includes(r.categoria)) throw new DriveError(400, 'Categoría no válida.');
    let id = typeof r.id === 'string' && /^req_\d{1,3}$/.test(r.id) && !usados.has(r.id) ? r.id : null;
    if (!id) {
      maxN += 1;
      id = `req_${maxN}`; // requisito nuevo: id nuevo, así los análisis anteriores no se confunden
    }
    usados.add(id);
    return { id, nombre, peso: r.peso, excluyente: r.excluyente === true, categoria: r.categoria };
  });
  const total = requisitos.reduce((a, r) => a + r.peso, 0);
  if (total !== 100) throw new DriveError(400, `Los pesos deben sumar 100 (ahora suman ${total}).`);
  const claves = Array.isArray(body.keywords_clave) ? body.keywords_clave : [];
  const keywords_clave = claves.filter((k) => typeof k === 'string' && k.trim()).map((k) => k.trim().slice(0, 60)).slice(0, 30);
  return { requisitos, keywords_clave };
}

router.put('/vacantes/:id/requisitos', requisitosLimiter, h(async (req, res) => {
  const { vac, mod } = await resolveVacante(req, req.params.id, 'analizar', 'analizar');
  const guardado = { ...validarRequisitos(req.body), origen: 'manual' };
  const pool = getPool();
  await pool.execute('UPDATE vacantes SET requisitos_json = ? WHERE id = ?', [JSON.stringify(guardado), vac.id]);
  const [prev] = await pool.execute(
    'SELECT COUNT(*) AS n FROM analisis a JOIN postulantes p ON p.id = a.id_postulante WHERE p.id_vacante = ?',
    [vac.id]
  );
  void appendLog({ email: req.user.email, accion: 'ANALIZAR', ruta: `${mod.nombre}/${vac.titulo}`, archivo: 'requisitos guardados' });
  res.json({ ...guardado, analisis_previos: Number(prev[0].n) });
}));

// ---------- Análisis de un CV ----------
async function aBuffer(stream, max) {
  const chunks = [];
  let n = 0;
  for await (const c of stream) {
    n += c.length;
    if (n > max) {
      stream.destroy();
      throw new ia.IAError(`El archivo supera ${Math.round(max / 1024 / 1024)} MB y no se puede analizar.`);
    }
    chunks.push(c);
  }
  return Buffer.concat(chunks);
}

const mismaVersion = (a, b) => String(a ?? '') === String(b ?? '');

function forma(a) {
  return {
    puntaje: a.puntaje === null ? null : Number(a.puntaje),
    recomendacion: a.recomendacion,
    documento_ilegible: Number(a.documento_ilegible) === 1,
    modelo: a.modelo,
    tokens_in: Number(a.tokens_in),
    tokens_out: Number(a.tokens_out),
    creado_en: a.creado_en,
    resultado: parseJson(a.resultado_json),
  };
}

// Descarga el CV de Drive (verificando que sea de la vacante) y lo evalúa. Devuelve el resultado o lanza IAError/DriveError.
async function evaluar(post, vac, requisitos) {
  const meta = await drive.getMeta(post.drive_file_id, true);
  if (meta.trashed) throw new DriveError(404, 'El archivo está en la papelera de Drive.');
  if (meta.mimeType === drive.FOLDER || !(meta.parents || []).includes(vac.id_carpeta_drive)) {
    throw new DriveError(403, 'Ese archivo no pertenece a esta vacante.');
  }
  if (meta.size && Number(meta.size) > MAX_FILE_BYTES) {
    throw new ia.IAError(`El archivo supera ${Math.round(MAX_FILE_BYTES / 1024 / 1024)} MB y no se puede analizar.`);
  }
  const buffer = await aBuffer(await drive.openFile(post.drive_file_id), MAX_FILE_BYTES);
  const out = await ia.evaluarCv({ titulo: vac.titulo, requisitos, archivo: { buffer, mime: post.mime, nombre: post.nombre_archivo } });
  return { ...out, modifiedTime: meta.modifiedTime || post.drive_modified };
}

// POST /api/postulantes/:id/analizar[?forzar=1]
router.post('/postulantes/:id/analizar', analyzeLimiter, h(async (req, res) => {
  ensureReady(req);
  const id = dbId(req.params.id);
  if (id === null) throw new DriveError(400, 'Postulante no válido.');
  const pool = getPool();
  const [rows] = await pool.execute(
    'SELECT id, id_vacante, drive_file_id, nombre_archivo, mime, drive_modified, estado FROM postulantes WHERE id = ? LIMIT 1',
    [id]
  );
  const post = rows[0];
  if (!post) throw new DriveError(404, 'El CV no existe.');
  const { vac, mod } = await resolveVacante(req, post.id_vacante, 'analizar', 'analizar CV');
  ensureIA(req);
  let requisitos = parseJson(vac.requisitos_json);
  const sinCriterios = !requisitos || !Array.isArray(requisitos.requisitos) || requisitos.requisitos.length === 0;

  // No se vuelve a cobrar si ya está analizado y el archivo no cambió en Drive.
  const [prev] = await pool.execute('SELECT puntaje, recomendacion, drive_modified FROM analisis WHERE id_postulante = ? LIMIT 1', [post.id]);
  if (prev[0] && req.query.forzar !== '1' && post.estado !== 'error' && mismaVersion(prev[0].drive_modified, post.drive_modified)) {
    return res.json({ estado: post.estado, cache: true, puntaje: prev[0].puntaje === null ? null : Number(prev[0].puntaje), recomendacion: prev[0].recomendacion });
  }

  if (enCurso.has(post.id)) throw new DriveError(409, 'Este CV ya se está analizando.');
  enCurso.add(post.id);
  try {
    if (sinCriterios) requisitos = await prepararCriterios(req, vac, mod);
    let out;
    try {
      out = await evaluar(post, vac, requisitos);
    } catch (err) {
      if (err instanceof ia.IAError && err.fatal) throw iaToHttp(err);
      if (!(err instanceof ia.IAError) && !(err instanceof DriveError)) throw err;
      // Falla de este CV (API ocupada, archivo ilegible para la IA, Drive): se marca y el lote sigue.
      await pool.execute("UPDATE postulantes SET estado = 'error' WHERE id = ?", [post.id]);
      return res.json({ estado: 'error', cache: false, error: err.message });
    }
    const calculo = calcular(requisitos.requisitos, out.evaluacion);
    const resultado = {
      ...out.evaluacion,
      calculo,
      meta: { modelo: out.modelo, usage: out.usage, analizado_en: new Date().toISOString(), analizado_por: req.user.email },
    };
    const tokensIn = out.usage.input + out.usage.cache_creacion + out.usage.cache_lectura;
    await pool.execute(
      `INSERT INTO analisis (id_postulante, resultado_json, puntaje, recomendacion, documento_ilegible, drive_modified, modelo, tokens_in, tokens_out, analizado_por)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE resultado_json = VALUES(resultado_json), puntaje = VALUES(puntaje), recomendacion = VALUES(recomendacion),
         documento_ilegible = VALUES(documento_ilegible), drive_modified = VALUES(drive_modified), modelo = VALUES(modelo),
         tokens_in = VALUES(tokens_in), tokens_out = VALUES(tokens_out), analizado_por = VALUES(analizado_por), creado_en = CURRENT_TIMESTAMP`,
      [post.id, JSON.stringify(resultado), calculo.puntaje, calculo.recomendacion, calculo.recomendacion === 'REVISAR_MANUAL' ? 1 : 0,
        out.modifiedTime || null, String(out.modelo).slice(0, 60), tokensIn, out.usage.output, req.user.email]
    );
    const estado = calculo.recomendacion === 'REVISAR_MANUAL' ? 'ilegible' : 'analizado';
    await pool.execute('UPDATE postulantes SET estado = ?, drive_modified = ? WHERE id = ?', [estado, out.modifiedTime || null, post.id]);
    void appendLog({ email: req.user.email, accion: 'ANALIZAR', ruta: `${mod.nombre}/${vac.titulo}`, archivo: post.nombre_archivo });
    return res.json({ estado, cache: false, puntaje: calculo.puntaje, recomendacion: calculo.recomendacion });
  } finally {
    enCurso.delete(post.id);
  }
}));

// Resultado guardado de un CV (JSON completo + puntaje).
router.get('/postulantes/:id/analisis', h(async (req, res) => {
  ensureReady(req);
  const id = dbId(req.params.id);
  if (id === null) throw new DriveError(400, 'Postulante no válido.');
  const pool = getPool();
  const [rows] = await pool.execute('SELECT id, id_vacante, nombre_archivo, estado FROM postulantes WHERE id = ? LIMIT 1', [id]);
  if (!rows[0]) throw new DriveError(404, 'El CV no existe.');
  await resolveVacante(req, rows[0].id_vacante); // exige poder ver la sede
  const [a] = await pool.execute(
    'SELECT puntaje, recomendacion, documento_ilegible, modelo, tokens_in, tokens_out, creado_en, resultado_json FROM analisis WHERE id_postulante = ? LIMIT 1',
    [id]
  );
  res.json({ postulante: { id, nombre_archivo: rows[0].nombre_archivo, estado: rows[0].estado }, analisis: a[0] ? forma(a[0]) : null });
}));

// ---------- Resultados de la vacante (dashboard) ----------
// Candidatos con análisis ordenados por puntaje; los ilegibles van aparte y no cuentan en el promedio.
router.get('/vacantes/:id/resultados', h(async (req, res) => {
  const { vac, mod } = await resolveVacante(req, req.params.id);
  const [rows] = await getPool().execute(
    `SELECT p.id, p.nombre_archivo, p.mime, p.estado, a.puntaje, a.recomendacion, a.modelo, a.tokens_in, a.tokens_out, a.creado_en, a.resultado_json
       FROM postulantes p LEFT JOIN analisis a ON a.id_postulante = p.id WHERE p.id_vacante = ? ORDER BY p.id`,
    [vac.id]
  );
  const requisitos = parseJson(vac.requisitos_json);
  const pendientes = [];
  const candidatos = [];
  let tokensIn = 0;
  let tokensOut = 0;
  let modelo = null;
  for (const r of rows) {
    const x = parseJson(r.resultado_json);
    if (!x) {
      if (r.estado === 'pendiente' || r.estado === 'error') pendientes.push({ id: r.id, nombre_archivo: r.nombre_archivo, estado: r.estado });
      continue;
    }
    tokensIn += Number(r.tokens_in) || 0;
    tokensOut += Number(r.tokens_out) || 0;
    modelo = r.modelo || modelo;
    const c = x.candidato || {};
    candidatos.push({
      id: r.id,
      archivo: r.nombre_archivo,
      mime: r.mime,
      estado: r.estado,
      ranking: null,
      puntaje: r.puntaje === null ? null : Number(r.puntaje),
      recomendacion: r.recomendacion,
      ilegible: x.documento_ilegible === true,
      motivo_ilegible: x.motivo_ilegible || null,
      nombre: c.nombre || null,
      rol_actual: c.rol_actual || null,
      ubicacion: c.ubicacion || null,
      experiencia_total_anios: c.experiencia_total_anios ?? null,
      telefono: c.telefono || null,
      email: c.email || null,
      desglose: (x.calculo && x.calculo.desglose) || {},
      banderas_rojas: (x.calculo && x.calculo.banderas_rojas) || [],
      keywords_encontradas: x.keywords_encontradas || [],
      keywords_faltantes: x.keywords_faltantes || [],
      resumen: x.resumen || '',
      pros: x.pros || [],
      contras: x.contras || [],
      preguntas_entrevista: x.preguntas_entrevista || [],
      licencias: x.licencias || [],
      vehiculos_maquinaria: x.vehiculos_maquinaria || [],
      certificaciones: x.certificaciones || [],
      requisitos: Object.fromEntries((x.requisitos || []).map((q) => [q.id, { estado: q.estado, detalle: q.detalle, evidencia: q.evidencia }])),
      analizado_en: r.creado_en,
    });
  }
  // Ilegibles primero (hay que revisarlos a mano); el resto por puntaje, y de ahí sale el ranking.
  const validos = candidatos.filter((c) => !c.ilegible).sort((a, b) => b.puntaje - a.puntaje || a.id - b.id);
  validos.forEach((c, i) => (c.ranking = i + 1));
  const ordenados = [...candidatos.filter((c) => c.ilegible), ...validos];

  const conteos = { RECOMENDADA: 0, EN_RESERVA: 0, DESCARTADA: 0, REVISAR_MANUAL: candidatos.length - validos.length };
  for (const c of validos) conteos[c.recomendacion] += 1;
  const brechas = ((requisitos && requisitos.requisitos) || [])
    .map((q) => {
      const faltan = validos.filter((c) => !c.requisitos[q.id] || c.requisitos[q.id].estado === 'no_cumple' || c.requisitos[q.id].estado === 'sin_evidencia').length;
      return { id: q.id, nombre: q.nombre, cantidad: faltan, total: validos.length, porcentaje: validos.length ? Math.round((faltan * 100) / validos.length) : 0 };
    })
    .filter((b) => b.cantidad > 0)
    .sort((a, b) => b.porcentaje - a.porcentaje)
    .slice(0, 3);

  res.json({
    vacante: { id: vac.id, titulo: vac.titulo, estado: vac.estado, modulo: { id: mod.id, nombre: mod.nombre } },
    requisitos: requisitos && requisitos.requisitos ? requisitos : null,
    candidatos: ordenados,
    pendientes,
    resumen: {
      mejor: validos[0] ? { id: validos[0].id, nombre: validos[0].nombre || validos[0].archivo, puntaje: validos[0].puntaje, recomendacion: validos[0].recomendacion } : null,
      promedio: validos.length ? Math.round(validos.reduce((a, c) => a + c.puntaje, 0) / validos.length) : null,
      conteos,
      brechas_frecuentes: brechas,
    },
    meta: { modelo, tokens_in: tokensIn, tokens_out: tokensOut, analizados: candidatos.length },
  });
}));

module.exports = router;
