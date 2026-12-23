import { useState } from 'react'
import { X, Trash2, UserMinus } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import SelectLista from '../common/SelectLista'
import { CAMPOS, NOMBRE_CAMPO, ORIGEN, guardarPlan, registrar } from '../../lib/nomina'
import { normalizar } from '../../lib/evaluacionPersonal'
import { hoy, fecha } from '../../lib/enviosIngreso'

const input = 'w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400 bg-white'
const LISTA = { area: 'area', puesto: 'puesto', lider: 'lider' }

/** persona null = agregar a mano. Los cambios de puesto, área, equipo y líder quedan en el historial. */
export default function FichaPersona({ persona, personas, cambios, equipos, onClose, onGuardado, onBaja }) {
  const [form, setForm] = useState(() => Object.fromEntries(CAMPOS.map((c) => [c.id, (c.id === 'fecha_ingreso' ? persona?.[c.id]?.slice(0, 10) : persona?.[c.id]) || ''])))
  const [dia, setDia] = useState(hoy())
  const [correccion, setCorreccion] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')

  const cambiados = persona ? CAMPOS.filter((c) => form[c.id].trim() !== (c.id === 'fecha_ingreso' ? persona[c.id]?.slice(0, 10) || '' : persona[c.id] || '')) : []
  const difs = cambiados.map((c) => ({ campo: c.id, antes: persona[c.id] || null, despues: form[c.id].trim() || null }))
  const alHistorial = registrar(persona?.id, difs, dia, 'manual', () => '')

  const guardar = async (e) => {
    e.preventDefault()
    const igual = personas.find((p) => p.id !== persona?.id && normalizar(p.nombre_apellido) === normalizar(form.nombre_apellido))
    if (igual && (!persona || cambiados.some((c) => c.id === 'nombre_apellido')) && !confirm(`Ya hay alguien que se llama ${igual.nombre_apellido} en la nómina. ¿Guardar igual?`)) return
    setGuardando(true); setError('')
    const datos = Object.fromEntries(CAMPOS.map((c) => [c.id, form[c.id].trim() || null]))
    const momento = new Date().toISOString()
    try {
      await guardarPlan(supabase, {
        personas: [{ id: persona?.id || crypto.randomUUID(), ...datos, created_at: persona?.created_at || momento, updated_at: momento }],
        cambios: persona && !correccion ? registrar(persona.id, difs, dia, 'manual') : [],
      })
      onGuardado()
    } catch (err) { setError(err.message); setGuardando(false) }
  }
  const quitar = async () => {
    if (!confirm(`¿Quitar a ${persona.nombre_apellido} de la nómina? Se borra también su historial de cambios. Si se fue de la empresa, usá «Dar de baja».`)) return
    const { error: err } = await supabase.from('nomina').delete().eq('id', persona.id)
    if (err) setError(`No se quitó: ${err.message}`); else onGuardado()
  }
  const borrarCambio = async (c) => {
    if (!confirm('¿Sacar este cambio del historial? Los datos de la persona no se modifican.')) return
    const { error: err } = await supabase.from('nomina_cambios').delete().eq('id', c.id)
    if (err) setError(`No se borró: ${err.message}`); else onGuardado(true)
  }

  const linea = persona ? [
    ...(persona.fecha_ingreso ? [{ id: 'ingreso', fecha: persona.fecha_ingreso, texto: 'Ingresó a la empresa' }] : []),
    ...cambios.map((c) => ({ ...c, cambio: true })),
    ...(persona.egreso ? [{ id: 'egreso', fecha: persona.egreso.fecha_egreso, texto: ['Egreso', persona.egreso.tipo_egreso, persona.egreso.motivo].filter(Boolean).join(' · ') }] : []),
  ].sort((a, b) => (b.fecha || '9').localeCompare(a.fecha || '9') || (b.created_at || '').localeCompare(a.created_at || '')) : []

  return (
    <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50 p-4">
      <form onSubmit={guardar} role="dialog" aria-label={persona ? `Ficha de ${persona.nombre_apellido}` : 'Agregar persona'} className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[92vh] flex flex-col">
        <div className="flex items-start justify-between p-5 border-b">
          <div>
            <h3 className="font-bold text-ink">{persona ? persona.nombre_apellido : 'Agregar persona'}</h3>
            {persona && !persona.activo && <p className="text-sm text-red-700">Ya no está en la empresa.</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
        </div>
        <div className="p-5 space-y-5 overflow-y-auto">
          <div className="grid sm:grid-cols-2 gap-3">
            {CAMPOS.map((c) => {
              const props = { 'aria-label': c.nombre, className: input }
              return (
                <div key={c.id}>
                  <p className="text-sm font-medium text-gray-700 mb-1">{c.nombre}{c.id === 'nombre_apellido' && ' *'}</p>
                  {LISTA[c.id]
                    ? <SelectLista lista={LISTA[c.id]} value={form[c.id]} onChange={(v) => setForm((f) => ({ ...f, [c.id]: v }))} {...props} />
                    : <input type={c.id === 'fecha_ingreso' ? 'date' : 'text'} list={c.id === 'equipo' ? 'nomina-equipos' : undefined} required={c.id === 'nombre_apellido'} maxLength={c.max} value={form[c.id]} onChange={(e) => setForm((f) => ({ ...f, [c.id]: e.target.value }))} {...props} />}
                </div>
              )
            })}
            <datalist id="nomina-equipos">{equipos.map((x) => <option key={x} value={x} />)}</datalist>
          </div>
          {alHistorial.length > 0 && (
            <div className="bg-brand-50 rounded-lg p-4 space-y-2 text-sm text-ink">
              <p><b>Queda en el historial:</b> {alHistorial.map((c) => `${NOMBRE_CAMPO[c.campo]}: ${c.antes} → ${c.despues || 'sin dato'}`).join(' · ')}</p>
              {!correccion && <label className="flex items-center gap-2 flex-wrap">Desde el <input type="date" required value={dia} onChange={(e) => setDia(e.target.value)} aria-label="Fecha del cambio" className="border border-gray-300 rounded-lg px-2 py-1 bg-white" /></label>}
              <label className="flex items-center gap-2"><input type="checkbox" checked={correccion} onChange={(e) => setCorreccion(e.target.checked)} />Es solo una corrección, no lo anotes en el historial</label>
            </div>
          )}
          {persona && (
            <div>
              <h4 className="font-semibold text-ink mb-2">Historial</h4>
              {linea.length === 0 ? <p className="text-sm text-ink-2">Todavía no hay cambios.</p> : (
                <ol className="border-l-2 border-line pl-4 space-y-3">
                  {linea.map((c) => (
                    <li key={c.id} className="text-sm flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs text-ink-2">{c.fecha ? fecha(c.fecha) : 'Sin fecha'}{c.cambio && ` · ${ORIGEN[c.origen]}`}</p>
                        <p className="text-ink">{c.cambio ? <><b>{NOMBRE_CAMPO[c.campo]}:</b> {c.antes || 'sin dato'} → {c.despues || 'sin dato'}</> : c.texto}</p>
                      </div>
                      {c.cambio && <button type="button" onClick={() => borrarCambio(c)} aria-label={`Sacar del historial ${NOMBRE_CAMPO[c.campo]} ${c.despues || ''}`} className="text-gray-400 hover:text-red-500"><Trash2 className="w-4 h-4" /></button>}
                    </li>
                  ))}
                </ol>
              )}
            </div>
          )}
        </div>
        <div className="p-5 border-t space-y-3">
          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
          <div className="flex items-center gap-3 flex-wrap">
            {persona && !persona.egreso && <button type="button" onClick={onBaja} className="flex items-center gap-1.5 text-sm font-semibold text-red-700 border border-red-200 bg-red-50 hover:bg-red-100 rounded-lg px-3 py-2"><UserMinus className="w-4 h-4" />Dar de baja</button>}
            {persona && <button type="button" onClick={quitar} className="text-sm text-ink-2 hover:text-red-600 underline">Quitar de la nómina</button>}
            <div className="ml-auto flex gap-3">
              <button type="button" onClick={onClose} className="border border-gray-300 text-gray-700 rounded-lg px-5 py-2 text-sm hover:bg-gray-50">{cambiados.length || !persona ? 'Cancelar' : 'Cerrar'}</button>
              <button type="submit" disabled={guardando || (persona && !cambiados.length)} className="bg-brand-600 hover:bg-brand-700 text-white rounded-lg px-5 py-2 text-sm font-medium disabled:opacity-50">{guardando ? 'Guardando...' : persona ? 'Guardar' : 'Agregar'}</button>
            </div>
          </div>
        </div>
      </form>
    </div>
  )
}
