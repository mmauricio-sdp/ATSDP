import { Download } from 'lucide-react'
import { Modal, Notice, btnGhost, btnPrimary } from '../ui'

// Vista previa de un CV (PDF o imagen); Word solo se descarga. Se pide por id de postulante: el servidor valida la sede.
export default function CvPreview({ cv, onClose }: { cv: { id: number; nombre_archivo?: string; archivo?: string; mime: string }; onClose: () => void }) {
  const nombre = cv.nombre_archivo ?? cv.archivo ?? 'CV'
  const url = `/api/postulantes/${cv.id}/archivo`
  const esPdf = cv.mime === 'application/pdf'
  const esImagen = cv.mime.startsWith('image/')
  return (
    <Modal title={nombre} onClose={onClose} wide>
      {esPdf && <iframe src={url} title={nombre} className="h-[72vh] w-full rounded-xl border border-slate-200 dark:border-slate-700" />}
      {esImagen && <img src={url} alt={nombre} className="mx-auto max-h-[72vh] rounded-xl object-contain" />}
      {!esPdf && !esImagen && <Notice kind="info">Los documentos Word no tienen vista previa. Descárgalo para abrirlo.</Notice>}
      <div className="mt-4 flex justify-end gap-2">
        <a className={btnGhost} href={`${url}?download=1`}>
          <Download className="h-4 w-4" aria-hidden="true" /> Descargar
        </a>
        <button type="button" className={btnPrimary} onClick={onClose}>
          Cerrar
        </button>
      </div>
    </Modal>
  )
}
