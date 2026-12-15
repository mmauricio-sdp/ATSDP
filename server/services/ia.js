// IA con la API de Anthropic. La clave vive solo en el servidor (ANTHROPIC_API_KEY).
// Salida siempre estructurada con tool use forzado; el puntaje NO lo calcula la IA (ver scoring.js).
const Anthropic = require('@anthropic-ai/sdk');
const { normalizarPesos, ESTADOS, CATEGORIAS } = require('./scoring');

const DEFAULT_MODEL = 'claude-haiku-5-5';
const iaConfigured = () => Boolean(process.env.ANTHROPIC_API_KEY);
const modelo = () => process.env.ANTHROPIC_MODEL || DEFAULT_MODEL;

class IAError extends Error {
  // fatal: configuración (clave, saldo); no tiene sentido seguir con el resto del lote.
  constructor(message, { fatal = false } = {}) {
    super(message);
    this.fatal = fatal;
  }
}

let client;
function api() {
  if (client) return client;
  client = new Anthropic({
    apiKey: process.env.ANTHROPIC_API_KEY,
    authToken: null, // ignora ANTHROPIC_AUTH_TOKEN del entorno
    // Fijo a propósito: un ANTHROPIC_BASE_URL heredado de otra herramienta no debe desviar las llamadas.
    baseURL: process.env.ATS_ANTHROPIC_BASE_URL || 'https://api.anthropic.com',
    maxRetries: 1, // 429/5xx/red: un reintento con espera
    timeout: 55 * 1000, // cPanel corta las peticiones largas
  });
  return client;
}

// Convierte errores de la API en mensajes claros y marca los que son de configuración.
function wrap(err) {
  if (err instanceof IAError) return err;
  const status = Number(err && err.status) || 0;
  const text = String((err && err.message) || '');
  if (status === 401 || status === 403) return new IAError('La clave de Anthropic no es válida. Avisa al administrador.', { fatal: true });
  if (status === 402 || /credit balance|billing|plan/i.test(text)) {
    return new IAError('La cuenta de Anthropic no tiene saldo. Avisa al administrador.', { fatal: true });
  }
  if (status === 429 || status >= 500 || status === 0) return new IAError('La IA está ocupada. Inténtalo de nuevo en un momento.');
  if (status === 400) return new IAError('La IA no pudo leer este archivo (puede ser muy pesado, estar protegido o dañado).');
  console.error('Error de Anthropic:', status, text.slice(0, 200));
  return new IAError('No se pudo completar el análisis. Inténtalo de nuevo.');
}

// Llama al modelo forzando una sola herramienta y devuelve su entrada ya parseada.
async function llamar({ system, tool, content, maxTokens }) {
  let res;
  try {
    res = await api().messages.create({
      model: modelo(),
      max_tokens: maxTokens,
      thinking: { type: 'disabled' }, // extracción simple: sin razonamiento extendido (más barato y predecible)
      system,
      tools: [tool],
      tool_choice: { type: 'tool', name: tool.name },
      messages: [{ role: 'user', content }],
    });
  } catch (err) {
    throw wrap(err);
  }
  const block = (res.content || []).find((b) => b.type === 'tool_use' && b.name === tool.name);
  if (!block || res.stop_reason === 'max_tokens') throw new IAError('La respuesta de la IA llegó incompleta. Reintenta el análisis.');
  const u = res.usage || {};
  return {
    data: block.input,
    modelo: res.model || modelo(),
    usage: {
      input: Number(u.input_tokens) || 0,
      cache_creacion: Number(u.cache_creation_input_tokens) || 0,
      cache_lectura: Number(u.cache_read_input_tokens) || 0,
      output: Number(u.output_tokens) || 0,
    },
  };
}

const cache = { type: 'ephemeral' };
const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const strOrNull = (v, max) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null);
const lista = (v, max, len) => (Array.isArray(v) ? v.map((x) => str(x, len)).filter(Boolean).slice(0, max) : []);

// ---------------------------------------------------------------------------
// A) Requisitos de la vacante (1 llamada por vacante)
// ---------------------------------------------------------------------------
const SYSTEM_REQUISITOS =
  'Eres un reclutador experto en perfiles operativos (conductores, mecánicos, operarios). ' +
  'Lees el anuncio de una vacante y extraes los requisitos EVALUABLES contra un CV. ' +
  'Máximo 10 requisitos, cada uno corto (máximo 12 palabras) y verificable en un CV. ' +
  'Los pesos son enteros y suman exactamente 100; da más peso a lo que el anuncio destaca. ' +
  'Marca excluyente=true SOLO si el anuncio dice que es obligatorio, indispensable o excluyente. ' +
  'No inventes requisitos que no estén en el anuncio. keywords_clave: hasta 15 palabras o frases cortas que un buen CV debería mencionar.';

const TOOL_REQUISITOS = {
  name: 'registrar_requisitos',
  description: 'Registra los requisitos evaluables de la vacante.',
  input_schema: {
    type: 'object',
    properties: {
      requisitos: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            nombre: { type: 'string' },
            peso: { type: 'integer' },
            excluyente: { type: 'boolean' },
            categoria: { type: 'string', enum: CATEGORIAS },
          },
          required: ['nombre', 'peso', 'excluyente', 'categoria'],
        },
      },
      keywords_clave: { type: 'array', items: { type: 'string' } },
    },
    required: ['requisitos', 'keywords_clave'],
  },
};

async function extraerRequisitos({ titulo, descripcion }) {
  const r = await llamar({
    system: [{ type: 'text', text: SYSTEM_REQUISITOS }],
    tool: TOOL_REQUISITOS,
    maxTokens: 1500,
    content: [{ type: 'text', text: `Vacante: ${titulo}\n\nANUNCIO:\n${descripcion}` }],
  });
  const crudos = (Array.isArray(r.data.requisitos) ? r.data.requisitos : []).filter((x) => str(x && x.nombre, 200)).slice(0, 10);
  if (crudos.length === 0) throw new IAError('No pude identificar requisitos en el anuncio. Agrégalos a mano.');
  const pesos = normalizarPesos(crudos.map((x) => Math.max(0, Number(x.peso) || 0)));
  return {
    requisitos: crudos.map((x, i) => ({
      id: `req_${i + 1}`,
      nombre: str(x.nombre, 200),
      peso: pesos[i],
      excluyente: x.excluyente === true,
      categoria: CATEGORIAS.includes(x.categoria) ? x.categoria : 'experiencia',
    })),
    keywords_clave: lista(r.data.keywords_clave, 15, 60),
    meta: { modelo: r.modelo, usage: r.usage },
  };
}

// ---------------------------------------------------------------------------
// B) Análisis de un CV (1 llamada por postulante, nunca varios CV juntos)
// ---------------------------------------------------------------------------
const SYSTEM_CV =
  'Eres un reclutador experto en perfiles operativos (conductores, mecánicos, operarios). Los candidatos suelen enviar CV informales, ' +
  'fotos de hojas impresas, documentos con errores ortográficos o sin formato. NO penalices diseño, redacción ni ortografía. ' +
  'Extrae la información real: experiencia laboral (años y rubros), licencias de conducir (categoría y vigencia), vehículos o maquinaria ' +
  'operada y certificaciones técnicas. Evalúa únicamente si cumple los requisitos de la vacante, usando SOLO evidencia presente en el ' +
  "documento; si algo no aparece, marca 'sin_evidencia' y no lo inventes. Si el documento es ilegible (foto oscura, cortada, borrosa, sin " +
  "experiencia ni teléfono visibles) marca documento_ilegible=true y explica el motivo; no lo evalúes. Sé conciso: cada 'detalle' máximo 12 palabras.";

const TXT = { type: 'string' };
const TXT_NULL = { type: ['string', 'null'] };
const TOOL_EVALUACION = {
  name: 'registrar_evaluacion',
  description: 'Registra la evaluación del CV frente a los requisitos de la vacante.',
  input_schema: {
    type: 'object',
    properties: {
      documento_ilegible: { type: 'boolean' },
      motivo_ilegible: TXT_NULL,
      candidato: {
        type: 'object',
        properties: {
          nombre: TXT_NULL,
          telefono: TXT_NULL,
          email: TXT_NULL,
          ubicacion: TXT_NULL,
          rol_actual: TXT_NULL,
          experiencia_total_anios: { type: ['number', 'null'] },
        },
        required: ['nombre', 'telefono', 'email', 'ubicacion', 'rol_actual', 'experiencia_total_anios'],
      },
      licencias: { type: 'array', items: { type: 'object', properties: { categoria: TXT, vigencia: TXT_NULL }, required: ['categoria', 'vigencia'] } },
      vehiculos_maquinaria: { type: 'array', items: TXT },
      certificaciones: { type: 'array', items: TXT },
      requisitos: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            id: TXT,
            estado: { type: 'string', enum: ESTADOS },
            detalle: { type: 'string', description: 'Máximo 12 palabras' },
            evidencia: { type: 'string', description: 'Cita corta del documento, máximo 15 palabras; vacío si no hay' },
          },
          required: ['id', 'estado', 'detalle', 'evidencia'],
        },
      },
      keywords_encontradas: { type: 'array', items: TXT },
      keywords_faltantes: { type: 'array', items: TXT },
      resumen: TXT,
      pros: { type: 'array', items: TXT },
      contras: { type: 'array', items: TXT },
      preguntas_entrevista: { type: 'array', items: { type: 'object', properties: { tema: TXT, pregunta: TXT }, required: ['tema', 'pregunta'] } },
    },
    required: [
      'documento_ilegible', 'motivo_ilegible', 'candidato', 'licencias', 'vehiculos_maquinaria', 'certificaciones',
      'requisitos', 'keywords_encontradas', 'keywords_faltantes', 'resumen', 'pros', 'contras', 'preguntas_entrevista',
    ],
  },
};

// Texto de los requisitos de la vacante (sin pesos: la IA no los necesita). Va en un bloque con cache.
function bloqueRequisitos(titulo, reqs) {
  const lineas = reqs.requisitos.map((r) => `- ${r.id} [${r.categoria}${r.excluyente ? ', EXCLUYENTE' : ''}]: ${r.nombre}`);
  const claves = (reqs.keywords_clave || []).join(', ') || '(ninguna)';
  return `VACANTE: ${titulo}\nREQUISITOS (usa exactamente estos ids en requisitos, uno por cada uno):\n${lineas.join('\n')}\nPALABRAS CLAVE: ${claves}`;
}

// Documento -> bloque de contenido. PDF e imágenes viajan en base64; Word se convierte a texto.
async function contenidoDelArchivo({ buffer, mime }) {
  if (mime === 'application/pdf') {
    return [{ type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: buffer.toString('base64') } }];
  }
  if (mime === 'image/jpeg' || mime === 'image/png') {
    return [{ type: 'image', source: { type: 'base64', media_type: mime, data: buffer.toString('base64') } }];
  }
  const mammoth = require('mammoth');
  let texto = '';
  try {
    texto = ((await mammoth.extractRawText({ buffer })).value || '').trim();
  } catch {
    throw new IAError('No se pudo leer el documento Word. Pide el CV en PDF.');
  }
  return texto ? [{ type: 'text', text: `CONTENIDO DEL CV (extraído de un documento Word):\n${texto.slice(0, 60000)}` }] : null;
}

// Deja la salida de la IA con forma conocida: un item por requisito, textos acotados, sin datos extra.
function normalizarEvaluacion(raw, reqs) {
  const ilegible = raw.documento_ilegible === true;
  const porId = new Map((Array.isArray(raw.requisitos) ? raw.requisitos : []).map((r) => [r && r.id, r]));
  const c = raw.candidato || {};
  const anios = Number(c.experiencia_total_anios);
  const items = (v, max) => (Array.isArray(v) ? v.slice(0, max) : []);
  return {
    documento_ilegible: ilegible,
    motivo_ilegible: ilegible ? strOrNull(raw.motivo_ilegible, 300) || 'No se pudo leer el documento.' : null,
    candidato: {
      nombre: strOrNull(c.nombre, 120),
      telefono: strOrNull(c.telefono, 40),
      email: strOrNull(c.email, 120),
      ubicacion: strOrNull(c.ubicacion, 120),
      rol_actual: strOrNull(c.rol_actual, 120),
      experiencia_total_anios: Number.isFinite(anios) && anios >= 0 ? Math.min(anios, 70) : null,
    },
    licencias: items(raw.licencias, 10).map((l) => ({ categoria: str(l && l.categoria, 40), vigencia: strOrNull(l && l.vigencia, 60) })).filter((l) => l.categoria),
    vehiculos_maquinaria: lista(raw.vehiculos_maquinaria, 15, 80),
    certificaciones: lista(raw.certificaciones, 15, 120),
    requisitos: reqs.requisitos.map((r) => {
      const x = porId.get(r.id) || {};
      const ok = ESTADOS.includes(x.estado);
      return { id: r.id, estado: ok ? x.estado : 'sin_evidencia', detalle: str(x.detalle, 160) || (ok ? '' : 'No evaluado'), evidencia: str(x.evidencia, 300) };
    }),
    keywords_encontradas: lista(raw.keywords_encontradas, 20, 60),
    keywords_faltantes: lista(raw.keywords_faltantes, 20, 60),
    resumen: str(raw.resumen, 600),
    pros: lista(raw.pros, 6, 160),
    contras: lista(raw.contras, 6, 160),
    preguntas_entrevista: items(raw.preguntas_entrevista, 6).map((p) => ({ tema: str(p && p.tema, 80), pregunta: str(p && p.pregunta, 240) })).filter((p) => p.pregunta),
  };
}

async function evaluarCv({ titulo, requisitos, archivo }) {
  const cuerpo = await contenidoDelArchivo(archivo);
  if (!cuerpo) {
    // Word sin texto: no hay nada que enviar (y nada que cobrar).
    const vacio = normalizarEvaluacion({ documento_ilegible: true, motivo_ilegible: 'El documento Word no tiene texto.' }, requisitos);
    return { evaluacion: vacio, modelo: 'ninguno', usage: { input: 0, cache_creacion: 0, cache_lectura: 0, output: 0 } };
  }
  const r = await llamar({
    system: [
      { type: 'text', text: SYSTEM_CV, cache_control: cache },
      { type: 'text', text: bloqueRequisitos(titulo, requisitos), cache_control: cache },
    ],
    tool: TOOL_EVALUACION,
    maxTokens: 2500, // margen sobre los 2000 previstos: una respuesta cortada se pierde y se cobra
    content: [...cuerpo, { type: 'text', text: 'Evalúa este CV contra los requisitos de la vacante y llama a registrar_evaluacion.' }],
  });
  return { evaluacion: normalizarEvaluacion(r.data, requisitos), modelo: r.modelo, usage: r.usage };
}

module.exports = { IAError, iaConfigured, extraerRequisitos, evaluarCv, modelo };
