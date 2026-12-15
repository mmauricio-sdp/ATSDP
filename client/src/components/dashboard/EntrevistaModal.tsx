import type { CandidatoResultado } from '../../lib/types'
import { Modal, Notice, btnPrimary } from '../ui'

export default function EntrevistaModal({ cand, onClose }: { cand: CandidatoResultado; onClose: () => void }) {
  return (
    <Modal title={`Guía de entrevista · ${cand.nombre ?? cand.archivo}`} onClose={onClose}>
      {cand.preguntas_entrevista.length === 0 ? (
        <Notice kind="info">La IA no sugirió preguntas para este candidato.</Notice>
      ) : (
        <ol className="space-y-3 text-sm text-slate-700 dark:text-slate-200">
          {cand.preguntas_entrevista.map((p, i) => (
            <li key={p.pregunta} className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
              <span className="text-xs font-bold tracking-wider text-brand-700 uppercase dark:text-brand-300">
                {i + 1}. {p.tema}
              </span>
              <p className="mt-1">{p.pregunta}</p>
            </li>
          ))}
        </ol>
      )}
      <div className="mt-4 flex justify-end">
        <button type="button" className={btnPrimary} onClick={onClose}>
          Cerrar
        </button>
      </div>
    </Modal>
  )
}
