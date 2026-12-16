import { useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { AlertTriangle, CheckCircle2, CircleDashed, Copy, HelpCircle, Mail, XCircle, type LucideIcon } from 'lucide-react'
import { api } from '../../lib/api'
import { CATEGORIAS, ESTADO_REQ, RECOMENDACION } from '../../lib/recomendacion'
import type { AnalisisCv, EstadoRequisito, Postulante, Requisitos } from '../../lib/types'
import { Modal, Notice, Spinner, btnGhost, btnPrimary } from '../ui'

function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="mb-2 text-xs font-bold tracking-wider text-slate-600 uppercase dark:text-slate-300">{titulo}</h3>
      {children}
    </section>
  )
}

const ICONO_REQ: Record<EstadoRequisito, { icono: LucideIcon; pill: string }> = {
  cumple: { icono: CheckCircle2, pill: 'bg-emerald-50 ring-emerald-600/20 dark:bg-emerald-500/10 dark:ring-emerald-400/25' },
  parcial: { icono: CircleDashed, pill: 'bg-sun-50 ring-sun-600/20 dark:bg-sun-500/10 dark:ring-sun-400/25' },
  no_cumple: { icono: XCircle, pill: 'bg-rose-50 ring-rose-600/20 dark:bg-rose-500/10 dark:ring-rose-400/25' },
  sin_evidencia: { icono: HelpCircle, pill: 'bg-slate-100 ring-slate-500/20 dark:bg-slate-800 dark:ring-slate-400/25' },
}

const RESUMEN_LARGO = 240

const Chips = ({ items, cls }: { items: string[]; cls: string }) =>
  items.length === 0 ? (
    <p className="text-sm text-slate-500 dark:text-slate-400">—</p>
  ) : (
    <div className="flex flex-wrap gap-1.5">
      {items.map((k) => (
        <span key={k} className={`rounded-md px-2 py-0.5 text-xs font-medium ${cls}`}>
          {k}
        </span>
      ))}
    </div>
  )

const Lista = ({ items }: { items: string[] }) =>
  items.length === 0 ? (
    <p className="text-sm text-slate-500 dark:text-slate-400">—</p>
  ) : (
    <ul className="list-disc space-y-0.5 pl-5 text-sm text-slate-700 dark:text-slate-200">
      {items.map((t) => (
        <li key={t}>{t}</li>
      ))}
    </ul>
  )

export default function ResultadoModal({ cv, requisitos, tituloVacante, onClose }: { cv: Postulante; requisitos: Requisitos | null; tituloVacante: string; onClose: () => void }) {
  const q = useQuery({ queryKey: ['analisis', cv.id], queryFn: () => api.get<AnalisisCv>(`/postulantes/${cv.id}/analisis`) })
  const [copiado, setCopiado] = useState(false)
  const [resumenAbierto, setResumenAbierto] = useState(false)
  const a = q.data?.analisis
  const r = a?.resultado

  const mailto = r?.candidato.email
    ? `mailto:${r.candidato.email}?subject=${encodeURIComponent(`Postulación: ${tituloVacante}`)}&body=${encodeURIComponent(
        `Hola${r.candidato.nombre ? ` ${r.candidato.nombre}` : ''},\n\nRecibimos tu CV para la vacante "${tituloVacante}", pero no pudimos leerlo bien. ¿Puedes enviarnos una foto o un PDF más claro?\n\nGracias.`
      )}`
    : null

  return (
    <Modal title={cv.nombre_archivo} onClose={onClose} wide>
      {q.isLoading && <Spinner />}
      {q.isError && <Notice kind="error">{q.error.message}</Notice>}
      {q.data && !a && <Notice kind="info">Este CV todavía no tiene análisis.</Notice>}
      {a && r && (
        <div className="space-y-6">
          <div className="flex items-start gap-4">
            <div className="flex shrink-0 flex-col items-center gap-1.5">
              <span className="text-4xl leading-none font-extrabold text-slate-900 dark:text-white">{a.puntaje ?? '—'}</span>
              <span className={`rounded-md px-2.5 py-1 text-xs font-bold whitespace-nowrap ${RECOMENDACION[a.recomendacion].cls}`}>{RECOMENDACION[a.recomendacion].label}</span>
            </div>
            <div className="min-w-0 flex-1 border-l border-slate-200 pl-4 dark:border-slate-700">
              <p className="text-base font-semibold text-slate-900 dark:text-white">{r.candidato.nombre ?? 'Nombre no visible'}</p>
              {r.candidato.rol_actual && <p className="mt-0.5 line-clamp-2 text-sm text-slate-700 dark:text-slate-200">{r.candidato.rol_actual}</p>}
              <p className="mt-1 text-xs break-words text-slate-600 dark:text-slate-300">
                {[r.candidato.ubicacion, r.candidato.telefono, r.candidato.email].filter(Boolean).join(' · ') || (r.candidato.rol_actual ? '' : 'Sin datos de contacto')}
              </p>
            </div>
          </div>

          {r.documento_ilegible && (
            <Notice kind="info">
              <strong>Documento ilegible:</strong> {r.motivo_ilegible} No se puntúa ni se descarta; revísalo a mano.
              {mailto && (
                <a className={`${btnGhost} mt-2 ml-0 flex w-fit`} href={mailto}>
                  <Mail className="h-4 w-4" aria-hidden="true" /> Pedir nueva foto
                </a>
              )}
            </Notice>
          )}

          {r.calculo.banderas_rojas.length > 0 && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
              <p className="flex items-center gap-1.5 font-bold">
                <AlertTriangle className="h-4 w-4" aria-hidden="true" /> Requisitos excluyentes sin cumplir
              </p>
              <ul className="mt-1 list-disc pl-5">
                {r.calculo.banderas_rojas.map((b) => (
                  <li key={b.id}>
                    {b.nombre} — {ESTADO_REQ[b.estado].label}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {r.resumen && (
            <Seccion titulo="Resumen">
              <p className={`text-sm leading-relaxed text-slate-700 dark:text-slate-200 ${!resumenAbierto && r.resumen.length > RESUMEN_LARGO ? 'line-clamp-3' : ''}`}>{r.resumen}</p>
              {r.resumen.length > RESUMEN_LARGO && (
                <button
                  type="button"
                  aria-expanded={resumenAbierto}
                  className="mt-1 text-xs font-semibold text-brand-700 hover:underline dark:text-brand-300"
                  onClick={() => setResumenAbierto((v) => !v)}
                >
                  {resumenAbierto ? 'Ver menos' : 'Ver más'}
                </button>
              )}
            </Seccion>
          )}

          {!r.documento_ilegible && (
            <>
              <Seccion titulo="Desglose por categoría">
                <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
                  {Object.entries(r.calculo.desglose).map(([k, v]) => (
                    <div key={k}>
                      <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                        <span>{CATEGORIAS.find((c) => c.value === k)?.label ?? k}</span>
                        <span>{v}%</span>
                      </div>
                      <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                        <div className="h-full rounded-full bg-brand-600" style={{ width: `${v}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </Seccion>

              <Seccion titulo="Requisitos">
                <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 text-sm dark:divide-slate-800 dark:border-slate-700">
                  {r.requisitos.map((x) => {
                    const def = requisitos?.requisitos.find((q) => q.id === x.id)
                    const { icono: Icono, pill } = ICONO_REQ[x.estado]
                    return (
                      <li key={x.id} className="space-y-1.5 px-4 py-3">
                        <div className="flex items-start gap-3">
                          <p className="min-w-0 flex-1 font-semibold text-slate-900 dark:text-white">
                            {def?.nombre ?? x.id}
                            {def?.excluyente && <span className="ml-2 rounded bg-rose-100 px-1.5 py-0.5 align-middle text-[11px] font-bold text-rose-800 dark:bg-rose-500/15 dark:text-rose-300">Excluyente</span>}
                          </p>
                          <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold ring-1 ring-inset ${pill} ${ESTADO_REQ[x.estado].cls}`}>
                            <Icono className="h-3.5 w-3.5" aria-hidden="true" /> {ESTADO_REQ[x.estado].label}
                          </span>
                        </div>
                        {x.detalle && <p className="leading-relaxed text-slate-700 dark:text-slate-200">{x.detalle}</p>}
                        {x.evidencia && <p className="border-l-2 border-slate-300 pl-2.5 text-xs leading-relaxed text-slate-600 dark:border-slate-600 dark:text-slate-300">“{x.evidencia}”</p>}
                      </li>
                    )
                  })}
                </ul>
              </Seccion>

              <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
                <Seccion titulo="Licencias">
                  <Lista items={r.licencias.map((l) => `${l.categoria}${l.vigencia ? ` (vigencia: ${l.vigencia})` : ''}`)} />
                </Seccion>
                <Seccion titulo="Vehículos / maquinaria">
                  <Lista items={r.vehiculos_maquinaria} />
                </Seccion>
                <Seccion titulo="Certificaciones">
                  <Lista items={r.certificaciones} />
                </Seccion>
                <Seccion titulo="Experiencia total">
                  <p className="text-sm text-slate-700 dark:text-slate-200">{r.candidato.experiencia_total_anios === null ? '—' : `${r.candidato.experiencia_total_anios} años`}</p>
                </Seccion>
                <Seccion titulo="Fortalezas">
                  <Lista items={r.pros} />
                </Seccion>
                <Seccion titulo="Puntos débiles">
                  <Lista items={r.contras} />
                </Seccion>
                <Seccion titulo="Palabras clave encontradas">
                  <Chips items={r.keywords_encontradas} cls="bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300" />
                </Seccion>
                <Seccion titulo="Palabras clave faltantes">
                  <Chips items={r.keywords_faltantes} cls="bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200" />
                </Seccion>
              </div>

              {r.preguntas_entrevista.length > 0 && (
                <Seccion titulo="Preguntas para la entrevista">
                  <ul className="space-y-1.5 text-sm text-slate-700 dark:text-slate-200">
                    {r.preguntas_entrevista.map((p) => (
                      <li key={p.pregunta}>
                        <strong>{p.tema}:</strong> {p.pregunta}
                      </li>
                    ))}
                  </ul>
                </Seccion>
              )}
            </>
          )}

          <details className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
            <summary className="cursor-pointer text-sm font-semibold text-slate-800 dark:text-slate-100">JSON recibido</summary>
            <button
              type="button"
              className={`${btnGhost} my-2`}
              onClick={() => {
                void navigator.clipboard.writeText(JSON.stringify(r, null, 2)).then(() => setCopiado(true))
              }}
            >
              <Copy className="h-4 w-4" aria-hidden="true" /> {copiado ? 'Copiado' : 'Copiar'}
            </button>
            <pre className="max-h-72 overflow-auto rounded-lg bg-slate-100 p-3 text-xs text-slate-800 dark:bg-slate-950 dark:text-slate-200">{JSON.stringify(r, null, 2)}</pre>
          </details>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Modelo {a.modelo} · {a.tokens_in} tokens de entrada · {a.tokens_out} de salida · {a.creado_en}
          </p>
        </div>
      )}
      <div className="mt-4 flex justify-end">
        <button type="button" className={btnPrimary} onClick={onClose}>
          Cerrar
        </button>
      </div>
    </Modal>
  )
}
