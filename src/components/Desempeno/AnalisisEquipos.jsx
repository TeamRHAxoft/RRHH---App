import { useEffect, useState } from 'react'
import { FileDown, ThumbsUp, Wrench, Gauge, Target, Star, Users } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import TarjetasResumen from '../common/TarjetasResumen'
import { mostrar, RESULTADOS } from '../../lib/evaluacionPersonal'
import { paraAnalizar, equiposDe, delEquipo, analizar, compararEquipos, bajarPdfAnalisis, conSigno, CRITERIO } from '../../lib/analisisDesempeno'

function Caja({ titulo, nota, children }) {
  return (
    <section className="bg-white rounded-xl border border-line p-4">
      <h3 className="font-bold text-ink flex items-center gap-2">{titulo}</h3>
      {nota && <p className="text-xs text-ink-2 mt-0.5">{nota}</p>}
      <div className="mt-3">{children}</div>
    </section>
  )
}

const Dif = ({ n }) => <span className={`font-semibold whitespace-nowrap ${n > 0 ? 'text-green-700' : n < 0 ? 'text-red-700' : 'text-ink-2'}`}>{conSigno(n)}</span>

function Tabla({ columnas, filas }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead><tr className="text-left text-xs text-ink-2">{columnas.map((c) => <th key={c} className="px-2 py-2">{c}</th>)}</tr></thead>
        <tbody>{filas.map((f, i) => <tr key={i} className="border-t border-line align-top">{f.map((v, j) => <td key={j} className={`px-2 py-2 whitespace-pre-line ${j ? '' : 'font-medium text-ink'}`}>{v}</td>)}</tr>)}</tbody>
      </table>
    </div>
  )
}

function Hallazgos({ items, obs, vacio, comparar, esGeneral }) {
  if (!items.length) return <p className="text-sm text-ink-2">{vacio}</p>
  return (
    <ul className="space-y-3">
      {items.map((c) => (
        <li key={c.clave} className="border-t border-gray-100 pt-3 first:border-0 first:pt-0">
          <div className="flex justify-between gap-3 text-sm">
            <span className="font-semibold text-ink">{c.nombre}</span>
            <span className="whitespace-nowrap"><b>{mostrar(c.prom)}</b>{comparar && c.dif != null && <> · <Dif n={c.dif} /></>}</span>
          </div>
          {c.bajas > 0 && <p className="text-xs text-ink-2">{c.bajas} de {c.n} con nota 1 o 2</p>}
          {c[obs].length > 0 && (
            <details className="mt-1 text-sm" open={!esGeneral && c[obs].length <= 3}>
              <summary className="cursor-pointer text-xs font-medium text-brand-600">Observaciones del líder ({c[obs].length})</summary>
              <ul className="mt-1 space-y-1 text-ink-2">{c[obs].map((v, i) => <li key={i}><b className="text-ink">{v.persona}</b>{esGeneral && ` (${v.equipo})`}: {v.obs}</li>)}</ul>
            </details>
          )}
        </li>
      ))}
    </ul>
  )
}

export default function AnalisisEquipos({ year }) {
  const [datos, setDatos] = useState(null)
  const [error, setError] = useState('')
  const [equipo, setEquipo] = useState(null) // null = general
  const [comparar, setComparar] = useState(false)
  const [bajando, setBajando] = useState(false)

  useEffect(() => {
    let vivo = true
    Promise.all([
      supabase.from('evaluaciones_personales').select('*').in('year', [year, year - 1]),
      supabase.from('evaluacion_competencias').select('*').order('orden'),
    ]).then(([e, c]) => {
      if (!vivo) return
      const err = e.error || c.error
      if (err) setError(`No se pudo cargar el análisis: ${err.message}`)
      else setDatos({ evs: e.data || [], lista: c.data || [] })
    })
    return () => { vivo = false }
  }, [year])

  if (error) return <p className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>
  if (!datos) return <p className="text-sm text-ink-2 py-10 text-center">Cargando...</p>

  const leidas = paraAnalizar(datos.evs, datos.lista, year)
  const previas = paraAnalizar(datos.evs, datos.lista, year - 1)
  const total = datos.evs.filter((e) => e.year === year && e.tipo !== 'prueba').length
  if (!leidas.length) {
    return (
      <div className="bg-white rounded-xl border border-line p-10 text-center text-sm text-ink-2">
        {total ? `Hay ${total} ${total === 1 ? 'evaluación' : 'evaluaciones'} de ${year}, pero ninguna con la parte del líder terminada. El análisis aparece cuando termine la primera.` : `Todavía no hay evaluaciones anuales de ${year}.`}
      </div>
    )
  }

  const compara = comparar && previas.length > 0
  const equipos = equiposDe(leidas)
  const elegido = equipos.find((e) => e.clave === equipo) || null
  const analisisDe = (e) => analizar(e.leidas, compara ? delEquipo(previas, e.clave) : null, compara ? previas : null)
  const a = elegido ? analisisDe(elegido) : analizar(leidas, compara ? previas : null)
  const porEquipo = compararEquipos(leidas, compara ? previas : null)
  const esGeneral = !elegido
  const flecha = (k) => (compara && a.antes?.[k] != null && a.hoy[k] != null ? ` · ${year - 1}: ${mostrar(a.antes[k])}` : '')

  const bajar = async () => {
    setBajando(true)
    const seccion = (e) => ({ titulo: `Equipo de ${e.nombre}`, archivo: e.nombre, a: analisisDe(e) })
    const secciones = elegido ? [seccion(elegido)] : [{ titulo: 'Análisis general', archivo: 'general', esGeneral: true, a }, ...equipos.map(seccion)]
    try { await bajarPdfAnalisis({ year, comparar: compara, secciones, equipos: porEquipo }) }
    catch (e) { alert(`No se pudo generar el PDF: ${e.message}`) }
    finally { setBajando(false) }
  }

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-xl border border-line p-4 flex items-center gap-x-5 gap-y-3 flex-wrap">
        <label className="text-sm font-medium text-gray-700 flex items-center gap-2">Ver
          <select value={equipo ?? '*'} onChange={(e) => setEquipo(e.target.value === '*' ? null : e.target.value)} className="border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white">
            <option value="*">General (todos los equipos)</option>
            {equipos.map((e) => <option key={e.clave} value={e.clave}>{e.clave ? `Equipo de ${e.nombre}` : e.nombre} ({e.leidas.length})</option>)}
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm text-gray-700">
          <input type="checkbox" checked={compara} disabled={!previas.length} onChange={(e) => setComparar(e.target.checked)} />
          Comparar con {year - 1}
        </label>
        {!previas.length && <span className="text-xs text-ink-2">No hay evaluaciones anuales de {year - 1} cargadas.</span>}
        <button onClick={bajar} disabled={bajando} className="ml-auto flex items-center gap-1.5 px-3 py-2 text-sm rounded-lg bg-red-600 hover:bg-red-700 text-white font-semibold disabled:opacity-50">
          <FileDown className="w-4 h-4" />{bajando ? 'Generando...' : esGeneral ? 'PDF general y por equipo' : 'PDF del equipo'}
        </button>
      </div>
      <p className="text-xs text-ink-2">
        Incluye {leidas.length} de {total} evaluaciones anuales de {year}: {year < new Date().getFullYear() ? 'las que tienen notas cargadas' : 'las que tienen la parte del líder terminada'}. {CRITERIO}
      </p>
      {compara && !a.antes && <p className="text-sm text-yellow-800 bg-yellow-50 rounded-lg px-3 py-2">Este líder no tiene evaluaciones de {year - 1}. Solo se comparan las personas que tuvieron evaluación ese año con otro líder.</p>}

      <TarjetasResumen items={[
        { label: `Puntaje final promedio${flecha('final')}`, valor: mostrar(a.hoy.final), icono: Gauge, color: '#8B5CF6' },
        { label: `Objetivos${flecha('objetivos')}`, valor: mostrar(a.hoy.objetivos), icono: Target, color: '#1FA3DF' },
        { label: `Competencias${flecha('competencias')}`, valor: mostrar(a.hoy.competencias), icono: Star, color: '#D97706' },
        { label: `Personas · Alta ${a.resultados.ALTA} · Media ${a.resultados.MEDIA} · Bajo ${a.resultados.BAJO}`, valor: a.n, icono: Users, color: '#64748B' },
      ]} />

      <div className="grid lg:grid-cols-2 gap-5">
        <Caja titulo={<><ThumbsUp className="w-4 h-4 text-green-700" />Cosas positivas</>}>
          <Hallazgos items={a.positivas} obs="buenas" vacio="Ninguna competencia llega a un promedio de 4." comparar={compara} esGeneral={esGeneral} />
          {a.objetivos.length > 0 && <p className="text-sm text-ink-2 border-t border-gray-100 mt-3 pt-3"><b className="text-ink">{a.logrados.length} de {a.objetivos.length} objetivos</b> con puntaje 4 o 5.</p>}
        </Caja>
        <Caja titulo={<><Wrench className="w-4 h-4 text-orange-700" />Cosas para mejorar</>}>
          <Hallazgos items={a.mejorar} obs="malas" vacio="Ninguna competencia quedó marcada para mejorar." comparar={compara} esGeneral={esGeneral} />
          {a.flojos.length > 0 && (
            <details className="text-sm text-ink-2 border-t border-gray-100 mt-3 pt-3">
              <summary className="cursor-pointer"><b className="text-ink">{a.flojos.length} de {a.objetivos.length} objetivos</b> con puntaje 2 o menos</summary>
              <ul className="mt-2 space-y-1">{a.flojos.map((o, i) => <li key={i}><b className="text-ink">{o.persona}</b>{esGeneral && ` (${o.equipo})`}: {o.objetivo} — {o.puntaje}{o.situacion && `. ${o.situacion}`}</li>)}</ul>
            </details>
          )}
        </Caja>
      </div>

      {compara && (
        <Caja titulo={`Qué cambió respecto de ${year - 1}`} nota="Se listan las competencias cuyo promedio cambió 0,2 o más. Las personas evaluadas pueden no ser las mismas los dos años.">
          <div className="grid md:grid-cols-3 gap-4 text-sm">
            {[['Subieron', a.subieron], ['Bajaron', a.bajaron]].map(([t, cs]) => (
              <div key={t}><h4 className="font-semibold text-ink mb-1">{t}</h4>
                {cs.length ? cs.map((c) => <p key={c.clave}>{c.nombre} <Dif n={c.dif} /></p>) : <p className="text-ink-2">Ninguna</p>}
              </div>
            ))}
            <div><h4 className="font-semibold text-ink mb-1">Personas evaluadas los dos años</h4>
              {a.evolucion.total ? <p>Mejoraron: {a.evolucion.mejor} · Igual: {a.evolucion.igual} · Bajaron: {a.evolucion.peor}</p> : <p className="text-ink-2">Ninguna con puntaje final en los dos años.</p>}
            </div>
          </div>
        </Caja>
      )}

      {esGeneral && (
        <Caja titulo="Por equipo">
          <Tabla columnas={['Equipo', 'Personas', 'Puntaje', ...(compara ? [`Contra ${year - 1}`] : []), 'Lo más fuerte', 'Lo primero a mejorar']}
            filas={porEquipo.map((e) => [
              <button key="b" onClick={() => setEquipo(e.clave)} className="font-semibold text-brand-600 hover:underline text-left">{e.nombre}</button>,
              e.a.n, mostrar(e.a.hoy.final), ...(compara ? [<Dif key="d" n={e.dif} />] : []), e.mejor?.nombre || '—', e.peor?.nombre || '—'])} />
        </Caja>
      )}

      <Caja titulo="Todas las competencias" nota="De la nota más alta a la más baja, sobre 5.">
        <Tabla columnas={['Competencia', String(year), ...(compara ? [String(year - 1), 'Diferencia'] : [])]}
          filas={a.competencias.map((c) => [c.nombre,
            <span key="n" className="flex items-center gap-2"><b className="w-9">{mostrar(c.prom)}</b><span className="w-32 h-2 rounded-full bg-gray-100 overflow-hidden"><span className="block h-full bg-[#8B5CF6]" style={{ width: `${c.prom * 20}%` }} /></span></span>,
            ...(compara ? [mostrar(c.previa), <Dif key="d" n={c.dif} />] : [])])} />
      </Caja>

      <Caja titulo="Personas">
        <Tabla columnas={['Persona', ...(esGeneral ? ['Equipo'] : []), 'Puntaje', 'Resultado', ...(compara ? [String(year - 1), 'Diferencia'] : [])]}
          filas={a.personas.map((p) => [p.nombre, ...(esGeneral ? [p.equipo] : []), mostrar(p.final),
            p.resultado ? <span key="r" className={`text-xs font-medium px-2 py-0.5 rounded-full ${RESULTADOS[p.resultado]}`}>{p.resultado}</span> : '—',
            ...(compara ? [mostrar(p.previo), <Dif key="d" n={p.dif} />] : [])])} />
      </Caja>

      {!esGeneral && a.comentarios.length > 0 && (
        <Caja titulo="Lo que escribió el líder"><Tabla columnas={['Persona', 'Comentarios', 'Resumen cualitativo']} filas={a.comentarios.map((c) => [c.persona, c.comentarios, c.resumen])} /></Caja>
      )}
      {a.pedidos.length > 0 && (
        <Caja titulo="Lo que dijeron los colaboradores" nota="De la autoevaluación, que es opcional.">
          <Tabla columnas={['Persona', ...(esGeneral ? ['Equipo'] : []), 'Qué quiere mejorar', 'Qué necesita']} filas={a.pedidos.map((p) => [p.persona, ...(esGeneral ? [p.equipo] : []), p.mejoras, p.necesita])} />
        </Caja>
      )}
    </div>
  )
}
