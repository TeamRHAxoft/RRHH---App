import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { EMPRESAS, avanceDe } from '../../lib/estructuraOnboarding'
import { Barra, Estrellas } from './MiAvance'

const fecha = (f) => new Date(f).toLocaleDateString('es-AR')

/** RRHH ve cuánto lleva cada persona y qué opinó. */
export default function AvanceEquipo({ pasos, onClose }) {
  const [filas, setFilas] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let sigue = true
    Promise.all([supabase.from('onboarding_recorridos').select('*').order('nombre'), supabase.from('onboarding_avance').select('*')]).then(([r, a]) => {
      if (!sigue) return
      if (r.error || a.error) { setError((r.error || a.error).message); return }
      setFilas(r.data.map((p) => ({ ...p, avance: avanceDe(pasos, new Set(a.data.filter((x) => x.email === p.email).map((x) => x.paso)), p) })))
    })
    return () => { sigue = false }
  }, [pasos])
  const opinaron = (filas || []).filter((f) => f.puntaje)
  const promedio = opinaron.length && (opinaron.reduce((s, f) => s + f.puntaje, 0) / opinaron.length).toLocaleString('es-AR', { maximumFractionDigits: 1 })

  return (
    <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50 p-4">
      <div role="dialog" aria-label="Avance y opiniones" className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[92vh] flex flex-col">
        <div className="flex items-start justify-between p-5 border-b">
          <div><h3 className="font-bold text-ink">Avance y opiniones</h3><p className="text-sm text-ink-2">Aparece cada persona desde que le mandás el onboarding (en Ingresos y Egresos → Envíos) o marca su primer paso.</p></div>
          <button onClick={onClose} aria-label="Cerrar" className="text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
        </div>
        <div className="p-5 overflow-y-auto space-y-4">
          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
          {!filas && !error && <p className="text-sm text-ink-2">Cargando...</p>}
          {filas && !filas.length && <p className="text-sm text-ink-2">Todavía nadie empezó.</p>}
          {!!opinaron.length && <p className="text-sm text-ink-2">Puntaje promedio: <b className="text-ink">{promedio} de 5</b> ({opinaron.length === 1 ? '1 opinión' : `${opinaron.length} opiniones`})</p>}
          <ul className="space-y-3">
            {(filas || []).map((f) => (
              <li key={f.email} className="border border-line rounded-xl p-4 space-y-2">
                <div className="flex justify-between gap-3">
                  <div><b className="text-sm text-ink">{f.nombre}</b><p className="text-xs text-ink-2">{[f.empresa !== 'principal' && EMPRESAS.find((e) => e.id === f.empresa)?.nombre, f.area, f.equipo, f.puesto].filter(Boolean).join(' › ')}</p></div>
                  <div className="text-right"><b className="text-ink">{f.avance.pct}%</b><p className="text-xs text-ink-2">{f.avance.listos} de {f.avance.total} pasos</p></div>
                </div>
                <Barra pct={f.avance.pct} nombre={`Avance de ${f.nombre}`} />
                {f.puntaje ? (
                  <div className="text-sm text-ink-2 space-y-1 pt-1">
                    <p className="flex items-center gap-2"><Estrellas valor={f.puntaje} /><span className="text-xs">{fecha(f.opino_el)}</span></p>
                    {f.gusto && <p className="whitespace-pre-wrap break-words"><b>Le gustó:</b> {f.gusto}</p>}
                    {f.mejorar && <p className="whitespace-pre-wrap break-words"><b>Mejoraría:</b> {f.mejorar}</p>}
                  </div>
                ) : <p className="text-xs text-ink-3">Todavía no dejó su opinión.</p>}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  )
}
