import { supabase } from '../../lib/supabase'
import { safeName } from '../../lib/files'

export const BUCKET = 'recursos'
const MAX_MB = 50

export async function subir(archivo, carpeta) {
  if (archivo.size > MAX_MB * 1024 * 1024) throw new Error(`El archivo supera los ${MAX_MB} MB.`)
  const ruta = `ingresos/${carpeta}/${crypto.randomUUID()}/${safeName(archivo.name)}`
  const { error } = await supabase.storage.from(BUCKET).upload(ruta, archivo, { contentType: archivo.type || undefined })
  if (error) throw new Error(`No se pudo subir el archivo: ${error.message}`)
  return ruta
}
export async function bajar(a) {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(a.file_path, 60, { download: a.file_nombre })
  if (error) alert(`No se pudo descargar: ${error.message}`)
  else window.location.href = data.signedUrl
}
/** Descarga los archivos sin salir de la pantalla, para poder abrir el mail enseguida. */
export async function bajarVarios(archivos) {
  for (const a of archivos) {
    const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(a.file_path, 60)
    const r = error ? null : await fetch(data.signedUrl)
    if (!r?.ok) throw new Error(`No se pudo descargar «${a.file_nombre}». Probá de nuevo.`)
    const url = URL.createObjectURL(await r.blob())
    Object.assign(document.createElement('a'), { href: url, download: a.file_nombre }).click()
    setTimeout(() => URL.revokeObjectURL(url), 60000)
  }
}
