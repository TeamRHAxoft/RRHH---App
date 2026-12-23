// Nómina: quién está en la empresa, qué cambió y quién se fue. El Excel se lee en el navegador y no se manda afuera.
// Las bajas salen de la tabla egresos, así no se cargan dos veces.
import { normalizar } from './evaluacionPersonal.js'
import { clave as igualar } from './listas.js'
import { hoy, fecha } from './enviosIngreso.js'
import { ingresosActivos } from './cargaOrganigrama.js'

export const CAMPOS = [
  { id: 'nombre_apellido', nombre: 'Nombre y apellido', max: 200 },
  { id: 'legajo', nombre: 'Legajo', max: 50 },
  { id: 'mail', nombre: 'Mail', max: 320 },
  { id: 'fecha_ingreso', nombre: 'Fecha de ingreso' },
  { id: 'area', nombre: 'Área', max: 200, historial: true },
  { id: 'puesto', nombre: 'Puesto', max: 200, historial: true },
  { id: 'equipo', nombre: 'Equipo', max: 200, historial: true },
  { id: 'lider', nombre: 'Líder', max: 200, historial: true },
]
export const NOMBRE_CAMPO = Object.fromEntries(CAMPOS.map((c) => [c.id, c.nombre]))
export const ORIGEN = { manual: 'A mano', archivo: 'Archivo', promocion: 'Promoción interna' }
const HISTORIAL = CAMPOS.filter((c) => c.historial).map((c) => c.id)
const corto = (v) => (v ? v.slice(0, 10) : '')

/* ---------- Personas ---------- */
const palabras = (n) => normalizar(n).split(' ').filter(Boolean)
/** "Juan Pérez" y "PEREZ, Juan Carlos": un nombre está entero adentro del otro. */
export function parecido(a, b) {
  const [x, y] = [palabras(a), palabras(b)].sort((p, q) => p.length - q.length)
  return x.length >= 2 && x.length < y.length && x.every((p) => y.includes(p))
}
const DIA = 86400000
const cerca = (a, b) => !a || !b || Math.abs(new Date(corto(a)) - new Date(corto(b))) <= 31 * DIA

/** Une cada persona con su egreso. Devuelve [{ ...persona, egreso, activo }]. */
export function conEgresos(personas, egresos) {
  const claves = personas.map((p) => normalizar(p.nombre_apellido))
  const suyos = new Map()
  for (const e of egresos) {
    const n = normalizar(e.nombre_apellido)
    if (!n) continue
    // Si volvió a ingresar después de ese egreso, no cuenta
    const sirve = (p) => !p.fecha_ingreso || !e.fecha_egreso || corto(e.fecha_egreso) >= corto(p.fecha_ingreso)
    let cuales = personas.filter((p, i) => claves[i] === n)
    if (cuales.length > 1) cuales = cuales.filter((p) => e.fecha_ingreso && corto(e.fecha_ingreso) === corto(p.fecha_ingreso))
    else if (!cuales.length) {
      cuales = personas.filter((p) => parecido(p.nombre_apellido, e.nombre_apellido) && cerca(p.fecha_ingreso, e.fecha_ingreso))
      if (cuales.length > 1) cuales = []
    }
    for (const p of cuales.filter(sirve)) {
      const otro = suyos.get(p.id)
      if (!otro || (e.fecha_egreso || '') > (otro.fecha_egreso || '')) suyos.set(p.id, e)
    }
  }
  return personas.map((p) => {
    const egreso = suyos.get(p.id) || null
    return { ...p, egreso, activo: !egreso || corto(egreso.fecha_egreso) > hoy() }
  })
}

/* ---------- Lectura del archivo ---------- */
const capital = (s) => s.toLowerCase().replace(/(^|[\s'’-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase())
export function ordenarNombre(t) {
  let n = (t || '').replace(/\s+/g, ' ').trim()
  const partes = n.split(',').map((x) => x.trim())
  if (partes.length === 2 && partes[0] && partes[1]) n = `${partes[1]} ${partes[0]}`
  return n === n.toUpperCase() ? capital(n) : n
}
export function leerFecha(v) {
  if (v instanceof Date) return Number.isNaN(+v) ? '' : v.toISOString().slice(0, 10)
  if (typeof v === 'number') return v > 10000 && v < 80000 ? new Date(Date.UTC(1899, 11, 30) + Math.floor(v) * DIA).toISOString().slice(0, 10) : ''
  const t = String(v ?? '').trim()
  let m = t.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:\D|$)/), a, me, d
  if (m) [, a, me, d] = m
  else { m = t.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})(?:\D|$)/); if (!m) return ''; [, d, me, a] = m }
  if (a.length === 2) a = (Number(a) > 50 ? '19' : '20') + a
  const f = `${a}-${me.padStart(2, '0')}-${d.padStart(2, '0')}`
  const real = new Date(`${f}T00:00:00Z`)
  return !Number.isNaN(+real) && real.toISOString().slice(0, 10) === f ? f : ''
}

// Qué dato es cada columna según su título. El primero que coincide gana.
const TITULOS = [
  ['egreso', /\b(baja|egreso|desvinculacion)\b/],
  ['fecha_ingreso', /(fecha|\bf\b|\bfec\b).*(ingreso|alta|inicio)|^(ingreso|alta|antiguedad reconocida)$/],
  ['legajo', /legajo|^leg\b/],
  ['', /mail.*(lider|jefe|superior|personal|particular)|(lider|jefe|superior).*mail|nacimiento/],
  ['mail', /mail|correo/],
  ['lider', /\blider|\bjefe|jefatura|superior|reporta|supervisor|responsable|\bmanager/],
  ['equipo', /equipo|celula|squad|sub ?area|sub ?sector/],
  ['puesto', /puesto|cargo|funcion|posicion|^rol$/],
  ['area', /^area|sector|departamento|^depto|gerencia/],
  ['completo', /apellidos?\b.*\bnombre|nombres?\b.*\bapellido|nombre completo|^(colaborador|empleado|persona|nomina|apynom|ayn)(a|es|s|\/a)?$/],
  ['apellido', /^(primer )?apellidos?$/],
  ['nombre', /^(primer )?nombres?( de pila)?$/],
]
export const COLUMNAS = [
  { id: 'completo', nombre: 'Nombre y apellido (juntos)' }, { id: 'nombre', nombre: 'Nombre' }, { id: 'apellido', nombre: 'Apellido' },
  ...CAMPOS.filter((c) => c.id !== 'nombre_apellido'), { id: 'egreso', nombre: 'Fecha de baja' },
]
function detectar(titulos) {
  const mapa = {}
  titulos.forEach((t, i) => {
    const k = igualar(String(t ?? '')).replace(/[._:°º*]+/g, ' ').replace(/\s+/g, ' ').trim()
    if (!k || k.length > 60) return
    const id = TITULOS.find(([, r]) => r.test(k))?.[0]
    if (id && mapa[id] === undefined) mapa[id] = i
  })
  if (mapa.nombre !== undefined && mapa.apellido === undefined && mapa.completo === undefined) { mapa.completo = mapa.nombre; delete mapa.nombre }
  if (mapa.completo !== undefined) { delete mapa.nombre; delete mapa.apellido }
  return mapa
}
export const tieneNombre = (m) => m.completo !== undefined || (m.nombre !== undefined && m.apellido !== undefined)

function leerCsv(datos) {
  let t
  try { t = new TextDecoder('utf-8', { fatal: true }).decode(datos) } catch { t = new TextDecoder('windows-1252').decode(datos) }
  t = t.replace(/^\ufeff/, '')
  const linea = t.split(/\r?\n/)[0] || ''
  const sep = [';', '\t', ','].sort((a, b) => linea.split(b).length - linea.split(a).length)[0]
  const filas = [[]]
  let celda = '', comillas = false
  for (let i = 0; i < t.length; i++) {
    const c = t[i]
    if (comillas) { if (c !== '"') celda += c; else if (t[i + 1] === '"') { celda += c; i++ } else comillas = false }
    else if (c === '"' && !celda) comillas = true
    else if (c === sep) { filas.at(-1).push(celda); celda = '' }
    else if (c === '\n') { filas.at(-1).push(celda.replace(/\r$/, '')); celda = ''; filas.push([]) }
    else celda += c
  }
  filas.at(-1).push(celda)
  return filas
}

/** Lee el Excel o CSV y propone qué es cada columna: { titulos, filas, mapa }. */
export async function leerNomina(datos, nombre) {
  let hojas
  if (/\.csv$/i.test(nombre)) hojas = [leerCsv(datos)]
  else {
    if (!/\.xls[xm]$/i.test(nombre)) throw new Error('Tiene que ser un Excel. Si es un .xls viejo, abrilo y guardalo como .xlsx.')
    const { default: ExcelJS } = await import('exceljs')
    const libro = new ExcelJS.Workbook()
    try { await libro.xlsx.load(datos) } catch { throw new Error('No se pudo abrir el Excel. Si tiene contraseña, guardá una copia sin contraseña.') }
    hojas = libro.worksheets.filter((h) => h.state === 'visible').map((h) => {
      const filas = []
      h.eachRow((r) => {
        const celdas = []
        r.eachCell({ includeEmpty: true }, (c, i) => {
          const v = c.value?.result !== undefined ? c.value.result : c.value
          celdas[i - 1] = v instanceof Date || typeof v === 'number' ? v : (c.text || '').trim()
        })
        filas.push(Array.from(celdas, (c) => c ?? ''))
      })
      return filas
    })
  }
  let mejor = null
  for (const filas of hojas) {
    filas.slice(0, 25).forEach((f, i) => {
      const mapa = detectar(f)
      const puntos = Object.keys(mapa).length + (tieneNombre(mapa) ? 5 : 0)
      if (puntos && (!mejor || puntos > mejor.puntos)) mejor = { puntos, titulos: f, filas: filas.slice(i + 1), mapa }
    })
  }
  if (!mejor) {
    const filas = hojas.find((h) => h.length > 1)
    if (!filas) throw new Error('El archivo está vacío.')
    mejor = { titulos: filas[0], filas: filas.slice(1), mapa: {} }
  }
  return { titulos: mejor.titulos.map((t, i) => String(t || `Columna ${i + 1}`)), filas: mejor.filas.filter((f) => f.some((c) => c !== '')), mapa: mejor.mapa }
}

/** Las personas del archivo, con las áreas, puestos y líderes escritos igual que en los desplegables. */
export function personasDeArchivo({ filas, mapa }, listas) {
  const texto = (f, id) => (mapa[id] === undefined ? '' : String(f[mapa[id]] ?? '').replace(/\s+/g, ' ').trim())
  const deLista = (v, lista) => (lista || []).find((o) => igualar(o) === igualar(v)) || v
  const personas = []
  for (const f of filas) {
    const nombre = mapa.completo !== undefined ? ordenarNombre(texto(f, 'completo')) : [ordenarNombre(texto(f, 'nombre')), ordenarNombre(texto(f, 'apellido'))].filter(Boolean).join(' ')
    if (!/\p{L}{2}/u.test(nombre) || /^total(es)?\b/i.test(nombre)) continue
    const lider = ordenarNombre(texto(f, 'lider'))
    const crudaFecha = mapa.fecha_ingreso === undefined ? '' : f[mapa.fecha_ingreso]
    const p = {
      nombre_apellido: nombre, legajo: texto(f, 'legajo'), mail: texto(f, 'mail').toLowerCase(), fecha_ingreso: leerFecha(crudaFecha),
      area: deLista(texto(f, 'area'), listas.area), puesto: deLista(texto(f, 'puesto'), listas.puesto), equipo: texto(f, 'equipo'),
      lider: (listas.lider || []).find((o) => normalizar(o) === normalizar(lider)) || lider,
    }
    CAMPOS.forEach((c) => { if (c.max) p[c.id] = p[c.id].slice(0, c.max) })
    p.avisos = []
    if (crudaFecha && !p.fecha_ingreso) p.avisos.push(`No entendí la fecha «${String(crudaFecha).slice(0, 20)}»`)
    if (mapa.egreso !== undefined && f[mapa.egreso]) p.avisos.push('En el archivo tiene fecha de baja')
    p.baja = mapa.egreso !== undefined && !!f[mapa.egreso]
    personas.push(p)
  }
  return personas
}

/* ---------- Comparación ---------- */
const mismoValor = (campo, a, b) => (campo === 'lider' ? normalizar(a) === normalizar(b)
  : campo === 'fecha_ingreso' ? corto(a) === corto(b) : igualar(a || '') === igualar(b || ''))
/** Qué cambia en una persona. Lo que viene vacío no borra lo cargado. */
export const diferencias = (persona, nueva, campos = CAMPOS.map((c) => c.id)) => campos
  .filter((c) => c !== 'nombre_apellido' && nueva[c] && !mismoValor(c, persona[c], nueva[c]))
  .map((campo) => ({ campo, antes: persona[campo] || null, despues: nueva[campo] }))

const buscar = (p, personas) => {
  const porLegajo = p.legajo && personas.filter((x) => x.legajo && igualar(x.legajo) === igualar(p.legajo))
  if (porLegajo?.length === 1) return porLegajo[0]
  const n = normalizar(p.nombre_apellido)
  // Dos personas que se llaman igual se distinguen por el legajo
  const porNombre = personas.filter((x) => normalizar(x.nombre_apellido) === n && !(p.legajo && x.legajo && igualar(x.legajo) !== igualar(p.legajo)))
  return porNombre.length === 1 ? porNombre[0] : null
}

/** Filas a revisar: { clave, nueva, existente, incluir, nota, parecidos, origen, fecha }. */
export function compararArchivo(leidas, personas) {
  const usadas = new Set(), vistos = new Set()
  const filas = leidas.map((l, i) => {
    const { avisos, baja, ...nueva } = l
    const existente = buscar(nueva, personas.filter((p) => !usadas.has(p.id)))
    const k = `${normalizar(nueva.nombre_apellido)}|${igualar(nueva.legajo)}`
    const repetida = vistos.has(k)
    vistos.add(k)
    if (existente) usadas.add(existente.id)
    const notas = [...avisos]
    if (repetida) notas.push('Está repetida en el archivo')
    return { clave: `a${i}`, nueva, existente, notas, incluir: !repetida && !baja, origen: 'archivo' }
  })
  const libres = personas.filter((p) => !usadas.has(p.id))
  for (const f of filas) f.parecidos = f.existente ? [] : libres.filter((p) => parecido(p.nombre_apellido, f.nueva.nombre_apellido))
  return { filas, faltan: libres.filter((p) => p.activo) }
}

/** Lo que se cargó en Ingresos y en Promociones Internas y todavía no está en la nómina. */
export function novedades({ personas, ingresos, egresos, promociones, cambios }) {
  const desde = personas.map((p) => p.created_at || '').sort()[0]?.slice(0, 10)
  const limite = desde ? new Date(new Date(desde) - 30 * DIA).toISOString().slice(0, 10) : ''
  const altas = ingresosActivos(ingresos, egresos).flatMap((i) => {
    const nueva = { nombre_apellido: i.nombre_apellido.trim(), legajo: '', mail: i.mail_colaborador || '', fecha_ingreso: corto(i.fecha_estimada_ingreso), area: i.area || '', puesto: i.puesto || '', equipo: '', lider: i.lider || i.solicitado_por || '' }
    const mismo = personas.find((p) => normalizar(p.nombre_apellido) === normalizar(nueva.nombre_apellido))
    if (mismo) {
      // Volvió a la empresa: se actualiza su fecha y vuelve a figurar como activa
      if (mismo.activo || !nueva.fecha_ingreso || nueva.fecha_ingreso <= corto(mismo.egreso?.fecha_egreso)) return []
      return [{ clave: `i${i.id}`, nueva, existente: mismo, notas: ['Volvió a ingresar'], parecidos: [], incluir: nueva.fecha_ingreso <= hoy(), origen: 'manual', fecha: nueva.fecha_ingreso }]
    }
    const parecidos = personas.filter((p) => parecido(p.nombre_apellido, nueva.nombre_apellido))
    const futuro = nueva.fecha_ingreso > hoy(), viejo = !!limite && (!nueva.fecha_ingreso || nueva.fecha_ingreso < limite)
    const notas = [futuro && `Ingresa el ${fecha(nueva.fecha_ingreso)}`, viejo && !parecidos.length && 'Es un ingreso anterior a la carga de la nómina: revisá si sigue'].filter(Boolean)
    return [{ clave: `i${i.id}`, nueva, existente: null, notas, parecidos, incluir: !futuro && !viejo && !parecidos.length, origen: 'manual' }]
  })
  const vistas = new Set()
  const cambiaron = [...promociones].filter((r) => r.fecha_nuevo_puesto && corto(r.fecha_nuevo_puesto) <= hoy() && r.paso_periodo_prueba !== false)
    .sort((a, b) => b.fecha_nuevo_puesto.localeCompare(a.fecha_nuevo_puesto)).flatMap((r) => {
      const p = personas.find((x) => x.activo && normalizar(x.nombre_apellido) === normalizar(r.nombre_apellido))
      const cuando = corto(r.fecha_nuevo_puesto)
      if (!p || vistas.has(p.id)) return []
      vistas.add(p.id) // cuenta la promoción más reciente
      // Si después de esa fecha se cargó la nómina o se registró un cambio, vale lo último
      if (cuando < corto(p.created_at)) return []
      const nueva = { area: r.area_actual || '', puesto: r.puesto_actual || '', lider: r.lider_actual || '' }
      for (const c of Object.keys(nueva)) if (cambios.some((x) => x.persona_id === p.id && x.campo === c && corto(x.fecha) >= cuando)) nueva[c] = ''
      if (!diferencias(p, nueva).length) return []
      return [{ clave: `p${r.id}`, nueva: { ...nueva, nombre_apellido: p.nombre_apellido }, existente: p, notas: [`Promoción interna del ${fecha(cuando)}`], parecidos: [], incluir: true, origen: 'promocion', fecha: cuando }]
    })
  return [...altas, ...cambiaron]
}

/** Lo que hay que guardar de las filas elegidas: { personas, cambios }. */
export function planDe(filas, dia, nuevoId = () => crypto.randomUUID()) {
  const porId = new Map(), cambios = [], momento = new Date().toISOString()
  for (const f of filas.filter((x) => x.incluir)) {
    if (!f.existente) {
      const id = nuevoId()
      porId.set(id, { id, ...Object.fromEntries(CAMPOS.map((c) => [c.id, f.nueva[c.id]?.trim() || null])), created_at: momento, updated_at: momento })
      continue
    }
    const base = porId.get(f.existente.id) || Object.fromEntries(['id', 'created_at', ...CAMPOS.map((c) => c.id)].map((c) => [c, f.existente[c] ?? null]))
    const difs = diferencias(base, f.nueva)
    if (!difs.length) continue
    porId.set(base.id, { ...base, ...Object.fromEntries(difs.map((d) => [d.campo, d.despues])), updated_at: momento })
    cambios.push(...registrar(base.id, difs, f.fecha || dia, f.origen, nuevoId))
  }
  return { personas: [...porId.values()], cambios }
}
/** Las filas del historial. Completar un dato que estaba vacío no es un cambio. */
export const registrar = (persona_id, difs, dia, origen, nuevoId = () => crypto.randomUUID()) => difs
  .filter((d) => HISTORIAL.includes(d.campo) && d.antes)
  .map((d) => ({ id: nuevoId(), persona_id, campo: d.campo, antes: d.antes, despues: d.despues, fecha: dia, origen }))

/* ---------- Base ---------- */
/** Trae todas las filas, de a 1000 (el máximo por pedido). */
export async function traerTodo(supabase, tabla) {
  const todo = []
  for (;;) {
    let pedido = supabase.from(tabla).select('*').order('id').limit(1000)
    if (todo.length) pedido = pedido.gt('id', todo.at(-1).id)
    const { data, error } = await pedido
    if (error) throw Object.assign(new Error(error.message), { code: error.code, tabla })
    todo.push(...data)
    if (data.length < 1000) return todo
  }
}
/** Primero el historial y después las personas: si lo segundo falla, se deshace lo primero. */
export async function guardarPlan(supabase, { personas, cambios }) {
  if (cambios.length) {
    const { error } = await supabase.from('nomina_cambios').insert(cambios)
    if (error) throw new Error(`No se guardó nada: ${error.message}`)
  }
  if (!personas.length) return
  const { error } = await supabase.from('nomina').upsert(personas, { onConflict: 'id' })
  if (error) {
    if (cambios.length) await supabase.from('nomina_cambios').delete().in('id', cambios.map((c) => c.id))
    throw new Error(`No se guardó nada: ${error.message}`)
  }
}
