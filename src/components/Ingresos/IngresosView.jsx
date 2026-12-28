import { useState, useEffect, useCallback } from 'react'
import { UserPlus, GraduationCap, UserMinus, Send, ListPlus } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { personasDe, pendientes, egresoDe } from '../../lib/enviosIngreso'
import EnviosIngreso from './EnviosIngreso'
import IngresosTable from './IngresosTable'
import EgresosTable from './EgresosTable'
import Titulo from '../common/Titulo'
import { tenue } from '../../lib/colores'
import { normalizar } from '../../lib/evaluacionPersonal'
import { useListas } from '../../lib/listas'

const currentYear = new Date().getFullYear()
const YEARS = Array.from({ length: 5 }, (_, i) => currentYear - i)

const PESTANAS = [
  { id: 'general', label: 'Ingresos', icon: UserPlus, color: '#22A06B' },
  { id: 'academia', label: 'Academia', icon: GraduationCap, color: '#F59E0B' },
  { id: 'envios', label: 'Envíos', icon: Send, color: '#0B7FB8' },
  { id: 'egresos', label: 'Egresos', icon: UserMinus, color: '#E5484D' },
]

export default function IngresosView() {
  const { editar } = useListas()
  const [activeTab, setActiveTab] = useState('general')
  const [year, setYear] = useState(currentYear)
  const [envios, setEnvios] = useState(null) // { ingresos, registros, archivos, error }

  const cargarEnvios = useCallback(async () => {
    const [i, r, a, e, f, x, ...o] = await Promise.all([
      supabase.from('ingresos').select('*').in('year', [year, year - 1]),
      supabase.from('ingreso_envios').select('*'),
      supabase.from('ingreso_archivos').select('*').order('created_at'),
      supabase.from('egresos').select('*'),
      supabase.from('ingreso_formularios').select('*'),
      supabase.from('accesos').select('*'),
      supabase.from('onboarding_estructura').select('*').order('orden'),
      supabase.from('onboarding_recursos').select('*').order('orden'),
      supabase.from('onboarding_recorridos').select('*'),
      supabase.from('onboarding_avance').select('*'),
    ])
    const err = i.error || r.error || a.error || e.error
    setEnvios({ ingresos: (i.data || []).map((p) => ({ ...p, egreso: egresoDe(e.data || [], p) })), registros: r.data || [], archivos: a.data || [], error: err?.message,
      // null: todavía no se corrió formularios_ingreso.sql. Los envíos siguen funcionando igual.
      formularios: f.error ? null : f.data,
      accesos: x.data || [],
      // null: falta correr accesos.sql u onboarding_estructura.sql. No se muestra la columna.
      onboarding: x.error || o.some((q) => q.error) ? null : { estructura: o[0].data, pasos: o[1].data, recorridos: o[2].data, avance: o[3].data },
      tieneAcceso: x.error ? () => true : (rol, nombre, mail) => x.data.some((p) => (rol !== 'lider' || p.rol === 'lider')
        && ((nombre && normalizar(p.nombre) === normalizar(nombre)) || (mail && p.email === mail.trim().toLowerCase()))) })
  }, [year])
  // Se vuelve a leer al cambiar de pestaña, por si se tocó la tabla de ingresos
  useEffect(() => { const t = setTimeout(cargarEnvios, 0); return () => clearTimeout(t) }, [cargarEnvios, activeTab])

  const personas = envios && !envios.error ? personasDe(envios.ingresos, year) : []
  const faltan = pendientes(personas, envios?.registros || [])

  return (
    <div className="p-4 lg:p-6 flex flex-col gap-4">
      <div className="flex items-end justify-between flex-wrap gap-3">
        <Titulo seccion="ingresos" subtitulo="Altas, Academia y bajas del año.">Ingresos y Egresos</Titulo>
        <div className="flex items-center gap-2">
        <button onClick={() => editar('area')} className="flex items-center gap-2 border border-line rounded-lg px-3 py-2 text-sm font-semibold text-gray-700 bg-white hover:bg-gray-50"><ListPlus className="w-4 h-4 text-brand-600" />Editar desplegables</button>
        <select
          value={year}
          onChange={(e) => setYear(Number(e.target.value))}
          className="border border-line rounded-lg px-3 py-2 text-sm font-semibold text-gray-700 focus:outline-none focus:ring-2 focus:ring-brand-400 bg-white"
        >
          {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
        </div>
      </div>

      <div className="flex gap-2 flex-wrap">
        {PESTANAS.map(({ id, label, icon: Icono, color }) => {
          const activo = activeTab === id
          return (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-colors border"
              style={activo ? { background: color, borderColor: color, color: '#fff' } : { background: tenue(color, '14'), borderColor: tenue(color, '33'), color }}
            >
              <Icono className="w-4 h-4" />{label}
              {id === 'envios' && faltan > 0 && <span title={`${faltan} para enviar o reclamar`} className="min-w-5 h-5 px-1.5 rounded-full bg-[#E5484D] text-white text-xs flex items-center justify-center">{faltan}</span>}
            </button>
          )
        })}
      </div>

      {activeTab === 'egresos'
        ? <EgresosTable year={year} />
        : activeTab === 'envios' ? <EnviosIngreso datos={envios} personas={personas} year={year} recargar={cargarEnvios} />
        : <IngresosTable tipo={activeTab} year={year} onDesvincular={cargarEnvios} />}
    </div>
  )
}
