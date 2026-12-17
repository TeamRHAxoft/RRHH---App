import { useState, useEffect, useCallback } from 'react'
import { supabase } from '../../lib/supabase'
import { Plus, FolderOpen, Briefcase, Filter, ChevronLeft, ChevronRight, Users, Flame, UserCheck } from 'lucide-react'
import SearchRow from './SearchRow'
import SearchFormModal from './SearchFormModal'
import CandidatePanel from './CandidatePanel'
import { AREAS, FUENTES_RECLUTAMIENTO, CONSULTORAS } from '../../lib/constants'
import { ESTADOS_BUSQUEDA, esDescarte } from '../../lib/busquedas'
import { tenue } from '../../lib/colores'

const SIN_FILTROS = { puesto: '', estado: '', area: '', lider: '', consultora: '', fuente: '', desde: '', hasta: '' }

export default function SearchList({ type }) {
  const [searches, setSearches] = useState([])
  const [candidates, setCandidates] = useState([])
  const [loading, setLoading] = useState(true)
  const [formSearch, setFormSearch] = useState(null) // null | { search }
  const [panel, setPanel] = useState(null) // null | { search, candidate, etapa }
  const [borrador, setBorrador] = useState(SIN_FILTROS)
  const [filtros, setFiltros] = useState(SIN_FILTROS)
  const [verFiltros, setVerFiltros] = useState(() => typeof window === 'undefined' || window.innerWidth >= 1100)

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

  const visibles = searches.filter((s) => {
    const f = filtros
    const fecha = s.fecha_apertura || s.created_at?.slice(0, 10)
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
  })
  const hayFiltros = Object.values(filtros).some(Boolean)

  const set = (k) => (e) => setBorrador((b) => ({ ...b, [k]: e.target.value }))
  const campo = 'w-full border border-gray-300 rounded-full px-4 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand-400'
  const label = 'block text-sm font-medium text-gray-700 mb-1.5'

  if (loading) return <div className="flex items-center justify-center h-48 text-gray-400">Cargando...</div>

  return (
    <div className="flex gap-4 items-start">
      {verFiltros ? (
        <aside className="w-64 shrink-0 bg-white rounded-xl border border-line overflow-hidden sticky top-4">
          <div className="flex items-center justify-between px-4 py-3 bg-brand-600 text-white">
            <span className="font-semibold flex items-center gap-2"><Filter className="w-4 h-4" />Filtros</span>
            <button onClick={() => setVerFiltros(false)} title="Ocultar filtros" className="hover:bg-white/15 rounded p-0.5"><ChevronLeft className="w-4 h-4" /></button>
          </div>
          <form onSubmit={(e) => { e.preventDefault(); setFiltros(borrador) }} className="p-4 space-y-3 bg-brand-50/40">
            <div>
              <label className={label}>Puesto</label>
              <input value={borrador.puesto} onChange={set('puesto')} placeholder="Buscar puesto" className={campo} />
            </div>
            <div>
              <label className={label}>Estado</label>
              <select value={borrador.estado} onChange={set('estado')} className={campo}>
                <option value="">Abiertas y en pausa</option>
                {ESTADOS_BUSQUEDA.map((e) => <option key={e.id} value={e.id}>{e.label}</option>)}
              </select>
            </div>
            <div>
              <label className={label}>Área</label>
              <select value={borrador.area} onChange={set('area')} className={campo}>
                <option value="">Todas</option>
                {AREAS.map((a) => <option key={a} value={a}>{a}</option>)}
              </select>
            </div>
            <div>
              <label className={label}>Líder</label>
              <select value={borrador.lider} onChange={set('lider')} className={campo}>
                <option value="">Todos</option>
                {lideres.map((l) => <option key={l} value={l}>{l}</option>)}
              </select>
            </div>
            {type === 'externa' && (
              <div>
                <label className={label}>Consultora</label>
                <select value={borrador.consultora} onChange={set('consultora')} className={campo}>
                  <option value="">Todas</option>
                  <option value="-">Sin consultora (RRHH)</option>
                  {consultoras.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
            )}
            <div>
              <label className={label}>Fuente</label>
              <select value={borrador.fuente} onChange={set('fuente')} className={campo}>
                <option value="">Todas</option>
                {FUENTES_RECLUTAMIENTO.map((f) => <option key={f} value={f}>{f}</option>)}
              </select>
            </div>
            <div>
              <label className={label}>Apertura</label>
              <div className="grid grid-cols-2 gap-2">
                <input type="date" value={borrador.desde} onChange={set('desde')} title="Desde" className="border border-gray-300 rounded-lg px-2 py-1.5 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-brand-400" />
                <input type="date" value={borrador.hasta} onChange={set('hasta')} title="Hasta" className="border border-gray-300 rounded-lg px-2 py-1.5 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-brand-400" />
              </div>
              <p className="text-[11px] text-gray-400 mt-1">Filtrar por fecha de apertura</p>
            </div>
            <div className="flex gap-2 pt-2 border-t border-line">
              <button type="submit" className="flex-1 bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium rounded-full py-2">Aplicar filtros</button>
              <button type="button" onClick={() => { setBorrador(SIN_FILTROS); setFiltros(SIN_FILTROS) }} className="px-3 border border-gray-300 text-gray-600 text-sm rounded-full hover:bg-white">Limpiar</button>
            </div>
          </form>
        </aside>
      ) : (
        <button onClick={() => setVerFiltros(true)} title="Mostrar filtros"
          className="shrink-0 bg-brand-600 hover:bg-brand-700 text-white rounded-xl px-2 py-3 flex flex-col items-center gap-1 sticky top-4">
          <Filter className="w-4 h-4" /><ChevronRight className="w-4 h-4" />
        </button>
      )}

      <div className="flex-1 min-w-0 space-y-3">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <h2 className="text-xl font-bold text-ink flex items-center gap-2">
            <span className="w-9 h-9 rounded-xl bg-brand-500 text-white flex items-center justify-center"><Briefcase className="w-5 h-5" /></span>
            Vacantes en gestión <span className="text-brand-500">({visibles.reduce((s, b) => s + (b.vacantes || 1), 0)})</span>
          </h2>
          <div className="flex items-center gap-3">
            {hayFiltros && <span className="text-xs text-gray-500">{visibles.length} de {searches.length} búsquedas</span>}
            <button onClick={() => setFormSearch({ search: null })}
              className="flex items-center gap-2 bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium px-4 py-2 rounded-lg">
              <Plus className="w-4 h-4" />Nueva búsqueda
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {(() => {
            const ids = new Set(visibles.map((b) => b.id))
            const cs = candidates.filter((c) => ids.has(c.search_id))
            return [
              { label: 'Búsquedas abiertas', valor: visibles.length, icono: Briefcase, color: '#1FA3DF' },
              { label: 'Candidatos en proceso', valor: cs.filter((c) => !esDescarte(c.stage) && c.stage !== 'Ingreso').length, icono: Users, color: '#8B5CF6' },
              { label: 'Prioridad alta', valor: visibles.filter((b) => b.prioridad === 'Alta').length, icono: Flame, color: '#E5484D' },
              { label: 'Listos para ingresar', valor: cs.filter((c) => c.stage === 'Ingreso').length, icono: UserCheck, color: '#22A06B' },
            ]
          })().map(({ label, valor, icono: Icono, color }) => (
            <div key={label} className="bg-white rounded-2xl border border-line p-4 flex items-center gap-3 shadow-sm" style={{ borderTop: `4px solid ${color}` }}>
              <span className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0" style={{ background: tenue(color, '1F'), color }}><Icono className="w-5 h-5" /></span>
              <div className="min-w-0">
                <p className="text-2xl font-extrabold leading-none" style={{ color }}>{valor}</p>
                <p className="text-xs font-medium text-ink-2 mt-1 leading-tight">{label}</p>
              </div>
            </div>
          ))}
        </div>

        {visibles.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-48 text-gray-400 bg-white rounded-xl border border-dashed border-line-strong">
            <FolderOpen className="w-12 h-12 mb-3 opacity-30" />
            <p className="text-sm">{hayFiltros ? 'No hay búsquedas con esos filtros.' : `No hay búsquedas ${type === 'externa' ? 'externas' : 'internas'} abiertas.`}</p>
          </div>
        ) : visibles.map((s) => (
          <SearchRow
            key={s.id}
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
