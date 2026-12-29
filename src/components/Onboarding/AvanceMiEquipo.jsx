import { useEffect, useState } from 'react'
import { Users } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import AvancePersona from './AvancePersona'

const NO_ESTA = ['PGRST202', 'PGRST205', '42883', '42P01'] // falta correr onboarding_equipo.sql: no se muestra nada

/** El líder ve cuánto llevan las personas que ingresaron a su equipo. "comoOtro": mail del líder que está mirando RRHH. */
export default function AvanceMiEquipo({ comoOtro }) {
  const [datos, setDatos] = useState(null) // { personas, pasos }
  const [error, setError] = useState('')
  useEffect(() => {
    let sigue = true
    Promise.all([supabase.rpc('onboarding_equipo', comoOtro ? { persona: comoOtro } : {}), supabase.from('onboarding_recursos').select('*').order('orden')]).then(([e, p]) => {
      if (!sigue) return
      const err = e.error || p.error
      if (err) { if (!NO_ESTA.includes(err.code)) setError(err.message); return }
      setDatos({ personas: e.data || [], pasos: p.data || [] })
    })
    return () => { sigue = false }
  }, [comoOtro])

  if (error) return <p role="alert" className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">No se pudo cargar el avance de tu equipo: {error}</p>
  if (!datos) return null
  return (
    <section aria-label="Lo que completó tu equipo" className="bg-white rounded-xl border border-line p-5 space-y-3">
      <div>
        <h3 className="font-semibold text-gray-800 flex items-center gap-2"><Users className="w-4 h-4 text-brand-600" />Lo que completó tu equipo</h3>
        <p className="text-sm text-ink-2">{datos.personas.length ? 'Esto lo marcó cada colaborador desde su usuario. Aparecen quienes ingresaron en el último año.' : 'Cuando RRHH le mande el onboarding a alguien de tu equipo, acá vas a ver cuánto lleva.'}</p>
      </div>
      <ul className="space-y-3">
        {datos.personas.map((p, i) => (
          <li key={i} className="border border-line rounded-xl p-4 space-y-2">
            <div>
              <b className="text-sm text-ink">{p.nombre}</b>
              <p className="text-xs text-ink-2">{[[p.area, p.equipo, p.puesto].filter(Boolean).join(' › '), p.ingreso && `ingreso ${p.ingreso.slice(0, 10).split('-').reverse().join('/')}`].filter(Boolean).join(' · ')}</p>
            </div>
            <AvancePersona nombre={p.nombre} lugar={p} pasos={datos.pasos} hechos={p.hechos} />
          </li>
        ))}
      </ul>
    </section>
  )
}
