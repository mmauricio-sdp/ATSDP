import { useEffect, useRef, useState } from 'react'
import type { PDFDocumentLoadingTask, RenderTask } from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'
import { Spinner } from '../ui'

const MAX_PAGES = 5 // la vista previa es una ficha pequeña: el resto se ve con "Abrir"

// Descarga pdf.js y su worker en segundo plano para que el primer PDF abierto no espere por ellos.
export function warmPdfViewer() {
  void import('pdfjs-dist/legacy/build/pdf.mjs')
  void fetch(workerUrl).catch(() => undefined)
}

// Visor de PDF propio (pdf.js): dibuja las páginas en canvas, así funciona igual en móviles
// (Chrome Android no trae visor de PDF embebido) y en escritorio, sin depender de un <iframe>.
export default function PdfViewer({ url, title }: { url: string; title: string }) {
  const box = useRef<HTMLDivElement>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [extra, setExtra] = useState(0)

  useEffect(() => {
    const host = box.current
    if (!host) return
    let cancelled = false
    let loading: PDFDocumentLoadingTask | null = null
    let task: RenderTask | null = null
    host.replaceChildren()
    setState('loading')
    setExtra(0)

    ;(async () => {
      // El archivo y pdf.js (con su worker) se descargan a la vez, no uno después del otro.
      const [pdfjs, bytes] = await Promise.all([
        import('pdfjs-dist/legacy/build/pdf.mjs'),
        fetch(url, { credentials: 'same-origin' }).then((r) => {
          if (!r.ok) throw new Error(String(r.status))
          return r.arrayBuffer()
        }),
        fetch(workerUrl).catch(() => undefined), // deja el worker en caché antes de que pdf.js lo pida
      ])
      pdfjs.GlobalWorkerOptions.workerSrc = workerUrl
      loading = pdfjs.getDocument({ data: new Uint8Array(bytes) })
      const doc = await loading.promise
      if (cancelled) return
      const pages = Math.min(doc.numPages, MAX_PAGES)
      setExtra(doc.numPages - pages)
      const cssWidth = host.clientWidth || 300
      const dpr = Math.min(window.devicePixelRatio || 1, 2)

      for (let n = 1; n <= pages; n += 1) {
        const page = await doc.getPage(n)
        if (cancelled) return
        const base = page.getViewport({ scale: 1 })
        const viewport = page.getViewport({ scale: (cssWidth / base.width) * dpr })
        const canvas = document.createElement('canvas')
        canvas.width = Math.floor(viewport.width)
        canvas.height = Math.floor(viewport.height)
        canvas.setAttribute('role', 'img')
        canvas.setAttribute('aria-label', `${title}, página ${n} de ${doc.numPages}`)
        canvas.className = 'block w-full border-b border-slate-200 bg-white last:border-b-0 dark:border-slate-700'
        host.appendChild(canvas)
        task = page.render({ canvas, viewport })
        await task.promise
        if (n === 1) setState('ready')
      }
    })().catch(() => {
      if (!cancelled) setState('error')
    })

    return () => {
      cancelled = true
      task?.cancel()
      void loading?.destroy()
    }
  }, [url, title])

  return (
    <div className="relative">
      {state === 'loading' && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/80 dark:bg-slate-900/80">
          <Spinner />
        </div>
      )}
      {state === 'error' && (
        <p className="p-4 text-center text-xs text-slate-500 dark:text-slate-400">
          No se pudo mostrar la vista previa. Usa "Abrir" o "Descargar".
        </p>
      )}
      <div ref={box} className={`max-h-80 min-h-24 overflow-y-auto bg-slate-100 dark:bg-slate-950 ${state === 'error' ? 'hidden' : ''}`} />
      {extra > 0 && state === 'ready' && (
        <p className="border-t border-slate-200 p-2 text-center text-[11px] text-slate-400 dark:border-slate-800 dark:text-slate-500">
          Se muestran las primeras {MAX_PAGES} páginas. Usa "Abrir" para ver las {extra} restantes.
        </p>
      )}
    </div>
  )
}
