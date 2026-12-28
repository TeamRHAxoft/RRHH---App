import { useState, useEffect, useCallback } from 'react'
import { ClipboardCheck, Eye } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { ENVIOS, fecha } from '../../lib/enviosIngreso'
import { autocompletar, bajarPdfFormulario, vacia } from '../../lib/formularios'
import CompletarFormulario from './CompletarFormulario'
import Titulo from '../common/Titulo'

/** Formularios de ingreso que le tocan a quien entró. La base manda solo esos.
    vistaPrevia: los de otra persona, cuando RRHH mira como ella; ahí no se guarda nada. */
export default function MisFormularios({ vistaPrevia }) {
  const [filas, setFilas] = useState(null)
  const [error, setError] = useState('')
  const [abierto, setAbierto] = useState(null)
  const cargar = useCallback(async () => {
    const { data, error: e } = vistaPrevia ? { data: vistaPrevia } : await supabase.rpc('mis_formularios', {})
    // PGRST202: todavía no se corrió formularios_ingreso.sql
    setError(e && e.code !== 'PGRST202' ? `No se pudieron cargar los formularios: ${e.message}` : '')
    setFilas(data || [])
  }, [vistaPrevia])
  useEffect(() => { const t = setTimeout(cargar, 0); return () => clearTimeout(t) }, [cargar])

  const f = filas?.find((x) => x.id === abierto)
  const tituloDe = (x) => ENVIOS.find((e) => e.id === x.tipo)?.titulo
  const personaDe = (x) => [x.persona, x.puesto, x.ingreso && `ingreso ${fecha(x.ingreso)}`].filter(Boolean).join(' · ')
  const empezado = (x) => !x.terminado && Object.values(x.respuestas || {}).some((v) => !vacia(v))
  const guardar = async (respuestas, terminado) => {
    if (vistaPrevia) throw new Error('Es una vista previa: no se guarda nada.')
    const { error: e } = await supabase.rpc('guardar_mi_formulario', { envio: f.id, respuestas, terminado })
    if (e) throw new Error(e.message)
    await cargar()
  }

  return (
    <div className="p-6 space-y-6">
      <Titulo seccion="formularios" subtitulo="Los formularios que te mandó RRHH para completar.">Formularios</Titulo>
      {error && <p className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
      {!filas ? <p className="text-sm text-ink-2">Cargando...</p>
        : !filas.length ? <p className="bg-white border border-line rounded-xl p-6 text-sm text-ink-2 text-center">No tenés formularios para completar.</p> : (
          <ul className="space-y-2">
            {filas.map((x) => (
              <li key={x.id} className="bg-white border border-line rounded-xl px-4 py-3 flex items-center gap-x-4 gap-y-2 flex-wrap">
                <div className="flex-1 min-w-52"><p className="font-semibold text-ink">{tituloDe(x)}</p><p className="text-xs text-ink-2">{personaDe(x)}</p></div>
                <span className={`text-xs font-medium px-2 py-1 rounded-full ${x.terminado ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-800'}`}>{x.terminado ? `Lo enviaste el ${fecha(x.el)}` : empezado(x) ? 'Empezado: falta enviarlo a RRHH' : `Para completar, desde el ${fecha(x.enviado_el)}`}</span>
                <button onClick={() => setAbierto(x.id)} aria-label={`${x.terminado ? 'Ver' : 'Completar'}: ${tituloDe(x)} de ${x.persona}`}
                  className={`flex items-center gap-1.5 text-sm font-semibold px-3 py-1.5 rounded-lg border border-brand-600 ${x.terminado ? 'bg-white text-brand-600 hover:bg-brand-50' : 'bg-brand-600 text-white hover:bg-brand-700'}`}>
                  {x.terminado ? <Eye className="w-4 h-4" /> : <ClipboardCheck className="w-4 h-4" />}{x.terminado ? 'Ver' : empezado(x) ? 'Seguir' : 'Completar'}
                </button>
              </li>
            ))}
          </ul>
        )}
      {f && <CompletarFormulario key={f.id} titulo={tituloDe(f)} persona={personaDe(f)} intro={f.intro} campos={f.campos} terminado={f.terminado}
        respuestas={f.terminado ? f.respuestas : autocompletar(f.campos, f.respuestas, f.datos)}
        nota={f.terminado ? `Completado por ${f.por} el ${fecha(f.el)}.` : ''}
        paraRrhh vistaPrevia={!!vistaPrevia} onGuardar={guardar} onClose={() => setAbierto(null)}
        onPdf={() => bajarPdfFormulario({ ...f, titulo: tituloDe(f), persona: personaDe(f), respuestas: f.terminado ? f.respuestas : autocompletar(f.campos, f.respuestas, f.datos) })} />}
    </div>
  )
}
