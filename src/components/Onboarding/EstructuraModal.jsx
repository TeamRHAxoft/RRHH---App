import { useState } from 'react'
import { ChevronRight, Plus, Trash2, X } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { EMPRESAS, hijos, leerNombres, mismoNombre, pasosDe } from '../../lib/estructuraOnboarding'

const TABLA = 'onboarding_estructura'
const NIVELES = {
  area: { uno: 'el área', nueva: 'Agregar áreas', ejemplo: 'Marketing\nLegales' },
  equipo: { uno: 'el equipo', nueva: 'Agregar equipos', ejemplo: 'Equipo A\nEquipo B' },
  puesto: { uno: 'el puesto', nueva: 'Agregar puestos', ejemplo: 'Programador\nQA' },
}
const ok = ({ error }) => { if (error) throw new Error(error.message) }
const enLugar = (q, f) => {
  let r = q.eq('empresa', f.empresa).eq('area', f.area)
  if (f.equipo) r = r.eq('equipo', f.equipo)
  if (f.puesto) r = r.eq('puesto', f.puesto)
  return r
}

function Lista({ nivel, titulo, nota, donde, filas, pasos, hacer, ocupado, onEntrar }) {
  const [texto, setTexto] = useState('')
  const todas = hijos(filas, nivel, donde)
  const { uno, nueva, ejemplo } = NIVELES[nivel]
  const nombres = leerNombres(texto).filter((n) => !todas.some((f) => !f.oculto && mismoNombre(f[nivel], n)))
  const cuantos = (f) => { const n = pasosDe(pasos, f).filter((p) => nivel !== 'puesto' || (p.equipo || null) === f.equipo || !f.equipo).length; return n === 1 ? '1 paso' : `${n} pasos` }

  const agregar = (e) => {
    e.preventDefault()
    hacer(async () => {
      let orden = Math.max(0, ...filas.map((f) => f.orden))
      const nuevas = []
      for (const n of nombres) {
        const quitada = todas.find((f) => f.oculto && mismoNombre(f[nivel], n))
        // Si se había quitado, vuelve con todo lo que tenía
        if (quitada) ok(await supabase.from(TABLA).update({ oculto: false }).eq('id', quitada.id))
        else nuevas.push({ empresa: donde.empresa, area: donde.area || null, equipo: donde.equipo || null, puesto: null, [nivel]: n, orden: ++orden })
      }
      if (nuevas.length) ok(await supabase.from(TABLA).insert(nuevas))
      setTexto('')
    })
  }
  const renombrar = (f, campo) => {
    const n = campo.value.replace(/\s+/g, ' ').trim()
    if (!n || n === f[nivel]) { campo.value = f[nivel]; return }
    // Un puesto de toda el área tampoco puede repetir el de uno de sus equipos
    const otra = (nivel === 'puesto' ? filas.filter((x) => x.puesto && x.empresa === f.empresa && x.area === f.area && (!f.equipo || !x.equipo || x.equipo === f.equipo)) : todas)
      .find((x) => x.id !== f.id && mismoNombre(x[nivel], n))
    if (otra) {
      campo.value = f[nivel]
      hacer(async () => { throw new Error(otra.oculto ? `«${otra[nivel]}» ya existió y se quitó. Para usarlo, agregalo de nuevo.` : `«${otra[nivel]}» ya está en la lista.`) })
      return
    }
    // Primero los pasos y después la lista: si se corta en el medio, repetir el cambio lo completa
    hacer(async () => {
      ok(await enLugar(supabase.from('onboarding_recursos').update({ [nivel]: n }), f))
      ok(await enLugar(supabase.from('onboarding_recorridos').update({ [nivel]: n }), f))
      ok(await enLugar(supabase.from(TABLA).update({ [nivel]: n }), f))
    })
  }
  const quitar = (f) => {
    const n = pasosDe(pasos, f).length
    if (!confirm(`¿Quitar ${uno} «${f[nivel]}»? Deja de aparecer en Onboarding.${n ? ` Los pasos cargados (${n}) no se borran:` : ''} Si lo volvés a agregar con el mismo nombre, vuelve como estaba.`)) return
    hacer(async () => ok(await supabase.from(TABLA).update({ oculto: true }).eq('id', f.id)))
  }

  return (
    <section aria-label={titulo} className="space-y-2">
      <div><h4 className="font-bold text-ink text-sm">{titulo}</h4>{nota && <p className="text-xs text-ink-2">{nota}</p>}</div>
      <ul className="border border-line rounded-xl divide-y divide-line">
        {!todas.some((f) => !f.oculto) && <li className="p-3 text-sm text-ink-2">Todavía no hay.</li>}
        {todas.filter((f) => !f.oculto).map((f) => (
          <li key={f.id} className="flex items-center gap-2 px-3 py-1.5 flex-wrap">
            <input key={f[nivel]} defaultValue={f[nivel]} maxLength={100} disabled={ocupado} onBlur={(e) => renombrar(f, e.target)} onKeyDown={(e) => e.key === 'Enter' && e.target.blur()}
              aria-label={`Nombre de ${uno} ${f[nivel]}`} className="flex-1 min-w-32 text-sm rounded px-2 py-1 -ml-2 border border-transparent hover:border-line focus:border-brand-300 focus:outline-none bg-transparent" />
            <span className="text-xs text-ink-3">{cuantos(f)}</span>
            {onEntrar && <button type="button" onClick={() => onEntrar(f)} aria-label={`${nivel === 'area' ? 'Equipos y puestos' : 'Puestos'} de ${f[nivel]}`}
              className="flex items-center gap-1 text-sm font-medium text-brand-600 hover:bg-brand-50 rounded-lg px-2 py-1">{nivel === 'area' ? 'Equipos y puestos' : 'Puestos'}<ChevronRight className="w-4 h-4" /></button>}
            <button type="button" onClick={() => quitar(f)} disabled={ocupado} aria-label={`Quitar ${uno} ${f[nivel]}`} title="Quitar" className="p-1.5 text-gray-400 hover:text-red-500"><Trash2 className="w-4 h-4" /></button>
          </li>
        ))}
      </ul>
      <form onSubmit={agregar} className="flex items-end gap-2">
        <label className="flex-1 text-xs text-ink-2">{nueva}, una por renglón
          <textarea rows={2} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={ejemplo} className="w-full mt-1 border border-gray-300 rounded-lg px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-brand-400 bg-white resize-y" /></label>
        <button disabled={ocupado || !nombres.length} aria-label={nueva} className="flex items-center gap-1.5 bg-brand-600 hover:bg-brand-700 text-white rounded-lg px-4 py-2 text-sm font-medium disabled:opacity-50"><Plus className="w-4 h-4" />Agregar</button>
      </form>
      {texto.trim() && !nombres.length && <p className="text-xs text-ink-2">Ya está en la lista.</p>}
    </section>
  )
}

/** RRHH agrega, corrige o quita áreas, equipos y puestos. Los cambios se guardan en el momento. */
export default function EstructuraModal({ empresa, areaInicial, filas, pasos, recargar, onClose }) {
  const [ids, setIds] = useState({ area: areaInicial, equipo: null }) // ids de las filas abiertas: así un cambio de nombre no las pierde
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const area = filas.find((f) => f.id === ids.area && !f.oculto), equipo = area && filas.find((f) => f.id === ids.equipo && !f.oculto)
  const hacer = async (f) => {
    setOcupado(true); setError('')
    try { await f() } catch (e) { setError(e.message) }
    await recargar()
    setOcupado(false)
  }
  const comun = { filas, pasos, hacer, ocupado }
  const camino = [{ nombre: EMPRESAS.find((e) => e.id === empresa).nombre, ir: { area: null, equipo: null } }, area && { nombre: area.area, ir: { area: area.id, equipo: null } }, equipo && { nombre: equipo.equipo }].filter(Boolean)

  return (
    <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50 p-4">
      <div role="dialog" aria-label="Áreas, equipos y puestos" className="bg-white rounded-2xl shadow-xl w-full max-w-xl max-h-[92vh] flex flex-col">
        <div className="flex items-start justify-between p-5 border-b">
          <div>
            <h3 className="font-bold text-ink">Áreas, equipos y puestos</h3>
            <nav aria-label="Dónde estás" className="text-sm text-ink-2 flex flex-wrap items-center gap-1">
              {camino.map((c, i) => (i === camino.length - 1 ? <b key={i} className="text-ink">{c.nombre}</b>
                : <span key={i} className="flex items-center gap-1"><button type="button" onClick={() => setIds(c.ir)} className="text-brand-600 hover:underline">{c.nombre}</button><ChevronRight className="w-3 h-3" /></span>))}
            </nav>
          </div>
          <button onClick={onClose} aria-label="Cerrar" className="text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
        </div>
        <div className="p-5 space-y-6 overflow-y-auto">
          {error && <p role="alert" className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
          {!area ? <Lista key="areas" nivel="area" titulo="Áreas" nota="Para cambiar un nombre, escribí encima. Los pasos cargados siguen en su lugar." donde={{ empresa }} onEntrar={(f) => setIds({ area: f.id, equipo: null })} {...comun} />
            : !equipo ? <>
              <Lista key={`e${area.id}`} nivel="equipo" titulo={`Equipos de ${area.area}`} donde={{ empresa, area: area.area }} onEntrar={(f) => setIds({ area: area.id, equipo: f.id })} {...comun} />
              <Lista key={`p${area.id}`} nivel="puesto" titulo="Puestos de toda el área" nota="Aparecen en todos sus equipos." donde={{ empresa, area: area.area }} {...comun} />
            </> : <Lista key={`q${equipo.id}`} nivel="puesto" titulo={`Puestos solo de ${equipo.equipo}`} nota="Se suman a los puestos de toda el área." donde={{ empresa, area: area.area, equipo: equipo.equipo }} {...comun} />}
        </div>
        <div className="border-t p-4 flex items-center justify-between gap-3"><p className="text-xs text-ink-2">Los cambios se guardan en el momento.</p><button type="button" onClick={onClose} className="bg-brand-600 hover:bg-brand-700 text-white rounded-lg px-5 py-2 text-sm font-medium">Listo</button></div>
      </div>
    </div>
  )
}
