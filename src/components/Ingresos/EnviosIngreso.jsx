import { Fragment, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { Upload, Download, Trash2, X, Mail, Check, Clock, AlertTriangle, Send, Minus, Link2, ListChecks, ClipboardCheck, FileText, Wand2, Eye, Pencil } from 'lucide-react'
import { fileIcon, formatSize, safeName } from '../../lib/files'
import { autocompletar, bajarPdfFormulario } from '../../lib/formularios'
import { leerFormulario, seLee } from '../../lib/preguntasDeArchivo'
import ArmarFormulario from './ArmarFormulario'
import CompletarFormulario from './CompletarFormulario'
import HojaFormulario from './HojaFormulario'
import VistaPrevia from './VistaPrevia'
import OnboardingIngreso from './OnboardingIngreso'
import { Barra } from '../Onboarding/MiAvance'
import { avanceDe } from '../../lib/estructuraOnboarding'
import { ENVIOS, aplica, situacion, datosDe, registroDe, situacionOnboarding, enlaceMail, hoy, fecha } from '../../lib/enviosIngreso'

const BUCKET = 'recursos'
const MAX_MB = 50
const input = 'w-full border border-gray-300 rounded-lg px-3 py-2 text-sm font-normal focus:outline-none focus:ring-2 focus:ring-brand-400 bg-white'
const ESTILO = {
  listo: ['bg-green-50 text-green-800 border-green-200', Check],
  enviado: ['bg-blue-50 text-blue-800 border-blue-200', Clock],
  enviar: ['bg-yellow-50 text-yellow-900 border-yellow-300', Send],
  vencido: ['bg-red-50 text-red-800 border-red-300', AlertTriangle],
  espera: ['bg-white text-ink-2 border-line', Clock],
  nada: ['bg-white text-ink-3 border-line', Minus],
}
const BOTON = 'flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-semibold'

async function subir(archivo, carpeta) {
  if (archivo.size > MAX_MB * 1024 * 1024) throw new Error(`El archivo supera los ${MAX_MB} MB.`)
  const ruta = `ingresos/${carpeta}/${crypto.randomUUID()}/${safeName(archivo.name)}`
  const { error } = await supabase.storage.from(BUCKET).upload(ruta, archivo, { contentType: archivo.type || undefined })
  if (error) throw new Error(`No se pudo subir el archivo: ${error.message}`)
  return ruta
}
async function bajar(a) {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(a.file_path, 60, { download: a.file_nombre })
  if (error) alert(`No se pudo descargar: ${error.message}`)
  else window.location.href = data.signedUrl
}

function Archivo({ a, onBorrar, onLeer, leyendo, rearmar }) {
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

function Plantillas({ envio, archivos, formularios, recargar, onArmar, onVer }) {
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
  const listado = archivos.length > 0 && <ul className="space-y-3">{archivos.map((a) => <Archivo key={a.id} a={a} onBorrar={() => borrar(a)} leyendo={leyendo} rearmar={!!formulario} onLeer={aPreguntas && a.file_path && seLee(a.file_nombre) ? () => leerGuardado(a) : undefined} />)}</ul>
  const subirArchivo = (
    <label className={`${secundario} cursor-pointer focus-within:ring-2 focus-within:ring-brand-400`}>
      <Upload className="w-4 h-4" />{subiendo ? 'Subiendo...' : leyendo ? 'Leyendo...' : archivos.length ? 'Subir otro archivo' : 'Subir archivo'}
      <input type="file" multiple disabled={subiendo} onChange={agregar} aria-label={`Subir archivo de ${envio.titulo}`} className="sr-only" />
    </label>
  )
  const usarEnlace = envio.responde && (enlace === null
    ? <button onClick={() => setEnlace('')} className={secundario}><Link2 className="w-4 h-4" />Usar un enlace</button>
    : <form onSubmit={agregarEnlace} className="flex gap-2"><input autoFocus value={enlace} maxLength={2000} onChange={(e) => setEnlace(e.target.value)} placeholder="https://..." aria-label={`Enlace de ${envio.titulo}`} className={input} /><button className="bg-brand-600 text-white text-sm font-medium px-3 rounded-lg">Guardar</button></form>)
  return (
    <section className="bg-white rounded-xl border border-line p-4 flex flex-col gap-4">
      <div className="space-y-1">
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
            {subirArchivo}
            {aPreguntas && <button onClick={() => onArmar()} className={secundario}><ListChecks className="w-4 h-4" />Armar las preguntas a mano</button>}
            {usarEnlace}
            {archivos.length > 0 && <button onClick={onVer} className={secundario}><Eye className="w-4 h-4" />Ver el mail que recibe</button>}
          </div>
        </>
      )}
    </section>
  )
}

function EnvioModal({ persona, envio, registro, archivos, conFormulario, tieneAcceso, onFormulario, onClose, recargar }) {
  const terminado = !!registro?.formulario?.terminado
  const alLider = envio.para === 'lider'
  const prueba = envio.id === 'prueba'
  const enlaces = archivos.filter((a) => a.enlace).map((a) => a.enlace)
  const hayArchivo = archivos.some((a) => a.file_path)
  const previo = datosDe(persona, envio.id, registro)
  const [form, setForm] = useState({
    lider: persona.lider || persona.solicitado_por || '', mail: (alLider ? persona.mail_lider : persona.mail_colaborador) || '',
    enviado: previo.enviado, enviadoEl: previo.enviadoEl?.slice(0, 10) || '', respondio: previo.respondio, recibidoEl: previo.recibidoEl?.slice(0, 10) || '',
    confirma: persona.paso_periodo_prueba == null ? '' : persona.paso_periodo_prueba ? 'si' : 'no',
  })
  const [archivo, setArchivo] = useState(null)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  const set = (x) => setForm((f) => ({ ...f, ...x }))

  const guardar = async (e) => {
    e.preventDefault()
    const f = form
    const problema = f.enviado && !f.enviadoEl ? 'Falta la fecha de envío.'
      : f.respondio && !f.enviado ? 'Para cargar la respuesta, marcá primero que lo enviaste.'
        : f.respondio && !f.recibidoEl ? 'Falta la fecha de la respuesta.'
          : [f.enviado && f.enviadoEl, f.respondio && f.recibidoEl].some((x) => x && x > hoy()) ? 'La fecha no puede ser futura.'
            : f.respondio && f.recibidoEl < f.enviadoEl ? 'La respuesta no puede ser anterior al envío.'
              : prueba && f.respondio && !f.confirma ? 'Indicá si el líder confirma el puesto.'
                : archivo && !f.respondio ? 'Para adjuntar la respuesta, marcá que ya respondió.' : ''
    if (problema) { setError(problema); return }
    setGuardando(true); setError('')
    let ruta = null
    try {
      if (archivo) ruta = await subir(archivo, persona.id)
      const datos = { enviado_el: f.enviado ? f.enviadoEl : null, recibido_el: f.respondio ? f.recibidoEl : null, ...(ruta && { file_path: ruta, file_nombre: archivo.name }),
        // Si se desmarca la respuesta, el formulario de la app vuelve a quedar abierto
        ...(terminado && !f.respondio && { formulario: { ...registro.formulario, terminado: false } }) }
      const { error: err } = registro
        ? await supabase.from('ingreso_envios').update(datos).eq('id', registro.id)
        : await supabase.from('ingreso_envios').insert([{ ...datos, ingreso_id: persona.id, tipo: envio.id }])
      if (err) throw new Error(`No se guardó: ${err.message}`)
      if (ruta && registro?.file_path) await supabase.storage.from(BUCKET).remove([registro.file_path])
      ruta = null
      const mail = f.mail.trim() || null
      const { error: err2 } = await supabase.from('ingresos').update({
        ...(alLider ? { lider: f.lider.trim() || null, mail_lider: mail } : { mail_colaborador: mail }),
        ...(envio.id === 'seguimiento' && {
          entrevista_seguimiento_hecha: f.respondio,
          ...(f.respondio && !persona.fecha_entrevista_seguimiento && { fecha_entrevista_seguimiento: f.recibidoEl }),
        }),
        ...(prueba && {
          consulta_prueba_enviada: f.enviado, paso_periodo_prueba: f.respondio ? f.confirma === 'si' : null,
          ...(f.enviado && { fecha_envio_consulta_prueba: f.enviadoEl }),
        }),
        updated_at: new Date().toISOString(),
      }).eq('id', persona.id)
      if (err2) throw new Error(`No se guardó: ${err2.message}`)
      await recargar()
      onClose()
    } catch (err) {
      if (ruta) await supabase.storage.from(BUCKET).remove([ruta])
      setError(err.message); setGuardando(false)
    }
  }

  const paso = (n, t) => <h4 className="font-semibold text-ink text-sm flex items-center gap-2"><span className="w-6 h-6 rounded-full bg-[#22A06B] text-white text-xs font-bold flex items-center justify-center">{n}</span>{t}</h4>
  return (
    <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50 p-4">
      <div role="dialog" aria-label={envio.titulo} className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between p-5 border-b">
          <div><h3 className="font-bold text-ink">{envio.titulo}</h3>
            <p className="text-sm text-ink-2">{[persona.nombre_apellido, persona.puesto, persona.fecha_estimada_ingreso && `ingreso ${fecha(persona.fecha_estimada_ingreso)}`].filter(Boolean).join(' · ')}</p></div>
          <button onClick={onClose} aria-label="Cerrar" className="text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
        </div>
        <form onSubmit={guardar} className="p-5 space-y-5">
          <div className="space-y-2">
            {paso(1, conFormulario ? 'Mirá o completá el formulario' : hayArchivo || !enlaces.length ? 'Descargá el archivo' : 'Revisá el formulario')}
            {conFormulario && <button type="button" onClick={onFormulario} className="flex items-center gap-1.5 border border-brand-600 text-brand-600 hover:bg-brand-50 text-sm font-medium px-4 py-2 rounded-lg">
              {terminado ? <FileText className="w-4 h-4" /> : <ClipboardCheck className="w-4 h-4" />}{terminado ? 'Ver respuestas y descargar PDF' : registro?.formulario ? 'Seguir el borrador' : 'Abrir el formulario'}</button>}
            {conFormulario && !terminado && !tieneAcceso(envio.para, alLider ? form.lider : persona.nombre_apellido, form.mail)
              && <p className="text-sm text-yellow-800 bg-yellow-50 rounded-lg px-3 py-2">{alLider ? form.lider || 'El líder' : persona.nombre_apellido} todavía no tiene acceso{alLider ? ' de Líder' : ''} a la app con ese nombre o mail. Dáselo desde el ícono Accesos, o completalo vos.</p>}
            {conFormulario && !archivos.length ? null : archivos.length ? <ul className="space-y-2">{archivos.map((a) => <Archivo key={a.id} a={a} />)}</ul>
              : <p className="text-sm text-yellow-800 bg-yellow-50 rounded-lg px-3 py-2">Todavía no hay archivo ni enlace. Se carga una sola vez, en «Preparar formularios y archivos».</p>}
          </div>
          <div className="space-y-2">
            {paso(2, `Mandalo por mail ${alLider ? 'al líder' : 'al colaborador'}`)}
            <div className="grid sm:grid-cols-2 gap-3">
              {alLider && <label className="text-sm font-medium text-gray-700">Líder<input value={form.lider} maxLength={200} onChange={(e) => set({ lider: e.target.value })} className={`${input} mt-1`} /></label>}
              <label className="text-sm font-medium text-gray-700">{alLider ? 'Mail del líder' : 'Mail del colaborador'}<input type="email" value={form.mail} maxLength={200} onChange={(e) => set({ mail: e.target.value })} className={`${input} mt-1`} /></label>
            </div>
            <a href={enlaceMail(envio.id, persona, { mail: form.mail.trim(), lider: form.lider.trim(), enlaces, enApp: conFormulario && window.location.origin })} onClick={() => !form.enviado && set({ enviado: true, enviadoEl: hoy() })} className="inline-flex items-center gap-1.5 bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium px-4 py-2 rounded-lg"><Mail className="w-4 h-4" />Abrir mail con el texto listo</a>
            <p className="text-xs text-ink-2">Se abre tu programa de mail. {(conFormulario || enlaces.length > 0) && 'El enlace al formulario ya va en el texto. '}{conFormulario && `${alLider ? 'El líder' : 'El colaborador'} lo ve en la app cuando tocás Guardar con «Ya lo envié» marcado. `}{hayArchivo && !conFormulario && 'Adjuntá ahí el archivo que descargaste.'}</p>
          </div>
          <div className="space-y-2">
            {paso(3, 'Guardalo como enviado')}
            <div className="flex items-center gap-3 flex-wrap min-h-10">
              <label className="flex items-center gap-2 text-sm text-gray-700"><input type="checkbox" checked={form.enviado} onChange={(e) => set({ enviado: e.target.checked, enviadoEl: e.target.checked ? form.enviadoEl || hoy() : '' })} />Ya lo envié</label>
              {form.enviado && <input type="date" aria-label="Fecha de envío" max={hoy()} value={form.enviadoEl} onChange={(e) => set({ enviadoEl: e.target.value })} className={`${input} !w-40`} />}
            </div>
            {envio.responde && (
              <div className="flex items-center gap-3 flex-wrap min-h-10">
                <label className="flex items-center gap-2 text-sm text-gray-700"><input type="checkbox" checked={form.respondio} onChange={(e) => set({ respondio: e.target.checked, recibidoEl: e.target.checked ? form.recibidoEl || hoy() : '' })} />{alLider ? 'El líder ya respondió' : 'El colaborador ya respondió'}</label>
                {form.respondio && <input type="date" aria-label="Fecha de la respuesta" max={hoy()} value={form.recibidoEl} onChange={(e) => set({ recibidoEl: e.target.value })} className={`${input} !w-40`} />}
              </div>
            )}
            {prueba && form.respondio && (
              <label className="block text-sm font-medium text-gray-700">¿Confirma el puesto?
                <select value={form.confirma} disabled={terminado} onChange={(e) => set({ confirma: e.target.value })} className={`${input} mt-1`}><option value="">— Seleccionar —</option><option value="si">Sí, continúa</option><option value="no">No pasó el período de prueba</option></select>
              </label>
            )}
            {envio.responde && (form.respondio || registro?.file_path) && (
              <div className="space-y-2">
                {registro?.file_path && <ul><Archivo a={registro} /></ul>}
                {form.respondio && <label className="block text-sm font-medium text-gray-700">{registro?.file_path ? 'Reemplazar la respuesta' : 'Respuesta en archivo (opcional)'}
                  <input type="file" onChange={(e) => setArchivo(e.target.files?.[0] || null)} className="block mt-1 text-sm font-normal" /></label>}
              </div>
            )}
          </div>
          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
          <div className="flex gap-3">
            <button type="button" onClick={onClose} className="flex-1 border border-gray-300 text-gray-700 rounded-lg py-2 text-sm hover:bg-gray-50">Cancelar</button>
            <button disabled={guardando} className="flex-1 bg-brand-600 hover:bg-brand-700 text-white rounded-lg py-2 text-sm font-medium disabled:opacity-50">{guardando ? 'Guardando...' : form.enviado && !previo.enviado ? 'Guardar como enviado' : 'Guardar'}</button>
          </div>
        </form>
      </div>
    </div>
  )
}

/** El formulario de una persona, visto por RRHH. Terminado, muestra las preguntas que tenía en ese momento. */
function FormularioDe({ persona, envio, registro, formulario, onClose, recargar }) {
  const f = registro?.formulario || {}
  const campos = (f.terminado && f.campos) || formulario?.campos || f.campos || []
  const intro = f.terminado ? f.intro : formulario?.intro
  const respuestas = f.terminado ? f.respuestas : autocompletar(campos, f.respuestas, persona)
  const quien = [persona.nombre_apellido, persona.puesto, persona.fecha_estimada_ingreso && `ingreso ${fecha(persona.fecha_estimada_ingreso)}`].filter(Boolean).join(' · ')
  const ok = ({ data, error }) => { if (error) throw new Error(`No se guardó: ${error.message}`); return data }
  const guardar = async (valores, terminado) => {
    const id = registro?.id || ok(await supabase.from('ingreso_envios').insert([{ ingreso_id: persona.id, tipo: envio.id }]).select()).at(0).id
    ok(await supabase.rpc('guardar_mi_formulario', { envio: id, respuestas: valores, terminado }))
    await recargar()
  }
  const reabrir = async () => {
    ok(await supabase.from('ingreso_envios').update({ recibido_el: null, formulario: { ...f, terminado: false } }).eq('id', registro.id))
    if (envio.id === 'prueba') ok(await supabase.from('ingresos').update({ paso_periodo_prueba: null }).eq('id', persona.id))
    if (envio.id === 'seguimiento') ok(await supabase.from('ingresos').update({ entrevista_seguimiento_hecha: false }).eq('id', persona.id))
    await recargar()
  }
  return <CompletarFormulario titulo={envio.titulo} persona={quien} intro={intro} campos={campos} respuestas={respuestas} terminado={!!f.terminado}
    nota={f.terminado ? `Completado por ${f.por} el ${fecha(f.el)}.` : ''} onGuardar={guardar} onReabrir={reabrir} onClose={onClose}
    onPdf={() => bajarPdfFormulario({ titulo: envio.titulo, persona: quien, campos, intro, respuestas, terminado: f.terminado, por: f.por, el: f.el })} />
}

/** Lo que se hace al tocar cada recuadro del listado. */
function accion(clave, envio) {
  if (clave === 'enviar' || clave === 'vencido') return <span className={`${BOTON} bg-brand-600 text-white`}><Send className="w-3.5 h-3.5" />Enviar</span>
  if (clave === 'espera') return <span className={`${BOTON} border border-gray-300 text-ink-2`}>Enviar antes</span>
  if (clave === 'enviado') return <span className={`${BOTON} border border-blue-300 bg-white`}>Ver o reenviar</span>
  if (clave === 'listo') return <span className={`${BOTON} border border-green-300 bg-white`}>{envio.responde ? 'Ver la respuesta' : 'Ver'}</span>
  return null
}

export default function EnviosIngreso({ datos, personas, year, recargar }) {
  const [abierto, setAbierto] = useState(null) // { persona, envio }
  const [armar, setArmar] = useState(null) // { envio, propuesta }
  const [completar, setCompletar] = useState(null) // { persona, envio }
  const [ver, setVer] = useState(null) // envio
  const [parte, setParte] = useState('enviar')
  const [suOnboarding, setSuOnboarding] = useState(null) // id del ingreso
  if (!datos) return <p className="text-sm text-ink-2 py-10 text-center">Cargando...</p>
  if (datos.error) return <p className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">No se pudieron cargar los envíos: {datos.error}</p>
  const formularioDe = (id) => datos.formularios?.find((f) => f.tipo === id)
  const onb = datos.onboarding
  const recorridoDe = (p) => onb.recorridos.find((r) => r.email === p.mail_colaborador?.trim().toLowerCase())
  const recuadroOnboarding = (p) => {
    const r = recorridoDe(p)
    const avance = r && avanceDe(onb.pasos, new Set(onb.avance.filter((a) => a.email === r.email).map((a) => a.paso)), r)
    const s = situacionOnboarding(p, avance)
    const [clase, Icono] = ESTILO[s.clave]
    return (
      <td className="px-2 py-3 w-[15%]">
        <button onClick={() => setSuOnboarding(p.id)} aria-label={`Onboarding de ${p.nombre_apellido}: ${s.texto}`} className={`w-full text-left text-xs font-medium rounded-lg border px-2.5 py-2 space-y-2 hover:shadow ${clase}`}>
          <span className="flex items-start gap-2"><Icono className="w-4 h-4 shrink-0" />{s.texto}</span>
          {avance?.total > 0 && <Barra pct={avance.pct} nombre={`Avance de ${p.nombre_apellido}`} />}
          {avance?.total > 0 ? <span className={`${BOTON} border bg-white ${s.clave === 'listo' ? 'border-green-300' : 'border-blue-300'}`}>Ver el avance</span> : accion(s.clave, {})}
        </button>
      </td>
    )
  }
  const deOnboarding = onb && personas.find((p) => p.id === suOnboarding)
  const deTipo = (id) => datos.archivos.filter((a) => a.tipo === id)
  return (
    <div className="space-y-4">
      <div role="group" aria-label="Qué querés hacer" className="inline-flex flex-wrap gap-1 bg-gray-100 rounded-xl p-1">
        {[['enviar', 'Enviar a las personas', Send], ['preparar', 'Preparar formularios y archivos', Pencil]].map(([id, t, Icono]) => (
          <button key={id} onClick={() => setParte(id)} aria-pressed={parte === id} className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold ${parte === id ? 'bg-white text-brand-700 shadow-sm' : 'text-ink-2 hover:text-ink'}`}><Icono className="w-4 h-4" />{t}</button>
        ))}
      </div>
      {parte === 'preparar' ? <div>
        <p className="text-sm text-ink-2 mb-3">Acá se arma lo que se manda. Se hace una sola vez y sirve para todos los ingresos.</p>
        <div className="grid items-start md:grid-cols-2 xl:grid-cols-3 gap-4">{ENVIOS.map((e) => <Plantillas key={e.id} envio={e} archivos={deTipo(e.id)} formularios={datos.formularios} onArmar={(propuesta) => setArmar({ envio: e, propuesta })} onVer={() => setVer(e)} recargar={recargar} />)}</div>
      </div> : <div>
        <p className="text-sm text-ink-2 mb-3">Buscá a la persona y tocá <b>Enviar</b>. En amarillo, lo que hay que enviar; en rojo, lo que se pasó de fecha.</p>
        <div className="bg-white rounded-xl border border-line overflow-x-auto">
          <table className="w-full text-sm" style={{ minWidth: onb ? 1120 : 960 }}>
            <thead><tr className="text-left text-xs">{['Persona', ...ENVIOS.flatMap((e) => (onb && e.id === 'induccion' ? [e.titulo, 'Onboarding en la app'] : e.titulo))].map((t) => <th key={t} className="px-3 py-2 bg-blue-600 text-white font-semibold">{t}</th>)}</tr></thead>
            <tbody>
              {!personas.length ? <tr><td colSpan={7} className="text-center text-ink-2 py-10">No hay ingresos de {year}. Se agregan en la pestaña Ingresos o Academia.</td></tr>
                : personas.map((p) => (
                  <tr key={p.id} className="border-b border-gray-100 align-top">
                    <td className="px-3 py-3"><span className="font-semibold text-ink">{p.nombre_apellido}</span>
                      <span className="block text-xs text-ink-2">{[p.tipo === 'academia' && 'Academia', p.puesto, p.fecha_estimada_ingreso ? `ingreso ${fecha(p.fecha_estimada_ingreso)}` : 'sin fecha de ingreso'].filter(Boolean).join(' · ')}</span></td>
                    {ENVIOS.map((e) => {
                      if (!aplica(p, e)) return <td key={e.id} className="px-3 py-3 text-xs text-ink-3">No corresponde</td>
                      const s = situacion(p, e.id, registroDe(datos.registros, p, e.id))
                      const [clase, Icono] = ESTILO[s.clave]
                      return (<Fragment key={e.id}>
                        <td className={`px-2 py-3 ${onb ? 'w-[15%]' : 'w-[17%]'}`}>
                          <button onClick={() => setAbierto({ persona: p, envio: e })} aria-label={`${e.titulo} de ${p.nombre_apellido}: ${s.texto}`} className={`w-full text-left text-xs font-medium rounded-lg border px-2.5 py-2 space-y-2 hover:shadow ${clase}`}>
                            <span className="flex items-start gap-2"><Icono className="w-4 h-4 shrink-0" />{s.texto}</span>
                            {accion(s.clave, e)}
                          </button>
                        </td>
                        {onb && e.id === 'induccion' && recuadroOnboarding(p)}
                      </Fragment>)
                    })}
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>}
      {abierto && <EnvioModal {...abierto} registro={registroDe(datos.registros, abierto.persona, abierto.envio.id)} archivos={deTipo(abierto.envio.id)}
        conFormulario={!!formularioDe(abierto.envio.id) || !!registroDe(datos.registros, abierto.persona, abierto.envio.id)?.formulario} tieneAcceso={datos.tieneAcceso} onFormulario={() => { setCompletar(abierto); setAbierto(null) }} onClose={() => setAbierto(null)} recargar={recargar} />}
      {deOnboarding && <OnboardingIngreso key={deOnboarding.id} persona={deOnboarding} onboarding={onb} recorrido={recorridoDe(deOnboarding)} accesos={datos.accesos} onClose={() => setSuOnboarding(null)} recargar={recargar} />}
      {ver && <VistaPrevia envio={ver} formulario={formularioDe(ver.id)} archivos={deTipo(ver.id)} personas={personas.filter((p) => aplica(p, ver))} onClose={() => setVer(null)} />}
      {armar && <ArmarFormulario {...armar} formulario={formularioDe(armar.envio.id)} onClose={() => setArmar(null)} onGuardado={recargar} />}
      {completar && <FormularioDe key={`${completar.persona.id}${completar.envio.id}`} {...completar} registro={registroDe(datos.registros, completar.persona, completar.envio.id)} formulario={formularioDe(completar.envio.id)} onClose={() => setCompletar(null)} recargar={recargar} />}
    </div>
  )
}
