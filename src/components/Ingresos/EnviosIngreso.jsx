import { Fragment, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { ArrowLeft, Check, Clock, AlertTriangle, Send, Minus, Pencil } from 'lucide-react'
import { autocompletar, bajarPdfFormulario } from '../../lib/formularios'
import ArmarFormulario from './ArmarFormulario'
import CompletarFormulario from './CompletarFormulario'
import EnvioModal from './EnvioModal'
import Plantillas from './Plantillas'
import VistaPrevia from './VistaPrevia'
import OnboardingIngreso from './OnboardingIngreso'
import { Barra } from '../Onboarding/MiAvance'
import { avanceDe } from '../../lib/estructuraOnboarding'
import { ENVIOS, aplica, situacion, registroDe, situacionOnboarding, fecha } from '../../lib/enviosIngreso'

const ESTILO = {
  listo: ['bg-green-50 text-green-800 border-green-200', Check],
  enviado: ['bg-blue-50 text-blue-800 border-blue-200', Clock],
  enviar: ['bg-yellow-50 text-yellow-900 border-yellow-300', Send],
  vencido: ['bg-red-50 text-red-800 border-red-300', AlertTriangle],
  espera: ['bg-white text-ink-2 border-line', Clock],
  nada: ['bg-white text-ink-3 border-line', Minus],
}
const BOTON = 'flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-semibold'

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
  if (clave === 'enviado') return <span className={`${BOTON} border border-blue-300 bg-white`}>Ver</span>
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
      {parte === 'preparar' ? <div>
        <div className="flex items-center gap-3 flex-wrap mb-3">
          <button onClick={() => setParte('enviar')} className="flex items-center gap-1.5 border border-line bg-white hover:border-brand-300 text-gray-700 text-sm font-medium px-3 py-2 rounded-lg"><ArrowLeft className="w-4 h-4" />Volver a los envíos</button>
          <p className="text-sm text-ink-2">Se carga una sola vez y sirve para todos los ingresos.</p>
        </div>
        <div className="grid items-start md:grid-cols-2 xl:grid-cols-3 gap-4">{ENVIOS.map((e) => <Plantillas key={e.id} envio={e} archivos={deTipo(e.id)} formularios={datos.formularios} onArmar={(propuesta) => setArmar({ envio: e, propuesta })} onVer={() => setVer(e)} recargar={recargar} />)}</div>
      </div> : <div>
        <div className="flex items-center justify-between gap-3 flex-wrap mb-3">
          <p className="text-sm text-ink-2">Buscá a la persona y tocá <b>Enviar</b>. En amarillo, lo que hay que enviar; en rojo, lo que se pasó de fecha.</p>
          <button onClick={() => setParte('preparar')} className="flex items-center gap-1.5 border border-line bg-white hover:border-brand-300 text-gray-700 text-sm font-medium px-3 py-2 rounded-lg"><Pencil className="w-4 h-4" />Cambiar lo que se manda</button>
        </div>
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
      {abierto && <EnvioModal persona={personas.find((p) => p.id === abierto.persona.id) || abierto.persona} envio={abierto.envio} registro={registroDe(datos.registros, abierto.persona, abierto.envio.id)} archivos={deTipo(abierto.envio.id)}
        conFormulario={!!formularioDe(abierto.envio.id) || !!registroDe(datos.registros, abierto.persona, abierto.envio.id)?.formulario} formulario={formularioDe(abierto.envio.id)} accesos={datos.accesos}
        preparar={<Plantillas enVentana envio={abierto.envio} archivos={deTipo(abierto.envio.id)} formularios={datos.formularios} onArmar={(propuesta) => setArmar({ envio: abierto.envio, propuesta })} recargar={recargar} />}
        onFormulario={() => { setCompletar(abierto); setAbierto(null) }} onClose={() => setAbierto(null)} recargar={recargar} />}
      {deOnboarding && <OnboardingIngreso key={deOnboarding.id} persona={deOnboarding} onboarding={onb} recorrido={recorridoDe(deOnboarding)} accesos={datos.accesos} onClose={() => setSuOnboarding(null)} recargar={recargar} />}
      {ver && <VistaPrevia envio={ver} formulario={formularioDe(ver.id)} archivos={deTipo(ver.id)} personas={personas.filter((p) => aplica(p, ver))} onClose={() => setVer(null)} />}
      {armar && <ArmarFormulario {...armar} formulario={formularioDe(armar.envio.id)} onClose={() => setArmar(null)} onGuardado={recargar} />}
      {completar && <FormularioDe key={`${completar.persona.id}${completar.envio.id}`} {...completar} registro={registroDe(datos.registros, completar.persona, completar.envio.id)} formulario={formularioDe(completar.envio.id)} onClose={() => setCompletar(null)} recargar={recargar} />}
    </div>
  )
}
