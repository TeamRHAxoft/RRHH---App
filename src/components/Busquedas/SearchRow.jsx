import { useState } from 'react'
import { supabase } from '../../lib/supabase'
import {
  Pencil, Trash2, Handshake, Archive, UserPlus, Users, CalendarDays, User, MapPin, FileText, UserCheck, Pause, Play, Flame, Award, MoreHorizontal, ChevronDown, ChevronRight,
} from 'lucide-react'
import CerrarBusquedaModal from './CerrarBusquedaModal'
import AddIngresoModal from '../Ingresos/AddIngresoModal'
import { embudoDe, etapasDe, esDescarte, diasDesde, iniciales, colorEtapa, colorDias, COLOR_PRIORIDAD, COLOR_DESCARTE } from '../../lib/busquedas'
import { colorArea, tenue } from '../../lib/colores'

const DESCARTADOS = '__descartados'

const EN_COLUMNA = 4 // cuántas personas se ven en cada etapa antes de "ver todas"

// Dato en gris; solo llevan color los que piden atención (días abierta, prioridad)
function Dato({ icono: Icono, color, children }) {
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs ${color ? 'font-bold' : 'text-ink-2'}`} style={color ? { color } : undefined}>
      <Icono className={`w-3.5 h-3.5 ${color ? '' : 'text-ink-3'}`} />{children}
    </span>
  )
}

function Opcion({ icono: Icono, peligro, onClick, children }) {
  return (
    <button role="menuitem" onClick={onClick}
      className={`w-full text-left px-3 py-2 text-sm flex items-center gap-2 ${peligro ? 'text-red-600 hover:bg-red-50' : 'text-gray-700 hover:bg-gray-50'}`}>
      <Icono className="w-4 h-4" />{children}
    </button>
  )
}

export default function SearchRow({ search, candidates, abiertaInicial = true, onRefresh, onEdit, onOpenCandidate, onAddCandidate }) {
  const [etapa, setEtapa] = useState(null)
  const [ingresoCandidate, setIngresoCandidate] = useState(null)
  const [abierta, setAbierta] = useState(abiertaInicial)
  const [menu, setMenu] = useState(false)
  const [cerrando, setCerrando] = useState(false)
  const [arrastrado, setArrastrado] = useState(null) // id de la persona que se está arrastrando
  const [sobre, setSobre] = useState(null) // etapa sobre la que se la está por soltar
  const isInternal = search.type === 'interna'
  const enUso = candidates.map((c) => c.stage)
  const embudo = embudoDe(search, enUso)
  const STAGES = etapasDe(search, enUso)
  const enPausa = search.status === 'pausa'
  const dias = diasDesde(search.fecha_apertura || search.created_at)
  const descartados = candidates.filter((c) => esDescarte(c.stage))

  const mover = async (c, stage) => {
    await supabase.from('candidates').update({ stage, updated_at: new Date() }).eq('id', c.id)
    onRefresh()
  }

  const cambiarEstado = async (status) => {
    await supabase.from('searches').update({ status }).eq('id', search.id)
    onRefresh()
  }

  const cerrar = async (motivo) => {
    await supabase.from('searches').update({ status: 'cerrada', motivo_cierre: motivo, fecha_cierre: new Date().toISOString().slice(0, 10) }).eq('id', search.id)
    setCerrando(false)
    onRefresh()
  }

  const columnas = [
    ...embudo.map((s) => ({ id: s, titulo: s, color: colorEtapa(search.type, s), gente: candidates.filter((c) => c.stage === s) })),
    { id: DESCARTADOS, titulo: 'Descartados', color: COLOR_DESCARTE, gente: descartados },
  ]
  const elegida = columnas.find((c) => c.id === etapa)

  const soltar = (destino) => {
    const c = candidates.find((x) => x.id === arrastrado)
    setArrastrado(null); setSobre(null)
    if (!c) return
    // Al descartar se abre la ficha, para elegir el tipo de descarte y anotar el motivo antes de guardar
    if (destino === DESCARTADOS) { if (!esDescarte(c.stage)) onOpenCandidate({ ...c, stage: 'No continua' }); return }
    if (c.stage !== destino) mover(c, destino)
  }

  const borrar = async () => {
    if (!confirm(`¿Eliminar la búsqueda "${search.name}"? Se eliminan también sus ${candidates.length} candidatos. No se puede deshacer.`)) return
    const listas = await Promise.all(candidates.map((c) => supabase.storage.from('cvs').list(c.id)))
    const cvs = [...new Set([
      ...candidates.map((c) => c.cv_path),
      ...listas.flatMap(({ data }, i) => (data || []).map((f) => `${candidates[i].id}/${f.name}`)),
    ].filter(Boolean))]
    if (cvs.length) await supabase.storage.from('cvs').remove(cvs)
    await supabase.from('searches').delete().eq('id', search.id)
    onRefresh()
  }

  const cArea = colorArea(search.area)
  const cPrio = COLOR_PRIORIDAD[search.prioridad]

  return (
    <div className={`rounded-2xl border border-line shadow-sm ${enPausa ? 'bg-gray-50' : 'bg-white'}`} style={{ borderLeft: `6px solid ${cArea}` }}>
      <div className="flex items-start gap-3 px-4 py-3.5 flex-wrap sm:flex-nowrap">
        <button onClick={() => setAbierta((v) => !v)} aria-expanded={abierta} title={abierta ? 'Achicar' : 'Ver candidatos'} className="mt-0.5 p-1 rounded-lg text-gray-500 hover:bg-gray-100 shrink-0">
          {abierta ? <ChevronDown className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
        </button>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-bold text-ink text-lg leading-snug">{search.name}</h3>
            {search.area && (
              <span className="text-xs font-bold px-2 py-0.5 rounded-md" style={{ background: tenue(cArea, '1F'), color: cArea }}>{search.area}</span>
            )}
            {enPausa && <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-amber-100 text-amber-800">En pausa</span>}
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1.5">
            <Dato icono={CalendarDays} color={colorDias(dias)}>{dias === null ? 'Sin fecha' : `${dias} día${dias === 1 ? '' : 's'} abierta`}</Dato>
            {cPrio && <Dato icono={Flame} color={search.prioridad === 'Alta' ? cPrio : undefined}>Prioridad {search.prioridad.toLowerCase()}</Dato>}
            <Dato icono={Users}>{candidates.length} candidato{candidates.length === 1 ? '' : 's'} para {search.vacantes || 1} vacante{(search.vacantes || 1) === 1 ? '' : 's'}</Dato>
            {search.seniority && <Dato icono={Award}>{search.seniority}</Dato>}
            {search.solicitante && <Dato icono={User}>{search.solicitante}</Dato>}
            {!isInternal && <Dato icono={Handshake}>{search.consultora || 'Sin consultora'}</Dato>}
            {(search.modalidad || search.ubicacion) && <Dato icono={MapPin}>{[search.modalidad, search.ubicacion].filter(Boolean).join(', ')}</Dato>}
          </div>
          {!abierta && (
            <div className="flex flex-wrap gap-1.5 mt-2.5">
              {candidates.length === 0 && <span className="text-xs text-gray-500">Todavía no hay candidatos.</span>}
              {columnas.filter((c) => c.gente.length).map((c) => (
                <button key={c.id} onClick={() => { setAbierta(true); setEtapa(c.id) }} className="text-xs font-semibold text-ink rounded-full pl-1 pr-2.5 py-0.5 flex items-center gap-1.5 border bg-white hover:bg-gray-50" style={{ borderColor: tenue(c.color, '66') }}>
                  <span className="min-w-5 h-5 px-1 rounded-full text-white flex items-center justify-center" style={{ background: c.color }}>{c.gente.length}</span>{c.titulo}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="flex items-center gap-1.5 shrink-0 ml-9 sm:ml-0">
          <button onClick={onAddCandidate} className="h-9 px-3 rounded-lg border border-brand-300 text-brand-700 hover:bg-brand-50 text-sm font-semibold flex items-center gap-1.5"><UserPlus className="w-4 h-4" />Agregar candidato</button>
          <div className="relative" onKeyDown={(e) => e.key === 'Escape' && setMenu(false)}>
            <button onClick={() => setMenu((v) => !v)} aria-haspopup="menu" aria-expanded={menu} title="Más opciones" className="h-9 w-9 rounded-lg border border-gray-300 text-gray-600 hover:bg-gray-50 flex items-center justify-center"><MoreHorizontal className="w-4 h-4" /></button>
            {menu && (
              <>
                <div className="fixed inset-0 z-30" onClick={() => setMenu(false)} />
                <div role="menu" onClick={() => setMenu(false)} className="absolute left-0 sm:left-auto sm:right-0 top-10 z-40 w-56 bg-white border border-line rounded-xl shadow-lg py-1">
                  <Opcion icono={Pencil} onClick={onEdit}>Editar búsqueda</Opcion>
                  <Opcion icono={enPausa ? Play : Pause} onClick={() => cambiarEstado(enPausa ? 'activa' : 'pausa')}>{enPausa ? 'Reabrir' : 'Poner en pausa'}</Opcion>
                  <Opcion icono={Archive} onClick={() => setCerrando(true)}>Cerrar búsqueda</Opcion>
                  <div className="border-t border-line my-1" />
                  <Opcion icono={Trash2} peligro onClick={borrar}>Eliminar</Opcion>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {abierta && (
        <div className="flex flex-col md:flex-row md:overflow-x-auto border-t border-line">
          {columnas.map((col) => {
            const n = col.gente.length
            const activo = etapa === col.id
            const encima = sobre === col.id
            return (
              <div key={col.id}
                onDragOver={(e) => { if (arrastrado) { e.preventDefault(); if (!encima) setSobre(col.id) } }}
                onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setSobre(null) }}
                onDrop={(e) => { e.preventDefault(); soltar(col.id) }}
                className={`${n ? '' : 'hidden md:block'} md:flex-1 md:min-w-[102px] border-b md:border-b-0 md:border-r last:border-r-0 last:border-b-0 border-line transition-colors`}
                style={{ background: encima ? tenue(col.color, '26') : activo ? tenue(col.color, '12') : undefined }}>
                <button aria-label={`${col.titulo}: ${n}`} aria-expanded={activo} title="Ver el detalle de esta etapa" onClick={() => setEtapa(activo ? null : col.id)}
                  className="w-full md:min-h-[4.25rem] px-2 pt-2 pb-2 flex flex-row-reverse md:flex-col items-center md:items-start justify-between md:justify-start gap-1 text-left hover:bg-gray-50"
                  style={{ borderTop: `3px solid ${n || activo ? col.color : 'transparent'}` }}>
                  <span className={`min-w-5 h-5 px-1 rounded-full text-xs flex items-center justify-center shrink-0 ${n ? 'text-white font-bold' : 'text-gray-500 bg-gray-100'}`} style={n ? { background: col.color } : undefined}>{n}</span>
                  <span className={`text-xs md:text-[11px] leading-tight ${n ? 'font-bold text-ink' : 'text-gray-500'}`}>{col.titulo}</span>
                </button>
                <div className="px-1.5 pb-2 space-y-1.5 md:min-h-[3.5rem]">
                  {col.gente.slice(0, EN_COLUMNA).map((c) => {
                    const d = diasDesde(c.etapa_desde || c.updated_at || c.created_at)
                    return (
                      <div key={c.id} draggable
                        onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', c.name); setArrastrado(c.id) }}
                        onDragEnd={() => { setArrastrado(null); setSobre(null) }}
                        className={`bg-white border border-line rounded-lg shadow-sm hover:border-brand-400 md:cursor-grab ${arrastrado === c.id ? 'opacity-40' : ''}`}>
                        <button onClick={() => onOpenCandidate(c)} className="w-full text-left px-2 py-1.5">
                          <span className="block text-xs font-semibold text-ink leading-snug break-words">{c.name}</span>
                          <span className="flex items-center gap-1 text-[11px] text-gray-500 mt-0.5">
                            {col.id === DESCARTADOS ? c.stage : d === 0 ? 'Hoy' : d === null ? '' : `Hace ${d} día${d === 1 ? '' : 's'}`}
                            {c.cv_path && <FileText className="w-3 h-3 text-brand-600 ml-auto shrink-0" aria-label="Tiene CV" />}
                          </span>
                        </button>
                        {!isInternal && c.stage === 'Ingreso' && (
                          <button onClick={() => setIngresoCandidate(c)} title="Crear ingreso con estos datos" className="w-full border-t border-line text-left text-[11px] font-semibold text-green-700 hover:bg-green-50 rounded-b-lg px-1.5 py-1 flex items-center gap-1"><UserCheck className="w-3 h-3" />Crear ingreso</button>
                        )}
                      </div>
                    )
                  })}
                  {n > EN_COLUMNA && !activo && (
                    <button onClick={() => setEtapa(col.id)} className="w-full text-xs font-semibold text-brand-700 hover:underline py-0.5">Ver los {n}</button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
      {abierta && candidates.length === 0 && (
        <p className="md:hidden border-t border-line px-4 py-3 text-sm text-gray-500">Todavía no hay candidatos.</p>
      )}

      {abierta && elegida && (
        <div className="border-t border-line px-4 py-3 rounded-b-2xl" style={{ background: tenue(elegida.color, '0D') }}>
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm font-bold text-ink">{elegida.titulo} <span className="text-gray-500 font-normal">({elegida.gente.length})</span></p>
            {etapa !== DESCARTADOS && (
              <button onClick={() => onAddCandidate(etapa)} className="text-xs font-semibold text-brand-700 hover:underline flex items-center gap-1"><UserPlus className="w-3.5 h-3.5" />Agregar en esta etapa</button>
            )}
          </div>
          {elegida.gente.length === 0 ? (
            <p className="text-sm text-gray-500 py-2">Nadie en esta etapa.</p>
          ) : (
            <div className="space-y-1.5">
              {elegida.gente.map((c) => {
                const d = diasDesde(c.etapa_desde || c.updated_at || c.created_at)
                return (
                  <div key={c.id} className="flex items-center gap-x-3 gap-y-2 flex-wrap sm:flex-nowrap bg-white border border-line rounded-lg px-3 py-2">
                    <span className="w-9 h-9 rounded-full text-white text-xs font-bold flex items-center justify-center shrink-0" style={{ background: colorEtapa(search.type, c.stage) }}>{iniciales(c.name) || '?'}</span>
                    <button onClick={() => onOpenCandidate(c)} className="flex-1 min-w-0 text-left">
                      <p className="text-sm font-medium text-gray-800 truncate hover:text-brand-600">{c.name}</p>
                      <p className="text-xs text-gray-400 truncate">
                        {[etapa === DESCARTADOS ? c.stage : null, c.fuente, !isInternal && c.consultora, d !== null ? `${d} día${d === 1 ? '' : 's'} en la etapa` : null,
                          isInternal && c.resultado, c.psicologa && `Psicotécnico: ${c.psicologa}`, c.motivo_descarte].filter(Boolean).join(' · ')}
                      </p>
                    </button>
                    {c.cv_path && <span title="Tiene CV" className="text-brand-500"><FileText className="w-4 h-4" /></span>}
                    {!isInternal && c.stage === 'Ingreso' && (
                      <button onClick={() => setIngresoCandidate(c)} title="Crear ingreso con estos datos"
                        className="flex items-center gap-1 text-xs bg-green-100 text-green-700 hover:bg-green-200 px-2 py-1 rounded-full font-medium">
                        <UserCheck className="w-3 h-3" />Crear ingreso
                      </button>
                    )}
                    <select value="" onChange={(e) => e.target.value && mover(c, e.target.value)}
                      className="text-xs border border-line rounded-lg px-2 py-1 bg-white text-gray-600 focus:outline-none focus:ring-1 focus:ring-brand-400">
                      <option value="">Mover a…</option>
                      {STAGES.filter((s) => s !== c.stage).map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {cerrando && <CerrarBusquedaModal nombre={search.name} onClose={() => setCerrando(false)} onCerrar={cerrar} />}
      {ingresoCandidate && (
        <AddIngresoModal
          tipo="general"
          year={new Date().getFullYear()}
          initialData={{
            nombre_apellido: ingresoCandidate.name,
            puesto: search.name,
            area: search.area || '',
            solicitado_por: search.solicitante || '',
            fuente_reclutamiento: ingresoCandidate.fuente || ingresoCandidate.consultora || '',
            fecha_estimada_ingreso: ingresoCandidate.stage_date || '',
          }}
          onClose={() => setIngresoCandidate(null)}
          onAdded={() => setIngresoCandidate(null)}
        />
      )}
    </div>
  )
}
