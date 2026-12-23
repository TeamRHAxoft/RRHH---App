import { useState, useEffect, useRef } from 'react'
import { supabase } from '../../lib/supabase'
import { Plus, Trash2, X } from 'lucide-react'
import { useListas } from '../../lib/listas'
import SelectLista from '../common/SelectLista'
import { EGRESO_COLUMNS, TIPOS_EGRESO, asColumns } from '../../lib/columns'
import { BoolCell, DateCell, TextCell, SelectCell } from '../common/TableCells'
import ExportButtons from '../common/ExportButtons'

// Con `inicial` ya trae los datos de la persona. Desde un ingreso es un despido; desde la nómina (`conTipo`) se elige.
export function AddEgresoPanel({ year, inicial, conTipo, onClose, onAdded }) {
  const [form, setForm] = useState({
    nombre_apellido: '', area: '', puesto: '', fecha_ingreso: '', fecha_egreso: '', tipo_egreso: '', motivo: '', ...inicial,
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const nameRef = useRef(null)
  useEffect(() => { nameRef.current?.focus() }, [])

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const input = 'w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400 bg-white'

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (form.fecha_ingreso && form.fecha_egreso && form.fecha_egreso < form.fecha_ingreso) { setError('La fecha de egreso no puede ser anterior a la de ingreso.'); return }
    setLoading(true)
    const { error: err } = await supabase.from('egresos').insert([{
      ...form,
      area: form.area || null,
      puesto: form.puesto || null,
      tipo_egreso: form.tipo_egreso || null,
      motivo: form.motivo || null,
      fecha_ingreso: form.fecha_ingreso || null,
      fecha_egreso: form.fecha_egreso || null,
      year: form.fecha_egreso ? Number(form.fecha_egreso.slice(0, 4)) : year,
    }])
    setLoading(false)
    if (err) { setError(err.message); return }
    onAdded()
  }

  return (
    <div className="bg-white rounded-xl border border-line border-t-4 border-t-brand-500">
      <div className="flex items-center justify-between px-4 py-3 border-b border-line">
        <h3 className="font-semibold text-gray-800">{conTipo ? `Dar de baja a ${inicial.nombre_apellido}` : inicial ? `Desvincular a ${inicial.nombre_apellido}` : 'Nuevo egreso'}</h3>
        <button onClick={onClose} aria-label="Cerrar" className="text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
      </div>
      <form onSubmit={handleSubmit} className="p-4 space-y-3">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Nombre y apellido *</label>
          <input ref={nameRef} required value={form.nombre_apellido} onChange={set('nombre_apellido')} className={input} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Área</label>
            <SelectLista lista="area" value={form.area} onChange={(v) => setForm((f) => ({ ...f, area: v }))} className={input} />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Puesto</label>
            <SelectLista lista="puesto" value={form.puesto} onChange={(v) => setForm((f) => ({ ...f, puesto: v }))} className={input} />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Fecha de ingreso</label>
            <input type="date" value={form.fecha_ingreso} onChange={set('fecha_ingreso')} className={input} />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">{conTipo ? 'Fecha de egreso *' : inicial ? 'Fecha de desvinculación *' : 'Fecha de egreso'}</label>
            <input type="date" required={!!inicial} aria-label="Fecha de egreso" value={form.fecha_egreso} onChange={set('fecha_egreso')} className={input} />
          </div>
        </div>
        {(!inicial || conTipo) && <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Tipo de egreso{conTipo && ' *'}</label>
          <select required={!!conTipo} aria-label="Tipo de egreso" value={form.tipo_egreso} onChange={set('tipo_egreso')} className={input}>
            <option value="">—</option>{TIPOS_EGRESO.map((o) => <option key={o}>{o}</option>)}
          </select>
        </div>}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Motivo</label>
          <textarea rows={2} value={form.motivo} onChange={set('motivo')} className={`${input} resize-none`} aria-label="Motivo" placeholder={inicial && !conTipo ? 'Motivo de la desvinculación' : 'Ej: mejor propuesta salarial'} />
        </div>
        {error && <p className="text-red-500 text-xs">{error}</p>}
        <div className="flex gap-3 pt-1">
          <button type="button" onClick={onClose} className="flex-1 border border-gray-300 text-gray-700 rounded-lg py-2 text-sm hover:bg-gray-50">Cancelar</button>
          <button type="submit" disabled={loading} className="flex-1 bg-brand-600 hover:bg-brand-700 text-white rounded-lg py-2 text-sm font-medium disabled:opacity-50">
            {loading ? 'Guardando...' : conTipo ? 'Dar de baja' : inicial ? 'Desvincular' : 'Agregar'}
          </button>
        </div>
      </form>
    </div>
  )
}

export default function EgresosTable({ year }) {
  const { cambio } = useListas()
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [showAdd, setShowAdd] = useState(false)

  const load = () =>
    supabase.from('egresos').select('*').eq('year', year)
      .order('fecha_egreso', { ascending: true, nullsFirst: false })
      .then(({ data, error }) => {
        setLoadError(error ? error.message : '')
        setRows(data || [])
        setLoading(false)
      })

  useEffect(() => {
    supabase.from('egresos').select('*').eq('year', year)
      .order('fecha_egreso', { ascending: true, nullsFirst: false })
      .then(({ data, error }) => {
        setLoadError(error ? error.message : '')
        setRows(data || [])
        setLoading(false)
      })
  }, [year, cambio])

  const updateField = async (id, field, value) => {
    setRows((prev) => prev.map((r) => r.id === id ? { ...r, [field]: value } : r))
    await supabase.from('egresos').update({ [field]: value, updated_at: new Date() }).eq('id', id)
  }

  const handleDelete = async (id) => {
    if (!confirm('¿Eliminar este egreso?')) return
    setRows((prev) => prev.filter((r) => r.id !== id))
    await supabase.from('egresos').delete().eq('id', id)
  }

  const HEADER = 'bg-brand-600 text-white text-xs font-semibold px-3 py-2 whitespace-nowrap text-left'
  const CELL = 'px-3 py-2 border-b border-gray-100 align-middle'

  return (
    <div className="flex flex-col xl:flex-row gap-4 items-start">
      <div className="flex-1 min-w-0 w-full bg-white rounded-xl border border-line overflow-hidden">
        <div className="flex items-center justify-between gap-3 flex-wrap p-4 border-b border-gray-100">
          <p className="text-sm text-gray-500">{rows.length} egresos en {year}</p>
          <div className="flex items-center gap-2 flex-wrap">
            <ExportButtons
              disabled={loading || !!loadError}
              getExport={() => ({
                fileName: `Egresos ${year}`,
                title: `Egresos ${year}`,
                subtitle: `${rows.length} registros`,
                sections: [{ sheetName: 'Egresos', columns: asColumns(EGRESO_COLUMNS), rows }],
              })}
            />
            {!showAdd && (
              <button onClick={() => setShowAdd(true)} className="flex items-center gap-2 bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors">
                <Plus className="w-4 h-4" />
                Agregar egreso
              </button>
            )}
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center h-48 text-gray-400">Cargando...</div>
        ) : loadError ? (
          <div className="m-4 bg-amber-50 border border-amber-200 text-amber-800 rounded-xl p-4 text-sm">
            Todavía no está preparada la base de datos para Egresos. ({loadError})
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse" style={{ minWidth: '1200px' }}>
              <thead>
                <tr>
                  {Object.values(EGRESO_COLUMNS).map((h) => <th key={h} className={HEADER}>{h}</th>)}
                  <th className="bg-gray-100 px-3 py-2"></th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 ? (
                  <tr><td colSpan={11} className="text-center text-gray-400 text-sm py-12">No hay egresos cargados para {year}.</td></tr>
                ) : rows.map((row) => (
                  <tr key={row.id} className="hover:bg-gray-50">
                    <td className={CELL + ' font-medium'}><TextCell value={row.nombre_apellido} onChange={(v) => updateField(row.id, 'nombre_apellido', v)} /></td>
                    <td className={CELL}><SelectCell value={row.area} onChange={(v) => updateField(row.id, 'area', v)} lista="area" /></td>
                    <td className={CELL}><SelectCell value={row.puesto} onChange={(v) => updateField(row.id, 'puesto', v)} lista="puesto" /></td>
                    <td className={CELL}><DateCell value={row.fecha_ingreso} onChange={(v) => updateField(row.id, 'fecha_ingreso', v)} /></td>
                    <td className={CELL}><DateCell value={row.fecha_egreso} onChange={(v) => updateField(row.id, 'fecha_egreso', v)} /></td>
                    <td className={CELL}><SelectCell value={row.tipo_egreso} onChange={(v) => updateField(row.id, 'tipo_egreso', v)} options={TIPOS_EGRESO} /></td>
                    <td className={CELL}><TextCell value={row.motivo} onChange={(v) => updateField(row.id, 'motivo', v)} /></td>
                    <td className={CELL + ' text-center'}><BoolCell value={row.entrevista_salida} onChange={(v) => updateField(row.id, 'entrevista_salida', v)} /></td>
                    <td className={CELL + ' text-center'}><BoolCell value={row.recontratable} onChange={(v) => updateField(row.id, 'recontratable', v)} /></td>
                    <td className={CELL}><TextCell value={row.observaciones} onChange={(v) => updateField(row.id, 'observaciones', v)} /></td>
                    <td className={CELL + ' text-center'}>
                      <button onClick={() => handleDelete(row.id)} className="text-gray-300 hover:text-red-400"><Trash2 className="w-3.5 h-3.5" /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showAdd && (
        <aside className="w-full xl:w-96 shrink-0 xl:sticky xl:top-4">
          <AddEgresoPanel year={year} onClose={() => setShowAdd(false)} onAdded={() => { setShowAdd(false); load() }} />
        </aside>
      )}
    </div>
  )
}
