import { AlertTriangle, Briefcase, ClipboardList, Eye, Flag, Mail, MapPin, RotateCcw, ThumbsUp } from 'lucide-react'
import { CATEGORIAS, RECOMENDACION } from '../../lib/recomendacion'
import type { CandidatoResultado } from '../../lib/types'
import { btnGhost } from '../ui'

const TONO = {
  RECOMENDADA: { ring: 'stroke-emerald-500', texto: 'text-emerald-700 dark:text-emerald-300', card: 'border-t-4 border-emerald-200 border-t-emerald-500 shadow-emerald-100/60 dark:border-emerald-900/50 dark:border-t-emerald-500' },
  EN_RESERVA: { ring: 'stroke-amber-500', texto: 'text-amber-700 dark:text-amber-300', card: 'border-t-4 border-slate-200 border-t-amber-500 dark:border-slate-800 dark:border-t-amber-500' },
  DESCARTADA: { ring: 'stroke-rose-500', texto: 'text-rose-700 dark:text-rose-300', card: 'border-t-4 border-slate-200 border-t-rose-500 dark:border-slate-800 dark:border-t-rose-500' },
  REVISAR_MANUAL: { ring: 'stroke-violet-500', texto: 'text-violet-700 dark:text-violet-300', card: 'border-t-4 border-violet-200 border-t-violet-500 dark:border-violet-900/50 dark:border-t-violet-500' },
} as const

// Puesto en el ranking: oro, plata y bronce para el podio.
const PODIO: Record<number, string> = {
  1: 'bg-gradient-to-br from-sun-300 to-sun-500 text-sun-950 shadow-md shadow-sun-500/30',
  2: 'bg-gradient-to-br from-slate-200 to-slate-400 text-slate-900 shadow-md shadow-slate-400/30',
  3: 'bg-gradient-to-br from-orange-300 to-orange-600 text-white shadow-md shadow-orange-500/30',
}

// Puntaje como anillo: se llena según el porcentaje.
function ScoreRing({ valor, ring, texto }: { valor: number | null; ring: string; texto: string }) {
  const r = 30
  const c = 2 * Math.PI * r
  return (
    <div className="relative h-[76px] w-[76px] shrink-0">
      <svg viewBox="0 0 72 72" className="h-full w-full -rotate-90" aria-hidden="true">
        <circle cx="36" cy="36" r={r} fill="none" strokeWidth="7" className="stroke-slate-200 dark:stroke-slate-700" />
        {valor !== null && (
          <circle cx="36" cy="36" r={r} fill="none" strokeWidth="7" strokeLinecap="round" className={ring} strokeDasharray={c} strokeDashoffset={c * (1 - valor / 100)} />
        )}
      </svg>
      <span className={`absolute inset-0 flex items-center justify-center text-lg font-extrabold ${texto}`}>{valor === null ? '—' : `${valor}%`}</span>
    </div>
  )
}

function Barra({ label, valor }: { label: string; valor: number }) {
  const color = valor >= 80 ? 'bg-emerald-500' : valor >= 60 ? 'bg-amber-500' : 'bg-rose-500'
  return (
    <div>
      <div className="mb-1 flex justify-between text-xs font-medium">
        <span className="text-slate-600 dark:text-slate-300">{label}</span>
        <span className="font-bold text-slate-800 dark:text-slate-100">{valor}%</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
        <div className={`h-2 rounded-full transition-all duration-500 ${color}`} style={{ width: `${valor}%` }} />
      </div>
    </div>
  )
}

const Items = ({ items }: { items: string[] }) =>
  items.length === 0 ? (
    <p className="text-xs text-slate-500 dark:text-slate-400">—</p>
  ) : (
    <ul className="list-disc space-y-1.5 pl-4 text-xs text-slate-600 dark:text-slate-300">
      {items.map((t) => (
        <li key={t}>{t}</li>
      ))}
    </ul>
  )

interface Props {
  cand: CandidatoResultado
  tituloVacante: string
  puedeAnalizar: boolean
  ocupado: boolean
  onVer: () => void
  onPreguntas: () => void
  onReanalizar: () => void
}

export default function CandidateCard({ cand, tituloVacante, puedeAnalizar, ocupado, onVer, onPreguntas, onReanalizar }: Props) {
  const tono = TONO[cand.recomendacion]
  const etiqueta = RECOMENDACION[cand.recomendacion]
  const nombre = cand.nombre ?? 'Nombre no visible'
  const mailto = cand.email
    ? `mailto:${cand.email}?subject=${encodeURIComponent(`Postulación: ${tituloVacante}`)}&body=${encodeURIComponent(`Hola${cand.nombre ? ` ${cand.nombre}` : ''},\n\nRecibimos tu CV para la vacante "${tituloVacante}", pero no pudimos leerlo bien. ¿Puedes enviarnos una foto o un PDF más claro?\n\nGracias.`)}`
    : null
  const categorias = CATEGORIAS.filter((c) => cand.desglose[c.value] !== undefined)

  return (
    <article className={`rounded-2xl border bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg dark:bg-slate-900/90 ${tono.card}`}>
      <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-5 md:flex-row md:items-center dark:border-slate-800">
        <div className="flex items-start gap-4 sm:items-center">
          <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-extrabold ${(cand.ranking && PODIO[cand.ranking]) || 'bg-slate-800 text-white dark:bg-slate-700'}`}>
            {cand.ranking ? `#${cand.ranking}` : <AlertTriangle className="h-4 w-4" aria-hidden="true" />}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h3 className="text-xl font-bold text-slate-900 dark:text-white">{nombre}</h3>
              <span className={`rounded-full px-3 py-1 text-xs font-bold ${etiqueta.cls}`}>{etiqueta.label}</span>
            </div>
            <p className="mt-0.5 text-sm font-medium text-slate-600 dark:text-slate-300">{cand.rol_actual ?? 'Rol no indicado'}</p>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
              {cand.ubicacion && (
                <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" aria-hidden="true" />{cand.ubicacion}</span>
              )}
              {cand.experiencia_total_anios !== null && (
                <span className="inline-flex items-center gap-1"><Briefcase className="h-3 w-3" aria-hidden="true" />{cand.experiencia_total_anios} años exp.</span>
              )}
              <span className="font-mono">{cand.archivo}</span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-4 self-end md:self-center">
          <div className="text-right">
            <span className="block text-xs font-semibold tracking-wider text-slate-400 uppercase">Puntaje</span>
            <span className="text-xs text-slate-500 dark:text-slate-400">Calculado por el sistema</span>
          </div>
          <ScoreRing valor={cand.puntaje} ring={tono.ring} texto={tono.texto} />
        </div>
      </div>

      {cand.ilegible ? (
        <div className="pt-5">
          <div className="flex items-start gap-3 rounded-xl border border-violet-200 bg-violet-50 p-4 text-sm text-violet-900 dark:border-violet-900/60 dark:bg-violet-950/40 dark:text-violet-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-bold">Documento ilegible: revísalo a mano</p>
              <p className="mt-0.5">{cand.motivo_ilegible ?? 'No se pudo leer el documento.'} No cuenta en el promedio ni se descarta.</p>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 pt-5 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-5">
            <div>
              <h4 className="mb-3 text-xs font-bold tracking-wider text-slate-400 uppercase">Desglose por categoría</h4>
              <div className="space-y-3">
                {categorias.map((c) => (
                  <Barra key={c.value} label={c.label} valor={cand.desglose[c.value]!} />
                ))}
              </div>
            </div>
            <div>
              <h4 className="mb-2 text-xs font-bold tracking-wider text-slate-400 uppercase">Palabras clave</h4>
              <div className="flex flex-wrap gap-1.5">
                {cand.keywords_encontradas.map((k) => (
                  <span key={`ok-${k}`} className="rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-500/10 dark:text-emerald-300">
                    ✓ {k}
                  </span>
                ))}
                {cand.keywords_faltantes.map((k) => (
                  <span key={`no-${k}`} className="rounded-md border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-500/10 dark:text-rose-300">
                    ✗ {k}
                  </span>
                ))}
                {cand.keywords_encontradas.length + cand.keywords_faltantes.length === 0 && <span className="text-xs text-slate-500">—</span>}
              </div>
            </div>
            {(cand.licencias.length > 0 || cand.vehiculos_maquinaria.length > 0 || cand.certificaciones.length > 0) && (
              <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
                {cand.licencias.length > 0 && (
                  <p>
                    <strong className="text-slate-800 dark:text-slate-100">Licencias:</strong> {cand.licencias.map((l) => `${l.categoria}${l.vigencia ? ` (${l.vigencia})` : ''}`).join(', ')}
                  </p>
                )}
                {cand.vehiculos_maquinaria.length > 0 && (
                  <p>
                    <strong className="text-slate-800 dark:text-slate-100">Vehículos / maquinaria:</strong> {cand.vehiculos_maquinaria.join(', ')}
                  </p>
                )}
                {cand.certificaciones.length > 0 && (
                  <p>
                    <strong className="text-slate-800 dark:text-slate-100">Certificaciones:</strong> {cand.certificaciones.join(', ')}
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-col justify-between rounded-xl border border-brand-100 bg-gradient-to-br from-brand-50/80 to-white p-4 lg:col-span-7 dark:border-slate-800 dark:from-slate-800/60 dark:to-slate-900">
            <div className="space-y-3">
              <p className="text-xs font-bold tracking-wider text-brand-700 uppercase dark:text-brand-300">Veredicto de la IA</p>
              <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-200">{cand.resumen || 'Sin resumen.'}</p>
              {cand.banderas_rojas.length > 0 && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
                  <p className="flex items-center gap-1.5 font-bold">
                    <Flag className="h-3.5 w-3.5" aria-hidden="true" /> Excluyentes sin acreditar
                  </p>
                  <p className="mt-0.5">{cand.banderas_rojas.map((b) => b.nombre).join(' · ')}</p>
                </div>
              )}
              <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
                <div className="rounded-lg border border-slate-200/60 bg-white p-3 dark:border-slate-700 dark:bg-slate-900">
                  <span className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                    <ThumbsUp className="h-3.5 w-3.5" aria-hidden="true" /> Puntos fuertes
                  </span>
                  <Items items={cand.pros} />
                </div>
                <div className="rounded-lg border border-slate-200/60 bg-white p-3 dark:border-slate-700 dark:bg-slate-900">
                  <span className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-rose-700 dark:text-rose-300">
                    <Flag className="h-3.5 w-3.5" aria-hidden="true" /> Brechas
                  </span>
                  <Items items={cand.contras} />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="mt-4 flex flex-wrap justify-end gap-2 border-t border-slate-200/80 pt-3 dark:border-slate-800">
        <button type="button" className={btnGhost} onClick={onVer}>
          <Eye className="h-4 w-4" aria-hidden="true" /> Ver CV
        </button>
        {cand.ilegible && mailto && (
          <a className={btnGhost} href={mailto}>
            <Mail className="h-4 w-4" aria-hidden="true" /> Pedir nueva foto
          </a>
        )}
        {!cand.ilegible && (
          <button type="button" className={btnGhost} onClick={onPreguntas}>
            <ClipboardList className="h-4 w-4" aria-hidden="true" /> Preguntas de entrevista ({cand.preguntas_entrevista.length})
          </button>
        )}
        {puedeAnalizar && (
          <button type="button" className={btnGhost} disabled={ocupado} onClick={onReanalizar}>
            <RotateCcw className="h-4 w-4" aria-hidden="true" /> {ocupado ? 'Analizando…' : 'Reanalizar'}
          </button>
        )}
      </div>
    </article>
  )
}
