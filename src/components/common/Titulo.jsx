import { SECCIONES } from '../../lib/secciones'

// Título de cada solapa: ícono con el color de la sección, título grande y subtítulo
export default function Titulo({ seccion, children, subtitulo }) {
  const s = SECCIONES[seccion] || SECCIONES.home
  const Icono = s.icon
  return (
    <div className="flex items-center gap-3">
      <span className="w-11 h-11 rounded-2xl flex items-center justify-center text-white shrink-0 shadow-sm" style={{ background: s.color }}>
        <Icono className="w-5 h-5" />
      </span>
      <div className="min-w-0">
        <h2 className="text-2xl font-extrabold text-ink leading-tight">{children}</h2>
        {subtitulo && <p className="text-sm text-ink-2 mt-0.5">{subtitulo}</p>}
        <div className="h-1 w-14 rounded-full mt-1.5" style={{ background: s.color }} />
      </div>
    </div>
  )
}
