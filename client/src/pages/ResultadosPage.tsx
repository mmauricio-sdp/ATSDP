import { useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, BarChart3, Code2, Copy, Download, Play, ScanSearch, Trophy, TriangleAlert, Users } from 'lucide-react'
import { api } from '../lib/api'
import { descargarCsv } from '../lib/csv'
import { RECOMENDACION } from '../lib/recomendacion'
import { useAnalisis } from '../lib/useAnalisis'
import { useModules } from '../lib/useModules'
import type { CandidatoResultado, Recomendacion, ResultadosVacante } from '../lib/types'
import { Notice, Spinner, btnOnDark, btnSun } from '../components/ui'
import CandidateCard from '../components/dashboard/CandidateCard'
import EntrevistaModal from '../components/dashboard/EntrevistaModal'
import Matriz from '../components/dashboard/Matriz'
import Paginacion from '../components/Paginacion'
import CvPreview from '../components/vacante/CvPreview'

type Filtro = 'todos' | Recomendacion

const TABS: { id: Filtro; label: string; punto: string }[] = [
  { id: 'todos', label: 'Todos', punto: 'bg-brand-500' },
  { id: 'RECOMENDADA', label: 'Recomendados', punto: 'bg-emerald-500' },
  { id: 'EN_RESERVA', label: 'Cumple en parte', punto: 'bg-amber-500' },
  { id: 'DESCARTADA', label: 'Descartados', punto: 'bg-rose-500' },
  { id: 'REVISAR_MANUAL', label: 'Revisar manual', punto: 'bg-violet-500' },
]

function Kpi({ titulo, children, Icon, tono, fondo }: { titulo: string; children: React.ReactNode; Icon: typeof Trophy; tono: string; fondo: string }) {
  return (
    <div className={`flex items-start justify-between rounded-2xl border p-5 shadow-2xs ${fondo}`}>
      <div className="min-w-0">
        <p className="text-sm font-medium text-slate-500 dark:text-slate-400">{titulo}</p>
        {children}
      </div>
      <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl shadow-sm ${tono}`}>
        <Icon className="h-6 w-6" aria-hidden="true" />
      </div>
    </div>
  )
}

export default function ResultadosPage() {
  const { moduleId = '', vacanteId = '' } = useParams()
  const { data: modules } = useModules()
  const puedeAnalizar = modules?.find((m) => m.id === moduleId)?.analizar ?? false
  const [vista, setVista] = useState<'visual' | 'json'>('visual')
  const [filtro, setFiltro] = useState<Filtro>('todos')
  const [verCv, setVerCv] = useState<CandidatoResultado | null>(null)
  const [preguntas, setPreguntas] = useState<CandidatoResultado | null>(null)
  const [copiado, setCopiado] = useState(false)
  const [pagina, setPagina] = useState(1)
  const listaRef = useRef<HTMLDivElement>(null)
  const { analyzing, queue, note, stop, reanalyze, analyzePending } = useAnalisis(vacanteId, moduleId)

  const q = useQuery({ queryKey: ['resultados', vacanteId], queryFn: () => api.get<ResultadosVacante>(`/vacantes/${vacanteId}/resultados`) })

  if (q.isLoading) return <Spinner />
  if (q.isError) {
    return (
      <div className="p-10">
        <Notice kind="error">{q.error.message}</Notice>
      </div>
    )
  }
  const d = q.data!
  const { resumen } = d
  const visibles = d.candidatos.filter((c) => filtro === 'todos' || c.recomendacion === filtro)
  const conteoTab = (id: Filtro) => (id === 'todos' ? d.candidatos.length : d.candidatos.filter((c) => c.recomendacion === id).length)
  const json = JSON.stringify(d, null, 2)
  const porPagina = 10
  const paginaActual = Math.min(pagina, Math.max(1, Math.ceil(visibles.length / porPagina)))
  const enPagina = visibles.slice((paginaActual - 1) * porPagina, paginaActual * porPagina)
  const irAPagina = (n: number) => {
    setPagina(n)
    listaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  function exportarCsv() {
    const reqs = d.requisitos?.requisitos ?? []
    const filas: (string | number | null)[][] = [
      ['Ranking', 'Nombre', 'Archivo', 'Puntaje', 'Recomendación', 'Teléfono', 'Email', 'Ubicación', 'Años de experiencia', 'Licencias', 'Excluyentes sin acreditar', ...reqs.map((r) => `${r.nombre} (${r.peso}%)`), 'Resumen'],
      ...visibles.map((c) => [
        c.ranking, c.nombre ?? '', c.archivo, c.puntaje, RECOMENDACION[c.recomendacion].label, c.telefono ?? '', c.email ?? '', c.ubicacion ?? '',
        c.experiencia_total_anios, c.licencias.map((l) => l.categoria).join(' / '), c.banderas_rojas.map((b) => b.nombre).join(' / '),
        ...reqs.map((r) => c.requisitos[r.id!]?.estado.replace('_', ' ') ?? ''), c.resumen,
      ]),
    ]
    descargarCsv(`ranking-${d.vacante.titulo.replace(/[^\p{L}\p{N}]+/gu, '-').slice(0, 40)}.csv`, filas)
  }

  return (
    <div className="custom-scrollbar h-full overflow-y-auto bg-gradient-to-b from-brand-100/70 via-slate-50 to-slate-50 px-6 pt-6 pb-24 md:p-10 dark:from-brand-950/70 dark:via-[#070b14] dark:to-[#070b14]">
      <div className="mx-auto max-w-6xl space-y-6">
        <Link to={`/m/${moduleId}/v/${vacanteId}`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 hover:text-brand-600 dark:text-brand-300">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Volver a la vacante
        </Link>

        <header className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-800 via-brand-700 to-brand-500 p-6 text-white shadow-lg shadow-brand-900/20 md:p-7 dark:from-brand-900 dark:via-brand-800 dark:to-brand-700">
          <div aria-hidden="true" className="pointer-events-none absolute -top-20 -right-10 h-60 w-60 rounded-full bg-sun-400/35 blur-3xl" />
          <div aria-hidden="true" className="pointer-events-none absolute -bottom-24 left-1/3 h-52 w-52 rounded-full bg-brand-300/25 blur-3xl" />
          <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0">
              <p className="mb-1 flex items-center gap-2 text-xs font-semibold tracking-wider text-sun-200 uppercase">
                <BarChart3 className="h-4 w-4" aria-hidden="true" /> Vacante evaluada · {d.vacante.modulo.nombre}
              </p>
              <h1 className="text-2xl font-extrabold text-white sm:text-3xl">{d.vacante.titulo}</h1>
              <p className="mt-1 text-sm text-white/80">
                {d.meta.analizados} CV analizados
                {d.meta.modelo && ` · modelo ${d.meta.modelo}`} · {(d.meta.tokens_in + d.meta.tokens_out).toLocaleString('es-PE')} tokens usados
              </p>
            </div>
            <div className="flex flex-col gap-2 sm:items-end">
              <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-700 dark:bg-slate-800">
                {([['visual', 'Vista visual', BarChart3], ['json', 'JSON', Code2]] as const).map(([id, label, Icon]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setVista(id)}
                    className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${vista === id ? 'bg-white text-brand-700 shadow-2xs dark:bg-slate-700 dark:text-white' : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'}`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" /> {label}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-2">
                {puedeAnalizar && d.pendientes.length > 0 && !queue && (
                  <button type="button" className={btnSun} disabled={analyzing !== null} onClick={() => void analyzePending(d.pendientes)}>
                    <Play className="h-4 w-4" aria-hidden="true" /> Analizar pendientes ({d.pendientes.length})
                  </button>
                )}
                {queue && (
                  <button type="button" className={btnOnDark} onClick={() => (stop.current = true)}>
                    Detener
                  </button>
                )}
                <button type="button" className={btnOnDark} disabled={visibles.length === 0} onClick={exportarCsv}>
                  <Download className="h-4 w-4" aria-hidden="true" /> Exportar CSV
                </button>
              </div>
            </div>
          </div>
        </header>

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
        {note && <Notice kind={note.kind}>{note.text}</Notice>}

        {d.candidatos.length === 0 ? (
          <div className="rounded-2xl border border-slate-200/90 bg-white px-6 py-12 text-center shadow-2xs dark:border-slate-800 dark:bg-slate-900/90">
            <ScanSearch className="mx-auto h-9 w-9 text-slate-300 dark:text-slate-600" aria-hidden="true" />
            <p className="mt-3 text-sm font-semibold text-slate-700 dark:text-slate-200">Todavía no hay CV analizados en esta vacante</p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {d.pendientes.length > 0 ? `Hay ${d.pendientes.length} CV por analizar: pulsa "Analizar pendientes".` : 'Sube CV desde la pantalla de la vacante y analízalos.'}
            </p>
          </div>
        ) : vista === 'json' ? (
          <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 shadow-lg">
            <div className="flex items-center justify-between border-b border-slate-800 bg-slate-950 px-6 py-4">
              <span className="font-mono text-xs text-slate-400">resultados_vacante_{d.vacante.id}.json</span>
              <button
                type="button"
                className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-brand-500"
                onClick={() => {
                  void navigator.clipboard.writeText(json).then(() => setCopiado(true))
                }}
              >
                <Copy className="h-3.5 w-3.5" aria-hidden="true" /> {copiado ? 'Copiado' : 'Copiar JSON'}
              </button>
            </div>
            <pre className="max-h-[75vh] overflow-auto p-6 font-mono text-xs leading-relaxed text-emerald-400 sm:text-sm">{json}</pre>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              <Kpi titulo="Mejor candidato" Icon={Trophy} fondo="border-emerald-200 bg-gradient-to-br from-emerald-50 to-white dark:border-emerald-900/50 dark:from-emerald-950/40 dark:to-slate-900" tono="bg-emerald-500 text-white dark:bg-emerald-500/80">
                {resumen.mejor ? (
                  <>
                    <h3 className="mt-1 text-xl leading-snug font-bold break-words text-slate-900 dark:text-white">{resumen.mejor.nombre}</h3>
                    <span className={`mt-2 inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${RECOMENDACION[resumen.mejor.recomendacion].cls}`}>
                      {resumen.mejor.puntaje}% · {RECOMENDACION[resumen.mejor.recomendacion].label}
                    </span>
                  </>
                ) : (
                  <p className="mt-1 text-sm text-slate-500">Sin CV legibles todavía</p>
                )}
              </Kpi>
              <Kpi titulo={`Promedio del grupo (${d.candidatos.length - resumen.conteos.REVISAR_MANUAL} CV)`} Icon={Users} fondo="border-brand-200 bg-gradient-to-br from-brand-50 to-white dark:border-brand-800/60 dark:from-brand-950/50 dark:to-slate-900" tono="bg-brand-600 text-white dark:bg-brand-500/80">
                <h3 className="mt-1 text-xl font-bold text-slate-900 dark:text-white">{resumen.promedio === null ? '—' : `${resumen.promedio}%`}</h3>
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                  {resumen.conteos.RECOMENDADA} recomendados · {resumen.conteos.EN_RESERVA} cumplen en parte · {resumen.conteos.DESCARTADA} descartados
                  {resumen.conteos.REVISAR_MANUAL > 0 && ` · ${resumen.conteos.REVISAR_MANUAL} por revisar`}
                </p>
              </Kpi>
              <Kpi titulo="Brechas frecuentes" Icon={TriangleAlert} fondo="border-sun-200/60 bg-gradient-to-br from-sun-50/50 to-white dark:border-sun-800/40 dark:from-sun-950/25 dark:to-slate-900" tono="bg-sun-100 text-sun-700 shadow-none ring-1 ring-sun-200/70 dark:bg-sun-500/15 dark:text-sun-300 dark:ring-sun-400/25">
                {resumen.brechas_frecuentes.length === 0 ? (
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Sin brechas comunes</p>
                ) : (
                  <>
                    <h3 className="mt-1 text-base leading-snug font-semibold text-slate-800 dark:text-slate-100">{resumen.brechas_frecuentes.map((b) => b.nombre).join(' · ')}</h3>
                    <p className="mt-2 text-xs font-medium text-sun-700 dark:text-sun-300">
                      {resumen.brechas_frecuentes[0]!.porcentaje}% no acredita «{resumen.brechas_frecuentes[0]!.nombre}»
                    </p>
                  </>
                )}
              </Kpi>
            </div>

            <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100/90 p-1 dark:bg-slate-800/80">
              {TABS.filter((t) => t.id === 'todos' || conteoTab(t.id) > 0).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setFiltro(t.id)
                    setPagina(1)
                  }}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition ${filtro === t.id ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-700 dark:text-white' : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'}`}
                >
                  <span className={`h-2 w-2 rounded-full ${t.punto}`} aria-hidden="true" />
                  {t.label}
                  <span className="rounded-full bg-slate-200/80 px-1.5 text-[10px] font-bold text-slate-600 dark:bg-slate-600/70 dark:text-slate-200">{conteoTab(t.id)}</span>
                </button>
              ))}
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400">
              Recomendada: 75 puntos o más · Cumple en parte: de 50 a 74 (cumple algunos requisitos, no todos) · Descartada: menos de 50. La decisión final es tuya.
            </p>

            <div ref={listaRef} className="scroll-mt-4 space-y-6">
              {enPagina.map((c) => (
                <CandidateCard
                  key={c.id}
                  cand={c}
                  tituloVacante={d.vacante.titulo}
                  puedeAnalizar={puedeAnalizar}
                  ocupado={analyzing === c.id}
                  onVer={() => setVerCv(c)}
                  onPreguntas={() => setPreguntas(c)}
                  onReanalizar={() => reanalyze({ id: c.id, nombre_archivo: c.archivo })}
                />
              ))}
            </div>

            <Paginacion pagina={paginaActual} total={visibles.length} porPagina={porPagina} onCambio={irAPagina} />

            {d.requisitos && <Matriz requisitos={d.requisitos} candidatos={enPagina} nota={visibles.length > porPagina ? 'Muestra los candidatos de la página actual.' : undefined} />}
          </>
        )}
      </div>
      {verCv && <CvPreview cv={verCv} onClose={() => setVerCv(null)} />}
      {preguntas && <EntrevistaModal cand={preguntas} onClose={() => setPreguntas(null)} />}
    </div>
  )
}
