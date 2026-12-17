import { useState, useEffect, useRef } from 'react'
import { supabase } from '../../lib/supabase'
import { Plus, Trash2, Search, CalendarHeart, Users, HandHeart } from 'lucide-react'
import ExportButtons from '../common/ExportButtons'
import CampoTexto from '../common/CampoTexto'
import Titulo from '../common/Titulo'
import TarjetasResumen from '../common/TarjetasResumen'
import Chip from '../common/Chip'
import { tenue } from '../../lib/colores'
import { Clock, Loader, CheckCircle2 } from 'lucide-react'

const HEX_ESTADO = { Pendiente: '#F59E0B', 'En curso': '#1FA3DF', Hecho: '#22A06B' }

const TIPOS = [
  { id: 'evento', label: 'Eventos', singular: 'evento', icon: CalendarHeart, color: '#EC4899', ejemplo: 'Ej: Fiesta de fin de año' },
  { id: 'participacion', label: 'Participaciones', singular: 'participación', icon: Users, color: '#8B5CF6', ejemplo: 'Ej: Feria de empleo UADE' },
  { id: 'donacion', label: 'Donaciones y fundaciones', singular: 'donación', icon: HandHeart, color: '#22A06B', ejemplo: 'Ej: Colecta de útiles - Fundación ...' },
]
const ESTADOS = ['Pendiente', 'En curso', 'Hecho']
const COLOR_ESTADO = {
  Pendiente: 'bg-amber-100 text-amber-800 border-amber-300',
  'En curso': 'bg-brand-100 text-brand-800 border-brand-300',
  Hecho: 'bg-green-100 text-green-800 border-green-300',
}
const currentYear = new Date().getFullYear()
const YEARS = Array.from({ length: 5 }, (_, i) => currentYear + 1 - i)

const fechaCorta = (f) => (f ? f.split('-').reverse().join('/') : '')
const inputFecha = 'bg-transparent border border-transparent rounded-md px-2 py-1.5 text-sm text-gray-700 focus:outline-none focus:border-brand-300 focus:bg-white hover:border-gray-200'

function Fila({ fila, onChanged, onRemove }) {
  const guardar = async (cambios) => {
    const { error } = await supabase.from('eventos_rse').update({ ...cambios, updated_at: new Date() }).eq('id', fila.id)
    if (error) alert(`No se pudo guardar: ${error.message}`)
    onChanged()
  }
  return (
    <tr className="border-b border-line last:border-b-0 group hover:bg-gray-50/60">
      <td className="px-2 py-1.5">
        <CampoTexto value={fila.titulo} maxLength={300} placeholder="Título" className="font-medium text-gray-800"
          onSave={(t) => (t ? guardar({ titulo: t }) : onChanged())} />
      </td>
      <td className="px-2 py-1.5">
        <input type="date" value={fila.fecha || ''} onChange={(e) => guardar({ fecha: e.target.value || null })} className={inputFecha} />
      </td>
      <td className="px-2 py-1.5">
        <select value={fila.estado} onChange={(e) => guardar({ estado: e.target.value })}
          className={`text-xs font-semibold rounded-full px-3 py-1.5 border focus:outline-none focus:ring-2 focus:ring-brand-300 cursor-pointer ${COLOR_ESTADO[fila.estado]}`}>
          {ESTADOS.map((e) => <option key={e} value={e}>{e}</option>)}
        </select>
      </td>
      <td className="px-2 py-1.5 text-right">
        <button onClick={onRemove} title="Borrar" className="text-gray-300 hover:text-red-500 opacity-0 group-hover:opacity-100 p-1.5">
          <Trash2 className="w-4 h-4" />
        </button>
      </td>
    </tr>
  )
}

function FilaNueva({ tipo, year, onAdded }) {
  const [titulo, setTitulo] = useState('')
  const [fecha, setFecha] = useState('')
  const [guardando, setGuardando] = useState(false)
  const ref = useRef(null)

  const agregar = async (e) => {
    e?.preventDefault()
    if (!titulo.trim()) { ref.current?.focus(); return }
    setGuardando(true)
    const { error } = await supabase.from('eventos_rse').insert([{ tipo: tipo.id, year, titulo: titulo.trim(), fecha: fecha || null }])
    setGuardando(false)
    if (error) { alert(`No se pudo agregar: ${error.message}`); return }
    setTitulo(''); setFecha('')
    onAdded()
    ref.current?.focus()
  }

  const enter = (e) => { if (e.key === 'Enter') agregar(e) }
  const input = 'border border-dashed border-gray-300 rounded-md px-2 py-1.5 text-sm focus:outline-none focus:border-brand-400 focus:border-solid bg-white'

  return (
    <tr className="bg-brand-50/40 border-t border-line">
      <td className="px-2 py-2"><input ref={ref} value={titulo} onChange={(e) => setTitulo(e.target.value)} onKeyDown={enter} maxLength={300} placeholder={tipo.ejemplo} className={`${input} w-full`} /></td>
      <td className="px-2 py-2"><input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} onKeyDown={enter} className={input} /></td>
      <td className="px-2 py-2" colSpan={2}>
        <button onClick={agregar} disabled={guardando} className="flex items-center gap-1.5 bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium px-3 py-1.5 rounded-lg disabled:opacity-50">
          <Plus className="w-4 h-4" /> {guardando ? 'Agregando...' : 'Agregar'}
        </button>
      </td>
    </tr>
  )
}

export default function EventosView() {
  const [tipoId, setTipoId] = useState('evento')
  const [year, setYear] = useState(currentYear)
  const [filas, setFilas] = useState([])
  const [loading, setLoading] = useState(true)
  const [faltaBase, setFaltaBase] = useState(false)
  const [filtro, setFiltro] = useState('Todos')
  const [busqueda, setBusqueda] = useState('')
  const [recarga, setRecarga] = useState(0)

  const tipo = TIPOS.find((t) => t.id === tipoId)

  useEffect(() => {
    let vivo = true
    supabase.from('eventos_rse').select('*').eq('year', year)
      .order('fecha', { ascending: true, nullsFirst: false }).order('created_at')
      .then(({ data, error }) => {
        if (!vivo) return
        setFaltaBase(!!error)
        setFilas(data || [])
        setLoading(false)
      })
    return () => { vivo = false }
  }, [year, recarga])

  const recargar = () => setRecarga((n) => n + 1)

  const delTipo = filas.filter((f) => f.tipo === tipoId)
  const hechos = delTipo.filter((f) => f.estado === 'Hecho').length
  const pct = delTipo.length ? Math.round((hechos / delTipo.length) * 100) : 0
  const cuenta = (e) => delTipo.filter((f) => f.estado === e).length

  const visibles = delTipo.filter((f) => {
    if (filtro !== 'Todos' && f.estado !== filtro) return false
    const q = busqueda.trim().toLowerCase()
    return !q || f.titulo.toLowerCase().includes(q)
  })

  const borrar = async (f) => {
    if (!confirm(`¿Borrar "${f.titulo}"? No se puede deshacer.`)) return
    await supabase.from('eventos_rse').delete().eq('id', f.id)
    recargar()
  }

  const exportar = () => ({
    fileName: `Eventos, participaciones y donaciones ${year}`,
    title: `Eventos, participaciones y donaciones ${year}`,
    sections: TIPOS.map((t) => {
      const lista = filas.filter((f) => f.tipo === t.id)
      return {
        title: t.label,
        sheetName: t.label,
        kpis: [
          { label: 'Total', value: lista.length },
          ...ESTADOS.map((e) => ({ label: e, value: lista.filter((f) => f.estado === e).length })),
        ],
        columns: [{ key: 'titulo', header: 'Título' }, { key: 'fecha', header: 'Fecha' }, { key: 'estado', header: 'Estado' }],
        rows: lista.map((f) => ({ titulo: f.titulo, fecha: fechaCorta(f.fecha), estado: f.estado })),
      }
    }),
  })

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-end justify-between gap-3 flex-wrap">
        <Titulo seccion="eventos" subtitulo="Checklist del año de eventos, participaciones y donaciones o fundaciones.">Eventos y donaciones</Titulo>
        <div className="flex items-center gap-2 flex-wrap">
          <ExportButtons disabled={loading || faltaBase} getExport={exportar} />
          <select value={year} onChange={(e) => { setLoading(true); setYear(Number(e.target.value)) }} className="border border-line rounded-lg px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-brand-400 bg-white">
            {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
      </div>

      <div className="flex gap-1 border-b border-line">
        {TIPOS.map((t) => {
          const n = filas.filter((f) => f.tipo === t.id).length
          const activo = t.id === tipoId
          return (
            <button key={t.id} onClick={() => { setTipoId(t.id); setFiltro('Todos'); setBusqueda('') }}
              className="flex items-center gap-2 px-4 py-2.5 text-sm font-bold border-b-4 -mb-px transition-colors rounded-t-lg"
              style={{ borderBottomColor: activo ? t.color : 'transparent', color: activo ? t.color : '#64748B', background: activo ? tenue(t.color, '14') : undefined }}>
              <t.icon className="w-4 h-4" /> {t.label}
              <span className="text-xs rounded-full px-1.5 font-bold" style={{ background: activo ? t.color : '#F1F5F9', color: activo ? '#fff' : '#64748B' }}>{n}</span>
            </button>
          )
        })}
      </div>

      {faltaBase ? (
        <div className="bg-amber-50 border border-amber-200 text-amber-800 rounded-xl p-4 text-sm">
          Todavía no está preparada la base de datos para esta solapa (un paso único en Supabase).
        </div>
      ) : (
        <>
          <TarjetasResumen items={[
            { label: `${tipo.label} en ${year}`, valor: delTipo.length, icono: tipo.icon, color: tipo.color },
            { label: 'Pendientes', valor: cuenta('Pendiente'), icono: Clock, color: HEX_ESTADO.Pendiente },
            { label: 'En curso', valor: cuenta('En curso'), icono: Loader, color: HEX_ESTADO['En curso'] },
            { label: `Hechos (${pct}%)`, valor: hechos, icono: CheckCircle2, color: HEX_ESTADO.Hecho },
          ]} />

          <div className="flex items-center gap-2 flex-wrap">
            {['Todos', ...ESTADOS].map((e) => (
              <Chip key={e} activo={filtro === e} color={HEX_ESTADO[e] || tipo.color} onClick={() => setFiltro(e)}>{e} ({e === 'Todos' ? delTipo.length : cuenta(e)})</Chip>
            ))}
            <div className="relative ml-auto">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar..." className="pl-9 pr-3 py-1.5 border border-line rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-400 bg-white w-56" />
            </div>
          </div>

          <div className="bg-white rounded-xl border border-line overflow-x-auto">
            <table className="w-full text-sm">
              <colgroup><col /><col className="w-44" /><col className="w-36" /><col className="w-10" /></colgroup>
              <thead>
                <tr className="bg-gray-50 border-b border-line text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">
                  <th className="px-4 py-2.5">Título</th>
                  <th className="px-4 py-2.5">Fecha</th>
                  <th className="px-4 py-2.5">Estado</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={4} className="text-center text-gray-400 py-10">Cargando...</td></tr>
                ) : visibles.length === 0 ? (
                  <tr><td colSpan={4} className="text-center text-gray-400 py-8">
                    {delTipo.length === 0 ? `Todavía no hay ${tipo.label.toLowerCase()} en ${year}. Escribí el primero acá abajo.` : 'No hay nada con ese filtro.'}
                  </td></tr>
                ) : visibles.map((f) => (
                  <Fila key={f.id} fila={f} onChanged={recargar} onRemove={() => borrar(f)} />
                ))}
                {!loading && <FilaNueva key={tipo.id} tipo={tipo} year={year} onAdded={recargar} />}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-gray-400">Tip: hacé clic en el título para corregirlo. La fecha y el estado se cambian directo en la fila.</p>
        </>
      )}
    </div>
  )
}
