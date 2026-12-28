import { tenue } from '../../lib/colores'

// Fila de tarjetas de colores con números de resumen: [{ label, valor, icono, color }]
export default function TarjetasResumen({ items, columnas = 'lg:grid-cols-4' }) {
  return (
    <div className={`grid grid-cols-2 ${columnas} gap-3`}>
      {items.map(({ label, valor, icono: Icono, color }) => (
        <div key={label} className="bg-white rounded-2xl border border-line p-4 flex items-center gap-3 shadow-sm" style={{ borderTop: `4px solid ${color}` }}>
          <span className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0" style={{ background: tenue(color, '1F'), color }}><Icono className="w-5 h-5" /></span>
          <div className="min-w-0">
            <p className="text-2xl font-extrabold leading-none" style={{ color }}>{valor}</p>
            <p className="text-xs font-medium text-ink-2 mt-1 leading-tight">{label}</p>
          </div>
        </div>
      ))}
    </div>
  )
}
