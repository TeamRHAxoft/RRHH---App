import { useState, useEffect, Fragment } from 'react'
import { supabase } from '../../lib/supabase'
import { Plus, Trash2, MessageSquare, Table2, BarChart3, Lightbulb, ClipboardCheck } from 'lucide-react'
import AnalisisEquipos from './AnalisisEquipos'
import DesempenoReporte from './DesempenoReporte'
import EvaluacionesPersonas from './EvaluacionesPersonas'
import ComentariosEquipo from './ComentariosEquipo'
import ExportButtons from '../common/ExportButtons'
import { DESEMPENO_COLUMNS, asColumns } from '../../lib/columns'
import Titulo from '../common/Titulo'
import { useListas } from '../../lib/listas'

const EQUIPOS_POR_AREA = {
  'Desarrollo':     ['EECC (AB)','EECC (JV)','EECC (AR)','Plataforma','Restó','Nexo','Empleados','TeamQ','E-Commerce','Framework','ERP Stock','ERP Tesorería','ERP Compras','Ventas','Facturador (MF)','Facturador (LY)','Pagos digitales','Pedidos'],
  'Comercial':      ['Venta Directa','Venta Canal'],
  'Administración': ['Administración'],
  'Backoffice':     ['Desarrollo interno','Infraestructura'],
  'Servicios':      ['Soporte Técnico','Soporte Canal','Soporte Restó','Soporte EECC','Tango University','Recepción Soporte'],
  'Tfactura':       ['Programadores','QA','Comercial/Soporte'],
}
const ESTADO_OPTIONS = ['', 'COMPLETO', 'EN PROCESO', 'RECLAMADO']
const ESTADO_STYLES = {
  COMPLETO:      'bg-green-100 text-green-700',
  'EN PROCESO':  'bg-yellow-100 text-yellow-700',
  RECLAMADO:     'bg-red-100 text-red-600',
  '':            'bg-gray-50 text-gray-400',
}

function TextCell({ value, onChange }) {
  const [editing, setEditing] = useState(false)
  const [local, setLocal] = useState(value || '')

  const handleBlur = () => {
    setEditing(false)
    if (local !== (value || '')) onChange(local || null)
  }

  if (editing) {
    return (
      <input
        autoFocus
        value={local}
        onChange={(e) => setLocal(e.target.value)}
        onBlur={handleBlur}
        onKeyDown={(e) => e.key === 'Enter' && handleBlur()}
        className="text-xs border border-brand-300 rounded px-2 py-1 focus:outline-none w-full min-w-28"
      />
    )
  }
  return (
    <span
      onClick={() => { setLocal(value || ''); setEditing(true) }}
      className="cursor-pointer text-xs text-gray-700 hover:bg-brand-50 px-1 py-0.5 rounded block min-w-24 min-h-5"
    >
      {value || <span className="text-gray-300">—</span>}
    </span>
  )
}

function BoolCell({ value, onChange }) {
  return (
    <select
      value={value === null || value === undefined ? '' : value.toString()}
      onChange={(e) => {
        const v = e.target.value === '' ? null : e.target.value === 'true'
        onChange(v)
      }}
      className={`text-center text-sm rounded px-1 py-0.5 border-0 focus:outline-none focus:ring-1 focus:ring-brand-400 cursor-pointer w-12 ${
        value === true ? 'bg-green-50 text-green-700' :
        value === false ? 'bg-red-50 text-red-600' :
        'bg-gray-50 text-gray-400'
      }`}
    >
      <option value="">—</option>
      <option value="true">✓</option>
      <option value="false">✗</option>
    </select>
  )
}

const NUMBER_CELL_COLORS = {
  green:  { bg: 'bg-green-50',  text: 'text-green-700',  border: 'border-green-200'  },
  red:    { bg: 'bg-red-50',    text: 'text-red-600',    border: 'border-red-200'    },
  yellow: { bg: 'bg-yellow-50', text: 'text-yellow-700', border: 'border-yellow-200' },
}

function NumberCell({ value, onChange, color }) {
  const [editing, setEditing] = useState(false)
  const [local, setLocal] = useState(value ?? '')
  const c = color ? NUMBER_CELL_COLORS[color] : null

  const handleBlur = () => {
    setEditing(false)
    const num = local === '' ? null : Number(local)
    if (num !== value) onChange(isNaN(num) ? null : num)
  }

  if (editing) {
    return (
      <input
        autoFocus
        type="number"
        min="0"
        value={local}
        onChange={(e) => setLocal(e.target.value)}
        onBlur={handleBlur}
        onKeyDown={(e) => e.key === 'Enter' && handleBlur()}
        className={`text-xs border rounded px-1 py-1 focus:outline-none w-14 text-center ${c ? `${c.bg} ${c.text} ${c.border}` : 'border-brand-300'}`}
      />
    )
  }
  return (
    <span
      onClick={() => { setLocal(value ?? ''); setEditing(true) }}
      className={`cursor-pointer text-xs font-semibold px-2 py-0.5 rounded-full block text-center min-h-5 min-w-10 ${
        value != null && c ? `${c.bg} ${c.text}` : 'text-gray-400 hover:bg-brand-50'
      }`}
    >
      {value ?? '—'}
    </span>
  )
}

function AddEquipoModal({ area, year, tipo, trimestre, onClose, onAdded }) {
  const equipos = EQUIPOS_POR_AREA[area] || []
  const [nombre, setNombre] = useState(equipos.length > 0 ? equipos[0] : '')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    await supabase.from('evaluacion_desempeno').insert([{
      area, year, tipo, trimestre: trimestre || null, nombre_mando_medio: nombre,
    }])
    onAdded()
    onClose()
    setLoading(false)
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm">
        <div className="flex items-center justify-between p-5 border-b">
          <h3 className="font-semibold text-gray-800">Agregar equipo — {area}</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-xl leading-none">&times;</button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Equipo *</label>
            {equipos.length > 0 ? (
              <select
                autoFocus
                required
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400"
              >
                {equipos.map((e) => <option key={e} value={e}>{e}</option>)}
              </select>
            ) : (
              <input
                autoFocus
                required
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400"
                placeholder="Nombre del equipo"
              />
            )}
          </div>
          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose} className="flex-1 border border-gray-300 text-gray-700 rounded-lg py-2 text-sm hover:bg-gray-50">Cancelar</button>
            <button type="submit" disabled={loading} className="flex-1 bg-brand-600 hover:bg-brand-700 text-white rounded-lg py-2 text-sm font-medium disabled:opacity-50">
              {loading ? 'Guardando...' : 'Agregar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function AreaTable({ area, year, tipo, trimestre, autor, userId }) {
  const [rows, setRows] = useState([])
  const [conteos, setConteos] = useState({})
  const [abiertos, setAbiertos] = useState({})
  const [loading, setLoading] = useState(true)
  const [showAdd, setShowAdd] = useState(false)

  useEffect(() => { fetchRows() }, [area, year, tipo, trimestre])

  const buildQuery = () => {
    let q = supabase
      .from('evaluacion_desempeno')
      .select('*')
      .eq('area', area)
      .eq('year', year)
      .eq('tipo', tipo)
      .order('created_at', { ascending: true })
    if (trimestre) q = q.eq('trimestre', trimestre)
    else q = q.is('trimestre', null)
    return q
  }

  const fetchRows = async () => {
    setLoading(true)
    const { data, error } = await buildQuery()

    let equipos = []
    if (!error && data.length === 0) {
      equipos = EQUIPOS_POR_AREA[area] || []
      // Áreas agregadas o renombradas: un año nuevo arranca con los equipos del último año cargado
      if (!equipos.length) {
        const { data: previos } = await supabase.from('evaluacion_desempeno').select('year, nombre_mando_medio')
          .eq('area', area).eq('tipo', tipo).lt('year', year).order('year', { ascending: false }).order('created_at', { ascending: true })
        equipos = [...new Set((previos || []).filter((p) => p.year === previos[0].year && p.nombre_mando_medio).map((p) => p.nombre_mando_medio))]
      }
    }
    if (equipos.length) {
      const toInsert = equipos.map((equipo) => ({
        area, year, tipo,
        trimestre: trimestre || null,
        nombre_mando_medio: equipo,
      }))
      await supabase.from('evaluacion_desempeno').insert(toInsert)
      const { data: seeded } = await buildQuery()
      setRows(seeded || [])
    } else {
      setRows(data || [])
    }
    setLoading(false)
  }

  const idsKey = rows.map((r) => r.id).join(',')
  useEffect(() => {
    if (!idsKey) return
    supabase.from('desempeno_comentarios').select('evaluacion_id').in('evaluacion_id', idsKey.split(','))
      .then(({ data }) => {
        const c = {}
        ;(data || []).forEach((x) => { c[x.evaluacion_id] = (c[x.evaluacion_id] || 0) + 1 })
        setConteos(c)
      })
  }, [idsKey])

  const toggle = (id) => setAbiertos((a) => ({ ...a, [id]: !a[id] }))

  const updateField = async (id, field, value) => {
    setRows((prev) => prev.map((r) => r.id === id ? { ...r, [field]: value } : r))
    await supabase.from('evaluacion_desempeno').update({ [field]: value, updated_at: new Date() }).eq('id', id)
  }

  const handleDelete = async (id) => {
    if (confirm('¿Eliminar este registro?')) {
      await supabase.from('evaluacion_desempeno').delete().eq('id', id)
      setRows((prev) => prev.filter((r) => r.id !== id))
    }
  }

  const totals = {
    completo: rows.filter((r) => r.estado === 'COMPLETO').length,
    en_proceso: rows.filter((r) => r.estado === 'EN PROCESO').length,
    reclamado: rows.filter((r) => r.estado === 'RECLAMADO').length,
  }

  const H = 'bg-blue-600 text-white text-xs font-semibold px-2 py-2'
  const CELL = 'px-2 py-1.5 border-b border-gray-100 align-middle'

  return (
    <div className="bg-white rounded-xl border border-line overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
        <div className="flex items-center gap-4">
          <h3 className="font-semibold text-gray-800">{area}</h3>
          <div className="flex gap-2 text-xs">
            <span className="bg-green-100 text-green-700 px-2 py-0.5 rounded-full font-medium">✓ {totals.completo}</span>
            <span className="bg-yellow-100 text-yellow-700 px-2 py-0.5 rounded-full font-medium">⏳ {totals.en_proceso}</span>
            <span className="bg-red-100 text-red-600 px-2 py-0.5 rounded-full font-medium">! {totals.reclamado}</span>
          </div>
        </div>
        <button
          onClick={() => setShowAdd(true)}
          className="flex items-center gap-1.5 bg-brand-600 hover:bg-brand-700 text-white text-xs font-medium px-3 py-1.5 rounded-lg transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          Agregar
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-24 text-gray-400 text-sm">Cargando...</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <colgroup>
              <col className="w-36" />
              <col className="w-20" />
              <col className="w-20" />
              <col className="w-28" />
              <col />
              <col className="w-28" />
              <col className="w-16" />
              <col className="w-16" />
              <col className="w-16" />
              <col className="w-16" />
              <col className="w-16" />
              <col className="w-16" />
              <col className="w-8" />
            </colgroup>
            <thead>
              <tr>
                <th className={H}>Equipo</th>
                <th className={H + ' text-center'}>Eval. subidas</th>
                <th className={H + ' text-center'}>Feedback</th>
                <th className={H + ' text-center'}>Per. de prueba</th>
                <th className={H}>Eval. faltante</th>
                <th className={H}>Estado</th>
                <th className={H + ' text-center'}>Total equipo</th>
                <th className={H + ' text-center'}>COMPLETO</th>
                <th className={H + ' text-center'}>EN PROCESO</th>
                <th className={H + ' text-center'}>RECLAMADO</th>
                <th className={H + ' text-center'}>Faltan</th>
                <th className={H + ' text-center'} title="Comentarios sobre los feedbacks"><MessageSquare className="w-3.5 h-3.5 inline" /></th>
                <th className="bg-gray-100 text-gray-500 text-xs font-semibold px-2 py-2"></th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={13} className="text-center text-gray-400 text-sm py-8">
                    Sin datos. Hacé clic en "Agregar".
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <Fragment key={row.id}>
                  <tr className={abiertos[row.id] ? 'bg-brand-50/40' : 'hover:bg-gray-50'}>
                    <td className={CELL + ' font-medium'}>
                      <TextCell value={row.nombre_mando_medio} onChange={(v) => updateField(row.id, 'nombre_mando_medio', v)} />
                    </td>
                    <td className={CELL + ' text-center'}>
                      <BoolCell value={row.evaluaciones_subidas} onChange={(v) => updateField(row.id, 'evaluaciones_subidas', v)} />
                    </td>
                    <td className={CELL + ' text-center'}>
                      <BoolCell value={row.feedback_colaboradores} onChange={(v) => updateField(row.id, 'feedback_colaboradores', v)} />
                    </td>
                    <td className={CELL}>
                      <TextCell value={row.periodo_prueba_subido} onChange={(v) => updateField(row.id, 'periodo_prueba_subido', v)} />
                    </td>
                    <td className={CELL}>
                      <TextCell value={row.evaluacion_faltante} onChange={(v) => updateField(row.id, 'evaluacion_faltante', v)} />
                    </td>
                    <td className={CELL}>
                      <select
                        value={row.estado || ''}
                        onChange={(e) => updateField(row.id, 'estado', e.target.value || null)}
                        className={`text-xs px-2 py-1 rounded-full border-0 font-medium cursor-pointer focus:outline-none focus:ring-1 focus:ring-brand-400 ${ESTADO_STYLES[row.estado || '']}`}
                      >
                        {ESTADO_OPTIONS.map((o) => <option key={o} value={o}>{o || '— Estado —'}</option>)}
                      </select>
                    </td>
                    <td className={CELL + ' text-center'}>
                      <NumberCell value={row.total_equipo} onChange={(v) => updateField(row.id, 'total_equipo', v)} />
                    </td>
                    <td className={CELL + ' text-center'}>
                      <NumberCell value={row.total_completo} onChange={(v) => updateField(row.id, 'total_completo', v)} color="green" />
                    </td>
                    <td className={CELL + ' text-center'}>
                      <NumberCell value={row.total_en_proceso} onChange={(v) => updateField(row.id, 'total_en_proceso', v)} color="yellow" />
                    </td>
                    <td className={CELL + ' text-center'}>
                      <NumberCell value={row.total_reclamado} onChange={(v) => updateField(row.id, 'total_reclamado', v)} color="red" />
                    </td>
                    <td className={CELL + ' text-center'}>
                      {(() => {
                        const faltan = row.total_equipo != null && row.total_completo != null
                          ? row.total_equipo - row.total_completo
                          : null
                        return (
                          <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                            faltan == null ? 'text-gray-300' :
                            faltan === 0 ? 'bg-green-100 text-green-700' :
                            faltan > 0 ? 'bg-orange-100 text-orange-700' :
                            'bg-gray-100 text-gray-500'
                          }`}>
                            {faltan == null ? '—' : faltan}
                          </span>
                        )
                      })()}
                    </td>
                    <td className={CELL + ' text-center'}>
                      <button
                        onClick={() => toggle(row.id)}
                        title="Ver y escribir comentarios"
                        className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-lg border transition-colors ${
                          abiertos[row.id] ? 'bg-brand-600 border-brand-600 text-white'
                            : conteos[row.id] ? 'bg-brand-50 border-brand-200 text-brand-700 hover:bg-brand-100'
                            : 'border-line text-gray-500 hover:border-brand-300 hover:text-brand-600'
                        }`}
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        {conteos[row.id] || 0}
                      </button>
                    </td>
                    <td className={CELL + ' text-center'}>
                      <button onClick={() => handleDelete(row.id)} className="text-gray-300 hover:text-red-400">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                  {abiertos[row.id] && (
                    <tr>
                      <td colSpan={13} className="p-0 border-b border-gray-100">
                        <ComentariosEquipo
                          evaluacionId={row.id}
                          equipo={row.nombre_mando_medio || 'Equipo'}
                          autor={autor}
                          userId={userId}
                          onCountChange={(n) => setConteos((c) => ({ ...c, [row.id]: n }))}
                        />
                      </td>
                    </tr>
                  )}
                  </Fragment>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {showAdd && (
        <AddEquipoModal
          area={area}
          year={year}
          tipo={tipo}
          trimestre={trimestre}
          onClose={() => setShowAdd(false)}
          onAdded={fetchRows}
        />
      )}
    </div>
  )
}

export default function DesempenoView() {
  const currentYear = new Date().getFullYear()
  const [year, setYear] = useState(currentYear)
  const { listas, editar, cambio } = useListas()
  const areas = listas.area_desempeno
  const [elegida, setArea] = useState('')
  // Si se le cambia el nombre al área abierta, sigue abierta
  const [cambioVisto, setCambioVisto] = useState(cambio)
  if (cambio !== cambioVisto) {
    setCambioVisto(cambio)
    if (cambio?.lista === 'area_desempeno' && cambio.de === elegida) setArea(cambio.a)
  }
  const area = areas.includes(elegida) ? elegida : areas[0]
  const [vista, setVista] = useState('seguimiento')
  const [yo, setYo] = useState({ id: null, nombre: '' })
  const years = Array.from({ length: 4 }, (_, i) => currentYear - 1 + i)

  useEffect(() => {
    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (!user) return
      const { data: perfil } = await supabase.from('profiles').select('display_name').eq('id', user.id).maybeSingle()
      setYo({ id: user.id, nombre: perfil?.display_name || user.email })
    })
  }, [])

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <Titulo seccion="desempeno" subtitulo="Octubre / noviembre — seguimiento por área y equipo">Evaluación de Desempeño Anual</Titulo>
        <div className="flex items-center gap-2 flex-wrap">
        {vista === 'seguimiento' && <ExportButtons
          getExport={async () => {
            const { data, error } = await supabase.from('evaluacion_desempeno').select('*')
              .eq('year', year).eq('tipo', 'evaluacion_anual').is('trimestre', null)
              .order('area').order('created_at')
            if (error) throw error
            const ids = (data || []).map((r) => r.id)
            const { data: coms } = ids.length
              ? await supabase.from('desempeno_comentarios').select('*').in('evaluacion_id', ids).order('created_at')
              : { data: [] }
            const porEquipo = {}
            ;(coms || []).forEach((c) => {
              const fecha = new Date(c.created_at).toLocaleDateString('es-AR')
              ;(porEquipo[c.evaluacion_id] = porEquipo[c.evaluacion_id] || []).push(`${c.autor || 'RRHH'} (${fecha}): ${c.texto}`)
            })
            const rows = (data || []).map((r) => ({ ...r, comentarios: (porEquipo[r.id] || []).join('\n') }))
            return {
              fileName: `Evaluacion de desempeno ${year}`,
              title: `Evaluación de desempeño ${year}`,
              subtitle: `${rows.length} equipos`,
              sections: [{
                sheetName: 'Desempeño',
                columns: [...asColumns(DESEMPENO_COLUMNS), { key: 'comentarios', header: 'Comentarios sobre feedback' }],
                rows,
              }],
            }
          }}
        />}
        <select
          value={year}
          onChange={(e) => setYear(Number(e.target.value))}
          className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400"
        >
          {years.map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
        </div>
      </div>

      <div className="flex gap-2 flex-wrap">
        {[['seguimiento', 'Seguimiento', Table2], ['personas', 'Evaluaciones', ClipboardCheck], ['analisis', 'Análisis', Lightbulb], ['reporte', 'Reporte', BarChart3]].map(([id, label, Icono]) => (
          <button key={id} onClick={() => setVista(id)}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${
              vista === id ? 'bg-[#8B5CF6] text-white' : 'bg-[#8B5CF6]/10 text-[#6D28D9] hover:bg-[#8B5CF6]/20'
            }`}>
            <Icono className="w-4 h-4" />{label}
          </button>
        ))}
      </div>

      {vista === 'analisis' ? <AnalisisEquipos key={year} year={year} /> : vista === 'reporte' ? <DesempenoReporte year={year} areas={areas} /> : vista === 'personas' ? <EvaluacionesPersonas key={year} year={year} areas={areas} /> : (<>
      <div className="flex gap-2 flex-wrap border-b border-line pb-3">
        {areas.map((a) => (
          <button
            key={a}
            onClick={() => setArea(a)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              area === a
                ? 'bg-brand-600 text-white'
                : 'bg-white border border-line text-gray-600 hover:border-brand-300 hover:text-brand-600'
            }`}
          >
            {a}
          </button>
        ))}
        <button onClick={() => editar('area_desempeno')} className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium border border-dashed border-brand-300 text-brand-600 hover:bg-brand-50">
          <Plus className="w-4 h-4" />Agregar o modificar áreas
        </button>
      </div>

      <AreaTable key={`${area}-${year}`} area={area} year={year} tipo="evaluacion_anual" trimestre={null} autor={yo.nombre} userId={yo.id} />
      </>)}
    </div>
  )
}

