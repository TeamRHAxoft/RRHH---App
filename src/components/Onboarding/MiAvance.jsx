import { useState } from 'react'
import { Star } from 'lucide-react'
import { PUNTAJES } from '../../lib/estructuraOnboarding'

export function Barra({ pct, nombre }) {
  return (
    <div role="progressbar" aria-label={nombre} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} className="h-2.5 rounded-full bg-gray-100 overflow-hidden">
      <div className={`h-full rounded-full transition-all ${pct === 100 ? 'bg-green-500' : 'bg-brand-600'}`} style={{ width: `${pct}%` }} />
    </div>
  )
}

export function Estrellas({ valor }) {
  return <span className="inline-flex" role="img" aria-label={`${valor} de 5: ${PUNTAJES[valor - 1]}`}>{PUNTAJES.map((p, i) => <Star key={p} className={`w-4 h-4 ${i < valor ? 'fill-yellow-400 text-yellow-500' : 'text-gray-300'}`} />)}</span>
}

export function MiAvance({ avance: { total, listos, pct } }) {
  const faltan = total - listos
  return (
    <section aria-label="Tu avance" className="bg-white rounded-xl border border-line p-5 space-y-2">
      <div className="flex justify-between items-baseline gap-3 flex-wrap"><h3 className="font-semibold text-gray-800">Tu avance</h3><b className="text-lg text-ink">{pct}%</b></div>
      <Barra pct={pct} nombre="Tu avance" />
      <p className="text-sm text-ink-2">{faltan ? `Hiciste ${listos} de ${total} pasos. Te ${faltan === 1 ? 'falta 1' : `faltan ${faltan}`} (${100 - pct}%).` : '¡Completaste todos los pasos!'}</p>
    </section>
  )
}

/** Mini encuesta del final. Se puede cambiar después de enviada. */
export function MiOpinion({ guardada, bloqueado, onEnviar }) {
  const [f, setF] = useState({ puntaje: guardada?.puntaje || 0, gusto: guardada?.gusto || '', mejorar: guardada?.mejorar || '' })
  const [editando, setEditando] = useState(!guardada?.puntaje)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')
  const enviar = async (e) => {
    e.preventDefault(); setEnviando(true); setError('')
    try { await onEnviar(f); setEditando(false) } catch (x) { setError(x.message) }
    setEnviando(false)
  }
  const area = 'w-full mt-1 border border-gray-300 rounded-lg px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-brand-400 bg-white resize-y'
  return (
    <section aria-label="Tu opinión" className="bg-white rounded-xl border border-line p-5">
      <h3 className="font-semibold text-gray-800">¿Qué te pareció el onboarding?</h3>
      {!editando ? (
        <div className="mt-2 space-y-2 text-sm text-ink-2">
          <p>¡Gracias! Ya enviaste tu opinión.</p>
          <Estrellas valor={f.puntaje} />
          {f.gusto && <p className="whitespace-pre-wrap"><b>Te gustó:</b> {f.gusto}</p>}
          {f.mejorar && <p className="whitespace-pre-wrap"><b>Para mejorar:</b> {f.mejorar}</p>}
          {!bloqueado && <button type="button" onClick={() => setEditando(true)} className="text-brand-600 font-medium hover:underline">Cambiar mi opinión</button>}
        </div>
      ) : (
        <form onSubmit={enviar} className="mt-1 space-y-4">
          <p className="text-sm text-ink-2">Es opcional. La lee RRHH, con tu nombre, para mejorar los cursos y los pasos.</p>
          <fieldset disabled={bloqueado}>
            <legend className="text-sm font-medium text-ink mb-1">Puntaje</legend>
            <div className="flex items-center gap-1 flex-wrap">
              {PUNTAJES.map((p, i) => (
                <label key={p} title={p} className="cursor-pointer p-0.5 rounded focus-within:ring-2 focus-within:ring-brand-400">
                  <input type="radio" name="puntaje" className="sr-only" checked={f.puntaje === i + 1} onChange={() => setF({ ...f, puntaje: i + 1 })} aria-label={`${i + 1}: ${p}`} />
                  <Star className={`w-7 h-7 ${i < f.puntaje ? 'fill-yellow-400 text-yellow-500' : 'text-gray-300 hover:text-yellow-400'}`} />
                </label>
              ))}
              <span className="text-sm text-ink-2 ml-2">{PUNTAJES[f.puntaje - 1] || 'Elegí de 1 a 5'}</span>
            </div>
          </fieldset>
          <label className="block text-sm font-medium text-ink">¿Qué te gustó? <span className="font-normal text-ink-3">(opcional)</span>
            <textarea rows={2} maxLength={2000} disabled={bloqueado} value={f.gusto} onChange={(e) => setF({ ...f, gusto: e.target.value })} className={area} /></label>
          <label className="block text-sm font-medium text-ink">¿Qué mejorarías? <span className="font-normal text-ink-3">(opcional)</span>
            <textarea rows={2} maxLength={2000} disabled={bloqueado} value={f.mejorar} onChange={(e) => setF({ ...f, mejorar: e.target.value })} className={area} /></label>
          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
          <button disabled={bloqueado || enviando || !f.puntaje} className="bg-brand-600 hover:bg-brand-700 text-white rounded-lg px-5 py-2 text-sm font-medium disabled:opacity-50">{enviando ? 'Enviando...' : 'Enviar opinión'}</button>
        </form>
      )}
    </section>
  )
}
