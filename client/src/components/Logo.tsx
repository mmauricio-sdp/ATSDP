import { Sunrise } from 'lucide-react'

export default function Logo({ size = 'md' }: { size?: 'md' | 'lg' }) {
  const box = size === 'lg' ? 'h-12 w-12 rounded-2xl' : 'h-10 w-10 rounded-xl'
  return (
    <span className="flex items-center gap-3">
      <span
        className={`${box} flex shrink-0 items-center justify-center bg-red-600 text-white shadow-md shadow-red-600/25`}
      >
        <Sunrise className="h-6 w-6" aria-hidden="true" />
      </span>
      <span className="leading-tight">
        <span className="block text-lg font-extrabold tracking-tight text-brand-800 dark:text-brand-100">DocuLink ATS</span>
        <span className="block text-xs font-medium text-slate-500 dark:text-slate-400">SOL DEL PACÍFICO</span>
      </span>
    </span>
  )
}
