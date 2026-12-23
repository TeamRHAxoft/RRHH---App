import { useEffect, useState } from 'react'
import { Copy, Mail, X } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { armarMail } from '../../lib/mail'
import { avisosDe, normalizar } from '../../lib/evaluacionPersonal'

/** Avisos por mail de una evaluación: a quién le toca hacer algo y el texto ya escrito. */
export default function MailEvaluacion({ ev, filas, onClose }) {
  const avisos = avisosDe(ev, filas, window.location.origin)
  const [elegido, setElegido] = useState(avisos[0].id)
  const [accesos, setAccesos] = useState(null)
  const [mails, setMails] = useState({}) // lo que se escribió a mano
  const [copiado, setCopiado] = useState('')
  const a = avisos.find((x) => x.id === elegido)

  useEffect(() => {
    let vivo = true
    supabase.from('accesos').select('*').then(({ data, error }) => { if (vivo) setAccesos(error ? [] : data) })
    return () => { vivo = false }
  }, [])

  // Las evaluaciones se ven por nombre: tiene que ser el mismo en Accesos
  const acceso = accesos?.find((p) => normalizar(p.nombre) === normalizar(a.nombre) && (a.para !== 'lider' || p.rol !== 'colaborador'))
  const mail = mails[a.para] ?? acceso?.email ?? ''
  const copiar = async () => {
    try { await navigator.clipboard.writeText(a.cuerpo); setCopiado('Texto copiado.') } catch { setCopiado('No se pudo copiar. Seleccioná el texto y copialo a mano.') }
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50 p-4">
      <div role="dialog" aria-label={`Avisar por mail: ${ev.colaborador}`} className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between p-5 border-b">
          <div><h3 className="font-bold text-ink">Avisar por mail</h3><p className="text-sm text-ink-2">Evaluación de {ev.colaborador}</p></div>
          <button onClick={onClose} aria-label="Cerrar" className="text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
        </div>
        <div className="p-5 space-y-4">
          <div role="group" aria-label="Aviso" className="flex flex-wrap gap-2">
            {avisos.map((x) => (
              <button key={x.id} type="button" aria-pressed={x.id === elegido} onClick={() => { setElegido(x.id); setCopiado('') }}
                className={`px-3 py-1.5 rounded-lg text-sm border ${x.id === elegido ? 'bg-brand-600 border-brand-600 text-white font-semibold' : 'bg-white border-gray-300 text-ink hover:border-brand-400'}`}>{x.titulo}</button>
            ))}
          </div>
          <label className="block text-sm font-medium text-gray-700">Mail de {a.nombre || (a.para === 'lider' ? 'el líder' : 'el colaborador')}
            <input type="email" value={mail} onChange={(e) => setMails((m) => ({ ...m, [a.para]: e.target.value }))} placeholder="nombre@axoft.com"
              className="w-full mt-1 border border-gray-300 rounded-lg px-3 py-2 text-sm font-normal focus:outline-none focus:ring-2 focus:ring-brand-400 bg-white" />
          </label>
          {accesos && !acceso && (
            <p className="text-sm text-yellow-800 bg-yellow-50 rounded-lg px-3 py-2">
              {!a.nombre ? 'Esta evaluación no tiene líder cargado. Agregalo con el lápiz.'
                : `${a.nombre} todavía no tiene acceso${a.para === 'lider' ? ' de Líder' : ''} a la app con ese nombre: no va a poder ver la evaluación. Dáselo desde el ícono Accesos.`}
            </p>
          )}
          {a.nota && <p className="text-xs text-ink-2">{a.nota}</p>}
          <div className="border border-line rounded-lg p-3 text-sm space-y-2 bg-gray-50">
            <p><b>Asunto:</b> {a.asunto}</p>
            <p className="whitespace-pre-line break-words">{a.cuerpo}</p>
          </div>
          {copiado && <p role="status" className="text-sm text-ink-2">{copiado}</p>}
          <div className="flex flex-wrap justify-end gap-3">
            <button type="button" onClick={copiar} className="flex items-center gap-1.5 border border-gray-300 text-gray-700 rounded-lg px-4 py-2 text-sm hover:bg-gray-50"><Copy className="w-4 h-4" />Copiar texto</button>
            <a href={armarMail(mail, a.asunto, a.cuerpo)} className="flex items-center gap-1.5 bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium px-4 py-2 rounded-lg"><Mail className="w-4 h-4" />Abrir mail con el texto listo</a>
          </div>
        </div>
      </div>
    </div>
  )
}
