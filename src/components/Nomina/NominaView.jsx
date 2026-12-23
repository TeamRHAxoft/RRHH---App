import { useState, useEffect, useCallback } from 'react'
import { Users, History, UserMinus, Upload, Download, UserPlus, Search } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useListas, ordenar } from '../../lib/listas'
import { CAMPOS, NOMBRE_CAMPO, ORIGEN, conEgresos, novedades, traerTodo } from '../../lib/nomina'
import { EGRESO_COLUMNS, asColumns } from '../../lib/columns'
import { fecha } from '../../lib/enviosIngreso'
import { clave } from '../../lib/listas'
import { tenue } from '../../lib/colores'
import { AddEgresoPanel } from '../Ingresos/EgresosTable'
import ExportButtons from '../common/ExportButtons'
import Titulo from '../common/Titulo'
import CargarNomina from './CargarNomina'
import FichaPersona from './FichaPersona'

const ANIO = new Date().getFullYear()
const PESTANAS = [
  { id: 'activos', label: 'Activos', icon: Users, color: '#22A06B' },
  { id: 'cambios', label: 'Cambios', icon: History, color: '#0B7FB8' },
  { id: 'egresos', label: 'Egresos', icon: UserMinus, color: '#E5484D' },
]
const columna = (key, header) => ({ key, header })
const { nombre_apellido, area, puesto, fecha_ingreso, fecha_egreso, tipo_egreso, motivo } = EGRESO_COLUMNS
const COLUMNAS = {
  activos: CAMPOS.map((c) => columna(c.id, c.nombre)),
  cambios: [columna('fecha', 'Desde'), columna('nombre', 'Persona'), columna('que', 'Qué cambió'), columna('antes', 'Antes'), columna('despues', 'Ahora'), columna('area', 'Área actual'), columna('como', 'De dónde salió')],
  egresos: asColumns({ nombre_apellido, area, puesto, equipo: 'Equipo', fecha_ingreso, fecha_egreso, tipo_egreso, motivo }),
}
const filtro = 'border border-line rounded-lg px-3 py-2 text-sm bg-white text-ink focus:outline-none focus:ring-2 focus:ring-brand-400'
const boton = 'flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold border border-line bg-white text-gray-700 hover:bg-gray-50'

export default function NominaView() {
  const { cambio } = useListas()
  const [datos, setDatos] = useState(null) // { personas, cambios, egresos, novedades } o { error, falta }
  const [pestana, setPestana] = useState('activos')
  const [anio, setAnio] = useState('')
  const [texto, setTexto] = useState('')
  const [enArea, setEnArea] = useState('')
  const [enEquipo, setEnEquipo] = useState('')
  const [orden, setOrden] = useState({ key: 'nombre_apellido', baja: false })
  const [cargar, setCargar] = useState(null) // 'archivo' | 'novedades'
  const [ficha, setFicha] = useState(null) // id | 'nueva'
  const [baja, setBaja] = useState(null) // persona

  const recargar = useCallback(async () => {
    try {
      const [n, cambios, egresos, ingresos, promociones] = await Promise.all(['nomina', 'nomina_cambios', 'egresos', 'ingresos', 'promociones_internas'].map((t) => traerTodo(supabase, t)))
      const personas = conEgresos(n, egresos)
      setDatos({ personas, cambios, egresos, novedades: novedades({ personas, ingresos, egresos, promociones, cambios }) })
    } catch (e) { setDatos({ error: e.message, falta: ['PGRST205', '42P01'].includes(e.code) }) }
  }, [])
  useEffect(() => { const t = setTimeout(recargar, 0); return () => clearTimeout(t) }, [recargar, cambio])

  const titulo = <Titulo seccion="nomina" subtitulo="Quiénes están, qué cambió y quiénes se fueron.">Nómina</Titulo>
  if (!datos) return <div className="p-4 lg:p-6 space-y-4">{titulo}<p className="text-sm text-ink-2">Cargando...</p></div>
  if (datos.error) {
    return <div className="p-4 lg:p-6 space-y-4">{titulo}<div role="alert" className="bg-amber-50 border border-amber-200 text-amber-900 rounded-xl p-4 text-sm">{datos.falta ? 'Falta un paso para usar la nómina: correr nomina.sql en Supabase.' : `No se pudo leer la nómina: ${datos.error}`}</div></div>
  }

  const { personas, cambios, egresos } = datos
  const porId = new Map(personas.map((p) => [p.id, p]))
  const deEgreso = new Map(personas.filter((p) => p.egreso).map((p) => [p.egreso.id, p]))
  const TODO = {
    activos: personas.filter((p) => p.activo),
    cambios: cambios.filter((c) => porId.has(c.persona_id)).map((c) => { const p = porId.get(c.persona_id); return { ...c, nombre: p.nombre_apellido, que: NOMBRE_CAMPO[c.campo], como: ORIGEN[c.origen], area: p.area, equipo: p.equipo, persona: p } }),
    egresos: egresos.map((e) => ({ ...e, equipo: deEgreso.get(e.id)?.equipo || '', persona: deEgreso.get(e.id) })),
  }
  const dia = { cambios: 'fecha', egresos: 'fecha_egreso' }[pestana]
  const anioDe = (f) => (f[dia] ? f[dia].slice(0, 4) : String(f.year || ''))
  const anios = dia ? [...new Set([String(ANIO), ...TODO[pestana].map(anioDe).filter(Boolean)])].sort().reverse() : []
  const contar = (campo) => { const n = {}; TODO[pestana].forEach((f) => { if (f[campo]) n[f[campo]] = (n[f[campo]] || 0) + 1 }); return ordenar(Object.keys(n)).map((k) => [k, n[k]]) }
  const busca = clave(texto)
  const columnas = COLUMNAS[pestana]
  const filas = TODO[pestana].filter((f) => (!enArea || f.area === enArea) && (!enEquipo || f.equipo === enEquipo) && (!dia || !anio || anioDe(f) === anio)
    && (!busca || clave(columnas.map((c) => f[c.key] || '').join(' ')).includes(busca)))
    .sort((a, b) => {
      const [x, y] = [a[orden.key] || '', b[orden.key] || '']
      if (!x || !y) return x ? -1 : y ? 1 : 0 // los vacíos, siempre al final
      return x.localeCompare(y, 'es', { numeric: true }) * (orden.baja ? -1 : 1)
    })
  const ir = (id) => { setPestana(id); setEnArea(''); setEnEquipo(''); setAnio(''); setOrden(id === 'activos' ? { key: 'nombre_apellido', baja: false } : { key: id === 'cambios' ? 'fecha' : 'fecha_egreso', baja: true }) }
  const porTraer = datos.novedades.filter((f) => f.incluir).length
  const nombreArchivo = `${pestana === 'activos' ? 'Nómina' : pestana === 'cambios' ? 'Cambios de la nómina' : 'Egresos'}${anio && dia ? ` ${anio}` : ''}`
  const alGuardar = () => { setCargar(null); setFicha(null); setBaja(null); recargar() }
  const persona = ficha && ficha !== 'nueva' ? porId.get(ficha) : null

  return (
    <div className="p-4 lg:p-6 flex flex-col gap-4">
      <div className="flex items-end justify-between flex-wrap gap-3">
        {titulo}
        <div className="flex items-center gap-2 flex-wrap">
          <button onClick={() => setCargar('novedades')} className={boton}><Download className="w-4 h-4 text-brand-600" />Traer de Ingresos y Promociones{porTraer > 0 && <span title={`${porTraer} para agregar o actualizar`} className="min-w-5 h-5 px-1.5 rounded-full bg-[#E5484D] text-white text-xs flex items-center justify-center">{porTraer}</span>}</button>
          <button onClick={() => setFicha('nueva')} className={boton}><UserPlus className="w-4 h-4 text-brand-600" />Agregar persona</button>
          <button onClick={() => setCargar('archivo')} className="flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold bg-brand-600 hover:bg-brand-700 text-white"><Upload className="w-4 h-4" />Subir nómina</button>
        </div>
      </div>

      <div className="flex gap-2 flex-wrap">
        {PESTANAS.map(({ id, label, icon: Icono, color }) => (
          <button key={id} onClick={() => ir(id)} aria-pressed={pestana === id} className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-colors border"
            style={pestana === id ? { background: color, borderColor: color, color: '#fff' } : { background: tenue(color, '14'), borderColor: tenue(color, '33'), color }}>
            <Icono className="w-4 h-4" />{label} {TODO[id].length}
          </button>
        ))}
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        <label className="relative flex-1 min-w-48"><Search className="w-4 h-4 text-ink-3 absolute left-3 top-1/2 -translate-y-1/2" /><input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Buscar" aria-label="Buscar en la nómina" className={`${filtro} w-full pl-9`} /></label>
        {dia && <select value={anio} onChange={(e) => setAnio(e.target.value)} aria-label="Año" className={filtro}><option value="">Todos los años</option>{anios.map((a) => <option key={a}>{a}</option>)}</select>}
        <select value={enArea} onChange={(e) => setEnArea(e.target.value)} aria-label="Área" className={filtro}><option value="">Todas las áreas</option>{contar('area').map(([a, n]) => <option key={a} value={a}>{a} ({n})</option>)}</select>
        <select value={enEquipo} onChange={(e) => setEnEquipo(e.target.value)} aria-label="Equipo" className={filtro}><option value="">Todos los equipos</option>{contar('equipo').map(([a, n]) => <option key={a} value={a}>{a} ({n})</option>)}</select>
        <ExportButtons disabled={!filas.length} getExport={() => ({ fileName: nombreArchivo, title: nombreArchivo, subtitle: [`${filas.length} registros`, enArea, enEquipo].filter(Boolean).join(' · '), sections: [{ sheetName: nombreArchivo, columns: columnas, rows: filas }] })} />
      </div>

      {filas.length === 0 ? (
        <div className="bg-white border border-line rounded-xl py-12 px-6 text-center text-sm text-ink-2">
          {TODO[pestana].length ? 'No hay resultados con esos filtros.'
            : pestana === 'activos' ? 'Todavía no hay nadie. Subí el Excel de la nómina o traé a las personas de Ingresos.'
            : pestana === 'cambios' ? 'Todavía no hay cambios de puesto, área, equipo o líder. Se anotan solos cuando subís una nómina nueva o editás una ficha.'
            : 'No hay egresos cargados.'}
        </div>
      ) : (
        <div className="bg-white border border-line rounded-xl overflow-x-auto">
          <table className="w-full text-sm" style={{ minWidth: 1000 }}>
            <thead><tr>{columnas.map((c) => (
              <th key={c.key} aria-sort={orden.key === c.key ? (orden.baja ? 'descending' : 'ascending') : 'none'} className="bg-gray-50 text-left text-xs font-semibold text-ink-2 whitespace-nowrap">
                <button onClick={() => setOrden((o) => ({ key: c.key, baja: o.key === c.key && !o.baja }))} className="px-3 py-2.5 w-full text-left hover:text-ink">{c.header}{orden.key === c.key && (orden.baja ? ' ↓' : ' ↑')}</button>
              </th>))}</tr></thead>
            <tbody>
              {filas.map((f) => {
                const p = pestana === 'activos' ? f : f.persona
                return (
                  <tr key={f.id} className="border-t border-gray-100 hover:bg-gray-50">
                    {columnas.map((c) => (
                      <td key={c.key} className="px-3 py-2 text-ink">
                        {['nombre_apellido', 'nombre'].includes(c.key) && p
                          ? <button onClick={() => setFicha(p.id)} className="font-semibold text-brand-700 hover:underline text-left">{f[c.key]}{pestana === 'activos' && f.egreso && <span className="block text-xs font-normal text-red-700">Se va el {fecha(f.egreso.fecha_egreso)}</span>}</button>
                          : (c.key.startsWith('fecha') ? fecha(f[c.key]) : f[c.key]) || <span className="text-ink-3">—</span>}
                      </td>
                    ))}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      {pestana === 'egresos' && <p className="text-xs text-ink-2">Son los mismos de Ingresos y Egresos. Para corregir una fecha o un motivo, entrá a esa solapa.</p>}

      {cargar && <CargarNomina personas={personas} inicial={cargar === 'novedades' ? datos.novedades : undefined} onClose={() => setCargar(null)} onGuardado={alGuardar} />}
      {(ficha === 'nueva' || persona) && !baja && (
        <FichaPersona persona={persona} personas={personas} cambios={persona ? cambios.filter((c) => c.persona_id === persona.id) : []} equipos={ordenar([...new Set(personas.map((p) => p.equipo).filter(Boolean))])}
          onClose={() => setFicha(null)} onGuardado={(seguir) => (seguir === true ? recargar() : alGuardar())} onBaja={() => setBaja(persona)} />
      )}
      {baja && (
        <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50 p-4">
          <div role="dialog" aria-label={`Dar de baja a ${baja.nombre_apellido}`} className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-xl">
            <AddEgresoPanel year={ANIO} conTipo inicial={{ nombre_apellido: baja.nombre_apellido, area: baja.area || '', puesto: baja.puesto || '', fecha_ingreso: baja.fecha_ingreso?.slice(0, 10) || '' }} onClose={() => setBaja(null)} onAdded={alGuardar} />
          </div>
        </div>
      )}
    </div>
  )
}
