// Puntaje calculado en el SERVIDOR (la IA solo extrae evidencia por requisito).
// cumple=100, parcial=50, no_cumple=0, sin_evidencia=0, ponderado por el peso de cada requisito.
const PUNTOS = { cumple: 100, parcial: 50, no_cumple: 0, sin_evidencia: 0 };
const ESTADOS = Object.keys(PUNTOS);
const CATEGORIAS = ['experiencia', 'habilidades', 'educacion', 'idiomas'];

const UMBRAL_RECOMENDADA = 75;
const UMBRAL_EN_RESERVA = 50;

// reqs: requisitos confirmados de la vacante [{ id, nombre, peso, excluyente, categoria }]
// evaluacion: salida de la IA ya normalizada (evaluacion.requisitos con un item por requisito)
function calcular(reqs, evaluacion) {
  if (evaluacion.documento_ilegible) {
    return { puntaje: null, desglose: {}, banderas_rojas: [], recomendacion: 'REVISAR_MANUAL' };
  }
  const porId = new Map(evaluacion.requisitos.map((r) => [r.id, r]));
  let suma = 0;
  let pesos = 0;
  const cat = {}; // categoria -> { suma, pesos }
  const banderas = [];
  for (const r of reqs) {
    const estado = (porId.get(r.id) || {}).estado;
    const puntos = PUNTOS[estado] ?? 0;
    suma += puntos * r.peso;
    pesos += r.peso;
    const c = (cat[r.categoria] = cat[r.categoria] || { suma: 0, pesos: 0 });
    c.suma += puntos * r.peso;
    c.pesos += r.peso;
    // Bandera roja: el excluyente no se cumple o no está acreditado. NO descarta solo: decide el reclutador.
    if (r.excluyente && (estado === 'no_cumple' || estado === 'sin_evidencia' || !estado)) {
      banderas.push({ id: r.id, nombre: r.nombre, estado: estado || 'sin_evidencia' });
    }
  }
  const puntaje = pesos > 0 ? Math.round(suma / pesos) : 0;
  const desglose = {};
  for (const [k, v] of Object.entries(cat)) desglose[k] = v.pesos > 0 ? Math.round(v.suma / v.pesos) : 0;
  const recomendacion = puntaje >= UMBRAL_RECOMENDADA ? 'RECOMENDADA' : puntaje >= UMBRAL_EN_RESERVA ? 'EN_RESERVA' : 'DESCARTADA';
  return { puntaje, desglose, banderas_rojas: banderas, recomendacion };
}

// Reparte exactamente 100 puntos entre los pesos recibidos (método del mayor resto).
function normalizarPesos(pesos) {
  const total = pesos.reduce((a, b) => a + b, 0);
  if (pesos.length === 0) return [];
  if (total <= 0) return pesos.map((_, i) => (i === 0 ? 100 : 0));
  const exactos = pesos.map((p) => (p * 100) / total);
  const base = exactos.map(Math.floor);
  let faltan = 100 - base.reduce((a, b) => a + b, 0);
  const orden = exactos.map((e, i) => ({ i, resto: e - base[i] })).sort((a, b) => b.resto - a.resto);
  for (let k = 0; faltan > 0; k = (k + 1) % orden.length, faltan -= 1) base[orden[k].i] += 1;
  return base;
}

module.exports = { calcular, normalizarPesos, ESTADOS, CATEGORIAS };
