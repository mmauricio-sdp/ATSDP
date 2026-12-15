import { useEffect, useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import {
  ChevronRight,
  FolderKanban,
  LayoutGrid,
  Lock,
  ShieldCheck,
  X,
} from 'lucide-react'
import { useModules } from '../../lib/useModules'
import { useAuth } from '../../context/AuthContext'
import { moduleStyle } from '../../lib/moduleStyle'

interface SidebarProps {
  mobileOpen?: boolean
  onMobileClose?: () => void
}

const ITEM_BASE =
  'group relative flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-150 focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:outline-none'

const ITEM_ACTIVE =
  'bg-brand-50/90 font-semibold text-brand-800 shadow-2xs ring-1 ring-inset ring-brand-500/20 dark:bg-brand-900/40 dark:text-brand-100 dark:ring-brand-400/25'

const ITEM_IDLE =
  'text-slate-600 hover:bg-slate-100/90 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100'

export default function Sidebar({ mobileOpen, onMobileClose }: SidebarProps) {
  const { data, isLoading } = useModules()
  const { user } = useAuth()
  const location = useLocation()
  const [internalOpen, setInternalOpen] = useState(false)

  const isOpen = mobileOpen ?? internalOpen
  const isAreaRoute = location.pathname.startsWith('/m/')
  const allowedCount = data?.filter((m) => m.allowed).length ?? 0

  const closeDrawer = () => {
    setInternalOpen(false)
    onMobileClose?.()
  }

  // Cierra el menú móvil automáticamente al navegar
  useEffect(() => {
    setInternalOpen(false)
    onMobileClose?.()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname])

  // Cierra el menú móvil con la tecla Escape
  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeDrawer()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen])

  const renderNavigation = () => (
    <div className="flex h-full flex-col">
      <nav
        className="custom-scrollbar flex-1 space-y-1 overflow-y-auto px-3 py-4"
        aria-label="Navegación principal"
      >
        {/* Inicio */}
        <NavLink
          to="/"
          end
          onClick={closeDrawer}
          className={({ isActive }) => `${ITEM_BASE} ${isActive ? ITEM_ACTIVE : ITEM_IDLE}`}
        >
          {({ isActive }) => (
            <>
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors ${
                  isActive
                    ? 'bg-brand-600 text-white dark:bg-brand-500/30 dark:text-brand-200'
                    : 'bg-slate-100 text-slate-500 group-hover:bg-white group-hover:text-slate-800 dark:bg-slate-800/80 dark:text-slate-400 dark:group-hover:bg-slate-800 dark:group-hover:text-slate-200'
                }`}
              >
                <LayoutGrid className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1 leading-snug">Inicio</span>
            </>
          )}
        </NavLink>

        {/* Encabezado de Áreas */}
        <div className="flex items-center justify-between px-3 pt-5 pb-1.5">
          <p className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase dark:text-slate-500">
            Módulos
          </p>
          {!isLoading && data && data.length > 0 && (
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
              {allowedCount}/{data.length}
            </span>
          )}
        </div>

        {/* Skeletons de carga */}
        {isLoading &&
          [0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-10 animate-pulse rounded-xl bg-slate-200/70 dark:bg-slate-800/80"
            />
          ))}

        {/* Lista de Áreas */}
        {data?.map((m) => {
          const { Icon, tile } = moduleStyle(m.id, m.icono)

          // Sin acceso: se ve con el color de su área y lleva a la pantalla que explica cómo pedir permiso.
          if (!m.allowed) {
            return (
              <NavLink
                key={m.id}
                to={`/m/${m.id}`}
                title={`${m.nombre} — Sin acceso. Toca para ver cómo solicitarlo.`}
                onClick={closeDrawer}
                className={({ isActive }) => `${ITEM_BASE} ${isActive ? ITEM_ACTIVE : ITEM_IDLE}`}
              >
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ring-1 ring-inset ring-black/5 transition-transform duration-150 group-hover:scale-105 dark:ring-white/10 ${tile}`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="line-clamp-2 min-w-0 flex-1 leading-snug">{m.nombre}</span>
                <span
                  title="Sin acceso"
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-rose-100 text-rose-600 ring-1 ring-inset ring-rose-500/20 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-400/25"
                >
                  <Lock className="h-3 w-3" strokeWidth={2.5} aria-label="Sin acceso" />
                </span>
              </NavLink>
            )
          }

          return (
            <NavLink
              key={m.id}
              to={`/m/${m.id}`}
              title={m.nombre}
              onClick={closeDrawer}
              className={({ isActive }) => `${ITEM_BASE} ${isActive ? ITEM_ACTIVE : ITEM_IDLE}`}
            >
              {({ isActive }) => (
                <>
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ring-1 ring-inset ring-black/5 transition-transform duration-150 group-hover:scale-105 dark:ring-white/10 ${tile}`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="line-clamp-2 min-w-0 flex-1 leading-snug">{m.nombre}</span>
                  <ChevronRight
                    className={`h-3.5 w-3.5 shrink-0 transition-all duration-150 ${
                      isActive
                        ? 'translate-x-0 text-brand-600 opacity-100 dark:text-brand-300'
                        : '-translate-x-1 text-slate-400 opacity-0 group-hover:translate-x-0 group-hover:opacity-100'
                    }`}
                    aria-hidden="true"
                  />
                </>
              )}
            </NavLink>
          )
        })}

        {/* Administración */}
        {user?.role === 'admin' && (
          <>
            <div className="px-3 pt-5 pb-1.5">
              <p className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase dark:text-slate-500">
                Administración
              </p>
            </div>
            <NavLink
              to="/admin"
              onClick={closeDrawer}
              className={({ isActive }) => `${ITEM_BASE} ${isActive ? ITEM_ACTIVE : ITEM_IDLE}`}
            >
              {({ isActive }) => (
                <>
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors ${
                      isActive
                        ? 'bg-brand-600 text-white dark:bg-brand-500/30 dark:text-brand-200'
                        : 'bg-slate-100 text-slate-500 group-hover:bg-white group-hover:text-slate-800 dark:bg-slate-800/80 dark:text-slate-400 dark:group-hover:bg-slate-800 dark:group-hover:text-slate-200'
                    }`}
                  >
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="line-clamp-2 min-w-0 flex-1 leading-snug">
                    Panel de administración
                  </span>
                </>
              )}
            </NavLink>
          </>
        )}
      </nav>

      {/* Pie del sidebar con estado de sesión */}
      <div className="border-t border-slate-200/80 p-3 dark:border-slate-800/80">
        <div className="flex items-center gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50/90 px-3 py-2.5 dark:border-slate-800 dark:bg-slate-900/80">
          <span className="relative flex h-2 w-2 shrink-0">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-slate-800 dark:text-slate-200">
              {user?.name ?? 'Sesión activa'}
            </p>
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
              {user?.role === 'admin' ? 'Perfil Administrador' : 'Perfil Colaborador'}
            </p>
          </div>
        </div>
      </div>
    </div>
  )

  return (
    <>
      {/* 1. SIDEBAR DE ESCRITORIO */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-200/80 bg-white/95 md:flex md:flex-col dark:border-slate-800/80 dark:bg-[#0b1120]">
        {renderNavigation()}
      </aside>

      {/* 2. BARRA DE NAVEGACIÓN INFERIOR EN MÓVIL */}
      <nav
        aria-label="Navegación móvil"
        className="fixed inset-x-0 bottom-0 z-40 flex h-16 items-center justify-around border-t border-slate-200 bg-white px-2 shadow-[0_-8px_24px_-8px_rgba(15,23,42,0.22)] md:hidden dark:border-slate-700/70 dark:bg-slate-900 dark:shadow-[0_-8px_24px_-6px_rgba(0,0,0,0.65)]"
      >
        <NavLink
          to="/"
          end
          className={({ isActive }) =>
            `flex flex-1 flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-semibold transition-colors ${
              isActive && !isOpen
                ? 'text-brand-700 dark:text-brand-300'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`
          }
        >
          {({ isActive }) => (
            <>
              <span className={`flex h-7 w-14 items-center justify-center rounded-full transition-colors ${isActive && !isOpen ? 'bg-brand-100 dark:bg-brand-500/20' : ''}`}>
                <LayoutGrid className="h-5 w-5" aria-hidden="true" />
              </span>
              <span>Inicio</span>
            </>
          )}
        </NavLink>

        <button
          type="button"
          onClick={() => setInternalOpen((prev) => !prev)}
          aria-expanded={isOpen}
          aria-controls="mobile-areas-drawer"
          className={`relative flex flex-1 flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-semibold transition-colors ${
            isOpen || isAreaRoute
              ? 'text-brand-700 dark:text-brand-300'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
          }`}
        >
          <span className={`relative flex h-7 w-14 items-center justify-center rounded-full transition-colors ${isOpen || isAreaRoute ? 'bg-brand-100 dark:bg-brand-500/20' : ''}`}>
            <FolderKanban className="h-5 w-5" aria-hidden="true" />
            {allowedCount > 0 && (
              <span className="absolute top-0 right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-600 px-1 text-[9px] font-bold text-white dark:bg-brand-500">
                {allowedCount}
              </span>
            )}
          </span>
          <span>Módulos</span>
        </button>

        {user?.role === 'admin' && (
          <NavLink
            to="/admin"
            className={({ isActive }) =>
              `flex flex-1 flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-semibold transition-colors ${
                isActive && !isOpen
                  ? 'text-brand-700 dark:text-brand-300'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span className={`flex h-7 w-14 items-center justify-center rounded-full transition-colors ${isActive && !isOpen ? 'bg-brand-100 dark:bg-brand-500/20' : ''}`}>
                  <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                </span>
                <span>Admin</span>
              </>
            )}
          </NavLink>
        )}
      </nav>

      {/* 3. DRAWER DESLIZANTE EN MÓVIL */}
      {isOpen && (
        <div
          id="mobile-areas-drawer"
          role="dialog"
          aria-modal="true"
          aria-label="Menú de áreas y navegación"
          className="fixed inset-0 z-50 flex md:hidden"
        >
          {/* Fondo oscuro desenfocado */}
          <div
            onClick={closeDrawer}
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs transition-opacity"
            aria-hidden="true"
          />

          {/* Panel lateral */}
          <div className="relative flex w-72 max-w-[82vw] flex-col border-r border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#0b1120]">
            {/* Cabecera del drawer */}
            <div className="flex items-center justify-between border-b border-slate-200/80 px-4 py-3.5 dark:border-slate-800/80">
              <div>
                <p className="text-sm font-extrabold tracking-tight text-slate-900 dark:text-white">
                  DocuLink ATS
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Sol del Pacífico · RRHH
                </p>
              </div>
              <button
                type="button"
                onClick={closeDrawer}
                aria-label="Cerrar menú"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200/80 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="min-h-0 flex-1">{renderNavigation()}</div>
          </div>
        </div>
        
      )}
    </>
  )
}