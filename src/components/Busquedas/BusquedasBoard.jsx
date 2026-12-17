import { useState } from 'react'
import SearchList from './SearchList'
import ReportesView from './ReportesView'
import { Globe, Building2, BarChart2 } from 'lucide-react'
import Titulo from '../common/Titulo'
import { tenue } from '../../lib/colores'

const SUB_TABS = [
  { id: 'externas', label: 'Búsquedas Externas', icon: Globe, color: '#0EA5A4' },
  { id: 'internas', label: 'Búsquedas Internas', icon: Building2, color: '#6366F1' },
  { id: 'reportes', label: 'Reportes', icon: BarChart2, color: '#0F5B80' },
]

export default function BusquedasBoard() {
  const [activeTab, setActiveTab] = useState('externas')

  return (
    <div className="p-4 lg:p-6 flex flex-col gap-4">
      <div className="flex items-end justify-between gap-3 flex-wrap">
        <Titulo seccion="busquedas" subtitulo="Vacantes abiertas, candidatos y etapas de cada búsqueda.">Búsquedas</Titulo>
        <div className="flex gap-2 flex-wrap">
          {SUB_TABS.map(({ id, label, icon: Icon, color }) => {
            const activo = activeTab === id
            return (
              <button
                key={id}
                onClick={() => setActiveTab(id)}
                className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-colors border"
                style={activo ? { background: color, borderColor: color, color: '#fff' } : { background: tenue(color, '14'), borderColor: tenue(color, '33'), color }}
              >
                <Icon className="w-4 h-4" />
                {label}
              </button>
            )
          })}
        </div>
      </div>

      {activeTab === 'externas' && <SearchList type="externa" />}
      {activeTab === 'internas' && <SearchList type="interna" />}
      {activeTab === 'reportes' && <ReportesView />}
    </div>
  )
}
