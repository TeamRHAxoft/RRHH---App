// Lee un organigrama en Visio (.vsdx) o PDF en el navegador: saca los recuadros, las líneas que los
// unen y arma quién reporta a quién. Nada se manda afuera. El resultado siempre se revisa antes de guardar.
//
// Las dos lecturas llegan a lo mismo, con el eje Y hacia abajo:
//   caja  = { id, x0, y0, x1, y1, lineas: [texto], campos?: { nombre, puesto, area } }
//   linea = { x0, y0, x1, y1 }        par = [idJefe, idColaborador] (cuando el archivo ya lo dice)
import { normalizar } from './evaluacionPersonal.js'

/* ---------- Qué es cada texto ---------- */
const PUESTO = /\b(gerent\w*|gerencia\w*|jef[ea]s?|jefatura|l[ií]der\w*|leader|lead|head|direct\w*|direcci[oó]n|presiden\w*|vice\w*|socio|ceo|cto|cfo|coo|chief|officer|coordinad\w*|coordinaci[oó]n|analista\w*|desarrollador\w*|developer|programador\w*|soporte|support|qa|tester|testing|ejecutiv\w*|asistente\w*|administra\w*|responsable\w*|supervisor\w*|recepci\w*|contador\w*|contab\w*|abogad\w*|legales|diseñ\w*|consultor\w*|especialista\w*|t[eé]cnic\w*|community|manager|management|owner|scrum|product\w*|senior|semi|ssr|sr|jr|junior|pasante|trainee|vacante|equipo|[aá]rea|sector|departamento|depto|divisi[oó]n|unidad|recursos|humanos|rrhh|ventas|comercial|marketing|sistemas|backoffice|servicios?|desarrollo|tfactura|medios|university|academia|mesa|ayuda|atenci[oó]n|clientes?|proyectos?|project|pm|calidad|infraestructura|operaciones|finanzas|cobranzas|compras|log[ií]stica|capacitaci[oó]n|implementaci[oó]n|funcional|devops|sysadmin|arquitect\w*|ingenier\w*|data|bi|organigrama|empresa|s\.?a\.?|srl|staff|externo|remoto|piso|oficina)(?![\p{L}])/iu
const UNION = /^(de|del|la|las|los|da|di|do|dos|van|von|mc|mac|san|santa)$/

const capitalizar = (s) => s.toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase())
const limpiar = (t) => t.replace(/[\u00a0\s]+/g, ' ').replace(/^[\s•·\-–|]+|[\s\-–|:;,]+$/g, '').trim()

export function pareceNombre(t) {
  const texto = limpiar(t)
  if (!/^[\p{L}][\p{L}\s.,'’´-]+$/u.test(texto) || PUESTO.test(texto)) return false
  const palabras = texto.split(/[\s,]+/).filter(Boolean)
  const propias = palabras.filter((p) => !UNION.test(p))
  return propias.length >= 2 && palabras.length <= 6 && propias.every((p) => /^\p{Lu}/u.test(p))
}
/** "PÉREZ, Juan" → "Juan Pérez" */
function arreglarNombre(t) {
  let n = limpiar(t)
  const coma = n.split(',')
  if (coma.length === 2 && coma[1].trim()) n = `${coma[1].trim()} ${coma[0].trim()}`
  return n.split(' ').map((p) => (p.length > 1 && p === p.toUpperCase() ? capitalizar(p) : p)).join(' ').slice(0, 150)
}
const sinPrefijo = (t) => t.replace(/^(gerencia|[aá]rea|sector|departamento|depto\.?|equipo|direcci[oó]n|jefatura)\s+(de\s+(la\s+|los\s+|las\s+)?)?/i, '')

/** Las personas que hay en un recuadro. Si no hay ninguna, un renglón "a revisar" con el texto. */
function personasDeCaja(caja, areas) {
  const esArea = (t) => areas.find((a) => normalizar(a) === normalizar(sinPrefijo(t)))
  if (caja.campos?.nombre) {
    const { nombre, puesto, area } = caja.campos
    return [{ nombre: arreglarNombre(nombre), puesto: puesto || '', area: esArea(area || '') || area || '' }]
  }
  // "Juan Pérez - Analista" o "Juan Pérez (Analista)" en un solo renglón
  let lineas = caja.lineas.map(limpiar).filter(Boolean).flatMap((l) => {
    const m = l.match(/^(.+?)\s*(?:\s[-–|/]\s|\(|:\s)\s*(.+?)\)?$/)
    return m && (pareceNombre(m[1]) || pareceNombre(m[2])) ? [m[1], m[2]] : [l]
  }).map(limpiar).filter(Boolean)
  if (!lineas.length) return []
  if (!lineas.some(pareceNombre) && lineas.length > 1 && pareceNombre(`${lineas[0]} ${lineas[1]}`)) lineas = [`${lineas[0]} ${lineas[1]}`, ...lineas.slice(2)]

  const cuantos = lineas.filter(pareceNombre).length
  if (!cuantos) return [{ nombre: lineas.join(' ').slice(0, 150), puesto: '', area: esArea(lineas.join(' ')) || '', dudosa: true }]
  const salida = []
  let sueltas = []
  for (const l of lineas) {
    if (pareceNombre(l)) {
      // Con una sola persona, lo que esté arriba del nombre es su puesto; con varias, el título del equipo
      salida.push({ nombre: arreglarNombre(l), otros: cuantos === 1 ? sueltas : [] })
      sueltas = []
    } else if (salida.length) salida[salida.length - 1].otros.push(l)
    else sueltas.push(l)
  }
  return salida.map(({ nombre, otros }) => {
    // El área solo se separa si además hay otro texto que sea el puesto
    const i = otros.length > 1 ? otros.findIndex(esArea) : -1
    return { nombre, puesto: otros.filter((_, k) => k !== i).join(' ').slice(0, 150), area: i >= 0 ? esArea(otros[i]) : '' }
  })
}

/* ---------- Quién reporta a quién, siguiendo las líneas ---------- */
const dentro = (c, x, y, m = 0) => x >= c.x0 - m && x <= c.x1 + m && y >= c.y0 - m && y <= c.y1 + m

function lado(c, x, y, hacia) {
  if (dentro(c, x, y, -Math.min(c.x1 - c.x0, c.y1 - c.y0) * 0.2)) { // llega hasta adentro: manda la dirección
    const dx = hacia.x - x, dy = hacia.y - y
    return Math.abs(dy) >= Math.abs(dx) ? (dy > 0 ? 'abajo' : 'arriba') : (dx > 0 ? 'derecha' : 'izquierda')
  }
  const d = { arriba: Math.abs(y - c.y0), abajo: Math.abs(y - c.y1), izquierda: Math.abs(x - c.x0), derecha: Math.abs(x - c.x1) }
  return Object.keys(d).sort((a, b) => d[a] - d[b])[0]
}

export function paresPorLineas(cajas, lineas, tol) {
  const padre = lineas.map((_, i) => i)
  const raiz = (i) => { while (padre[i] !== i) { padre[i] = padre[padre[i]]; i = padre[i] } return i }
  const enLinea = (l, x, y) => {
    const dx = l.x1 - l.x0, dy = l.y1 - l.y0, largo2 = dx * dx + dy * dy
    const t = largo2 ? Math.max(0, Math.min(1, ((x - l.x0) * dx + (y - l.y0) * dy) / largo2)) : 0
    return Math.hypot(l.x0 + t * dx - x, l.y0 + t * dy - y) <= tol
  }
  const puntas = (l) => [[l.x0, l.y0], [l.x1, l.y1]]
  // Dos líneas son el mismo conector si la punta de una toca a la otra fuera de un recuadro
  for (let i = 0; i < lineas.length; i++) for (let j = i + 1; j < lineas.length; j++) {
    if (raiz(i) === raiz(j)) continue
    const toca = [...puntas(lineas[i]).filter(([x, y]) => enLinea(lineas[j], x, y)), ...puntas(lineas[j]).filter(([x, y]) => enLinea(lineas[i], x, y))]
    if (toca.some(([x, y]) => !cajas.some((c) => dentro(c, x, y, -tol)))) padre[raiz(i)] = raiz(j)
  }
  const redes = new Map()
  lineas.forEach((l, i) => {
    const [a, b] = puntas(l)
    for (const [p, q] of [[a, b], [b, a]]) {
      const c = cajas.filter((k) => dentro(k, p[0], p[1], tol)).sort((m, n) => (m.x1 - m.x0) * (m.y1 - m.y0) - (n.x1 - n.x0) * (n.y1 - n.y0))[0]
      if (!c) continue
      const r = raiz(i)
      if (!redes.has(r)) redes.set(r, new Map())
      const red = redes.get(r)
      red.set(c.id, { caja: c, lados: [...(red.get(c.id)?.lados || []), lado(c, p[0], p[1], { x: q[0], y: q[1] })] })
    }
  })
  const pares = []
  for (const red of redes.values()) {
    const tocados = [...red.values()]
    if (tocados.length < 2) continue
    const con = (l) => tocados.filter((t) => t.lados.includes(l)).sort((a, b) => a.caja.y0 - b.caja.y0)
    // El jefe es de donde la línea sale por abajo; en los organigramas acostados, por la derecha
    const abajo = con('abajo'), derecha = con('derecha')
    const jefe = abajo[0] || (derecha.length === 1 && derecha[0]) || tocados.sort((a, b) => a.caja.y0 - b.caja.y0)[0]
    tocados.forEach((t) => { if (t !== jefe) pares.push([jefe.caja.id, t.caja.id]) })
  }
  return pares
}

/** Junta todo: personas con su jefe, sin repetidos ni círculos. */
export function armarPersonas(cajas, pares, areas = []) {
  const filas = []
  const deCaja = new Map()
  for (const c of [...cajas].sort((a, b) => (a.pagina || 0) - (b.pagina || 0) || a.y0 - b.y0 || a.x0 - b.x0)) {
    const nuevas = personasDeCaja(c, areas).map((p, i) => ({ clave: `${c.id}#${i}`, dudosa: false, ...p, caja: c.id }))
    if (nuevas.length) { deCaja.set(c.id, nuevas); filas.push(...nuevas) }
  }
  // El título de un marco que encierra a varios recuadros es el área de esa gente
  for (const [marcoId, [marco]] of deCaja) {
    const m = cajas.find((c) => c.id === marcoId)
    if (!marco.dudosa) continue
    const adentro = cajas.filter((c) => c !== m && c.pagina === m.pagina && dentro(m, c.x0, c.y0, 1) && dentro(m, c.x1, c.y1, 1))
    if (adentro.length < 2) continue
    adentro.flatMap((c) => deCaja.get(c.id) || []).forEach((p) => { p.area ||= marco.area || limpiar(sinPrefijo(marco.nombre)).slice(0, 100) })
    marco.marco = true
  }
  const jefeDe = new Map()
  for (const [jefe, col] of pares) {
    const j = deCaja.get(jefe)?.[0]
    if (!j || jefe === col) continue
    for (const p of deCaja.get(col) || []) if (!jefeDe.has(p.clave)) jefeDe.set(p.clave, j.clave)
  }
  // La misma persona en dos lugares (por ejemplo, en dos páginas) es una sola
  const unica = new Map(), igual = new Map()
  const personas = []
  for (const f of filas) {
    if (f.marco) continue
    const k = normalizar(f.nombre)
    const previa = !f.dudosa && unica.get(k)
    if (previa) {
      previa.puesto ||= f.puesto; previa.area ||= f.area
      igual.set(f.clave, previa.clave)
    } else { if (!f.dudosa) unica.set(k, f); personas.push(f) }
  }
  const real = (c) => igual.get(c) || c
  const final = new Map()
  for (const f of filas) { const j = jefeDe.get(f.clave); if (j && !final.has(real(f.clave)) && real(j) !== real(f.clave)) final.set(real(f.clave), real(j)) }
  const existe = new Set(personas.map((p) => p.clave))
  for (const p of personas) { // sin círculos
    const vistos = new Set([p.clave])
    let c = final.get(p.clave)
    while (c && !vistos.has(c)) { vistos.add(c); c = final.get(c) }
    if (c === p.clave) final.delete(p.clave)
  }
  const porClave = new Map(personas.map((p) => [p.clave, p]))
  return personas.map((p) => {
    const jefe = existe.has(final.get(p.clave)) ? final.get(p.clave) : ''
    // Si cuelga de un recuadro que es un área y no una persona, esa es su área
    const arriba = porClave.get(jefe)
    const area = p.area || (arriba?.dudosa ? arriba.area || limpiar(sinPrefijo(arriba.nombre)).slice(0, 100) : '')
    return { clave: p.clave, nombre: p.nombre, puesto: p.puesto, area, jefe, dudosa: p.dudosa }
  })
}

/* ---------- Visio (.vsdx: un zip con un XML por página) ---------- */
const CAMPOS = { nombre: /^(name|nombre|nombre y apellido|empleado|employee)$/i, puesto: /^(title|job ?title|puesto|cargo|t[ií]tulo)$/i, area: /^(department|departamento|[aá]rea|sector)$/i }

export async function leerVsdx(datos, JSZip, Parser = DOMParser) {
  const zip = await JSZip.loadAsync(datos)
  const xml = async (ruta) => { const t = await zip.file(ruta)?.async('string'); return t ? new Parser().parseFromString(t, 'application/xml') : null }
  const hijos = (n, tag) => (n ? [...n.childNodes].filter((c) => c.localName === tag) : [])
  const rels = async (carpeta, archivo) => Object.fromEntries([...((await xml(`${carpeta}/_rels/${archivo}.rels`))?.getElementsByTagName('Relationship') || [])].map((r) => [r.getAttribute('Id'), `${carpeta}/${r.getAttribute('Target').split('/').pop()}`]))
  const celda = (n, nombre) => { const c = hijos(n, 'Cell').find((k) => k.getAttribute('N') === nombre); const v = parseFloat(c?.getAttribute('V')); return Number.isFinite(v) ? v : null }
  const relId = (n) => hijos(n, 'Rel')[0]?.getAttribute('r:id')

  // Formas maestras: de ahí salen las medidas que la forma no repite
  const maestras = {}
  const relM = await rels('visio/masters', 'masters.xml')
  for (const m of (await xml('visio/masters/masters.xml'))?.getElementsByTagName('Master') || []) {
    const doc = await xml(relM[relId(m)])
    const mapa = {}
    for (const s of doc?.getElementsByTagName('Shape') || []) mapa[s.getAttribute('ID')] = s
    maestras[m.getAttribute('ID')] = { mapa, primera: doc?.getElementsByTagName('Shape')[0] }
  }

  const cajas = [], pares = [], lineasPorPagina = []
  const relP = await rels('visio/pages', 'pages.xml')
  let pagina = 0
  for (const pg of (await xml('visio/pages/pages.xml'))?.getElementsByTagName('Page') || []) {
    if (pg.getAttribute('Background') === '1') continue
    const doc = await xml(relP[relId(pg)])
    if (!doc) continue
    pagina++
    const dueña = new Map() // id de forma → caja a la que pertenece
    const conectores = new Map(), lineas = []

    const recorrer = (forma, ox, oy, maestra, contenedora) => {
      const id = forma.getAttribute('ID')
      const propia = forma.getAttribute('Master')
      const m = propia ? maestras[propia] : maestra
      const base = propia ? m?.primera : m?.mapa[forma.getAttribute('MasterShape')]
      const v = (n) => celda(forma, n) ?? (base ? celda(base, n) : null)
      if (v('BeginX') !== null && v('EndX') !== null) {
        conectores.set(id, { x0: ox + v('BeginX'), y0: -(oy + v('BeginY')), x1: ox + v('EndX'), y1: -(oy + v('EndY')) })
        return { textos: [], sub: [] }
      }
      const w = v('Width') || 0, h = v('Height') || 0
      const izq = ox + (v('PinX') || 0) - (v('LocPinX') ?? w / 2), abajo = oy + (v('PinY') || 0) - (v('LocPinY') ?? h / 2)
      const texto = hijos(forma, 'Text')[0]?.textContent || ''
      const lineasTexto = texto.split(/[\r\n\u2028]+/).map(limpiar).filter(Boolean)
      const campos = {}
      for (const sec of hijos(forma, 'Section').filter((s) => s.getAttribute('N') === 'Property')) for (const fila of hijos(sec, 'Row')) {
        const dato = (n) => hijos(fila, 'Cell').find((c) => c.getAttribute('N') === n)?.getAttribute('V') || ''
        const valor = limpiar(dato('Value'))
        const etiquetas = [dato('Label'), fila.getAttribute('N') || '']
        for (const [k, re] of Object.entries(CAMPOS)) if (valor && !campos[k] && etiquetas.some((e) => re.test(e.replace(/_/g, ' ').trim()))) campos[k] = valor
      }
      const caja = { id: `p${pagina}-${id}`, pagina, x0: izq, x1: izq + w, y0: -(abajo + h), y1: -abajo, lineas: lineasTexto, ...(campos.nombre && { campos }) }
      const sub = hijos(hijos(forma, 'Shapes')[0], 'Shape').map((s) => ({ s, r: recorrer(s, izq, abajo, m, caja) }))
      const conNombre = sub.filter(({ r }) => r.cajas?.some((c) => c.campos || c.lineas.some(pareceNombre)))
      const ids = [id, ...sub.flatMap(({ r }) => r.ids || [])]
      // Un grupo con varias personas adentro son varios recuadros; si no, es uno solo
      if (!campos.nombre && conNombre.length > 1) {
        const propias = lineasTexto.length ? [caja] : []
        dueña.set(id, caja.id)
        return { ids, cajas: [...propias, ...sub.flatMap(({ r }) => r.cajas || [])] }
      }
      if (!contenedora || campos.nombre || lineasTexto.length || sub.length) caja.lineas = [...lineasTexto, ...sub.flatMap(({ r }) => (r.cajas || []).flatMap((c) => c.lineas))]
      if (!caja.campos) { const c = sub.flatMap(({ r }) => r.cajas || []).find((k) => k.campos); if (c) caja.campos = c.campos }
      ids.forEach((i) => dueña.set(i, caja.id))
      return { ids, cajas: caja.lineas.length || caja.campos ? [caja] : [] }
    }
    const dePagina = hijos(hijos(doc.documentElement, 'Shapes')[0], 'Shape').flatMap((s) => recorrer(s, 0, 0, null, null).cajas || [])
    cajas.push(...dePagina)

    const puntas = {}
    for (const c of doc.getElementsByTagName('Connect')) (puntas[c.getAttribute('FromSheet')] ||= {})[/^Begin/.test(c.getAttribute('FromCell')) ? 'a' : 'b'] = dueña.get(c.getAttribute('ToSheet'))
    const porId = new Map(dePagina.map((c) => [c.id, c]))
    for (const [id, linea] of conectores) {
      const a = porId.get(puntas[id]?.a), b = porId.get(puntas[id]?.b)
      if (a && b) {
        // Está más arriba el jefe; si están a la misma altura, el conector sale del jefe
        if (a.y1 <= b.y0) pares.push([a.id, b.id])
        else if (b.y1 <= a.y0) pares.push([b.id, a.id])
        else pares.push([a.id, b.id])
      } else lineas.push(linea)
    }
    lineasPorPagina.push({ cajas: dePagina, lineas })
  }
  // Conectores dibujados sin pegar a la forma: se resuelven por cercanía
  for (const { cajas: cs, lineas } of lineasPorPagina) {
    const alto = [...cs].map((c) => c.y1 - c.y0).sort((a, b) => a - b)[Math.floor(cs.length / 2)] || 0
    if (lineas.length) pares.push(...paresPorLineas(cs, lineas, alto * 0.12))
  }
  return { cajas, pares }
}

/* ---------- PDF ---------- */
const por = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]]
const punto = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]

export async function leerPdf(pdf, OPS) {
  const cajas = [], pares = []
  for (let n = 1; n <= Math.min(pdf.numPages, 30); n++) {
    const pagina = await pdf.getPage(n)
    const vista = pagina.getViewport({ scale: 1 })
    const { items } = await pagina.getTextContent()
    const textos = items.filter((t) => t.str?.trim()).map((t) => {
      const m = por(vista.transform, t.transform)
      const alto = Math.hypot(m[2], m[3]) || 8
      return { t: t.str, x0: m[4], x1: m[4] + t.width, y: m[5], alto }
    })
    // Negrita o sombra simulada: el mismo texto dibujado dos veces casi en el mismo lugar
    for (let i = textos.length - 1; i > 0; i--) if (textos.some((t, j) => j < i && t.t === textos[i].t && Math.abs(t.x0 - textos[i].x0) < 2 && Math.abs(t.y - textos[i].y) < 2)) textos.splice(i, 1)
    if (!textos.length) continue

    // Dibujos: recuadros (caminos cerrados) y líneas
    const { fnArray, argsArray } = await pagina.getOperatorList()
    let m = vista.transform
    const pila = [], rects = [], lineas = []
    for (let i = 0; i < fnArray.length; i++) {
      const op = fnArray[i], args = argsArray[i]
      if (op === OPS.save) pila.push(m)
      else if (op === OPS.restore) m = pila.pop() || m
      else if (op === OPS.transform) m = por(m, args)
      else if (op === OPS.paintFormXObjectBegin) { pila.push(m); if (args[0]) m = por(m, args[0]) }
      else if (op === OPS.paintFormXObjectEnd) m = pila.pop() || m
      else if (op === OPS.constructPath) {
        const d = args[1]?.[0]
        if (!d || args[0] === OPS.endPath || args[0] === OPS.clip || args[0] === OPS.eoClip) continue
        const trazos = []
        let act = null
        for (let k = 0; k < d.length;) {
          const c = d[k++]
          if (c === 0) { act = { p: [punto(m, d[k], d[k + 1])], cerrado: false }; trazos.push(act); k += 2 }
          else if (c === 1) { act?.p.push(punto(m, d[k], d[k + 1])); k += 2 }
          else if (c === 2) { act?.p.push(punto(m, d[k + 4], d[k + 5])); k += 6 }
          else if (c === 3) { act?.p.push(punto(m, d[k + 2], d[k + 3])); k += 4 }
          else if (c === 4) { if (act) act.cerrado = true }
          else break
        }
        for (const { p, cerrado } of trazos) {
          const xs = p.map((q) => q[0]), ys = p.map((q) => q[1])
          const r = { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }
          const w = r.x1 - r.x0, h = r.y1 - r.y0
          const vuelve = Math.hypot(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1]) < 1
          if ((cerrado || vuelve) && p.length > 3 && w > 20 && h > 8) rects.push(r)
          else if ((cerrado || vuelve) && p.length > 3 && Math.min(w, h) < 2.5 && Math.max(w, h) > 3) { // línea dibujada como rectángulo finito
            lineas.push(w > h ? { x0: r.x0, x1: r.x1, y0: (r.y0 + r.y1) / 2, y1: (r.y0 + r.y1) / 2 } : { x0: (r.x0 + r.x1) / 2, x1: (r.x0 + r.x1) / 2, y0: r.y0, y1: r.y1 })
          } else if (!cerrado && !vuelve) for (let k = 1; k < p.length; k++) if (Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1]) > 0.5) lineas.push({ x0: p[k - 1][0], y0: p[k - 1][1], x1: p[k][0], y1: p[k][1] })
        }
      }
    }
    // Un recuadro suele estar dibujado dos veces (relleno y borde, o sombra): queda uno
    const unicos = []
    for (const r of rects.sort((a, b) => (b.x1 - b.x0) * (b.y1 - b.y0) - (a.x1 - a.x0) * (a.y1 - a.y0))) {
      if ((r.x1 - r.x0) * (r.y1 - r.y0) > vista.width * vista.height * 0.7) continue
      if (!unicos.some((u) => ['x0', 'x1', 'y0', 'y1'].every((k) => Math.abs(u[k] - r[k]) < 5))) unicos.push({ ...r, items: [] })
    }
    // Cada texto va al recuadro más chico que lo contiene
    const sueltos = []
    for (const t of textos) {
      const cx = (t.x0 + t.x1) / 2, cy = t.y - t.alto * 0.35
      const r = unicos.filter((u) => dentro(u, cx, cy)).at(-1)
      ;(r ? r.items : sueltos).push(t)
    }
    let propias = unicos.filter((u) => u.items.length)
    // Sin recuadros (texto suelto con líneas): se juntan los renglones que están pegados
    if (propias.length < 2) {
      propias = []
      for (const g of enRenglones([...sueltos, ...unicos.flatMap((u) => u.items)])) {
        const c = propias.find((k) => g.y - k.ultimo < g.alto * 1.7 && g.y > k.ultimo && g.x0 < k.x1 && g.x1 > k.x0)
        if (c) { c.items.push(...g.items); c.ultimo = g.y; c.x0 = Math.min(c.x0, g.x0); c.x1 = Math.max(c.x1, g.x1); c.y1 = g.y + g.alto * 0.4 }
        else propias.push({ x0: g.x0, x1: g.x1, y0: g.y - g.alto, y1: g.y + g.alto * 0.4, ultimo: g.y, items: [...g.items], suelta: true })
      }
    }
    const dePagina = propias.map((c, i) => ({ id: `p${n}-${i}`, pagina: n, x0: c.x0, x1: c.x1, y0: c.y0, y1: c.y1, lineas: unirCortados(enRenglones(c.items), c) }))
    cajas.push(...dePagina)
    const alto = dePagina.map((c) => c.y1 - c.y0).sort((a, b) => a - b)[Math.floor(dePagina.length / 2)] || 0
    pares.push(...paresPorLineas(dePagina, lineas, propias[0]?.suelta ? Math.max(6, alto * 0.4) : 3))
  }
  return { cajas, pares }
}

/** Junta los pedacitos de texto que están en el mismo renglón. */
function enRenglones(items) {
  const filas = []
  for (const t of [...items].sort((a, b) => a.y - b.y || a.x0 - b.x0)) {
    const f = filas.find((r) => Math.abs(r.y - t.y) < t.alto * 0.4 && t.x0 - r.x1 < t.alto * 1.5 && r.x0 - t.x1 < t.alto * 1.5)
    if (f) { f.items.push(t); f.x0 = Math.min(f.x0, t.x0); f.x1 = Math.max(f.x1, t.x1) } else filas.push({ y: t.y, alto: t.alto, x0: t.x0, x1: t.x1, items: [t] })
  }
  return filas.map((f) => {
    f.items.sort((a, b) => a.x0 - b.x0)
    f.texto = f.items.reduce((s, t, i) => s + (i && t.x0 - f.items[i - 1].x1 > t.alto * 0.15 ? ' ' : '') + t.t, '')
    return f
  }).sort((a, b) => a.y - b.y)
}

/** Un nombre o puesto largo se corta en dos renglones cuando la palabra siguiente no entraba en el recuadro. */
function unirCortados(filas, caja) {
  const salida = []
  let previa = null
  for (const f of filas) {
    const palabra = f.texto.trim().split(/\s+/)[0]
    const ancho = (f.x1 - f.x0) * (palabra.length / Math.max(1, f.texto.trim().length))
    const noEntraba = previa && previa.x1 - previa.x0 + ancho + f.alto * 0.3 > (caja.x1 - caja.x0) * 0.92
    const junto = previa && f.y - previa.y < f.alto * 1.6
    if (!caja.suelta && noEntraba && junto && pareceNombre(salida.at(-1)) === (pareceNombre(`${salida.at(-1)} ${f.texto}`)) && !(pareceNombre(salida.at(-1)) && PUESTO.test(f.texto))) salida[salida.length - 1] += ` ${f.texto}`
    else salida.push(f.texto)
    previa = f
  }
  return salida
}

/* ---------- Entrada ---------- */
export async function leerOrganigrama(archivo, areas) {
  const nombre = archivo.name.toLowerCase()
  if (/\.(vsd|vss|vdx)$/.test(nombre)) throw new Error('Es un Visio del formato viejo. Abrilo en Visio y usá Archivo → Guardar como → «Dibujo de Visio (.vsdx)», o guardalo como PDF.')
  if (!/\.(vsdx|vsdm|pdf)$/.test(nombre)) throw new Error('Tiene que ser un Visio (.vsdx) o un PDF.')
  let leido
  try {
    const datos = await archivo.arrayBuffer()
    if (nombre.endsWith('.pdf')) {
      const { cargarPdfjs } = await import('./leerCv.js')
      const pdfjs = await cargarPdfjs()
      const pdf = await pdfjs.getDocument({ data: datos }).promise
      try { leido = await leerPdf(pdf, pdfjs.OPS) } finally { pdf.loadingTask?.destroy() }
    } else {
      const { default: JSZip } = await import('jszip')
      leido = await leerVsdx(datos, JSZip)
    }
  } catch (e) {
    console.error(e)
    throw new Error('No se pudo abrir el archivo. Puede estar dañado o tener contraseña.', { cause: e })
  }
  if (!leido.cajas.length) throw new Error(nombre.endsWith('.pdf') ? 'El PDF no tiene texto: parece una imagen escaneada. Probá con el archivo original de Visio o un PDF exportado desde ahí.' : 'No se encontraron recuadros con texto en el archivo.')
  return armarPersonas(leido.cajas, leido.pares, areas)
}
