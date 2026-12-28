import { useState } from 'react'
import { supabase } from '../../lib/supabase'
import { Upload, Download, Trash2, Link2, ListChecks, Wand2, Eye, Pencil } from 'lucide-react'
import { fileIcon, formatSize } from '../../lib/files'
import { leerFormulario, seLee } from '../../lib/preguntasDeArchivo'
import HojaFormulario from './HojaFormulario'
import { BUCKET, bajar, subir } from './archivosEnvio'

const input = 'w-full border border-gray-300 rounded-lg px-3 py-2 text-sm font-normal focus:outline-none focus:ring-2 focus:ring-brand-400 bg-white'

export function Archivo({ a, onBorrar, onLeer, leyendo, rearmar }) {
  const { Icon, tone } = a.enlace ? { Icon: Link2, tone: 'bg-brand-50 text-brand-600' } : fileIcon(a.file_nombre)
  return (
    <li className="flex flex-wrap items-center gap-2 text-sm">
      <span className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${tone}`}><Icon className="w-4 h-4" /></span>
      <span className="flex-1 min-w-0 break-words text-ink">{a.file_nombre} <span className="text-xs text-ink-3">{formatSize(a.file_size)}</span></span>
      {a.enlace ? <a href={a.enlace} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-brand-600 hover:underline">Abrir</a>
        : <button type="button" onClick={() => bajar(a)} aria-label={`Descargar ${a.file_nombre}`} title="Descargar" className="text-gray-500 hover:text-brand-600"><Download className="w-4 h-4" /></button>}
      {onBorrar && <button type="button" onClick={onBorrar} aria-label={`Sacar ${a.file_nombre}`} title="Sacar" className="text-gray-400 hover:text-red-500"><Trash2 className="w-4 h-4" /></button>}
      {onLeer && <button type="button" disabled={leyendo} onClick={onLeer} aria-label={`Armar las preguntas con ${a.file_nombre}`} className={`w-full flex items-center justify-center gap-1.5 rounded-lg py-2 font-semibold disabled:opacity-50 ${rearmar ? 'border border-gray-300 text-gray-700 hover:border-brand-400 hover:text-brand-600' : 'bg-brand-600 hover:bg-brand-700 text-white'}`}><Wand2 className="w-4 h-4" />{leyendo ? 'Leyendo...' : rearmar ? 'Volver a armar las preguntas' : 'Armar las preguntas'}</button>}
    </li>
  )
}

/** Lo que se manda en un envío: se carga una sola vez y sirve para todas las personas. */
export default function Plantillas({ enVentana, envio, archivos, formularios, recargar, onArmar, onVer }) {
  const formulario = formularios?.find((f) => f.tipo === envio.id)
  const [subiendo, setSubiendo] = useState(false)
  const [enlace, setEnlace] = useState(null) // null = cerrado
  const [leyendo, setLeyendo] = useState(false)
  const aPreguntas = envio.responde && !!formularios
  // Saca las preguntas del archivo y las muestra para revisar
  const leer = async (nombre, traer) => {
    setLeyendo(true); setError('')
    try { onArmar({ archivo: nombre, ...(await leerFormulario(await traer(), nombre, envio.id)) }) } catch (err) { setError(`No pude sacar las preguntas de «${nombre}». ${err.message}`) }
    setLeyendo(false)
  }
  const leerGuardado = (a) => leer(a.file_nombre, async () => {
    const { data, error: err } = await supabase.storage.from(BUCKET).createSignedUrl(a.file_path, 60)
    const r = err ? null : await fetch(data.signedUrl)
    if (!r?.ok) throw new Error('No se pudo bajar el archivo.')
    return r.arrayBuffer()
  })
  const [error, setError] = useState('')
  const agregar = async (e) => {
    const elegidos = [...e.target.files]
    e.target.value = ''
    if (!elegidos.length) return
    setSubiendo(true); setError('')
    try {
      for (const f of elegidos) {
        const ruta = await subir(f, 'para-enviar')
        const { error: err } = await supabase.from('ingreso_archivos').insert([{ tipo: envio.id, file_path: ruta, file_nombre: f.name, file_size: f.size }])
        if (err) { await supabase.storage.from(BUCKET).remove([ruta]); throw new Error(`No se guardó: ${err.message}`) }
      }
      setSubiendo(false)
      await recargar()
      const f = elegidos.find((x) => seLee(x.name))
      if (f && aPreguntas && !formulario) await leer(f.name, () => f.arrayBuffer())
    } catch (err) { setError(err.message); setSubiendo(false); recargar() }
  }
  const agregarEnlace = async (e) => {
    e.preventDefault()
    let url
    try { url = new URL(enlace.trim()) } catch { url = null }
    if (!url || !['http:', 'https:'].includes(url.protocol)) { setError('Pegá el enlace completo, empezando con https://'); return }
    const { error: err } = await supabase.from('ingreso_archivos').insert([{ tipo: envio.id, enlace: url.href, file_nombre: 'Formulario en línea' }])
    if (err) { setError(`No se guardó: ${err.message}`); return }
    setEnlace(null); setError(''); recargar()
  }
  const borrar = async (a) => {
    if (!confirm(`¿Sacar "${a.file_nombre}"? Se borra para todo el equipo.`)) return
    const { error: err } = await supabase.from('ingreso_archivos').delete().eq('id', a.id)
    if (err) { setError(err.message); return }
    if (a.file_path) await supabase.storage.from(BUCKET).remove([a.file_path])
    recargar()
  }
  const preguntas = formulario?.campos.filter((c) => c.tipo !== 'titulo').length
  const recibe = envio.para === 'lider' ? 'el líder' : 'el colaborador'
  const estado = formulario ? ['bg-green-50 text-green-800', `Listo · ${preguntas} preguntas`]
    : archivos.length ? (aPreguntas && !archivos.some((a) => a.enlace) ? ['bg-yellow-50 text-yellow-900', 'Falta armar las preguntas'] : ['bg-green-50 text-green-800', 'Listo para enviar']) : ['bg-gray-100 text-ink-2', 'Sin cargar']
  const secundario = 'flex items-center justify-center gap-1.5 rounded-lg border border-gray-300 text-gray-700 hover:border-brand-400 hover:text-brand-600 bg-white py-2 px-3 text-sm font-semibold'
  const principal = 'flex items-center justify-center gap-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white py-2 px-3 text-sm font-semibold'
  const listado = archivos.length > 0 && <ul className="space-y-3">{archivos.map((a) => <Archivo key={a.id} a={a} onBorrar={() => borrar(a)} leyendo={leyendo} rearmar={!!formulario} onLeer={aPreguntas && a.file_path && seLee(a.file_nombre) ? () => leerGuardado(a) : undefined} />)}</ul>
  const subirArchivo = (
    <label className={`${archivos.length || formulario ? secundario : principal} cursor-pointer focus-within:ring-2 focus-within:ring-brand-400`}>
      <Upload className="w-4 h-4" />{subiendo ? 'Subiendo...' : leyendo ? 'Leyendo...' : archivos.length ? 'Subir otro archivo' : 'Subir archivo'}
      <input type="file" multiple disabled={subiendo} onChange={agregar} aria-label={`Subir archivo de ${envio.titulo}`} className="sr-only" />
    </label>
  )
  const usarEnlace = envio.responde && (enlace === null
    ? <button onClick={() => setEnlace('')} className={secundario}><Link2 className="w-4 h-4" />Usar un enlace</button>
    : <form onSubmit={agregarEnlace} className="flex gap-2"><input autoFocus value={enlace} maxLength={2000} onChange={(e) => setEnlace(e.target.value)} placeholder="https://..." aria-label={`Enlace de ${envio.titulo}`} className={input} /><button className="bg-brand-600 text-white text-sm font-medium px-3 rounded-lg">Guardar</button></form>)
  return (
    <section className={`flex flex-col gap-4 ${enVentana ? '' : 'bg-white rounded-xl border border-line p-4'}`}>
      <div className={`space-y-1 ${enVentana ? 'hidden' : ''}`}>
        <div className="flex items-start justify-between gap-2"><h3 className="font-bold text-ink">{envio.titulo}</h3><span className={`shrink-0 text-xs font-semibold px-2 py-1 rounded-full ${estado[0]}`}>{estado[1]}</span></div>
        <p className="text-xs text-ink-2">{envio.cuando}</p>
      </div>
      {formulario ? (
        <>
          <div className="relative h-48 rounded-lg border border-line bg-gray-50 overflow-hidden group">
            <div inert aria-hidden="true" className="absolute top-0 left-0 p-5 origin-top-left" style={{ width: '222%', transform: 'scale(.45)' }}>
              <p className="font-bold text-ink text-xl mb-3">{envio.titulo}</p>
              <HojaFormulario campos={formulario.campos} intro={formulario.intro} valores={{}} onChange={() => {}} />
            </div>
            <button onClick={onVer} aria-label={`Ver lo que recibe ${recibe}: ${envio.titulo}`} className="absolute inset-0 flex items-end justify-center pb-3 bg-gradient-to-t from-white via-white/40 to-transparent focus:outline-none focus:ring-2 focus:ring-inset focus:ring-brand-400 rounded-lg">
              <span className="flex items-center gap-1.5 bg-brand-600 group-hover:bg-brand-700 text-white text-sm font-semibold rounded-lg px-4 py-2 shadow"><Eye className="w-4 h-4" />Ver lo que recibe {recibe}</span>
            </button>
          </div>
          {error && <p role="alert" className="text-xs text-red-600">{error}</p>}
          <div className="mt-auto border-t border-line pt-3 space-y-3">
            <button onClick={() => onArmar()} className={`${secundario} w-full`}><Pencil className="w-4 h-4" />Editar las preguntas</button>
            <details>
              <summary className="text-sm font-semibold text-ink-2 cursor-pointer hover:text-brand-600">Archivo original y opciones{archivos.length > 0 && ` (${archivos.length})`}</summary>
              <div className="flex flex-col gap-3 pt-3">{listado}{subirArchivo}{usarEnlace}</div>
            </details>
          </div>
        </>
      ) : (
        <>
          {listado || <p className="text-sm text-ink-2">{aPreguntas ? 'Subí el Word, Excel o PDF y la app arma las preguntas para completarlo acá mismo.' : 'Todavía no hay archivo.'}</p>}
          {error && <p role="alert" className="text-xs text-red-600">{error}</p>}
          {envio.responde && !formularios && <p className="text-xs text-ink-2">Para armar el formulario en la app falta correr formularios_ingreso.sql.</p>}
          <div className="mt-auto border-t border-line pt-3 flex flex-col gap-2">
            {!archivos.length && subirArchivo}
            {archivos.length > 0 && !enVentana && <button type="button" onClick={onVer} className={secundario}><Eye className="w-4 h-4" />Ver el mail que recibe</button>}
            {(archivos.length > 0 || envio.responde) && <details>
              <summary className="text-sm font-semibold text-ink-2 cursor-pointer hover:text-brand-600">Otras opciones</summary>
              <div className="flex flex-col gap-2 pt-3">
                {archivos.length > 0 && subirArchivo}
                {aPreguntas && <button type="button" onClick={() => onArmar()} className={secundario}><ListChecks className="w-4 h-4" />Escribir las preguntas a mano</button>}
                {usarEnlace}
              </div>
            </details>}
          </div>
        </>
      )}
    </section>
  )
}
