import { tenue } from '../../lib/colores'

// Botón redondo de filtro con color propio
export default function Chip({ activo, color = '#1FA3DF', onClick, children }) {
  return (
    <button onClick={onClick} className="px-3.5 py-1.5 rounded-full text-sm font-bold transition-colors border"
      style={activo ? { background: color, borderColor: color, color: '#fff' } : { background: tenue(color, '12'), borderColor: tenue(color, '33'), color }}>
      {children}
    </button>
  )
}
