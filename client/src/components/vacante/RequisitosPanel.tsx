import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Plus, Scale, Sparkles, Trash2 } from 'lucide-react'
import { api } from '../../lib/api'
import { CATEGORIAS } from '../../lib/recomendacion'
import type { Categoria, Requisito, Requisitos } from '../../lib/types'
import { Notice, btnGhost, btnPrimary, inputCls } from '../ui'

interface Props {
  vacanteId: string
  guardados: Requisitos | null
  puedeEditar: boolean
  onSaved: () => void
}

const NUEVO: Requisito = { nombre: '', peso: 5, excluyente: false, categoria: 'experiencia' }

// Reparte 100 puntos en proporción a los pesos actuales (método del mayor resto).
function normalizar(reqs: Requisito[]): Requisito[] {
  const total = reqs.reduce((a, r) => a + r.peso, 0)
  if (reqs.length === 0) return reqs
  const exactos = reqs.map((r) => (total > 0 ? (r.peso * 100) / total : 100 / reqs.length))
  const base = exactos.map(Math.floor)
  let faltan = 100 - base.reduce((a, b) => a + b, 0)
  const orden = exactos.map((e, i) => ({ i, resto: e - base[i]! })).sort((a, b) => b.resto - a.resto)
  for (let k = 0; faltan > 0; k = (k + 1) % orden.length, faltan -= 1) base[orden[k]!.i]! += 1
  return reqs.map((r, i) => ({ ...r, peso: base[i]! }))
}

export default function RequisitosPanel({ vacanteId, guardados, puedeEditar, onSaved }: Props) {
  const [draft, setDraft] = useState<Requisitos | null>(null)
  const [aviso, setAviso] = useState('')
  const [abierto, setAbierto] = useState(false)

  const extraer = useMutation({
    mutationFn: () => api.post<Requisitos>(`/vacantes/${vacanteId}/requisitos/extraer`),
    onSuccess: (r) => setDraft(r),
  })
  const guardar = useMutation({
    mutationFn: (d: Requisitos) => api.put<Requisitos & { analisis_previos: number }>(`/vacantes/${vacanteId}/requisitos`, d),
    onSuccess: (r) => {
      setDraft(null)
      setAviso(r.analisis_previos > 0 ? `Requisitos guardados. Hay ${r.analisis_previos} CV analizados con los requisitos anteriores: usa "Reanalizar" para actualizarlos.` : 'Requisitos guardados.')
      onSaved()
    },
  })

  const total = draft ? draft.requisitos.reduce((a, r) => a + (Number.isFinite(r.peso) ? r.peso : 0), 0) : 0
  const valido = !!draft && draft.requisitos.length > 0 && total === 100 && draft.requisitos.every((r) => r.nombre.trim() && Number.isInteger(r.peso) && r.peso >= 1)
  const setReq = (i: number, patch: Partial<Requisito>) =>
    setDraft((d) => (d ? { ...d, requisitos: d.requisitos.map((r, j) => (j === i ? { ...r, ...patch } : r)) } : d))
  const err = extraer.error ?? guardar.error

  return (
    <section className="rounded-2xl border border-l-4 border-slate-200/90 border-l-violet-400 bg-white p-4 shadow-2xs dark:border-slate-800 dark:border-l-violet-500 dark:bg-slate-900/90">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-violet-100 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300">
            <Scale className="h-4 w-4" aria-hidden="true" />
          </span>
          Criterios de evaluación
        </h2>
        {puedeEditar && !draft && (
          <div className="flex flex-wrap gap-2">
            {guardados ? (
              <>
                <button type="button" className={btnGhost} onClick={() => setAbierto((o) => !o)}>
                  {abierto ? 'Ocultar' : 'Ver criterios'}
                </button>
                <button type="button" className={btnGhost} onClick={() => setDraft({ requisitos: guardados.requisitos.map((r) => ({ ...r })), keywords_clave: [...guardados.keywords_clave] })}>
                  Ajustar
                </button>
              </>
            ) : (
              <>
                <button type="button" className={btnGhost} disabled={extraer.isPending} onClick={() => extraer.mutate()}>
                  <Sparkles className="h-4 w-4" aria-hidden="true" /> {extraer.isPending ? 'Leyendo el anuncio…' : 'Revisar antes de analizar'}
                </button>
                <button type="button" className={btnGhost} onClick={() => setDraft({ requisitos: [{ ...NUEVO, peso: 100 }], keywords_clave: [] })}>
                  Escribirlos yo
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {!guardados && !draft && (
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
          No tienes que hacer nada: al analizar el primer CV, la IA saca los criterios del anuncio sola. Usa los botones solo si quieres revisarlos o escribirlos tú antes.
        </p>
      )}
      {guardados && !draft && (
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
          {guardados.requisitos.length} criterios · {guardados.origen === 'manual' ? 'confirmados por ti' : 'generados por la IA desde el anuncio'}. Si los ajustas, usa "Reanalizar" en los CV que ya analizaste.
        </p>
      )}
      {aviso && !draft && <div className="mt-3"><Notice kind="ok">{aviso}</Notice></div>}
      {err && <div className="mt-3"><Notice kind="error">{err.message}</Notice></div>}

      {guardados && !draft && abierto && (
        <ul className="mt-3 divide-y divide-slate-100 text-sm dark:divide-slate-800">
          {guardados.requisitos.map((r) => (
            <li key={r.id} className="flex items-center gap-3 py-1.5">
              <span className="w-10 shrink-0 text-right font-bold text-brand-700 dark:text-brand-300">{r.peso}%</span>
              <span className="min-w-0 flex-1 text-slate-800 dark:text-slate-100">{r.nombre}</span>
              {r.excluyente && <span className="rounded-md bg-rose-100 px-2 py-0.5 text-xs font-bold text-rose-800 dark:bg-rose-500/15 dark:text-rose-300">Excluyente</span>}
              <span className="hidden text-xs text-slate-500 sm:inline dark:text-slate-400">{CATEGORIAS.find((c) => c.value === r.categoria)?.label}</span>
            </li>
          ))}
        </ul>
      )}

      {draft && (
        <div className="mt-3 space-y-3">
          <Notice kind="info">Revisa los pesos y marca como excluyente lo que sea indispensable. Los pesos deben sumar 100.</Notice>
          <div className="space-y-2">
            {draft.requisitos.map((r, i) => (
              <div key={r.id ?? `n${i}`} className="grid grid-cols-[1fr_auto] items-center gap-2 rounded-xl border border-slate-200 p-2 sm:grid-cols-[1fr_9rem_5rem_auto_auto] dark:border-slate-700">
                <input
                  className={inputCls}
                  value={r.nombre}
                  maxLength={200}
                  placeholder="Requisito"
                  aria-label={`Requisito ${i + 1}`}
                  onChange={(e) => setReq(i, { nombre: e.target.value })}
                />
                <select className={inputCls} value={r.categoria} aria-label="Categoría" onChange={(e) => setReq(i, { categoria: e.target.value as Categoria })}>
                  {CATEGORIAS.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
                <input
                  className={inputCls}
                  type="number"
                  min={1}
                  max={100}
                  value={Number.isFinite(r.peso) ? r.peso : ''}
                  aria-label="Peso (%)"
                  onChange={(e) => setReq(i, { peso: e.target.value === '' ? NaN : Math.round(Number(e.target.value)) })}
                />
                <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <input type="checkbox" className="h-4 w-4 rounded accent-brand-600" checked={r.excluyente} onChange={(e) => setReq(i, { excluyente: e.target.checked })} />
                  Excluyente
                </label>
                <button
                  type="button"
                  className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-rose-600 dark:hover:bg-slate-800"
                  aria-label={`Quitar requisito ${i + 1}`}
                  onClick={() => setDraft({ ...draft, requisitos: draft.requisitos.filter((_, j) => j !== i) })}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={btnGhost} disabled={draft.requisitos.length >= 15} onClick={() => setDraft({ ...draft, requisitos: [...draft.requisitos, { ...NUEVO }] })}>
              <Plus className="h-4 w-4" aria-hidden="true" /> Agregar requisito
            </button>
            <button type="button" className={btnGhost} onClick={() => setDraft({ ...draft, requisitos: normalizar(draft.requisitos) })}>
              Ajustar a 100%
            </button>
            <span className={`ml-auto text-sm font-bold ${total === 100 ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-700 dark:text-rose-300'}`}>Suma: {total}/100</span>
          </div>
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-slate-700 dark:text-slate-200">Palabras clave (separadas por coma)</span>
            <input
              className={inputCls}
              value={draft.keywords_clave.join(', ')}
              onChange={(e) => setDraft({ ...draft, keywords_clave: e.target.value.split(',').map((k) => k.trimStart()) })}
            />
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" className={btnGhost} onClick={() => setDraft(null)}>
              Cancelar
            </button>
            <button type="button" className={btnPrimary} disabled={!valido || guardar.isPending} onClick={() => draft && guardar.mutate({ ...draft, keywords_clave: draft.keywords_clave.map((k) => k.trim()).filter(Boolean) })}>
              {guardar.isPending ? 'Guardando…' : 'Confirmar y guardar'}
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
