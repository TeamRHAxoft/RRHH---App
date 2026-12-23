// Formularios de los envíos de ingresos: qué preguntas llevan, qué se completa solo y el PDF.
import { ARRIBA, encabezar } from './encabezado.js'
import { fecha } from './enviosIngreso.js'
import { addMonths, format, parseISO } from 'date-fns'

export const TIPOS = [
  { id: 'dato', nombre: 'Dato del ingreso (se completa solo)' },
  { id: 'texto', nombre: 'Respuesta corta' },
  { id: 'parrafo', nombre: 'Respuesta larga' },
  { id: 'si_no', nombre: 'Sí o no' },
  { id: 'opcion', nombre: 'Elegir una opción', opciones: true },
  { id: 'varias', nombre: 'Elegir varias opciones', opciones: true },
  { id: 'puntaje', nombre: 'Puntaje del 1 al 5' },
  { id: 'fecha', nombre: 'Fecha' },
  { id: 'titulo', nombre: 'Título de sección' },
]
export const llevaOpciones = (tipo) => !!TIPOS.find((t) => t.id === tipo)?.opciones

// Columnas de la planilla de Ingresos que se pueden autocompletar. La base manda solo las que usa el formulario.
export const DATOS = [
  { id: 'nombre_apellido', nombre: 'Nombre y apellido' },
  { id: 'puesto', nombre: 'Puesto' },
  { id: 'area', nombre: 'Área' },
  { id: 'fecha_estimada_ingreso', nombre: 'Fecha de ingreso' },
  { id: 'fin_prueba', nombre: 'Fin del período de prueba (6 meses)' },
  { id: 'lider', nombre: 'Líder' },
  { id: 'solicitado_por', nombre: 'Quien lo solicitó' },
  { id: 'mail_colaborador', nombre: 'Mail del colaborador' },
  { id: 'mail_lider', nombre: 'Mail del líder' },
  { id: 'fuente_reclutamiento', nombre: 'Fuente de reclutamiento' },
]

export const CONFIRMA = 'confirma_puesto' // pregunta fija de Período de prueba: actualiza la planilla de Ingresos
export const nuevoId = () => crypto.randomUUID().slice(0, 8)

/** Con qué arranca un formulario que todavía no se armó. */
export const inicial = (tipo) => [
  ...['nombre_apellido', 'puesto', 'area', 'fecha_estimada_ingreso', 'lider'].map((d) => ({ id: nuevoId(), tipo: 'dato', dato: d, texto: DATOS.find((x) => x.id === d).nombre })),
  ...(tipo === 'prueba' ? [{ id: CONFIRMA, tipo: 'si_no', texto: '¿Confirma el puesto?', obligatorio: true }] : []),
]

export function valorDato(datos, id) {
  const ingreso = datos?.fecha_estimada_ingreso?.slice(0, 10)
  if (id === 'fin_prueba') return ingreso ? fecha(format(addMonths(parseISO(ingreso), 6), 'yyyy-MM-dd')) : ''
  if (id === 'fecha_estimada_ingreso') return fecha(ingreso)
  return datos?.[id] || ''
}

/** Las respuestas guardadas; lo que todavía no se tocó y es un dato del ingreso, ya completo. */
export const autocompletar = (campos, respuestas, datos) => ({
  ...Object.fromEntries(campos.filter((c) => c.tipo === 'dato').map((c) => [c.id, valorDato(datos, c.dato)])),
  ...respuestas,
})

export const vacia = (v) => (Array.isArray(v) ? !v.length : !String(v ?? '').trim())
export const faltantes = (campos, respuestas) => campos.filter((c) => c.obligatorio && c.tipo !== 'titulo' && vacia(respuestas[c.id]))

export function mostrarRespuesta(c, v) {
  if (vacia(v)) return '—'
  if (c.tipo === 'si_no') return v === 'si' ? 'Sí' : 'No'
  if (c.tipo === 'fecha') return fecha(v)
  if (c.tipo === 'puntaje') return `${v} de 5`
  return Array.isArray(v) ? v.join('\n') : String(v)
}

/** Lee preguntas pegadas de Word o Excel: una por renglón. Saca la numeración y las viñetas. */
export const leerPreguntas = (texto) => texto.split(/\r?\n/).map((r) => r.replace(/\t+/g, ' ').replace(/^\s*(?:\d{1,2}\s*[.)-]+\s*|[•·*–-]\s+)/, '').trim().slice(0, 500)).filter(Boolean)
  .map((t) => ({ id: nuevoId(), tipo: 'parrafo', texto: t }))

const CORTOS = ['dato', 'texto', 'fecha']
const opcionesDe = (c) => (c.tipo === 'puntaje' ? ['1', '2', '3', '4', '5'] : ['opcion', 'varias'].includes(c.tipo) ? c.opciones || [] : [])
const notaDe = (c) => (['texto', 'parrafo'].includes(c?.tipo) ? c.texto.match(/^(.{3,40}) de «.+»$/)?.[1] : '')
/** Junta las preguntas como en un formulario en papel. Las que comparten opciones ("Screening", "Test"...) son una tabla,
    con sus observaciones al costado. Bloques: titulo, datos, tabla { opciones, notas, filas: [{ c, nota }] }, declaracion y preguntas. */
export function agrupar(campos) {
  const bloques = []
  for (let i = 0; i < campos.length; i++) {
    const c = campos[i], ultimo = bloques.at(-1), ops = opcionesDe(c)
    if (c.tipo === 'titulo') { bloques.push({ tipo: 'titulo', texto: c.texto }); continue }
    if (ops.length && ops.length <= 5 && ops.every((o) => o.length <= 40)) {
      const nota = notaDe(campos[i + 1]) ? campos[i + 1] : null, sigue = campos[i + (nota ? 2 : 1)]
      const seguida = ultimo?.tipo === 'tabla' && ultimo.opciones.join('|') === ops.join('|')
      if (seguida || nota || (sigue && opcionesDe(sigue).join('|') === ops.join('|'))) {
        const t = seguida ? ultimo : { tipo: 'tabla', opciones: ops, notas: '', filas: [] }
        t.notas ||= nota ? notaDe(nota) : ''
        t.filas.push({ c, nota })
        if (!seguida) bloques.push(t)
        if (nota) i++
        continue
      }
    }
    const tipo = c.tipo === 'si_no' && c.texto.length > 100 ? 'declaracion' : CORTOS.includes(c.tipo) && c.texto.length <= 60 ? 'datos' : 'preguntas'
    if (tipo === 'declaracion') bloques.push({ tipo, c })
    else if (ultimo?.tipo === tipo) ultimo.campos.push(c)
    else bloques.push({ tipo, campos: [c] })
  }
  return bloques
}

export async function bajarPdfFormulario({ titulo, persona, campos, intro, respuestas, terminado, por, el }) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
  const doc = new jsPDF({ unit: 'pt', format: 'a4' })
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), M = 40
  const TINTA = [26, 39, 51], GRIS = [100, 116, 130]
  doc.setTextColor(31, 163, 223); doc.setFont('helvetica', 'bold'); doc.setFontSize(18)
  doc.text(titulo, M, 76)
  let y = 96
  doc.setFont('helvetica', 'normal'); doc.setFontSize(10)
  const parrafo = (t, color) => {
    doc.setTextColor(...color)
    for (const linea of doc.splitTextToSize(t, W - 2 * M)) { if (y > H - 50) { doc.addPage(); y = ARRIBA + 12 } doc.text(linea, M, y); y += 14 }
  }
  parrafo(persona, GRIS)
  if (intro?.trim()) { y += 4; parrafo(intro.trim(), TINTA) }
  y += 6
  const NEGRO = [0, 0, 0], CELESTE = [222, 234, 246], AZUL = [189, 214, 238], ANCHO = W - 2 * M
  const tabla = (opciones) => {
    autoTable(doc, {
      startY: y, margin: { left: M, right: M, top: ARRIBA, bottom: 40 }, theme: 'grid', rowPageBreak: 'avoid', ...opciones,
      styles: { fontSize: 9, cellPadding: 5, textColor: TINTA, lineColor: NEGRO, lineWidth: 0.6, valign: 'middle', minCellHeight: 24, overflow: 'linebreak' },
      headStyles: { fillColor: CELESTE, textColor: TINTA, fontStyle: 'bold', halign: 'center' },
    })
    y = doc.lastAutoTable.finalY + 14
  }
  const etiqueta = (t) => ({ content: /[:?]$/.test(t) ? t : `${t}:`, styles: { fontStyle: 'bold', halign: 'center' } })
  const valor = (c) => (vacia(respuestas[c.id]) ? '' : mostrarRespuesta(c, respuestas[c.id]))
  let titular = ''
  for (const b of agrupar(campos)) {
    const cabeza = (columnas) => (titular ? [[{ content: titular, colSpan: columnas }]] : undefined)
    if (b.tipo === 'titulo') { if (titular) tabla({ head: cabeza(1), body: [] }); titular = b.texto; continue }
    if (b.tipo === 'datos') {
      // De a dos por renglón. Puesto y Área van juntos
      const pares = []
      b.campos.forEach((c, k) => {
        const antes = b.campos[k - 1]
        if (c.dato === 'area' && antes?.dato === 'puesto') pares.splice(-1, 1, [`${antes.texto} y ${c.texto.toLowerCase()}`, [valor(antes), valor(c)].filter(Boolean).join(' · ')])
        else pares.push([c.texto, valor(c)])
      })
      const filas = []
      for (let k = 0; k < pares.length; k += 2) {
        const [x, z] = [pares[k], pares[k + 1]]
        filas.push(z ? [etiqueta(x[0]), x[1], etiqueta(z[0]), z[1]] : [etiqueta(x[0]), { content: x[1], colSpan: 3 }])
      }
      tabla({ head: cabeza(4), body: filas, columnStyles: { 0: { cellWidth: 95 }, 1: { cellWidth: ANCHO / 2 - 95 }, 2: { cellWidth: 95 } } })
    } else if (b.tipo === 'tabla') {
      const ancho = b.opciones.length > 3 ? 46 : 62
      tabla({
        head: [[titular, ...b.opciones, ...(b.notas ? [b.notas] : [])]],
        body: b.filas.map(({ c, nota }) => [{ content: c.texto, styles: { fontStyle: 'bold' } }, ...b.opciones.map((o) => ([].concat(respuestas[c.id] ?? '').includes(o) ? 'X' : '')), ...(b.notas ? [nota ? valor(nota) : ''] : [])]),
        columnStyles: { ...(b.notas ? { 0: { cellWidth: 110 } } : {}), ...Object.fromEntries(b.opciones.map((_, k) => [k + 1, { cellWidth: ancho, halign: 'center', fontStyle: 'bold' }])) },
      })
    } else if (b.tipo === 'declaracion') {
      tabla({ head: cabeza(1), body: [[{ content: b.c.texto, styles: { fillColor: AZUL, fontStyle: 'bold', halign: 'center', cellPadding: 10, fontSize: 10 } }], [{ content: valor(b.c), styles: { halign: 'center', fontStyle: 'bold' } }]] })
    } else tabla({ head: cabeza(2), body: b.campos.map((c) => [{ content: c.texto, styles: { fontStyle: 'bold' } }, valor(c)]), columnStyles: { 0: { cellWidth: 190 } } })
    titular = ''
  }
  if (titular) tabla({ head: [[titular]], body: [] })
  // La firma es el nombre de quien lo terminó en la app
  tabla({ body: [[terminado ? `Fecha: ${fecha(el)}\n\nFirma: ${por || 'RRHH'}  (completado en la app)` : 'Borrador: todavía no está terminado.']] })
  const n = doc.getNumberOfPages()
  await encabezar(doc, M)
  for (let i = 1; i <= n; i++) { doc.setPage(i); doc.setFontSize(8); doc.setTextColor(138, 155, 170); doc.text(`Página ${i} de ${n}`, W - M, H - 18, { align: 'right' }) }
  doc.save(`${`${titulo} ${persona.split(' · ')[0]}`.normalize('NFD').replace(/\p{M}/gu, '').replace(/[^A-Za-z0-9]+/g, '_')}.pdf`)
}
