// Lee el texto de un Word viejo (.doc, 97 a 2003) en el navegador. Nada se manda afuera.
// Es un archivo con "carpetas" adentro (formato OLE): el texto está en WordDocument, en pedazos que indica la tabla.

const LIBRE = 0xfffffffa // de acá para arriba son marcas, no sectores
const falla = () => new Error('No se pudo leer el archivo. Abrilo en Word y guardalo como .docx.')

function abrirOle(buffer) {
  const v = new DataView(buffer), bytes = new Uint8Array(buffer)
  if (v.byteLength < 512 || v.getUint32(0) !== 0xd0cf11e0) throw falla()
  const tam = 1 << v.getUint16(30, true), chico = 1 << v.getUint16(32, true), corte = v.getUint32(56, true)
  const por = tam / 4
  const donde = (s) => (s + 1) * tam
  const entrada = (s, i) => v.getUint32(donde(s) + i * 4, true)
  // Qué sectores tienen la tabla de sectores
  const deFat = []
  for (let i = 0; i < 109; i++) deFat.push(v.getUint32(76 + i * 4, true))
  for (let s = v.getUint32(68, true), n = 0; s < LIBRE && n < 1000; n++) {
    for (let i = 0; i < por - 1; i++) deFat.push(entrada(s, i))
    s = entrada(s, por - 1)
  }
  const fat = deFat.filter((s) => s < LIBRE).flatMap((s) => Array.from({ length: por }, (_, i) => entrada(s, i)))
  const juntar = (inicio, tabla, paso, origen) => {
    const partes = [], vistos = new Set()
    for (let s = inicio; s < LIBRE; s = tabla[s]) {
      if (s === undefined || vistos.has(s)) throw falla()
      vistos.add(s); partes.push(origen(s, paso))
    }
    const r = new Uint8Array(partes.length * paso)
    partes.forEach((p, i) => r.set(p, i * paso))
    return r
  }
  const leer = (inicio) => juntar(inicio, fat, tam, (s, n) => bytes.subarray(donde(s), donde(s) + n))
  const dir = leer(v.getUint32(48, true)), vd = new DataView(dir.buffer)
  const items = {}
  let raiz
  for (let p = 0; p + 128 <= dir.length; p += 128) {
    const largo = vd.getUint16(p + 64, true)
    if (!largo) continue
    const nombre = new TextDecoder('utf-16le').decode(dir.subarray(p, p + largo - 2))
    const item = { inicio: vd.getUint32(p + 116, true), largo: vd.getUint32(p + 120, true) }
    if (dir[p + 66] === 5) raiz = item
    else if (dir[p + 66] === 2) items[nombre] ||= item
  }
  let mini
  return (nombre) => {
    const it = items[nombre]
    if (!it) throw falla()
    if (it.largo >= corte) return leer(it.inicio).subarray(0, it.largo)
    if (!mini) {
      const f = new DataView(v.getUint32(60, true) < LIBRE ? leer(v.getUint32(60, true)).buffer : new ArrayBuffer(0))
      mini = { fat: Array.from({ length: f.byteLength / 4 }, (_, i) => f.getUint32(i * 4, true)), datos: leer(raiz.inicio) }
    }
    return juntar(it.inicio, mini.fat, chico, (s, n) => mini.datos.subarray(s * n, (s + 1) * n)).subarray(0, it.largo)
  }
}

/** Los lugares del archivo donde termina una fila de tabla (el texto solo no lo distingue de una celda vacía). */
function finesDeFila(doc, v, t) {
  const fines = []
  const p = v.getUint32(258, true), n = (v.getUint32(262, true) - 4) / 8
  for (let i = 0; i < n; i++) {
    const pag = (t.getUint32(p + (n + 1) * 4 + i * 4, true) & 0x3fffff) * 512
    if (pag + 512 > doc.length) continue
    const cuantos = doc[pag + 511]
    for (let k = 0; k < cuantos; k++) {
      const o = doc[pag + (cuantos + 1) * 4 + k * 13] * 2
      if (!o) continue
      const props = doc[pag + o] ? doc.subarray(pag + o + 3, pag + o + doc[pag + o] * 2) : doc.subarray(pag + o + 4, pag + o + 2 + doc[pag + o + 1] * 2)
      if (props.some((b, j) => b === 0x17 && props[j + 1] === 0x24 && props[j + 2] === 1)) fines.push([v.getUint32(pag + k * 4, true), v.getUint32(pag + (k + 1) * 4, true)])
    }
  }
  return fines
}

/** El texto tal cual, con las marcas de Word: \x07 cierra cada celda, \r cada párrafo y \x06 cada fila de una tabla. */
export function textoCrudoDeDoc(buffer) {
  const abrir = abrirOle(buffer)
  const doc = abrir('WordDocument'), v = new DataView(doc.buffer, doc.byteOffset, doc.byteLength)
  if (v.getUint16(0, true) !== 0xa5ec) throw falla()
  const marcas = v.getUint16(10, true)
  if (marcas & 0x100) throw new Error('El archivo tiene contraseña. Guardalo sin contraseña y probá de nuevo.')
  const tabla = abrir(marcas & 0x200 ? '1Table' : '0Table'), t = new DataView(tabla.buffer, tabla.byteOffset, tabla.byteLength)
  const cuerpo = v.getUint32(76, true) // letras del cuerpo, sin encabezados ni notas
  let p = v.getUint32(418, true)
  const fin = p + v.getUint32(422, true)
  while (p < fin && tabla[p] === 1) p += 3 + t.getUint16(p + 1, true)
  if (p >= fin || tabla[p] !== 2) throw falla()
  const largo = t.getUint32(p + 1, true), n = (largo - 4) / 12, base = p + 5
  const ansi = new TextDecoder('windows-1252'), uni = new TextDecoder('utf-16le')
  const fines = finesDeFila(doc, v, t)
  let texto = ''
  for (let i = 0; i < n; i++) {
    const letras = t.getUint32(base + (i + 1) * 4, true) - t.getUint32(base + i * 4, true)
    const fc = t.getUint32(base + (n + 1) * 4 + i * 8 + 2, true)
    const ini = fc & 0x40000000 ? (fc & 0x3fffffff) / 2 : fc & 0x3fffffff
    const ancho = fc & 0x40000000 ? 1 : 2
    const pedazo = (ancho === 1 ? ansi : uni).decode(doc.subarray(ini, ini + letras * ancho))
    // eslint-disable-next-line no-control-regex
    texto += pedazo.replace(/\x07/g, (m, k) => (fines.some(([a, b]) => ini + k * ancho >= a && ini + k * ancho < b) ? '\x06' : m))
  }
  return texto.slice(0, cuerpo)
}
