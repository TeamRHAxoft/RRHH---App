// Cálculos y descargas del Reporte de Evaluación de Desempeño.

export const ESTADOS = [
  { clave: 'COMPLETO', etiqueta: 'Completo', color: '#0aac23' },
  { clave: 'EN PROCESO', etiqueta: 'En proceso', color: '#fbb315' },
  { clave: 'RECLAMADO', etiqueta: 'Reclamado', color: '#dc3c3d' },
  { clave: 'SIN', etiqueta: 'Sin estado', color: '#c7ced6' },
]
export const COLOR_AVANCE = '#1FA3DF'

const num = (v) => (typeof v === 'number' && !Number.isNaN(v) ? v : null)

/**
 * Resume las filas de un año. El % de avance se calcula solo con los equipos que
 * tienen cargados el total y los completos (igual que la columna "Faltan" de la grilla).
 */
export function resumir(filas, areasOrden = []) {
  const areas = [...areasOrden, ...new Set(filas.map((f) => f.area).filter((a) => a && !areasOrden.includes(a)))]
  const porArea = areas.map((area) => {
    const delArea = filas.filter((f) => f.area === area)
    const conTotal = delArea.filter((f) => num(f.total_equipo) != null && num(f.total_completo) != null)
    const total = conTotal.reduce((s, f) => s + f.total_equipo, 0)
    const completo = conTotal.reduce((s, f) => s + f.total_completo, 0)
    const estados = Object.fromEntries(ESTADOS.map((e) => [e.clave, 0]))
    delArea.forEach((f) => { estados[ESTADOS.some((e) => e.clave === f.estado) ? f.estado : 'SIN']++ })
    return {
      area,
      equipos: delArea.length,
      equiposConTotal: conTotal.length,
      total,
      completo,
      faltan: conTotal.reduce((s, f) => s + Math.max(f.total_equipo - f.total_completo, 0), 0),
      enProceso: delArea.reduce((s, f) => s + (num(f.total_en_proceso) ?? 0), 0),
      reclamado: delArea.reduce((s, f) => s + (num(f.total_reclamado) ?? 0), 0),
      pct: total > 0 ? Math.round((Math.min(completo, total) / total) * 100) : null,
      estados,
    }
  })
  const suma = (k) => porArea.reduce((s, a) => s + a[k], 0)
  const total = suma('total')
  const completo = suma('completo')
  const pendientes = filas
    .filter((f) => f.estado !== 'COMPLETO')
    .map((f) => ({
      area: f.area,
      equipo: f.nombre_mando_medio || '—',
      estado: ESTADOS.find((e) => e.clave === f.estado)?.etiqueta || 'Sin estado',
      faltan: num(f.total_equipo) != null && num(f.total_completo) != null ? Math.max(f.total_equipo - f.total_completo, 0) : null,
      evaluaciones_subidas: f.evaluaciones_subidas,
      feedback_colaboradores: f.feedback_colaboradores,
      evaluacion_faltante: f.evaluacion_faltante || '',
    }))
    .sort((a, b) => areas.indexOf(a.area) - areas.indexOf(b.area))
  return {
    porArea: porArea.filter((a) => a.equipos > 0),
    equipos: filas.length,
    equiposCompletos: filas.filter((f) => f.estado === 'COMPLETO').length,
    total,
    completo,
    faltan: suma('faltan'),
    enProceso: suma('enProceso'),
    reclamado: suma('reclamado'),
    pct: total > 0 ? Math.round((Math.min(completo, total) / total) * 100) : null,
    pendientes,
  }
}

/** % de avance por año, para comparar. */
export function porAnio(filasTodas) {
  const anios = [...new Set(filasTodas.map((f) => f.year))].sort()
  return anios.map((year) => {
    const r = resumir(filasTodas.filter((f) => f.year === year))
    return { year: String(year), pct: r.pct, total: r.total, completo: r.completo, equipos: r.equipos }
  })
}

// ---------------------------------------------------------------- descargas

const siNo = (v) => (v === true ? 'Sí' : v === false ? 'No' : '—')
const hexARgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))

export async function bajarExcel(year, r, anios) {
  const { exportExcel } = await import('./exporters')
  await exportExcel({
    fileName: `Reporte de desempeno ${year}`,
    sheets: [
      {
        name: 'Por área',
        kpis: [
          { label: 'Colaboradores a evaluar', value: r.total },
          { label: 'Evaluaciones completas', value: r.completo },
          { label: 'Avance', value: r.pct == null ? '—' : `${r.pct}%` },
          { label: 'Faltan', value: r.faltan },
        ],
        columns: [
          { key: 'area', header: 'Área' }, { key: 'equipos', header: 'Equipos' }, { key: 'total', header: 'Colaboradores' },
          { key: 'completo', header: 'Completas' }, { key: 'faltan', header: 'Faltan' }, { key: 'pctTxt', header: 'Avance' },
          { key: 'enProceso', header: 'En proceso' }, { key: 'reclamado', header: 'Reclamadas' },
          ...ESTADOS.map((e) => ({ key: `est_${e.clave}`, header: `Equipos: ${e.etiqueta}` })),
        ],
        rows: r.porArea.map((a) => ({
          ...a, pctTxt: a.pct == null ? '—' : `${a.pct}%`,
          ...Object.fromEntries(ESTADOS.map((e) => [`est_${e.clave}`, a.estados[e.clave]])),
        })),
      },
      {
        name: 'Falta terminar',
        columns: [
          { key: 'area', header: 'Área' }, { key: 'equipo', header: 'Equipo' }, { key: 'estado', header: 'Estado' },
          { key: 'faltan', header: 'Faltan' }, { key: 'subidas', header: 'Eval. subidas' }, { key: 'feedback', header: 'Feedback' },
          { key: 'evaluacion_faltante', header: 'Eval. faltante' },
        ],
        rows: r.pendientes.map((p) => ({ ...p, subidas: siNo(p.evaluaciones_subidas), feedback: siNo(p.feedback_colaboradores) })),
      },
      {
        name: 'Comparación por año',
        columns: [{ key: 'year', header: 'Año' }, { key: 'equipos', header: 'Equipos' }, { key: 'total', header: 'Colaboradores' }, { key: 'completo', header: 'Completas' }, { key: 'pctTxt', header: 'Avance' }],
        rows: anios.map((a) => ({ ...a, pctTxt: a.pct == null ? '—' : `${a.pct}%` })),
      },
    ],
  })
}

/** PDF para presentar: números clave, gráficos y lo que falta. */
export async function bajarPdf(year, r, anios) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' })
  const W = doc.internal.pageSize.getWidth()
  const H = doc.internal.pageSize.getHeight()
  const M = 40
  const TINTA = [26, 39, 51]
  const GRIS = [100, 116, 130]
  const LINEA = [212, 226, 239]

  // Encabezado como la barra de la app
  doc.setFillColor(0, 0, 0)
  doc.rect(0, 0, W, 44, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold'); doc.setFontSize(12)
  doc.text('TeamRH · Axoft Recursos Humanos', M, 27)
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9)
  doc.text(new Date().toLocaleDateString('es-AR'), W - M, 27, { align: 'right' })

  let y = 80
  doc.setTextColor(...hexARgb(COLOR_AVANCE))
  doc.setFont('helvetica', 'bold'); doc.setFontSize(20)
  doc.text(`Evaluación de Desempeño ${year}`, M, y)
  doc.setDrawColor(...hexARgb(COLOR_AVANCE)); doc.setLineWidth(1.5)
  doc.line(M, y + 9, W - M, y + 9)
  y += 34

  // Números clave
  const kpis = [
    ['Avance', r.pct == null ? '—' : `${r.pct}%`, `${r.completo} de ${r.total} evaluaciones`],
    ['Faltan', String(r.faltan), 'evaluaciones'],
    ['En proceso', String(r.enProceso), 'evaluaciones'],
    ['Reclamadas', String(r.reclamado), 'evaluaciones'],
  ]
  const kw = (W - 2 * M - 3 * 10) / 4
  kpis.forEach(([titulo, valor, nota], i) => {
    const x = M + i * (kw + 10)
    doc.setDrawColor(...LINEA); doc.setLineWidth(0.8)
    doc.roundedRect(x, y, kw, 62, 6, 6, 'S')
    doc.setTextColor(...GRIS); doc.setFont('helvetica', 'normal'); doc.setFontSize(9)
    doc.text(titulo, x + 10, y + 16)
    doc.setTextColor(...TINTA); doc.setFont('helvetica', 'bold'); doc.setFontSize(20)
    doc.text(valor, x + 10, y + 40)
    doc.setTextColor(...GRIS); doc.setFont('helvetica', 'normal'); doc.setFontSize(8)
    doc.text(nota, x + 10, y + 54)
  })
  y += 86

  const subtitulo = (t, nota) => {
    if (y > H - 140) { doc.addPage(); y = 50 }
    doc.setTextColor(...TINTA); doc.setFont('helvetica', 'bold'); doc.setFontSize(13)
    doc.text(t, M, y)
    if (nota) { doc.setTextColor(...GRIS); doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.text(nota, M, y + 12) }
    y += nota ? 26 : 16
  }

  // Avance por área: barras horizontales de %
  subtitulo('Avance por área', 'Evaluaciones completas sobre el total del equipo (solo equipos con el total cargado).')
  const etiquetaW = 110
  const barraW = W - 2 * M - etiquetaW - 90
  r.porArea.forEach((a) => {
    if (y > H - 60) { doc.addPage(); y = 50 }
    doc.setTextColor(...TINTA); doc.setFont('helvetica', 'normal'); doc.setFontSize(9)
    doc.text(a.area, M, y + 9)
    doc.setFillColor(238, 242, 246)
    doc.roundedRect(M + etiquetaW, y, barraW, 12, 3, 3, 'F')
    if (a.pct) {
      doc.setFillColor(...hexARgb(COLOR_AVANCE))
      doc.roundedRect(M + etiquetaW, y, Math.max((barraW * a.pct) / 100, 4), 12, 3, 3, 'F')
    }
    doc.setTextColor(...TINTA)
    doc.text(a.pct == null ? 'sin datos' : `${a.pct}%  (${a.completo} de ${a.total})`, M + etiquetaW + barraW + 8, y + 9)
    y += 20
  })
  y += 14

  // Estado de los equipos: barra segmentada por área
  subtitulo('Estado de los equipos por área', 'Cantidad de equipos en cada estado.')
  let lx = M
  ESTADOS.forEach((e) => {
    doc.setFillColor(...hexARgb(e.color)); doc.rect(lx, y - 7, 9, 9, 'F')
    doc.setTextColor(...TINTA); doc.setFontSize(8.5); doc.text(e.etiqueta, lx + 13, y + 1)
    lx += doc.getTextWidth(e.etiqueta) + 30
  })
  y += 14
  const maxEquipos = Math.max(...r.porArea.map((a) => a.equipos), 1)
  r.porArea.forEach((a) => {
    if (y > H - 60) { doc.addPage(); y = 50 }
    doc.setTextColor(...TINTA); doc.setFontSize(9)
    doc.text(a.area, M, y + 9)
    let x = M + etiquetaW
    ESTADOS.forEach((e) => {
      const n = a.estados[e.clave]
      if (!n) return
      const w = (barraW * n) / maxEquipos
      doc.setFillColor(...hexARgb(e.color))
      doc.rect(x, y, Math.max(w - 2, 1), 12, 'F')
      if (w > 16) { doc.setTextColor(...(e.clave === 'EN PROCESO' || e.clave === 'SIN' ? TINTA : [255, 255, 255])); doc.setFontSize(8); doc.text(String(n), x + w / 2 - 1, y + 9, { align: 'center' }) }
      x += w
    })
    doc.setTextColor(...TINTA); doc.setFontSize(9)
    doc.text(`${a.equipos} equipos`, M + etiquetaW + barraW + 8, y + 9)
    y += 20
  })
  y += 14

  // Comparación entre años
  subtitulo('Comparación entre años', anios.length < 2 ? 'Cuando haya datos de otro año, la comparación aparece acá.' : '% de avance de cada año.')
  if (anios.length >= 2) {
    anios.forEach((a) => {
      if (y > H - 60) { doc.addPage(); y = 50 }
      doc.setTextColor(...TINTA); doc.setFontSize(9); doc.text(a.year, M, y + 9)
      doc.setFillColor(238, 242, 246); doc.roundedRect(M + etiquetaW, y, barraW, 12, 3, 3, 'F')
      if (a.pct) { doc.setFillColor(...hexARgb(COLOR_AVANCE)); doc.roundedRect(M + etiquetaW, y, Math.max((barraW * a.pct) / 100, 4), 12, 3, 3, 'F') }
      doc.text(a.pct == null ? 'sin datos' : `${a.pct}%`, M + etiquetaW + barraW + 8, y + 9)
      y += 20
    })
  }
  y += 14

  // Lo que falta
  subtitulo('Equipos que faltan terminar', `${r.pendientes.length} de ${r.equipos} equipos todavía no están completos.`)
  autoTable(doc, {
    startY: y,
    margin: { left: M, right: M },
    head: [['Área', 'Equipo', 'Estado', 'Faltan', 'Eval. subidas', 'Feedback', 'Eval. faltante']],
    body: r.pendientes.length
      ? r.pendientes.map((p) => [p.area, p.equipo, p.estado, p.faltan ?? '—', siNo(p.evaluaciones_subidas), siNo(p.feedback_colaboradores), p.evaluacion_faltante])
      : [[{ content: 'Todos los equipos están completos.', colSpan: 7 }]],
    styles: { fontSize: 8, cellPadding: 4, textColor: TINTA, lineColor: LINEA, lineWidth: 0.5 },
    headStyles: { fillColor: hexARgb(COLOR_AVANCE), textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [247, 250, 252] },
  })

  const paginas = doc.getNumberOfPages()
  for (let i = 1; i <= paginas; i++) {
    doc.setPage(i)
    doc.setFontSize(8); doc.setTextColor(138, 155, 170)
    doc.text(`Página ${i} de ${paginas}`, W - M, H - 18, { align: 'right' })
  }
  doc.save(`Reporte_de_desempeno_${year}.pdf`)
}
