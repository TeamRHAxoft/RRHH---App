import { Check } from 'lucide-react'
import { avanceDe, pasosDelLugar } from '../../lib/estructuraOnboarding'
import { Barra } from './MiAvance'

const dia = (f) => (f ? new Date(f).toLocaleDateString('es-AR') : '')
/** Los pasos que le tocan, primero los generales del área y después los propios. */
const enOrden = (pasos, lugar) => pasosDelLugar(pasos, lugar).sort((a, b) => (!!a.equipo - !!b.equipo) || (!!a.puesto - !!b.puesto) || a.orden - b.orden)

export function ListaDePasos({ pasos, lugar, hechos = [] }) {
  return (
    <ol className="space-y-1.5">
      {enOrden(pasos, lugar).map((p, i) => {
        const h = hechos.find((x) => x.paso === p.id)
        return (
          <li key={p.id} className="flex items-start gap-2 text-sm">
            <span className={`w-5 h-5 mt-px rounded-full text-xs font-bold flex items-center justify-center shrink-0 ${h ? 'bg-green-600 text-white' : 'bg-gray-100 text-ink-2'}`}>{h ? <Check className="w-3 h-3" aria-label="Hecho" /> : i + 1}</span>
            <span className={`flex-1 min-w-0 break-words ${h ? 'text-ink-2' : 'text-ink'}`}>{p.titulo}</span>
            {h && <span className="text-xs text-ink-2 shrink-0">Hecho el {dia(h.hecho_el)}</span>}
          </li>
        )
      })}
    </ol>
  )
}

/** Cuánto lleva una persona y, al abrirlo, qué hizo y qué le falta. "hechos": [{ paso, hecho_el }] */
export default function AvancePersona({ nombre, lugar, pasos, hechos }) {
  const { total, listos, pct } = avanceDe(pasos, new Set(hechos.map((h) => h.paso)), lugar)
  if (!total) return <p className="text-sm text-yellow-900 bg-yellow-50 rounded-lg px-3 py-2">Todavía no hay pasos cargados para su puesto.</p>
  return (
    <div className="space-y-2">
      <div className="flex justify-between items-baseline gap-3 text-sm">
        <span className="text-ink-2">{!listos ? `${nombre} todavía no marcó ningún paso` : listos === total ? `${nombre} completó todos los pasos` : `${nombre} marcó ${listos} de ${total} pasos como hechos`}</span>
        <b className="text-ink">{pct}%</b>
      </div>
      <Barra pct={pct} nombre={`Avance de ${nombre}`} />
      <details>
        <summary className="text-sm font-medium text-brand-600 cursor-pointer hover:underline">Ver qué marcó {nombre} y qué le falta</summary>
        <div className="pt-3"><ListaDePasos pasos={pasos} lugar={lugar} hechos={hechos} /></div>
      </details>
    </div>
  )
}
