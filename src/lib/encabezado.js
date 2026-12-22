// Encabezado de todo lo que se descarga: franja negra como la barra de la app, con el logo de Tango a la izquierda.
export const ARRIBA = 62 // dónde empieza el contenido en las hojas que siguen, para no quedar debajo de la franja

let logo // se baja una sola vez
export function leerLogo() {
  logo ||= fetch('/logo-tango-blanco.png').then((r) => { if (!r.ok) throw new Error('sin logo'); return r.blob() })
    .then((b) => new Promise((ok, mal) => { const l = new FileReader(); l.onload = () => ok(l.result); l.onerror = mal; l.readAsDataURL(b) }))
    .catch(() => { logo = null; return null })
  return logo
}

/** Se llama al final, justo antes de guardar: lo pone en todas las hojas del PDF. */
export async function encabezar(doc, margen = 40) {
  const imagen = await leerLogo()
  const W = doc.internal.pageSize.getWidth()
  for (let i = 1; i <= doc.getNumberOfPages(); i++) {
    doc.setPage(i)
    doc.setFillColor(0, 0, 0); doc.rect(0, 0, W, 44, 'F')
    doc.setTextColor(255, 255, 255)
    if (imagen) doc.addImage(imagen, 'PNG', margen, 15, 140, 14, 'logo-tango')
    else { doc.setFont('helvetica', 'bold'); doc.setFontSize(14); doc.text('TANGO', margen, 27) }
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9)
    doc.text(`Recursos Humanos · ${new Date().toLocaleDateString('es-AR')}`, W - margen, 27, { align: 'right' })
  }
}

/** Primera fila de una hoja de Excel. Devuelve cuántas filas ocupa. */
export async function encabezarHoja(wb, ws, columnas) {
  const imagen = await leerLogo()
  const fila = ws.addRow([])
  fila.height = 32
  for (let c = 1; c <= Math.max(columnas, 5); c++) fila.getCell(c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF000000' } }
  if (imagen) ws.addImage(wb.addImage({ base64: imagen, extension: 'png' }), { tl: { col: 0.15, row: 0.28 }, ext: { width: 190, height: 19 }, editAs: 'absolute' })
  else { fila.getCell(1).value = 'TANGO'; fila.getCell(1).font = { bold: true, size: 14, color: { argb: 'FFFFFFFF' } } }
  return 1
}
