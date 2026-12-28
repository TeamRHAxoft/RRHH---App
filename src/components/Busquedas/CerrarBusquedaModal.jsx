import { useState } from 'react'
import { MOTIVOS_CIERRE } from '../../lib/busquedas'

// Pregunta por qué se cierra la búsqueda antes de pasarla al historial
export default function CerrarBusquedaModal({ nombre, onClose, onCerrar }) {
  const [motivo, setMotivo] = useState(MOTIVOS_CIERRE[0])
  const [otro, setOtro] = useState('')
  const [guardando, setGuardando] = useState(false)

  const guardar = async (e) => {
    e.preventDefault()
    setGuardando(true)
    await onCerrar(motivo === 'Otro' ? otro.trim() || motivo : motivo)
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <form onSubmit={guardar} onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl shadow-xl w-full max-w-sm p-5">
        <h3 className="font-bold text-ink">¿Por qué se cierra la búsqueda?</h3>
        <p className="text-sm text-gray-500 mt-1">{nombre}. Queda guardada en el historial.</p>
        <div className="mt-4 space-y-1.5">
          {MOTIVOS_CIERRE.map((m) => (
            <label key={m} className={`flex items-center gap-2.5 border rounded-lg px-3 py-2 text-sm cursor-pointer ${motivo === m ? 'border-brand-500 bg-brand-50 font-semibold text-brand-800' : 'border-line text-gray-700 hover:bg-gray-50'}`}>
              <input type="radio" name="motivo-cierre" checked={motivo === m} onChange={() => setMotivo(m)} className="accent-brand-600" />{m}
            </label>
          ))}
          {motivo === 'Otro' && (
            <input autoFocus maxLength={200} value={otro} onChange={(e) => setOtro(e.target.value)} placeholder="Contá el motivo" className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400" />
          )}
        </div>
        <div className="flex gap-3 mt-5">
          <button type="button" onClick={onClose} className="flex-1 border border-gray-300 text-gray-700 rounded-lg py-2 text-sm hover:bg-gray-50">Cancelar</button>
          <button type="submit" disabled={guardando} className="flex-1 bg-brand-600 hover:bg-brand-700 text-white rounded-lg py-2 text-sm font-medium disabled:opacity-50">Cerrar búsqueda</button>
        </div>
      </form>
    </div>
  )
}
