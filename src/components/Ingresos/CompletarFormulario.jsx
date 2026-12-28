import { useRef, useState } from 'react'
import { Check, FileText, Send, X } from 'lucide-react'
import { faltantes, vacia } from '../../lib/formularios'
import HojaFormulario from './HojaFormulario'

/** Ventana para responder un formulario o verlo terminado. onGuardar(respuestas, terminado) tira error si no se pudo. */
export default function CompletarFormulario({ titulo, persona, intro, campos, respuestas, terminado, nota, vistaPrevia, paraRrhh, onGuardar, onPdf, onReabrir, onClose }) {
  const [valores, setValores] = useState(respuestas)
  const [cambio, setCambio] = useState(false)
  const [revisar, setRevisar] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [aviso, setAviso] = useState(null) // { ok, texto }
  const hoja = useRef(null)
  const faltan = faltantes(campos, valores)
  const aResponder = campos.filter((c) => !['titulo', 'dato'].includes(c.tipo))
  const hechas = aResponder.filter((c) => !vacia(valores[c.id])).length

  const guardar = async (terminar) => {
    if (terminar && faltan.length) { setRevisar(true); setAviso({ texto: `Falta completar: ${faltan.map((c) => c.texto.replace(/[.:]$/, '')).join(', ')}.` }); setTimeout(() => hoja.current?.querySelector('[data-falta]')?.scrollIntoView({ block: 'center' }), 50); return }
    if (terminar && !confirm(paraRrhh ? '¿Enviarlo a RRHH? Después no se puede cambiar. Si hay un error, pediles que lo vuelvan a abrir.' : '¿Terminar el formulario? Si después hay que corregir algo, se puede volver a abrir.')) return
    setGuardando(true); setAviso(null)
    try { await onGuardar(valores, terminar); setCambio(false); setAviso({ ok: true, texto: terminar ? (paraRrhh ? 'Listo, RRHH ya lo recibió.' : 'Listo, quedó terminado.') : `Guardado. Todavía falta terminarlo: cuando esté completo, tocá «${paraRrhh ? 'Enviar a RRHH' : 'Terminar'}».` }) } catch (e) { setAviso({ texto: e.message }) }
    setGuardando(false)
  }
  const accion = async (f) => { setGuardando(true); setAviso(null); try { await f() } catch (e) { setAviso({ texto: e.message }) } setGuardando(false) }
  const cerrar = () => { if (!cambio || vistaPrevia || confirm('Hay cambios sin guardar. ¿Cerrar igual?')) onClose() }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50 p-4">
      <div role="dialog" aria-label={titulo} className="bg-white rounded-2xl shadow-xl w-full max-w-4xl max-h-[92vh] flex flex-col">
        <div className="flex items-start justify-between p-5 border-b">
          <div><h3 className="font-bold text-ink">{titulo}</h3><p className="text-sm text-ink-2">{persona}</p></div>
          <button onClick={cerrar} aria-label="Cerrar" className="text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
        </div>
        <div ref={hoja} className="p-5 space-y-4 overflow-y-auto bg-gray-50">
          {nota && <p className="text-sm text-green-800 bg-green-50 rounded-lg px-3 py-2">{nota}</p>}
          <HojaFormulario campos={campos} intro={intro} valores={valores} bloqueado={terminado || guardando} faltan={revisar && !terminado ? faltan : []}
            onChange={(id, v) => { setValores((x) => ({ ...x, [id]: v })); setCambio(true); setAviso(null) }} />
        </div>
        <div className="border-t p-4 space-y-3">
          {aviso && <p role={aviso.ok ? 'status' : 'alert'} className={`text-sm ${aviso.ok ? 'text-green-700' : 'text-red-600'}`}>{aviso.texto}</p>}
          {vistaPrevia && !terminado && <p className="text-sm text-ink-2">Vista previa: podés probar el formulario, pero no se guarda.</p>}
          <div className="flex flex-wrap gap-3 justify-end items-center">
            {!terminado && aResponder.length > 0 && <p className="mr-auto text-sm text-ink-2">{hechas} de {aResponder.length} respondidas{campos.some((c) => c.obligatorio) && '. Las que tienen * son obligatorias'}</p>}
            <button type="button" disabled={guardando || cambio} title={cambio ? 'Guardá primero' : undefined} onClick={() => accion(onPdf)} className="flex items-center gap-1.5 border border-gray-300 text-gray-700 rounded-lg px-4 py-2 text-sm hover:bg-gray-50 disabled:opacity-50"><FileText className="w-4 h-4" />Descargar PDF</button>
            {terminado ? onReabrir && <button type="button" disabled={guardando} onClick={() => confirm('¿Volver a abrirlo para corregir? Va a figurar sin responder hasta que se termine de nuevo.') && accion(onReabrir)} className="border border-gray-300 text-gray-700 rounded-lg px-4 py-2 text-sm hover:bg-gray-50 disabled:opacity-50">Volver a abrir</button>
              : <>
                <button type="button" disabled={guardando || vistaPrevia} onClick={() => guardar(false)} className="border border-brand-600 text-brand-600 rounded-lg px-4 py-2 text-sm font-medium hover:bg-brand-50 disabled:opacity-50">Guardar y seguir después</button>
                <button type="button" disabled={guardando || vistaPrevia} onClick={() => guardar(true)} className="flex items-center gap-1.5 bg-brand-600 hover:bg-brand-700 text-white rounded-lg px-4 py-2 text-sm font-medium disabled:opacity-50">{paraRrhh ? <><Send className="w-4 h-4" />Enviar a RRHH</> : <><Check className="w-4 h-4" />Terminar</>}</button>
              </>}
          </div>
        </div>
      </div>
    </div>
  )
}
