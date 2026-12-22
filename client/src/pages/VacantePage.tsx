import { useRef, useState, type DragEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  Download,
  Eye,
  FileImage,
  FileSpreadsheet,
  FileText,
  Lock,
  Pencil,
  Play,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  Unlock,
  UploadCloud,
  Users,
  X,
  XCircle,
} from 'lucide-react'
import { api } from '../lib/api'
import { useAnalisis } from '../lib/useAnalisis'
import { useModules } from '../lib/useModules'
import { RECOMENDACION } from '../lib/recomendacion'
import type { Postulante, VacanteDetalle } from '../lib/types'
import RequisitosPanel from '../components/vacante/RequisitosPanel'
import ResultadoModal from '../components/vacante/ResultadoModal'
import { Field, Modal, Notice, Spinner, inputCls, btnGhost, btnOnDark, btnPrimary, btnSoft } from '../components/ui'
import Paginacion from '../components/Paginacion'
import { ESTADO_VACANTE } from './ModulePage'

const EXT = /\.(pdf|jpe?g|png|docx)$/i
const ESTADO_CV = {
  pendiente: 'bg-sky-100 text-sky-800 ring-1 ring-inset ring-sky-600/30 dark:bg-sky-500/15 dark:text-sky-300 dark:ring-sky-400/30',
  analizado: 'bg-emerald-100 text-emerald-800 ring-1 ring-inset ring-emerald-600/25 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-400/30',
  ilegible: 'bg-amber-100 text-amber-800 ring-1 ring-inset ring-amber-600/25 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-400/30',
  error: 'bg-rose-100 text-rose-800 ring-1 ring-inset ring-rose-600/25 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-400/30',
}

const ESTADO_LABEL = { pendiente: 'Por analizar', analizado: 'Analizado', ilegible: 'Ilegible', error: 'Error' } as const

interface UploadItem {
  key: number
  name: string
  status: 'cola' | 'subiendo' | 'ok' | 'error'
  percent: number
  error?: string
}

function FileIcon({ mime, name }: { mime?: string; name: string }) {
  const isImg = mime?.startsWith('image/') || /\.(jpe?g|png)$/i.test(name)
  const isDoc = mime?.includes('word') || /\.docx$/i.test(name)
  if (isImg) {
    return (
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-500/10 text-sky-600 dark:bg-sky-400/15 dark:text-sky-300">
        <FileImage className="h-4 w-4" aria-hidden="true" />
      </span>
    )
  }
  if (isDoc) {
    return (
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-600 dark:bg-indigo-400/15 dark:text-indigo-300">
        <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
      </span>
    )
  }
  return (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-500/10 text-rose-600 dark:bg-rose-400/15 dark:text-rose-300">
      <FileText className="h-4 w-4" aria-hidden="true" />
    </span>
  )
}

// Franja de color de cada fila: verde recomendada, ámbar cumple en parte, rojo descartada, violeta ilegible, celeste por analizar.
const ACENTO_REC = { RECOMENDADA: 'border-l-emerald-500', EN_RESERVA: 'border-l-amber-500', DESCARTADA: 'border-l-rose-500', REVISAR_MANUAL: 'border-l-violet-500' } as const
const ACENTO_ESTADO = { pendiente: 'border-l-sky-400', analizado: 'border-l-slate-300', ilegible: 'border-l-violet-500', error: 'border-l-rose-400' } as const
const acentoFila = (cv: Postulante) => (cv.recomendacion ? ACENTO_REC[cv.recomendacion] : ACENTO_ESTADO[cv.estado])

function PreviewModal({ cv, onClose }: { cv: Postulante; onClose: () => void }) {
  const url = `/api/postulantes/${cv.id}/archivo`
  const isImage = cv.mime.startsWith('image/')
  const isPdf = cv.mime === 'application/pdf'
  return (
    <Modal title={cv.nombre_archivo} onClose={onClose} wide>
      {isPdf && <iframe src={url} title={cv.nombre_archivo} className="h-[72vh] w-full rounded-xl border border-slate-200 dark:border-slate-700" />}
      {isImage && <img src={url} alt={cv.nombre_archivo} className="mx-auto max-h-[72vh] rounded-xl object-contain" />}
      {!isPdf && !isImage && <Notice kind="info">Los documentos Word no tienen vista previa en el navegador. Descárgalo para abrirlo.</Notice>}
      <div className="mt-4 flex items-center justify-between border-t border-slate-200/80 pt-3.5 dark:border-slate-800">
        <span className={`rounded-md px-2.5 py-1 text-xs font-bold ${ESTADO_CV[cv.estado]}`}>Estado: {ESTADO_LABEL[cv.estado]}</span>
        <div className="flex gap-2">
          <a className={btnGhost} href={`${url}?download=1`}>
            <Download className="h-4 w-4" aria-hidden="true" /> Descargar
          </a>
          <button type="button" className={btnPrimary} onClick={onClose}>
            Cerrar
          </button>
        </div>
      </div>
    </Modal>
  )
}

function EditarVacanteModal({ vacanteId, titulo, descripcion, onSaved, onClose }: { vacanteId: string; titulo: string; descripcion: string; onSaved: () => void; onClose: () => void }) {
  const [t, setT] = useState(titulo)
  const [d, setD] = useState(descripcion)
  const guardar = useMutation({
    mutationFn: () => api.patch(`/vacantes/${vacanteId}`, { titulo: t, descripcion: d }),
    onSuccess: () => {
      onSaved()
      onClose()
    },
  })
  const valido = t.trim() !== '' && d.trim() !== ''
  const cambio = t.trim() !== titulo || d.trim() !== descripcion.trim()
  return (
    <Modal title="Editar vacante" onClose={onClose} wide>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault()
          if (valido && cambio) guardar.mutate()
        }}
      >
        <Field label="Nombre de la vacante" hint="También se actualiza el nombre de la carpeta en Drive.">
          <input className={inputCls} value={t} maxLength={100} onChange={(e) => setT(e.target.value)} autoFocus />
        </Field>
        <Field label="Texto del anuncio" hint={`${d.length} / 20000 caracteres. Si cambias el anuncio, revisa los criterios de evaluación y reanaliza los CV si hace falta.`}>
          <textarea className={`${inputCls} h-72 resize-y leading-relaxed`} value={d} maxLength={20000} onChange={(e) => setD(e.target.value)} />
        </Field>
        {guardar.isError && <Notice kind="error">{guardar.error.message}</Notice>}
        <div className="flex justify-end gap-2">
          <button type="button" className={btnGhost} onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className={btnPrimary} disabled={!valido || !cambio || guardar.isPending}>
            {guardar.isPending ? 'Guardando…' : 'Guardar cambios'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

export default function VacantePage() {
  const { moduleId = '', vacanteId = '' } = useParams()
  const qc = useQueryClient()
  const { data: modules } = useModules()
  const canUpload = modules?.find((m) => m.id === moduleId)?.subir ?? false
  const canAnalyze = modules?.find((m) => m.id === moduleId)?.analizar ?? false
  const canDelete = modules?.find((m) => m.id === moduleId)?.eliminar ?? false
  const [removing, setRemoving] = useState<number | null>(null)
  const [result, setResult] = useState<Postulante | null>(null)
  const { analyzing, queue, note: analysisNote, setNote: setAnalysisNote, stop, analyzeSingle, reanalyze, analyzePending } = useAnalisis(vacanteId, moduleId)

  const [uploads, setUploads] = useState<UploadItem[]>([])
  const [dragging, setDragging] = useState(false)
  const [preview, setPreview] = useState<Postulante | null>(null)
  const [anuncioAbierto, setAnuncioAbierto] = useState(false)
  const [editando, setEditando] = useState(false)
  const [filtroTexto, setFiltroTexto] = useState('')
  const [orden, setOrden] = useState<'subida' | 'puntaje'>('puntaje')
  const [pagina, setPagina] = useState(1)
  const listaRef = useRef<HTMLUListElement>(null)
  const [filtroEstado, setFiltroEstado] = useState<'todos' | Postulante['estado']>('todos')

  const busy = useRef(false)
  const counter = useRef(0)
  const input = useRef<HTMLInputElement>(null)

  const vac = useQuery({ queryKey: ['vacante', vacanteId], queryFn: () => api.get<VacanteDetalle>(`/vacantes/${vacanteId}`) })
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['vacante', vacanteId] })
    void qc.invalidateQueries({ queryKey: ['vacantes', moduleId] })
  }

  const sync = useMutation({
    mutationFn: () => api.post<{ agregados: number; omitidos: number }>(`/vacantes/${vacanteId}/sincronizar`),
    onSuccess: refresh,
  })
  const toggle = useMutation({
    mutationFn: (estado: 'abierta' | 'cerrada') => api.patch(`/vacantes/${vacanteId}`, { estado }),
    onSuccess: refresh,
  })

  const patchItem = (key: number, patch: Partial<UploadItem>) =>
    setUploads((list) => list.map((u) => (u.key === key ? { ...u, ...patch } : u)))

  // Cola de a UNO: cada CV es una petición (cPanel corta las muy largas) y el avance se ve por archivo.
  async function addFiles(files: File[]) {
    const maxMb = vac.data?.max_mb ?? 15
    const items = files.map((file) => {
      const item: UploadItem = { key: (counter.current += 1), name: file.name, status: 'cola', percent: 0 }
      if (!EXT.test(file.name)) return { item: { ...item, status: 'error' as const, error: 'Solo PDF, JPG, PNG o DOCX.' }, file }
      if (file.size > maxMb * 1024 * 1024) return { item: { ...item, status: 'error' as const, error: `Supera ${maxMb} MB.` }, file }
      return { item, file }
    })
    setUploads((list) => [...list, ...items.map((i) => i.item)])
    if (busy.current) return
    busy.current = true
    for (const { item, file } of items) {
      if (item.status !== 'cola') continue
      patchItem(item.key, { status: 'subiendo' })
      try {
        await api.upload(`/vacantes/${vacanteId}/cvs?name=${encodeURIComponent(file.name)}`, file, (percent) => patchItem(item.key, { percent }))
        patchItem(item.key, { status: 'ok', percent: 100 })
      } catch (err) {
        patchItem(item.key, { status: 'error', error: err instanceof Error ? err.message : 'No se pudo subir.' })
      }
    }
    busy.current = false
    refresh()
  }

  // Elimina un CV subido por error: va a la papelera de Drive (recuperable) y se borra su análisis.
  async function removeCv(cv: Postulante) {
    if (!window.confirm(`¿Eliminar "${cv.nombre_archivo}"?

El archivo irá a la papelera de Drive y se borrará su análisis.`)) return
    setRemoving(cv.id)
    setAnalysisNote(null)
    try {
      await api.del(`/postulantes/${cv.id}`)
      if (preview?.id === cv.id) setPreview(null)
      if (result?.id === cv.id) setResult(null)
      refresh()
    } catch (err) {
      setAnalysisNote({ kind: 'error', text: err instanceof Error ? err.message : 'No se pudo eliminar el CV.' })
    } finally {
      setRemoving(null)
    }
  }

  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setDragging(false)
    if (canUpload && vac.data?.estado !== 'cerrada') void addFiles(Array.from(e.dataTransfer.files))
  }

  if (vac.isLoading) return <Spinner />
  if (vac.isError) {
    return (
      <div className="p-10">
        <Notice kind="error">{vac.error.message}</Notice>
      </div>
    )
  }

  const v = vac.data!
  const closed = v.estado === 'cerrada'
  const totalCvs = v.postulantes.length
  const porcentajeCupo = Math.min(100, Math.round((totalCvs / Math.max(1, v.max_cvs)) * 100))
  const cuposRestantes = Math.max(0, v.max_cvs - totalCvs)

  const q = filtroTexto.trim().toLowerCase()
  const postulantesFiltrados = v.postulantes
    .filter((cv) => (!q || cv.nombre_archivo.toLowerCase().includes(q)) && (filtroEstado === 'todos' || cv.estado === filtroEstado))
    .sort((a, b) => (orden === 'puntaje' ? (b.puntaje ?? -1) - (a.puntaje ?? -1) : a.id - b.id))
  const porPagina = 15
  const paginaActual = Math.min(pagina, Math.max(1, Math.ceil(postulantesFiltrados.length / porPagina)))
  const enPagina = postulantesFiltrados.slice((paginaActual - 1) * porPagina, paginaActual * porPagina)
  const irAPagina = (n: number) => {
    setPagina(n)
    listaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  const analizados = v.postulantes.filter((p) => p.puntaje !== null) as (Postulante & { puntaje: number })[]
  const posicion = new Map([...analizados].sort((a, b) => b.puntaje - a.puntaje || a.id - b.id).map((p, i) => [p.id, i + 1]))
  const mejor = analizados.reduce<(Postulante & { puntaje: number }) | null>((m, p) => (!m || p.puntaje > m.puntaje ? p : m), null)
  const promedio = analizados.length ? Math.round(analizados.reduce((a, p) => a + p.puntaje, 0) / analizados.length) : null

  const conteosEstado = {
    todos: totalCvs,
    analizado: v.postulantes.filter((p) => p.estado === 'analizado').length,
    pendiente: v.postulantes.filter((p) => p.estado === 'pendiente').length,
    ilegible: v.postulantes.filter((p) => p.estado === 'ilegible').length,
    error: v.postulantes.filter((p) => p.estado === 'error').length,
  }

  const pendientesAnalizar = v.postulantes.filter((p) => p.estado === 'pendiente' || p.estado === 'error')

  const hayUploadsFinalizados = uploads.some((u) => u.status === 'ok' || u.status === 'error')

  return (
    <div className="custom-scrollbar h-full overflow-y-auto bg-gradient-to-b from-brand-100/70 via-slate-50 to-slate-50 px-6 pt-6 pb-24 md:p-10 dark:from-brand-950/70 dark:via-[#070b14] dark:to-[#070b14]">
      <div className="mx-auto max-w-5xl space-y-6">
        {/* Breadcrumb */}
        <Link
          to={`/m/${moduleId}`}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 transition hover:text-brand-600 dark:text-brand-300 dark:hover:text-brand-200"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Volver a {v.modulo.nombre}
        </Link>

        {/* Tarjeta de Cabecera */}
        <header className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-800 via-brand-700 to-brand-500 p-5 text-white shadow-lg shadow-brand-900/20 md:p-7 dark:from-brand-900 dark:via-brand-800 dark:to-brand-700">
          <div aria-hidden="true" className="pointer-events-none absolute -top-20 -right-10 h-60 w-60 rounded-full bg-sun-400/35 blur-3xl" />
          <div aria-hidden="true" className="pointer-events-none absolute -bottom-24 left-1/3 h-52 w-52 rounded-full bg-brand-300/25 blur-3xl" />
          <div className="relative flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl font-extrabold tracking-tight text-white md:text-3xl">{v.titulo}</h1>
                <span className={`rounded-md px-2.5 py-1 text-xs font-bold tracking-wide capitalize ${ESTADO_VACANTE[v.estado]}`}>
                  {v.estado}
                </span>
              </div>

              {/* Barra compacta de capacidad */}
              <div className="flex max-w-sm items-center gap-3 pt-1">
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/25">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      porcentajeCupo >= 95 ? 'bg-rose-400' : 'bg-sun-400'
                    }`}
                    style={{ width: `${porcentajeCupo}%` }}
                  />
                </div>
                <span className="shrink-0 text-xs font-semibold text-white/90">
                  {totalCvs} / {v.max_cvs} CVs
                </span>
              </div>
              <div className="flex flex-wrap gap-2 pt-1 text-xs font-semibold">
                <span className="rounded-full bg-white/15 px-3 py-1 backdrop-blur">{conteosEstado.analizado} analizados</span>
                <span className="rounded-full bg-sky-300/25 px-3 py-1 text-sky-50 backdrop-blur">{conteosEstado.pendiente} por analizar</span>
                {conteosEstado.ilegible > 0 && <span className="rounded-full bg-violet-300/25 px-3 py-1 text-violet-50 backdrop-blur">{conteosEstado.ilegible} ilegibles</span>}
                {conteosEstado.error > 0 && <span className="rounded-full bg-rose-300/25 px-3 py-1 text-rose-50 backdrop-blur">{conteosEstado.error} con error</span>}
              </div>
            </div>

            {canUpload && (
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" className={btnOnDark} onClick={() => setEditando(true)}>
                  <Pencil className="h-4 w-4" aria-hidden="true" /> Editar vacante
                </button>
                <button type="button" className={btnOnDark} onClick={() => sync.mutate()} disabled={sync.isPending}>
                  <RefreshCw className={`h-4 w-4 ${sync.isPending ? 'animate-spin' : ''}`} aria-hidden="true" />
                  {sync.isPending ? 'Sincronizando…' : 'Sincronizar Drive'}
                </button>
                <button
                  type="button"
                  className={btnOnDark}
                  onClick={() => toggle.mutate(closed ? 'abierta' : 'cerrada')}
                  disabled={toggle.isPending}
                >
                  {closed ? (
                    <>
                      <Unlock className="h-4 w-4 text-emerald-300" aria-hidden="true" /> Reabrir vacante
                    </>
                  ) : (
                    <>
                      <Lock className="h-4 w-4 text-rose-200" aria-hidden="true" /> Cerrar vacante
                    </>
                  )}
                </button>
              </div>
            )}
          </div>

          {/* Aviso de privacidad sutil integrado */}
          <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800/80 dark:text-slate-400">
          </div>
        </header>

        {/* Alertas de acciones */}
        {sync.isSuccess && (
          <Notice kind="ok">
            {sync.data.agregados} CV nuevo(s) registrado(s) desde Drive.
            {sync.data.omitidos > 0 && ` ${sync.data.omitidos} omitido(s) por el límite de ${v.max_cvs} CV.`}
          </Notice>
        )}
        {(sync.isError || toggle.isError) && <Notice kind="error">{(sync.error ?? toggle.error)?.message}</Notice>}

        {/* Acordeón elegante para Texto del anuncio */}
        <div className="overflow-hidden rounded-2xl border border-l-4 border-slate-200/90 border-l-sky-400 bg-white shadow-2xs dark:border-slate-800 dark:border-l-sky-500 dark:bg-slate-900/90">
          <div className="flex items-center">
            <button
              type="button"
              onClick={() => setAnuncioAbierto((o) => !o)}
              aria-expanded={anuncioAbierto}
              className="flex min-w-0 flex-1 items-center justify-between gap-4 px-5 py-3.5 text-left transition hover:bg-slate-50/80 dark:hover:bg-slate-800/50"
            >
              <div className="min-w-0 flex-1">
                <span className="inline-flex items-center gap-2 text-sm font-bold text-slate-800 dark:text-slate-100">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-100 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300">
                    <FileText className="h-4 w-4" aria-hidden="true" />
                  </span>
                  Texto del anuncio
                </span>
                {!anuncioAbierto && v.descripcion && (
                  <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">{v.descripcion}</p>
                )}
              </div>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 ${anuncioAbierto ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>
            {canUpload && (
              <button type="button" className={`${btnGhost} mr-4 shrink-0`} onClick={() => setEditando(true)} title="Corregir nombre o texto del anuncio">
                <Pencil className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Editar</span>
              </button>
            )}
          </div>
          {anuncioAbierto && (
            <div className="border-t border-slate-100 px-5 py-4 text-sm leading-relaxed whitespace-pre-wrap text-slate-600 dark:border-slate-800 dark:text-slate-300">
              {v.descripcion}
            </div>
          )}
        </div>

        {/* Requisitos de evaluación (IA) */}
        {(canAnalyze || v.requisitos) && (
          <RequisitosPanel vacanteId={vacanteId} guardados={v.requisitos} puedeEditar={canAnalyze} onSaved={refresh} />
        )}

        {/* Zona de carga Drag & Drop */}
        {canUpload && !closed && (
          <div
            role="button"
            tabIndex={0}
            onClick={() => input.current?.click()}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                input.current?.click()
              }
            }}
            onDragOver={(e) => {
              e.preventDefault()
              setDragging(true)
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            className={`group cursor-pointer rounded-2xl border-2 border-dashed p-6 text-center transition md:p-8 ${
              dragging
                ? 'border-brand-500 bg-brand-500/5 ring-4 ring-brand-500/10'
                : 'border-brand-300 bg-gradient-to-br from-brand-50 via-white to-sun-50 hover:border-brand-500 hover:shadow-md dark:border-brand-700/70 dark:from-brand-950/60 dark:via-slate-900/60 dark:to-slate-900 dark:hover:border-brand-500'
            }`}
          >
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-md shadow-brand-600/30 transition group-hover:scale-105">
              <UploadCloud className="h-6 w-6" aria-hidden="true" />
            </div>
            <p className="mt-3 text-sm font-bold text-slate-800 dark:text-slate-100">
              Arrastra tus CVs aquí o <span className="text-brand-600 underline dark:text-brand-400">explora en tu equipo</span>
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              PDF, JPG, PNG o DOCX · Máx. {v.max_mb} MB por archivo · {cuposRestantes} cupos disponibles
            </p>
            <input
              ref={input}
              type="file"
              multiple
              hidden
              accept=".pdf,.jpg,.jpeg,.png,.docx"
              onChange={(e) => {
                void addFiles(Array.from(e.target.files ?? []))
                e.target.value = ''
              }}
            />
          </div>
        )}

        {/* Cola de subidas en tiempo real */}
        {uploads.length > 0 && (
          <div className="space-y-2 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900/90">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                Cola de subida ({uploads.length})
              </span>
              {hayUploadsFinalizados && (
                <button
                  type="button"
                  onClick={() => setUploads((list) => list.filter((u) => u.status === 'cola' || u.status === 'subiendo'))}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 transition hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Limpiar completados
                </button>
              )}
            </div>

            <ul className="space-y-2 text-sm">
              {uploads.map((u) => (
                <li
                  key={u.key}
                  className="rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-800/40"
                >
                  <div className="flex items-center gap-2.5">
                    {u.status === 'ok' && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" aria-hidden="true" />}
                    {u.status === 'error' && <XCircle className="h-4 w-4 shrink-0 text-rose-500" aria-hidden="true" />}
                    {(u.status === 'cola' || u.status === 'subiendo') && (
                      <FileText className="h-4 w-4 shrink-0 text-brand-500" aria-hidden="true" />
                    )}
                    <span className="min-w-0 flex-1 truncate font-medium text-slate-800 dark:text-slate-100">{u.name}</span>
                    {u.status === 'subiendo' && <span className="font-mono text-xs font-semibold text-brand-600 dark:text-brand-300">{u.percent}%</span>}
                    {u.status === 'cola' && <span className="text-xs text-slate-400">En cola…</span>}
                    {u.status === 'ok' && <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">Listo</span>}
                    {u.status === 'error' && <span className="text-xs font-medium text-rose-600 dark:text-rose-300">{u.error}</span>}
                  </div>
                  {u.status === 'subiendo' && (
                    <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                      <div className="h-full rounded-full bg-brand-500 transition-all duration-150" style={{ width: `${u.percent}%` }} />
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Sección Postulantes */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-bold text-slate-800 dark:text-slate-100">
              <Users className="h-4 w-4 text-brand-500" aria-hidden="true" />
              Postulantes registrados
              <span className="rounded-full bg-slate-200/80 px-2 py-0.5 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                {totalCvs}
              </span>
            </h2>
            {conteosEstado.analizado + conteosEstado.ilegible > 0 && (
              <Link to={`/m/${moduleId}/v/${vacanteId}/resultados`} className={btnGhost}>
                <BarChart3 className="h-4 w-4" aria-hidden="true" /> Ver dashboard de resultados
              </Link>
            )}
            {canAnalyze && pendientesAnalizar.length > 0 && !queue && (
              <button type="button" className={btnPrimary} disabled={analyzing !== null} onClick={() => void analyzePending(pendientesAnalizar)}>
                <Play className="h-4 w-4" aria-hidden="true" /> Analizar pendientes ({pendientesAnalizar.length})
              </button>
            )}
            {queue && (
              <button type="button" className={btnGhost} onClick={() => (stop.current = true)}>
                Detener
              </button>
            )}
          </div>

          {queue && (
            <div className="rounded-2xl border border-slate-200/90 bg-white p-3 shadow-2xs dark:border-slate-800 dark:bg-slate-900/90" role="status">
              <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                <span>Analizando con IA… un CV a la vez</span>
                <span>
                  {queue.done} de {queue.total}
                </span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                <div className="h-full rounded-full bg-brand-600 transition-all duration-300" style={{ width: `${Math.round((queue.done / Math.max(1, queue.total)) * 100)}%` }} />
              </div>
            </div>
          )}
          
          {analysisNote && <Notice kind={analysisNote.kind}>{analysisNote.text}</Notice>}

          {totalCvs === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200/90 bg-white px-6 py-10 text-center shadow-2xs dark:border-slate-800 dark:bg-slate-900/90">
              <FileText className="h-8 w-8 text-slate-300 dark:text-slate-600" aria-hidden="true" />
              <p className="mt-2 text-sm font-semibold text-slate-700 dark:text-slate-200">Aún no hay CVs en esta vacante</p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Sube archivos arriba o sincroniza la carpeta desde Drive.
              </p>
            </div>
          ) : (
            <>
              {mejor && (
                <div className="grid gap-2 sm:grid-cols-3">
                  <div className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-white p-4 shadow-2xs dark:border-emerald-900/50 dark:from-emerald-950/40 dark:to-slate-900">
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Mejor puntaje</p>
                    <p className="text-3xl font-extrabold text-emerald-700 dark:text-emerald-300">{mejor.puntaje}</p>
                    <p className="text-xs break-words text-slate-600 dark:text-slate-300">{mejor.nombre_archivo}</p>
                  </div>
                  <div className="rounded-2xl border border-brand-200 bg-gradient-to-br from-brand-50 to-white p-4 shadow-2xs dark:border-brand-800/60 dark:from-brand-950/50 dark:to-slate-900">
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Promedio del grupo</p>
                    <p className="text-3xl font-extrabold text-brand-700 dark:text-brand-200">{promedio}</p>
                    <p className="text-xs text-slate-600 dark:text-slate-300">{analizados.length} CV con puntaje</p>
                  </div>
                  <div className="rounded-2xl border border-sun-200 bg-gradient-to-br from-sun-50 to-white p-4 shadow-2xs dark:border-sun-800/50 dark:from-sun-950/40 dark:to-slate-900">
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Recomendados</p>
                    <p className="text-3xl font-extrabold text-sun-700 dark:text-sun-300">{v.postulantes.filter((p) => p.recomendacion === 'RECOMENDADA').length}</p>
                    <p className="text-xs text-slate-600 dark:text-slate-300">puntaje de 75 o más</p>
                  </div>
                </div>
              )}

              {/* Barra compacta de filtrado de postulantes */}
              <div className="flex flex-col gap-2 rounded-2xl border border-slate-200/90 bg-white p-2 shadow-2xs lg:flex-row lg:items-center dark:border-slate-800 dark:bg-slate-900/75">
                <div className="relative min-w-0 flex-1">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                  <input
                    type="text"
                    value={filtroTexto}
                    onChange={(e) => {
                      setFiltroTexto(e.target.value)
                      setPagina(1)
                    }}
                    placeholder="Filtrar postulante por nombre de archivo…"
                    aria-label="Filtrar postulantes"
                    className="h-9 w-full rounded-xl bg-slate-100/80 pr-8 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:ring-1 focus:ring-brand-500 focus:outline-none dark:bg-slate-800/70 dark:text-white dark:placeholder:text-slate-500 dark:focus:bg-slate-900"
                  />
                  {filtroTexto && (
                    <button
                      type="button"
                      onClick={() => {
                        setFiltroTexto('')
                        setPagina(1)
                      }}
                      aria-label="Borrar filtro"
                      className="absolute top-1/2 right-2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100/90 p-1 dark:bg-slate-800/80">
                  {(
                    [
                      { id: 'todos', label: 'Todos', count: conteosEstado.todos },
                      { id: 'analizado', label: 'Analizados', count: conteosEstado.analizado },
                      { id: 'pendiente', label: 'Por analizar', count: conteosEstado.pendiente },
                      { id: 'ilegible', label: 'Ilegibles', count: conteosEstado.ilegible },
                      { id: 'error', label: 'Error', count: conteosEstado.error },
                    ] as const
                  )
                    .filter((t) => t.id === 'todos' || t.count > 0)
                    .map((tab) => {
                      const active = filtroEstado === tab.id
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => {
                            setFiltroEstado(tab.id)
                            setPagina(1)
                          }}
                          className={`inline-flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold transition ${
                            active
                              ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-700 dark:text-white'
                              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                          }`}
                        >
                          <span>{tab.label}</span>
                          <span className="rounded-full bg-slate-200/80 px-1.5 text-[10px] font-bold text-slate-600 dark:bg-slate-600/70 dark:text-slate-200">
                            {tab.count}
                          </span>
                        </button>
                      )
                    })}
                </div>
                <select
                  value={orden}
                  onChange={(e) => {
                    setOrden(e.target.value as 'subida' | 'puntaje')
                    setPagina(1)
                  }}
                  aria-label="Ordenar postulantes"
                  className="h-9 rounded-xl bg-slate-100/80 px-2.5 text-xs font-semibold text-slate-700 focus:ring-1 focus:ring-brand-500 focus:outline-none dark:bg-slate-800/70 dark:text-slate-200"
                >
                  <option value="puntaje">Orden: mayor puntaje primero</option>
                  <option value="subida">Orden: más antiguos primero</option>
                </select>
              </div>

              {postulantesFiltrados.length === 0 ? (
                <Notice kind="info">Ningún archivo coincide con el filtro actual.</Notice>
              ) : (
              <>
                <ul ref={listaRef} className="scroll-mt-4 divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xs dark:divide-slate-800/90 dark:border-slate-800 dark:bg-slate-900/90">
                  {enPagina.map((cv) => (
                    <li
                      key={cv.id}
                      className={`group flex items-center gap-3.5 border-l-4 px-4 py-3 text-sm transition hover:bg-brand-50/60 dark:hover:bg-slate-800/40 ${acentoFila(cv)}`}
                    >
                      {orden === 'puntaje' && (
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${
                            posicion.get(cv.id) === 1
                              ? 'bg-gradient-to-br from-sun-300 to-sun-500 text-sun-950 shadow-sm'
                              : posicion.get(cv.id) === 2
                                ? 'bg-gradient-to-br from-slate-200 to-slate-400 text-slate-900'
                                : posicion.get(cv.id) === 3
                                  ? 'bg-gradient-to-br from-orange-300 to-orange-600 text-white'
                                  : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                          }`}
                          title={posicion.has(cv.id) ? `Puesto ${posicion.get(cv.id)} por puntaje` : 'Sin puntaje'}
                        >
                          {posicion.get(cv.id) ?? '–'}
                        </span>
                      )}
                      <FileIcon mime={cv.mime} name={cv.nombre_archivo} />
                      <button
                        type="button"
                        onClick={() => setPreview(cv)}
                        className="min-w-0 flex-1 truncate text-left font-semibold text-slate-800 transition group-hover:text-brand-600 dark:text-slate-100 dark:group-hover:text-brand-300"
                      >
                        {cv.nombre_archivo}
                      </button>
                      <span className={`hidden w-24 shrink-0 justify-center rounded-md px-2.5 py-0.5 text-xs font-bold sm:inline-flex ${ESTADO_CV[cv.estado]}`}>{ESTADO_LABEL[cv.estado]}</span>
                      {cv.recomendacion ? (
                        <span className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md px-2.5 py-0.5 text-xs font-bold sm:w-44 ${RECOMENDACION[cv.recomendacion].cls}`}>
                          {cv.puntaje !== null && <span className="text-sm">{cv.puntaje}</span>}
                          {RECOMENDACION[cv.recomendacion].label}
                        </span>
                      ) : (
                        <span className="hidden w-44 shrink-0 sm:block" aria-hidden="true" />
                      )}
                      {canAnalyze && (cv.estado === 'pendiente' || cv.estado === 'error') && (
                        <button type="button" className={btnPrimary} disabled={analyzing !== null || !!queue} onClick={() => void analyzeSingle(cv, false)} aria-label={`Analizar ${cv.nombre_archivo}`}>
                          <Play className="h-4 w-4" aria-hidden="true" />
                          <span className="hidden sm:inline">{analyzing === cv.id ? 'Analizando…' : 'Analizar'}</span>
                        </button>
                      )}
                      {(cv.estado === 'analizado' || cv.estado === 'ilegible') && (
                        <button type="button" className={btnSoft} onClick={() => setResult(cv)} aria-label={`Resultado de ${cv.nombre_archivo}`} title="Ver resultado del análisis">
                          <BarChart3 className="h-4 w-4" aria-hidden="true" />
                          <span className="hidden sm:inline">Resultado</span>
                        </button>
                      )}
                      {canAnalyze && v.requisitos && (cv.estado === 'analizado' || cv.estado === 'ilegible') && (
                        <button
                          type="button"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 disabled:opacity-50 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                          disabled={analyzing !== null || !!queue}
                          onClick={() => reanalyze(cv)}
                          aria-label={`Reanalizar ${cv.nombre_archivo}`}
                          title="Reanalizar"
                        >
                          <RotateCcw className="h-4 w-4" aria-hidden="true" />
                        </button>
                      )}
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          className={btnGhost}
                          onClick={() => setPreview(cv)}
                          aria-label={`Ver ${cv.nombre_archivo}`}
                          title="Vista previa"
                        >
                          <Eye className="h-4 w-4" aria-hidden="true" />
                          <span className="hidden sm:inline">Ver</span>
                        </button>
                        <a
                          href={`/api/postulantes/${cv.id}/archivo?download=1`}
                          aria-label={`Descargar ${cv.nombre_archivo}`}
                          title="Descargar archivo"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                        >
                          <Download className="h-4 w-4" aria-hidden="true" />
                        </a>
                        {canDelete && (
                          <button
                            type="button"
                            disabled={removing === cv.id}
                            onClick={() => void removeCv(cv)}
                            aria-label={`Eliminar ${cv.nombre_archivo}`}
                            title="Eliminar CV"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50 dark:text-slate-400 dark:hover:bg-rose-500/10 dark:hover:text-rose-300"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
                <Paginacion pagina={paginaActual} total={postulantesFiltrados.length} porPagina={porPagina} onCambio={irAPagina} />
              </>
              )}
            </>
          )}
        </section>
      </div>
      {editando && <EditarVacanteModal vacanteId={vacanteId} titulo={v.titulo} descripcion={v.descripcion} onSaved={refresh} onClose={() => setEditando(false)} />}
      {preview && <PreviewModal cv={preview} onClose={() => setPreview(null)} />}
      {result && <ResultadoModal cv={result} requisitos={v.requisitos} tituloVacante={v.titulo} onClose={() => setResult(null)} />}
    </div>
  )
}