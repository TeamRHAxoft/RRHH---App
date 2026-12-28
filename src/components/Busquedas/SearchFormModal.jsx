import { useState, useEffect, useRef } from 'react'
import { supabase } from '../../lib/supabase'
import { X } from 'lucide-react'
import { CONSULTORAS } from '../../lib/constants'
import { useListas } from '../../lib/listas'
import SelectLista from '../common/SelectLista'
import { MODALIDADES, PRIORIDADES, SENIORITIES } from '../../lib/busquedas'

const hoy = () => new Date().toISOString().slice(0, 10)

function Parte({ titulo, children }) {
  return (
    <fieldset className="border border-line rounded-xl p-4">
      <legend className="px-1.5 text-sm font-bold text-brand-700">{titulo}</legend>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">{children}</div>
    </fieldset>
  )
}

export default function SearchFormModal({ type, search, onClose, onSaved }) {
  const { listas } = useListas()
  const [form, setForm] = useState({
    name: search?.name || '',
    area: search?.area || '',
    seniority: search?.seniority || '',
    solicitante: search?.solicitante || '',
    consultora: search?.consultora || '',
    modalidad: search?.modalidad || '',
    ubicacion: search?.ubicacion || '',
    vacantes: search?.vacantes || 1,
    prioridad: search?.prioridad || 'Media',
    fecha_apertura: search?.fecha_apertura || hoy(),
    notes: search?.notes || '',
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const ref = useRef(null)
  useEffect(() => { ref.current?.focus() }, [])

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const input = 'w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400 bg-white'

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    const datos = {
      name: form.name.trim(),
      area: form.area || null,
      seniority: form.seniority || null,
      solicitante: form.solicitante.trim() || null,
      consultora: type === 'externa' ? (form.consultora.trim() || null) : null,
      modalidad: form.modalidad || null,
      ubicacion: form.ubicacion.trim() || null,
      vacantes: Math.max(1, Number(form.vacantes) || 1),
      prioridad: form.prioridad || null,
      fecha_apertura: form.fecha_apertura || null,
      notes: form.notes,
    }
    const { error: err } = search
      ? await supabase.from('searches').update(datos).eq('id', search.id)
      : await supabase.from('searches').insert([{ ...datos, type, status: 'activa' }])
    setLoading(false)
    if (err) { setError(err.message); return }
    onSaved()
    onClose()
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between px-5 py-4 border-b border-line sticky top-0 bg-white z-10">
          <h3 className="font-bold text-lg text-ink">
            {search ? 'Editar búsqueda' : `Nueva búsqueda ${type === 'externa' ? 'externa' : 'interna'}`}
          </h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 pb-0 space-y-4">
          <Parte titulo="El puesto">
          <div className="sm:col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-1">Puesto / búsqueda *</label>
            <input ref={ref} required maxLength={200} value={form.name} onChange={set('name')} className={input} placeholder="Ej: Desarrollador/a .NET Sr" />
          </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Área</label>
              <SelectLista lista="area" value={form.area} onChange={(v) => setForm((f) => ({ ...f, area: v }))} className={input} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Seniority</label>
              <select value={form.seniority} onChange={set('seniority')} className={input}>
                <option value="">—</option>
                {SENIORITIES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              <p className="text-[11px] text-gray-500 mt-1">{type === 'interna' ? 'Mando medio: evaluación de potencial. El resto: psicotécnico.' : 'SSR y SR habilitan las referencias laborales.'}</p>
            </div>
          </Parte>
          <Parte titulo="Quién la pide y cómo se trabaja">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Líder que la pidió</label>
              <input list="lideres-busqueda" maxLength={120} value={form.solicitante} onChange={set('solicitante')} className={input} />
              <datalist id="lideres-busqueda">{listas.lider.map((s) => <option key={s} value={s} />)}</datalist>
            </div>
            {type === 'externa' && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Consultora que toma la búsqueda</label>
                <input list="consultoras-busqueda" maxLength={120} value={form.consultora} onChange={set('consultora')} className={input} placeholder="Vacío si la hace RRHH" />
                <datalist id="consultoras-busqueda">{CONSULTORAS.filter((c) => c.startsWith('Consultora')).map((c) => <option key={c} value={c} />)}</datalist>
              </div>
            )}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Modalidad</label>
              <select value={form.modalidad} onChange={set('modalidad')} className={input}>
                <option value="">—</option>
                {MODALIDADES.map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Ubicación</label>
              <input maxLength={120} value={form.ubicacion} onChange={set('ubicacion')} className={input} placeholder="Ej: Oficina CABA" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Vacantes</label>
              <input type="number" min={1} max={99} value={form.vacantes} onChange={set('vacantes')} className={input} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Prioridad</label>
              <select value={form.prioridad} onChange={set('prioridad')} className={input}>
                {PRIORIDADES.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Fecha de apertura</label>
              <input type="date" value={form.fecha_apertura} onChange={set('fecha_apertura')} className={input} />
            </div>
          </Parte>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Notas</label>
            <textarea rows={3} value={form.notes} onChange={set('notes')} className={`${input} resize-none`} placeholder="Perfil, requisitos, etc." />
          </div>
          {error && <p className="text-red-500 text-xs">{error}</p>}
          <div className="flex gap-3 sticky bottom-0 bg-white border-t border-line -mx-5 px-5 py-3">
            <button type="button" onClick={onClose} className="flex-1 border border-gray-300 text-gray-700 rounded-lg py-2 text-sm hover:bg-gray-50">Cancelar</button>
            <button type="submit" disabled={loading} className="flex-1 bg-brand-600 hover:bg-brand-700 text-white rounded-lg py-2 text-sm font-medium disabled:opacity-50">
              {loading ? 'Guardando...' : search ? 'Guardar' : 'Crear búsqueda'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
