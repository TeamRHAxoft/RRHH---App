// Descargas en Excel y PDF para cualquier listado de la app.
// Las librerías se cargan solo cuando alguien descarga, así la app no se hace más pesada.

const BRAND = '1FA3DF'
const BRAND_RGB = [31, 163, 223]
const INK_RGB = [26, 39, 51]

const HIDDEN_KEYS = new Set(['id', 'created_at', 'updated_at', 'user_id', 'orden'])

// Convierte "fecha_estimada_ingreso" en "Fecha estimada ingreso"
function prettify(key) {
  const s = key.replace(/_/g, ' ').trim()
  return s.charAt(0).toUpperCase() + s.slice(1)
}

function formatValue(v) {
  if (v === null || v === undefined || v === '') return ''
  if (v === true) return 'Sí'
  if (v === false) return 'No'
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) {
    const [y, m, d] = v.split('-')
    return `${d}/${m}/${y}`
  }
  if (Array.isArray(v)) return v.join(', ')
  if (typeof v === 'object') return JSON.stringify(v)
  return v
}

/**
 * Arma columnas a partir de las filas. `labels` permite elegir columnas y nombres:
 * { nombre_apellido: 'Nombre y apellido', area: 'Área' }. Sin labels usa todas las columnas.
 */
export function columnsFrom(rows, labels) {
  if (labels) return Object.entries(labels).map(([key, header]) => ({ key, header }))
  const keys = []
  rows.forEach((r) => Object.keys(r).forEach((k) => {
    if (!HIDDEN_KEYS.has(k) && !keys.includes(k)) keys.push(k)
  }))
  return keys.map((key) => ({ key, header: prettify(key) }))
}

function safeFileName(name) {
  return name.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9 _-]+/g, '').trim().replace(/\s+/g, '_')
}

function triggerDownload(blob, fileName) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/**
 * sheets: [{ name, columns: [{key, header}], rows: [...], kpis?: [{label, value}] }]
 */
export async function exportExcel({ fileName, sheets }) {
  const { default: ExcelJS } = await import('exceljs')
  const wb = new ExcelJS.Workbook()
  wb.creator = 'TeamRH – Axoft'
  wb.created = new Date()

  sheets.forEach(({ name, columns, rows, kpis }) => {
    const ws = wb.addWorksheet(name.slice(0, 31).replace(/[\\/?*[\]:]/g, ''))
    let startRow = 1
    if (kpis?.length) {
      kpis.forEach(({ label, value }) => {
        const r = ws.addRow([label, value])
        r.getCell(1).font = { bold: true }
      })
      ws.addRow([])
      startRow = kpis.length + 2
    }
    const header = ws.addRow(columns.map((c) => c.header))
    header.eachCell((cell) => {
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' } }
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${BRAND}` } }
      cell.alignment = { vertical: 'middle', wrapText: true }
    })
    rows.forEach((row) => ws.addRow(columns.map((c) => formatValue(row[c.key]))))
    columns.forEach((c, i) => {
      const longest = Math.max(c.header.length, ...rows.map((r) => String(formatValue(r[c.key]) ?? '').length))
      ws.getColumn(i + 1).width = Math.min(Math.max(longest + 2, 10), 50)
    })
    if (columns.length) {
      ws.autoFilter = { from: { row: startRow, column: 1 }, to: { row: startRow, column: columns.length } }
      ws.views = [{ state: 'frozen', ySplit: startRow }]
    }
  })

  const buffer = await wb.xlsx.writeBuffer()
  triggerDownload(new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `${safeFileName(fileName)}.xlsx`)
}

/**
 * sections: [{ title, kpis?: [{label, value}], columns, rows }]
 */
export async function exportPdf({ fileName, title, subtitle, sections }) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
  const wide = sections.some((s) => s.columns.length > 6)
  const doc = new jsPDF({ orientation: wide ? 'landscape' : 'portrait', unit: 'pt', format: 'a4' })
  const pageW = doc.internal.pageSize.getWidth()
  const margin = 36

  // Encabezado: franja negra como la barra de la app
  doc.setFillColor(0, 0, 0)
  doc.rect(0, 0, pageW, 44, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(12)
  doc.text('TeamRH · Axoft Recursos Humanos', margin, 27)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.text(new Date().toLocaleDateString('es-AR'), pageW - margin, 27, { align: 'right' })

  let y = 76
  doc.setTextColor(...BRAND_RGB)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(18)
  doc.text(title, margin, y)
  doc.setDrawColor(...BRAND_RGB)
  doc.setLineWidth(1.5)
  doc.line(margin, y + 8, pageW - margin, y + 8)
  y += 26
  if (subtitle) {
    doc.setTextColor(...INK_RGB)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(10)
    doc.text(subtitle, margin, y)
    y += 18
  }

  sections.forEach(({ title: sectionTitle, kpis, columns, rows }) => {
    if (y > doc.internal.pageSize.getHeight() - 100) { doc.addPage(); y = 50 }
    if (sectionTitle) {
      doc.setTextColor(...INK_RGB)
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(12)
      doc.text(sectionTitle, margin, y)
      y += 14
    }
    if (kpis?.length) {
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(10)
      kpis.forEach(({ label, value }) => {
        doc.setTextColor(74, 92, 106)
        doc.text(`${label}:`, margin, y)
        doc.setTextColor(...INK_RGB)
        doc.setFont('helvetica', 'bold')
        doc.text(String(value), margin + 190, y)
        doc.setFont('helvetica', 'normal')
        y += 14
      })
      y += 4
    }
    if (columns.length) {
      autoTable(doc, {
        startY: y,
        margin: { left: margin, right: margin },
        head: [columns.map((c) => c.header)],
        body: rows.length ? rows.map((r) => columns.map((c) => String(formatValue(r[c.key]) ?? ''))) : [[{ content: 'Sin datos', colSpan: columns.length }]],
        styles: { fontSize: 8, cellPadding: 4, textColor: INK_RGB, lineColor: [212, 226, 239], lineWidth: 0.5 },
        headStyles: { fillColor: BRAND_RGB, textColor: 255, fontStyle: 'bold' },
        alternateRowStyles: { fillColor: [247, 250, 252] },
      })
      y = doc.lastAutoTable.finalY + 24
    }
  })

  const pages = doc.getNumberOfPages()
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i)
    doc.setFontSize(8)
    doc.setTextColor(138, 155, 170)
    doc.text(`Página ${i} de ${pages}`, pageW - margin, doc.internal.pageSize.getHeight() - 18, { align: 'right' })
  }

  doc.save(`${safeFileName(fileName)}.pdf`)
}
