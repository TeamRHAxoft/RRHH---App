import { mailValido } from '../../lib/mail'
import { problemaAcceso } from '../../lib/accesoDe'
import { FALTA_USUARIO } from '../../lib/entrada'

/** Dice si la persona va a poder entrar a verlo y, si no, qué hacer. */
export default function AvisoAcceso({ estado, nombre, mail, rol, onUsarMail }) {
  if (!mailValido(mail)) return null
  if (estado.clave === 'ok') return <p className="text-sm text-green-800">{estado.acceso.rol === 'rrhh' ? `${estado.acceso.nombre} es de RRHH: lo completa desde esta misma pantalla.` : 'Ya tiene acceso a la app.'}</p>
  if (estado.clave === 'falta') return <p className="text-sm text-ink-2">Todavía no tiene acceso: al enviar se le da como <b>{rol === 'lider' ? 'Líder' : 'Colaborador'}</b>. {FALTA_USUARIO}</p>
  return (
    <p className="text-sm text-yellow-900 bg-yellow-50 rounded-lg px-3 py-2">{problemaAcceso(estado, nombre)}
      {estado.clave === 'otroMail' && <> <button type="button" onClick={() => onUsarMail(estado.acceso.email)} className="font-semibold underline">Poner ese mail</button></>}
    </p>
  )
}
