// Prepara las personas leídas de un archivo o de Ingresos para revisarlas y guardarlas en el organigrama.
import { normalizar } from './evaluacionPersonal.js'
import { egresoDe, fecha, hoy } from './enviosIngreso.js'

export const DE_LA_BASE = 'id:' // clave de alguien que ya está en el organigrama y no viene en la carga

/** Busca por nombre. Si solo hay una parte ("Emiliano"), vale cuando coincide con una sola persona. */
export function buscarPersona(nombre, lista) {
  const n = normalizar(nombre)
  if (!n) return null
  const igual = lista.find((p) => normalizar(p.nombre) === n)
  if (igual) return igual
  const partes = n.split(' ')
  const parecidos = lista.filter((p) => { const suyas = normalizar(p.nombre).split(' '); return partes.every((x) => suyas.includes(x)) })
  return parecidos.length === 1 ? parecidos[0] : null
}
const mismo = (nombre, personas) => personas.find((p) => normalizar(p.nombre) === normalizar(nombre)) || null

/** Quienes ingresaron y siguen en la empresa. */
export function ingresosActivos(ingresos, egresos) {
  const vistos = new Set()
  return [...ingresos].sort((a, b) => (b.fecha_estimada_ingreso || '').localeCompare(a.fecha_estimada_ingreso || '')).filter((i) => {
    const k = normalizar(i.nombre_apellido)
    if (!k || vistos.has(k)) return false
    vistos.add(k) // cuenta el ingreso más reciente de cada persona
    return !i.renuncia && i.paso_periodo_prueba !== false && !egresoDe(egresos, i)
  })
}

const jefeSegunIngreso = (i, filas, personas) => {
  for (const nombre of [i.lider, i.solicitado_por]) {
    const f = buscarPersona(nombre, filas)
    if (f) return f.clave
    const p = buscarPersona(nombre, personas)
    if (p) return DE_LA_BASE + p.id
  }
  return ''
}

/** Filas a revisar a partir de lo leído en un archivo; lo que falta se completa con Ingresos. */
export function filasDeArchivo(leidas, personas, activos) {
  const filas = leidas.map((l) => ({ ...l, existente: l.dudosa ? null : mismo(l.nombre, personas) }))
  for (const f of filas) {
    const i = !f.dudosa && activos.find((a) => normalizar(a.nombre_apellido) === normalizar(f.nombre))
    if (i) {
      const antes = [f.puesto, f.area, f.jefe].join('|')
      f.puesto ||= i.puesto || ''
      f.area ||= i.area || ''
      const jefe = f.jefe ? '' : jefeSegunIngreso(i, filas, personas)
      if (jefe && jefe !== f.clave) f.jefe = jefe
      f.nota = antes !== [f.puesto, f.area, f.jefe].join('|') ? 'Completado con Ingresos' : ''
    }
  }
  return filas.map((f) => ({ ...f, incluir: !f.dudosa && (!f.existente || cambia(f, filas)) }))
}

/** Filas a revisar con la gente de Ingresos que todavía no está en el organigrama. */
export function filasDeIngresos(activos, personas) {
  const filas = activos.filter((i) => !mismo(i.nombre_apellido, personas)).map((i) => {
    const futuro = i.fecha_estimada_ingreso?.slice(0, 10) > hoy()
    return { clave: `i-${i.id}`, nombre: i.nombre_apellido.trim(), puesto: i.puesto || '', area: i.area || '', jefe: '', existente: null, dudosa: false, incluir: !futuro, nota: futuro ? `Ingresa el ${fecha(i.fecha_estimada_ingreso)}` : '', ingreso: i }
  })
  return filas.map(({ ingreso, ...f }) => { const j = jefeSegunIngreso(ingreso, filas, personas); const jefe = j === f.clave ? '' : j
    const lider = ingreso.lider || ingreso.solicitado_por
    return { ...f, jefe, nota: [f.nota, !jefe && lider && `Líder: ${lider} (no está en el organigrama)`].filter(Boolean).join('. ') }
  })
}

/** El id con el que queda una fila. Si no se incluye, su equipo pasa al jefe de más arriba. */
function idDe(clave, porClave, nuevos, vistos = new Set()) {
  if (!clave || vistos.has(clave)) return null
  if (clave.startsWith(DE_LA_BASE)) return clave.slice(DE_LA_BASE.length)
  const f = porClave.get(clave)
  if (!f) return null
  if (f.existente) return f.existente.id
  if (f.incluir) return nuevos.get(clave)
  return idDe(f.jefe, porClave, nuevos, new Set([...vistos, clave]))
}

/** Si alguien que ya está cambiaría algo. Lo que viene vacío no borra lo cargado. */
export function cambia(f, filas) {
  const p = f.existente
  const jefe = idDe(f.jefe, new Map(filas.map((x) => [x.clave, { incluir: !x.dudosa, ...x }])), new Map(filas.map((x) => [x.clave, x.clave])))
  return (!!f.puesto && f.puesto !== (p.puesto || '')) || (!!f.area && f.area !== (p.area || '')) || (!!jefe && jefe !== p.reporta_a)
}

/** Qué hay que agregar y qué actualizar. Devuelve { error } si algo no cierra. */
export function planDeCarga(filas, personas, nuevoId = () => crypto.randomUUID()) {
  const elegidas = filas.filter((f) => f.incluir)
  if (!elegidas.length) return { error: 'No hay nadie marcado para guardar.' }
  if (elegidas.some((f) => !f.nombre.trim())) return { error: 'Hay una fila marcada sin nombre.' }
  const vistos = new Map()
  for (const f of elegidas) {
    const k = normalizar(f.nombre)
    if (k !== 'vacante' && vistos.has(k)) return { error: `«${f.nombre}» está dos veces.` }
    vistos.set(k, f)
  }
  const porClave = new Map(filas.map((f) => [f.clave, f]))
  const nuevos = new Map(elegidas.filter((f) => !f.existente).map((f) => [f.clave, nuevoId()]))
  const corto = (t, n) => t?.trim().slice(0, n) || null
  const agregar = [], actualizar = []
  for (const f of elegidas) {
    const jefe = idDe(f.jefe, porClave, nuevos)
    if (f.existente) {
      const datos = { ...(corto(f.puesto, 150) && { puesto: corto(f.puesto, 150) }), ...(corto(f.area, 100) && { area: corto(f.area, 100) }), ...(jefe && { reporta_a: jefe }) }
      if (Object.keys(datos).length) actualizar.push({ id: f.existente.id, nombre: f.nombre, datos })
    } else agregar.push({ id: nuevos.get(f.clave), nombre: corto(f.nombre, 150), puesto: corto(f.puesto, 150), area: corto(f.area, 100), reporta_a: jefe, orden: filas.indexOf(f) })
  }
  // Nadie puede terminar siendo jefe de su propio jefe
  const jefes = new Map(personas.map((p) => [p.id, p.reporta_a]))
  const nombres = new Map(personas.map((p) => [p.id, p.nombre]))
  agregar.forEach((a) => { jefes.set(a.id, a.reporta_a); nombres.set(a.id, a.nombre) })
  actualizar.forEach((a) => { if (a.datos.reporta_a) jefes.set(a.id, a.datos.reporta_a) })
  const nivel = new Map()
  for (const id of jefes.keys()) {
    const camino = new Set()
    let x = id
    while (x) {
      if (camino.has(x)) return { error: `Revisá a quién reporta ${nombres.get(x)}: quedaría a cargo de alguien de su propio equipo.` }
      camino.add(x); x = jefes.get(x)
    }
    nivel.set(id, camino.size)
  }
  agregar.sort((a, b) => nivel.get(a.id) - nivel.get(b.id)) // primero los jefes
  return { agregar, actualizar }
}
