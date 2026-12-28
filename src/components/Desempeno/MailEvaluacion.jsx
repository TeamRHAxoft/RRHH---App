import { useEffect, useState } from 'react'
import { Send, X } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { armarMail, mailValido } from '../../lib/mail'
import { accesoDe, problemaAcceso } from '../../lib/accesoDe'
import { avisosDe, fechaCorta, hoy } from '../../lib/evaluacionPersonal'
import AvisoAcceso from '../common/AvisoAcceso'
import MailAbierto from '../common/MailAbierto'

/** Avisa por mail a quien le toca hacer algo en una evaluación. Enviar da el acceso si falta, guarda la fecha y abre el mail escrito. */
export default function MailEvaluacion({ ev, filas, onClose, onEnviado }) {
  const [avisos] = useState(() => avisosDe(ev, filas, window.location.origin))
  const [elegido, setElegido] = useState(avisos[0].id)
  const [accesos, setAccesos] = useState(null)
  const [mails, setMails] = useState({}) // lo que se escribió a mano
  const [mandado, setMandado] = useState(null)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')
  const a = avisos.find((x) => x.id === elegido)

  useEffect(() => {
    let vivo = true
    supabase.from('accesos').select('*').then(({ data, error: e }) => { if (!vivo) return; setAccesos(data || []); if (e) setError(`No se pudieron leer los accesos: ${e.message}`) })
    return () => { vivo = false }
  }, [])

  // Las evaluaciones se ven por nombre: tiene que ser el mismo en Accesos
  const conocido = accesos && a.nombre && accesoDe(accesos, { nombre: a.nombre, mail: '', rol: a.para, porNombre: true }).acceso
  const mail = (mails[a.para] ?? conocido?.email ?? '').trim().toLowerCase()
  const acceso = accesos && accesoDe(accesos, { nombre: a.nombre, mail, rol: a.para, porNombre: true })
  const poner = (m) => { setMails((x) => ({ ...x, [a.para]: m })); setError('') }
  const avisado = ev[a.columna]

  const enviar = async () => {
    const problema = !a.nombre ? 'Esta evaluación no tiene líder. Agregalo con el lápiz, en la lista.' : !mailValido(mail) ? `Falta el mail de ${a.nombre}, o está mal escrito.` : problemaAcceso(acceso, a.nombre)
    if (problema) { setError(problema); return }
    setEnviando(true); setError('')
    try {
      const ok = ({ error: e }) => { if (e) throw new Error(`No se guardó: ${e.message}`) }
      if (acceso.clave === 'falta') {
        const nuevo = { email: mail, nombre: a.nombre, rol: a.para }
        ok(await supabase.from('accesos').insert([nuevo])); setAccesos((x) => [...x, nuevo])
      }
      // Sin la columna, todavía no se corrió desempeno_avisos.sql: se manda igual, sin anotar la fecha
      if (a.columna in ev) ok(await supabase.from('evaluaciones_personales').update({ [a.columna]: hoy() }).in('id', a.ids))
      setMandado({ mail, asunto: a.asunto, cuerpo: a.cuerpo })
      onEnviado()
      window.location.assign(armarMail(mail, a.asunto, a.cuerpo))
    } catch (e) { setError(e.message) }
    setEnviando(false)
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50 p-4">
      <div role="dialog" aria-label={`Enviar: ${ev.colaborador}`} className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between p-5 border-b">
          <div><h3 className="font-bold text-ink">Enviar la evaluación</h3><p className="text-sm text-ink-2">{ev.colaborador}</p></div>
          <button onClick={onClose} aria-label="Cerrar" className="text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
        </div>
        <div className="p-5 space-y-4">
          {avisos.length > 1 && <div role="group" aria-label="A quién" className="grid sm:grid-cols-2 gap-2">
            {avisos.map((x) => (
              <button key={x.id} type="button" aria-pressed={x.id === elegido} onClick={() => { setElegido(x.id); setMandado(null); setError('') }}
                className={`p-3 rounded-lg text-sm text-left border ${x.id === elegido ? 'bg-brand-50 border-brand-600 text-brand-700 ring-1 ring-brand-600' : 'bg-white border-gray-300 text-ink hover:border-brand-400'}`}>
                <b className="block">{x.para === 'lider' ? 'Al líder' : 'Al colaborador'}</b>{x.pide}</button>
            ))}
          </div>}
          {mandado ? <MailAbierto {...mandado} /> : <>
            {avisos.length === 1 && <p className="text-sm text-ink">{a.pide}</p>}
            <label className="block text-sm font-medium text-gray-700">Mail de {a.nombre || (a.para === 'lider' ? 'el líder' : 'el colaborador')}
              <input type="email" value={mails[a.para] ?? conocido?.email ?? ''} onChange={(e) => poner(e.target.value)} placeholder="nombre@axoft.com"
                className="w-full mt-1 border border-gray-300 rounded-lg px-3 py-2 text-sm font-normal focus:outline-none focus:ring-2 focus:ring-brand-400 bg-white" />
            </label>
            {acceso && a.nombre && <AvisoAcceso estado={acceso} nombre={a.nombre} mail={mail} rol={a.para} onUsarMail={poner} />}
            {!a.nombre && <p className="text-sm text-yellow-900 bg-yellow-50 rounded-lg px-3 py-2">Esta evaluación no tiene líder. Agregalo con el lápiz, en la lista.</p>}
            {a.nota && <p className="text-sm text-ink-2">{a.nota}</p>}
            {avisado && <p className="text-sm text-ink-2">Ya se lo enviaste el {fechaCorta(avisado)}.</p>}
            <details className="border border-line rounded-lg px-3 py-2">
              <summary className="text-sm font-medium text-ink cursor-pointer">Ver el mail que va a recibir</summary>
              <div className="pt-3 text-sm space-y-2"><p><b>Asunto:</b> {a.asunto}</p><p className="whitespace-pre-line break-words">{a.cuerpo}</p></div>
            </details>
          </>}
          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
          {mandado ? <button type="button" onClick={onClose} className="w-full border border-gray-300 text-gray-700 rounded-lg py-2.5 text-sm font-medium hover:bg-gray-50">Cerrar</button>
            : <button type="button" disabled={enviando || !accesos} onClick={enviar} className="w-full flex items-center justify-center gap-1.5 bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold px-4 py-2.5 rounded-lg disabled:opacity-50"><Send className="w-4 h-4" />{enviando ? 'Enviando...' : `${avisado ? 'Reenviar' : 'Enviar'} a ${a.nombre || 'el líder'}`}</button>}
        </div>
      </div>
    </div>
  )
}
