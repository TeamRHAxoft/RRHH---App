import { useState } from 'react'
import { X, Send } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { EMPRESAS, mismoNombre, opcionesDe, pasosDelLugar } from '../../lib/estructuraOnboarding'
import { normalizar } from '../../lib/evaluacionPersonal'
import { fecha, textoOnboarding } from '../../lib/enviosIngreso'
import { PRIMERA_VEZ } from '../../lib/entrada'
import { armarMail, mailValido } from '../../lib/mail'
import { accesoDe, problemaAcceso } from '../../lib/accesoDe'
import AvisoAcceso from '../common/AvisoAcceso'
import MailAbierto from '../common/MailAbierto'
import AvancePersona, { ListaDePasos } from '../Onboarding/AvancePersona'
import { Estrellas } from '../Onboarding/MiAvance'

const input = 'w-full mt-1 border border-gray-300 rounded-lg px-3 py-2 text-sm font-normal focus:outline-none focus:ring-2 focus:ring-brand-400 bg-white'
const ok = ({ error }) => { if (error) throw new Error(`No se guardó: ${error.message}`) }
const aviso = 'text-sm text-yellow-900 bg-yellow-50 rounded-lg px-3 py-2'

/** Con lo que dice el ingreso, qué área y puesto de Onboarding le tocarían. */
function sugerido(filas, p) {
  const empresa = mismoNombre(p.area || '', 'Tfactura') ? 'tfactura' : 'principal'
  const area = opcionesDe(filas, { empresa }).areas.find((a) => mismoNombre(a, p.area || '')) || ''
  const puesto = opcionesDe(filas, { empresa, area }).puestos.find((x) => mismoNombre(x, p.puesto || '')) || ''
  return { empresa, area, equipo: '', puesto }
}

/** RRHH elige qué onboarding le toca a la persona, se lo manda por mail y ve cuánto lleva. */
export default function OnboardingIngreso({ persona, onboarding, recorrido, accesos, onClose, recargar }) {
  const { estructura, pasos, avance } = onboarding
  const [f, setF] = useState(() => ({
    ...(recorrido ? { empresa: recorrido.empresa, area: recorrido.area, equipo: recorrido.equipo || '', puesto: recorrido.puesto || '' } : sugerido(estructura, persona)),
    mail: persona.mail_colaborador || '', lider: persona.lider || persona.solicitado_por || '', mailLider: persona.mail_lider || '',
  }))
  const [guardando, setGuardando] = useState(false)
  const [hecho, setHecho] = useState(null) // 'guardado' o el mail recién abierto
  const [cambiar, setCambiar] = useState(!recorrido) // se ven los datos para enviar o corregir
  const [error, setError] = useState('')
  const set = (x) => { setF((a) => ({ ...a, ...x })); setHecho(null); setError('') }

  const o = opcionesDe(estructura, f)
  const lugar = { empresa: f.empresa, area: o.area, equipo: o.equipo, puesto: o.puesto }
  const completo = o.area && (!o.equipos.length || o.equipo) && (!o.puestos.length || o.puesto)
  const suyos = completo ? pasosDelLugar(pasos, lugar) : []
  const mail = f.mail.trim().toLowerCase()
  const acceso = accesoDe(accesos, { nombre: persona.nombre_apellido, mail, rol: 'colaborador' })
  const accesoLider = accesos.some((a) => a.rol === 'lider' && ((f.lider.trim() && normalizar(a.nombre) === normalizar(f.lider)) || (f.mailLider.trim() && a.email === f.mailLider.trim().toLowerCase())))
  const texto = textoOnboarding(persona, { enlace: `${window.location.origin}/?ir=onboarding`, comoEntra: PRIMERA_VEZ })

  const guardar = async (abrirMail) => {
    const problema = !completo ? 'Elegí el área, el equipo y el puesto.'
      : abrirMail && !suyos.length ? 'Ese puesto todavía no tiene pasos. Cargalos en la solapa Onboarding antes de enviarlo.'
        : !mailValido(mail) ? `Falta el mail de ${persona.nombre_apellido}, o está mal escrito.` : problemaAcceso(acceso, persona.nombre_apellido)
    if (problema) { setError(problema); return }
    setGuardando(true); setError('')
    try {
      ok(await supabase.from('ingresos').update({ mail_colaborador: mail, lider: f.lider.trim() || null, mail_lider: f.mailLider.trim() || null, updated_at: new Date().toISOString() }).eq('id', persona.id))
      const datos = { nombre: acceso.acceso?.nombre || persona.nombre_apellido, ...lugar }
      // Si se corrigió el mail, el avance que ya tenía va con el nuevo
      const cambioMail = recorrido && recorrido.email !== mail && !onboarding.recorridos.some((r) => r.email === mail)
      ok(cambioMail ? await supabase.from('onboarding_recorridos').update({ email: mail, ...datos }).eq('email', recorrido.email)
        : await supabase.from('onboarding_recorridos').upsert([{ email: mail, ...datos }], { onConflict: 'email' }))
      if (acceso.clave === 'falta') ok(await supabase.from('accesos').insert([{ email: mail, nombre: persona.nombre_apellido, rol: 'colaborador' }]))
      await recargar()
      setHecho(abrirMail ? { mail, ...texto } : 'guardado'); setCambiar(false)
      if (abrirMail) window.location.assign(armarMail(mail, texto.asunto, texto.cuerpo))
    } catch (e) { setError(e.message) }
    setGuardando(false)
  }

  const lista = (nombre, valor, opciones, cambiar) => (
    <label className="text-sm font-medium text-gray-700">{nombre}
      <select value={valor || ''} onChange={(e) => cambiar(e.target.value)} className={input}>
        <option value="">— Elegir —</option>{opciones.map((x) => <option key={x} value={x}>{x}</option>)}
      </select>
    </label>
  )
  const paso = (n, t) => <h4 className="font-semibold text-ink text-sm flex items-center gap-2"><span className="w-6 h-6 rounded-full bg-[#22A06B] text-white text-xs font-bold flex items-center justify-center">{n}</span>{t}</h4>

  return (
    <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50 p-4">
      <div role="dialog" aria-label={`Onboarding de ${persona.nombre_apellido}`} className="bg-white rounded-2xl shadow-xl w-full max-w-xl max-h-[92vh] flex flex-col">
        <div className="flex items-start justify-between p-5 border-b">
          <div><h3 className="font-bold text-ink">Onboarding</h3>
            <p className="text-sm text-ink-2">{[persona.nombre_apellido, persona.puesto, persona.fecha_estimada_ingreso && `ingreso ${fecha(persona.fecha_estimada_ingreso)}`].filter(Boolean).join(' · ')}</p></div>
          <button onClick={onClose} aria-label="Cerrar" className="text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
        </div>
        <div className="p-5 space-y-5 overflow-y-auto">
          {hecho && (hecho === 'guardado' ? <p role="status" className="text-sm text-green-800 bg-green-50 rounded-lg px-3 py-2">Guardado.</p> : <MailAbierto {...hecho} />)}
          {recorrido && (
            <section aria-label="Su avance" className="border border-line rounded-xl p-4 space-y-3">
              <h4 className="font-semibold text-ink text-sm">Cómo viene</h4>
              <AvancePersona nombre={persona.nombre_apellido} lugar={recorrido} pasos={pasos} hechos={avance.filter((a) => a.email === recorrido.email)} />
              {recorrido.puntaje && <div className="text-sm text-ink-2 space-y-1 border-t border-line pt-3">
                <p className="flex items-center gap-2"><b>Su opinión:</b><Estrellas valor={recorrido.puntaje} /></p>
                {recorrido.gusto && <p className="whitespace-pre-wrap break-words"><b>Le gustó:</b> {recorrido.gusto}</p>}
                {recorrido.mejorar && <p className="whitespace-pre-wrap break-words"><b>Mejoraría:</b> {recorrido.mejorar}</p>}
              </div>}
            </section>
          )}
          {cambiar && <><div className="space-y-3">
            {paso(1, 'Qué onboarding le toca')}
            <div className="grid sm:grid-cols-2 gap-3">
              <label className="text-sm font-medium text-gray-700">Empresa
                <select value={f.empresa} onChange={(e) => set({ empresa: e.target.value, area: '', equipo: '', puesto: '' })} className={input}>{EMPRESAS.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}</select>
              </label>
              {lista('Área', o.area, o.areas, (area) => set({ area, equipo: '', puesto: '' }))}
              {o.equipos.length > 0 && lista('Equipo', o.equipo, o.equipos, (equipo) => set({ equipo }))}
              {o.puestos.length > 0 && lista('Puesto', o.puesto, o.puestos, (puesto) => set({ puesto }))}
            </div>
            {completo && (suyos.length
              ? <details className="border border-line rounded-lg px-3 py-2"><summary className="text-sm text-ink cursor-pointer">Va a ver <b>{suyos.length === 1 ? '1 paso' : `${suyos.length} pasos`}</b>. Tocá para verlos.</summary><div className="pt-3"><ListaDePasos pasos={pasos} lugar={lugar} /></div></details>
              : <p className={aviso}>Todavía no hay pasos cargados ahí. Cargalos en la solapa Onboarding antes de enviarlo.</p>)}
          </div>
          <div className="space-y-3">
            {paso(2, 'Quién lo recibe y quién lo sigue')}
            <label className="block text-sm font-medium text-gray-700">Mail de {persona.nombre_apellido}<input type="email" value={f.mail} maxLength={200} onChange={(e) => set({ mail: e.target.value })} className={input} /></label>
            <AvisoAcceso estado={acceso} nombre={persona.nombre_apellido} mail={mail} rol="colaborador" onUsarMail={(m) => set({ mail: m })} />
            <div className="grid sm:grid-cols-2 gap-3">
              <label className="text-sm font-medium text-gray-700">Líder que puede ver el avance<input value={f.lider} maxLength={200} onChange={(e) => set({ lider: e.target.value })} className={input} /></label>
              <label className="text-sm font-medium text-gray-700">Mail del líder<input type="email" value={f.mailLider} maxLength={200} onChange={(e) => set({ mailLider: e.target.value })} className={input} /></label>
            </div>
            {(f.lider.trim() || f.mailLider.trim()) && !accesoLider && <p className={aviso}>{f.lider.trim() || f.mailLider.trim()} todavía no tiene acceso de Líder con ese nombre o mail. Dáselo desde el ícono Accesos para que pueda ver el avance.</p>}
          </div>
          <details className="border border-line rounded-lg px-3 py-2">
            <summary className="text-sm font-medium text-ink cursor-pointer">Ver el mail que va a recibir</summary>
            <div className="pt-3 text-sm space-y-2"><p><b>Asunto:</b> {texto.asunto}</p><p className="whitespace-pre-line break-words">{texto.cuerpo}</p></div>
          </details>
          </>}
          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        </div>
        <div className="border-t p-4 flex flex-wrap items-center gap-x-4 gap-y-3">
          {!cambiar && <button type="button" onClick={() => { setCambiar(true); setHecho(null) }} className="text-sm font-medium text-brand-600 hover:underline">Cambiar el puesto, el mail o el líder</button>}
          {cambiar && <button type="button" disabled={guardando} onClick={() => guardar(false)} className="text-sm font-medium text-brand-600 hover:underline disabled:opacity-50">{recorrido ? 'Guardar los cambios sin reenviar' : 'Asignárselo sin mandar el mail'}</button>}
          <button type="button" disabled={guardando} onClick={() => guardar(true)} className={`flex items-center gap-1.5 rounded-lg px-5 py-2.5 text-sm font-semibold disabled:opacity-50 ml-auto ${recorrido ? 'border border-gray-300 text-gray-700 hover:bg-gray-50' : 'bg-brand-600 hover:bg-brand-700 text-white'}`}><Send className="w-4 h-4" />{guardando ? 'Guardando...' : recorrido ? 'Reenviar el mail' : `Enviar a ${persona.nombre_apellido}`}</button>
        </div>
      </div>
    </div>
  )
}
