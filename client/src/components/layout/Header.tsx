import { Link } from 'react-router-dom'
import { LogOut } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import Logo from '../Logo'
import ThemeToggle from '../ThemeToggle'

function initialsOf(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join('')
}

export default function Header() {
  const { user, logout } = useAuth()

  return (
    <header className="acrylic sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-slate-200/80 bg-white/80 px-4 dark:border-slate-800 dark:bg-slate-900/80">
      <Link to="/" className="shrink-0 rounded-xl" aria-label="Ir al inicio">
        <Logo />
      </Link>

      <div className="flex-1" />

      <div className="flex items-center gap-2">
        <ThemeToggle />
        <div className="mx-1 h-6 w-px bg-slate-200 dark:bg-slate-800" />
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-100 text-sm font-bold text-brand-800 dark:bg-brand-900 dark:text-brand-100">
            {initialsOf(user?.name ?? '')}
          </span>
          <div className="hidden text-left leading-tight lg:block">
            <p className="text-xs font-semibold">{user?.name}</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">{user?.email}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void logout()}
          aria-label="Cerrar sesión"
          title="Cerrar sesión"
          className="rounded-xl p-2.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-red-600 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-red-400"
        >
          <LogOut className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
    </header>
  )
}
