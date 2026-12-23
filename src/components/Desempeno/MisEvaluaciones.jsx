import { useState, useEffect, useCallback } from 'react'
import { supabase } from '../../lib/supabase'
import { ClipboardCheck, Eye } from 'lucide-react'
import { calcular, competenciasDe, esPrueba, estadoDe, mostrar, nombreEvaluacion, RESULTADOS } from '../../lib/evaluacionPersonal'
import EvaluacionDetalle from './EvaluacionDetalle'
import Titulo from '../common/Titulo'

/** Lo que ven líderes y colaboradores: las evaluaciones de su equipo y las propias. La base manda solo esas.
    vistaPrevia: las filas de otra persona, cuando RRHH mira como ella; ahí no se guarda nada. */
export default function MisEvaluaciones({ acceso, vistaPrevia }) {
  const [filas, setFilas] = useState(null)
  const [lista, setLista] = useState([])
  const [error, setError] = useState('')
  const [abierta, setAbierta] = useState(null)

  const cargar = useCallback(async () => {
    const [e, c] = await Promise.all([vistaPrevia ? { data: vistaPrevia } : supabase.rpc('mis_evaluaciones', {}), supabase.from('evaluacion_competencias').select('*').order('orden')])
    const err = e.error || c.error
    setError(err ? `No se pudieron cargar las evaluaciones: ${err.message}` : '')
    setFilas(e.data || []); setLista(c.data || [])
  }, [vistaPrevia])
  useEffect(() => { const t = setTimeout(cargar, 0); return () => clearTimeout(t) }, [cargar])

  const actual = filas?.find((f) => f.id === abierta)
  if (actual) return <div className="p-6"><EvaluacionDetalle key={actual.id} ev={actual} lista={lista} soy={actual.soy} vistaPrevia={!!vistaPrevia} todas={filas} onVolver={() => setAbierta(null)} onGuardado={cargar} /></div>

  const deMi = (ev) => ev.soy === 'colaborador'
  const grupos = [
    acceso.rol === 'lider' && { titulo: 'Mi equipo', filas: (filas || []).filter((f) => !deMi(f)), vacio: 'Todavía no hay evaluaciones de tu equipo. Las crea RRHH.' },
    { titulo: acceso.rol === 'lider' ? 'Mis evaluaciones' : '', filas: (filas || []).filter(deMi), vacio: 'Todavía no tenés evaluaciones.' },
  ].filter(Boolean)

  const pendiente = (ev) => {
    const est = estadoDe(ev).texto
    if (est === 'Completa' || ev.soy === 'anterior') return null
    if (ev.soy === 'lider') return ev.lider_lista ? null : 'Completar evaluación'
    return ev.lider_lista ? 'Leer y responder' : ev.auto_lista ? null : 'Autoevaluarme'
  }

  return (
    <div className="p-6 space-y-6">
      <Titulo seccion="desempeno" subtitulo={acceso.rol === 'lider' ? 'Las evaluaciones de tu equipo y las tuyas.' : 'Tus evaluaciones, tu autoevaluación y tu respuesta al feedback.'}>Evaluación de Desempeño</Titulo>
      {error && <p className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
      {!filas ? <p className="text-sm text-ink-2">Cargando...</p> : grupos.map((g) => (
        <section key={g.titulo} className="space-y-2">
          {g.titulo && <h3 className="font-bold text-ink">{g.titulo}</h3>}
          {!g.filas.length ? <p className="bg-white border border-line rounded-xl p-6 text-sm text-ink-2 text-center">{g.vacio}</p> : (
            <ul className="space-y-2">
              {g.filas.map((ev) => {
                const est = estadoDe(ev), r = calcular(ev.datos_lider, competenciasDe(lista, ev.datos_lider)), hacer = pendiente(ev)
                return (
                  <li key={ev.id} className="bg-white border border-line rounded-xl px-4 py-3 flex items-center gap-x-4 gap-y-2 flex-wrap">
                    <div className="flex-1 min-w-52">
                      <p className="font-semibold text-ink">{deMi(ev) ? nombreEvaluacion(ev) : ev.colaborador}</p>
                      <p className="text-xs text-ink-2">{(deMi(ev) ? [ev.lider && `Líder: ${ev.lider}`, ev.puesto] : [esPrueba(ev) ? `Período de prueba ${ev.year}` : ev.year, ev.puesto, ev.soy === 'anterior' && `La hizo ${ev.lider || 'otro líder'}`]).filter(Boolean).join(' · ')}</p>
                    </div>
                    <span className={`text-xs font-medium px-2 py-1 rounded-full ${est.clase}`}>{est.texto}</span>
                    {r.final != null && ev.lider_lista && <span className="text-sm"><b>{mostrar(r.final)}</b> <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${RESULTADOS[r.resultado]}`}>{r.resultado}</span></span>}
                    <button onClick={() => setAbierta(ev.id)} aria-label={`${hacer || 'Ver evaluación'}: ${ev.colaborador} ${ev.year}`}
                      className={`flex items-center gap-1.5 text-sm font-semibold px-3 py-1.5 rounded-lg border border-[#8B5CF6] ${hacer ? 'bg-[#8B5CF6] text-white hover:bg-[#7C3AED]' : 'bg-white text-[#6D28D9] hover:bg-[#8B5CF6]/10'}`}>
                      {hacer ? <ClipboardCheck className="w-4 h-4" /> : <Eye className="w-4 h-4" />}{hacer || 'Ver evaluación'}
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      ))}
    </div>
  )
}
