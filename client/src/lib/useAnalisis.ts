import { useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { ApiError, api } from './api'
import type { ResultadoAnalisis } from './types'

export interface CvRef {
  id: number
  nombre_archivo: string
}

export interface Nota {
  kind: 'ok' | 'error' | 'info'
  text: string
}

// Análisis con IA de a UN CV (cPanel corta las peticiones largas): uno suelto, reanálisis o cola con progreso.
export function useAnalisis(vacanteId: string, moduloId: string) {
  const qc = useQueryClient()
  const [analyzing, setAnalyzing] = useState<number | null>(null)
  const [queue, setQueue] = useState<{ done: number; total: number } | null>(null)
  const [note, setNote] = useState<Nota | null>(null)
  const stop = useRef(false)

  const refresh = (id?: number) => {
    void qc.invalidateQueries({ queryKey: ['vacante', vacanteId] })
    void qc.invalidateQueries({ queryKey: ['vacantes', moduloId] })
    void qc.invalidateQueries({ queryKey: ['resultados', vacanteId] })
    if (id !== undefined) void qc.invalidateQueries({ queryKey: ['analisis', id] })
  }

  // Lanza ApiError si hay un problema de configuración (permiso, clave, saldo).
  async function analyzeOne(id: number, forzar: boolean) {
    setAnalyzing(id)
    try {
      return await api.post<ResultadoAnalisis>(`/postulantes/${id}/analizar${forzar ? '?forzar=1' : ''}`)
    } finally {
      setAnalyzing(null)
      refresh(id)
    }
  }

  async function analyzeSingle(cv: CvRef, forzar: boolean) {
    setNote(null)
    try {
      const r = await analyzeOne(cv.id, forzar)
      if (r.estado === 'error') setNote({ kind: 'error', text: `${cv.nombre_archivo}: ${r.error ?? 'no se pudo analizar.'}` })
    } catch (err) {
      setNote({ kind: 'error', text: err instanceof Error ? err.message : 'No se pudo analizar.' })
    }
  }

  function reanalyze(cv: CvRef) {
    if (window.confirm('Reanalizar vuelve a usar la IA con este CV (tiene un pequeño costo). ¿Continuar?')) void analyzeSingle(cv, true)
  }

  async function analyzePending(list: CvRef[]) {
    stop.current = false
    setNote(null)
    setQueue({ done: 0, total: list.length })
    let fallos = 0
    let cortado = false
    for (const [i, cv] of list.entries()) {
      if (stop.current) break
      try {
        const r = await analyzeOne(cv.id, false)
        if (r.estado === 'error') fallos += 1
      } catch (err) {
        if (err instanceof ApiError && err.status === 409) {
          /* ya se está analizando (otro clic): se omite */
        } else if (err instanceof ApiError && [403, 429, 503].includes(err.status)) {
          setNote({ kind: 'error', text: err.message }) // configuración o límite: no tiene sentido seguir
          cortado = true
          break
        } else {
          fallos += 1
        }
      }
      setQueue({ done: i + 1, total: list.length })
    }
    setQueue(null)
    if (cortado) return
    setNote(
      fallos > 0
        ? { kind: 'info', text: `Terminó con ${fallos} CV con error. Puedes volver a pulsar "Analizar pendientes".` }
        : { kind: 'ok', text: 'Análisis terminado.' }
    )
  }

  return { analyzing, queue, note, setNote, stop, analyzeSingle, reanalyze, analyzePending }
}
