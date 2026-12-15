import { useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { api } from '../../lib/api'
import type { LogPage } from '../../lib/types'
import { Field, Notice, Spinner, btnGhost, btnPrimary, inputCls } from '../../components/ui'

interface Filters {
  desde: string
  hasta: string
  email: string
  accion: string
}

// Por defecto solo se muestra la actividad de hoy (fecha local); para ver más, se amplía el rango o se vacían las fechas.
const localDate = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const today = (): Filters => ({ desde: localDate(), hasta: localDate(), email: '', accion: '' })
const ACTIONS = ['LOGIN', 'ADMIN', 'VER', 'SUBIR', 'RENOMBRAR', 'ELIMINAR']

const BADGE: Record<string, string> = {
  LOGIN: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  ADMIN: 'bg-sun-100 text-sun-800 dark:bg-sun-900/40 dark:text-sun-200',
  VER: 'bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-200',
  SUBIR: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300',
  RENOMBRAR: 'bg-violet-50 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300',
  ELIMINAR: 'bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300',
}

export default function LogTab() {
  const [form, setForm] = useState<Filters>(today)
  const [applied, setApplied] = useState<Filters>(form)
  const [page, setPage] = useState(1)

  const log = useQuery({
    queryKey: ['admin', 'log', applied, page],
    queryFn: () => {
      const qs = new URLSearchParams({ page: String(page) })
      for (const [key, value] of Object.entries(applied)) if (value) qs.set(key, value)
      return api.get<LogPage>(`/admin/log?${qs.toString()}`)
    },
    placeholderData: keepPreviousData,
  })

  const totalPages = log.data ? Math.max(1, Math.ceil(log.data.total / log.data.pageSize)) : 1

  return (
    <div className="space-y-4">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          setApplied(form)
          setPage(1)
        }}
        className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-2 lg:grid-cols-5"
      >
        <Field label="Desde">
          <input type="date" value={form.desde} onChange={(e) => setForm({ ...form, desde: e.target.value })} className={inputCls} />
        </Field>
        <Field label="Hasta">
          <input type="date" value={form.hasta} onChange={(e) => setForm({ ...form, hasta: e.target.value })} className={inputCls} />
        </Field>
        <Field label="Usuario">
          <input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="correo o parte" className={inputCls} />
        </Field>
        <Field label="Acción">
          <select value={form.accion} onChange={(e) => setForm({ ...form, accion: e.target.value })} className={inputCls}>
            <option value="">Todas</option>
            {ACTIONS.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </Field>
        <div className="flex items-end gap-2">
          <button type="submit" className={btnPrimary}>
            Buscar
          </button>
          <button
            type="button"
            onClick={() => {
              const reset = today()
              setForm(reset)
              setApplied(reset)
              setPage(1)
            }}
            className={btnGhost}
          >
            Limpiar
          </button>
        </div>
      </form>

      {applied.desde === localDate() && applied.hasta === localDate() && !applied.email && !applied.accion && (
        <p className="text-xs text-slate-500 dark:text-slate-400">Mostrando la actividad de hoy. Cambia las fechas (o déjalas vacías) y pulsa Buscar para ver más.</p>
      )}

      {log.isLoading && <Spinner />}
      {log.isError && <Notice kind="error">{log.error.message}</Notice>}

      {log.data && (
        <>
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="border-b border-slate-200 text-left text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-semibold">Fecha y hora</th>
                  <th className="px-4 py-3 font-semibold">Usuario</th>
                  <th className="px-4 py-3 font-semibold">Acción</th>
                  <th className="px-4 py-3 font-semibold">Detalle</th>
                  <th className="px-4 py-3 font-semibold">Archivo o dato</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {log.data.rows.map((r) => (
                  <tr key={r.id}>
                    <td className="whitespace-nowrap px-4 py-2.5 text-slate-600 dark:text-slate-300">{r.fecha_hora}</td>
                    <td className="px-4 py-2.5">{r.email}</td>
                    <td className="px-4 py-2.5">
                      <span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${BADGE[r.accion] ?? BADGE.LOGIN}`}>{r.accion}</span>
                    </td>
                    <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300">{r.ruta}</td>
                    <td className="break-all px-4 py-2.5 text-slate-600 dark:text-slate-300">{r.archivo}</td>
                  </tr>
                ))}
                {log.data.rows.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-slate-500 dark:text-slate-400">
                      No hay actividad con esos filtros.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between text-sm text-slate-600 dark:text-slate-400">
            <span>{log.data.total} registros</span>
            <div className="flex items-center gap-2">
              <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className={btnGhost}>
                Anterior
              </button>
              <span>
                Página {log.data.page} de {totalPages}
              </span>
              <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className={btnGhost}>
                Siguiente
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
