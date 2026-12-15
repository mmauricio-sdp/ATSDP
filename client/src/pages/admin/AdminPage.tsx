import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { Folders, History, ShieldCheck, Users } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import UsersTab from './UsersTab'
import ModulesTab from './ModulesTab'
import LogTab from './LogTab'

type Tab = 'usuarios' | 'areas' | 'actividad'

const TABS: {
  id: Tab
  label: string
  description: string
  Icon: LucideIcon
}[] = [
  {
    id: 'usuarios',
    label: 'Usuarios y permisos',
    description: 'Administra el acceso de colaboradores y los módulos habilitados por perfil.',
    Icon: Users,
  },
  {
    id: 'areas',
    label: 'Módulos y carpetas',
    description: 'Configura los módulos disponibles y su carpeta raíz vinculada en Drive.',
    Icon: Folders,
  },
  {
    id: 'actividad',
    label: 'Actividad',
    description: 'Consulta el historial de cambios, permisos otorgados y movimientos.',
    Icon: History,
  },
]

export default function AdminPage() {
  const { user } = useAuth()
  const [tab, setTab] = useState<Tab>('usuarios')

  if (user?.role !== 'admin') return <Navigate to="/" replace />

  const activeTab = TABS.find((t) => t.id === tab) ?? TABS[0]

  return (
    <div className="custom-scrollbar relative h-full overflow-y-auto bg-slate-50/90 px-6 pt-6 pb-24 md:p-10 dark:bg-[#070b14]">
      {/* Luz ambiental sutil */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-64 bg-gradient-to-b from-brand-500/[0.06] via-brand-500/[0.02] to-transparent dark:from-brand-500/[0.09] dark:via-transparent"
      />

      <div className="relative mx-auto max-w-6xl">
        {/* Cabecera */}
        <header className="border-b border-slate-200/80 pb-6 dark:border-slate-800/80">
          <div className="mb-2.5 inline-flex items-center gap-2 rounded-full border border-slate-200/90 bg-white px-3 py-1 text-xs font-medium text-slate-600 shadow-2xs dark:border-slate-800 dark:bg-slate-900/90 dark:text-slate-300">
            <ShieldCheck className="h-3.5 w-3.5 text-brand-500" aria-hidden="true" />
            Sol del Pacífico
          </div>

          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
            Gestión de accesos
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-slate-600 sm:text-base dark:text-slate-400">
            Controla los usuarios, permisos y módulos de acceso, así como la asignación de carpetas institucionales.
          </p>

          {/* Segmented Control sin scroll, alineado a la izquierda */}
          <div
            role="tablist"
            aria-label="Secciones de administración"
            className="mt-6 inline-flex flex-wrap items-center gap-1 rounded-xl border border-slate-200/90 bg-white p-1 shadow-2xs dark:border-slate-800 dark:bg-slate-900/90"
          >
            {TABS.map(({ id, label, Icon }) => {
              const isActive = tab === id
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setTab(id)}
                  className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold transition-all duration-200 focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:outline-none ${
                    isActive
                      ? 'bg-brand-600 text-white shadow-xs dark:bg-brand-500/20 dark:text-brand-200 dark:ring-1 dark:ring-inset dark:ring-brand-400/30'
                      : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{label}</span>
                </button>
              )
            })}
          </div>
        </header>

        {/* Sub-barra contextual de la sección activa */}
        <div className="mt-6 flex items-center gap-2.5 rounded-xl border border-slate-200/80 bg-white/80 px-4 py-2.5 text-xs text-slate-600 shadow-2xs dark:border-slate-800/80 dark:bg-slate-900/60 dark:text-slate-400">
          <activeTab.Icon className="h-4 w-4 shrink-0 text-brand-500" aria-hidden="true" />
          <p>
            <strong className="font-semibold text-slate-800 dark:text-slate-200">{activeTab.label}:</strong>{' '}
            {activeTab.description}
          </p>
        </div>

        {/* Contenido dinámico */}
        <div role="tabpanel" className="mt-5">
          {tab === 'usuarios' && <UsersTab />}
          {tab === 'areas' && <ModulesTab />}
          {tab === 'actividad' && <LogTab />}
        </div>
      </div>
    </div>
  )
}