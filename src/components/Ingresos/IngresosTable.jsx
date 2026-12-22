import { useState, useEffect } from 'react'
import { BoolCell, DateCell, TextCell, SelectCell } from '../common/TableCells'
import { supabase } from '../../lib/supabase'
import { Plus, Trash2 } from 'lucide-react'
import AddIngresoModal from './AddIngresoModal'
import ExportButtons from '../common/ExportButtons'
import { hoy, registroDe } from '../../lib/enviosIngreso'
import { INGRESO_COLUMNS, asColumns } from '../../lib/columns'
import { AREAS, SOLICITANTES, PUESTOS, FUENTES_RECLUTAMIENTO } from '../../lib/constants'

// La del período de prueba ya tiene su columna en la tabla
const FECHAS_ENVIO = [
  { id: 'confirmacion', titulo: 'Envío confirmación de ingreso' },
  { id: 'induccion', titulo: 'Envío inducción / manual' },
  { id: 'encuesta', titulo: 'Envío encuesta de Academia', soloAcademia: true },
  { id: 'seguimiento', titulo: 'Envío entrevista de seguimiento' },
]

// Se guarda al salir del campo, para no guardar fechas a medio escribir
function FechaEnvio({ valor, etiqueta, onGuardar }) {
  const guardar = async (e) => {
    const campo = e.target
    const nueva = campo.value || null
    if (nueva === (valor || null) && campo.validity.valid) return
    if (campo.validity.badInput || !(await onGuardar(nueva))) campo.value = valor || ''
  }
  return <input type="date" defaultValue={valor || ''} max={hoy()} aria-label={etiqueta} onBlur={guardar} className="text-xs border-0 bg-transparent focus:outline-none focus:ring-1 focus:ring-brand-400 rounded px-1 w-32 text-gray-700" />
}

export default function IngresosTable({ tipo, year }) {
  const [rows, setRows] = useState([])
  const [showAddModal, setShowAddModal] = useState(false)
  const [loading, setLoading] = useState(true)
  const [registros, setRegistros] = useState([]) // envíos de cada persona

  useEffect(() => {
    fetchRows()
  }, [tipo, year])

  const fetchRows = async () => {
    setLoading(true)
    const { data } = await supabase
      .from('ingresos')
      .select('*')
      .eq('tipo', tipo)
      .eq('year', year)
      .order('created_at', { ascending: true })
    const { data: envios } = await supabase.from('ingreso_envios').select('*')
    setRows(data || [])
    setRegistros(envios || [])
    setLoading(false)
  }

  const columnasEnvio = FECHAS_ENVIO.filter((c) => !c.soloAcademia || tipo === 'academia')
  const guardarEnvio = async (row, envio, nueva) => {
    const previo = registroDe(registros, row, envio)
    const problema = nueva && nueva > hoy() ? 'Es la fecha en que se envió: no puede ser futura.'
      : previo?.recibido_el && !nueva ? 'Ese envío ya tiene una respuesta. Para sacarlo, abrilo desde la pestaña Envíos.'
        : previo?.recibido_el && nueva > previo.recibido_el.slice(0, 10) ? 'El envío no puede ser posterior a la respuesta.' : ''
    if (problema) { alert(problema); return false }
    const { data, error } = previo
      ? await supabase.from('ingreso_envios').update({ enviado_el: nueva }).eq('id', previo.id).select().single()
      : await supabase.from('ingreso_envios').insert([{ ingreso_id: row.id, tipo: envio, enviado_el: nueva }]).select().single()
    if (error) { alert(`No se guardó: ${error.message}`); return false }
    setRegistros((rs) => [...rs.filter((r) => r.id !== data.id), data])
    return true
  }

  const updateField = async (id, field, value) => {
    setRows((prev) => prev.map((r) => r.id === id ? { ...r, [field]: value } : r))
    await supabase.from('ingresos').update({ [field]: value, updated_at: new Date() }).eq('id', id)
  }

  const handleDelete = async (id) => {
    if (confirm('¿Eliminar este registro?')) {
      // Los archivos que devolvió el líder se borran con el registro
      const { data } = await supabase.from('ingreso_envios').select('file_path').eq('ingreso_id', id)
      const rutas = (data || []).map((r) => r.file_path).filter(Boolean)
      const { error } = await supabase.from('ingresos').delete().eq('id', id)
      if (error) { alert(`No se pudo eliminar: ${error.message}`); return }
      if (rutas.length) await supabase.storage.from('recursos').remove(rutas)
      setRows((prev) => prev.filter((r) => r.id !== id))
    }
  }

  const HEADER_BASE = 'bg-blue-600 text-white text-xs font-semibold px-3 py-2 whitespace-nowrap'
  const HEADER_EXTRA = 'bg-brand-100 text-brand-800 text-xs font-semibold px-3 py-2 whitespace-nowrap'
  const CELL = 'px-3 py-2 border-b border-gray-100 align-middle'

  return (
    <div className="bg-white rounded-xl border border-line overflow-hidden">
      <div className="flex items-center justify-between p-4 border-b border-gray-100">
        <p className="text-sm text-gray-500">{rows.length} registros en {year}</p>
        <div className="flex items-center gap-2 flex-wrap">
        <ExportButtons
          disabled={loading}
          getExport={() => {
            const titulo = tipo === 'academia' ? 'Ingresos Academia' : 'Ingresos'
            return {
              fileName: `${titulo} ${year}`,
              title: `${titulo} ${year}`,
              subtitle: `${rows.length} registros`,
              sections: [{ sheetName: titulo, columns: [...asColumns(INGRESO_COLUMNS), ...columnasEnvio.map((c) => ({ key: `envio_${c.id}`, header: c.titulo }))],
                rows: rows.map((r) => ({ ...r, ...Object.fromEntries(columnasEnvio.map((c) => [`envio_${c.id}`, registroDe(registros, r, c.id)?.enviado_el || null])) })) }],
            }
          }}
        />
        <button
          onClick={() => setShowAddModal(true)}
          className="flex items-center gap-2 bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors"
        >
          <Plus className="w-4 h-4" />
          Agregar ingreso
        </button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-48 text-gray-400">Cargando...</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse" style={{ minWidth: '1400px' }}>
            <thead>
              <tr>
                {/* Blue columns - basic info */}
                <th className={HEADER_BASE}>Área</th>
                <th className={HEADER_BASE}>Puesto</th>
                <th className={HEADER_BASE}>Quien lo solicita</th>
                <th className={HEADER_BASE}>Fuente de reclutamiento</th>
                <th className={HEADER_BASE}>Nombre y apellido del candidato</th>
                <th className={HEADER_BASE}>Fecha estimada de ingreso</th>
                {columnasEnvio.map((c) => <th key={c.id} className={HEADER_BASE}>{c.titulo}</th>)}
                {/* Purple columns - tracking */}
                <th className={HEADER_EXTRA}>Entrevista seguimiento 60 días</th>
                <th className={HEADER_EXTRA}>¿Se hizo entrevista seguimiento?</th>
                <th className={HEADER_EXTRA}>Fecha envío consulta período de prueba (4 meses)</th>
                <th className={HEADER_EXTRA}>¿Se envió consulta período de prueba?</th>
                <th className={HEADER_EXTRA}>¿Pasó el período de prueba?</th>
                <th className={HEADER_EXTRA}>Renuncia</th>
                <th className={HEADER_EXTRA}>¿Se entregó el Kit Tango?</th>
                <th className={HEADER_EXTRA}>¿Es referido?</th>
                <th className={HEADER_EXTRA}>¿Quién lo refirió?</th>
                <th className={HEADER_EXTRA}>Resultado psicotécnico</th>
                <th className="bg-gray-100 text-gray-500 text-xs font-semibold px-3 py-2"></th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={17 + columnasEnvio.length} className="text-center text-gray-400 text-sm py-12">
                    No hay registros para {year}. Hacé clic en "Agregar ingreso".
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.id} className="hover:bg-gray-50">
                    <td className={CELL}><SelectCell value={row.area} onChange={(v) => updateField(row.id, 'area', v)} options={AREAS} /></td>
                    <td className={CELL}><SelectCell value={row.puesto} onChange={(v) => updateField(row.id, 'puesto', v)} options={PUESTOS} /></td>
                    <td className={CELL}><SelectCell value={row.solicitado_por} onChange={(v) => updateField(row.id, 'solicitado_por', v)} options={SOLICITANTES} /></td>
                    <td className={CELL}><SelectCell value={row.fuente_reclutamiento} onChange={(v) => updateField(row.id, 'fuente_reclutamiento', v)} options={FUENTES_RECLUTAMIENTO} /></td>
                    <td className={CELL + ' font-medium'}><TextCell value={row.nombre_apellido} onChange={(v) => updateField(row.id, 'nombre_apellido', v)} /></td>
                    <td className={CELL}><DateCell value={row.fecha_estimada_ingreso} onChange={(v) => updateField(row.id, 'fecha_estimada_ingreso', v)} /></td>
                    {columnasEnvio.map((c) => {
                      const valor = registroDe(registros, row, c.id)?.enviado_el?.slice(0, 10)
                      return <td key={c.id} className={CELL}><FechaEnvio key={valor || ''} valor={valor} etiqueta={`${c.titulo} de ${row.nombre_apellido}`} onGuardar={(v) => guardarEnvio(row, c.id, v)} /></td>
                    })}
                    <td className={CELL}><DateCell value={row.fecha_entrevista_seguimiento} onChange={(v) => updateField(row.id, 'fecha_entrevista_seguimiento', v)} /></td>
                    <td className={CELL + ' text-center'}><BoolCell value={row.entrevista_seguimiento_hecha} onChange={(v) => updateField(row.id, 'entrevista_seguimiento_hecha', v)} /></td>
                    <td className={CELL}><DateCell value={row.fecha_envio_consulta_prueba} onChange={(v) => updateField(row.id, 'fecha_envio_consulta_prueba', v)} /></td>
                    <td className={CELL + ' text-center'}><BoolCell value={row.consulta_prueba_enviada} onChange={(v) => updateField(row.id, 'consulta_prueba_enviada', v)} /></td>
                    <td className={CELL + ' text-center'}><BoolCell value={row.paso_periodo_prueba} onChange={(v) => updateField(row.id, 'paso_periodo_prueba', v)} /></td>
                    <td className={CELL + ' text-center'}><BoolCell value={row.renuncia} onChange={(v) => updateField(row.id, 'renuncia', v)} /></td>
                    <td className={CELL + ' text-center'}><BoolCell value={row.kit_tango_entregado} onChange={(v) => updateField(row.id, 'kit_tango_entregado', v)} /></td>
                    <td className={CELL + ' text-center'}><BoolCell value={row.es_referido} onChange={(v) => updateField(row.id, 'es_referido', v)} /></td>
                    <td className={CELL}><TextCell value={row.referido_por} onChange={(v) => updateField(row.id, 'referido_por', v)} /></td>
                    <td className={CELL}><TextCell value={row.resultado_psicotecnico} onChange={(v) => updateField(row.id, 'resultado_psicotecnico', v)} /></td>
                    <td className={CELL + ' text-center'}>
                      <button onClick={() => handleDelete(row.id)} className="text-gray-300 hover:text-red-400">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {showAddModal && (
        <AddIngresoModal
          tipo={tipo}
          year={year}
          onClose={() => setShowAddModal(false)}
          onAdded={fetchRows}
        />
      )}
    </div>
  )
}
