import { useState } from 'react'
import { supabase } from '../../lib/supabase'
import {
  Pencil, Trash2, Handshake, Archive, UserPlus, Users, CalendarDays, User, MapPin, FileText, UserCheck, Pause, Play, Flame, Award,
} from 'lucide-react'
import AddIngresoModal from '../Ingresos/AddIngresoModal'
import { embudoDe, etapasDe, esDescarte, diasDesde, iniciales, MOTIVOS_CIERRE, colorEtapa, colorDias, COLOR_PRIORIDAD, COLOR_DESCARTE } from '../../lib/busquedas'
import { colorArea, tenue } from '../../lib/colores'

const DESCARTADOS = '__descartados'

function Circulo({ n, activo, color }) {
  return (
    <span
      className="w-10 h-10 rounded-full flex items-center justify-center text-base font-bold mx-auto transition-all"
      style={n
        ? { background: color, color: '#fff', boxShadow: activo ? `0 0 0 4px ${tenue(color, '40')}` : 'none', transform: activo ? 'scale(1.08)' : 'none' }
        : { background: tenue(color, '14'), color: tenue(color, '99'), boxShadow: activo ? `0 0 0 4px ${tenue(color, '33')}` : 'none' }}
    >{n}</span>
  )
}

function Dato({ icono: Icono, color, children }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full"
      style={{ background: tenue(color, '14'), color }}>
      <Icono className="w-3.5 h-3.5" />{children}
    </span>
  )
}

export default function SearchRow({ search, candidates, onRefresh, onEdit, onOpenCandidate, onAddCandidate }) {
  const [etapa, setEtapa] = useState(null)
  const [ingresoCandidate, setIngresoCandidate] = useState(null)
  const isInternal = search.type === 'interna'
  const enUso = candidates.map((c) => c.stage)
  const embudo = embudoDe(search, enUso)
  const STAGES = etapasDe(search, enUso)
  const enPausa = search.status === 'pausa'
  const dias = diasDesde(search.fecha_apertura || search.created_at)
  const descartados = candidates.filter((c) => esDescarte(c.stage))
  const deEtapa = etapa === DESCARTADOS ? descartados : candidates.filter((c) => c.stage === etapa)

  const mover = async (c, stage) => {
    await supabase.from('candidates').update({ stage, updated_at: new Date() }).eq('id', c.id)
    onRefresh()
  }

  const cambiarEstado = async (status) => {
    await supabase.from('searches').update({ status }).eq('id', search.id)
    onRefresh()
  }

  const cerrar = async () => {
    const opciones = MOTIVOS_CIERRE.map((m, i) => `${i + 1}. ${m}`).join('\n')
    const r = prompt(`¿Por qué se cierra "${search.name}"? Escribí el número:\n${opciones}`, '1')
    if (r === null) return
    const motivo = MOTIVOS_CIERRE[Number(r) - 1] || r.trim() || null
    await supabase.from('searches').update({ status: 'cerrada', motivo_cierre: motivo, fecha_cierre: new Date().toISOString().slice(0, 10) }).eq('id', search.id)
    onRefresh()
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

  const accion = 'p-1.5 rounded-lg text-gray-400 hover:bg-brand-50 hover:text-brand-600'

  const cArea = colorArea(search.area)
  const cPrio = COLOR_PRIORIDAD[search.prioridad]

  return (
    <div className={`bg-white rounded-2xl border border-line overflow-hidden shadow-sm hover:shadow-md transition-shadow ${enPausa ? 'opacity-75' : ''}`}
      style={{ borderLeft: `6px solid ${cArea}` }}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-5 pt-4 pb-2">
        <div className="flex-1 min-w-[14rem]">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-bold text-ink text-lg leading-snug" title={search.name}>{search.name}</h3>
            {search.area && (
              <span className="text-[11px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-md" style={{ background: tenue(cArea, '1F'), color: cArea }}>{search.area}</span>
            )}
          </div>
        </div>
        <span className={`text-xs font-bold px-3 py-1 rounded-full ${enPausa ? 'bg-amber-100 text-amber-700' : 'bg-green-100 text-green-700'}`}>
          {enPausa ? 'En pausa' : 'Abierta'}
        </span>
        <span className="text-sm font-bold text-brand-700 bg-brand-50 flex items-center gap-1 px-2.5 py-1 rounded-full" title="Candidatos"><Users className="w-4 h-4" />{candidates.length}</span>
        <div className="flex items-center">
          <button onClick={onAddCandidate} title="Agregar candidato" className={accion}><UserPlus className="w-4 h-4" /></button>
          <button onClick={onEdit} title="Editar búsqueda" className={accion}><Pencil className="w-4 h-4" /></button>
          <button onClick={() => cambiarEstado(enPausa ? 'activa' : 'pausa')} title={enPausa ? 'Reabrir' : 'Poner en pausa'} className={accion}>
            {enPausa ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
          </button>
          <button onClick={cerrar} title="Cerrar búsqueda (pasa al historial)" className={accion}><Archive className="w-4 h-4" /></button>
          <button onClick={borrar} title="Eliminar búsqueda" className="p-1.5 rounded-lg text-gray-300 hover:bg-red-50 hover:text-red-500"><Trash2 className="w-4 h-4" /></button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 px-5 pb-3">
        <Dato icono={CalendarDays} color={colorDias(dias)}>{dias === null ? '—' : `${dias} día${dias === 1 ? '' : 's'} abierta`}</Dato>
        {cPrio && <Dato icono={Flame} color={cPrio}>Prioridad {search.prioridad.toLowerCase()}</Dato>}
        {search.seniority && <Dato icono={Award} color="#8B5CF6">{search.seniority}</Dato>}
        <Dato icono={Users} color="#6366F1">{search.vacantes || 1} vacante{(search.vacantes || 1) === 1 ? '' : 's'}</Dato>
        {search.solicitante && <Dato icono={User} color="#0F5B80">{search.solicitante}</Dato>}
        {!isInternal && <Dato icono={Handshake} color={search.consultora ? '#8B5CF6' : '#64748B'}>{search.consultora || 'Sin consultora'}</Dato>}
        {(search.modalidad || search.ubicacion) && <Dato icono={MapPin} color="#0EA5A4">{[search.modalidad, search.ubicacion].filter(Boolean).join(' · ')}</Dato>}
      </div>

      <div className="flex overflow-x-auto border-t border-line bg-gray-50/40">
        {embudo.map((s) => {
          const n = candidates.filter((c) => c.stage === s).length
          const color = colorEtapa(search.type, s)
          const activo = etapa === s
          return (
            <button key={s} aria-label={`${s}: ${n}`} onClick={() => setEtapa(activo ? null : s)}
              className="flex-1 min-w-[72px] pt-3 pb-2.5 px-1 text-center transition-colors border-b-4"
              style={{ borderBottomColor: n || activo ? color : 'transparent', background: activo ? tenue(color, '14') : undefined }}>
              <Circulo n={n} activo={activo} color={color} />
              <p className="text-[11px] leading-tight mt-1.5 font-semibold" style={{ color: n ? color : '#94A3B8' }}>{s}</p>
            </button>
          )
        })}
        <button aria-label={`Descartados: ${descartados.length}`} onClick={() => setEtapa(etapa === DESCARTADOS ? null : DESCARTADOS)}
          className="flex-1 min-w-[72px] pt-3 pb-2.5 px-1 text-center border-l border-line border-b-4"
          style={{ borderBottomColor: descartados.length || etapa === DESCARTADOS ? COLOR_DESCARTE : 'transparent', background: etapa === DESCARTADOS ? tenue(COLOR_DESCARTE, '14') : undefined }}>
          <Circulo n={descartados.length} activo={etapa === DESCARTADOS} color={COLOR_DESCARTE} />
          <p className="text-[11px] leading-tight mt-1.5 font-semibold" style={{ color: descartados.length ? COLOR_DESCARTE : '#94A3B8' }}>Descartados</p>
        </button>
      </div>

      {etapa && (
        <div className="border-t border-line px-5 py-3" style={{ background: tenue(etapa === DESCARTADOS ? COLOR_DESCARTE : colorEtapa(search.type, etapa), '0D') }}>
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm font-bold" style={{ color: etapa === DESCARTADOS ? COLOR_DESCARTE : colorEtapa(search.type, etapa) }}>{etapa === DESCARTADOS ? 'Descartados' : etapa} <span className="text-gray-400 font-normal">({deEtapa.length})</span></p>
            {etapa !== DESCARTADOS && (
              <button onClick={() => onAddCandidate(etapa)} className="text-xs text-brand-600 hover:underline flex items-center gap-1"><UserPlus className="w-3.5 h-3.5" />Agregar acá</button>
            )}
          </div>
          {deEtapa.length === 0 ? (
            <p className="text-sm text-gray-400 py-2">Nadie en esta etapa.</p>
          ) : (
            <div className="space-y-1.5">
              {deEtapa.map((c) => {
                const d = diasDesde(c.etapa_desde || c.updated_at || c.created_at)
                return (
                  <div key={c.id} className="flex items-center gap-3 bg-white border border-line rounded-lg px-3 py-2">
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
