// Lee un CV (PDF o Word .docx) en el navegador y saca mail, teléfono, LinkedIn y nombre.
// Nada se manda afuera: todo pasa en la compu de quien lo sube.

export async function cargarPdfjs() {
  const pdfjs = await import('pdfjs-dist')
  const { default: workerUrl } = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl
  return pdfjs
}

async function textoDePdf(file) {
  const pdfjs = await cargarPdfjs()
  const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise
  const paginas = []
  for (let i = 1; i <= Math.min(pdf.numPages, 5); i++) {
    const { items } = await (await pdf.getPage(i)).getTextContent()
    paginas.push(items.map((it) => it.str + (it.hasEOL ? '\n' : ' ')).join(''))
  }
  return paginas.join('\n')
}

async function textoDeDocx(file) {
  const { default: JSZip } = await import('jszip')
  const zip = await JSZip.loadAsync(await file.arrayBuffer())
  const xml = await zip.file('word/document.xml')?.async('string')
  if (!xml) return ''
  return xml
    .replace(/<w:tab\/>/g, ' ')
    .replace(/<\/w:p>|<w:br\/>/g, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
}

export async function textoDelCv(file) {
  const nombre = file.name.toLowerCase()
  if (file.type === 'application/pdf' || nombre.endsWith('.pdf')) return textoDePdf(file)
  if (nombre.endsWith('.docx')) return textoDeDocx(file)
  return '' // .doc viejo o imagen: no se puede leer el texto
}

const NO_ES_NOMBRE = /(curr[ií]cul|vitae|\bcv\b|datos|perfil|resumen|experiencia|educaci[oó]n|contacto|objetivo|tel[eé]fono|direcci[oó]n|email|mail|linkedin|nacionalidad|fecha|sobre m[ií])/i
const capitalizar = (s) => s.toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase())

export function datosDelCv(texto) {
  const t = texto.replace(/\u00a0/g, ' ')
  const datos = {}

  const mail = t.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/)
  if (mail) datos.email = mail[0].replace(/\.$/, '')

  const li = t.match(/(?:https?:\/\/)?(?:[a-z]{2,3}\.)?linkedin\.com\/in\/[A-Za-z0-9\-_%]+/i)
  if (li) datos.linkedin = li[0].startsWith('http') ? li[0] : `https://${li[0].replace(/^(?![a-z]{2,3}\.linkedin)/i, 'www.')}`

  // Teléfono: primero uno cerca de "tel / cel / whatsapp", si no el primer número largo
  const candidatos = [...t.matchAll(/(\+?\d[\d\s().-]{6,}\d)/g)]
    .map((m) => ({ txt: m[1].trim(), i: m.index, dig: m[1].replace(/\D/g, '') }))
    .filter((c) => c.dig.length >= 8 && c.dig.length <= 15 && !/^\d{4}\s*[-–]\s*\d{4}$/.test(c.txt) && !/^\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}$/.test(c.txt))
  const cerca = candidatos.find((c) => /(tel|cel|m[oó]vil|whats|phone|contacto)/i.test(t.slice(Math.max(0, c.i - 25), c.i)))
  const tel = cerca || candidatos[0]
  if (tel) datos.telefono = tel.txt.replace(/\s+/g, ' ')

  // Nombre: una de las primeras líneas, de 2 a 4 palabras, solo letras
  const lineas = t.split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 10)
  const linea = lineas.find((l) => {
    const palabras = l.split(/\s+/)
    return palabras.length >= 2 && palabras.length <= 4 && /^[\p{L}][\p{L}\s.'-]+$/u.test(l) && !NO_ES_NOMBRE.test(l)
  })
  if (linea) datos.name = linea === linea.toUpperCase() ? capitalizar(linea) : linea

  return datos
}
