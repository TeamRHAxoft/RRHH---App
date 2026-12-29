import { useState } from 'react'
import { ClipboardCheck, Mail, X } from 'lucide-react'
import { autocompletar } from '../../lib/formularios'
import { fecha, textoMail } from '../../lib/enviosIngreso'
import HojaFormulario from './HojaFormulario'

const EJEMPLO = { id: '', nombre_apellido: 'Nombre y apellido', puesto: 'Puesto', area: 'Área', lider: 'Nombre del líder', fecha_estimada_ingreso: null }

/** Lo que recibe el líder o el colaborador: el mail y el formulario. Se puede probar, no se guarda ni se manda nada. unaSola: el envío de esa persona. */
export default function VistaPrevia({ envio, formulario, archivos, personas, respuestas = {}, unaSola, onClose }) {
  const [quien, setQuien] = useState(personas[0]?.id || '')
  const [parte, setParte] = useState(formulario ? 'formulario' : 'mail')
  const [tocados, setTocados] = useState({})
  const persona = personas.find((p) => p.id === quien) || EJEMPLO
  const alLider = envio.para === 'lider'
  const recibe = alLider ? 'el líder' : 'el colaborador'
  const lider = unaSola ? persona.lider || '' : persona.lider || persona.solicitado_por || ''
  const mail = textoMail(envio.id, persona, { lider, enlaces: archivos.filter((a) => a.enlace).map((a) => a.enlace), enApp: formulario && window.location.origin })
  const adjuntos = formulario ? [] : archivos.filter((a) => a.file_path)
  const para = alLider ? [lider, persona.mail_lider] : [persona.nombre_apellido, persona.mail_colaborador]
  const partes = [{ id: 'mail', nombre: 'El mail', icon: Mail }, ...(formulario ? [{ id: 'formulario', nombre: 'El formulario en la app', icon: ClipboardCheck }] : [])]
  return (
    <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50 p-4">
      <div role="dialog" aria-label={`Vista previa de ${envio.titulo}`} className="bg-white rounded-2xl shadow-xl w-full max-w-4xl max-h-[92vh] flex flex-col">
        <div className="flex items-start justify-between p-5 border-b">
          <div><h3 className="font-bold text-ink">{envio.titulo}: {unaSola ? `lo que va a recibir ${(alLider ? lider : persona.nombre_apellido) || recibe}` : `lo que recibe ${recibe}`}</h3><p className="text-sm text-ink-2">Es una vista previa. Podés probar el formulario: no se guarda ni se manda nada.</p></div>
          <button onClick={onClose} aria-label="Cerrar" className="text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
        </div>
        <div className="px-5 py-3 border-b flex items-center justify-between gap-3 flex-wrap">
          <div className="flex gap-2">
            {partes.map(({ id, nombre, icon: Icono }) => <button key={id} type="button" aria-pressed={parte === id} onClick={() => setParte(id)} className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold border ${parte === id ? 'bg-brand-600 border-brand-600 text-white' : 'bg-white border-gray-300 text-ink hover:border-brand-400'}`}><Icono className="w-4 h-4" />{nombre}</button>)}
          </div>
          {!unaSola && personas.length > 0 && <label className="flex items-center gap-2 text-sm text-ink-2">Con los datos de
            <select value={quien} onChange={(e) => { setQuien(e.target.value); setTocados({}) }} className="border border-gray-300 rounded-lg px-2 py-1.5 text-sm bg-white text-ink max-w-52">{personas.map((p) => <option key={p.id} value={p.id}>{p.nombre_apellido}</option>)}</select></label>}
        </div>
        <div className="p-5 overflow-y-auto bg-gray-50 rounded-b-2xl">
          {parte === 'mail' ? (
            <div className="bg-white border border-line rounded-xl text-sm text-ink">
              <div className="border-b border-line p-4 space-y-1">
                <p><span className="text-ink-2">Para:</span> {para.filter(Boolean).join(' · ') || (alLider ? 'Falta cargar el líder' : 'Falta cargar el mail')}</p>
                <p><span className="text-ink-2">Asunto:</span> <b>{mail.asunto}</b></p>
                {adjuntos.length > 0 && <p><span className="text-ink-2">Adjuntos, los agregás vos:</span> {adjuntos.map((a) => a.file_nombre).join(', ')}</p>}
              </div>
              <p className="p-4 whitespace-pre-line break-words">{mail.cuerpo}</p>
            </div>
          ) : (
            <>
              <p className="text-sm text-ink-2 mb-3">{[persona.nombre_apellido, persona.puesto, persona.fecha_estimada_ingreso && `ingreso ${fecha(persona.fecha_estimada_ingreso)}`].filter(Boolean).join(' · ')}</p>
              <HojaFormulario campos={formulario.campos} intro={formulario.intro} valores={{ ...autocompletar(formulario.campos, respuestas, persona), ...tocados }} onChange={(id, v) => setTocados((x) => ({ ...x, [id]: v }))} />
            </>
          )}
        </div>
      </div>
    </div>
  )
}
