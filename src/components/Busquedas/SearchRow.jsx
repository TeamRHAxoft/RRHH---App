import { useState } from 'react'
import { supabase } from '../../lib/supabase'
import {
  Pencil, Trash2, Handshake, Archive, UserPlus, Users, CalendarDays, Building2, User, MapPin, FileText, UserCheck, Pause, Play,
} from 'lucide-react'
import AddIngresoModal from '../Ingresos/AddIngresoModal'
import { embudoDe, etapasDe, esDescarte, diasDesde, iniciales, TONO_PRIORIDAD, MOTIVOS_CIERRE } from '../../lib/busquedas'

const DESCARTADOS = '__descartados'

function Circulo({ n, activo, tono }) {
  return (
    <span className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-semibold mx-auto transition-colors ${
      activo ? 'bg-brand-600 text-white ring-4 ring-brand-100' : n ? tono : 'bg-gray-100 text-gray-400'
    }`}>{n}</span>
  )
}

export default function SearchRow({ search, candidates, onRefresh, onEdit, onOpenCandidate, onAddCandidate }) {
  const [etapa, setEtapa] = useState(null)
  const [ingresoCandidate, setIngresoCandidate] = useState(null)
  const isInternal = search.type === 'interna'
  const embudo = embudoDe(search.type)
  const STAGES = etapasDe(search.type)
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
    const cvs = candidates.map((c) => c.cv_path).filter(Boolean)
    if (cvs.length) await supabase.storage.from('cvs').remove(cvs)
    await supabase.from('searches').delete().eq('id', search.id)
    onRefresh()
  }

  const accion = 'p-1.5 rounded-lg text-gray-400 hover:bg-white hover:text-brand-600'

  return (
    <div className={`bg-white rounded-xl border border-line overflow-hidden ${enPausa ? 'opacity-80' : ''}`}>
      <div className="flex items-center gap-3 px-4 py-3 bg-gray-50 border-b border-line">
        <h3 className="font-semibold text-gray-800 text-base flex-1 min-w-0 truncate" title={search.name}>{search.name}</h3>
        <span className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${enPausa ? 'bg-amber-50 text-amber-700 border-amber-200' : 'bg-green-50 text-green-700 border-green-200'}`}>
          {enPausa ? 'En pausa' : 'Abierta'}
        </span>
        <span className="text-xs text-gray-500 flex items-center gap-1" title="Candidatos"><Users className="w-3.5 h-3.5" />{candidates.length}</span>
        <div className="flex items-center">
          <button onClick={onAddCandidate} title="Agregar candidato" className={accion}><UserPlus className="w-4 h-4" /></button>
          <button onClick={onEdit} title="Editar búsqueda" className={accion}><Pencil className="w-4 h-4" /></button>
          <button onClick={() => cambiarEstado(enPausa ? 'activa' : 'pausa')} title={enPausa ? 'Reabrir' : 'Poner en pausa'} className={accion}>
            {enPausa ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
          </button>
          <button onClick={cerrar} title="Cerrar búsqueda (pasa al historial)" className={accion}><Archive className="w-4 h-4" /></button>
          <button onClick={borrar} title="Eliminar búsqueda" className="p-1.5 rounded-lg text-gray-300 hover:bg-white hover:text-red-500"><Trash2 className="w-4 h-4" /></button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 px-4 py-2 text-xs text-gray-500 border-b border-line">
        <span className="flex items-center gap-1"><CalendarDays className="w-3.5 h-3.5 text-brand-500" />{dias === null ? '—' : `${dias} día${dias === 1 ? '' : 's'} abierta`}</span>
        {search.area && <span className="flex items-center gap-1"><Building2 className="w-3.5 h-3.5 text-brand-500" />{search.area}</span>}
        {search.solicitante && <span className="flex items-center gap-1"><User className="w-3.5 h-3.5 text-brand-500" />{search.solicitante}</span>}
        {!isInternal && (
          <span className="flex items-center gap-1"><Handshake className="w-3.5 h-3.5 text-brand-500" />{search.consultora || 'Sin consultora'}</span>
        )}
        {(search.modalidad || search.ubicacion) && (
          <span className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5 text-brand-500" />{[search.modalidad, search.ubicacion].filter(Boolean).join(' · ')}</span>
        )}
        <span>{search.vacantes || 1} vacante{(search.vacantes || 1) === 1 ? '' : 's'}</span>
        {search.prioridad && <span className={`font-medium ${TONO_PRIORIDAD[search.prioridad] || ''}`}>Prioridad {search.prioridad.toLowerCase()}</span>}
      </div>

      <div className="flex overflow-x-auto">
        {embudo.map((s) => {
          const n = candidates.filter((c) => c.stage === s).length
          return (
            <button key={s} aria-label={`${s}: ${n}`} onClick={() => setEtapa(etapa === s ? null : s)}
              className={`flex-1 min-w-[84px] py-3 px-1 border-r border-line text-center hover:bg-brand-50/50 ${etapa === s ? 'bg-brand-50' : ''}`}>
              <Circulo n={n} activo={etapa === s} tono={s === 'Ingreso' ? 'bg-green-100 text-green-700' : 'bg-brand-100 text-brand-700'} />
              <p className="text-[11px] leading-tight text-gray-600 mt-1.5">{s}</p>
            </button>
          )
        })}
        <button aria-label={`Descartados: ${descartados.length}`} onClick={() => setEtapa(etapa === DESCARTADOS ? null : DESCARTADOS)}
          className={`flex-1 min-w-[84px] py-3 px-1 text-center bg-gray-50 hover:bg-red-50/50 ${etapa === DESCARTADOS ? 'bg-red-50' : ''}`}>
          <Circulo n={descartados.length} activo={etapa === DESCARTADOS} tono="bg-red-100 text-red-600" />
          <p className="text-[11px] leading-tight text-gray-600 mt-1.5">Descartados</p>
        </button>
      </div>

      {etapa && (
        <div className="border-t border-line bg-gray-50/50 px-4 py-3">
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm font-semibold text-gray-700">{etapa === DESCARTADOS ? 'Descartados' : etapa} <span className="text-gray-400 font-normal">({deEtapa.length})</span></p>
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
                    <span className="w-8 h-8 rounded-full bg-brand-100 text-brand-700 text-xs font-semibold flex items-center justify-center shrink-0">{iniciales(c.name) || '?'}</span>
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
