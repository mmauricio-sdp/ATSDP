import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react'

interface PagerProps {
  page: number // 1..pages
  pages: number
  total: number
  pageSize: number
  onPage: (page: number) => void
  label?: string
}

const BTN =
  'inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200/80 bg-white text-slate-600 transition-colors hover:border-brand-400/80 hover:text-brand-700 focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-slate-200/80 disabled:hover:text-slate-600 sm:h-8 sm:w-8 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-brand-500/60 dark:hover:text-brand-200 dark:disabled:hover:border-slate-800 dark:disabled:hover:text-slate-300'

// Paginador compacto: «1–36 de 900  « ‹ 1 / 25 › »». Con una sola página no se muestra.
export default function Pager({ page, pages, total, pageSize, onPage, label = 'Paginación' }: PagerProps) {
  if (pages <= 1) return null
  const from = (page - 1) * pageSize + 1
  const to = Math.min(page * pageSize, total)
  return (
    <nav aria-label={label} className="flex items-center justify-between gap-3 sm:justify-end">
      <span className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
        {from}–{to} de {total}
      </span>
      <div className="flex items-center gap-1">
        <button type="button" onClick={() => onPage(1)} disabled={page === 1} aria-label="Primera página" title="Primera página" className={BTN}>
          <ChevronsLeft className="h-4 w-4" aria-hidden="true" />
        </button>
        <button type="button" onClick={() => onPage(page - 1)} disabled={page === 1} aria-label="Página anterior" title="Página anterior" className={BTN}>
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        </button>
        <span aria-live="polite" className="min-w-[4rem] text-center text-xs font-semibold text-slate-700 tabular-nums dark:text-slate-200">
          {page} / {pages}
        </span>
        <button type="button" onClick={() => onPage(page + 1)} disabled={page === pages} aria-label="Página siguiente" title="Página siguiente" className={BTN}>
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
        <button type="button" onClick={() => onPage(pages)} disabled={page === pages} aria-label="Última página" title="Última página" className={BTN}>
          <ChevronsRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </nav>
  )
}
