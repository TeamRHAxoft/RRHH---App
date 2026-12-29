import { useState } from 'react'
import { supabase } from '../../lib/supabase'
import { X, Send, ClipboardCheck, FileText, Check, Clock } from 'lucide-react'
import { mailValido, armarMail } from '../../lib/mail'
import { accesoDe, problemaAcceso } from '../../lib/accesoDe'
import { datosDe, textoMail, hoy, fecha } from '../../lib/enviosIngreso'
import AvisoAcceso from '../common/AvisoAcceso'
import MailAbierto from '../common/MailAbierto'
import { revisar } from '../../lib/revisionEnvio'
import { Archivo } from './Plantillas'
import RevisarDatos from './RevisarDatos'
import VistaPrevia from './VistaPrevia'
import { BUCKET, bajarVarios, subir } from './archivosEnvio'

const input = 'w-full mt-1 border border-gray-300 rounded-lg px-3 py-2 text-sm font-normal focus:outline-none focus:ring-2 focus:ring-brand-400 bg-white'
const PRINCIPAL = 'flex items-center justify-center gap-1.5 bg-brand-600 hover:bg-brand-700 text-white rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-50'
const SECUNDARIO = 'flex items-center justify-center gap-1.5 border border-gray-300 text-gray-700 rounded-lg px-4 py-2 text-sm font-medium hover:bg-gray-50 disabled:opacity-50'
const ENLACE = 'text-sm font-medium text-brand-600 hover:underline disabled:opacity-50'
const ok = ({ error }) => { if (error) throw new Error(`No se guardó: ${error.message}`) }

/** Un envío a una persona. Enviar guarda la fecha, da el acceso si falta y abre el mail escrito: no hay que guardar nada aparte. */
export default function EnvioModal({ persona, envio, registro, archivos, conFormulario, formulario, accesos, preparar, onFormulario, onClose, recargar }) {
  const alLider = envio.para === 'lider'
  const prueba = envio.id === 'prueba'
  const d = datosDe(persona, envio.id, registro)
  const terminado = !!registro?.formulario?.terminado
  const enlaces = archivos.filter((a) => a.enlace).map((a) => a.enlace)
  const adjuntos = conFormulario ? [] : archivos.filter((a) => a.file_path)

  const [cargando, setCargando] = useState(!conFormulario && !archivos.length && !d.enviado) // falta cargar qué se manda
  const [panel, setPanel] = useState(null) // reenviar | respuesta | fecha | yaEnviado
  const [mandado, setMandado] = useState(null) // el mail recién abierto
  const [form, setForm] = useState({
    lider: persona.lider || persona.solicitado_por || '', mail: (alLider ? persona.mail_lider : persona.mail_colaborador) || '',
    enviadoEl: d.enviadoEl?.slice(0, 10) || hoy(), recibidoEl: d.recibidoEl?.slice(0, 10) || hoy(),
    confirma: persona.paso_periodo_prueba == null ? '' : persona.paso_periodo_prueba ? 'si' : 'no',
  })
  const [corrigiendo, setCorrigiendo] = useState(false) // los datos de la persona, sin guardar todavía
  const [ver, setVer] = useState(false) // lo que va a recibir
  const [archivo, setArchivo] = useState(null)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  const set = (x) => { setForm((f) => ({ ...f, ...x })); setError('') }
  const abrir = (p) => { setPanel(p); setError(''); setMandado(null); setCorrigiendo(false) }

  const nombre = alLider ? form.lider.trim() : persona.nombre_apellido
  const rol = alLider ? 'lider' : 'colaborador'
  const mail = form.mail.trim().toLowerCase()
  const acceso = conFormulario && accesos ? accesoDe(accesos, { nombre, mail, rol }) : null
  const texto = textoMail(envio.id, persona, { lider: form.lider.trim(), enlaces, enApp: conFormulario && window.location.origin })

  // Lo que va a salir: con el líder y el mail tal como están escritos acá, que se guardan al enviar
  const elFormulario = conFormulario ? formulario || registro?.formulario : null
  const conLoEscrito = { ...persona, ...(alLider ? { lider: form.lider.trim(), mail_lider: mail } : { mail_colaborador: mail }) }
  const datos = revisar(envio.id, conLoEscrito, elFormulario?.campos, registro?.formulario?.respuestas)
  const vacios = datos.filter((x) => x.falta).map((x) => x.nombre.toLowerCase())

  /** Deja guardado en qué está el envío. En seguimiento y período de prueba también se actualiza la tabla de Ingresos. */
  const guardar = async ({ enviadoEl = null, recibidoEl = null }) => {
    let ruta = null
    try {
      if (archivo && recibidoEl) ruta = await subir(archivo, persona.id)
      const datos = { enviado_el: enviadoEl, recibido_el: recibidoEl, ...(ruta && { file_path: ruta, file_nombre: archivo.name }),
        // Si se saca la respuesta, el formulario de la app vuelve a quedar abierto
        ...(terminado && !recibidoEl && { formulario: { ...registro.formulario, terminado: false } }) }
      ok(registro ? await supabase.from('ingreso_envios').update(datos).eq('id', registro.id)
        : await supabase.from('ingreso_envios').insert([{ ...datos, ingreso_id: persona.id, tipo: envio.id }]))
      if (ruta && registro?.file_path) await supabase.storage.from(BUCKET).remove([registro.file_path])
      ruta = null
      ok(await supabase.from('ingresos').update({
        ...(alLider ? { lider: form.lider.trim() || null, mail_lider: mail || null } : { mail_colaborador: mail || null }),
        ...(envio.id === 'seguimiento' && {
          entrevista_seguimiento_hecha: !!recibidoEl,
          ...(recibidoEl && !persona.fecha_entrevista_seguimiento && { fecha_entrevista_seguimiento: recibidoEl }),
        }),
        ...(prueba && {
          consulta_prueba_enviada: !!enviadoEl, paso_periodo_prueba: recibidoEl ? form.confirma === 'si' : null,
          ...(enviadoEl && { fecha_envio_consulta_prueba: enviadoEl }),
        }),
        updated_at: new Date().toISOString(),
      }).eq('id', persona.id))
    } catch (e) {
      if (ruta) await supabase.storage.from(BUCKET).remove([ruta])
      throw e
    }
  }
  const correr = async (f) => {
    setGuardando(true); setError('')
    try { await f() } catch (e) { setError(e.message) }
    setGuardando(false)
  }

  const enviar = () => {
    const problema = alLider && !nombre ? 'Falta el nombre del líder.'
      : !mailValido(mail) ? `Falta el mail ${alLider ? 'del líder' : `de ${persona.nombre_apellido}`}, o está mal escrito.`
        : acceso ? problemaAcceso(acceso, nombre) : ''
    if (problema) { setError(problema); return }
    if (vacios.length && !confirm(`Falta cargar: ${vacios.join(', ')}. ${quien} lo va a recibir sin ${vacios.length === 1 ? 'ese dato' : 'esos datos'}. ¿Enviar igual?`)) return
    correr(async () => {
      if (adjuntos.length) await bajarVarios(adjuntos) // primero: si falla, no queda como enviado
      if (acceso?.clave === 'falta') ok(await supabase.from('accesos').insert([{ email: mail, nombre, rol }]))
      await guardar({ enviadoEl: hoy() })
      setMandado({ mail, ...texto, adjuntos: adjuntos.length }); setPanel(null)
      await recargar()
      window.location.assign(armarMail(mail, texto.asunto, texto.cuerpo))
    })
  }
  const guardarFecha = () => {
    if (!form.enviadoEl || form.enviadoEl > hoy()) { setError('Poné la fecha en que lo mandaste. No puede ser futura.'); return }
    correr(async () => { await guardar({ enviadoEl: form.enviadoEl }); await recargar(); setPanel(null) })
  }
  const guardarRespuesta = () => {
    const enviadoEl = d.enviadoEl?.slice(0, 10) || form.recibidoEl
    const problema = !form.recibidoEl || form.recibidoEl > hoy() ? 'Poné la fecha en que respondió. No puede ser futura.'
      : form.recibidoEl < enviadoEl ? `No puede ser anterior al envío, que fue el ${fecha(enviadoEl)}.`
        : prueba && !form.confirma ? 'Elegí si continúa en el puesto.' : ''
    if (problema) { setError(problema); return }
    correr(async () => { await guardar({ enviadoEl, recibidoEl: form.recibidoEl }); await recargar(); setArchivo(null); setPanel(null) })
  }
  const deshacer = (pregunta, datos) => confirm(pregunta) && correr(async () => { await guardar(datos); await recargar(); setPanel(null); setMandado(null) })

  const quien = nombre || (alLider ? 'el líder' : 'el colaborador')
  const fechaDe = (etiqueta, campo) => <label className="block text-sm font-medium text-gray-700">{etiqueta}<input type="date" max={hoy()} value={form[campo]} onChange={(e) => set({ [campo]: e.target.value })} className={`${input} !w-44 block`} /></label>
  const botones = (texto_, accion) => (
    <div className="flex gap-3">
      <button type="button" disabled={guardando} onClick={() => abrir(null)} className={SECUNDARIO}>Volver</button>
      <button type="button" disabled={guardando} onClick={accion} className={`${PRINCIPAL} flex-1`}>{guardando ? 'Guardando...' : texto_}</button>
    </div>
  )

  const paraEnviar = (
    <div className="space-y-4">
      <RevisarDatos persona={persona} datos={datos} conFormulario={!!elFormulario} onVer={() => setVer(true)} onEditando={setCorrigiendo} recargar={recargar} />
      <div className="grid sm:grid-cols-2 gap-3">
        {alLider && <label className="text-sm font-medium text-gray-700">Líder que lo recibe<input value={form.lider} maxLength={200} onChange={(e) => set({ lider: e.target.value })} className={input} /></label>}
        <label className={`text-sm font-medium text-gray-700 ${alLider ? '' : 'sm:col-span-2'}`}>{alLider ? 'Mail del líder' : `Mail de ${persona.nombre_apellido}`}<input type="email" value={form.mail} maxLength={200} onChange={(e) => set({ mail: e.target.value })} placeholder="nombre@axoft.com" className={input} /></label>
      </div>
      {acceso && <AvisoAcceso estado={acceso} nombre={nombre} mail={mail} rol={rol} onUsarMail={(m) => set({ mail: m })} />}
      {adjuntos.length > 0 && <div className="border border-line rounded-lg p-3 space-y-2">
        <p className="text-sm text-ink">Al enviar se {adjuntos.length === 1 ? 'descarga este archivo' : 'descargan estos archivos'}, y <b>{adjuntos.length === 1 ? 'lo adjuntás' : 'los adjuntás'} vos en el mail</b>:</p>
        <ul className="space-y-2">{adjuntos.map((a) => <Archivo key={a.id} a={a} />)}</ul>
        <p className="text-sm text-yellow-900 bg-yellow-50 rounded-lg px-3 py-2">{adjuntos.length === 1 ? 'Este archivo es igual' : 'Estos archivos son iguales'} para todos: no {adjuntos.length === 1 ? 'lleva' : 'llevan'} los datos de {persona.nombre_apellido}. {adjuntos.length === 1 ? 'Abrilo' : 'Abrilos'} para revisar que no {adjuntos.length === 1 ? 'tenga' : 'tengan'} los de otra persona.</p>
      </div>}
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <div className="flex gap-3">
        {panel === 'reenviar' && <button type="button" onClick={() => abrir(null)} className={SECUNDARIO}>Volver</button>}
        <button type="button" disabled={guardando || corrigiendo} title={corrigiendo ? 'Primero guardá o cancelá la corrección de los datos' : undefined} onClick={enviar} className={`${PRINCIPAL} flex-1 !py-2.5`}><Send className="w-4 h-4" />{guardando ? 'Enviando...' : panel === 'reenviar' ? 'Reenviar' : `Enviar a ${quien}`}</button>
      </div>
      {!panel && <div className="flex flex-wrap gap-x-5 gap-y-2 justify-center">
        <button type="button" onClick={() => abrir('yaEnviado')} className={ENLACE}>Ya se lo mandé por otro lado</button>
        {conFormulario && <button type="button" onClick={onFormulario} className={ENLACE}>{registro?.formulario ? 'Seguir completándolo yo' : 'Completarlo yo'}</button>}
      </div>}
    </div>
  )

  const cargarRespuesta = (
    <div className="space-y-4">
      <h4 className="font-semibold text-ink text-sm">{d.respondio ? 'Corregir la respuesta' : 'Cargar la respuesta'}</h4>
      {fechaDe('¿Cuándo respondió?', 'recibidoEl')}
      {prueba && <label className="block text-sm font-medium text-gray-700">¿Continúa en el puesto?
        <select value={form.confirma} disabled={terminado} onChange={(e) => set({ confirma: e.target.value })} className={input}><option value="">— Elegir —</option><option value="si">Sí, continúa</option><option value="no">No pasó el período de prueba</option></select></label>}
      <label className="block text-sm font-medium text-gray-700">{registro?.file_path ? 'Reemplazar el archivo (opcional)' : 'Archivo con la respuesta (opcional)'}<input type="file" onChange={(e) => setArchivo(e.target.files?.[0] || null)} className="block mt-1 text-sm font-normal" /></label>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      {botones('Guardar la respuesta', guardarRespuesta)}
    </div>
  )

  const cambiarFecha = (
    <div className="space-y-4">
      {fechaDe('¿Qué día se lo mandaste?', 'enviadoEl')}
      {conFormulario && panel === 'yaEnviado' && <p className="text-sm text-ink-2">Queda disponible en la app para que {quien} lo complete.</p>}
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      {botones(panel === 'fecha' ? 'Guardar la fecha' : 'Marcar como enviado', guardarFecha)}
    </div>
  )

  const enviado = (
    <div className="space-y-4">
      {mandado && <MailAbierto {...mandado} />}
      <div className={`rounded-xl border p-4 space-y-1 text-sm ${d.respondio || !envio.responde ? 'bg-green-50 border-green-200 text-green-900' : 'bg-blue-50 border-blue-200 text-blue-900'}`}>
        <p className="font-semibold flex items-center gap-2">{d.respondio || !envio.responde ? <Check className="w-4 h-4 shrink-0" /> : <Clock className="w-4 h-4 shrink-0" />}
          {d.respondio ? `Respondido${d.recibidoEl ? ` el ${fecha(d.recibidoEl)}` : ''}` : `Enviado${d.enviadoEl ? ` el ${fecha(d.enviadoEl)}` : ''} a ${quien}`}</p>
        {prueba && d.respondio && <p>{persona.paso_periodo_prueba ? 'Continúa en el puesto.' : 'No pasó el período de prueba.'}</p>}
        {!d.respondio && envio.responde && <p>{conFormulario ? `Cuando ${quien} lo complete en la app, acá vas a ver las respuestas.` : `Cuando ${quien} te responda, cargalo acá.`}</p>}
      </div>
      {registro?.file_path && <ul><Archivo a={registro} /></ul>}
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <div className="flex flex-wrap gap-3">
        {conFormulario && (terminado || !d.respondio) && <button type="button" onClick={onFormulario} className={`${terminado ? PRINCIPAL : SECUNDARIO} flex-1`}>{terminado ? <FileText className="w-4 h-4" /> : <ClipboardCheck className="w-4 h-4" />}{terminado ? 'Ver respuestas y PDF' : 'Ver o completarlo yo'}</button>}
        {envio.responde && !conFormulario && !d.respondio && <button type="button" onClick={() => abrir('respuesta')} className={`${PRINCIPAL} flex-1`}><Check className="w-4 h-4" />Ya respondió</button>}
        {!d.respondio && <button type="button" onClick={() => abrir('reenviar')} className={`${SECUNDARIO} flex-1`}><Send className="w-4 h-4" />Reenviar</button>}
      </div>
      <div className="flex flex-wrap gap-x-5 gap-y-2 justify-center">
        {d.respondio ? <>
          {!terminado && <button type="button" onClick={() => abrir('respuesta')} className={ENLACE}>Corregir la respuesta</button>}
          <button type="button" disabled={guardando} onClick={() => deshacer(terminado ? '¿Marcar que todavía no respondió? El formulario se vuelve a abrir, con lo que ya estaba escrito.' : '¿Marcar que todavía no respondió?', { enviadoEl: d.enviadoEl?.slice(0, 10) || hoy() })} className={ENLACE}>Todavía no respondió</button>
        </> : <>
          {envio.responde && conFormulario && <button type="button" onClick={() => abrir('respuesta')} className={ENLACE}>Respondió por otro lado</button>}
          <button type="button" onClick={() => abrir('fecha')} className={ENLACE}>Cambiar la fecha</button>
          <button type="button" disabled={guardando} onClick={() => deshacer(`¿Marcar que no lo enviaste?${conFormulario ? ` ${quien} deja de verlo en la app.` : ''}`, {})} className={ENLACE}>No lo envié</button>
        </>}
      </div>
    </div>
  )

  return (
    <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50 p-4">
      <div role="dialog" aria-label={envio.titulo} className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between p-5 border-b">
          <div><h3 className="font-bold text-ink">{envio.titulo}</h3>
            <p className="text-sm text-ink-2">{[persona.nombre_apellido, persona.puesto, persona.fecha_estimada_ingreso && `ingreso ${fecha(persona.fecha_estimada_ingreso)}`].filter(Boolean).join(' · ')}</p></div>
          <button onClick={onClose} aria-label="Cerrar" className="text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
        </div>
        <div className="p-5">
          {cargando ? (
            <div className="space-y-4">
              <p className="text-sm text-ink"><b>Primero hay que cargar qué se manda.</b> Se hace una sola vez: queda guardado para los próximos ingresos.</p>
              {preparar}
              {(formulario || archivos.length > 0) ? <button type="button" onClick={() => setCargando(false)} className={`${PRINCIPAL} w-full !py-2.5`}>Seguir con el envío</button>
                : <button type="button" onClick={() => { setCargando(false); abrir('yaEnviado') }} className={`${ENLACE} block mx-auto`}>Ya se lo mandé por otro lado</button>}
            </div>
          ) : panel === 'respuesta' ? cargarRespuesta
            : panel === 'fecha' || panel === 'yaEnviado' ? cambiarFecha
              : panel === 'reenviar' || !(d.enviado || mandado) ? paraEnviar : enviado}
        </div>
      </div>
      {ver && <VistaPrevia envio={envio} formulario={elFormulario} archivos={archivos} personas={[conLoEscrito]} respuestas={registro?.formulario?.respuestas} unaSola onClose={() => setVer(false)} />}
    </div>
  )
}
