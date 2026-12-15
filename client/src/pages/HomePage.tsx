import { Link } from 'react-router-dom'
import { ArrowUpRight, FolderOpen, Layers, Lock } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useModules } from '../lib/useModules'
import { moduleStyle } from '../lib/moduleStyle'

export default function HomePage() {
  const { user } = useAuth()
  const { data, isLoading, isError, refetch } = useModules()
  const firstName = user?.name.split(' ')[0] ?? ''

  const allowedCount = data?.filter((m) => m.allowed).length ?? 0
  const totalCount = data?.length ?? 0
  const noneAllowed = !!data && allowedCount === 0

  return (
    <div className="custom-scrollbar relative h-full overflow-y-auto bg-slate-50/90 px-6 pt-6 pb-24 md:p-10 dark:bg-[#070b14]">
      {/* Luz ambiental sutil en la parte superior */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-64 bg-gradient-to-b from-brand-500/[0.06] via-brand-500/[0.02] to-transparent dark:from-brand-500/[0.09] dark:via-transparent"
      />

      <div className="relative mx-auto max-w-5xl">
        {/* Cabecera tipo Workspace */}
        <header className="flex flex-col gap-4 border-b border-slate-200/80 pb-6 sm:flex-row sm:items-end sm:justify-between dark:border-slate-800/80">
          <div>
            <div className="mb-2.5 inline-flex items-center gap-2 rounded-full border border-slate-200/90 bg-white px-3 py-1 text-xs font-medium text-slate-600 shadow-2xs dark:border-slate-800 dark:bg-slate-900/90 dark:text-slate-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Sol del Pacífico
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
              Hola, {firstName}
            </h1>
            <p className="mt-1.5 max-w-prose text-sm text-slate-600 sm:text-base dark:text-slate-400">
              Selecciona una sede de RRHH para gestionar vacantes y evaluar postulantes.
            </p>
          </div>

          {!isLoading && !isError && totalCount > 0 && (
            <div className="flex items-center gap-2.5 self-start rounded-xl border border-slate-200/90 bg-white px-3.5 py-2 text-xs font-medium text-slate-600 shadow-2xs sm:self-auto dark:border-slate-800 dark:bg-slate-900/90 dark:text-slate-300">
              <Layers className="h-4 w-4 text-brand-500" />
              <span>
                <strong className="font-bold text-slate-900 dark:text-white">{allowedCount}</strong> de {totalCount} módulos habilitados
              </span>
            </div>
          )}
        </header>

        {/* Estado de error */}
        {isError && (
          <div
            role="alert"
            className="mt-8 flex items-center justify-between gap-4 rounded-2xl border border-red-200 bg-red-50/90 p-4 text-sm text-red-800 shadow-2xs dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200"
          >
            <span>No pudimos cargar tus áreas asignadas en este momento.</span>
            <button
              type="button"
              onClick={() => void refetch()}
              className="shrink-0 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-red-700"
            >
              Reintentar
            </button>
          </div>
        )}

        {/* Sin permisos */}
        {noneAllowed && (
          <div className="mt-8 rounded-2xl border border-sun-300 bg-sun-50/90 p-4 text-sm text-sun-900 shadow-2xs dark:border-sun-700/70 dark:bg-sun-950/40 dark:text-sun-200">
            Todavía no tienes áreas asignadas. Comunícate con el área de <strong>Sistemas</strong> para solicitar acceso.
          </div>
        )}

        {/* Subtítulo de sección */}
        <div className="mt-8 mb-4 flex items-center justify-between">
          <h2 className="text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">
            Sedes de RRHH
          </h2>
        </div>

        {/* Grid de Áreas */}
        <div className="grid gap-4 sm:grid-cols-2 lg:gap-5">
          {isLoading &&
            [0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-36 animate-pulse rounded-2xl border border-slate-200/70 bg-white/80 p-5 dark:border-slate-800 dark:bg-slate-900/60"
              />
            ))}

          {data?.map((m) => {
            const { Icon, tile } = moduleStyle(m.id, m.icono)

            const cardContent = (
              <>
                {/* Fila superior: Ícono + Badge / Acción */}
                <div className="flex items-start justify-between gap-3">
                  <span
                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset transition-transform duration-200 ${
                      m.allowed
                        ? `${tile} ring-black/5 group-hover:scale-105 dark:ring-white/10`
                        : 'bg-slate-100 text-slate-400 ring-slate-200/70 dark:bg-slate-800/80 dark:text-slate-500 dark:ring-slate-700/60'
                    }`}
                  >
                    <Icon className="h-6 w-6" aria-hidden="true" />
                  </span>

                  {m.allowed ? (
                    <span className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200/80 bg-slate-50 text-slate-400 transition-all duration-200 group-hover:border-brand-300 group-hover:bg-brand-50 group-hover:text-brand-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-500 dark:group-hover:border-brand-500/40 dark:group-hover:bg-brand-500/10 dark:group-hover:text-brand-400">
                      <ArrowUpRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </span>
                  ) : (
                    <span
                      title="Sin acceso"
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-200/70 text-slate-400 ring-1 ring-inset ring-slate-300/60 dark:bg-slate-800/80 dark:text-slate-500 dark:ring-slate-700/60"
                    >
                      <Lock className="h-4 w-4" strokeWidth={2.25} aria-label="Sin acceso" />
                    </span>
                  )}
                </div>

                {/* Cuerpo inferior: Nombre y descripción */}
                <div className="mt-5">
                  <h3
                    className={`text-lg font-bold tracking-tight transition-colors ${
                      m.allowed
                        ? 'text-slate-900 group-hover:text-brand-600 dark:text-white dark:group-hover:text-brand-400'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {m.nombre}
                  </h3>
                  <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500 dark:text-slate-400">
                    {m.allowed ? (
                      <>
                        <FolderOpen className="h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-slate-500" />
                        <span>Abrir carpetas y gestionar archivos</span>
                      </>
                    ) : (
                      <span>Solicita habilitación al área de Sistemas</span>
                    )}
                  </p>
                </div>
              </>
            )

            const cardCls =
              'group relative flex flex-col justify-between rounded-2xl border p-5 transition-all duration-200 focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:outline-none'
            return (
              <Link
                key={m.id}
                to={`/m/${m.id}`}
                className={`${cardCls} ${
                  m.allowed
                    ? 'border-slate-200/90 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.09),0_2px_8px_rgba(15,23,42,0.05)] hover:-translate-y-0.5 hover:border-brand-400/80 hover:shadow-[0_14px_28px_-8px_rgba(15,23,42,0.18)] dark:border-slate-800/90 dark:bg-slate-900/85 dark:shadow-none dark:hover:border-brand-500/60 dark:hover:bg-slate-900 dark:hover:shadow-[0_12px_28px_-8px_rgba(0,0,0,0.65)]'
                    : 'border-dashed border-slate-300/90 bg-slate-100/60 opacity-80 hover:opacity-100 dark:border-slate-800 dark:bg-slate-900/35'
                }`}
              >
                {cardContent}
              </Link>
            )
          })}
        </div>
      </div>
    </div>
  )
}
