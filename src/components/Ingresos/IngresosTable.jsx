import { useState, useEffect } from 'react'
import { BoolCell, DateCell, TextCell, SelectCell } from '../common/TableCells'
import { supabase } from '../../lib/supabase'
import { Plus, Trash2, UserMinus } from 'lucide-react'
import AddIngresoModal from './AddIngresoModal'
import { AddEgresoPanel } from './EgresosTable'
import ExportButtons from '../common/ExportButtons'
import { hoy, fecha, registroDe, egresoDe } from '../../lib/enviosIngreso'
import { INGRESO_COLUMNS } from '../../lib/columns'
import { useListas } from '../../lib/listas'
import { tenue } from '../../lib/colores'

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

export default function IngresosTable({ tipo, year, onDesvincular }) {
  const { cambio } = useListas()
  const [rows, setRows] = useState([])
  const [showAddModal, setShowAddModal] = useState(false)
  const [loading, setLoading] = useState(true)
  const [registros, setRegistros] = useState([]) // envíos de cada persona
  const [egresos, setEgresos] = useState(null) // null = no se pudieron leer
  const [aDesvincular, setADesvincular] = useState(null)

  useEffect(() => {
    fetchRows()
  }, [tipo, year, cambio]) // cambio: se modificó el nombre de una opción

  const fetchRows = async () => {
    setLoading(true)
    const { data } = await supabase
      .from('ingresos')
      .select('*')
      .eq('tipo', tipo)
      .eq('year', year)
      .order('created_at', { ascending: true })
    const { data: envios } = await supabase.from('ingreso_envios').select('*')
    const { data: bajas } = await supabase.from('egresos').select('*')
    setEgresos(bajas)
    setRows(data || [])
    setRegistros(envios || [])
    setLoading(false)
  }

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

  const alDesvincular = () => { setADesvincular(null); fetchRows(); onDesvincular?.() }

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

  // Tipos de celda
  const texto = (campo) => (row) => <TextCell value={row[campo]} onChange={(v) => updateField(row.id, campo, v)} />
  const lista = (campo, id) => (row) => <SelectCell value={row[campo]} lista={id} onChange={(v) => updateField(row.id, campo, v)} />
  const dia = (campo) => (row) => <DateCell value={row[campo]} onChange={(v) => updateField(row.id, campo, v)} />
  const siNo = (campo) => (row) => <div className="text-center"><BoolCell value={row[campo]} onChange={(v) => updateField(row.id, campo, v)} /></div>
  const enviadoEl = (row, envio) => registroDe(registros, row, envio)?.enviado_el?.slice(0, 10)
  // Fecha en que se mandó un archivo: es la misma que se ve en la pestaña Envíos
  const envio = (id, titulo, excel) => ({
    titulo, excel, key: `envio_${id}`, valor: (row) => enviadoEl(row, id) || null,
    celda: (row) => <FechaEnvio key={enviadoEl(row, id) || ''} valor={enviadoEl(row, id)} etiqueta={`${excel} de ${row.nombre_apellido}`} onGuardar={(v) => guardarEnvio(row, id, v)} />,
  })
  const desvinculacion = (row) => {
    const baja = egresoDe(egresos || [], row)
    if (baja) return <span title="Se modifica en la pestaña Egresos" className="text-xs font-medium text-ink-2">{baja.tipo_egreso === 'Despido' ? 'Desvinculado' : 'Egresó'}{baja.fecha_egreso && ` el ${fecha(baja.fecha_egreso)}`}</span>
    if (row.renuncia) return <span className="text-xs text-ink-3">Renunció</span>
    return (
      <button onClick={() => setADesvincular(row)} disabled={!egresos || !row.nombre_apellido} aria-label={`Desvincular a ${row.nombre_apellido}`} className="flex items-center gap-1.5 text-xs font-semibold text-red-700 border border-red-200 bg-red-50 hover:bg-red-100 rounded-lg px-2.5 py-1 disabled:opacity-50">
        <UserMinus className="w-3.5 h-3.5" />Desvincular
      </button>
    )
  }

  // Las columnas en el orden en que pasan las cosas. El mismo orden va al Excel y al PDF, donde el
  // nombre es el largo (INGRESO_COLUMNS o `excel`) porque ahí no se ve el título del grupo.
  const GRUPOS = [
    { titulo: 'Datos de la persona', color: '#2563EB', columnas: [
      { key: 'nombre_apellido', titulo: 'Nombre y apellido', celda: texto('nombre_apellido') },
      { key: 'area', titulo: 'Área', celda: lista('area', 'area') },
      { key: 'puesto', titulo: 'Puesto', celda: lista('puesto', 'puesto') },
      { key: 'solicitado_por', titulo: 'Quien lo solicita', celda: lista('solicitado_por', 'lider') },
    ] },
    { titulo: 'Selección', color: '#0F766E', columnas: [
      { key: 'fuente_reclutamiento', titulo: 'Fuente de reclutamiento', celda: lista('fuente_reclutamiento', 'fuente') },
      { key: 'es_referido', titulo: '¿Es referido?', celda: siNo('es_referido') },
      { key: 'referido_por', titulo: '¿Quién lo refirió?', celda: texto('referido_por') },
      { key: 'resultado_psicotecnico', titulo: 'Psicotécnico', celda: texto('resultado_psicotecnico') },
    ] },
    { titulo: 'Ingreso', color: '#15803D', columnas: [
      envio('confirmacion', 'Envío de confirmación', 'Envío confirmación de ingreso'),
      { key: 'fecha_estimada_ingreso', titulo: 'Fecha de ingreso', celda: dia('fecha_estimada_ingreso') },
      envio('induccion', 'Envío de inducción', 'Envío inducción / manual'),
      { key: 'kit_tango_entregado', titulo: '¿Kit Tango?', celda: siNo('kit_tango_entregado') },
    ] },
    ...(tipo === 'academia' ? [{ titulo: 'Encuesta', color: '#B45309', columnas: [envio('encuesta', 'Envío de encuesta', 'Envío encuesta de Academia')] }] : []),
    { titulo: 'Entrevista de seguimiento', color: '#0369A1', columnas: [
      { key: 'fecha_entrevista_seguimiento', titulo: 'Fecha de entrevista', celda: dia('fecha_entrevista_seguimiento') },
      envio('seguimiento', 'Envío del formulario', 'Envío entrevista de seguimiento'),
      { key: 'entrevista_seguimiento_hecha', titulo: '¿Se hizo?', celda: siNo('entrevista_seguimiento_hecha') },
    ] },
    { titulo: 'Período de prueba', color: '#7C3AED', columnas: [
      { key: 'fecha_envio_consulta_prueba', titulo: 'Fecha de envío (4 meses)', celda: dia('fecha_envio_consulta_prueba') },
      { key: 'consulta_prueba_enviada', titulo: '¿Se envió?', celda: siNo('consulta_prueba_enviada') },
      { key: 'paso_periodo_prueba', titulo: '¿Lo pasó?', celda: siNo('paso_periodo_prueba') },
    ] },
    { titulo: 'Salida', color: '#B91C1C', columnas: [
      { key: 'renuncia', titulo: 'Renuncia', celda: siNo('renuncia') },
      { key: 'fecha_egreso', titulo: 'Desvinculación (despido)', excel: 'Fecha de egreso', valor: (row) => egresoDe(egresos || [], row)?.fecha_egreso || null, celda: desvinculacion },
    ] },
  ]
  const columnas = GRUPOS.flatMap((g) => g.columnas.map((c, i) => ({ ...c, color: g.color, primera: i === 0 })))

  // El nombre queda fijo al desplazar la tabla
  const FIJA = 'sticky left-0 z-10 shadow-[1px_0_0_#D7DEE6]'
  const CELL = 'px-3 py-2 border-b border-gray-100 align-middle whitespace-nowrap'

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
              sections: [{
                sheetName: titulo,
                columns: columnas.map((c) => ({ key: c.key, header: c.excel || INGRESO_COLUMNS[c.key] })),
                rows: rows.map((row) => Object.fromEntries(columnas.map((c) => [c.key, c.valor ? c.valor(row) : row[c.key]]))),
              }],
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
                {GRUPOS.map((g, i) => (
                  <th key={g.titulo} colSpan={g.columnas.length} className="text-white text-xs font-bold px-3 py-2 whitespace-nowrap text-left" style={{ background: g.color }}>
                    <span className={`text-white ${i === 0 ? '' : 'sticky left-40'}`}>{g.titulo}</span>
                  </th>
                ))}
                <th className="bg-gray-100" />
              </tr>
              <tr>
                {columnas.map((c, i) => (
                  <th key={c.key} className={`text-xs font-semibold px-3 py-2 whitespace-nowrap text-left ${i === 0 ? FIJA : ''}`} style={{ color: c.color, background: `linear-gradient(${tenue(c.color)}, ${tenue(c.color)}), #fff`, borderLeft: c.primera && i ? `2px solid ${c.color}` : undefined }}>{c.titulo}</th>
                ))}
                <th className="bg-gray-100 px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={columnas.length + 1} className="text-center text-gray-400 text-sm py-12">
                    No hay registros para {year}. Hacé clic en "Agregar ingreso".
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.id} className="group hover:bg-gray-50">
                    {columnas.map((c, i) => (
                      <td key={c.key} className={`${CELL} ${i === 0 ? `${FIJA} bg-white group-hover:bg-gray-50 font-medium` : ''}`} style={{ borderLeft: c.primera && i ? `2px solid ${tenue(c.color, '55')}` : undefined }}>{c.celda(row)}</td>
                    ))}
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

      {aDesvincular && (
        <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50 p-4">
          <div role="dialog" aria-label={`Desvincular a ${aDesvincular.nombre_apellido}`} className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-xl">
            <AddEgresoPanel
              year={year}
              inicial={{
                nombre_apellido: aDesvincular.nombre_apellido, area: aDesvincular.area || '', puesto: aDesvincular.puesto || '',
                fecha_ingreso: aDesvincular.fecha_estimada_ingreso?.slice(0, 10) || '', tipo_egreso: 'Despido',
              }}
              onClose={() => setADesvincular(null)}
              onAdded={alDesvincular}
            />
          </div>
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
