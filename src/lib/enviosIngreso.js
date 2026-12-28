// Lo que se manda por cada ingreso: a quién, cuándo y en qué está.
import { armarMail } from './mail.js'
import { addDays, addMonths, format, parseISO } from 'date-fns'
import { normalizar } from './evaluacionPersonal.js'

export const ENVIOS = [
  { id: 'confirmacion', titulo: 'Confirmación de ingreso', para: 'lider', responde: true, cuando: 'Antes del ingreso. La completa el líder.' },
  { id: 'induccion', titulo: 'Inducción / manual de onboarding', para: 'colaborador', cuando: 'El día que ingresa. Se le manda al colaborador.' },
  { id: 'encuesta', titulo: 'Encuesta de satisfacción de Academia', para: 'colaborador', responde: true, soloAcademia: true, cuando: 'Al terminar la Academia: Desarrollo a los 2 meses, Servicios al mes.' },
  { id: 'seguimiento', titulo: 'Entrevista de seguimiento', para: 'colaborador', responde: true, cuando: 'A los 2 meses del ingreso; en Academia, a los 3. La responde el colaborador.' },
  { id: 'prueba', titulo: 'Período de prueba', para: 'lider', responde: true, cuando: 'Desde los 4 meses y antes de cumplir los 6. El líder confirma el puesto.' },
]
const DIAS_AVISO = 30 // pasado este plazo ya no se avisa: solo figura "Sin registro"

export const aplica = (p, envio) => !envio.soloAcademia || p.tipo === 'academia'
/** Meses desde el ingreso en que se mandan la entrevista de seguimiento y la encuesta de Academia. */
export function mesesDe(p, tipo) {
  if (tipo === 'seguimiento') return p.tipo === 'academia' ? 3 : 2
  return p.area === 'Servicios' ? 1 : 2
}

const iso = (d) => format(d, 'yyyy-MM-dd')
export const hoy = () => iso(new Date())
export const fecha = (f) => (f ? f.slice(0, 10).split('-').reverse().join('/') : '')
const masMeses = (f, n) => iso(addMonths(parseISO(f.slice(0, 10)), n))
const masDias = (f, n) => iso(addDays(parseISO(f), n))

/** Lo guardado de un envío. En seguimiento y período de prueba manda lo que dice la tabla de Ingresos, para no tener dos verdades. */
export function datosDe(p, tipo, registro) {
  const prueba = tipo === 'prueba'
  const respondio = prueba ? p.paso_periodo_prueba != null : tipo === 'seguimiento' ? !!p.entrevista_seguimiento_hecha : !!registro?.recibido_el
  const enviado = respondio || (prueba ? !!p.consulta_prueba_enviada : !!registro?.enviado_el)
  return {
    enviado, respondio,
    enviadoEl: enviado ? (prueba && p.fecha_envio_consulta_prueba) || registro?.enviado_el || '' : '',
    recibidoEl: respondio ? registro?.recibido_el || (tipo === 'seguimiento' ? p.fecha_entrevista_seguimiento : '') || '' : '',
  }
}

/** clave: listo | enviado | enviar | vencido | espera | nada. Se avisa con "enviar" y "vencido". */
export function situacion(p, tipo, registro, dia = hoy()) {
  const d = datosDe(p, tipo, registro)
  const f = p.fecha_estimada_ingreso?.slice(0, 10)
  const el = (x) => (x ? ` el ${fecha(x)}` : '')
  if (tipo === 'prueba' && d.respondio) return { clave: 'listo', texto: p.paso_periodo_prueba ? 'Puesto confirmado' : 'No pasó el período de prueba' }
  if (d.respondio) return { clave: 'listo', texto: `${tipo === 'confirmacion' ? 'Completada' : 'Respondida'}${el(d.recibidoEl)}` }
  if (d.enviado && tipo === 'induccion') return { clave: 'listo', texto: `Enviado${el(d.enviadoEl)}` }
  if (p.egreso) return { clave: 'nada', texto: p.egreso.fecha_egreso ? `Egresó el ${fecha(p.egreso.fecha_egreso)}` : 'Desvinculado' }
  if (p.renuncia) return { clave: 'nada', texto: 'Renunció' }
  if (d.enviado && tipo !== 'prueba') return { clave: 'enviado', texto: `Enviada${el(d.enviadoEl)}. Falta la respuesta` }
  if (!f) return d.enviado ? { clave: 'enviado', texto: `Enviado${el(d.enviadoEl)}. Falta la respuesta` } : { clave: 'nada', texto: 'Falta la fecha de ingreso' }

  if (tipo === 'prueba') {
    const desde = masMeses(f, 4)
    const limite = masMeses(f, 6)
    const reciente = dia < masDias(limite, DIAS_AVISO)
    if (d.enviado) return dia >= limite && reciente ? { clave: 'vencido', texto: `Sin respuesta: cumplió 6 meses el ${fecha(limite)}` } : { clave: 'enviado', texto: `Enviado${el(d.enviadoEl)}. Responder antes del ${fecha(limite)}` }
    if (dia < desde) return { clave: 'espera', texto: `Desde el ${fecha(desde)}` }
    if (dia < limite) return { clave: 'enviar', texto: `Enviar antes del ${fecha(limite)}` }
    return reciente ? { clave: 'vencido', texto: `No se envió: cumplió 6 meses el ${fecha(limite)}` } : { clave: 'nada', texto: 'Sin registro' }
  }
  if (tipo === 'seguimiento' || tipo === 'encuesta') {
    const meses = mesesDe(p, tipo)
    const desde = (tipo === 'seguimiento' && p.fecha_entrevista_seguimiento?.slice(0, 10)) || masMeses(f, meses)
    if (dia < desde) return { clave: 'espera', texto: `Enviar el ${fecha(desde)}` }
    if (dia < masDias(desde, DIAS_AVISO)) return { clave: 'enviar', texto: `Enviar: correspondía el ${fecha(desde)}` }
    return dia < masDias(desde, 2 * DIAS_AVISO) ? { clave: 'vencido', texto: `No se envió: correspondía el ${fecha(desde)}` } : { clave: 'nada', texto: 'Sin registro' }
  }
  const reciente = dia < masDias(f, DIAS_AVISO)
  if (tipo === 'confirmacion') {
    if (dia < f) return { clave: 'enviar', texto: `Enviar antes del ${fecha(f)}` }
    return reciente ? { clave: 'vencido', texto: `No se envió: ingresó el ${fecha(f)}` } : { clave: 'nada', texto: 'Sin registro' }
  }
  if (dia < f) return { clave: 'espera', texto: `Enviar el ${fecha(f)}` }
  return reciente ? { clave: 'enviar', texto: `Enviar: ingresó el ${fecha(f)}` } : { clave: 'nada', texto: 'Sin registro' }
}

/** Los ingresos del año y, en el año actual, los del anterior que todavía están en período de prueba. */
export function personasDe(ingresos, year, dia = hoy()) {
  const actual = Number(dia.slice(0, 4)) === year
  return ingresos.filter((p) => p.year === year || (actual && p.year === year - 1 && p.fecha_estimada_ingreso
    && dia < masDias(masMeses(p.fecha_estimada_ingreso, 6), DIAS_AVISO)))
    .sort((a, b) => (b.fecha_estimada_ingreso || '').localeCompare(a.fecha_estimada_ingreso || ''))
}

/** El egreso de esa persona, si lo tiene: mismo nombre y posterior a este ingreso (pudo irse y volver a entrar). */
export function egresoDe(egresos, p) {
  const nombre = normalizar(p.nombre_apellido)
  const entro = p.fecha_estimada_ingreso?.slice(0, 10)
  return egresos.filter((e) => nombre && normalizar(e.nombre_apellido) === nombre
    && (!entro || (e.fecha_egreso ? e.fecha_egreso.slice(0, 10) >= entro : !e.fecha_ingreso || e.fecha_ingreso.slice(0, 10) === entro)))
    .sort((a, b) => (a.fecha_egreso || '9').localeCompare(b.fecha_egreso || '9'))[0]
}

export const registroDe = (registros, p, tipo) => registros.find((r) => r.ingreso_id === p.id && r.tipo === tipo)
export const pendientes = (personas, registros) => personas.reduce((n, p) => n
  + ENVIOS.filter((e) => aplica(p, e) && ['enviar', 'vencido'].includes(situacion(p, e.id, registroDe(registros, p, e.id)).clave)).length, 0)

/** En qué está el onboarding de la persona, con las mismas claves que los demás envíos. "avance": null si no se le mandó. */
export function situacionOnboarding(p, avance, dia = hoy()) {
  if (!avance) return situacion(p, 'induccion', undefined, dia)
  if (!avance.total) return { clave: 'enviar', texto: 'No hay pasos cargados para su puesto' }
  if (!avance.listos) return { clave: 'enviado', texto: 'Todavía no empezó' }
  return avance.listos === avance.total ? { clave: 'listo', texto: 'Completó todos los pasos' } : { clave: 'enviado', texto: `Hizo ${avance.listos} de ${avance.total} pasos` }
}
/** El mail con el que se le pasa el onboarding. */
export const mailOnboarding = (p, { mail, enlace, comoEntra }) => armarMail(mail, '¡Te damos la bienvenida a Axoft! Tu onboarding',
  `Hola ${p.nombre_apellido}:\n\n¡Te damos la bienvenida! En este enlace están las capacitaciones y los primeros pasos de tu puesto:\n${enlace}\n\n${comoEntra}\n\nCada vez que termines un paso, marcá «Ya lo hice». Así vas viendo cuánto te falta. Al final podés contarnos qué te pareció.\n\nCualquier duda, escribinos.\n\nGracias,\nRecursos Humanos`)

/** El mail que se manda: { asunto, cuerpo }. */
export function textoMail(tipo, p, { lider, enlaces = [], enApp }) {
  const alLider = ENVIOS.find((e) => e.id === tipo).para === 'lider'
  const f = p.fecha_estimada_ingreso?.slice(0, 10)
  const puesto = [p.puesto, p.area].filter(Boolean).join(', ')
  const quien = `${p.nombre_apellido}${puesto ? ` (${puesto})` : ''}`
  const saludo = `Hola${(alLider ? lider : p.nombre_apellido) ? ` ${alLider ? lider : p.nombre_apellido}` : ''}:`
  const [asunto, texto] = {
    confirmacion: [`Confirmación de ingreso - ${p.nombre_apellido}`,
      `Te envío la confirmación de ingreso de ${quien}${f ? `, con fecha estimada de ingreso el ${fecha(f)}` : ''}.\n\nPor favor completala y devolvémela antes de esa fecha.`],
    induccion: ['¡Bienvenido/a a Axoft! Material de inducción',
      'Te damos la bienvenida. Te envío el material de inducción para tus primeros días.\n\nCualquier duda, escribinos.'],
    encuesta: ['Encuesta de satisfacción de la Academia',
      'Terminaste la Academia y nos interesa saber cómo fue tu experiencia.\n\nPor favor respondé la encuesta de satisfacción. ¡Gracias por tu tiempo!'],
    seguimiento: ['Entrevista de seguimiento',
      `Ya pasaron ${mesesDe(p, 'seguimiento')} meses desde tu ingreso y queremos saber cómo te sentís en el puesto y en el equipo.\n\nPor favor respondé el formulario de seguimiento.`],
    prueba: [`Período de prueba - ${p.nombre_apellido}`,
      `${quien} está por terminar su período de prueba${f ? `: ingresó el ${fecha(f)} y cumple 6 meses el ${fecha(masMeses(f, 6))}` : ''}.\n\nPor favor completá el formulario para confirmar si continúa en el puesto y devolvémelo ${f ? 'antes de esa fecha' : 'lo antes posible'}.`],
  }[tipo]
  return { asunto, cuerpo: `${saludo}\n\n${texto}${enApp ? `\n\nSe completa en la app: ${enApp}\nEntrá con tu usuario y abrí «Formularios» en el menú.` : enlaces.length ? `\n\n${enlaces.join('\n')}` : ''}\n\nGracias,\nRecursos Humanos` }
}
/** Abre el programa de mail con el texto listo. Los archivos los adjunta la persona: un sitio web no puede hacerlo. */
export function enlaceMail(tipo, p, { mail, ...datos }) {
  const { asunto, cuerpo } = textoMail(tipo, p, datos)
  return armarMail(mail, asunto, cuerpo)
}
