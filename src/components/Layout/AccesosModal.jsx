import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { X, Users, Trash2, Plus, Eye } from 'lucide-react'
import { ROLES, leerPersonas } from '../../lib/accesos'
import { normalizar } from '../../lib/evaluacionPersonal'

const input = 'border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400 bg-white'

/** RRHH decide quién entra a la app y como qué. "ayuda" explica cómo entra cada persona por primera vez. */
export default function AccesosModal({ miEmail, ayuda, onVerComo, onClose }) {
  const [lista, setLista] = useState(null)
  const [evals, setEvals] = useState([])
  const [texto, setTexto] = useState('')
  const [rol, setRol] = useState('colaborador')
  const [buscar, setBuscar] = useState('')
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const yo = (miEmail || '').toLowerCase()

  const cargar = async () => {
    const [a, e] = await Promise.all([supabase.from('accesos').select('*').order('nombre'), supabase.from('evaluaciones_personales').select('colaborador, lider')])
    if (a.error) setError(`Todavía no está preparada la base de datos para los accesos. (${a.error.message})`)
    setLista(a.data || []); setEvals(e.data || [])
  }
  useEffect(() => { const t = setTimeout(cargar, 0); return () => clearTimeout(t) }, [])

  const cuentas = useMemo(() => {
    const propias = {}, equipo = {}
    evals.forEach((e) => {
      const c = normalizar(e.colaborador), l = normalizar(e.lider)
      propias[c] = (propias[c] || 0) + 1
      if (l) (equipo[l] = equipo[l] || new Set()).add(c)
    })
    return { propias, equipo }
  }, [evals])
  const repetidos = useMemo(() => {
    const n = {}
    ;(lista || []).filter((p) => p.rol !== 'rrhh').forEach((p) => { const k = normalizar(p.nombre); n[k] = (n[k] || 0) + 1 })
    return n
  }, [lista])
  const detalle = (p) => {
    if (p.rol === 'rrhh') return null
    const k = normalizar(p.nombre)
    if (repetidos[k] > 1) return { alerta: true, texto: 'Hay dos personas con este nombre: verían las mismas evaluaciones. Agregale el segundo nombre, acá y en la evaluación.' }
    const partes = [p.rol === 'lider' && `${cuentas.equipo[k]?.size || 0} en su equipo`, cuentas.propias[k] === 1 ? '1 evaluación propia' : `${cuentas.propias[k] || 0} evaluaciones propias`].filter(Boolean)
    return { alerta: p.rol === 'lider' && !cuentas.equipo[k], texto: partes.join(' · ') }
  }

  const correr = async (consulta, listo) => {
    setOcupado(true); setError(''); setAviso('')
    const { error: err } = await consulta
    if (err) setError(err.message)
    else { setAviso(listo || ''); await cargar() }
    setOcupado(false)
    return !err
  }
  const agregar = async (e) => {
    e.preventDefault()
    const { personas, fallas } = leerPersonas(texto)
    if (fallas.length) { setError(`Falta el nombre o el mail en: «${fallas[0]}».`); return }
    const ya = personas.filter((p) => lista.some((x) => x.email === p.email))
    if (ya.length) { setError(`Ya tiene acceso: ${ya.map((p) => p.email).join(', ')}. Cambiale el tipo en la lista.`); return }
    if (!personas.length) return
    if (rol === 'rrhh' && !confirm(`¿Dar acceso de RRHH a ${personas.map((p) => p.nombre).join(', ')}? Van a poder ver y modificar todo.`)) return
    if (await correr(supabase.from('accesos').insert(personas.map((p) => ({ ...p, rol }))), personas.length === 1 ? 'Se agregó 1 persona.' : `Se agregaron ${personas.length} personas.`)) setTexto('')
  }
  const cambiarRol = (p, nuevo) => {
    if (nuevo === 'rrhh' && !confirm(`¿Dar acceso de RRHH a ${p.nombre}? Va a poder ver y modificar todo.`)) return
    correr(supabase.from('accesos').update({ rol: nuevo }).eq('email', p.email))
  }
  const cambiarNombre = (p, nombre) => {
    const n = nombre.trim().replace(/\s+/g, ' ')
    if (n && n !== p.nombre) correr(supabase.from('accesos').update({ nombre: n }).eq('email', p.email))
  }
  const quitar = (p) => {
    if (confirm(`¿Sacarle el acceso a ${p.nombre}? Deja de ver la app en el momento. Sus evaluaciones no se borran.`)) correr(supabase.from('accesos').delete().eq('email', p.email))
  }

  const q = normalizar(buscar)
  const visibles = (lista || []).filter((p) => !q || normalizar(p.nombre).includes(q) || p.email.includes(buscar.trim().toLowerCase()))

  return (
    <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50 p-4 text-ink">
      <div role="dialog" aria-label="Accesos" className="bg-white rounded-2xl shadow-xl w-full max-w-3xl max-h-[92vh] flex flex-col">
        <div className="flex items-start justify-between p-5 border-b">
          <div>
            <h3 className="font-bold flex items-center gap-2"><Users className="w-5 h-5 text-brand-500" />Accesos</h3>
            <p className="text-sm text-ink-2">Quién entra a la app y qué puede ver. Los cambios rigen en el momento.</p>
          </div>
          <button onClick={onClose} aria-label="Cerrar" className="text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
        </div>
        <div className="p-5 space-y-5 overflow-y-auto">
          <ul className="text-sm text-ink-2 space-y-0.5">{ROLES.map((r) => <li key={r.id}><b className="text-ink">{r.nombre}:</b> {r.detalle}</li>)}</ul>

          <form onSubmit={agregar} className="space-y-2 rounded-xl border border-line p-4">
            <label className="block text-sm font-semibold">Agregar personas
              <textarea rows={3} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={'Juan Pérez   jperez@axoft.com\nAna Gómez   agomez@axoft.com'} className={`${input} w-full mt-1 font-normal resize-y`} />
            </label>
            <p className="text-xs text-ink-2">Nombre y mail, una persona por renglón. Podés pegarlo desde Excel. El nombre tiene que ser el mismo que figura en las evaluaciones.</p>
            <div className="flex gap-2">
              <select value={rol} onChange={(e) => setRol(e.target.value)} aria-label="Tipo de acceso" className={input}>{ROLES.map((r) => <option key={r.id} value={r.id}>{r.nombre}</option>)}</select>
              <button disabled={ocupado || !texto.trim() || !lista} className="flex items-center gap-1.5 bg-brand-600 hover:bg-brand-700 text-white rounded-lg px-4 py-2 text-sm font-medium disabled:opacity-50"><Plus className="w-4 h-4" />Dar acceso</button>
            </div>
            {ayuda && <p className="text-xs text-ink-2">{ayuda}</p>}
          </form>
          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
          {aviso && <p role="status" className="text-sm text-green-700">{aviso}</p>}

          {lista?.length > 8 && <input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar por nombre o mail" aria-label="Buscar" className={`${input} w-full`} />}
          <ul className="divide-y divide-line border border-line rounded-xl">
            {!lista && <li className="p-4 text-sm text-ink-2">Cargando...</li>}
            {visibles.map((p) => {
              const d = detalle(p)
              return (
                <li key={p.email} className="flex items-center gap-3 px-3 py-2 flex-wrap">
                  <div className="flex-1 min-w-52">
                    <input key={p.nombre} defaultValue={p.nombre} maxLength={200} disabled={p.email === yo} onBlur={(e) => cambiarNombre(p, e.target.value)} aria-label={`Nombre de ${p.email}`} className="w-full text-sm font-medium rounded px-1 -ml-1 border border-transparent hover:border-line focus:border-brand-300 focus:outline-none" />
                    <p className="text-xs text-ink-3">{p.email}</p>
                    {d && <p className={`text-xs ${d.alerta ? 'text-orange-700' : 'text-ink-2'}`}>{d.texto}</p>}
                  </div>
                  {p.email === yo ? <span className="text-sm text-ink-2">RRHH (vos)</span> : (
                    <>
                      {p.rol !== 'rrhh' && <button onClick={() => onVerComo(p)} aria-label={`Ver la app como ${p.nombre}`} title="Ver la app como esta persona" className="p-1.5 text-gray-400 hover:text-brand-600"><Eye className="w-4 h-4" /></button>}
                      <select value={p.rol} disabled={ocupado} onChange={(e) => cambiarRol(p, e.target.value)} aria-label={`Acceso de ${p.nombre}`} className={`${input} py-1.5`}>{ROLES.map((r) => <option key={r.id} value={r.id}>{r.nombre}</option>)}</select>
                      <button onClick={() => quitar(p)} disabled={ocupado} aria-label={`Sacar el acceso a ${p.nombre}`} title="Sacar el acceso" className="p-1.5 text-gray-400 hover:text-red-500"><Trash2 className="w-4 h-4" /></button>
                    </>
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      </div>
    </div>
  )
}
