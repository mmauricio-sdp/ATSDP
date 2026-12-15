import { CircleCheck, CircleHelp, CircleX, TriangleAlert, Table2 } from 'lucide-react'
import { CATEGORIAS } from '../../lib/recomendacion'
import type { CandidatoResultado, EstadoRequisito, Requisitos } from '../../lib/types'

const ICONO: Record<EstadoRequisito, { Icon: typeof CircleCheck; cls: string; bg: string; label: string }> = {
  cumple: { Icon: CircleCheck, cls: 'text-emerald-800 dark:text-emerald-200', bg: 'bg-emerald-50 dark:bg-emerald-500/10', label: 'Cumple' },
  parcial: { Icon: TriangleAlert, cls: 'text-amber-800 dark:text-amber-200', bg: 'bg-amber-50 dark:bg-amber-500/10', label: 'Parcial' },
  no_cumple: { Icon: CircleX, cls: 'text-rose-800 dark:text-rose-200', bg: 'bg-rose-50 dark:bg-rose-500/10', label: 'No cumple' },
  sin_evidencia: { Icon: CircleHelp, cls: 'text-slate-600 dark:text-slate-300', bg: 'bg-slate-100 dark:bg-slate-800/60', label: 'Sin evidencia' },
}

// Cruce directo entre los requisitos de la vacante y la evidencia encontrada en cada CV (los ilegibles no entran).
export default function Matriz({ requisitos, candidatos, nota }: { requisitos: Requisitos; candidatos: CandidatoResultado[]; nota?: string }) {
  const lista = candidatos.filter((c) => !c.ilegible)
  if (lista.length === 0) return null
  return (
    <section className="overflow-hidden rounded-2xl border border-t-4 border-slate-200/90 border-t-brand-500 bg-white shadow-sm dark:border-slate-800 dark:border-t-brand-500 dark:bg-slate-900/90">
      <div className="border-b border-slate-200 p-6 dark:border-slate-800">
        <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-white">
          <Table2 className="h-5 w-5 text-brand-600 dark:text-brand-300" aria-hidden="true" /> Matriz comparativa de requisitos
        </h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Cruce entre los criterios de la vacante y la evidencia que aparece en cada CV. {nota}</p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-slate-200 bg-gradient-to-r from-brand-50 to-sun-50 text-xs font-semibold tracking-wider text-slate-500 uppercase dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
              <th className="sticky left-0 z-10 min-w-56 bg-slate-50 px-6 py-4 dark:bg-slate-800">Requisito</th>
              <th className="px-4 py-4 text-center">Peso</th>
              {lista.map((c) => (
                <th key={c.id} className="min-w-44 px-4 py-4">
                  <span className="block normal-case">{c.nombre ?? c.archivo}</span>
                  <span className="text-slate-400">{c.puntaje}%</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 text-sm dark:divide-slate-800">
            {requisitos.requisitos.map((r) => (
              <tr key={r.id} className="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/30">
                <td className="sticky left-0 z-10 bg-white px-6 py-3.5 font-medium text-slate-800 dark:bg-slate-900 dark:text-slate-100">
                  {r.nombre}
                  <span className="mt-0.5 block text-xs font-normal text-slate-500 dark:text-slate-400">
                    {CATEGORIAS.find((c) => c.value === r.categoria)?.label}
                    {r.excluyente && <strong className="ml-2 text-rose-700 dark:text-rose-300">Excluyente</strong>}
                  </span>
                </td>
                <td className="px-4 py-3.5 text-center">
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">{r.peso}</span>
                </td>
                {lista.map((c) => {
                  const e = c.requisitos[r.id!]
                  const i = ICONO[e?.estado ?? 'sin_evidencia']
                  return (
                    <td key={c.id} className="px-4 py-3.5" title={e?.evidencia || undefined}>
                      <div className={`flex items-start gap-2 rounded-lg px-2.5 py-2 ${i.cls} ${i.bg}`}>
                        <i.Icon className="mt-0.5 h-4 w-4 shrink-0" aria-label={i.label} />
                        <span className="text-xs font-medium">{e?.detalle || i.label}</span>
                      </div>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
