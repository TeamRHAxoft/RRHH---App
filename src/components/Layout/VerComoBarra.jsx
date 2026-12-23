import { useEffect, useState } from 'react'
import { Eye, LogOut } from 'lucide-react'
import { supabase } from '../../lib/supabase'

const MODOS = [{ id: 'lider', nombre: 'Líder' }, { id: 'colaborador', nombre: 'Colaborador' }]

/** RRHH mira la app como la ve otra persona. "vista" es { rol, email }; onDatos recibe lo que la base le mostraría a esa persona. */
export default function VerComoBarra({ vista, onCambiar, onDatos, onSalir }) {
  const [personas, setPersonas] = useState(null)
  const [error, setError] = useState('')
  const { rol, email } = vista
  const deRol = (r) => (personas || []).filter((p) => p.rol === r)

  useEffect(() => {
    let vivo = true
    supabase.from('accesos').select('*').order('nombre').then(({ data, error: e }) => {
      if (!vivo) return
      if (e) setError(`No se pudieron cargar los accesos: ${e.message}`)
      setPersonas((data || []).filter((p) => p.rol !== 'rrhh'))
    })
    return () => { vivo = false }
  }, [])

  // Al entrar o cambiar de modo sin elegir a nadie, arranca con la primera persona que tenga ese acceso
  useEffect(() => {
    if (!personas || email !== undefined) return
    onCambiar({ rol, email: personas.find((p) => p.rol === rol)?.email || '' })
  }, [personas, rol, email, onCambiar])

  useEffect(() => {
    if (email === undefined) return
    let vivo = true
    const vacio = { rol, email, nombre: MODOS.find((m) => m.id === rol).nombre, evaluaciones: [], formularios: [] }
    const pedir = email ? supabase.rpc('ver_como', { persona: email }) : Promise.resolve({ data: vacio })
    pedir.then(({ data, error: e }) => {
      if (!vivo) return
      setError(!e ? '' : e.code === 'PGRST202' ? 'Falta correr ver_como.sql en Supabase. Mientras tanto se ven las pantallas sin datos.' : `No se pudo cargar esta vista: ${e.message}`)
      onDatos(e ? vacio : { ...data, email })
    })
    return () => { vivo = false }
  }, [rol, email, onDatos])

  return (
    <div role="region" aria-label="Ver como" className="bg-yellow-50 border-b border-yellow-300 px-5 py-2 flex items-center gap-x-4 gap-y-2 flex-wrap text-sm text-ink">
      <span className="flex items-center gap-1.5 font-semibold"><Eye className="w-4 h-4" />Estás viendo la app como</span>
      <div role="group" aria-label="Modo" className="flex gap-1">
        {MODOS.map((m) => (
          <button key={m.id} type="button" aria-pressed={rol === m.id} onClick={() => rol !== m.id && onCambiar({ rol: m.id })}
            className={`px-3 py-1.5 rounded-lg border ${rol === m.id ? 'bg-brand-600 border-brand-600 text-white font-semibold' : 'bg-white border-gray-300 hover:border-brand-400'}`}>{m.nombre}</button>
        ))}
      </div>
      {deRol(rol).length > 0 ? (
        <select value={email || ''} onChange={(e) => onCambiar({ rol, email: e.target.value })} aria-label="Persona" className="border border-gray-300 rounded-lg px-3 py-1.5 bg-white max-w-full">
          {deRol(rol).map((p) => <option key={p.email} value={p.email}>{p.nombre} ({p.email})</option>)}
          <option value="">Sin elegir persona (pantallas vacías)</option>
        </select>
      ) : personas && !error && <span className="text-ink-2">Todavía no le diste este acceso a nadie: las pantallas están vacías.</span>}
      <span className="text-ink-2">Solo para mirar: no se guarda nada.</span>
      <button type="button" onClick={onSalir} className="ml-auto flex items-center gap-1.5 border border-brand-600 text-brand-600 bg-white hover:bg-brand-50 font-semibold rounded-lg px-3 py-1.5"><LogOut className="w-4 h-4" />Volver a RRHH</button>
      {error && <p role="alert" className="basis-full text-red-600">{error}</p>}
    </div>
  )
}
