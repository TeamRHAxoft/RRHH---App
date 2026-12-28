import { useState } from 'react'
import { Check } from 'lucide-react'
import { armarMail } from '../../lib/mail'

/** Lo que se ve después de tocar Enviar: falta el último paso, que se hace en el programa de mail. */
export default function MailAbierto({ mail, asunto, cuerpo, adjuntos }) {
  const [copiado, setCopiado] = useState('')
  const copiar = async () => {
    try { await navigator.clipboard.writeText(`Para: ${mail}\nAsunto: ${asunto}\n\n${cuerpo}`); setCopiado('Copiado. Pegalo en un mail nuevo.') } catch { setCopiado('No se pudo copiar.') }
  }
  return (
    <div role="status" className="bg-green-50 border border-green-200 text-green-900 rounded-xl p-4 space-y-2 text-sm">
      <p className="font-semibold flex items-center gap-2"><Check className="w-4 h-4 shrink-0" />Quedó guardado. Falta un paso:</p>
      <p>Se abrió tu programa de mail con todo escrito. {adjuntos > 0 && <><b>Adjuntá {adjuntos === 1 ? 'el archivo' : 'los archivos'}</b> que se {adjuntos === 1 ? 'descargó' : 'descargaron'} y </>}{adjuntos > 0 ? 'mandalo' : <b>Mandalo</b>} desde ahí.</p>
      <p>¿No se abrió? <a href={armarMail(mail, asunto, cuerpo)} className="font-semibold underline">Abrirlo de nuevo</a> o <button type="button" onClick={copiar} className="font-semibold underline">copiar el texto</button>. {copiado}</p>
    </div>
  )
}
