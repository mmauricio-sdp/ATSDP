import { ChevronLeft, ChevronRight } from 'lucide-react'

interface Props {
  pagina: number // 1-based
  total: number // elementos en total
  porPagina: number
  onCambio: (pagina: number) => void
}

// 1 … 4 5 [6] 7 8 … 20
function numeros(actual: number, ultima: number): (number | '…')[] {
  if (ultima <= 7) return Array.from({ length: ultima }, (_, i) => i + 1)
  const set = new Set([1, ultima, actual - 1, actual, actual + 1])
  const orden = [...set].filter((n) => n >= 1 && n <= ultima).sort((a, b) => a - b)
  const out: (number | '…')[] = []
  orden.forEach((n, i) => {
    if (i > 0 && n - orden[i - 1]! > 1) out.push('…')
    out.push(n)
  })
  return out
}

const base = 'inline-flex h-9 min-w-9 items-center justify-center rounded-lg px-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-40'

export default function Paginacion({ pagina, total, porPagina, onCambio }: Props) {
  const ultima = Math.max(1, Math.ceil(total / porPagina))
  if (total <= porPagina) return null
  const desde = (pagina - 1) * porPagina + 1
  const hasta = Math.min(total, pagina * porPagina)
  return (
    <nav aria-label="Paginación" className="flex flex-col items-center justify-between gap-3 sm:flex-row">
      <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
        Mostrando {desde}–{hasta} de {total}
      </p>
      <div className="flex items-center gap-1">
        <button type="button" className={`${base} text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800`} disabled={pagina <= 1} onClick={() => onCambio(pagina - 1)} aria-label="Página anterior">
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        </button>
        {numeros(pagina, ultima).map((n, i) =>
          n === '…' ? (
            <span key={`e${i}`} className="px-1 text-slate-400" aria-hidden="true">
              …
            </span>
          ) : (
            <button
              key={n}
              type="button"
              onClick={() => onCambio(n)}
              aria-current={n === pagina ? 'page' : undefined}
              className={`${base} ${n === pagina ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'}`}
            >
              {n}
            </button>
          )
        )}
        <button type="button" className={`${base} text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800`} disabled={pagina >= ultima} onClick={() => onCambio(pagina + 1)} aria-label="Página siguiente">
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </nav>
  )
}
