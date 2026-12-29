// Lo que se revisa antes de mandar un envío: los datos de la persona que salen en el mail y en el formulario.
import { DATOS, valorDato } from './formularios.js'
import { ENVIOS } from './enviosIngreso.js'

const BASE = ['nombre_apellido', 'puesto', 'area', 'fecha_estimada_ingreso']
const nombreDe = (id) => DATOS.find((d) => d.id === id)?.nombre || id

/**
 * Cada dato: { id, nombre, valor, falta, enFormulario }. "falta": sale vacío en lo que recibe.
 * "enFormulario": el formulario ya se empezó y quedó con otro valor. El líder y el mail de quien lo recibe se ven aparte.
 */
export function revisar(tipo, persona, campos = [], respuestas = {}) {
  const alLider = ENVIOS.find((e) => e.id === tipo).para === 'lider'
  const deCampos = campos.filter((c) => c.tipo === 'dato')
  const aparte = alLider ? ['lider', 'mail_lider'] : ['mail_colaborador']
  const enMail = alLider ? BASE : ['nombre_apellido']
  const ids = [...new Set([...BASE, ...deCampos.map((c) => c.dato)])].filter((id) => !aparte.includes(id))
  return ids.map((id) => {
    const valor = String(valorDato(persona, id) || '').trim()
    const escrito = deCampos.filter((c) => c.dato === id && respuestas?.[c.id] !== undefined).map((c) => String(respuestas[c.id] ?? '').trim())
    const otro = escrito.find((v) => v !== valor)
    return { id, nombre: nombreDe(id), valor, falta: !valor && (enMail.includes(id) || deCampos.some((c) => c.dato === id)), enFormulario: otro }
  })
}
