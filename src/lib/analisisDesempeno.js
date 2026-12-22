// Análisis de las evaluaciones por persona: qué está bien y qué hay que mejorar, por equipo (líder) y en general.
// Se calcula con las notas cargadas; no se manda nada afuera.
import { calcular, competenciasDe, objetivosConTexto, mismaPersona, normalizar, esPrueba, mostrar } from './evaluacionPersonal.js'

export const CRITERIO = 'Positivo: promedio de 4 o más. A mejorar: promedio menor a 3, o al menos un tercio de las personas con nota 1 o 2.'
export const SIN_LIDER = 'Sin líder cargado'

const numero = (v) => (v === '' || v == null || !Number.isFinite(Number(v)) ? null : Number(v))
const redondear = (n) => (n == null ? null : Math.round((n + Number.EPSILON) * 100) / 100)
const promedio = (xs) => {
  const v = xs.filter((x) => x != null)
  return v.length ? redondear(v.reduce((s, x) => s + x, 0) / v.length) : null
}
const resta = (a, b) => (a == null || b == null ? null : redondear(a - b))
export const conSigno = (n) => (n == null ? '—' : n === 0 ? 'igual' : `${n > 0 ? '+' : '-'}${mostrar(Math.abs(n))}`)

/** Una evaluación con sus notas ya calculadas (solo con las competencias que se evaluaron en su momento). */
function leer(ev, lista) {
  const notas = competenciasDe(lista, ev.datos_lider)
    .map((c) => ({ id: c.id, nombre: c.nombre, clave: normalizar(c.nombre), nota: numero(ev.datos_lider?.competencias?.[c.id]?.nota), obs: ev.datos_lider?.competencias?.[c.id]?.obs?.trim() || '' }))
    .filter((c) => c.nota != null)
  return { ev, notas, r: calcular(ev.datos_lider, notas), objetivos: objetivosConTexto(ev.datos_lider).map((o) => ({ ...o, puntaje: numero(o.puntaje) })) }
}

/**
 * Las que entran en el análisis: anuales y con la parte del líder terminada. En los años que ya pasaron
 * alcanza con que tengan notas, porque se cargan solo para comparar.
 */
export function paraAnalizar(evs, lista, year, anioActual = new Date().getFullYear()) {
  return evs.filter((e) => e.year === year && !esPrueba(e)).map((e) => leer(e, lista))
    .filter((x) => x.ev.lider_lista || (year < anioActual && (x.notas.length || x.objetivos.some((o) => o.puntaje != null))))
}

const claveEquipo = (ev) => normalizar(ev.lider)

/** Los equipos del año, uno por líder. */
export function equiposDe(leidas) {
  const equipos = new Map()
  leidas.forEach((x) => {
    const clave = claveEquipo(x.ev)
    if (!equipos.has(clave)) equipos.set(clave, { clave, nombre: x.ev.lider?.trim() || SIN_LIDER, leidas: [] })
    equipos.get(clave).leidas.push(x)
  })
  return [...equipos.values()].sort((a, b) => (!a.clave) - (!b.clave) || a.nombre.localeCompare(b.nombre, 'es'))
}
export const delEquipo = (leidas, clave) => leidas.filter((x) => claveEquipo(x.ev) === clave)

function porCompetencia(leidas) {
  const m = new Map()
  leidas.forEach(({ ev, notas }) => notas.forEach((c) => {
    if (!m.has(c.clave)) m.set(c.clave, { clave: c.clave, nombre: c.nombre, votos: [] })
    m.get(c.clave).votos.push({ nota: c.nota, obs: c.obs, persona: ev.colaborador, equipo: ev.lider?.trim() || SIN_LIDER })
  }))
  return [...m.values()].map((c) => ({
    ...c, prom: promedio(c.votos.map((v) => v.nota)), n: c.votos.length, bajas: c.votos.filter((v) => v.nota <= 2).length,
  }))
}

/** previas: las del año anterior (o null si no se compara). previasTodas: para encontrar a cada persona aunque haya cambiado de equipo. */
export function analizar(leidas, previas = null, previasTodas = previas) {
  const antes = previas ? new Map(porCompetencia(previas).map((c) => [c.clave, c.prom])) : new Map()
  const competencias = porCompetencia(leidas).map((c) => {
    const previa = antes.get(c.clave) ?? null
    const aMejorar = c.prom < 3 || c.bajas * 3 >= c.n
    return {
      ...c, previa, dif: resta(c.prom, previa), tipo: aMejorar ? 'mejorar' : c.prom >= 4 ? 'positiva' : 'media',
      buenas: c.votos.filter((v) => v.nota >= 4 && v.obs), malas: c.votos.filter((v) => v.nota <= 2 && v.obs),
    }
  }).sort((a, b) => b.prom - a.prom || a.nombre.localeCompare(b.nombre, 'es'))

  const personas = leidas.map(({ ev, r }) => {
    const p = previasTodas?.find((x) => mismaPersona(x.ev, ev))
    return { nombre: ev.colaborador, equipo: ev.lider?.trim() || SIN_LIDER, final: r.final, resultado: r.resultado, previo: p?.r.final ?? null, dif: resta(r.final, p?.r.final) }
  }).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
  const comparables = personas.filter((p) => p.dif != null)

  const objetivos = leidas.flatMap(({ ev, objetivos: os }) => os.filter((o) => o.puntaje != null)
    .map((o) => ({ objetivo: o.objetivo, puntaje: o.puntaje, situacion: o.situacion?.trim() || '', persona: ev.colaborador, equipo: ev.lider?.trim() || SIN_LIDER })))

  const general = (xs) => ({
    final: promedio(xs.map((x) => x.r.final)), objetivos: promedio(xs.map((x) => x.r.notaObjetivos)), competencias: promedio(xs.map((x) => x.r.notaCompetencias)),
  })
  return {
    n: leidas.length,
    nPrevias: previas?.length ?? 0,
    hoy: general(leidas),
    antes: previas?.length ? general(previas) : null,
    resultados: Object.fromEntries(['ALTA', 'MEDIA', 'BAJO'].map((k) => [k, personas.filter((p) => p.resultado === k).length])),
    competencias,
    positivas: competencias.filter((c) => c.tipo === 'positiva'),
    mejorar: competencias.filter((c) => c.tipo === 'mejorar').reverse(),
    subieron: competencias.filter((c) => c.dif >= 0.2).sort((a, b) => b.dif - a.dif),
    bajaron: competencias.filter((c) => c.dif != null && c.dif <= -0.2).sort((a, b) => a.dif - b.dif),
    personas,
    evolucion: { total: comparables.length, mejor: comparables.filter((p) => p.dif > 0).length, igual: comparables.filter((p) => p.dif === 0).length, peor: comparables.filter((p) => p.dif < 0).length },
    objetivos,
    logrados: objetivos.filter((o) => o.puntaje >= 4),
    flojos: objetivos.filter((o) => o.puntaje <= 2),
    pedidos: leidas.map(({ ev }) => ({ persona: ev.colaborador, equipo: ev.lider?.trim() || SIN_LIDER, mejoras: ev.datos_auto?.mejoras?.trim() || '', necesita: ev.datos_auto?.necesita?.trim() || '' })).filter((p) => p.mejoras || p.necesita),
    comentarios: leidas.map(({ ev }) => ({ persona: ev.colaborador, comentarios: ev.datos_lider?.comentarios?.trim() || '', resumen: ev.datos_lider?.resumen?.trim() || '' })).filter((p) => p.comentarios || p.resumen),
  }
}

/** Una línea por equipo para la vista general. */
export function compararEquipos(leidas, previas = null) {
  return equiposDe(leidas).map((e) => {
    const a = analizar(e.leidas, previas && delEquipo(previas, e.clave), previas)
    return { clave: e.clave, nombre: e.nombre, a, mejor: a.positivas[0] || null, peor: a.mejorar[0] || null, dif: resta(a.hoy.final, a.antes?.final) }
  })
}

/** PDF: el equipo elegido o, en el general, el resumen de toda la empresa y después una hoja por equipo. */
export async function bajarPdfAnalisis({ year, comparar, secciones, equipos }) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
  const doc = new jsPDF({ unit: 'pt', format: 'a4' })
  const W = doc.internal.pageSize.getWidth()
  const H = doc.internal.pageSize.getHeight()
  const M = 40
  const TINTA = [26, 39, 51]
  const AZUL = [31, 163, 223]
  let y = 0
  const tabla = (titulo, head, body, extra = {}) => {
    if (y > H - 110) { doc.addPage(); y = 40 }
    if (titulo) {
      doc.setTextColor(...TINTA); doc.setFont('helvetica', 'bold'); doc.setFontSize(12)
      doc.text(titulo, M, y + 14); y += 20
    }
    autoTable(doc, {
      startY: y, margin: { left: M, right: M, top: 40, bottom: 40 }, head: head ? [head] : undefined, body, theme: 'grid',
      styles: { fontSize: 8.5, cellPadding: 4, textColor: TINTA, lineColor: [212, 226, 239], lineWidth: 0.5 },
      headStyles: { fillColor: AZUL, textColor: 255 }, ...extra,
    })
    y = doc.lastAutoTable.finalY + 12
  }
  const cita = (v) => `${v.persona}: ${v.obs}`
  const nombres = (cs) => cs.map((c) => `${c.nombre} (${conSigno(c.dif)})`).join(', ')

  secciones.forEach(({ titulo, a, esGeneral }, i) => {
    if (i) doc.addPage()
    doc.setFillColor(0, 0, 0); doc.rect(0, 0, W, 44, 'F')
    doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(12)
    doc.text('TeamRH · Axoft Recursos Humanos', M, 27)
    doc.setTextColor(...AZUL); doc.setFontSize(18)
    const lineas = doc.splitTextToSize(titulo, W - 2 * M)
    doc.text(lineas, M, 76)
    y = 76 + (lineas.length - 1) * 21 + 16
    doc.setTextColor(100, 116, 130); doc.setFont('helvetica', 'normal'); doc.setFontSize(9)
    doc.text(`Análisis de la Evaluación de Desempeño ${year}${comparar ? `, comparado con ${year - 1}` : ''} · ${a.n} ${a.n === 1 ? 'persona evaluada' : 'personas evaluadas'}`, M, y)
    y += 12

    const fila = (t, k) => [t, mostrar(a.hoy[k]), ...(comparar ? [mostrar(a.antes?.[k]), conSigno(resta(a.hoy[k], a.antes?.[k]))] : [])]
    tabla('Resumen', ['Promedio', String(year), ...(comparar ? [String(year - 1), 'Diferencia'] : [])],
      [fila('Puntaje final', 'final'), fila('Objetivos', 'objetivos'), fila('Competencias', 'competencias')])
    tabla(null, null, [
      ['Resultados', `ALTA: ${a.resultados.ALTA} · MEDIA: ${a.resultados.MEDIA} · BAJO: ${a.resultados.BAJO}`],
      ['Objetivos', `${a.logrados.length} de ${a.objetivos.length} con puntaje 4 o 5; ${a.flojos.length} con 2 o menos`],
      ...(comparar ? [
        ['Personas evaluadas los dos años', a.evolucion.total ? `${a.evolucion.mejor} mejoraron, ${a.evolucion.igual} quedaron igual, ${a.evolucion.peor} bajaron` : 'Ninguna'],
        ['Competencias que subieron', nombres(a.subieron) || 'Ninguna'], ['Competencias que bajaron', nombres(a.bajaron) || 'Ninguna'],
      ] : []),
    ], { columnStyles: { 0: { cellWidth: 170, fontStyle: 'bold' } } })

    const lista = (t, cs, obs, vacio) => tabla(t, ['Competencia', 'Promedio', 'Notas 1 o 2', ...(esGeneral ? [] : ['Observaciones del líder'])],
      cs.length ? cs.map((c) => [c.nombre, mostrar(c.prom), `${c.bajas} de ${c.n}`, ...(esGeneral ? [] : [c[obs].map(cita).join('\n')])]) : [[{ content: vacio, colSpan: 4 }]])
    lista('Cosas positivas', a.positivas, 'buenas', 'Ninguna competencia llega a un promedio de 4.')
    lista('Cosas para mejorar', a.mejorar, 'malas', 'Ninguna competencia quedó marcada para mejorar.')
    if (!esGeneral && a.flojos.length) tabla('Objetivos con puntaje 2 o menos', ['Persona', 'Objetivo', 'Puntaje', 'Situación'], a.flojos.map((o) => [o.persona, o.objetivo, o.puntaje, o.situacion]))
    if (esGeneral) {
      tabla('Por equipo', ['Equipo', 'Personas', 'Puntaje', ...(comparar ? ['Diferencia'] : []), 'Lo más fuerte', 'Lo primero a mejorar'],
        equipos.map((e) => [e.nombre, e.a.n, mostrar(e.a.hoy.final), ...(comparar ? [conSigno(e.dif)] : []), e.mejor?.nombre || '—', e.peor?.nombre || '—']))
    }
    tabla('Todas las competencias', ['Competencia', String(year), ...(comparar ? [String(year - 1), 'Diferencia'] : [])],
      a.competencias.map((c) => [c.nombre, mostrar(c.prom), ...(comparar ? [mostrar(c.previa), conSigno(c.dif)] : [])]))
    if (!esGeneral) {
      tabla('Personas', ['Persona', `Puntaje ${year}`, 'Resultado', ...(comparar ? [String(year - 1), 'Diferencia'] : [])],
        a.personas.map((p) => [p.nombre, mostrar(p.final), p.resultado || 'Incompleta', ...(comparar ? [mostrar(p.previo), conSigno(p.dif)] : [])]))
      if (a.comentarios.length) tabla('Lo que escribió el líder', ['Persona', 'Comentarios', 'Resumen cualitativo'], a.comentarios.map((c) => [c.persona, c.comentarios, c.resumen]))
      if (a.pedidos.length) tabla('Lo que dijeron los colaboradores (autoevaluación)', ['Persona', 'Qué quiere mejorar', 'Qué necesita'], a.pedidos.map((p) => [p.persona, p.mejoras, p.necesita]))
    }
    if (y > H - 50) { doc.addPage(); y = 40 }
    doc.setTextColor(100, 116, 130); doc.setFont('helvetica', 'normal'); doc.setFontSize(8)
    doc.text(doc.splitTextToSize(CRITERIO, W - 2 * M), M, y + 6)
  })
  const paginas = doc.getNumberOfPages()
  for (let i = 1; i <= paginas; i++) {
    doc.setPage(i); doc.setFontSize(8); doc.setTextColor(138, 155, 170)
    doc.text(`Página ${i} de ${paginas}`, W - M, H - 18, { align: 'right' })
  }
  doc.save(`Analisis_desempeno_${year}_${secciones[0].archivo.replace(/[^\p{L}\p{N}]+/gu, '_')}.pdf`)
}
