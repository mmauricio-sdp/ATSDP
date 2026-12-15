import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { api } from '../../lib/api'
import type { AdminModule, AdminUser, Permission } from '../../lib/types'
import { useAuth } from '../../context/AuthContext'
import { Field, Modal, Notice, Spinner, btnDanger, btnGhost, btnPrimary, inputCls } from '../../components/ui'

type Perms = Record<string, Permission>

interface Draft {
  email: string
  nombre: string
  rol: 'admin' | 'user'
  activo: boolean
  permisos: Perms
}

const EMPTY: Draft = { email: '', nombre: '', rol: 'user', activo: true, permisos: {} }
const NO_PERM: Permission = { ver: false, subir: false, eliminar: false, analizar: false }

function PermissionMatrix({ modules, value, onChange }: { modules: AdminModule[]; value: Perms; onChange: (v: Perms) => void }) {
  function set(id: string, patch: Partial<Permission>) {
    let next: Permission = { ...(value[id] ?? NO_PERM), ...patch }
    if (!next.ver) next = { ...NO_PERM } // sin "ver" no hay subir, eliminar ni analizar
    onChange({ ...value, [id]: next })
  }

  if (modules.length === 0) return <Notice kind="info">Primero crea al menos un área en la pestaña "Áreas y carpetas".</Notice>

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800">
      <table className="w-full text-sm">
        <thead className="bg-slate-50 text-left text-xs text-slate-500 dark:bg-slate-800/50 dark:text-slate-400">
          <tr>
            <th className="px-3 py-2 font-semibold">Área</th>
            <th className="w-20 px-3 py-2 text-center font-semibold">Ver</th>
            <th className="w-20 px-3 py-2 text-center font-semibold">Subir</th>
            <th className="w-24 px-3 py-2 text-center font-semibold">Eliminar</th>
            <th className="w-24 px-3 py-2 text-center font-semibold">Analizar</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
          {modules.map((m) => {
            const p = value[m.id_modulo] ?? NO_PERM
            return (
              <tr key={m.id_modulo}>
                <td className="px-3 py-2 font-medium">
                  {m.nombre}
                  {!m.activo && <span className="ml-2 text-xs text-slate-400">(inactiva)</span>}
                </td>
                {(['ver', 'subir', 'eliminar', 'analizar'] as const).map((k) => (
                  <td key={k} className="px-3 py-2 text-center">
                    <input
                      type="checkbox"
                      checked={p[k]}
                      disabled={k !== 'ver' && !p.ver}
                      onChange={(e) => set(m.id_modulo, { [k]: e.target.checked })}
                      aria-label={`${k} en ${m.nombre}`}
                      className="h-4 w-4 rounded accent-brand-600"
                    />
                  </td>
                ))}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function UserForm({ initial, isNew, modules, onClose }: { initial: Draft; isNew: boolean; modules: AdminModule[]; onClose: () => void }) {
  const qc = useQueryClient()
  const { user: me } = useAuth()
  const [draft, setDraft] = useState<Draft>(initial)
  const isSelf = !isNew && me?.email === initial.email

  const save = useMutation({
    mutationFn: () => {
      const body = { nombre: draft.nombre, rol: draft.rol, activo: draft.activo, permisos: draft.permisos }
      return isNew
        ? api.post('/admin/users', { email: draft.email, ...body })
        : api.put(`/admin/users/${encodeURIComponent(initial.email)}`, body)
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'users'] })
      onClose()
    },
  })

  return (
    <Modal title={isNew ? 'Nuevo usuario' : 'Editar usuario'} onClose={onClose} wide>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          save.mutate()
        }}
        className="space-y-4"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Correo corporativo" hint="Debe ser @soldelpacifico.com.pe">
            <input
              type="email"
              required
              disabled={!isNew}
              value={draft.email}
              onChange={(e) => setDraft({ ...draft, email: e.target.value })}
              placeholder="nombre@soldelpacifico.com.pe"
              className={`${inputCls} disabled:opacity-60`}
            />
          </Field>
          <Field label="Nombre">
            <input
              required
              maxLength={120}
              value={draft.nombre}
              onChange={(e) => setDraft({ ...draft, nombre: e.target.value })}
              className={inputCls}
            />
          </Field>
          <Field label="Rol" hint={isSelf ? 'No puedes cambiar tu propio rol.' : undefined}>
            <select
              value={draft.rol}
              disabled={isSelf}
              onChange={(e) => setDraft({ ...draft, rol: e.target.value === 'admin' ? 'admin' : 'user' })}
              className={`${inputCls} disabled:opacity-60`}
            >
              <option value="user">Usuario</option>
              <option value="admin">Administrador</option>
            </select>
          </Field>
          <label className="flex items-center gap-2 self-end pb-2 text-sm font-medium">
            <input
              type="checkbox"
              checked={draft.activo}
              disabled={isSelf}
              onChange={(e) => setDraft({ ...draft, activo: e.target.checked })}
              className="h-4 w-4 rounded accent-brand-600"
            />
            Usuario activo
          </label>
        </div>

        <div>
          <h3 className="mb-2 text-sm font-semibold">Permisos por área</h3>
          {draft.rol === 'admin' ? (
            <Notice kind="info">El administrador accede a todas las áreas y a este panel.</Notice>
          ) : (
            <PermissionMatrix modules={modules} value={draft.permisos} onChange={(permisos) => setDraft({ ...draft, permisos })} />
          )}
        </div>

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

function ConfirmDelete({ user, onClose }: { user: AdminUser; onClose: () => void }) {
  const qc = useQueryClient()
  const remove = useMutation({
    mutationFn: () => api.del(`/admin/users/${encodeURIComponent(user.email)}`),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'users'] })
      onClose()
    },
  })
  return (
    <Modal title="Eliminar usuario" onClose={onClose}>
      <p className="text-sm text-slate-600 dark:text-slate-300">
        Vas a eliminar a <strong>{user.nombre}</strong> ({user.email}) junto con sus permisos. Si solo quieres que no entre, es mejor desactivarlo.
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

export default function UsersTab() {
  const qc = useQueryClient()
  const { user: me } = useAuth()
  const users = useQuery({ queryKey: ['admin', 'users'], queryFn: () => api.get<AdminUser[]>('/admin/users') })
  const modules = useQuery({ queryKey: ['admin', 'modules'], queryFn: () => api.get<AdminModule[]>('/admin/modules') })

  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState<{ draft: Draft; isNew: boolean } | null>(null)
  const [deleting, setDeleting] = useState<AdminUser | null>(null)

  const toggle = useMutation({
    mutationFn: (u: AdminUser) =>
      api.put(`/admin/users/${encodeURIComponent(u.email)}`, { nombre: u.nombre, rol: u.rol, activo: !u.activo, permisos: u.permisos }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['admin', 'users'] }),
  })

  const mods = useMemo(() => modules.data ?? [], [modules.data])
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (users.data ?? []).filter((u) => !q || u.email.toLowerCase().includes(q) || u.nombre.toLowerCase().includes(q))
  }, [users.data, search])

  if (users.isLoading) return <Spinner />
  if (users.isError) return <Notice kind="error">{users.error.message}</Notice>

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nombre o correo"
            aria-label="Buscar usuarios"
            className={`${inputCls} pl-9`}
          />
        </div>
        <button type="button" onClick={() => setEditing({ draft: EMPTY, isNew: true })} className={btnPrimary}>
          <Plus className="h-4 w-4" aria-hidden="true" /> Nuevo usuario
        </button>
      </div>

      {toggle.isError && <Notice kind="error">{toggle.error.message}</Notice>}

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="border-b border-slate-200 text-left text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
            <tr>
              <th className="px-4 py-3 font-semibold">Usuario</th>
              <th className="px-4 py-3 font-semibold">Rol</th>
              <th className="px-4 py-3 font-semibold">Áreas</th>
              <th className="px-4 py-3 font-semibold">Estado</th>
              <th className="px-4 py-3 text-right font-semibold">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {filtered.map((u, i) => {
              const areas = mods.filter((m) => u.permisos[m.id_modulo]?.ver).map((m) => m.nombre)
              const isSelf = me?.email === u.email
              return (
                <tr key={u.email}>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <span className="w-6 shrink-0 text-right text-xs font-semibold tabular-nums text-slate-400 dark:text-slate-500">{i + 1}.</span>
                      <div>
                        <div className="font-semibold">{u.nombre}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">{u.email}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-semibold ring-1 ring-inset ${u.rol === 'admin' ? 'bg-amber-50 text-amber-800 ring-amber-600/25 dark:bg-amber-400/10 dark:text-amber-300 dark:ring-amber-400/25' : 'bg-sky-50 text-sky-700 ring-sky-600/20 dark:bg-sky-500/10 dark:text-sky-300 dark:ring-sky-400/25'}`}>
                      <span className={`h-1.5 w-1.5 rounded-full ${u.rol === 'admin' ? 'bg-amber-500' : 'bg-sky-500'}`} aria-hidden="true" />
                      {u.rol === 'admin' ? 'Administrador' : 'Usuario'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                    {u.rol === 'admin' ? 'Todas' : areas.length ? areas.join(', ') : <span className="text-slate-400">Ninguna</span>}
                  </td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      disabled={isSelf || toggle.isPending}
                      onClick={() => toggle.mutate(u)}
                      aria-label={u.activo ? `Desactivar a ${u.nombre}` : `Activar a ${u.nombre}`}
                      className={`rounded-md px-2 py-0.5 text-xs font-semibold disabled:cursor-not-allowed ${u.activo ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300' : 'bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300'}`}
                    >
                      {u.activo ? 'Activo' : 'Inactivo'}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => setEditing({ draft: { email: u.email, nombre: u.nombre, rol: u.rol, activo: u.activo, permisos: u.permisos }, isNew: false })}
                      aria-label={`Editar a ${u.nombre}`}
                      className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
                    >
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={isSelf}
                      onClick={() => setDeleting(u)}
                      aria-label={`Eliminar a ${u.nombre}`}
                      className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-40 dark:hover:bg-red-950/40"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              )
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-slate-500 dark:text-slate-400">
                  {search ? 'Ningún usuario coincide con la búsqueda.' : 'Todavía no hay usuarios. Crea el primero con "Nuevo usuario".'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {editing && <UserForm initial={editing.draft} isNew={editing.isNew} modules={mods} onClose={() => setEditing(null)} />}
      {deleting && <ConfirmDelete user={deleting} onClose={() => setDeleting(null)} />}
    </div>
  )
}
