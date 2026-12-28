import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabase'
import { Users, Briefcase, UserCheck, Building2, Globe } from 'lucide-react'
import ExportButtons from '../common/ExportButtons'
import TarjetasResumen from '../common/TarjetasResumen'
import { STAGES_EXTERNAL, STAGES_INTERNAL } from '../../lib/constants'
import { embudoDe, colorEtapa } from '../../lib/busquedas'
import { CANDIDATO_COLUMNS, asColumns, candidatosConBusqueda } from '../../lib/columns'

// Barras horizontales con el número al lado: [{ nombre, cantidad }]
function Barras({ titulo, datos }) {
  const max = Math.max(1, ...datos.map((d) => d.cantidad))
  const total = datos.reduce((n, d) => n + d.cantidad, 0)
  return (
    <div className="bg-white rounded-2xl border border-line p-4">
      <h3 className="font-bold text-ink">{titulo} <span className="font-normal text-gray-500">({total})</span></h3>
      {total === 0 ? (
        <p className="text-sm text-gray-500 text-center py-8">Sin datos todavía</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {datos.map((d) => (
            <li key={d.nombre} className="grid grid-cols-[9.5rem_1fr] items-center gap-3 text-xs">
              <span className={`leading-tight ${d.cantidad ? 'text-ink font-medium' : 'text-gray-500'}`}>{d.nombre}</span>
              <span className="flex items-center gap-2">
                {d.cantidad > 0 && <span className="h-4 rounded-r bg-brand-600" style={{ width: `${(d.cantidad / max) * 88}%` }} />}
                <span className={d.cantidad ? 'font-bold text-ink' : 'text-gray-500'}>{d.cantidad}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default function ReportesView() {
  const [searches, setSearches] = useState([])
  const [candidates, setCandidates] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
    const [{ data: s }, { data: c }] = await Promise.all([
      supabase.from('searches').select('*'),
      supabase.from('candidates').select('*'),
    ])
    setSearches(s || [])
    setCandidates(c || [])
    setLoading(false)
  }

  if (loading) return <div className="flex items-center justify-center h-48 text-gray-400">Cargando reportes...</div>

  // Cada tipo de búsqueda tiene sus propias etapas
  const tipoDe = Object.fromEntries(searches.map((s) => [s.id, s.type]))
  const porEtapa = (tipo, etapas) => etapas.map((etapa) => ({
    nombre: etapa,
    cantidad: candidates.filter((c) => tipoDe[c.search_id] === tipo && c.stage === etapa).length,
  }))
  const externas = porEtapa('externa', STAGES_EXTERNAL)
  const internas = porEtapa('interna', STAGES_INTERNAL)
  const etapasExport = [
    ...externas.map((e) => ({ tipo: 'Externa', ...e })),
    ...internas.map((e) => ({ tipo: 'Interna', ...e })),
  ]

  // Candidates per consultora
  const consultoraMap = {}
  candidates.filter((c) => tipoDe[c.search_id] === 'externa').forEach((c) => {
    const key = c.consultora || 'Sin consultora'
    consultoraMap[key] = (consultoraMap[key] || 0) + 1
  })
  const consultoraData = Object.entries(consultoraMap)
    .map(([nombre, cantidad]) => ({ nombre, cantidad }))
    .sort((a, b) => b.cantidad - a.cantidad)

  // Stats
  const totalSearches = searches.length
  const externalSearches = searches.filter((s) => s.type === 'externa').length
  const internalSearches = searches.filter((s) => s.type === 'interna').length
  const ingresados = candidates.filter((c) => c.stage === 'Ingreso').length

  const STAT_CARDS = [
    { label: 'Total búsquedas', valor: totalSearches, icono: Briefcase, color: '#1FA3DF' },
    { label: 'Búsquedas externas', valor: externalSearches, icono: Globe, color: '#0EA5A4' },
    { label: 'Búsquedas internas', valor: internalSearches, icono: Building2, color: '#6366F1' },
    { label: 'Total candidatos', valor: candidates.length, icono: Users, color: '#8B5CF6' },
    { label: 'Ingresos concretados', valor: ingresados, icono: UserCheck, color: '#22A06B' },
  ]

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <p className="text-sm text-gray-600">Incluye las búsquedas abiertas, en pausa y cerradas.</p>
        <ExportButtons
          getExport={() => ({
            fileName: 'Reporte de busquedas',
            title: 'Reporte de búsquedas',
            sections: [
              {
                title: 'Resumen',
                sheetName: 'Resumen',
                kpis: STAT_CARDS.map((c) => ({ label: c.label, value: c.valor })),
                columns: [{ key: 'tipo', header: 'Búsqueda' }, { key: 'nombre', header: 'Etapa' }, { key: 'cantidad', header: 'Candidatos' }],
                rows: etapasExport,
              },
              {
                title: 'Candidatos',
                sheetName: 'Candidatos',
                columns: asColumns(CANDIDATO_COLUMNS),
                rows: candidatosConBusqueda(candidates, searches),
              },
            ],
          })}
        />
      </div>
      <TarjetasResumen items={STAT_CARDS} columnas="lg:grid-cols-5" />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        <Barras titulo="Etapas de las externas" datos={externas} />
        <div className="space-y-4">
          <Barras titulo="Etapas de las internas" datos={internas} />
          <Barras titulo="Externas por consultora" datos={consultoraData} />
        </div>
      </div>

      {/* Per search detail */}
      <div className="bg-white rounded-2xl border border-line p-4">
        <h3 className="font-bold text-ink mb-3">Detalle por búsqueda</h3>
        {searches.length === 0 ? (
          <p className="text-sm text-gray-400 text-center py-4">Sin búsquedas todavía</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100">
                  <th className="text-left text-xs text-gray-500 font-medium pb-2 pr-4">Búsqueda</th>
                  <th className="text-left text-xs text-gray-500 font-medium pb-2 pr-4">Tipo</th>
                  <th className="text-center text-xs text-gray-500 font-medium pb-2 pr-4">Candidatos</th>
                  <th className="text-left text-xs text-gray-500 font-medium pb-2">Etapa más avanzada</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {searches.map((s) => {
                  const searchCandidates = candidates.filter((c) => c.search_id === s.id)
                  const etapas = embudoDe(s, searchCandidates.map((c) => c.stage))
                  const mostAdvanced = searchCandidates.reduce((max, c) => {
                    const idx = etapas.indexOf(c.stage)
                    return idx > etapas.indexOf(max) ? c.stage : max
                  }, 'CV Recibido')
                  return (
                    <tr key={s.id}>
                      <td className="py-2 pr-4 font-medium text-gray-800">{s.name}</td>
                      <td className="py-2 pr-4">
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                          s.type === 'externa' ? 'bg-teal-50 text-teal-700' : 'bg-indigo-50 text-indigo-700'
                        }`}>
                          {s.type === 'externa' ? 'Externa' : 'Interna'}
                        </span>
                      </td>
                      <td className="py-2 pr-4 text-center text-gray-600">{searchCandidates.length}</td>
                      <td className="py-2">
                        {searchCandidates.length > 0 ? (
                          <span className="text-xs text-ink inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-full" style={{ background: colorEtapa(s.type, mostAdvanced) }} />{mostAdvanced}</span>
                        ) : (
                          <span className="text-xs text-gray-300">—</span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
