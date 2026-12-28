// Evaluación de desempeño por persona (Formulario F-XX): cálculo del puntaje, estados y PDF.

import { ARRIBA, encabezar } from './encabezado.js'

export const ESCALA = [
  { nota: 1, titulo: 'Baja', detalle: 'No presenta las condiciones mínimas requeridas para el puesto' },
  { nota: 2, titulo: '', detalle: 'Desempeño por debajo de la media esperable' },
  { nota: 3, titulo: 'Media', detalle: 'Alcanza el nivel requerido para el puesto' },
  { nota: 4, titulo: '', detalle: 'Por encima de la media esperable' },
  { nota: 5, titulo: 'Alta', detalle: 'Condiciones para desempeñarse en un nivel superior' },
]
export const ESTADOS_PLAN = ['Pendiente', 'En progreso', 'Completado', 'Cancelado']
export const CARRERA = [
  { id: 'vertical', nombre: 'Crecimiento vertical (liderazgo)', soloSr: true },
  { id: 'tecnica', nombre: 'Especialización técnica', soloSr: true },
  { id: 'rotacion', nombre: 'Rotación entre áreas / sectores' },
  { id: 'otro', nombre: 'Otro' },
]
export const RESULTADOS = {
  BAJO: 'bg-red-100 text-red-700',
  MEDIA: 'bg-yellow-100 text-yellow-800',
  ALTA: 'bg-green-100 text-green-700',
}

const numero = (v) => {
  if (v === '' || v == null) return null
  const n = Number(String(v).replace(',', '.'))
  return Number.isFinite(n) ? n : null
}
const dosDecimales = (n) => Math.round((n + Number.EPSILON) * 100) / 100
export const mostrar = (n) => (n == null ? '—' : n.toLocaleString('es-AR', { maximumFractionDigits: 2 }))

export const objetivosConTexto = (d) => (d?.objetivos || []).filter((o) => o.objetivo?.trim())

/** Separa una lista pegada (de Excel, Word o un mail): una por renglón, sin viñetas ni números, sin repetidas. */
export function leerListaPegada(texto, existentes = []) {
  const vistas = new Set(existentes.map((n) => n.trim().toLowerCase()))
  return texto.split(/\r?\n/)
    .map((r) => (r.split('\t').map((c) => c.trim()).find((c) => c && !/^\d+[.)-]*$/.test(c)) || '')
      .replace(/^(?:[-–—•·*▪◦●]+|\d+\s*[.)-]+)\s*/, '').trim())
    .filter((n) => n && !vistas.has(n.toLowerCase()) && vistas.add(n.toLowerCase()))
}

/** Junta la lista general de competencias con las notas guardadas (y conserva las que ya no están en la lista pero tienen nota). */
export function competenciasDe(lista, ...datos) {
  const vistas = lista.map(({ id, nombre }) => ({ id, nombre }))
  datos.forEach((d) => Object.entries(d?.competencias || {}).forEach(([id, c]) => {
    if (c.nota && !vistas.some((v) => v.id === id)) vistas.push({ id, nombre: c.nombre || 'Competencia' })
  }))
  return vistas
}

/** Reparte 100% en partes enteras: 3 objetivos → 34, 33, 33. */
export const repartirPesos = (n) => Array.from({ length: n }, (_, i) => Math.floor(100 / n) + (i < 100 % n ? 1 : 0))

/** 80% objetivos + 20% competencias ± ajuste actitudinal, siempre entre 0 y 5. Solo hay puntaje final cuando está todo cargado. */
export function calcular(datos, competencias) {
  const objetivos = objetivosConTexto(datos)
  const pesoTotal = dosDecimales(objetivos.reduce((s, o) => s + (numero(o.peso) || 0), 0))
  const faltanPuntajes = objetivos.some((o) => numero(o.puntaje) == null)
  const notaObjetivos = objetivos.length && !faltanPuntajes && pesoTotal === 100
    ? objetivos.reduce((s, o) => s + (numero(o.peso) * numero(o.puntaje)) / 100, 0) : null

  const notas = competencias.map((c) => numero(datos?.competencias?.[c.id]?.nota))
  const notaCompetencias = notas.length && notas.every((n) => n != null)
    ? notas.reduce((s, n) => s + n, 0) / notas.length : null

  const ajuste = Math.max(-0.5, Math.min(0.5, numero(datos?.ajuste) || 0))
  const final = notaObjetivos != null && notaCompetencias != null
    ? dosDecimales(Math.max(0, Math.min(5, notaObjetivos * 0.8 + notaCompetencias * 0.2 + ajuste))) : null

  const faltantes = []
  if (!objetivos.length) faltantes.push('cargar los objetivos')
  else {
    if (pesoTotal !== 100) faltantes.push(`que los pesos sumen 100% (hoy suman ${mostrar(pesoTotal)}%)`)
    if (faltanPuntajes) faltantes.push('el puntaje de todos los objetivos')
  }
  if (!competencias.length) faltantes.push('la lista de competencias')
  else if (notaCompetencias == null) faltantes.push('la nota de todas las competencias')

  return {
    pesoTotal, notaObjetivos, notaCompetencias, ajuste, final, faltantes,
    resultado: final == null ? null : final <= 2 ? 'BAJO' : final <= 4 ? 'MEDIA' : 'ALTA',
  }
}

export const TIPOS = [{ id: 'anual', nombre: 'Desempeño anual' }, { id: 'prueba', nombre: 'Período de prueba' }]
export const esPrueba = (ev) => ev.tipo === 'prueba'
export const nombreEvaluacion = (ev) => (esPrueba(ev) ? `Evaluación de Período de Prueba ${ev.year}` : `Evaluación de Desempeño ${ev.year}`)

export const normalizar = (t) => (t || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().split(/[\s,]+/).filter(Boolean).sort().join(' ')
// Con legajo en las dos manda el legajo; si falta en alguna, el nombre (sin importar orden, tildes ni mayúsculas)
export const mismaPersona = (a, b) => (a.legajo?.trim() && b.legajo?.trim()
  ? a.legajo.trim() === b.legajo.trim() : normalizar(a.colaborador) === normalizar(b.colaborador))
// En un mismo año, la de período de prueba va antes que la anual
const momento = (ev) => ev.year * 2 + (esPrueba(ev) ? 0 : 1)

/** La evaluación inmediatamente anterior de la misma persona: la de desempeño o, si es la última, la de período de prueba. */
export const buscarAnterior = (ev, todas) => todas
  .filter((x) => x.id !== ev.id && mismaPersona(x, ev) && momento(x) < momento(ev))
  .sort((a, b) => momento(b) - momento(a))[0] || null

/** Lo que el colaborador puntuó sobre los objetivos de su evaluación anterior. */
export const autoObjetivos = (auto) => Object.entries(auto?.objetivos || {})
  .filter(([, x]) => x.nombre && ((x.puntaje !== '' && x.puntaje != null) || x.comentario?.trim())).map(([id, x]) => ({ id, ...x }))
export const autoPlan = (auto) => Object.entries(auto?.plan || {})
  .filter(([, x]) => x.nombre && x.comentario?.trim()).map(([id, x]) => ({ id, ...x }))

/** Día en que el colaborador respondió al feedback (las primeras evaluaciones lo guardaban junto a los comentarios). */
export const fechaRespuesta = (ev) => ev.fecha_feedback || ev.datos_auto?.comentarios_el || ''

/** Completa = el líder terminó y el colaborador respondió. La autoevaluación es opcional: no frena el avance. */
export function estadoDe(ev) {
  if (ev.lider_lista && fechaRespuesta(ev) && ev.datos_auto?.comentarios_finales?.trim()) return { texto: 'Completa', clase: 'bg-green-100 text-green-700' }
  if (ev.lider_lista) return { texto: 'Falta la respuesta del colaborador', clase: 'bg-violet-100 text-violet-700' }
  if (ev.auto_lista) return { texto: 'Falta el líder', clase: 'bg-yellow-100 text-yellow-800' }
  return { texto: 'Pendiente', clase: 'bg-gray-100 text-gray-600' }
}

/** Los mails que tiene sentido mandar según lo que falta; primero, el más urgente. Al líder se le juntan todas las que debe de ese año. */
export function avisosDe(ev, filas, app) {
  if (estadoDe(ev).texto === 'Completa') return []
  const cuerpo = (nombre, texto) => `Hola${nombre ? ` ${nombre.split(',').reverse().map((x) => x.trim()).join(' ')}` : ''}:\n\n${texto}\n\nSe completa en la app: ${app}\nEntrá con tu usuario y abrí «Evaluación de Desempeño» en el menú.\n\nGracias,\nRecursos Humanos`
  const alColaborador = { para: 'colaborador', nombre: ev.colaborador }
  if (ev.lider_lista) {
    return [{ ...alColaborador, id: 'responder', columna: 'aviso_respuesta_el', ids: [ev.id], pide: 'Que lea la evaluación y responda.', asunto: `Tu ${nombreEvaluacion(ev)}`,
      cuerpo: cuerpo(ev.colaborador, 'Tu líder terminó tu evaluación y ya la podés leer.\n\nPor favor escribí tus comentarios finales para cerrarla.') }]
  }
  const lider = ev.lider?.trim() || ''
  const debe = lider ? [ev, ...filas.filter((x) => x.id !== ev.id && !x.lider_lista && normalizar(x.lider) === normalizar(lider))] : [ev]
  const nombres = debe.slice(0, 15).map((x) => `- ${x.colaborador}${esPrueba(x) ? ' (período de prueba)' : ''}`)
  if (debe.length > 15) nombres.push(`- y ${debe.length - 15} más`)
  const varias = debe.length > 1
  return [
    { id: 'completar', para: 'lider', nombre: lider, columna: 'aviso_lider_el', ids: debe.map((x) => x.id), pide: 'Que complete la evaluación.', asunto: varias ? `Evaluaciones de tu equipo ${ev.year}` : `${nombreEvaluacion(ev)} - ${ev.colaborador}`,
      nota: varias ? `Es un solo mail por las ${debe.length} personas de su equipo que faltan: no hace falta enviarlo una por una.` : '',
      cuerpo: cuerpo(lider, varias ? `Te falta completar la evaluación de estas personas de tu equipo:\n${nombres.join('\n')}` : `Te falta completar la ${nombreEvaluacion(ev)} de ${ev.colaborador}.`) },
    !ev.auto_lista && { ...alColaborador, id: 'auto', columna: 'aviso_auto_el', ids: [ev.id], pide: 'Que haga su autoevaluación (opcional).', asunto: `Tu autoevaluación - ${nombreEvaluacion(ev)}`,
      cuerpo: cuerpo(ev.colaborador, 'Ya podés hacer tu autoevaluación. Es opcional, y le sirve a tu líder para conocer tu mirada antes de evaluarte.') },
  ].filter(Boolean)
}

/** El último aviso que corresponde a la etapa en que está la evaluación. */
export const avisadoEl = (ev) => (ev.lider_lista ? ev.aviso_respuesta_el : [ev.aviso_lider_el, ev.aviso_auto_el].filter(Boolean).sort().at(-1)) || ''

/** Hoy en hora local, como 2026-12-22. */
export const hoy = () => new Date().toLocaleDateString('sv-SE')
export const fechaCorta = (f) => (f ? f.slice(0, 10).split('-').reverse().join('/') : '—')

/** PDF de la evaluación completa. */
export async function bajarPdfEvaluacion(ev, competencias) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
  const doc = new jsPDF({ unit: 'pt', format: 'a4' })
  const H = doc.internal.pageSize.getHeight()
  const M = 40
  const l = ev.datos_lider || {}
  const a = ev.datos_auto || {}
  const r = calcular(l, competencias)

  doc.setTextColor(31, 163, 223); doc.setFont('helvetica', 'bold'); doc.setFontSize(18)
  doc.text(nombreEvaluacion(ev), M, 76)

  let y = 90
  const tabla = (titulo, head, body, extra = {}) => {
    if (y > H - 110) { doc.addPage(); y = ARRIBA }
    if (titulo) {
      doc.setTextColor(26, 39, 51); doc.setFont('helvetica', 'bold'); doc.setFontSize(12)
      doc.text(titulo, M, y + 14); y += 20
    }
    autoTable(doc, {
      startY: y, margin: { left: M, right: M, top: ARRIBA }, head: head ? [head] : undefined, body,
      styles: { fontSize: 8.5, cellPadding: 4, textColor: [26, 39, 51], lineColor: [212, 226, 239], lineWidth: 0.5 },
      headStyles: { fillColor: [31, 163, 223], textColor: 255 }, theme: 'grid', ...extra,
    })
    y = doc.lastAutoTable.finalY + 12
  }
  const nota = (d, id) => d.competencias?.[id]?.nota || '—'

  tabla(null, null, [
    ['Colaborador', ev.colaborador, 'Superior directo', ev.lider || '—'],
    ['Puesto', ev.puesto || '—', 'Área', ev.area || '—'],
    ['Legajo', ev.legajo || '—', 'Fecha de ingreso', fechaCorta(ev.fecha_ingreso)],
  ])
  tabla('Objetivos', ['Objetivo', 'Peso', 'Fecha límite', 'Situación actual', 'Puntaje'],
    objetivosConTexto(l).map((o) => [o.objetivo, o.peso ? `${o.peso}%` : '—', fechaCorta(o.fecha), o.situacion || '', o.puntaje || '—']))
  if (l.comentarios) tabla(null, ['Comentarios del líder'], [[l.comentarios]])
  // Las columnas de la autoevaluación aparecen solo si el colaborador completó algo en ellas
  const columnas = [
    ['Competencia', (c) => c.nombre],
    ['Líder', (c) => nota(l, c.id)],
    ['Observaciones del líder', (c) => l.competencias?.[c.id]?.obs || ''],
    competencias.some((c) => a.competencias?.[c.id]?.nota) && ['Autoevaluación', (c) => nota(a, c.id)],
    competencias.some((c) => a.competencias?.[c.id]?.obs?.trim()) && ['Comentarios del colaborador (autoevaluación)', (c) => a.competencias?.[c.id]?.obs || ''],
  ].filter(Boolean)
  tabla('Competencias', columnas.map(([titulo]) => titulo), competencias.map((c) => columnas.map(([, valor]) => valor(c))))
  if (l.resumen) tabla(null, ['Resumen cualitativo'], [[l.resumen]])
  const plan = (l.plan || []).filter((p) => p.plan?.trim() || p.descripcion?.trim())
  if (plan.length) tabla('Plan de acción', ['Plan / formación', 'Descripción', 'Estado'], plan.map((p) => [p.plan || '', p.descripcion || '', p.estado || 'Pendiente']))
  const carrera = CARRERA.filter((c) => l.carrera?.[c.id]?.marca && (!c.soloSr || ev.es_senior))
  if (carrera.length) tabla('Desarrollo de carrera', ['Interés', 'Conocimientos / experiencias', 'Próximos pasos'], carrera.map((c) => [c.nombre, l.carrera[c.id].conocimientos || '', l.carrera[c.id].pasos || '']))
  if (l.carrera_obs) tabla(null, ['Observaciones sobre el desarrollo'], [[l.carrera_obs]])
  tabla('Resultado final', ['Objetivos (80%)', 'Competencias (20%)', 'Ajuste actitudinal', 'Puntaje final', 'Resultado'],
    [[mostrar(r.notaObjetivos), mostrar(r.notaCompetencias), mostrar(r.ajuste), mostrar(r.final), r.resultado || 'Incompleta']])
  const sobre = autoObjetivos(a)
  if (sobre.length) tabla(`Autoevaluación${a.sobre ? ` sobre la ${a.sobre.nombre}` : ''}`, ['Objetivo anterior', 'Líder (anterior)', 'Autoeval.', 'Comentario'], sobre.map((o) => [o.nombre, o.anterior ?? '—', o.puntaje || '—', o.comentario || '']))
  const textos = [...autoPlan(a).map((p) => [`Plan anterior: ${p.nombre}`, p.comentario]), ['Logros', a.logros], ['Qué quiere mejorar', a.mejoras], ['Qué necesita del líder o de la empresa', a.necesita]].filter(([, t]) => t?.trim())
  if (textos.length) tabla(sobre.length ? null : 'Autoevaluación', null, textos, { columnStyles: { 0: { cellWidth: 170 } } })
  if (a.comentarios_finales?.trim()) tabla('Comentarios finales del colaborador', null, [[a.comentarios_finales]])

  // Nombre y apellido en lugar de la firma a mano. Dice lo que quedó registrado en la app, no "firmado":
  // hasta que cada uno entre con su cuenta, lo carga RRHH.
  if (y > H - 130) { doc.addPage(); y = ARRIBA }
  tabla('Conformidad', ['', 'Nombre y apellido', 'Estado'], [
    ['Líder', ev.lider || 'Falta cargar el líder', ev.lider_lista ? `Evaluación completada${l.completada_el ? ` el ${fechaCorta(l.completada_el)}` : ''}` : 'Pendiente'],
    ['Colaborador', ev.colaborador, a.comentarios_finales?.trim() ? `Respondió al feedback${fechaRespuesta(ev) ? ` el ${fechaCorta(fechaRespuesta(ev))}` : ''}` : 'Pendiente'],
  ])
  await encabezar(doc, M)
  doc.save(`Evaluacion_${esPrueba(ev) ? 'periodo_de_prueba_' : ''}${ev.year}_${ev.colaborador.replace(/[^\p{L}\p{N}]+/gu, '_')}.pdf`)
}
