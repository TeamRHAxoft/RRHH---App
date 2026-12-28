import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabase'
import { ArrowLeft, Save, FileText, Plus, Trash2, UserCheck, User, Flag, Send, Check } from 'lucide-react'
import { ESCALA, ESTADOS_PLAN, CARRERA, RESULTADOS, calcular, competenciasDe, repartirPesos, objetivosConTexto, buscarAnterior, nombreEvaluacion, esPrueba, autoObjetivos, hoy, fechaRespuesta, estadoDe, mostrar, bajarPdfEvaluacion, fechaCorta } from '../../lib/evaluacionPersonal'

const input = 'w-full border border-gray-300 rounded-lg px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400 bg-white'
const nuevoId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`

function Caja({ titulo, nota, children }) {
  return (
    <section className="bg-white rounded-xl border border-line p-4 space-y-3">
      <div>
        <h3 className="font-bold text-ink">{titulo}</h3>
        {nota && <p className="text-xs text-ink-2 mt-0.5">{nota}</p>}
      </div>
      {children}
    </section>
  )
}

function Area({ label, value, onChange, rows = 3, obligatorio, marcar, disabled }) {
  const falta = obligatorio && marcar && !value?.trim()
  return (
    <label className="block text-sm font-medium text-gray-700">{label}{obligatorio && <span className="text-red-600"> *</span>}
      <textarea rows={rows} disabled={disabled} maxLength={4000} value={value || ''} aria-required={obligatorio} aria-invalid={!!falta} onChange={(e) => onChange(e.target.value)} className={`${input} mt-1 font-normal disabled:!bg-gray-50 ${falta ? '!border-red-400 !bg-red-50' : ''}`} />
      {falta && <span className="block text-xs font-normal text-red-600">Este campo es obligatorio.</span>}
    </label>
  )
}

function Nota({ value, onChange, desde = 1, label }) {
  const notas = Array.from({ length: 6 - desde }, (_, i) => i + desde)
  return (
    <div className="flex gap-1" role="group" aria-label={label}>
      {notas.map((n) => {
        const activa = String(value ?? '') === String(n)
        return (
          <button key={n} type="button" aria-pressed={activa} title={ESCALA.find((e) => e.nota === n)?.detalle}
            onClick={() => onChange(activa ? '' : n)}
            className={`w-8 h-8 rounded-lg text-sm font-semibold border ${activa ? 'bg-[#8B5CF6] border-[#8B5CF6] text-white' : 'border-line text-gray-600 hover:border-[#8B5CF6]'}`}>
            {n}
          </button>
        )
      })}
    </div>
  )
}

const Escala = () => (
  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-2">
    {ESCALA.map((e) => <span key={e.nota}><b className="text-ink">{e.nota}{e.titulo && ` ${e.titulo}`}</b>: {e.detalle}</span>)}
  </div>
)

function Competencias({ competencias, datos, cambiar, labelObs, anterior }) {
  const poner = (c, k, v) => cambiar({ competencias: { ...datos.competencias, [c.id]: { ...datos.competencias?.[c.id], nombre: c.nombre, [k]: v } } })
  if (!competencias.length) return <p className="text-sm text-yellow-800 bg-yellow-50 rounded-lg px-3 py-2">Todavía no hay competencias. Se cargan una sola vez, desde «Competencias» en la lista de evaluaciones.</p>
  return competencias.map((c) => (
    <div key={c.id} className="grid gap-2 md:grid-cols-[1fr_auto_1.5fr] md:items-center border-t border-gray-100 pt-3">
      <span className="text-sm font-medium text-ink">{c.nombre}
        {anterior?.[c.id]?.nota && <span className="block text-xs font-normal text-ink-3">Nota del líder en esa evaluación: {anterior[c.id].nota}</span>}
      </span>
      <Nota label={`Nota de ${c.nombre}`} value={datos.competencias?.[c.id]?.nota} onChange={(v) => poner(c, 'nota', v)} />
      <input value={datos.competencias?.[c.id]?.obs || ''} maxLength={1000} onChange={(e) => poner(c, 'obs', e.target.value)} placeholder={labelObs} aria-label={`${labelObs}: ${c.nombre}`} className={input} />
    </div>
  ))
}

const Rotulo = ({ children }) => <span className="block h-5 text-xs font-medium text-ink-2">{children}</span>

function Objetivos({ datos, cambiar, r, marcar }) {
  const [idInicial] = useState(nuevoId)
  // Siempre hay al menos uno en pantalla, listo para escribir
  const objetivos = datos.objetivos?.length ? datos.objetivos : [{ id: idInicial }]
  const poner = (id, k, v) => cambiar({ objetivos: objetivos.map((o) => (o.id === id ? { ...o, [k]: v } : o)) })
  const [tope, setTope] = useState(null) // { id, max } cuando se quiso pasar de 100%
  const ponerPeso = (o, v) => {
    const otros = objetivos.reduce((t, x) => t + (x.id === o.id ? 0 : Number(x.peso) || 0), 0)
    const max = Math.max(0, Math.round((100 - otros) * 100) / 100)
    const pasado = Number(v) > max
    setTope(pasado ? { id: o.id, max } : null)
    poner(o.id, 'peso', pasado ? String(max) : Number(v) < 0 ? '0' : v)
  }
  const sacar = (o) => {
    if (!o.objetivo?.trim() || confirm('¿Sacar este objetivo?')) cambiar({ objetivos: objetivos.filter((x) => x.id !== o.id) })
  }
  const repartir = () => {
    if (objetivos.some((o) => o.peso) && !confirm('¿Reemplazar los pesos cargados por partes iguales?')) return
    setTope(null)
    const pesos = repartirPesos(objetivos.length)
    cambiar({ objetivos: objetivos.map((o, i) => ({ ...o, peso: String(pesos[i]) })) })
  }
  const falta = Math.round((100 - r.pesoTotal) * 100) / 100
  const color = falta === 0 ? '#22A06B' : falta < 0 ? '#E5484D' : '#F59E0B'
  return (
    <Caja titulo="1. Objetivos" nota="Escribí cada objetivo, cuánto pesa en el total y qué puntaje le das.">
      {objetivos.map((o, i) => (
        <div key={o.id} className="rounded-xl border border-line bg-gray-50/60 p-4 space-y-3">
          <div className="flex items-start gap-3">
            <span className="w-8 h-8 rounded-full bg-[#8B5CF6] text-white text-sm font-bold flex items-center justify-center shrink-0">{i + 1}</span>
            <textarea rows={2} maxLength={1000} value={o.objetivo || ''} onChange={(e) => poner(o.id, 'objetivo', e.target.value)}
              placeholder="¿Qué se tenía que lograr?" aria-label={`Objetivo ${i + 1}`} className={`${input} resize-y`} />
            <button onClick={() => sacar(o)} aria-label={`Sacar objetivo ${i + 1}`} title="Sacar" className="p-1.5 text-gray-400 hover:text-red-500"><Trash2 className="w-4 h-4" /></button>
          </div>
          {tope?.id === o.id && (
            <p role="status" className="sm:ml-11 text-xs text-orange-800 bg-orange-50 rounded-lg px-3 py-2">
              {tope.max > 0 ? `El máximo para este objetivo es ${mostrar(tope.max)}%, porque el total no puede pasar de 100%.` : 'Los otros objetivos ya suman 100%.'}{objetivos.length > 1 && ' Para darle más, bajá primero otro peso.'}
            </p>
          )}
          <div className="flex flex-wrap items-start gap-x-4 gap-y-3 sm:pl-11">
            <label><Rotulo>Peso</Rotulo>
              <span className="relative block w-24">
                <input type="number" min="0" max="100" value={o.peso ?? ''} onChange={(e) => ponerPeso(o, e.target.value)} aria-label={`Peso del objetivo ${i + 1}`} className={`${input} h-9 pr-7`} />
                <span className="absolute right-2.5 top-2 text-sm text-ink-3 pointer-events-none">%</span>
              </span>
            </label>
            <label><Rotulo>Fecha límite</Rotulo>
              <input type="date" value={o.fecha || ''} onChange={(e) => poner(o.id, 'fecha', e.target.value)} className={`${input} h-9 !w-40`} />
            </label>
            <label className="flex-1 min-w-52"><Rotulo>Situación actual</Rotulo>
              <input value={o.situacion || ''} maxLength={1000} onChange={(e) => poner(o.id, 'situacion', e.target.value)} placeholder="Ej: terminado, falta la última etapa" className={`${input} h-9`} />
            </label>
            <div><Rotulo>Puntaje</Rotulo>
              <Nota desde={0} label={`Puntaje del objetivo ${i + 1}`} value={o.puntaje} onChange={(v) => poner(o.id, 'puntaje', v)} />
              <span className="block text-[11px] text-ink-3 mt-1">1 baja · 3 media · 5 alta</span>
            </div>
          </div>
        </div>
      ))}

      <button onClick={() => cambiar({ objetivos: [...objetivos, { id: nuevoId() }] })}
        className="w-full flex items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-line hover:border-[#8B5CF6] py-2.5 text-sm font-semibold text-[#6D28D9]">
        <Plus className="w-4 h-4" />Agregar otro objetivo
      </button>

      <div className="rounded-xl border border-line p-3 space-y-2">
        <div className="flex items-center justify-between gap-3 flex-wrap text-sm">
          <span className="font-semibold text-ink">
            Peso total: {mostrar(r.pesoTotal)}%{' '}
            <span className="font-medium" style={{ color: falta === 0 ? '#15803D' : falta < 0 ? '#B91C1C' : '#B45309' }}>
              {falta === 0 ? '✓ Completo' : falta > 0 ? `Falta repartir ${mostrar(falta)}%` : `Te pasaste por ${mostrar(-falta)}%`}
            </span>
          </span>
          <button onClick={repartir} className="text-sm font-medium text-brand-600 hover:text-brand-700">Repartir en partes iguales</button>
        </div>
        <div className="h-2 rounded-full bg-gray-100 overflow-hidden"><div className="h-full rounded-full transition-all" style={{ width: `${Math.min(100, Math.max(0, r.pesoTotal))}%`, background: color }} /></div>
        {r.notaObjetivos != null && <p className="text-sm text-ink-2">Nota de los objetivos: <b className="text-ink">{mostrar(r.notaObjetivos)}</b> de 5</p>}
      </div>
      <Area label="Comentarios del líder" obligatorio marcar={marcar} value={datos.comentarios} onChange={(v) => cambiar({ comentarios: v })} />
    </Caja>
  )
}

function ParteLider({ ev, datos, cambiar, competencias, r, marcar }) {
  const plan = datos.plan || []
  const enLista = (clave, lista, id, k, v) => cambiar({ [clave]: lista.map((x) => (x.id === id ? { ...x, [k]: v } : x)) })
  const carrera = (id, k, v) => cambiar({ carrera: { ...datos.carrera, [id]: { ...datos.carrera?.[id], [k]: v } } })
  return (
    <>
      <Objetivos datos={datos} cambiar={cambiar} r={r} marcar={marcar} />

      <Caja titulo="2. Competencias" nota="Justificá cada nota en las observaciones.">
        <Escala />
        <Competencias competencias={competencias} datos={datos} cambiar={cambiar} labelObs="Observaciones" />
        <Area label="Resumen cualitativo" obligatorio marcar={marcar} value={datos.resumen} onChange={(v) => cambiar({ resumen: v })} />
      </Caja>

      <Caja titulo="3. Plan de acción" nota="Lo completan juntos el líder y el colaborador.">
        {plan.map((p) => (
          <div key={p.id} className="flex gap-2 flex-wrap border-t border-gray-100 pt-3">
            <input value={p.plan || ''} maxLength={500} onChange={(e) => enLista('plan', plan, p.id, 'plan', e.target.value)} placeholder="Plan / formación" aria-label="Plan o formación" className={`${input} !w-56`} />
            <input value={p.descripcion || ''} maxLength={1000} onChange={(e) => enLista('plan', plan, p.id, 'descripcion', e.target.value)} placeholder="Descripción" aria-label="Descripción del plan" className={`${input} !w-auto flex-1 min-w-48`} />
            <select value={p.estado || 'Pendiente'} onChange={(e) => enLista('plan', plan, p.id, 'estado', e.target.value)} aria-label="Estado del plan" className={`${input} !w-36`}>
              {ESTADOS_PLAN.map((s) => <option key={s}>{s}</option>)}
            </select>
            <button onClick={() => cambiar({ plan: plan.filter((x) => x.id !== p.id) })} aria-label="Sacar del plan" className="text-gray-300 hover:text-red-500"><Trash2 className="w-4 h-4" /></button>
          </div>
        ))}
        <button onClick={() => cambiar({ plan: [...plan, { id: nuevoId(), estado: 'Pendiente' }] })} className="flex items-center gap-1 text-sm font-medium text-brand-600 hover:text-brand-700"><Plus className="w-4 h-4" />Agregar acción</button>

        <h4 className="font-semibold text-ink text-sm pt-2">Desarrollo de carrera (opcional)</h4>
        {CARRERA.filter((c) => !c.soloSr || ev.es_senior).map((c) => {
          const x = datos.carrera?.[c.id] || {}
          return (
            <div key={c.id} className="space-y-2">
              <label className="flex items-center gap-2 text-sm text-gray-700"><input type="checkbox" checked={!!x.marca} onChange={(e) => carrera(c.id, 'marca', e.target.checked)} />{c.nombre}</label>
              {x.marca && (
                <div className="grid gap-2 md:grid-cols-2 pl-6">
                  <input value={x.conocimientos || ''} maxLength={1000} onChange={(e) => carrera(c.id, 'conocimientos', e.target.value)} placeholder="Conocimientos / experiencias" aria-label="Conocimientos y experiencias" className={input} />
                  <input value={x.pasos || ''} maxLength={1000} onChange={(e) => carrera(c.id, 'pasos', e.target.value)} placeholder="Próximos pasos" aria-label="Próximos pasos" className={input} />
                </div>
              )}
            </div>
          )
        })}
        <Area label="Observaciones" rows={2} value={datos.carrera_obs} onChange={(v) => cambiar({ carrera_obs: v })} />
      </Caja>
    </>
  )
}

function ParteAuto({ ev, datos, cambiar, competencias, anterior, cargando }) {
  if (cargando) return <p className="text-sm text-ink-2">Buscando la evaluación anterior...</p>
  const previo = anterior?.datos_lider || {}
  const objetivos = objetivosConTexto(previo)
  const plan = (previo.plan || []).filter((x) => x.plan?.trim() || x.descripcion?.trim())
  // Queda anotado sobre qué evaluación se hizo y el texto original, por si después cambia
  const guardar = (x) => cambiar({ ...x, ...(anterior && { sobre: { id: anterior.id, nombre: nombreEvaluacion(anterior) } }) })
  const poner = (grupo, id, fijo, k, v) => guardar({ [grupo]: { ...datos[grupo], [id]: { ...datos[grupo]?.[id], ...fijo, [k]: v } } })
  return (
    <>
      <div className="text-sm text-violet-800 bg-violet-50 rounded-lg px-3 py-2 space-y-1">
        <p><b>La autoevaluación es opcional.</b> No cambia el puntaje final ni frena el cierre.</p>
        {anterior ? <p>Se hace sobre la <b>{nombreEvaluacion(anterior)}</b>: cómo le fue desde entonces.</p>
          : <p>No hay una evaluación anterior de {ev.colaborador} en la app{esPrueba(ev) ? '' : '. Para que se evalúe sobre ella, cargala como «Nueva evaluación» en el año que corresponda, con el mismo nombre o legajo. Puede ser la de período de prueba'}.</p>}
      </div>
      {anterior && (
        <Caja titulo="1. Los objetivos de mi evaluación anterior" nota="¿Cuánto los cumpliste? De 0 a 5.">
          {!objetivos.length && <p className="text-sm text-ink-2">Esa evaluación no tiene objetivos cargados.</p>}
          {objetivos.map((o) => {
            const x = datos.objetivos?.[o.id] || {}
            const fijo = { nombre: o.objetivo, anterior: o.puntaje === '' ? null : o.puntaje ?? null }
            return (
              <div key={o.id} className="grid gap-2 md:grid-cols-[1fr_auto_1.5fr] md:items-center border-t border-gray-100 pt-3">
                <span className="text-sm font-medium text-ink">{o.objetivo}
                  {fijo.anterior != null && <span className="block text-xs font-normal text-ink-3">Puntaje del líder en esa evaluación: {fijo.anterior}</span>}
                </span>
                <Nota desde={0} label={`Mi puntaje: ${o.objetivo}`} value={x.puntaje} onChange={(v) => poner('objetivos', o.id, fijo, 'puntaje', v)} />
                <input value={x.comentario || ''} maxLength={1000} onChange={(e) => poner('objetivos', o.id, fijo, 'comentario', e.target.value)} placeholder="¿Cómo te fue?" aria-label={`Comentario: ${o.objetivo}`} className={input} />
              </div>
            )
          })}
          {plan.length > 0 && <h4 className="font-semibold text-ink text-sm pt-2">El plan de acción que acordamos</h4>}
          {plan.map((x) => {
            const nombre = [x.plan, x.descripcion].filter((t) => t?.trim()).join(': ')
            return (
              <label key={x.id} className="grid gap-2 md:grid-cols-2 md:items-center border-t border-gray-100 pt-3 text-sm font-medium text-ink">{nombre}
                <input value={datos.plan?.[x.id]?.comentario || ''} maxLength={1000} onChange={(e) => poner('plan', x.id, { nombre }, 'comentario', e.target.value)} placeholder="¿Qué hiciste?" className={`${input} font-normal`} />
              </label>
            )
          })}
        </Caja>
      )}
      <Caja titulo={`${anterior ? 2 : 1}. Mis competencias`} nota={anterior ? '¿Cómo estás hoy en cada una, comparado con esa evaluación?' : undefined}>
        <Escala />
        <Competencias competencias={competencias} datos={datos} cambiar={guardar} labelObs="¿Por qué esa nota?" anterior={previo.competencias} />
      </Caja>
      <Caja titulo={`${anterior ? 3 : 2}. En mis palabras`}>
        <Area label={anterior ? 'Logros desde la evaluación anterior' : 'Logros'} value={datos.logros} onChange={(v) => guardar({ logros: v })} />
        <Area label="Qué quiero mejorar" value={datos.mejoras} onChange={(v) => guardar({ mejoras: v })} />
        <Area label="Qué necesito de mi líder o de la empresa" value={datos.necesita} onChange={(v) => guardar({ necesita: v })} />
      </Caja>
    </>
  )
}

function Cierre({ soy, cerrada, lider, auto, cambiarLider, cambiarAuto, competencias, r, liderLista, marcar, feedback, setFeedback }) {
  const vacio = (v) => v === '' || v == null
  const abierta = liderLista || !!auto.comentarios_finales?.trim() || !!feedback
  const responder = (v) => {
    cambiarAuto({ comentarios_finales: v, comentarios_el: null })
    if (!v.trim()) setFeedback('')
    else if (!feedback) setFeedback(hoy())
  }
  const comp = competencias.map((c) => ({ id: c.id, nombre: c.nombre, a: auto.competencias?.[c.id]?.nota, l: lider.competencias?.[c.id]?.nota }))
  const obj = autoObjetivos(auto).map((o) => ({ id: o.id, nombre: o.nombre, a: o.puntaje, l: o.anterior }))
  const tablas = [
    { titulo: `Objetivos${auto.sobre ? ` de la ${auto.sobre.nombre}` : ' anteriores'}`, columna: 'Líder (anterior)', filas: obj },
    { titulo: 'Competencias', columna: 'Líder (hoy)', filas: comp.some((f) => !vacio(f.a)) ? comp : [] },
  ].filter((t) => t.filas.length)
  return (
    <>
      <Caja titulo="Puntaje final" nota="80% objetivos + 20% competencias ± ajuste actitudinal.">
        <div className="flex gap-3 flex-wrap items-stretch">
          {[['Objetivos', mostrar(r.notaObjetivos)], ['Competencias', mostrar(r.notaCompetencias)]].map(([t, v]) => (
            <div key={t} className="border border-line rounded-xl px-4 py-2 min-w-32"><div className="text-xs text-ink-2">{t}</div><div className="text-xl font-bold text-ink">{v}</div></div>
          ))}
          <label className="border border-line rounded-xl px-4 py-2 text-xs text-ink-2">Ajuste actitudinal
            <select value={lider.ajuste ?? '0'} disabled={cerrada || (soy !== 'rrhh' && soy !== 'lider')} onChange={(e) => cambiarLider({ ajuste: e.target.value })} className={`${input} block mt-1`}>
              {['-0.5', '-0.4', '-0.3', '-0.2', '-0.1', '0', '0.1', '0.2', '0.3', '0.4', '0.5'].map((v) => <option key={v} value={v}>{Number(v) > 0 ? '+' : ''}{v.replace('.', ',')}</option>)}
            </select>
          </label>
          <div className="border-2 border-[#8B5CF6] rounded-xl px-4 py-2 min-w-32"><div className="text-xs text-ink-2">Final</div>
            <div className="text-xl font-bold text-ink">{mostrar(r.final)} {r.resultado && <span className={`text-xs px-2 py-1 rounded-full align-middle ${RESULTADOS[r.resultado]}`}>{r.resultado}</span>}</div>
          </div>
        </div>
        {r.faltantes.length > 0 && soy !== 'colaborador' && <p className="text-sm text-yellow-800 bg-yellow-50 rounded-lg px-3 py-2">Para calcularlo falta: {r.faltantes.join('; ')}.</p>}
      </Caja>

      <Caja titulo="Autoevaluación y líder, lado a lado" nota="Se marcan las diferencias de 2 puntos o más, para conversarlas.">
        {!tablas.length && <p className="text-sm text-ink-2">No hay autoevaluación cargada. Es opcional: se puede cerrar igual.</p>}
        {tablas.map((t) => (
          <table key={t.titulo} className="w-full text-sm">
            <thead><tr className="text-left text-xs text-ink-2"><th className="py-1">{t.titulo}</th><th className="text-center w-28">Autoevaluación</th><th className="text-center w-28">{t.columna}</th></tr></thead>
            <tbody>
              {t.filas.map((f) => (
                <tr key={f.id} className={`border-t border-gray-100 ${!vacio(f.a) && !vacio(f.l) && Math.abs(f.a - f.l) >= 2 ? 'bg-orange-50' : ''}`}>
                  <td className="py-2 pr-2">{f.nombre}</td><td className="text-center font-semibold">{vacio(f.a) ? '—' : f.a}</td><td className="text-center font-semibold">{vacio(f.l) ? '—' : f.l}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ))}
      </Caja>

      <Caja titulo="Respuesta del colaborador al feedback" nota="Es obligatoria: sin ella la evaluación no queda Completa.">
        {!abierta && <p className="text-sm text-yellow-800 bg-yellow-50 rounded-lg px-3 py-2">Se completa cuando la parte del líder está terminada.</p>}
        <Area label="Comentarios finales del colaborador" obligatorio marcar={marcar} disabled={!abierta || cerrada || (soy !== 'rrhh' && soy !== 'colaborador')} value={auto.comentarios_finales} onChange={responder} />
        {soy !== 'rrhh' ? <p className="text-sm text-ink-2">{cerrada ? `Respondió el ${fechaCorta(feedback)}.` : soy === 'colaborador' && abierta ? 'Escribilos y tocá «Enviar mi respuesta». Después no se puede cambiar.' : ''}</p> : <>
        <label className="block text-sm font-medium text-gray-700">Fecha en que respondió<span className="text-red-600"> *</span>
          <input type="date" max={hoy()} disabled={!abierta} value={feedback} onChange={(e) => setFeedback(e.target.value)} className={`${input} !w-44 block mt-1 font-normal`} />
        </label>
        <p className="text-xs text-ink-2">Se pone sola la de hoy al escribir los comentarios. Si respondió otro día, corregila.</p>
        </>}
      </Caja>
    </>
  )
}

/** soy: 'rrhh' toca todo; 'lider' y 'colaborador', solo su parte; 'anterior' solo mira. "todas" son las evaluaciones que esa persona puede ver. */
export default function EvaluacionDetalle({ ev, lista, soy = 'rrhh', vistaPrevia, todas, onVolver, onGuardado }) {
  const esRrhh = soy === 'rrhh'
  const cerrada = !esRrhh && (estadoDe(ev).texto === 'Completa' || soy === 'anterior')
  const [parte, setParte] = useState(soy !== 'colaborador' ? 'lider' : ev.lider_lista ? 'cierre' : 'auto')
  const [lider, setLider] = useState(ev.datos_lider || {})
  const [auto, setAuto] = useState(ev.datos_auto || {})
  const [listas, setListas] = useState({ lider_lista: !!ev.lider_lista, auto_lista: !!ev.auto_lista })
  const [feedback, setFeedback] = useState(fechaRespuesta(ev))
  const [cambios, setCambios] = useState({}) // solo se guarda lo que se tocó
  const [guardando, setGuardando] = useState(false)
  const [mensaje, setMensaje] = useState(null)
  const [marcar, setMarcar] = useState(false) // resaltar los obligatorios vacíos
  const [previa, setPrevia] = useState({ cargando: true, ev: null })
  useEffect(() => {
    let vivo = true
    const buscar = todas ? Promise.resolve({ data: todas }) : supabase.from('evaluaciones_personales').select('*').lte('year', ev.year)
    buscar.then(({ data, error }) => {
      if (!vivo) return
      setPrevia({ cargando: false, ev: error ? null : buscarAnterior(ev, data || []) })
      if (error) setMensaje({ error: true, texto: `No se pudo buscar la evaluación anterior: ${error.message}` })
    })
    return () => { vivo = false }
  }, [ev, todas])

  const tocar = (k) => { setCambios((c) => ({ ...c, [k]: true })); setMensaje(null) }
  const cambiarLider = (x) => { setLider((d) => ({ ...d, ...x })); tocar('datos_lider') }
  const cambiarAuto = (x) => { setAuto((d) => ({ ...d, ...x })); tocar('datos_auto') }
  const hayCambios = Object.keys(cambios).length > 0

  const competencias = competenciasDe(lista, lider, auto)
  const r = calcular(lider, competenciasDe(lista, lider))
  const est = estadoDe(ev) // lo guardado: no cambia mientras se escribe

  // Se puede guardar a medias, pero no dar por terminada la parte del líder ni cerrar sin esto.
  // En la de período de prueba los objetivos y las notas no son obligatorios.
  const faltan = [!lider.comentarios?.trim() && 'los comentarios del líder', !lider.resumen?.trim() && 'el resumen cualitativo', ...(esPrueba(ev) ? [] : r.faltantes)].filter(Boolean)
  const pedirFaltantes = () => {
    setMarcar(true); setParte('lider')
    setMensaje({ error: true, texto: `Para terminar falta: ${faltan.join('; ')}.` })
  }

  // Líderes y colaboradores guardan solo su parte; las fechas las pone la base
  const guardarMiParte = async (terminada, datosLider, responde) => {
    const respuesta = auto.comentarios_finales?.trim()
    setGuardando(true)
    const { error } = await supabase.rpc('guardar_mi_evaluacion', {
      evaluacion: ev.id, datos: soy === 'lider' ? datosLider : auto, terminada, respuesta: responde ? respuesta : null, // solo al tocar Enviar mi respuesta: eso cierra la evaluación
    })
    setGuardando(false)
    if (error) { setMensaje({ error: true, texto: `No se guardó: ${error.message}` }); return false }
    setCambios({})
    onGuardado()
    return true
  }
  // "cambio": lo que se termina o se vuelve a abrir junto con el guardado. Devuelve si se pudo.
  const guardar = async (cambio = {}) => {
    if (vistaPrevia) return false
    const nuevas = { ...listas, ...cambio.listas }
    const suLider = { ...lider, ...cambio.lider }
    if (!esRrhh) return guardarMiParte(soy === 'lider' ? nuevas.lider_lista : nuevas.auto_lista, suLider, cambio.responde)
    if ((nuevas.lider_lista || feedback) && faltan.length) { pedirFaltantes(); return false }
    const respondio = !!auto.comentarios_finales?.trim()
    const problema = nuevas.lider_lista && !suLider.completada_el ? ['lider', 'Falta la fecha en que el líder completó la evaluación.']
      : suLider.completada_el > hoy() ? ['lider', 'La fecha del líder no puede ser futura.']
        : feedback && !respondio ? ['cierre', 'Faltan los comentarios finales del colaborador.']
          : respondio && !feedback ? ['cierre', 'Falta la fecha en que respondió el colaborador.']
            : feedback > hoy() ? ['cierre', 'La fecha de la respuesta no puede ser futura.']
              : feedback && suLider.completada_el > feedback ? ['cierre', 'La respuesta del colaborador no puede ser anterior a la fecha en que el líder completó la evaluación.'] : null
    if (problema) { setMarcar(true); setParte(problema[0]); setMensaje({ error: true, texto: problema[1] }); return false }
    const todo = { datos_lider: suLider, datos_auto: auto, ...nuevas, fecha_feedback: feedback || null }
    const datos = Object.fromEntries([...new Set([...Object.keys(cambios), ...Object.keys(cambio.listas || {}), ...(cambio.lider ? ['datos_lider'] : [])])].map((k) => [k, todo[k]]))
    setGuardando(true)
    const { error } = await supabase.from('evaluaciones_personales').update({ ...datos, updated_at: new Date().toISOString() }).eq('id', ev.id)
    setGuardando(false)
    if (error) { setMensaje({ error: true, texto: `No se guardó: ${error.message}` }); return false }
    setCambios({})
    onGuardado()
    return true
  }
  const volver = () => { if (!hayCambios || vistaPrevia || confirm('Hay cambios sin guardar. ¿Salir igual?')) onVolver() }
  const bajar = async () => {
    if (hayCambios && !esRrhh) { setMensaje({ error: true, texto: 'Guardá los cambios antes de bajar el PDF.' }); return }
    try { await bajarPdfEvaluacion({ ...ev, ...listas, datos_lider: lider, datos_auto: auto, fecha_feedback: feedback }, competencias) }
    catch (e) { setMensaje({ error: true, texto: `No se pudo hacer el PDF: ${e.message}` }) }
  }
  const miParte = esRrhh || (!cerrada && (soy === 'lider' ? parte === 'lider' : parte === 'auto'))
  const esperando = soy === 'colaborador' && parte !== 'auto' && !ev.lider_lista ? 'Lo vas a ver cuando tu líder termine su parte.'
    : (soy === 'lider' || soy === 'anterior') && parte === 'auto' && !ev.auto_lista ? 'El colaborador no terminó su autoevaluación. Es opcional.' : ''

  const claveMia = parte === 'lider' ? 'lider_lista' : 'auto_lista'
  const terminada = parte !== 'cierre' && listas[claveMia]
  const aplicar = async (cambio, texto) => {
    if (!await guardar(cambio)) return
    if (cambio?.listas) setListas((s) => ({ ...s, ...cambio.listas }))
    if (cambio?.lider) setLider((l) => ({ ...l, ...cambio.lider }))
    setMensaje({ texto })
  }
  const seguirDespues = () => aplicar(undefined, terminada || parte === 'cierre' ? 'Guardado.' : 'Guardado. Todavía no está terminada: podés seguir cuando quieras.')
  const terminar = () => {
    if (parte === 'lider' && faltan.length) { pedirFaltantes(); return }
    if (!confirm(parte === 'lider' ? `¿Terminar la evaluación? ${soy === 'lider' ? ev.colaborador : 'El colaborador'} la va a poder leer y responder.` : '¿Terminar la autoevaluación? El líder la va a poder ver.')) return
    aplicar({ listas: { [claveMia]: true }, ...(parte === 'lider' && { lider: { completada_el: hoy() } }) }, parte === 'lider' ? 'Terminada. El colaborador ya la puede leer.' : 'Terminada. El líder ya la puede ver.')
  }
  const reabrir = () => {
    if (parte === 'lider' && feedback) { setMensaje({ error: true, texto: 'El colaborador ya respondió. Corregí lo que haga falta y tocá «Guardar cambios».' }); return }
    if (!confirm(parte === 'lider' ? '¿Volver a abrirla? El colaborador deja de verla hasta que la termines de nuevo.' : '¿Volver a abrirla? El líder deja de verla hasta que se termine de nuevo.')) return
    aplicar({ listas: { [claveMia]: false }, ...(parte === 'lider' && { lider: { completada_el: null } }) }, 'Quedó abierta para corregir.')
  }
  const enviarRespuesta = () => {
    if (!auto.comentarios_finales?.trim()) { setMarcar(true); setMensaje({ error: true, texto: 'Escribí tus comentarios finales para poder enviar la respuesta.' }); return }
    if (confirm('¿Enviar tu respuesta? La evaluación queda cerrada y después no se puede cambiar.')) aplicar({ responde: true }, 'Listo, se envió tu respuesta.')
  }
  const PRINCIPAL = 'flex items-center gap-1.5 bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold px-4 py-2 rounded-lg disabled:opacity-50'
  const SECUNDARIO = 'flex items-center gap-1.5 border border-brand-600 text-brand-600 bg-white hover:bg-brand-50 text-sm font-medium px-4 py-2 rounded-lg disabled:opacity-50'
  // Se muestran arriba y al final: guardar para seguir otro día, o terminar
  const botones = cerrada ? null : parte === 'cierre'
    ? soy === 'colaborador' ? listas.lider_lista && <button type="button" onClick={enviarRespuesta} disabled={guardando || vistaPrevia} className={PRINCIPAL}><Send className="w-4 h-4" />{guardando ? 'Enviando...' : 'Enviar mi respuesta'}</button>
      : esRrhh && <button type="button" onClick={seguirDespues} disabled={!hayCambios || guardando} className={PRINCIPAL}><Save className="w-4 h-4" />{guardando ? 'Guardando...' : 'Guardar'}</button>
    : !miParte ? null : terminada ? <>
      <button type="button" onClick={reabrir} disabled={guardando || vistaPrevia} className={SECUNDARIO}>Volver a abrirla</button>
      <button type="button" onClick={seguirDespues} disabled={!hayCambios || guardando || vistaPrevia} className={PRINCIPAL}><Save className="w-4 h-4" />{guardando ? 'Guardando...' : 'Guardar cambios'}</button>
    </> : <>
      <button type="button" onClick={seguirDespues} disabled={!hayCambios || guardando || vistaPrevia} className={SECUNDARIO}><Save className="w-4 h-4" />Guardar y seguir después</button>
      <button type="button" onClick={terminar} disabled={guardando || vistaPrevia} className={PRINCIPAL}><Check className="w-4 h-4" />{guardando ? 'Guardando...' : parte === 'lider' ? 'Terminar evaluación' : 'Terminar autoevaluación'}</button>
    </>

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-xl border border-line p-4 flex items-center gap-3 flex-wrap sticky top-0 z-10">
        <button onClick={volver} aria-label="Volver a la lista" className="text-gray-400 hover:text-brand-600"><ArrowLeft className="w-5 h-5" /></button>
        <div className="flex-1 min-w-40">
          <h3 className="font-bold text-ink text-lg leading-tight">{ev.colaborador} <span className={`text-xs font-medium px-2 py-1 rounded-full align-middle ${est.clase}`}>{est.texto}</span></h3>
          <p className="text-xs text-ink-2">{[nombreEvaluacion(ev), ev.puesto, ev.area, ev.lider && `Líder: ${ev.lider}`].filter(Boolean).join(' · ')}</p>
        </div>
        {mensaje && <span role="status" className={`text-sm ${mensaje.error ? 'text-red-600' : 'text-green-700'}`}>{mensaje.texto}</span>}
        {hayCambios && <span className="text-xs text-orange-700">{vistaPrevia ? 'Vista previa: no se guarda' : 'Sin guardar'}</span>}
        <button onClick={bajar} className="flex items-center gap-1.5 border border-line hover:border-brand-300 text-gray-700 text-sm font-medium px-3 py-2 rounded-lg"><FileText className="w-4 h-4" />PDF</button>
        {botones}
      </div>

      <div className="flex gap-2 flex-wrap">
        {[['lider', 'Líder', UserCheck], ['auto', 'Autoevaluación (opcional)', User], ['cierre', 'Cierre y feedback', Flag]].map(([id, label, Icono]) => (
          <button key={id} onClick={() => setParte(id)} className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium ${parte === id ? 'bg-brand-600 text-white' : 'bg-white border border-line text-gray-600 hover:border-brand-300'}`}>
            <Icono className="w-4 h-4" />{label}
          </button>
        ))}
      </div>

      {esperando ? <p className="bg-white rounded-xl border border-line p-6 text-sm text-ink-2 text-center">{esperando}</p> : <>
      {/* La parte del otro se ve, pero no se puede tocar */}
      <fieldset disabled={!miParte} className="contents">
      {parte === 'lider' && <ParteLider ev={ev} datos={lider} cambiar={cambiarLider} competencias={competencias} r={r} marcar={marcar} />}
      {parte === 'auto' && <ParteAuto ev={ev} datos={auto} cambiar={cambiarAuto} competencias={competencias} anterior={previa.ev} cargando={previa.cargando} />}
      </fieldset>
      {parte === 'cierre' && <Cierre soy={soy} cerrada={cerrada} lider={lider} auto={auto} cambiarLider={cambiarLider} cambiarAuto={cambiarAuto} competencias={competencias} r={r} liderLista={listas.lider_lista} marcar={marcar && (esRrhh || soy === 'colaborador')} feedback={feedback} setFeedback={(v) => { setFeedback(v); tocar('fecha_feedback') }} />}
      </>}

      {botones && !esperando && (
        <div className="flex items-center gap-3 flex-wrap bg-white rounded-xl border border-line p-4">
          <p className="flex-1 min-w-52 text-sm text-ink-2">{parte === 'cierre' ? (soy === 'colaborador' ? 'Cuando la envíes, queda la fecha de hoy y la evaluación se cierra.' : 'Cuando estén los comentarios y la fecha, guardá para cerrar la evaluación.')
            : terminada ? (parte === 'lider' ? `Terminada${lider.completada_el ? ` el ${fechaCorta(lider.completada_el)}` : ''}. El colaborador la puede leer.` : 'Terminada. El líder la puede ver.')
              : `${parte === 'lider' ? 'El colaborador' : 'El líder'} no la ve hasta que toques «${parte === 'lider' ? 'Terminar evaluación' : 'Terminar autoevaluación'}».`}</p>
          {parte === 'lider' && terminada && esRrhh && (
            <label className="flex items-center gap-2 text-sm font-medium text-ink">Fecha en que la completó
              <input type="date" max={hoy()} value={lider.completada_el || ''} onChange={(e) => cambiarLider({ completada_el: e.target.value || null })} className={`${input} !w-44 font-normal`} />
            </label>
          )}
          {botones}
          {mensaje && <p className={`w-full text-sm ${mensaje.error ? 'text-red-600' : 'text-green-700'}`}>{mensaje.texto}</p>}
        </div>
      )}
    </div>
  )
}
