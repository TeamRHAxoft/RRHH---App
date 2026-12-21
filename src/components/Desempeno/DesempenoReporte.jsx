import { useEffect, useState } from 'react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, LabelList, Legend } from 'recharts'
import { Gauge, Hourglass, AlertTriangle, FileDown, FileSpreadsheet, Users } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import TarjetasResumen from '../common/TarjetasResumen'
import { resumir, porAnio, ESTADOS, COLOR_AVANCE, bajarPdf, bajarExcel } from '../../lib/reporteDesempeno'

const siNo = (v) => (v === true ? 'Sí' : v === false ? 'No' : '—')
const ejes = { fontSize: 12, fill: '#4A5C6A' }

function Caja({ titulo, nota, children }) {
  return (
    <section className="bg-white rounded-xl border border-line p-4">
      <h3 className="font-bold text-ink">{titulo}</h3>
      {nota && <p className="text-xs text-ink-3 mt-0.5">{nota}</p>}
      <div className="mt-3">{children}</div>
    </section>
  )
}

function TooltipAvance({ active, payload }) {
  if (!active || !payload?.length) return null
  const d = payload[0].payload
  return (
    <div className="bg-white border border-line rounded-lg shadow-sm px-3 py-2 text-xs">
      <p className="font-semibold text-ink">{d.area || d.year}</p>
      <p className="text-ink-2">{d.pct == null ? 'Sin el total cargado' : `${d.pct}% · ${d.completo} de ${d.total} evaluaciones`}</p>
    </div>
  )
}

// Reporte del año: números clave, gráficos, comparación entre años y lo que falta.
export default function DesempenoReporte({ year, areas }) {
  const [todas, setTodas] = useState(null)
  const [error, setError] = useState('')
  const [bajando, setBajando] = useState(null)

  useEffect(() => {
    supabase.from('evaluacion_desempeno').select('*').eq('tipo', 'evaluacion_anual').is('trimestre', null).order('area')
      .then(({ data, error: err }) => { if (err) setError(err.message); else setTodas(data || []) })
  }, [])

  if (error) return <p className="text-sm text-red-500">{error}</p>
  if (!todas) return <div className="text-sm text-ink-3 py-10 text-center">Cargando…</div>

  const r = resumir(todas.filter((f) => f.year === year), areas)
  const anios = porAnio(todas)
  const avance = r.porArea.map((a) => ({ ...a, etiqueta: a.pct == null ? 'sin datos' : `${a.pct}%`, valor: a.pct ?? 0 }))
  const estados = r.porArea.map((a) => ({ area: a.area, ...a.estados }))

  const bajar = async (tipo) => {
    setBajando(tipo)
    try { await (tipo === 'pdf' ? bajarPdf : bajarExcel)(year, r, anios) }
    catch (e) { alert(`No se pudo generar el archivo: ${e.message}`) }
    finally { setBajando(null) }
  }

  if (r.equipos === 0) {
    return <div className="bg-white rounded-xl border border-line p-10 text-center text-sm text-ink-3">Todavía no hay equipos cargados para {year}.</div>
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-2">Reporte {year} · {r.equipos} equipos cargados</p>
        <div className="flex gap-2">
          <button onClick={() => bajar('excel')} disabled={!!bajando}
            className="flex items-center gap-1.5 px-3 py-2 text-sm rounded-lg border border-green-200 text-green-700 bg-white hover:bg-green-50 font-medium disabled:opacity-50">
            <FileSpreadsheet className="w-4 h-4" />{bajando === 'excel' ? 'Generando…' : 'Excel'}
          </button>
          <button onClick={() => bajar('pdf')} disabled={!!bajando}
            className="flex items-center gap-1.5 px-3 py-2 text-sm rounded-lg bg-red-600 hover:bg-red-700 text-white font-semibold disabled:opacity-50">
            <FileDown className="w-4 h-4" />{bajando === 'pdf' ? 'Generando…' : 'Descargar reporte (PDF)'}
          </button>
        </div>
      </div>

      <TarjetasResumen items={[
        { label: `Avance · ${r.completo} de ${r.total} completas`, valor: r.pct == null ? '—' : `${r.pct}%`, icono: Gauge, color: COLOR_AVANCE },
        { label: 'Faltan', valor: r.faltan, icono: Users, color: '#64748B' },
        { label: 'En proceso', valor: r.enProceso, icono: Hourglass, color: '#D97706' },
        { label: 'Reclamadas', valor: r.reclamado, icono: AlertTriangle, color: '#dc3c3d' },
      ]} />

      <div className="grid xl:grid-cols-2 gap-5">
        <Caja titulo="Avance por área" nota="Evaluaciones completas sobre el total del equipo (solo equipos con el total cargado).">
          <ResponsiveContainer width="100%" height={Math.max(avance.length * 44, 120)}>
            <BarChart data={avance} layout="vertical" margin={{ left: 8, right: 56 }}>
              <CartesianGrid horizontal={false} stroke="#EEF2F6" />
              <XAxis type="number" domain={[0, 100]} tickFormatter={(v) => `${v}%`} tick={ejes} axisLine={false} tickLine={false} />
              <YAxis type="category" dataKey="area" width={110} tick={ejes} axisLine={false} tickLine={false} />
              <Tooltip content={<TooltipAvance />} cursor={{ fill: '#F1F5F9' }} />
              <Bar dataKey="valor" fill={COLOR_AVANCE} radius={[0, 4, 4, 0]} barSize={16} isAnimationActive={false}>
                <LabelList dataKey="etiqueta" position="right" style={{ fontSize: 12, fill: '#1A2733' }} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </Caja>

        <Caja titulo="Estado de los equipos por área" nota="Cantidad de equipos en cada estado.">
          <ResponsiveContainer width="100%" height={Math.max(estados.length * 44, 120) + 30}>
            <BarChart data={estados} layout="vertical" margin={{ left: 8, right: 16 }}>
              <CartesianGrid horizontal={false} stroke="#EEF2F6" />
              <XAxis type="number" allowDecimals={false} tick={ejes} axisLine={false} tickLine={false} />
              <YAxis type="category" dataKey="area" width={110} tick={ejes} axisLine={false} tickLine={false} />
              <Tooltip cursor={{ fill: '#F1F5F9' }} contentStyle={{ fontSize: 12, borderRadius: 8 }} />
              <Legend iconType="square" wrapperStyle={{ fontSize: 12 }} />
              {ESTADOS.map((e) => (
                <Bar key={e.clave} dataKey={e.clave} name={e.etiqueta} stackId="e" fill={e.color} stroke="#fff" strokeWidth={2} barSize={16} isAnimationActive={false} />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </Caja>
      </div>

      <Caja titulo="Comparación entre años" nota={anios.length < 2 ? 'Cuando haya datos de otro año, la comparación aparece acá.' : '% de avance de cada año.'}>
        {anios.length < 2 ? (
          <p className="text-sm text-ink-3">Por ahora solo hay datos de {anios[0]?.year ?? year}: {anios[0]?.pct == null ? 'sin totales cargados' : `${anios[0].pct}% de avance`}.</p>
        ) : (
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={anios} margin={{ top: 20 }}>
              <CartesianGrid vertical={false} stroke="#EEF2F6" />
              <XAxis dataKey="year" tick={ejes} axisLine={false} tickLine={false} />
              <YAxis domain={[0, 100]} tickFormatter={(v) => `${v}%`} tick={ejes} axisLine={false} tickLine={false} />
              <Tooltip content={<TooltipAvance />} cursor={{ fill: '#F1F5F9' }} />
              <Bar dataKey="pct" fill={COLOR_AVANCE} radius={[4, 4, 0, 0]} barSize={36} isAnimationActive={false}>
                <LabelList dataKey="pct" position="top" formatter={(v) => (v == null ? '' : `${v}%`)} style={{ fontSize: 12, fill: '#1A2733' }} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </Caja>

      <Caja titulo="Equipos que faltan terminar" nota={`${r.pendientes.length} de ${r.equipos} equipos todavía no están completos.`}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left">
                {['Área', 'Equipo', 'Estado', 'Faltan', 'Eval. subidas', 'Feedback', 'Eval. faltante'].map((h) => <th key={h} className="px-2 py-2 text-xs">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {r.pendientes.length === 0 ? (
                <tr><td colSpan={7} className="text-center text-ink-3 py-6">Todos los equipos están completos.</td></tr>
              ) : r.pendientes.map((p, i) => {
                const est = ESTADOS.find((e) => e.etiqueta === p.estado)
                return (
                  <tr key={i} className="border-t border-line">
                    <td className="px-2 py-1.5">{p.area}</td>
                    <td className="px-2 py-1.5 font-medium">{p.equipo}</td>
                    <td className="px-2 py-1.5">
                      <span className="inline-flex items-center gap-1.5 text-xs"><span className="w-2.5 h-2.5 rounded-sm" style={{ background: est?.color }} />{p.estado}</span>
                    </td>
                    <td className="px-2 py-1.5">{p.faltan ?? '—'}</td>
                    <td className="px-2 py-1.5">{siNo(p.evaluaciones_subidas)}</td>
                    <td className="px-2 py-1.5">{siNo(p.feedback_colaboradores)}</td>
                    <td className="px-2 py-1.5 text-ink-2">{p.evaluacion_faltante}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Caja>
    </div>
  )
}
