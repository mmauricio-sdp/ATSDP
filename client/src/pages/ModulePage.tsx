import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Briefcase, CalendarDays, ChevronRight, FileText, Lock, Plus, Search, X } from 'lucide-react'
import { useModules } from '../lib/useModules'
import { moduleStyle } from '../lib/moduleStyle'
import { api } from '../lib/api'
import type { VacanteResumen } from '../lib/types'
import { Field, Modal, Notice, Spinner, btnGhost, btnPrimary, inputCls } from '../components/ui'

export const ESTADO_VACANTE = {
  borrador: 'bg-slate-100 text-slate-700 ring-1 ring-inset ring-slate-400/30 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-500/40',
  abierta: 'bg-emerald-100 text-emerald-800 ring-1 ring-inset ring-emerald-600/25 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-400/30',
  cerrada: 'bg-rose-100 text-rose-800 ring-1 ring-inset ring-rose-600/25 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-400/30',
}

function NewVacancyModal({ moduleId, onClose }: { moduleId: string; onClose: () => void }) {
  const qc = useQueryClient()
  const [titulo, setTitulo] = useState('')
  const [descripcion, setDescripcion] = useState('')
  const create = useMutation({
    mutationFn: () => api.post<{ id: number }>(`/modulos/${moduleId}/vacantes`, { titulo, descripcion }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['vacantes', moduleId] })
      onClose()
    },
  })

  return (
    <Modal title="Nueva vacante" onClose={onClose} wide>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault()
          create.mutate()
        }}
      >
        <Field label="Título de la vacante" hint="Ejemplo: Conductor de tracto. Se crea la carpeta AAAA-MM Título en Drive.">
          <input className={inputCls} value={titulo} onChange={(e) => setTitulo(e.target.value)} maxLength={100} required autoFocus />
        </Field>
        <Field label="Texto del anuncio" hint="Pega la convocatoria completa (requisitos, funciones, condiciones). Se guarda como convocatoria.txt.">
          <textarea
            className={`${inputCls} min-h-56`}
            value={descripcion}
            onChange={(e) => setDescripcion(e.target.value)}
            maxLength={20000}
            required
          />
        </Field>
        {create.isError && <Notice kind="error">{create.error.message}</Notice>}
        <div className="flex justify-end gap-2">
          <button type="button" className={btnGhost} onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className={btnPrimary} disabled={create.isPending}>
            {create.isPending ? 'Creando…' : 'Crear vacante'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

export default function ModulePage() {
  const { moduleId = '' } = useParams()
  const { data, isLoading } = useModules()
  const mod = data?.find((m) => m.id === moduleId)
  const [creating, setCreating] = useState(false)
  const [texto, setTexto] = useState('')
  const [estado, setEstado] = useState<'todas' | 'abierta' | 'cerrada'>('todas')
  const [mes, setMes] = useState('') // "AAAA-MM"
  const vacantes = useQuery({
    queryKey: ['vacantes', moduleId],
    queryFn: () => api.get<VacanteResumen[]>(`/modulos/${moduleId}/vacantes`),
    enabled: !!mod?.allowed,
  })

  if (isLoading) return null

  const todas = vacantes.data ?? []
  const q = texto.trim().toLowerCase()
  const filtradas = todas.filter(
    (v) =>
      (!q || v.titulo.toLowerCase().includes(q) || v.creado_en.includes(q)) &&
      (estado === 'todas' || v.estado === estado) &&
      (!mes || v.creado_en.startsWith(mes))
  )
  const hayFiltros = q !== '' || estado !== 'todas' || mes !== ''

  const conteo = {
    todas: todas.length,
    abierta: todas.filter((v) => v.estado === 'abierta').length,
    cerrada: todas.filter((v) => v.estado === 'cerrada').length,
  }

  if (!mod) {
    return (
      <div className="p-10 text-sm text-slate-600 dark:text-slate-300">
        Esa sede no existe. <Link to="/" className="font-semibold text-brand-700 underline dark:text-brand-300">Volver al inicio</Link>
      </div>
    )
  }

  const { Icon, tile } = moduleStyle(mod.id, mod.icono)

  return (
    <div className="custom-scrollbar h-full overflow-y-auto bg-slate-50/90 px-6 pt-6 pb-24 md:p-10 dark:bg-[#070b14]">
      <div className="mx-auto max-w-5xl">
        <header className="flex items-center justify-between gap-3 border-b border-slate-200/80 pb-6 dark:border-slate-800/80">
          <div className="flex items-center gap-3">
            <span className={`flex h-11 w-11 items-center justify-center rounded-xl ${tile}`}>
              <Icon className="h-5 w-5" aria-hidden="true" />
            </span>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">{mod.nombre}</h1>
          </div>
          {mod.allowed && mod.subir && (
            <button type="button" className={btnPrimary} onClick={() => setCreating(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" /> Nueva vacante
            </button>
          )}
        </header>

        {!mod.allowed ? (
          <div className="mt-8 flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50/90 p-4 text-sm text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
            <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              No tienes acceso a esta sede. Escribe al área de <strong>Sistemas</strong> para solicitarlo.
            </span>
          </div>
        ) : (
          <div className="mt-6">
            {vacantes.isLoading && <Spinner />}
            {vacantes.isError && <Notice kind="error">{vacantes.error.message}</Notice>}
            {todas.length === 0 && !vacantes.isLoading && (
              <div className="flex items-center gap-3 rounded-2xl border border-slate-200/90 bg-white p-6 text-sm text-slate-600 shadow-2xs dark:border-slate-800 dark:bg-slate-900/90 dark:text-slate-300">
                <Briefcase className="h-5 w-5 text-brand-500" aria-hidden="true" />
                Todavía no hay vacantes en esta sede.
              </div>
            )}

            {todas.length > 0 && (
              <div className="mb-5 space-y-2.5">
                {/* Barra de herramientas unificada en una fila */}
                <div className="flex flex-col gap-2.5 rounded-2xl border border-slate-200/90 bg-white p-2 shadow-2xs lg:flex-row lg:items-center dark:border-slate-800/90 dark:bg-slate-900/75">
                  {/* Buscador compacto */}
                  <div className="relative min-w-0 flex-1">
                    <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                    <input
                      type="text"
                      value={texto}
                      onChange={(e) => setTexto(e.target.value)}
                      placeholder="Buscar vacante (ej. conductor, 2026-12)…"
                      aria-label="Buscar vacantes"
                      className="h-9 w-full rounded-xl border border-transparent bg-slate-100/80 pr-8 pl-9 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-brand-500 focus:bg-white focus:outline-none dark:bg-slate-800/70 dark:text-white dark:placeholder:text-slate-500 dark:focus:border-brand-400 dark:focus:bg-slate-900"
                    />
                    {texto && (
                      <button
                        type="button"
                        onClick={() => setTexto('')}
                        aria-label="Borrar búsqueda"
                        className="absolute top-1/2 right-2 -translate-y-1/2 rounded-md p-1 text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Controles secundarios en fila */}
                  <div className="flex flex-wrap items-center gap-2">
                    {/* Segmented control para Estado */}
                    <div
                      role="group"
                      aria-label="Filtrar por estado"
                      className="inline-flex h-9 items-center rounded-xl bg-slate-100/90 p-1 dark:bg-slate-800/80"
                    >
                      {(
                        [
                          { id: 'todas', label: 'Todas', count: conteo.todas },
                          { id: 'abierta', label: 'Abiertas', count: conteo.abierta },
                          { id: 'cerrada', label: 'Cerradas', count: conteo.cerrada },
                        ] as const
                      ).map((tab) => {
                        const active = estado === tab.id
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setEstado(tab.id)}
                            className={`inline-flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold transition ${
                              active
                                ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-700 dark:text-white'
                                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                            }`}
                          >
                            <span>{tab.label}</span>
                            <span
                              className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                                active
                                  ? 'bg-brand-500/15 text-brand-700 dark:bg-brand-400/20 dark:text-brand-300'
                                  : 'bg-slate-200/80 text-slate-600 dark:bg-slate-700/80 dark:text-slate-400'
                              }`}
                            >
                              {tab.count}
                            </span>
                          </button>
                        )
                      })}
                    </div>

                    {/* Selector de mes compacto */}
                    <div className="relative flex h-9 items-center rounded-xl bg-slate-100/80 px-2.5 transition focus-within:ring-1 focus-within:ring-brand-500 dark:bg-slate-800/70">
                      <input
                        type="month"
                        value={mes}
                        onChange={(e) => setMes(e.target.value)}
                        aria-label="Filtrar por mes"
                        className="h-full bg-transparent text-xs font-medium text-slate-700 focus:outline-none dark:text-slate-200 dark:[color-scheme:dark]"
                      />
                      {mes && (
                        <button
                          type="button"
                          onClick={() => setMes('')}
                          aria-label="Quitar filtro de mes"
                          className="ml-1 rounded p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Barra de estado de resultados */}
                <div className="flex items-center justify-between px-1 text-xs text-slate-500 dark:text-slate-400">
                  <span>
                    Mostrando <strong className="font-semibold text-slate-700 dark:text-slate-200">{filtradas.length}</strong> de{' '}
                    {todas.length} {todas.length === 1 ? 'vacante' : 'vacantes'}
                  </span>
                  {hayFiltros && (
                    <button
                      type="button"
                      onClick={() => {
                        setTexto('')
                        setEstado('todas')
                        setMes('')
                      }}
                      className="inline-flex items-center gap-1 font-semibold text-brand-600 transition hover:text-brand-500 dark:text-brand-400 dark:hover:text-brand-300"
                    >
                      <X className="h-3.5 w-3.5" /> Restablecer filtros
                    </button>
                  )}
                </div>
              </div>
            )}

            {hayFiltros && filtradas.length === 0 && todas.length > 0 && (
              <Notice kind="info">Ninguna vacante coincide con los filtros aplicados.</Notice>
            )}

            <ul className="space-y-3">
              {filtradas.map((v) => (
                <li key={v.id}>
                  <Link
                    to={`/m/${mod.id}/v/${v.id}`}
                    className={`group flex items-center gap-4 rounded-2xl border border-l-4 border-slate-200/90 ${v.estado === 'abierta' ? 'border-l-emerald-500' : v.estado === 'cerrada' ? 'border-l-rose-400' : 'border-l-slate-300'} bg-white p-4 shadow-2xs transition hover:-translate-y-0.5 hover:shadow-md hover:border-brand-400 dark:border-slate-800 dark:bg-slate-900/90 dark:hover:border-brand-500`}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-slate-900 dark:text-white">{v.titulo}</p>
                      <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-medium text-slate-700 dark:text-slate-200">
                        <span className="inline-flex items-center gap-1.5">
                          <CalendarDays className="h-4 w-4 text-brand-600 dark:text-brand-300" aria-hidden="true" /> {v.creado_en.slice(0, 10)}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <FileText className="h-4 w-4 text-brand-600 dark:text-brand-300" aria-hidden="true" /> {v.total_cvs} CV
                        </span>
                      </p>
                    </div>
                    <span className={`rounded-md px-2.5 py-1 text-xs font-bold tracking-wide capitalize ${ESTADO_VACANTE[v.estado]}`}>{v.estado}</span>
                    <ChevronRight className="h-4 w-4 text-slate-400 transition group-hover:translate-x-0.5" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      {creating && <NewVacancyModal moduleId={mod.id} onClose={() => setCreating(false)} />}
    </div>
  )
}