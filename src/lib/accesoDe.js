import { normalizar } from './evaluacionPersonal.js'

/** Si la persona va a poder ver lo que se le manda. "rol": lider o colaborador.
    "porNombre": lo que se le manda se muestra por nombre (evaluaciones), así que además tiene que coincidir el nombre.
    clave: ok | falta (se le da al enviar) | otroMail | rol | nombre */
export function accesoDe(accesos, { nombre, mail, rol, porNombre }) {
  const m = (mail || '').trim().toLowerCase()
  const n = normalizar(nombre || '')
  const menor = (a) => rol === 'lider' && a.rol === 'colaborador'
  const suyo = accesos.find((a) => a.email === m)
  if (suyo) return { clave: menor(suyo) ? 'rol' : porNombre && normalizar(suyo.nombre) !== n ? 'nombre' : 'ok', acceso: suyo }
  const otro = n && accesos.find((a) => normalizar(a.nombre) === n)
  return otro ? { clave: 'otroMail', acceso: otro } : { clave: 'falta' }
}

/** Por qué no se puede enviar todavía, o '' si está todo bien. */
export function problemaAcceso({ clave, acceso }, nombre) {
  if (clave === 'otroMail') return `${acceso.nombre} entra a la app con otro mail: ${acceso.email}. Usá ese.`
  if (clave === 'rol') return `${acceso.nombre} figura como Colaborador. Cambialo a Líder desde el ícono Accesos, arriba a la derecha.`
  if (clave === 'nombre') return `Ese mail está en Accesos a nombre de ${acceso.nombre}, y acá dice ${nombre}. Tiene que ser el mismo nombre para que lo vea.`
  return ''
}
