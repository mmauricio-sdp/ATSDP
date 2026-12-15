import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ExternalLink, Pencil, Plus, Trash2 } from 'lucide-react'
import { api } from '../../lib/api'
import type { AdminModule } from '../../lib/types'
import { ICON_OPTIONS, moduleStyle } from '../../lib/moduleStyle'
import { Field, Modal, Notice, Spinner, btnDanger, btnGhost, btnPrimary, inputCls } from '../../components/ui'

interface Draft {
  id: string | null // null = área nueva (el código se arma solo a partir del nombre)
  nombre: string
  icono: string
  carpeta: string
  orden: number
  activo: boolean
}

const EMPTY: Draft = { id: null, nombre: '', icono: 'folder', carpeta: '', orden: 0, activo: true }

function useRefresh() {
  const qc = useQueryClient()
  return () => {
    void qc.invalidateQueries({ queryKey: ['admin', 'modules'] })
    void qc.invalidateQueries({ queryKey: ['modules'] }) // menú lateral e inicio
  }
}

function ModuleForm({ initial, onClose }: { initial: Draft; onClose: () => void }) {
  const refresh = useRefresh()
  const [draft, setDraft] = useState<Draft>(initial)
  const isNew = initial.id === null

  const save = useMutation({
    mutationFn: () => {
      const body = { nombre: draft.nombre, icono: draft.icono, id_carpeta_drive: draft.carpeta, orden: draft.orden, activo: draft.activo }
      return initial.id === null ? api.post('/admin/modules', body) : api.put(`/admin/modules/${encodeURIComponent(initial.id)}`, body)
    },
    onSuccess: () => {
      refresh()
      onClose()
    },
  })

  return (
    <Modal title={isNew ? 'Nuevo módulo' : 'Editar módulo'} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          save.mutate()
        }}
        className="space-y-4"
      >
        <Field label="Nombre del Módulo" hint={isNew ? 'Ejemplo: Compras y Almacén. El código interno se genera solo.' : undefined}>
          <input required maxLength={120} value={draft.nombre} onChange={(e) => setDraft({ ...draft, nombre: e.target.value })} className={inputCls} />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Icono">
            <select value={draft.icono} onChange={(e) => setDraft({ ...draft, icono: e.target.value })} className={inputCls}>
              {ICON_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Orden en el menú">
            <input
              type="number"
              min={0}
              max={999}
              value={draft.orden}
              onChange={(e) => setDraft({ ...draft, orden: Number.parseInt(e.target.value, 10) || 0 })}
              className={inputCls}
            />
          </Field>
        </div>

        <Field
          label="Carpeta de Google Drive"
          hint="En Drive: clic derecho en la carpeta > Compartir > Copiar enlace, y pégalo aquí (o pega solo su ID). Puedes dejarlo vacío y asignarlo después."
        >
          <input
            value={draft.carpeta}
            onChange={(e) => setDraft({ ...draft, carpeta: e.target.value })}
            placeholder="https://drive.google.com/drive/folders/..."
            className={inputCls}
          />
        </Field>

        <label className="flex items-center gap-2 text-sm font-medium">
          <input type="checkbox" checked={draft.activo} onChange={(e) => setDraft({ ...draft, activo: e.target.checked })} className="h-4 w-4 rounded accent-brand-600" />
          Módulo activo (visible en el menú)
        </label>

        {save.isError && <Notice kind="error">{save.error.message}</Notice>}

        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className={btnGhost}>
            Cancelar
          </button>
          <button type="submit" disabled={save.isPending} className={btnPrimary}>
            {save.isPending ? 'Guardando...' : 'Guardar'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

function ConfirmDelete({ module: m, onClose }: { module: AdminModule; onClose: () => void }) {
  const refresh = useRefresh()
  const remove = useMutation({
    mutationFn: () => api.del(`/admin/modules/${encodeURIComponent(m.id_modulo)}`),
    onSuccess: () => {
      refresh()
      onClose()
    },
  })
  return (
    <Modal title="Eliminar módulo" onClose={onClose}>
      <p className="text-sm text-slate-600 dark:text-slate-300">
        Vas a eliminar el módulo <strong>{m.nombre}</strong> y los permisos que los usuarios tienen sobre él. Los archivos de Drive no se borran. Si solo quieres ocultarlo, desmarca "Módulo activo".
      </p>
      {remove.isError && (
        <div className="mt-4">
          <Notice kind="error">{remove.error.message}</Notice>
        </div>
      )}
      <div className="mt-6 flex justify-end gap-2">
        <button type="button" onClick={onClose} className={btnGhost}>
          Cancelar
        </button>
        <button type="button" disabled={remove.isPending} onClick={() => remove.mutate()} className={btnDanger}>
          {remove.isPending ? 'Eliminando...' : 'Eliminar'}
        </button>
      </div>
    </Modal>
  )
}

export default function ModulesTab() {
  const modules = useQuery({ queryKey: ['admin', 'modules'], queryFn: () => api.get<AdminModule[]>('/admin/modules') })
  const [editing, setEditing] = useState<Draft | null>(null)
  const [deleting, setDeleting] = useState<AdminModule | null>(null)

  if (modules.isLoading) return <Spinner />
  if (modules.isError) return <Notice kind="error">{modules.error.message}</Notice>

  const list = modules.data ?? []

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <button type="button" onClick={() => setEditing(EMPTY)} className={btnPrimary}>
          <Plus className="h-4 w-4" aria-hidden="true" /> Nuevo Módulo
        </button>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {list.map((m) => {
          const { Icon, tile } = moduleStyle(m.id_modulo, m.icono)
          return (
            <div key={m.id_modulo} className={`rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 ${m.activo ? '' : 'opacity-70'}`}>
              <div className="flex items-start gap-4">
                <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${tile}`}>
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="font-bold">
                    {m.nombre} {!m.activo && <span className="ml-1 text-xs font-medium text-slate-400">(inactiva)</span>}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Código: {m.id_modulo} | Orden: {m.orden}</p>
                  <p className="mt-2 text-sm">
                    {m.id_carpeta_drive ? (
                      <a
                        href={`https://drive.google.com/drive/folders/${encodeURIComponent(m.id_carpeta_drive)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-sky-700 hover:underline dark:text-brand-200"
                      >
                        Carpeta asignada <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        
                      </a>
                    ) : (
                      <span className="rounded-md bg-sun-100 px-2 py-0.5 text-xs font-semibold text-sun-800 dark:bg-sun-900/40 dark:text-sun-200">Sin carpeta de Drive</span>
                    )}
                  </p>
                </div>
                <div className="flex shrink-0">
                  <button
                    type="button"
                    onClick={() => setEditing({ id: m.id_modulo, nombre: m.nombre, icono: m.icono, carpeta: m.id_carpeta_drive ?? '', orden: m.orden, activo: m.activo })}
                    aria-label={`Editar ${m.nombre}`}
                    className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
                  >
                    <Pencil className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleting(m)}
                    aria-label={`Eliminar ${m.nombre}`}
                    className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          )
        })}
        {list.length === 0 && <p className="text-sm text-slate-500 dark:text-slate-400">Todavía no hay módulos. Crea el primero con "Nuevo módulo".</p>}
      </div>

      {editing && <ModuleForm initial={editing} onClose={() => setEditing(null)} />}
      {deleting && <ConfirmDelete module={deleting} onClose={() => setDeleting(null)} />}
    </div>
  )
}
