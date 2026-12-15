// Encuestas de clima: lectura del Excel de SurveyMonkey ("Todas las respuestas
// individuales"), ejemplo con datos inventados y cálculos del tablero.
// Todo se procesa en el navegador; de las personas no se guarda nada que las
// identifique (ni IP, ni mail, ni nombre).

import { AREAS } from './constants'

// Escala de acuerdo (1 a 5). Se aceptan textos en castellano, en inglés o números.
const ESCALA = [
  [/^totalmente en desacuerdo|^muy en desacuerdo|^strongly disagree/i, 1],
  [/^en desacuerdo|^disagree/i, 2],
  [/^ni de acuerdo ni en desacuerdo|^neutral|^indiferente|^neither/i, 3],
  [/^de acuerdo|^agree/i, 4],
  [/^totalmente de acuerdo|^muy de acuerdo|^strongly agree/i, 5],
  [/^nunca|^never/i, 1],
  [/^casi nunca|^rarely/i, 2],
  [/^a veces|^algunas veces|^sometimes/i, 3],
  [/^casi siempre|^often|^usually/i, 4],
  [/^siempre|^always/i, 5],
  [/^muy insatisfecho|^very dissatisfied/i, 1],
  [/^insatisfecho|^dissatisfied/i, 2],
  [/^ni satisfecho ni insatisfecho/i, 3],
  [/^satisfecho|^satisfied/i, 4],
  [/^muy satisfecho|^very satisfied/i, 5],
]

export function puntaje(valor) {
  if (valor === null || valor === undefined || valor === '') return null
  if (typeof valor === 'number') return valor
  const t = String(valor).trim()
  if (/^\d+(\.\d+)?$/.test(t)) return Number(t)
  const m = t.match(/^(\d{1,2})\s*[-–:.)]/) // "5 - Totalmente de acuerdo"
  if (m) return Number(m[1])
  for (const [re, n] of ESCALA) if (re.test(t)) return n
  return null
}

// Columnas de SurveyMonkey que no son preguntas (y que pueden identificar a alguien)
const META = /^(respondent id|collector id|start date|end date|ip address|email address|first name|last name|custom data|id del encuestado|id del recopilador|fecha de inicio|fecha de finalizaci[oó]n|direcci[oó]n ip|direcci[oó]n de correo|correo electr[oó]nico|nombre|apellido|datos personalizados)/i
const SUB_RESPUESTA = /^(response|respuesta|open-ended response|respuesta abierta|other \(please specify\)|otro \(especifique\))$/i
const SUB_ABIERTA = /open-ended|abierta|especifique|specify/i
// (sin \b, que no reconoce letras con tilde)
const PREGUNTA_AREA = /(?<!\p{L})(área|area|sector|departamento|gerencia|equipo)(?!\p{L})/iu

function texto(v) {
  if (v === null || v === undefined) return ''
  if (v instanceof Date) return v.toISOString().slice(0, 10)
  if (typeof v === 'object') {
    if (v.richText) return v.richText.map((r) => r.text).join('')
    if (v.text) return String(v.text)
    if (v.result !== undefined) return texto(v.result)
    return ''
  }
  return String(v).trim()
}

/** Lee el Excel exportado de SurveyMonkey y devuelve los datos listos para guardar. */
export async function leerSurveyMonkey(buffer) {
  const ExcelJS = (await import('exceljs')).default
  const wb = new ExcelJS.Workbook()
  await wb.xlsx.load(buffer)
  const ws = wb.worksheets[0]
  if (!ws || ws.rowCount < 3) throw new Error('El archivo no tiene respuestas.')

  const ancho = ws.columnCount
  const fila = (n) => Array.from({ length: ancho }, (_, i) => texto(ws.getRow(n).getCell(i + 1).value))
  const h1 = fila(1)
  const h2 = fila(2)
  // En SurveyMonkey la pregunta ocupa varias columnas combinadas: se completa hacia la derecha
  for (let i = 1; i < ancho; i++) if (!h1[i]) h1[i] = h1[i - 1]

  const filas = []
  for (let r = 3; r <= ws.rowCount; r++) {
    const valores = fila(r)
    if (valores.some((v) => v !== '')) filas.push(valores)
  }
  if (!filas.length) throw new Error('El archivo no tiene respuestas.')

  // Armar columnas de preguntas
  const columnas = []
  for (let c = 0; c < ancho; c++) {
    const pregunta = h1[c]
    if (!pregunta || META.test(pregunta)) continue
    const sub = h2[c]
    const esMatriz = sub && !SUB_RESPUESTA.test(sub)
    const valores = filas.map((f) => f[c]).filter((v) => v !== '')
    if (!valores.length) continue
    const nums = valores.map(puntaje)
    const validos = nums.filter((n) => n !== null)
    const max = Math.max(...validos)
    const min = Math.min(...validos)
    let tipo
    if (validos.length >= valores.length * 0.8 && min >= 0 && max <= 10 && max > 5) tipo = 'nps'
    else if (validos.length >= valores.length * 0.8 && min >= 1 && max <= 5) tipo = 'likert'
    else if (SUB_ABIERTA.test(sub || '')) tipo = 'texto'
    else {
      const distintos = new Set(valores).size
      const largo = valores.reduce((s, v) => s + v.length, 0) / valores.length
      tipo = distintos > 12 && largo > 20 ? 'texto' : 'opcion'
    }
    columnas.push({
      c,
      tipo,
      dimension: esMatriz ? pregunta : null,
      texto: esMatriz ? sub : pregunta,
    })
  }

  // Pregunta de área (para filtrar)
  const colArea = columnas.find((k) => k.tipo === 'opcion' && !k.dimension && PREGUNTA_AREA.test(k.texto))

  // Las preguntas de escala sueltas van a "Otras preguntas"
  const items = columnas
    .filter((k) => k !== colArea)
    .map((k, i) => ({
      id: `p${i + 1}`,
      tipo: k.tipo,
      texto: k.texto,
      dimension: k.tipo === 'likert' ? (k.dimension || 'Otras preguntas') : (k.dimension || null),
      c: k.c,
    }))

  if (!items.some((i) => i.tipo === 'likert' || i.tipo === 'nps')) {
    throw new Error('No encontré preguntas con escala (de acuerdo / en desacuerdo o números). ¿Es el Excel de "Todas las respuestas individuales"?')
  }

  const respuestas = filas.map((f) => {
    const v = {}
    items.forEach((it) => {
      const crudo = f[it.c]
      if (crudo === '') return
      if (it.tipo === 'likert' || it.tipo === 'nps') {
        const n = puntaje(crudo)
        if (n !== null) v[it.id] = n
      } else v[it.id] = crudo.slice(0, 2000)
    })
    return { area: colArea ? (f[colArea.c] || 'Sin dato') : null, v }
  })

  return {
    preguntaArea: colArea?.texto || null,
    items: items.map((it) => ({ id: it.id, tipo: it.tipo, texto: it.texto, dimension: it.dimension })),
    respuestas,
  }
}

// ---------------------------------------------------------------------------
// Ejemplo con datos inventados, con el mismo formato que exporta SurveyMonkey

const DIMENSIONES_EJEMPLO = {
  Liderazgo: [
    'Mi líder me da feedback útil sobre mi trabajo',
    'Mi líder está disponible cuando lo necesito',
    'Confío en las decisiones de mi líder',
  ],
  Comunicación: [
    'Estoy informado/a de lo que pasa en la empresa',
    'La comunicación entre áreas es buena',
    'Puedo expresar mis opiniones con libertad',
  ],
  Reconocimiento: [
    'Siento que mi trabajo es valorado',
    'Se reconocen los logros del equipo',
  ],
  'Desarrollo profesional': [
    'Tengo oportunidades de aprender y crecer',
    'Las capacitaciones me sirven para mi trabajo',
  ],
  'Ambiente de trabajo': [
    'Me llevo bien con mis compañeros/as',
    'Hay buen clima en mi equipo',
    'Tengo las herramientas que necesito para trabajar',
  ],
  Compromiso: [
    'Me siento orgulloso/a de trabajar acá',
    'Me veo trabajando en la empresa dentro de dos años',
  ],
}
const ETIQUETAS = ['Totalmente en desacuerdo', 'En desacuerdo', 'Ni de acuerdo ni en desacuerdo', 'De acuerdo', 'Totalmente de acuerdo']
const COMENTARIOS = [
  'Más espacios para compartir entre áreas.',
  'Mejorar la comunicación de los cambios.',
  'Más capacitaciones técnicas.',
  'Me gustaría tener más feedback de mi líder.',
  'Revisar las herramientas de trabajo, algunas son lentas.',
  'Muy buen equipo, se trabaja bien.',
  'Más reconocimiento por los logros.',
  'Flexibilidad horaria.',
]

/** Arma un Excel de ejemplo (datos inventados) con el formato de SurveyMonkey. */
export async function excelDeEjemplo() {
  const ExcelJS = (await import('exceljs')).default
  const wb = new ExcelJS.Workbook()
  const ws = wb.addWorksheet('Ejemplo')

  let semilla = 7
  const azar = () => { semilla = (semilla * 9301 + 49297) % 233280; return semilla / 233280 }

  const meta = ['Respondent ID', 'Collector ID', 'Start Date', 'End Date', 'IP Address', 'Email Address', 'First Name', 'Last Name', 'Custom Data 1']
  const h1 = [...meta, '¿En qué área trabajás?']
  const h2 = [...meta.map(() => ''), 'Response']
  Object.entries(DIMENSIONES_EJEMPLO).forEach(([dim, frases]) => frases.forEach((f) => { h1.push(dim); h2.push(f) }))
  h1.push('Del 0 al 10, ¿qué tan probable es que recomiendes la empresa como lugar para trabajar?'); h2.push('Response')
  h1.push('¿Qué mejorarías?'); h2.push('Open-Ended Response')
  ws.addRow(h1)
  ws.addRow(h2)

  const sesgoArea = { Desarrollo: 0.3, Tfactura: 0, Servicios: 0.2, Backoffice: -0.4, Ventas: -0.2, Administración: 0.1, Medios: 0.1, 'Tango University': 0.4 }
  const sesgoDim = { Liderazgo: 0.2, Comunicación: -0.5, Reconocimiento: -0.6, 'Desarrollo profesional': -0.2, 'Ambiente de trabajo': 0.6, Compromiso: 0.3 }
  for (let i = 0; i < 80; i++) {
    const area = AREAS[Math.floor(azar() * AREAS.length)]
    const base = 3.6 + (sesgoArea[area] || 0)
    const fila = [1000 + i, 1, '', '', '', '', '', '', '', area]
    Object.entries(DIMENSIONES_EJEMPLO).forEach(([dim, frases]) => frases.forEach(() => {
      const n = Math.round(base + sesgoDim[dim] + (azar() - 0.5) * 2.6)
      fila.push(ETIQUETAS[Math.min(5, Math.max(1, n)) - 1])
    }))
    fila.push(Math.min(10, Math.max(0, Math.round(base * 2 + (azar() - 0.4) * 5))))
    fila.push(azar() < 0.4 ? COMENTARIOS[Math.floor(azar() * COMENTARIOS.length)] : '')
    ws.addRow(fila)
  }
  return wb.xlsx.writeBuffer()
}

// ---------------------------------------------------------------------------
// Cálculos

export const MIN_GRUPO = 3 // con menos respuestas no se muestra un área (anonimato)

function resumenValores(valores) {
  const n = valores.length
  if (!n) return { n: 0, promedio: null, fav: null, neu: null, desf: null }
  const fav = valores.filter((x) => x >= 4).length
  const neu = valores.filter((x) => x === 3).length
  return {
    n,
    promedio: valores.reduce((s, x) => s + x, 0) / n,
    fav: (fav / n) * 100,
    neu: (neu / n) * 100,
    desf: ((n - fav - neu) / n) * 100,
  }
}

export function porPregunta(datos, respuestas) {
  return datos.items.filter((i) => i.tipo === 'likert').map((it) => ({
    ...it,
    ...resumenValores(respuestas.map((r) => r.v[it.id]).filter((x) => typeof x === 'number')),
  }))
}

export function porDimension(datos, respuestas) {
  const dims = [...new Set(datos.items.filter((i) => i.tipo === 'likert').map((i) => i.dimension))]
  return dims.map((dim) => {
    const ids = datos.items.filter((i) => i.tipo === 'likert' && i.dimension === dim).map((i) => i.id)
    const valores = []
    respuestas.forEach((r) => ids.forEach((id) => { if (typeof r.v[id] === 'number') valores.push(r.v[id]) }))
    return { dimension: dim, ...resumenValores(valores) }
  })
}

export function global(datos, respuestas) {
  const ids = datos.items.filter((i) => i.tipo === 'likert').map((i) => i.id)
  const valores = []
  respuestas.forEach((r) => ids.forEach((id) => { if (typeof r.v[id] === 'number') valores.push(r.v[id]) }))
  return resumenValores(valores)
}

export function enps(datos, respuestas) {
  const it = datos.items.find((i) => i.tipo === 'nps')
  if (!it) return null
  const v = respuestas.map((r) => r.v[it.id]).filter((x) => typeof x === 'number')
  if (!v.length) return null
  const pro = v.filter((x) => x >= 9).length
  const det = v.filter((x) => x <= 6).length
  return { pregunta: it.texto, n: v.length, valor: Math.round(((pro - det) / v.length) * 100), promotores: (pro / v.length) * 100, detractores: (det / v.length) * 100 }
}

export function areasDe(respuestas) {
  const m = {}
  respuestas.forEach((r) => { if (r.area) m[r.area] = (m[r.area] || 0) + 1 })
  return Object.entries(m).sort((a, b) => a[0].localeCompare(b[0])).map(([area, n]) => ({ area, n }))
}
