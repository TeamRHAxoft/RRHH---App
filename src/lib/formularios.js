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
  // Cada sección es una tabla: la pregunta a la izquierda y la respuesta a la derecha
  const secciones = [{ titulo: '', campos: [] }]
  campos.forEach((c) => (c.tipo === 'titulo' ? secciones.push({ titulo: c.texto, campos: [] }) : secciones.at(-1).campos.push(c)))
  secciones.forEach((s) => {
    if (!s.titulo && !s.campos.length) return
    autoTable(doc, {
      startY: y, margin: { left: M, right: M, top: ARRIBA, bottom: 40 }, theme: 'grid', rowPageBreak: 'auto',
      head: s.titulo ? [[{ content: s.titulo, colSpan: 2 }]] : undefined,
      body: s.campos.map((c) => [c.texto, mostrarRespuesta(c, respuestas[c.id])]),
      styles: { fontSize: 9.5, cellPadding: 6, textColor: TINTA, lineColor: [212, 226, 239], lineWidth: 0.5 },
      headStyles: { fillColor: [31, 163, 223], textColor: 255 }, columnStyles: { 0: { cellWidth: 190, fontStyle: 'bold' } },
    })
    y = doc.lastAutoTable.finalY + 14
  })
  if (y > H - 50) { doc.addPage(); y = ARRIBA + 12 }
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9)
  y += 6
  parrafo(terminado ? `Completado en la app por ${por || 'RRHH'} el ${fecha(el)}.` : 'Borrador: todavía no está terminado.', GRIS)
  const n = doc.getNumberOfPages()
  await encabezar(doc, M)
  for (let i = 1; i <= n; i++) { doc.setPage(i); doc.setFontSize(8); doc.setTextColor(138, 155, 170); doc.text(`Página ${i} de ${n}`, W - M, H - 18, { align: 'right' }) }
  doc.save(`${`${titulo} ${persona.split(' · ')[0]}`.normalize('NFD').replace(/\p{M}/gu, '').replace(/[^A-Za-z0-9]+/g, '_')}.pdf`)
}
