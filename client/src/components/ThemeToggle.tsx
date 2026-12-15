import { Moon, Sun } from 'lucide-react'
import { useTheme } from '../context/ThemeContext'

// Interruptor con sol y luna siempre visibles: se entiende a simple vista que hay modo claro/oscuro.
export default function ThemeToggle({ className = '' }: { className?: string }) {
  const { theme, toggle } = useTheme()
  const dark = theme === 'dark'
  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      onClick={toggle}
      aria-label="Modo oscuro"
      title={dark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
      className={`relative flex h-9 w-[72px] shrink-0 items-center gap-0.5 rounded-full border border-slate-300 bg-slate-100 px-0.5 shadow-sm transition-colors hover:border-brand-500 dark:border-slate-600 dark:bg-slate-800 dark:hover:border-brand-400 ${className}`}
    >
      <span
        aria-hidden="true"
        className={`absolute left-0.5 top-0.5 h-8 w-8 rounded-full bg-white shadow-md ring-1 ring-black/5 transition-transform duration-300 dark:bg-slate-600 dark:ring-white/10 ${dark ? 'translate-x-[34px]' : ''}`}
      />
      <span className={`relative flex h-8 w-8 items-center justify-center transition-colors ${dark ? 'text-slate-500' : 'text-amber-500'}`}>
        <Sun className="h-[18px] w-[18px]" aria-hidden="true" />
      </span>
      <span className={`relative flex h-8 w-8 items-center justify-center transition-colors ${dark ? 'text-sky-300' : 'text-slate-400'}`}>
        <Moon className="h-[18px] w-[18px]" aria-hidden="true" />
      </span>
    </button>
  )
}
