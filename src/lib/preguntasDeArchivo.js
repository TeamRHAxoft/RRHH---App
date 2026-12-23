// Convierte un formulario en Word, Excel o PDF en preguntas para completar en la app.
// Se lee en el navegador: el archivo no se manda a ningún servicio. RRHH revisa el resultado antes de guardarlo.
import { CONFIRMA, DATOS, nuevoId } from './formularios.js'

// ---------------------------------------------------------------- 1) Del archivo a párrafos y filas de tabla
// Un bloque es { p: 'texto', lista? } o { fila: ['celda', ...] }

const limpio = (t) => t.replace(/[\u00a0\t]+/g, ' ').replace(/ {2,}/g, ' ').trim()
const parrafos = (t) => t.split(/[\r\n]+/).map(limpio).filter(Boolean)

export function bloquesDeDoc(crudo) {
  const texto = crudo
    .replace(/\x13([^\x13\x14\x15]*)(?:\x14([^\x13\x14\x15]*))?\x15/g, (_, orden, valor = '') => (/FORMCHECKBOX/.test(orden) ? '☐' : /FORM(TEXT|DROPDOWN)/.test(orden) ? '' : valor)) // eslint-disable-line no-control-regex
    .replace(/[\x0b\x0c]/g, '\r').replace(/\x1e/g, '-').replace(/[\x00-\x05\x08\x0e-\x1f]/g, '') // eslint-disable-line no-control-regex
  const bloques = []
  texto.split('\x06').forEach((tramo, i, todos) => {
    if (i === todos.length - 1) { bloques.push(...parrafos(tramo.replace(/\x07/g, '\r')).map((p) => ({ p }))); return } // eslint-disable-line no-control-regex
    const celdas = tramo.split('\x07').slice(0, -1)
    // Los párrafos que están antes de la tabla quedan pegados a su primera celda
    if (!celdas.length) return
    const partes = celdas[0].split('\r')
    bloques.push(...partes.slice(0, -1).map(limpio).filter(Boolean).map((p) => ({ p })))
    celdas[0] = partes.at(-1)
    bloques.push({ fila: celdas.map((c) => parrafos(c).join('\n')) })
  })
  return bloques
}

function bloquesDeDocx(xml) {
  const doc = new DOMParser().parseFromString(xml, 'application/xml')
  const hijos = (n, nombre) => [...n.children].filter((x) => x.localName === nombre)
  const textoDe = (n) => {
    let t = ''
    const ir = (x) => {
      if (x.localName === 't') t += x.textContent
      else if (x.localName === 'tab') t += ' '
      else if (x.localName === 'br' || x.localName === 'cr') t += '\n'
      else if (x.localName === 'checkBox') t += '☐' // casilla de los formularios viejos
      else if (['instrText', 'delText', 'pPr', 'Fallback'].includes(x.localName) || (x.localName === 'txbxContent')) return
      else for (const h of x.children) ir(h)
    }
    ir(n)
    return t
  }
  const salida = []
  const recorrer = (n) => {
    for (const x of n.children) {
      if (x.localName === 'p') {
        const num = x.getElementsByTagNameNS('*', 'numPr')[0], lista = num && `lista ${[...num.children].map((h) => h.attributes[0]?.value).join('-')}`
        parrafos(textoDe(x)).forEach((p) => salida.push({ p, lista }))
      } else if (x.localName === 'tbl') {
        const filas = (t) => [...t.children].flatMap((h) => (h.localName === 'tr' ? [h] : ['sdt', 'sdtContent'].includes(h.localName) ? filas(h) : []))
        const celdas = (r) => [...r.children].flatMap((h) => (h.localName === 'tc' ? [h] : ['sdt', 'sdtContent'].includes(h.localName) ? celdas(h) : []))
        for (const r of filas(x)) salida.push({ fila: celdas(r).map((c) => [...c.getElementsByTagNameNS('*', 'p')].map(textoDe).flatMap(parrafos).join('\n')) })
      } else if (['sdt', 'sdtContent', 'ins'].includes(x.localName)) recorrer(x)
    }
  }
  const cuerpo = hijos(doc.documentElement, 'body')[0]
  if (cuerpo) recorrer(cuerpo)
  return salida
}

async function bloquesDeXlsx(datos) {
  const { default: ExcelJS } = await import('exceljs')
  const libro = new ExcelJS.Workbook()
  await libro.xlsx.load(datos)
  const hoja = libro.worksheets.find((h) => h.state === 'visible' && h.actualRowCount) || libro.worksheets[0]
  const bloques = []
  hoja?.eachRow((fila) => {
    const celdas = []
    fila.eachCell({ includeEmpty: true }, (c) => { if (!c.isMerged || c.master === c) celdas.push(parrafos(c.text || '').join('\n')) })
    const con = celdas.filter(Boolean)
    if (con.length === 1) bloques.push(...con[0].split('\n').map((p) => ({ p })))
    else if (con.length) bloques.push({ fila: celdas })
  })
  return bloques
}

async function bloquesDePdf(datos) {
  const { cargarPdfjs } = await import('./leerCv.js')
  const pdf = await (await cargarPdfjs()).getDocument({ data: datos }).promise
  const bloques = []
  for (let i = 1; i <= Math.min(pdf.numPages, 15); i++) {
    const { items } = await (await pdf.getPage(i)).getTextContent()
    const lineas = []
    for (const it of items.filter((x) => x.str.trim())) {
      const [, , , alto, x, y] = it.transform, h = Math.abs(alto) || 10
      const l = lineas.find((k) => Math.abs(k.y - y) < h * 0.5)
      if (l) l.partes.push({ x, fin: x + it.width, t: it.str, h }); else lineas.push({ y, partes: [{ x, fin: x + it.width, t: it.str, h }] })
    }
    for (const l of lineas.sort((a, b) => b.y - a.y)) {
      const celdas = []
      let fin = -Infinity
      for (const p of l.partes.sort((a, b) => a.x - b.x)) {
        if (p.x - fin > p.h * 1.8) celdas.push(p.t); else celdas[celdas.length - 1] += `${p.x - fin > p.h * 0.15 ? ' ' : ''}${p.t}`
        fin = p.fin
      }
      const con = celdas.map(limpio).filter(Boolean)
      if (con.length > 1) bloques.push({ fila: con }); else if (con.length) bloques.push({ p: con[0] })
    }
  }
  return bloques
}

// ---------------------------------------------------------------- 2) De los bloques a preguntas

const CASILLA = '[☐☑☒□■◻◯○❑❏\uf0a8\uf06f\uf071\uf0a3]|\\[\\s?\\]|\\(\\s{1,3}\\)'
const conCasillas = new RegExp(CASILLA)
const NUMERADA = /^\s*(?:\d{1,2}(?:\.\d{1,2})*\s*[.)°-]+\s*|[a-zA-Z]\)\s*|[•·*–▪●-]\s+)/
const LINEA = /_{3,}|\.{5,}|…{2,}/
const sinAdornos = (t) => t.replace(/_{3,}|\.{5,}|…{2,}/g, ' ').replace(/\s+/g, ' ').replace(/[\s:]+$/, '').trim()
const llano = (t) => sinAdornos(t).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[¿?*]/g, '').trim()

// Las que la app ya sabe por la planilla de Ingresos
const SABIDOS = [
  [/^(nombre( y apellido| completo| del? (colaborador|candidato|ingresante|empleado))?|apellido y nombre|colaborador|candidato|ingresante|empleado|postulante)( a)?$/, ['nombre_apellido']],
  [/^puesto (y|\/) (area|sector)$/, ['puesto', 'area']],
  [/^(puesto|cargo|posicion|rol)( a (cubrir|ocupar))?$/, ['puesto']],
  [/^(area|sector|departamento|equipo)$/, ['area']],
  [/^fecha (estimada )?(de|del) ingreso$|^fecha estimada$/, ['fecha_estimada_ingreso']],
  [/^(fecha de )?(fin|finalizacion|vencimiento) del? periodo de prueba$/, ['fin_prueba']],
  [/^(superior( inmediato)?|lider( directo| a cargo)?|jefe( directo| inmediato)?|responsable( directo| del area)?|supervisor)$/, ['lider']],
  [/^(solicitado por|solicitante|quien (lo )?solicit[ao])$/, ['solicitado_por']],
  [/^(mail|e-mail|email|correo)( electronico)?( del? (colaborador|candidato|ingresante))$/, ['mail_colaborador']],
  [/^(mail|e-mail|email|correo)( electronico)? del? lider$/, ['mail_lider']],
  [/^fuente( de reclutamiento)?$/, ['fuente_reclutamiento']],
]
const NOTA = /^(observaci|comentario|detalle|motivo|justific|aclaraci|sugerencia)/
const DE_FIRMA = /^(firma|aclaracion( de firma)?$)/
const DECLARA = /(dejo|deja) constancia|\b(apruebo|acepto|autorizo|declaro|confirmo|me comprometo)\b/i
const OPCION_SI_NO = (ops) => ops.length === 2 && /^s[ií]$/i.test(ops[0]) && /^no$/i.test(ops[1])
const OPCION_PUNTAJE = (ops) => ops.length === 5 && ops.every((o, i) => o === String(i + 1))

const VARIAS = /cu[aá]les|una o m[aá]s|todas las que|m[aá]s de una|\bqu[eé] \p{L}+s\b/iu
/** Cómo está numerado un renglón: sirve para distinguir una pregunta nueva de las opciones de la anterior. */
const marcaDe = (t, lista) => lista || (/^\s*\d{1,2}(?:\.\d{1,2})*\s*[.)°-]/.test(t) ? 'número' : /^\s*[a-zA-Z]\)/.test(t) ? 'letra' : NUMERADA.test(t) ? 'viñeta' : '')
const conOpciones = (texto, ops, tipo = VARIAS.test(texto) ? 'varias' : 'opcion') => (OPCION_SI_NO(ops) ? { tipo: 'si_no', texto } : OPCION_PUNTAJE(ops) ? { tipo: 'puntaje', texto } : { tipo, texto, opciones: ops })

/** De bloques a { campos, intro, omitidas }. omitidas: lo que no hace falta preguntar, como la firma. */
export function preguntasDeBloques(bloques, tipoEnvio) {
  const campos = [], intro = [], omitidas = []
  const sumar = (c) => campos.push({ id: nuevoId(), ...c, texto: c.texto.slice(0, 500) })
  const titulo = (t) => { if (campos.at(-1)?.texto !== t) sumar({ tipo: 'titulo', texto: t }) }
  const usados = () => new Set(campos.filter((c) => c.dato).map((c) => c.dato))

  // corta: viene de una etiqueta con un casillero al lado, no de una pregunta para explayarse
  const preguntar = (original, corta) => {
    const texto = sinAdornos(original.replace(NUMERADA, ''))
    const k = llano(texto)
    if (!k) return
    if (DE_FIRMA.test(k) || k === 'fecha' || k === 'fecha y firma') { omitidas.push(texto); return }
    const datos = SABIDOS.find(([r]) => r.test(k))?.[1]
    if (datos) {
      const ya = usados()
      datos.filter((d) => !ya.has(d)).forEach((dato) => sumar({ tipo: 'dato', dato, texto: datos.length > 1 ? DATOS.find((x) => x.id === dato).nombre : texto }))
      return
    }
    sumar({ texto, tipo: /^(fecha|dia) /.test(k) ? 'fecha' : corta && !NOTA.test(k) && !/\?/.test(texto) && texto.length < 60 ? 'texto' : 'parrafo' })
  }

  const casillas = (t) => {
    // «¿Pregunta? ☐ Sí ☐ No» o «Sí ☐ No ☐»
    const partes = t.split(new RegExp(CASILLA)).map((x) => limpio(x.replace(/\n/g, ' ')))
    const primera = t.search(conCasillas)
    const antes = limpio(t.slice(0, primera))
    const corte = Math.max(antes.lastIndexOf('?'), antes.lastIndexOf(':'))
    const pregunta = corte >= 0 ? antes.slice(0, corte + 1) : /^\s*$/.test(partes.at(-1)) ? '' : antes
    const ops = [antes.slice(pregunta.length), ...partes.slice(1)].map((o) => sinAdornos(o)).filter(Boolean)
    return { pregunta: sinAdornos(pregunta.replace(NUMERADA, '')), ops }
  }
  const agregarCasillas = (pregunta, ops) => {
    if (pregunta) { sumar(conOpciones(pregunta, ops)); return }
    const u = campos.at(-1) // renglones de opciones debajo de la pregunta
    if (!u || u.tipo === 'dato' || u.tipo === 'titulo') { ops.forEach((o) => sumar({ tipo: 'si_no', texto: o })); return }
    const todas = [...new Set([...(u.opciones || []), ...ops])]
    const { id, texto } = u
    const obligatorio = u.obligatorio
    campos[campos.length - 1] = { id, ...(todas.length < 2 ? { tipo: 'opcion', texto, opciones: todas } : conOpciones(texto, todas)), ...(obligatorio && { obligatorio }) }
  }

  const parrafo = (t, lista) => {
    if (conCasillas.test(t)) { const { pregunta, ops } = casillas(t); if (ops.length) { agregarCasillas(pregunta, ops); return } }
    const sinNumero = t.replace(NUMERADA, ''), numerada = sinNumero !== t || lista
    const siNo = sinNumero.match(/^(.+[?:])\s*s[ií]\s*[/|-]?\s*no\s*[/.]?$/i)
    if (siNo) { sumar({ tipo: 'si_no', texto: sinAdornos(siNo[1]) }); return }
    const puntaje = sinNumero.match(/^(.*?)[\s:]*1\s*[-/|]?\s*2\s*[-/|]?\s*3\s*[-/|]?\s*4\s*[-/|]?\s*5$/)
    if (puntaje) { if (puntaje[1]) sumar({ tipo: 'puntaje', texto: sinAdornos(puntaje[1]) }); else if (campos.length) Object.assign(campos.at(-1), { tipo: 'puntaje' }); return }
    // Una lista de alternativas cortas debajo de una pregunta
    const u = campos.at(-1)
    if (numerada && !/[?:]\s*$|_{3,}/.test(t) && t.length < 80 && u?.esPregunta && marcaDe(t, lista) !== u.marca && (!u.alternativas || u.marcaOpciones === marcaDe(t, lista))) { u.alternativas = [...(u.alternativas || []), sinAdornos(sinNumero)]; u.marcaOpciones = marcaDe(t, lista); return }
    // Varias etiquetas en un mismo renglón: «Nombre: ____ Puesto: ____»
    const varias = sinNumero.split(LINEA).map(limpio).filter(Boolean)
    if (varias.length > 1 && varias.every((x) => x.endsWith(':'))) { varias.forEach((x) => preguntar(x, true)); return }
    if (/\?\s*\*?$/.test(sinNumero) || /^¿/.test(sinNumero)) { const n = campos.length; preguntar(sinNumero); if (campos.length > n) Object.assign(campos.at(-1), { esPregunta: campos.at(-1).tipo === 'parrafo', marca: marcaDe(t, lista) }); return }
    if (/:\s*$/.test(sinNumero) || LINEA.test(sinNumero)) { if (!LINEA.test(sinNumero.replace(/^[\s_.…]+|[\s_.…]+$/g, '')) && sinAdornos(sinNumero)) preguntar(sinNumero, /:|_{3,}/.test(sinNumero) && sinNumero.length < 60); return }
    const etiqueta = sinNumero.match(/^([^:]{2,45}):\s+\S/) // «Puesto: Analista»: el valor no va
    if (etiqueta && SABIDOS.some(([r]) => r.test(llano(etiqueta[1])))) { preguntar(etiqueta[1], true); return }
    if (DECLARA.test(sinNumero) && sinNumero.length > 30) { sumar({ tipo: 'si_no', texto: sinNumero, obligatorio: true }); return }
    if (NOTA.test(llano(sinNumero)) && sinNumero.length < 60) { preguntar(sinNumero); return }
    if (!campos.length) { intro.push(t); return }
    if (numerada && sinNumero.length > 12) { preguntar(sinNumero); return }
    if (DE_FIRMA.test(llano(t))) { omitidas.push(sinAdornos(t)); return }
    titulo(sinAdornos(sinNumero))
  }

  const filas = (desde) => { let n = desde; while (bloques[n]?.fila) n++; return n }
  for (let i = 0; i < bloques.length; i++) {
    const b = bloques[i]
    if (b.p !== undefined) { parrafo(b.p, b.lista); continue }
    const una = b.fila.map((c) => c.replace(/\n/g, ' '))
    const llenas = una.filter(Boolean)
    if (!llenas.length) continue
    // Cuadro para marcar: títulos arriba, y abajo filas con nombre y casilleros vacíos
    const vacia = (c) => !c.replace(new RegExp(CASILLA, 'g'), '').trim()
    let hasta = i + 1
    if (una.length >= 3 && una.slice(1).every((c) => c && !/[:?]$/.test(c))) {
      const fin = filas(i)
      while (hasta < fin && bloques[hasta].fila.length === una.length && bloques[hasta].fila[0] && bloques[hasta].fila.slice(1).every(vacia)) hasta++
    }
    if (hasta > i + 1) {
      const columnas = una.slice(1).map(sinAdornos)
      const notas = columnas.filter((c) => NOTA.test(llano(c))), ops = columnas.filter((c) => !notas.includes(c))
      if (una[0]) titulo(sinAdornos(una[0]))
      for (const f of bloques.slice(i + 1, hasta)) {
        const nombre = sinAdornos(f.fila[0].replace(/\n/g, ' ').replace(NUMERADA, '')).replace(/^\*\s*/, '')
        if (ops.length > 1) sumar(conOpciones(nombre, ops))
        else ops.forEach((o) => sumar({ tipo: 'texto', texto: `${nombre}: ${o}` }))
        notas.forEach((n) => sumar({ tipo: 'texto', texto: `${n} de «${nombre}»` }))
      }
      i = hasta - 1
      continue
    }
    if (una.length === 1) { b.fila.filter(Boolean).flatMap((c) => c.split('\n')).forEach((t) => parrafo(t)); continue }
    for (let k = 0; k < una.length; k++) {
      const c = una[k], sigue = una[k + 1]
      if (!c) continue
      if (sigue && conCasillas.test(sigue) && !conCasillas.test(c)) { const { ops } = casillas(sigue); if (ops.length) { agregarCasillas(sinAdornos(c.replace(NUMERADA, '')), ops); k++; continue } }
      if (conCasillas.test(c) || b.fila[k].includes('\n')) { b.fila[k].split('\n').forEach((t) => parrafo(t)); continue }
      if (sigue === undefined && k && una[k - 1] && !/[:?]$/.test(c) && !LINEA.test(c)) continue // el valor de la celda anterior
      preguntar(c, true)
      if (sigue && !/[:?]\s*$/.test(sigue) && !LINEA.test(sigue) && /[:?]\s*$/.test(c)) k++ // ya venía con una respuesta: no es una pregunta
    }
  }

  const listos = campos.map(({ esPregunta, alternativas, marca, marcaOpciones, ...c }) => ( // eslint-disable-line no-unused-vars
    esPregunta && alternativas ? (alternativas.length > 1 ? { id: c.id, ...conOpciones(c.texto, [...new Set(alternativas)]) } : c) : c))
    // Un título sin nada abajo no aporta
    .filter((c, i, t) => c.tipo !== 'titulo' || (t[i + 1] && t[i + 1].tipo !== 'titulo') || c.texto.length > 60)
  // Período de prueba siempre lleva la pregunta que actualiza la planilla de Ingresos
  if (tipoEnvio === 'prueba' && listos.length) {
    const i = listos.findIndex((c) => !['dato', 'titulo', 'fecha'].includes(c.tipo) && /confirma/.test(llano(c.texto)) && /puesto|continuidad|incorporacion|periodo/.test(llano(c.texto)))
    listos.splice(i < 0 ? listos.length : i, i < 0 ? 0 : 1, { id: CONFIRMA, tipo: 'si_no', texto: i < 0 ? '¿Confirma el puesto?' : listos[i].texto, obligatorio: true })
  }
  return { campos: listos, intro: intro.join('\n').slice(0, 3000), omitidas: [...new Set(omitidas)] }
}

// ---------------------------------------------------------------- 3) Todo junto

const extension = (nombre) => nombre.toLowerCase().match(/\.(\w+)$/)?.[1]
/** ¿Se le puede intentar sacar preguntas? */
export const seLee = (nombre) => ['doc', 'docx', 'xlsx', 'pdf'].includes(extension(nombre))

export async function leerFormulario(datos, nombre, tipoEnvio) {
  const firma = new Uint8Array(datos.slice(0, 4))
  const es = (...b) => b.every((x, i) => firma[i] === x)
  let bloques
  if (es(0x25, 0x50, 0x44, 0x46)) bloques = await bloquesDePdf(datos)
  else if (es(0xd0, 0xcf, 0x11, 0xe0)) bloques = bloquesDeDoc((await import('./leerDoc.js')).textoCrudoDeDoc(datos))
  else if (es(0x50, 0x4b)) {
    if (extension(nombre) === 'xlsx') bloques = await bloquesDeXlsx(datos)
    else {
      const { default: JSZip } = await import('jszip')
      const xml = await (await JSZip.loadAsync(datos)).file('word/document.xml')?.async('string')
      if (!xml) throw new Error('No es un documento de Word.')
      bloques = bloquesDeDocx(xml)
    }
  } else throw new Error('El archivo no es un Word, Excel ni PDF.')
  const r = preguntasDeBloques(bloques, tipoEnvio)
  if (!r.campos.some((c) => c.tipo !== 'titulo' && c.id !== CONFIRMA)) throw new Error('No encontré preguntas en el archivo. Si es un escaneo o una imagen, no se puede leer.')
  return r
}
