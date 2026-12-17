import { useState } from 'react'
import { UserPlus, GraduationCap, UserMinus } from 'lucide-react'
import IngresosTable from './IngresosTable'
import EgresosTable from './EgresosTable'
import Titulo from '../common/Titulo'
import { tenue } from '../../lib/colores'

const currentYear = new Date().getFullYear()
const YEARS = Array.from({ length: 5 }, (_, i) => currentYear - i)

const PESTANAS = [
  { id: 'general', label: 'Ingresos', icon: UserPlus, color: '#22A06B' },
  { id: 'academia', label: 'Academia', icon: GraduationCap, color: '#F59E0B' },
  { id: 'egresos', label: 'Egresos', icon: UserMinus, color: '#E5484D' },
]

export default function IngresosView() {
  const [activeTab, setActiveTab] = useState('general')
  const [year, setYear] = useState(currentYear)

  return (
    <div className="p-4 lg:p-6 flex flex-col gap-4">
      <div className="flex items-end justify-between flex-wrap gap-3">
        <Titulo seccion="ingresos" subtitulo="Altas, Academia y bajas del año.">Ingresos y Egresos</Titulo>
        <select
          value={year}
          onChange={(e) => setYear(Number(e.target.value))}
          className="border border-line rounded-lg px-3 py-2 text-sm font-semibold text-gray-700 focus:outline-none focus:ring-2 focus:ring-brand-400 bg-white"
        >
          {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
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
            </button>
          )
        })}
      </div>

      {activeTab === 'egresos'
        ? <EgresosTable year={year} />
        : <IngresosTable tipo={activeTab} year={year} />}
    </div>
  )
}
