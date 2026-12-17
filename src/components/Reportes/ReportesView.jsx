import Titulo from '../common/Titulo'
import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabase'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend, CartesianGrid } from 'recharts'
import { UserPlus, UserMinus, Scale, LogOut, TrendingUp, Search, ShieldCheck } from 'lucide-react'
import ExportButtons from '../common/ExportButtons'
import {
  INGRESO_COLUMNS, EGRESO_COLUMNS, PROMOCION_COLUMNS, DESEMPENO_COLUMNS, CANDIDATO_COLUMNS,
  EGRESOS_VOLUNTARIOS, asColumns, candidatosConBusqueda,
} from '../../lib/columns'

const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']
const currentYear = new Date().getFullYear()
const YEARS = Array.from({ length: 5 }, (_, i) => currentYear - i)

const C_INGRESO = '#1FA3DF'
const C_EGRESO = '#F59E0B'

const pct = (a, b) => (b ? `${Math.round((a / b) * 100)}%` : '—')

// Cuenta filas por un campo y devuelve [{ name, cantidad }] ordenado de mayor a menor
function countBy(rows, field, empty = 'Sin dato') {
  const map = {}
  rows.forEach((r) => {
    const k = r[field] || empty
    map[k] = (map[k] || 0) + 1
  })
  return Object.entries(map).map(([name, cantidad]) => ({ name, cantidad })).sort((a, b) => b.cantidad - a.cantidad)
}

function monthOf(date) {
  return date ? Number(date.slice(5, 7)) - 1 : null
}

async function loadAll(year) {
  const [ing, egr, pro, des, sea, can] = await Promise.all([
    supabase.from('ingresos').select('*').eq('year', year).order('fecha_estimada_ingreso', { ascending: true, nullsFirst: false }),
    supabase.from('egresos').select('*').eq('year', year).order('fecha_egreso', { ascending: true, nullsFirst: false }),
    supabase.from('promociones_internas').select('*').eq('year', year).order('created_at'),
    supabase.from('evaluacion_desempeno').select('*').eq('year', year).eq('tipo', 'evaluacion_anual').is('trimestre', null).order('area'),
    supabase.from('searches').select('*'),
    supabase.from('candidates').select('*'),
  ])
  return {
    ingresos: ing.data || [],
    egresos: egr.data || [],
    egresosFalta: !!egr.error,
    promociones: pro.data || [],
    desempeno: des.data || [],
    searches: sea.data || [],
    candidates: can.data || [],
  }
}

function buildReport(d, year) {
  const ingGeneral = d.ingresos.filter((r) => r.tipo !== 'academia')
  const ingAcademia = d.ingresos.filter((r) => r.tipo === 'academia')
  const voluntarios = d.egresos.filter((r) => EGRESOS_VOLUNTARIOS.includes(r.tipo_egreso)).length
  const conPrueba = d.ingresos.filter((r) => r.paso_periodo_prueba !== null && r.paso_periodo_prueba !== undefined)
  const pasaron = conPrueba.filter((r) => r.paso_periodo_prueba === true).length
  const busquedasActivas = d.searches.filter((s) => !s.status || s.status === 'activa').length

  const kpis = [
    { label: 'Ingresos', value: d.ingresos.length, detail: `${ingGeneral.length} generales · ${ingAcademia.length} Academia`, icon: UserPlus, color: '#22A06B' },
    { label: 'Egresos', value: d.egresos.length, detail: d.egresosFalta ? 'Falta preparar la base' : `${voluntarios} voluntarios`, icon: UserMinus, color: '#E5484D' },
    { label: 'Saldo (ingresos − egresos)', value: d.ingresos.length - d.egresos.length, icon: Scale, color: '#1FA3DF' },
    { label: 'Egresos voluntarios', value: pct(voluntarios, d.egresos.length), detail: 'Renuncias y jubilaciones', icon: LogOut, color: '#F97316' },
    { label: 'Superaron período de prueba', value: pct(pasaron, conPrueba.length), detail: `${pasaron} de ${conPrueba.length} con dato`, icon: ShieldCheck, color: '#0EA5A4' },
    { label: 'Promociones internas', value: d.promociones.length, icon: TrendingUp, color: '#8B5CF6' },
    { label: 'Búsquedas activas', value: busquedasActivas, detail: `${d.candidates.length} candidatos en total`, icon: Search, color: '#6366F1' },
  ]

  const porMes = MESES.map((mes) => ({ mes, Ingresos: 0, Egresos: 0 }))
  d.ingresos.forEach((r) => { const m = monthOf(r.fecha_estimada_ingreso); if (m !== null) porMes[m].Ingresos++ })
  d.egresos.forEach((r) => { const m = monthOf(r.fecha_egreso); if (m !== null) porMes[m].Egresos++ })

  const areas = {}
  d.ingresos.forEach((r) => { const k = r.area || 'Sin área'; areas[k] = areas[k] || { area: k, Ingresos: 0, Egresos: 0 }; areas[k].Ingresos++ })
  d.egresos.forEach((r) => { const k = r.area || 'Sin área'; areas[k] = areas[k] || { area: k, Ingresos: 0, Egresos: 0 }; areas[k].Egresos++ })
  const porArea = Object.values(areas).sort((a, b) => (b.Ingresos + b.Egresos) - (a.Ingresos + a.Egresos))

  return {
    year,
    kpis,
    porMes,
    porArea,
    porTipoEgreso: countBy(d.egresos, 'tipo_egreso'),
    porFuente: countBy(d.ingresos, 'fuente_reclutamiento'),
    candidatos: candidatosConBusqueda(d.candidates, d.searches),
    ...d,
  }
}

function reportExport(r) {
  const kpis = r.kpis.map((k) => ({ label: k.label, value: k.value }))
  return {
    fileName: `Reporte RRHH ${r.year}`,
    title: `Reporte de Recursos Humanos ${r.year}`,
    subtitle: `Generado el ${new Date().toLocaleDateString('es-AR')}`,
    sections: [
      { title: 'Resumen del año', sheetName: 'Resumen', kpis, columns: [{ key: 'mes', header: 'Mes' }, { key: 'Ingresos', header: 'Ingresos' }, { key: 'Egresos', header: 'Egresos' }], rows: r.porMes },
      { title: 'Por área', sheetName: 'Por área', columns: [{ key: 'area', header: 'Área' }, { key: 'Ingresos', header: 'Ingresos' }, { key: 'Egresos', header: 'Egresos' }], rows: r.porArea },
      { title: 'Egresos por tipo', sheetName: 'Egresos por tipo', columns: [{ key: 'name', header: 'Tipo de egreso' }, { key: 'cantidad', header: 'Cantidad' }], rows: r.porTipoEgreso },
      { title: 'Ingresos por fuente de reclutamiento', sheetName: 'Fuentes', columns: [{ key: 'name', header: 'Fuente' }, { key: 'cantidad', header: 'Cantidad' }], rows: r.porFuente },
      { title: 'Detalle de ingresos', sheetName: 'Ingresos', columns: [{ key: 'tipo', header: 'Tipo' }, ...asColumns(INGRESO_COLUMNS)], rows: r.ingresos.map((x) => ({ ...x, tipo: x.tipo === 'academia' ? 'Academia' : 'General' })) },
      { title: 'Detalle de egresos', sheetName: 'Egresos', columns: asColumns(EGRESO_COLUMNS), rows: r.egresos },
      { title: 'Promociones internas', sheetName: 'Promociones', columns: asColumns(PROMOCION_COLUMNS), rows: r.promociones },
      { title: 'Evaluación de desempeño', sheetName: 'Desempeño', columns: asColumns(DESEMPENO_COLUMNS), rows: r.desempeno },
      { title: 'Candidatos en búsquedas', sheetName: 'Candidatos', columns: asColumns(CANDIDATO_COLUMNS), rows: r.candidatos },
    ],
  }
}

function Card({ title, children, action }) {
  return (
    <div className="bg-white rounded-xl border border-line p-4">
      <div className="flex items-center justify-between gap-2 mb-3">
        <h3 className="text-sm font-semibold text-gray-800">{title}</h3>
        {action}
      </div>
      {children}
    </div>
  )
}

function Empty() {
  return <div className="h-56 flex items-center justify-center text-sm text-gray-400">Sin datos para este año</div>
}

export default function ReportesView() {
  const [year, setYear] = useState(currentYear)
  const [report, setReport] = useState(null)

  useEffect(() => {
    let alive = true
    loadAll(year).then((d) => { if (alive) setReport(buildReport(d, year)) })
    return () => { alive = false }
  }, [year])

  const loading = !report || report.year !== year
  const sectionExport = (section) => () => {
    const full = reportExport(report)
    const s = full.sections.find((x) => x.sheetName === section)
    return { fileName: `${s.title} ${year}`, title: `${s.title} ${year}`, sections: [s] }
  }

  return (
    <div className="p-6 space-y-5 max-w-7xl mx-auto">
      <div className="flex items-end justify-between gap-3 flex-wrap">
        <Titulo seccion="reportes" subtitulo="Resumen del año con ingresos, egresos, promociones, desempeño y búsquedas.">Reportes</Titulo>
        <div className="flex items-center gap-2 flex-wrap">
          <ExportButtons disabled={loading} getExport={() => reportExport(report)} />
          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="border border-line rounded-lg px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-brand-400 bg-white"
          >
            {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-64 text-gray-400">Armando el reporte...</div>
      ) : (
        <>
          {report.egresosFalta && (
            <div className="bg-amber-50 border border-amber-200 text-amber-800 rounded-xl p-3 text-sm">
              Los egresos todavía no se muestran porque falta preparar la base de datos (un paso único en Supabase).
            </div>
          )}

          <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-3">
            {report.kpis.map(({ label, value, detail, icon: Icon, color }) => (
              <div key={label} className="bg-white rounded-2xl border border-line p-3 shadow-sm" style={{ borderTop: `4px solid ${color}` }}>
                <div className="flex items-center gap-2 text-ink-2">
                  <span className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0" style={{ background: `${color}1F`, color }}><Icon className="w-4 h-4" /></span>
                  <span className="text-xs font-medium leading-tight">{label}</span>
                </div>
                <p className="text-2xl font-extrabold mt-1.5" style={{ color }}>{value}</p>
                {detail && <p className="text-[11px] text-gray-400 leading-tight">{detail}</p>}
              </div>
            ))}
          </div>

          <Card title="Ingresos y egresos por mes" action={<ExportButtons size="sm" getExport={sectionExport('Resumen')} />}>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={report.porMes} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5EDF4" vertical={false} />
                  <XAxis dataKey="mes" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="Ingresos" fill={C_INGRESO} radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Egresos" fill={C_EGRESO} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <div className="grid lg:grid-cols-2 gap-4">
            <Card title="Por área" action={<ExportButtons size="sm" getExport={sectionExport('Por área')} />}>
              {report.porArea.length ? (
                <div style={{ height: Math.max(220, report.porArea.length * 34) }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={report.porArea} layout="vertical" margin={{ top: 0, right: 10, left: 10, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E5EDF4" horizontal={false} />
                      <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12 }} />
                      <YAxis type="category" dataKey="area" width={120} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                      <Bar dataKey="Ingresos" fill={C_INGRESO} radius={[0, 4, 4, 0]} />
                      <Bar dataKey="Egresos" fill={C_EGRESO} radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : <Empty />}
            </Card>

            <Card title="Egresos por tipo" action={<ExportButtons size="sm" getExport={sectionExport('Egresos por tipo')} />}>
              {report.porTipoEgreso.length ? (
                <div style={{ height: Math.max(220, report.porTipoEgreso.length * 34) }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={report.porTipoEgreso} layout="vertical" margin={{ top: 0, right: 10, left: 10, bottom: 0 }}>
                      <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12 }} />
                      <YAxis type="category" dataKey="name" width={150} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="cantidad" name="Egresos" fill={C_EGRESO} radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : <Empty />}
            </Card>

            <Card title="Ingresos por fuente de reclutamiento" action={<ExportButtons size="sm" getExport={sectionExport('Fuentes')} />}>
              {report.porFuente.length ? (
                <div style={{ height: Math.max(220, report.porFuente.length * 34) }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={report.porFuente} layout="vertical" margin={{ top: 0, right: 10, left: 10, bottom: 0 }}>
                      <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12 }} />
                      <YAxis type="category" dataKey="name" width={150} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="cantidad" name="Ingresos" fill={C_INGRESO} radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : <Empty />}
            </Card>

            <Card title="Descargar detalle">
              <p className="text-sm text-gray-500 mb-3">Cada listado completo del año, por separado:</p>
              <div className="divide-y divide-line">
                {[
                  ['Ingresos', report.ingresos.length],
                  ['Egresos', report.egresos.length],
                  ['Promociones', report.promociones.length],
                  ['Desempeño', report.desempeno.length],
                  ['Candidatos', report.candidatos.length],
                ].map(([name, n]) => (
                  <div key={name} className="flex items-center justify-between py-2 gap-2">
                    <span className="text-sm text-gray-700">{name} <span className="text-gray-400">({n})</span></span>
                    <ExportButtons size="sm" getExport={sectionExport(name)} />
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </>
      )}
    </div>
  )
}
