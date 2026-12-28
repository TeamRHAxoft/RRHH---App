import { useState, useEffect, useCallback } from 'react'
import { supabase } from '../../lib/supabase'
import { Plus, FolderOpen, Briefcase, Search, SlidersHorizontal, Users, Flame, UserCheck, LayoutGrid, Rows3, X } from 'lucide-react'
import SearchRow from './SearchRow'
import SearchFormModal from './SearchFormModal'
import CandidatePanel from './CandidatePanel'
import { CONSULTORAS } from '../../lib/constants'
import { useListas } from '../../lib/listas'
import { ESTADOS_BUSQUEDA, PRIORIDADES, esDescarte } from '../../lib/busquedas'
import TarjetasResumen from '../common/TarjetasResumen'

const SIN_FILTROS = { puesto: '', estado: '', area: '', lider: '', consultora: '', fuente: '', desde: '', hasta: '' }
const EXTRAS = ['estado', 'fuente', 'desde', 'hasta'] // los que van en "Más filtros"
const ORDENES = { nuevas: 'Más nuevas primero', viejas: 'Más antiguas primero', prioridad: 'Por prioridad' }
const VISTA = 'busquedas-vista'

const fechaDe = (s) => s.fecha_apertura || s.created_at?.slice(0, 10) || ''
const peso = (s) => { const i = PRIORIDADES.indexOf(s.prioridad); return i < 0 ? PRIORIDADES.length : i }
const ordenar = (lista, orden) => (orden === 'nuevas' ? lista : [...lista].sort((a, b) => (
  (orden === 'prioridad' && peso(a) - peso(b)) || fechaDe(a).localeCompare(fechaDe(b)))))
const vistaGuardada = () => { try { return localStorage.getItem(VISTA) === 'resumen' ? 'resumen' : 'tablero' } catch { return 'tablero' } }

export default function SearchList({ type }) {
  const { listas } = useListas()
  const [searches, setSearches] = useState([])
  const [candidates, setCandidates] = useState([])
  const [loading, setLoading] = useState(true)
  const [formSearch, setFormSearch] = useState(null) // null | { search }
  const [panel, setPanel] = useState(null) // null | { search, candidate, etapa }
  const [filtros, setFiltros] = useState(SIN_FILTROS)
  const [verExtras, setVerExtras] = useState(false)
  const [orden, setOrden] = useState('nuevas')
  const [vista, setVista] = useState(vistaGuardada)

  const fetchData = useCallback(async () => {
    const [{ data: s }, { data: c }] = await Promise.all([
      supabase.from('searches').select('*').eq('type', type).or('status.eq.activa,status.eq.pausa,status.is.null')
        .order('fecha_apertura', { ascending: false, nullsFirst: false }).order('created_at', { ascending: false }),
      supabase.from('candidates').select('*').order('created_at', { ascending: true }),
    ])
    setSearches(s || [])
    setCandidates(c || [])
    setLoading(false)
  }, [type])

  useEffect(() => {
    const t = setTimeout(fetchData, 0)
    const channel = supabase
      .channel(`busquedas-${type}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'searches' }, fetchData)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'candidates' }, fetchData)
      .subscribe()
    return () => { clearTimeout(t); supabase.removeChannel(channel) }
  }, [type, fetchData])

  const lideres = [...new Set(searches.map((s) => s.solicitante).filter(Boolean))].sort()
  const consultoras = [...new Set([...CONSULTORAS.filter((c) => c.startsWith('Consultora')), ...searches.map((s) => s.consultora).filter(Boolean)])].sort()
  const psicologas = [...new Set(candidates.map((c) => c.psicologa).filter(Boolean))].sort()
  const candidatosDe = (id) => candidates.filter((c) => c.search_id === id)

  const visibles = ordenar(searches.filter((s) => {
    const f = filtros
    const fecha = fechaDe(s)
    if (f.puesto && !s.name.toLowerCase().includes(f.puesto.trim().toLowerCase())) return false
    if (f.estado && (s.status || 'activa') !== f.estado) return false
    if (f.area && s.area !== f.area) return false
    if (f.lider && s.solicitante !== f.lider) return false
    if (f.consultora === '-' && s.consultora) return false
    if (f.consultora && f.consultora !== '-' && s.consultora !== f.consultora) return false
    if (f.fuente && !candidatosDe(s.id).some((c) => c.fuente === f.fuente || c.consultora === f.fuente)) return false
    if (f.desde && (!fecha || fecha < f.desde)) return false
    if (f.hasta && (!fecha || fecha > f.hasta)) return false
    return true
  }), orden)
  const hayFiltros = Object.values(filtros).some(Boolean)

  const extrasUsados = EXTRAS.filter((k) => filtros[k]).length

  const set = (k) => (e) => setFiltros((f) => ({ ...f, [k]: e.target.value }))
  const cambiarVista = (v) => { setVista(v); try { localStorage.setItem(VISTA, v) } catch { /* sin memoria del navegador */ } }
  // El filtro que está en uso queda pintado, para que se note
  const campo = (k) => `h-10 border rounded-lg px-3 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400 ${filtros[k] ? 'border-brand-500 bg-brand-50 text-brand-800 font-semibold' : 'border-gray-300 bg-white text-gray-700'}`

  if (loading) return <div className="flex items-center justify-center h-48 text-gray-400">Cargando...</div>

  return (
    <div>
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <h2 className="text-xl font-bold text-ink">
            Vacantes en gestión <span className="text-brand-600">({visibles.reduce((s, b) => s + (b.vacantes || 1), 0)})</span>
          </h2>
          <button onClick={() => setFormSearch({ search: null })}
            className="flex items-center gap-2 bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold px-4 h-10 rounded-lg">
            <Plus className="w-4 h-4" />Nueva búsqueda
          </button>
        </div>

        {(() => {
          const ids = new Set(visibles.map((b) => b.id))
          const cs = candidates.filter((c) => ids.has(c.search_id))
          return (
            <TarjetasResumen items={[
              { label: 'Búsquedas abiertas', valor: visibles.filter((b) => b.status !== 'pausa').length, icono: Briefcase, color: '#1FA3DF' },
              { label: 'Candidatos en proceso', valor: cs.filter((c) => !esDescarte(c.stage) && c.stage !== 'Ingreso').length, icono: Users, color: '#8B5CF6' },
              { label: 'Prioridad alta', valor: visibles.filter((b) => b.prioridad === 'Alta').length, icono: Flame, color: '#E5484D' },
              { label: 'Listos para ingresar', valor: cs.filter((c) => c.stage === 'Ingreso').length, icono: UserCheck, color: '#22A06B' },
            ]} />
          )
        })()}

        <div className="bg-white rounded-2xl border border-line p-3 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[12rem]">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-3 pointer-events-none" />
              <input value={filtros.puesto} onChange={set('puesto')} placeholder="Buscar un puesto" aria-label="Buscar un puesto" className={`${campo('puesto')} w-full pl-9`} />
            </div>
            <select aria-label="Área" value={filtros.area} onChange={set('area')} className={campo('area')}>
              <option value="">Todas las áreas</option>
              {listas.area.map((a) => <option key={a} value={a}>{a}</option>)}
            </select>
            <select aria-label="Líder" value={filtros.lider} onChange={set('lider')} className={campo('lider')}>
              <option value="">Todos los líderes</option>
              {lideres.map((l) => <option key={l} value={l}>{l}</option>)}
            </select>
            {type === 'externa' && (
              <select aria-label="Consultora" value={filtros.consultora} onChange={set('consultora')} className={campo('consultora')}>
                <option value="">Todas las consultoras</option>
                <option value="-">Sin consultora (RRHH)</option>
                {consultoras.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            )}
            <button onClick={() => setVerExtras((v) => !v)} aria-expanded={verExtras}
              className={`h-10 px-3 rounded-lg border text-sm font-medium flex items-center gap-2 ${verExtras || extrasUsados ? 'border-brand-500 bg-brand-50 text-brand-700' : 'border-gray-300 text-gray-700 hover:bg-gray-50'}`}>
              <SlidersHorizontal className="w-4 h-4" />Más filtros{extrasUsados > 0 && ` (${extrasUsados})`}
            </button>
          </div>
          {verExtras && (
            <div className="flex flex-wrap items-end gap-3 pt-3 border-t border-line">
              <label className="text-xs font-medium text-gray-600">Estado
                <select value={filtros.estado} onChange={set('estado')} className={`${campo('estado')} block mt-1`}>
                  <option value="">Abiertas y en pausa</option>
                  {ESTADOS_BUSQUEDA.map((e) => <option key={e.id} value={e.id}>{e.label}</option>)}
                </select>
              </label>
              <label className="text-xs font-medium text-gray-600">Fuente
                <select value={filtros.fuente} onChange={set('fuente')} className={`${campo('fuente')} block mt-1`}>
                  <option value="">Todas</option>
                  {listas.fuente.map((f) => <option key={f} value={f}>{f}</option>)}
                </select>
              </label>
              <label className="text-xs font-medium text-gray-600">Abierta desde
                <input type="date" value={filtros.desde} onChange={set('desde')} className={`${campo('desde')} block mt-1`} />
              </label>
              <label className="text-xs font-medium text-gray-600">Abierta hasta
                <input type="date" value={filtros.hasta} onChange={set('hasta')} className={`${campo('hasta')} block mt-1`} />
              </label>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3 text-sm text-gray-600">
            <span>{hayFiltros ? `${visibles.length} de ${searches.length} búsquedas` : `${searches.length} búsqueda${searches.length === 1 ? '' : 's'}`}</span>
            {hayFiltros && (
              <button onClick={() => setFiltros(SIN_FILTROS)} className="text-brand-700 font-medium hover:underline flex items-center gap-1"><X className="w-3.5 h-3.5" />Quitar filtros</button>
            )}
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <select aria-label="Ordenar" value={orden} onChange={(e) => setOrden(e.target.value)} className="h-9 border border-gray-300 rounded-lg px-2 text-sm text-gray-700 bg-white focus:outline-none focus:ring-2 focus:ring-brand-400">
              {Object.entries(ORDENES).map(([k, t]) => <option key={k} value={k}>{t}</option>)}
            </select>
            <div className="flex border border-gray-300 rounded-lg overflow-hidden bg-white">
              {[['tablero', 'Con candidatos', LayoutGrid], ['resumen', 'Resumida', Rows3]].map(([v, texto, Icono]) => (
                <button key={v} onClick={() => cambiarVista(v)} aria-pressed={vista === v}
                  className={`h-9 px-3 text-sm font-medium flex items-center gap-1.5 ${vista === v ? 'bg-brand-600 text-white' : 'text-gray-600 hover:bg-gray-50'}`}>
                  <Icono className="w-4 h-4" />{texto}
                </button>
              ))}
            </div>
          </div>
        </div>

        {visibles.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-48 text-gray-400 bg-white rounded-xl border border-dashed border-line-strong">
            <FolderOpen className="w-12 h-12 mb-3 opacity-30" />
            <p className="text-sm">{hayFiltros ? 'No hay búsquedas con esos filtros.' : `No hay búsquedas ${type === 'externa' ? 'externas' : 'internas'} abiertas.`}</p>
          </div>
        ) : visibles.map((s) => (
          <SearchRow
            key={`${s.id}-${vista}`}
            abiertaInicial={vista === 'tablero'}
            search={s}
            candidates={candidatosDe(s.id)}
            onRefresh={fetchData}
            onEdit={() => setFormSearch({ search: s })}
            onOpenCandidate={(c) => setPanel({ search: s, candidate: c })}
            onAddCandidate={(etapa) => setPanel({ search: s, candidate: null, etapa: typeof etapa === 'string' ? etapa : null })}
          />
        ))}
      </div>

      {formSearch && (
        <SearchFormModal type={type} search={formSearch.search} onClose={() => setFormSearch(null)} onSaved={fetchData} />
      )}
      {panel && (
        <CandidatePanel
          key={panel.candidate?.id || 'nuevo'}
          search={panel.search}
          candidate={panel.candidate}
          etapaInicial={panel.etapa}
          psicologas={psicologas}
          onClose={() => setPanel(null)}
          onSaved={fetchData}
        />
      )}
    </div>
  )
}
