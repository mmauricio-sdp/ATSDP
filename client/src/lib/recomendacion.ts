import type { EstadoRequisito, Recomendacion } from './types'

export const RECOMENDACION: Record<Recomendacion, { label: string; cls: string }> = {
  RECOMENDADA: {
    label: 'Recomendada',
    cls: 'bg-emerald-100 text-emerald-800 ring-1 ring-inset ring-emerald-600/25 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-400/30',
  },
  EN_RESERVA: {
    label: 'Cumple en parte',
    cls: 'bg-sun-100 text-sun-800 ring-1 ring-inset ring-sun-600/25 dark:bg-sun-500/15 dark:text-sun-300 dark:ring-sun-400/30',
  },
  DESCARTADA: {
    label: 'Descartada',
    cls: 'bg-rose-100 text-rose-800 ring-1 ring-inset ring-rose-600/25 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-400/30',
  },
  REVISAR_MANUAL: {
    label: 'Revisar manual',
    cls: 'bg-violet-100 text-violet-800 ring-1 ring-inset ring-violet-600/25 dark:bg-violet-500/15 dark:text-violet-300 dark:ring-violet-400/30',
  },
}

export const ESTADO_REQ: Record<EstadoRequisito, { label: string; cls: string }> = {
  cumple: { label: 'Cumple', cls: 'text-emerald-700 dark:text-emerald-300' },
  parcial: { label: 'Parcial', cls: 'text-sun-700 dark:text-sun-300' },
  no_cumple: { label: 'No cumple', cls: 'text-rose-700 dark:text-rose-300' },
  sin_evidencia: { label: 'Sin evidencia', cls: 'text-slate-600 dark:text-slate-300' },
}

export const CATEGORIAS = [
  { value: 'experiencia', label: 'Experiencia' },
  { value: 'habilidades', label: 'Habilidades' },
  { value: 'educacion', label: 'Educación' },
  { value: 'idiomas', label: 'Idiomas' },
] as const
