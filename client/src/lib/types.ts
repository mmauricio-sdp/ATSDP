export interface User {
  email: string
  name: string
  role: 'admin' | 'user'
}

export interface ModuleInfo {
  id: string
  nombre: string
  icono: string
  allowed: boolean
  subir: boolean // puede subir y renombrar archivos
  eliminar: boolean
  analizar: boolean // puede analizar CV con IA
}

// ---- Administración ----
export interface Permission {
  ver: boolean
  subir: boolean
  eliminar: boolean
  analizar: boolean
}

export interface AdminUser {
  email: string
  nombre: string
  rol: 'admin' | 'user'
  activo: boolean
  creado_en: string
  permisos: Record<string, Permission>
}

export interface AdminModule {
  id_modulo: string
  nombre: string
  icono: string
  id_carpeta_drive: string | null
  orden: number
  activo: boolean
}

export interface LogRow {
  id: number
  fecha_hora: string
  email: string
  accion: string
  ruta: string
  archivo: string
}

export interface LogPage {
  rows: LogRow[]
  total: number
  page: number
  pageSize: number
}


// ---- Vacantes y postulantes ----
export interface VacanteResumen {
  id: number
  titulo: string
  estado: 'borrador' | 'abierta' | 'cerrada'
  creado_en: string
  total_cvs: number
  evaluados: number
}

export interface Postulante {
  id: number
  nombre_archivo: string
  mime: string
  estado: 'pendiente' | 'analizado' | 'ilegible' | 'error'
  creado_en: string
  puntaje: number | null
  recomendacion: Recomendacion | null
}

export interface VacanteDetalle {
  id: number
  modulo: { id: string; nombre: string }
  titulo: string
  descripcion: string
  estado: 'borrador' | 'abierta' | 'cerrada'
  creado_en: string
  max_cvs: number
  max_mb: number
  requisitos: Requisitos | null
  postulantes: Postulante[]
}

// ---- Requisitos y análisis con IA ----
export type Categoria = 'experiencia' | 'habilidades' | 'educacion' | 'idiomas'
export type Recomendacion = 'RECOMENDADA' | 'EN_RESERVA' | 'DESCARTADA' | 'REVISAR_MANUAL'
export type EstadoRequisito = 'cumple' | 'parcial' | 'no_cumple' | 'sin_evidencia'

export interface Requisito {
  id?: string // los requisitos nuevos no tienen id hasta guardarse
  nombre: string
  peso: number
  excluyente: boolean
  categoria: Categoria
}

export interface Requisitos {
  requisitos: Requisito[]
  keywords_clave: string[]
  origen?: 'ia_auto' | 'manual'
}

export interface Evaluacion {
  documento_ilegible: boolean
  motivo_ilegible: string | null
  candidato: {
    nombre: string | null
    telefono: string | null
    email: string | null
    ubicacion: string | null
    rol_actual: string | null
    experiencia_total_anios: number | null
  }
  licencias: { categoria: string; vigencia: string | null }[]
  vehiculos_maquinaria: string[]
  certificaciones: string[]
  requisitos: { id: string; estado: EstadoRequisito; detalle: string; evidencia: string }[]
  keywords_encontradas: string[]
  keywords_faltantes: string[]
  resumen: string
  pros: string[]
  contras: string[]
  preguntas_entrevista: { tema: string; pregunta: string }[]
  calculo: {
    puntaje: number | null
    desglose: Record<string, number>
    banderas_rojas: { id: string; nombre: string; estado: EstadoRequisito }[]
    recomendacion: Recomendacion
  }
  meta: { modelo: string }
}

export interface AnalisisCv {
  postulante: { id: number; nombre_archivo: string; estado: string }
  analisis: {
    puntaje: number | null
    recomendacion: Recomendacion
    modelo: string
    tokens_in: number
    tokens_out: number
    creado_en: string
    resultado: Evaluacion
  } | null
}

export interface ResultadoAnalisis {
  estado: 'analizado' | 'ilegible' | 'error'
  cache: boolean
  puntaje?: number | null
  recomendacion?: Recomendacion
  error?: string
}

// ---- Dashboard de resultados ----
export interface CandidatoResultado {
  id: number
  archivo: string
  mime: string
  estado: Postulante['estado']
  ranking: number | null // null en los ilegibles (no entran al ranking)
  puntaje: number | null
  recomendacion: Recomendacion
  ilegible: boolean
  motivo_ilegible: string | null
  nombre: string | null
  rol_actual: string | null
  ubicacion: string | null
  experiencia_total_anios: number | null
  telefono: string | null
  email: string | null
  desglose: Record<string, number>
  banderas_rojas: { id: string; nombre: string; estado: EstadoRequisito }[]
  keywords_encontradas: string[]
  keywords_faltantes: string[]
  resumen: string
  pros: string[]
  contras: string[]
  preguntas_entrevista: { tema: string; pregunta: string }[]
  licencias: { categoria: string; vigencia: string | null }[]
  vehiculos_maquinaria: string[]
  certificaciones: string[]
  requisitos: Record<string, { estado: EstadoRequisito; detalle: string; evidencia: string }>
  analizado_en: string
}

export interface ResultadosVacante {
  vacante: { id: number; titulo: string; estado: 'borrador' | 'abierta' | 'cerrada'; modulo: { id: string; nombre: string } }
  requisitos: Requisitos | null
  candidatos: CandidatoResultado[]
  pendientes: { id: number; nombre_archivo: string; estado: 'pendiente' | 'error' }[]
  resumen: {
    mejor: { id: number; nombre: string; puntaje: number; recomendacion: Recomendacion } | null
    promedio: number | null
    conteos: Record<Recomendacion, number>
    brechas_frecuentes: { id: string; nombre: string; cantidad: number; total: number; porcentaje: number }[]
  }
  meta: { modelo: string | null; tokens_in: number; tokens_out: number; analizados: number }
}
