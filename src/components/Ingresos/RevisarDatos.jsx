import { useState } from 'react'
import { AlertTriangle, Eye, Pencil } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { mailValido } from '../../lib/mail'
import SelectLista from '../common/SelectLista'

const input = 'w-full mt-1 border border-gray-300 rounded-lg px-3 py-2 text-sm font-normal focus:outline-none focus:ring-2 focus:ring-brand-400 bg-white'
const LISTA = { puesto: 'puesto', area: 'area', lider: 'lider', solicitado_por: 'lider', fuente_reclutamiento: 'fuente' }
const boton = 'flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold disabled:opacity-50'

/** Los datos de la persona que salen en el envío. Se corrigen acá mismo y quedan también en la planilla de Ingresos. */
export default function RevisarDatos({ persona, datos, conFormulario, onVer, onEditando, recargar }) {
  const [valores, setValores] = useState(null) // corrigiendo
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  const faltan = datos.filter((d) => d.falta)
  const distintos = datos.filter((d) => d.enFormulario !== undefined)
  const editables = datos.filter((d) => d.id !== 'fin_prueba') // sale de la fecha de ingreso
  const editar = (v) => { setValores(v); setError(''); onEditando(!!v) }
  const set = (id, v) => { setValores((x) => ({ ...x, [id]: v })); setError('') }

  const guardar = async () => {
    const limpio = Object.fromEntries(Object.entries(valores).map(([k, v]) => [k, v.trim() || null]))
    const mal = Object.entries(limpio).some(([k, v]) => k.startsWith('mail_') && v && !mailValido(v))
    if (!limpio.nombre_apellido || mal) { setError(mal ? 'Hay un mail mal escrito.' : 'Falta el nombre y apellido.'); return }
    setGuardando(true)
    const { error: e } = await supabase.from('ingresos').update({ ...limpio, updated_at: new Date().toISOString() }).eq('id', persona.id)
    if (e) setError(`No se guardó: ${e.message}`)
    else { await recargar(); editar(null) }
    setGuardando(false)
  }
  const campo = ({ id, nombre }) => {
    const props = { 'aria-label': nombre, value: valores[id], className: input }
    return (
      <label key={id} className="text-sm font-medium text-gray-700">{nombre}
        {LISTA[id] ? <SelectLista {...props} lista={LISTA[id]} vacio="— Elegir —" onChange={(v) => set(id, v)} />
          : <input {...props} maxLength={200} type={id === 'fecha_estimada_ingreso' ? 'date' : id.startsWith('mail_') ? 'email' : 'text'} onChange={(e) => set(id, e.target.value)} />}
      </label>
    )
  }

  return (
    <section aria-label="Revisá antes de enviar" className={`rounded-xl border p-4 space-y-3 ${faltan.length ? 'border-red-300' : 'border-brand-200'}`}>
      <div className="flex items-center justify-between gap-3">
        <h4 className="font-semibold text-ink text-sm">{valores ? 'Corregir los datos' : 'Revisá antes de enviar'}</h4>
        {!valores && <button type="button" onClick={() => editar(Object.fromEntries(editables.map((d) => [d.id, String(persona[d.id] || '').slice(0, d.id === 'fecha_estimada_ingreso' ? 10 : undefined)])))} className="flex items-center gap-1 text-sm font-medium text-brand-600 hover:underline"><Pencil className="w-3.5 h-3.5" />Corregir</button>}
      </div>
      {valores ? <>
        <div className="grid sm:grid-cols-2 gap-3">{editables.map(campo)}</div>
        <p className="text-xs text-ink-2">También se corrige en la planilla de Ingresos.</p>
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <div className="flex gap-3">
          <button type="button" disabled={guardando} onClick={() => editar(null)} className={`${boton} border border-gray-300 text-gray-700 hover:bg-gray-50`}>Cancelar</button>
          <button type="button" disabled={guardando} onClick={guardar} className={`${boton} flex-1 bg-brand-600 hover:bg-brand-700 text-white`}>{guardando ? 'Guardando...' : 'Guardar los datos'}</button>
        </div>
      </> : <>
        <dl className="grid sm:grid-cols-2 gap-x-4 gap-y-2 text-sm">
          {datos.map((d) => <div key={d.id} className="min-w-0"><dt className="text-xs text-ink-2">{d.nombre}</dt>
            <dd className={`break-words ${d.valor ? 'font-medium text-ink' : d.falta ? 'font-semibold text-red-700' : 'text-ink-3'}`}>{d.valor || (d.falta ? 'Falta cargarlo' : 'Sin cargar (acá no se usa)')}</dd></div>)}
        </dl>
        {distintos.map((d) => <p key={d.id} className="flex gap-2 text-sm text-yellow-900 bg-yellow-50 rounded-lg px-3 py-2"><AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" /><span>El formulario ya está empezado y en «{d.nombre}» dice {d.enFormulario ? <b>{d.enFormulario}</b> : 'nada'}. Si está mal, corregilo también ahí, con «Seguir completándolo yo».</span></p>)}
        <button type="button" onClick={onVer} className={`${boton} w-full border border-brand-600 text-brand-600 hover:bg-brand-50`}><Eye className="w-4 h-4" />{conFormulario ? 'Ver el mail y el formulario que va a recibir' : 'Ver el mail que va a recibir'}</button>
      </>}
    </section>
  )
}
