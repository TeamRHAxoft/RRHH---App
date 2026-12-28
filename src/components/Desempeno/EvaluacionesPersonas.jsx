import { useState, useEffect, useCallback } from 'react'
import { supabase } from '../../lib/supabase'
import { Plus, Trash2, Pencil, X, ListChecks, ClipboardCheck, Eye, Send } from 'lucide-react'
import { calcular, competenciasDe, leerListaPegada, TIPOS, esPrueba, estadoDe, mostrar, RESULTADOS, avisadoEl, fechaCorta } from '../../lib/evaluacionPersonal'
import EvaluacionDetalle from './EvaluacionDetalle'
import MailEvaluacion from './MailEvaluacion'

const input = 'w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400 bg-white'

function Modal({ titulo, onClose, children }) {
  return (
    <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-5 border-b">
          <h3 className="font-semibold text-gray-800">{titulo}</h3>
          <button onClick={onClose} aria-label="Cerrar" className="text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
        </div>
        {children}
      </div>
    </div>
  )
}

function PersonaModal({ ev, year, areas, onClose, onSaved }) {
  const [form, setForm] = useState({
    tipo: ev?.tipo || 'anual', colaborador: ev?.colaborador || '', lider: ev?.lider || '', area: ev?.area || '', puesto: ev?.puesto || '',
    legajo: ev?.legajo || '', fecha_ingreso: ev?.fecha_ingreso || '', es_senior: !!ev?.es_senior,
  })
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const guardar = async (e) => {
    e.preventDefault()
    if (!form.colaborador.trim()) { setError('Falta el nombre del colaborador.'); return }
    setGuardando(true)
    const limpio = (v) => v.trim() || null
    const datos = {
      tipo: form.tipo, colaborador: form.colaborador.trim(), lider: limpio(form.lider), area: form.area || null, puesto: limpio(form.puesto),
      legajo: limpio(form.legajo), fecha_ingreso: form.fecha_ingreso || null, es_senior: form.es_senior,
    }
    const { error: err } = ev
      ? await supabase.from('evaluaciones_personales').update({ ...datos, updated_at: new Date().toISOString() }).eq('id', ev.id)
      : await supabase.from('evaluaciones_personales').insert([{ ...datos, year }])
    setGuardando(false)
    if (err) { setError(err.message); return }
    onSaved(); onClose()
  }

  const campo = (k, label, extra = {}) => (
    <label className="block text-sm font-medium text-gray-700">{label}
      <input value={form[k]} onChange={set(k)} maxLength={200} className={`${input} mt-1 font-normal`} {...extra} />
    </label>
  )
  return (
    <Modal titulo={ev ? 'Datos del colaborador' : `Nueva evaluación ${year}`} onClose={onClose}>
      <form onSubmit={guardar} className="p-5 space-y-3">
        <label className="block text-sm font-medium text-gray-700">Tipo de evaluación
          <select value={form.tipo} onChange={set('tipo')} className={`${input} mt-1 font-normal`}>
            {TIPOS.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
          </select>
        </label>
        {campo('colaborador', 'Nombre y apellido *', { required: true, autoFocus: true })}
        {campo('lider', 'Superior directo (líder)')}
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-sm font-medium text-gray-700">Área
            <select value={form.area} onChange={set('area')} className={`${input} mt-1 font-normal`}>
              <option value="">—</option>
              {areas.map((a) => <option key={a} value={a}>{a}</option>)}
            </select>
          </label>
          {campo('puesto', 'Puesto')}
          {campo('legajo', 'Legajo')}
          {campo('fecha_ingreso', 'Fecha de ingreso', { type: 'date' })}
        </div>
        <label className="flex items-center gap-2 text-sm text-gray-700">
          <input type="checkbox" checked={form.es_senior} onChange={(e) => setForm((f) => ({ ...f, es_senior: e.target.checked }))} />
          Es Sr (habilita crecimiento vertical y especialización técnica)
        </label>
        {error && <p className="text-red-500 text-xs">{error}</p>}
        <div className="flex gap-3 pt-2">
          <button type="button" onClick={onClose} className="flex-1 border border-gray-300 text-gray-700 rounded-lg py-2 text-sm hover:bg-gray-50">Cancelar</button>
          <button disabled={guardando} className="flex-1 bg-brand-600 hover:bg-brand-700 text-white rounded-lg py-2 text-sm font-medium disabled:opacity-50">{guardando ? 'Guardando...' : 'Guardar'}</button>
        </div>
      </form>
    </Modal>
  )
}

function CompetenciasModal({ lista, onClose, onSaved }) {
  const [nueva, setNueva] = useState('')
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [agregando, setAgregando] = useState(!lista.length) // el recuadro para pegar está abierto
  const [aviso, setAviso] = useState('')
  const paraAgregar = leerListaPegada(nueva, lista.map((c) => c.nombre))
  const correr = async (consulta) => {
    const { error: err } = await consulta
    setError(err ? err.message : '')
    if (!err) onSaved()
    return !err
  }
  const agregar = async (e) => {
    e.preventDefault()
    if (!paraAgregar.length) return
    const larga = paraAgregar.find((n) => n.length > 200)
    if (larga) { setError(`Esta es demasiado larga (máximo 200 letras): "${larga.slice(0, 60)}…"`); return }
    const orden = Math.max(0, ...lista.map((c) => c.orden)) + 1
    setGuardando(true)
    if (await correr(supabase.from('evaluacion_competencias').insert(paraAgregar.map((nombre, i) => ({ nombre, orden: orden + i }))))) {
      setNueva(''); setAgregando(false)
      setAviso(paraAgregar.length === 1 ? 'Se guardó 1 competencia.' : `Se guardaron ${paraAgregar.length} competencias.`)
    }
    setGuardando(false)
  }
  const renombrar = (c, nombre) => {
    if (nombre.trim() && nombre.trim() !== c.nombre) correr(supabase.from('evaluacion_competencias').update({ nombre: nombre.trim() }).eq('id', c.id))
  }
  const borrar = (c) => {
    if (confirm(`¿Sacar "${c.nombre}" de la lista? Las evaluaciones que ya tienen nota la conservan.`)) correr(supabase.from('evaluacion_competencias').delete().eq('id', c.id))
  }
  return (
    <Modal titulo="Competencias a evaluar" onClose={onClose}>
      <div className="p-5 space-y-3">
        <p className="text-sm text-ink-2">Son las mismas para todas las evaluaciones. El líder y el colaborador puntúan cada una del 1 al 5.</p>
        {lista.map((c) => (
          <div key={c.id} className="flex gap-2">
            <input defaultValue={c.nombre} maxLength={200} aria-label="Competencia" onBlur={(e) => renombrar(c, e.target.value)} className={input} />
            <button onClick={() => borrar(c)} aria-label={`Sacar ${c.nombre}`} className="text-gray-300 hover:text-red-500 px-2"><Trash2 className="w-4 h-4" /></button>
          </div>
        ))}
        {aviso && <p role="status" className="text-sm text-green-700 bg-green-50 rounded-lg px-3 py-2">{aviso}</p>}
        {!agregando && (
          <div className="flex gap-3 pt-1">
            <button onClick={() => { setAgregando(true); setAviso('') }} className="flex-1 border border-gray-300 text-gray-700 rounded-lg py-2 text-sm hover:bg-gray-50">Agregar más</button>
            <button onClick={onClose} className="flex-1 bg-brand-600 hover:bg-brand-700 text-white rounded-lg py-2 text-sm font-medium">Listo</button>
          </div>
        )}
        {agregando && <form onSubmit={agregar} className="space-y-2">
          <label className="block text-sm font-medium text-gray-700">Pegá la lista, una competencia por renglón
            <textarea rows={6} value={nueva} onChange={(e) => setNueva(e.target.value)} placeholder={'Trabajo en equipo\nComunicación\nOrientación a resultados'} className={`${input} mt-1 font-normal resize-y`} />
          </label>
          <button disabled={!paraAgregar.length || guardando} className="w-full bg-brand-600 hover:bg-brand-700 text-white rounded-lg py-2 text-sm font-medium disabled:opacity-50">
            {guardando ? 'Guardando...' : paraAgregar.length > 1 ? `Agregar ${paraAgregar.length} competencias` : 'Agregar'}
          </button>
          {nueva.trim() && !paraAgregar.length && <p className="text-xs text-ink-2">Esas ya están en la lista.</p>}
        </form>}
        {error && <p className="text-red-500 text-xs">{error}</p>}
      </div>
    </Modal>
  )
}

export default function EvaluacionesPersonas({ year, areas }) {
  const [filas, setFilas] = useState([])
  const [lista, setLista] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [abierta, setAbierta] = useState(null)
  const [editar, setEditar] = useState(null) // null | 'nueva' | evaluación
  const [avisar, setAvisar] = useState(null) // evaluación
  const [verCompetencias, setVerCompetencias] = useState(false)

  const cargar = useCallback(async () => {
    const [e, c] = await Promise.all([
      supabase.from('evaluaciones_personales').select('*').eq('year', year).order('colaborador'),
      supabase.from('evaluacion_competencias').select('*').order('orden'),
    ])
    const err = e.error || c.error
    setError(err ? `No se pudieron cargar las evaluaciones: ${err.message}` : '')
    setFilas(e.data || []); setLista(c.data || []); setCargando(false)
  }, [year])
  useEffect(() => { const t = setTimeout(cargar, 0); return () => clearTimeout(t) }, [cargar])

  const borrar = async (ev) => {
    if (!confirm(`¿Eliminar la evaluación ${ev.year} de ${ev.colaborador}? No se puede deshacer.`)) return
    const { error: err } = await supabase.from('evaluaciones_personales').delete().eq('id', ev.id)
    if (err) setError(err.message)
    else cargar()
  }

  const actual = filas.find((f) => f.id === abierta)
  if (actual) return <EvaluacionDetalle key={actual.id} ev={actual} lista={lista} onVolver={() => setAbierta(null)} onGuardado={cargar} />

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <p className="text-sm text-ink-2">El líder completa la evaluación y el colaborador puede sumar su autoevaluación. El puntaje final lo calcula la app.</p>
        <div className="flex gap-2">
          <button onClick={() => setVerCompetencias(true)} className="flex items-center gap-1.5 border border-line bg-white hover:border-brand-300 text-gray-700 text-sm font-medium px-3 py-2 rounded-lg">
            <ListChecks className="w-4 h-4" />Competencias ({lista.length})
          </button>
          <button onClick={() => setEditar('nueva')} className="flex items-center gap-1.5 bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium px-3 py-2 rounded-lg">
            <Plus className="w-4 h-4" />Nueva evaluación
          </button>
        </div>
      </div>
      {error && <p className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
      {!cargando && !error && !lista.length && (
        <p className="text-sm text-yellow-800 bg-yellow-50 rounded-lg px-3 py-2">Falta cargar las competencias: tocá «Competencias» y agregá las que evalúan. Sin ellas no hay puntaje final.</p>
      )}

      <div className="bg-white rounded-xl border border-line overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-blue-600 text-white text-xs text-left">
              {['Colaborador', 'Área', 'Líder', 'Autoevaluación', 'Estado', 'Puntaje', ''].map((h, i) => <th key={i} className="px-3 py-2 font-semibold bg-blue-600 text-white">{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {cargando ? <tr><td colSpan={7} className="text-center text-gray-400 py-8">Cargando...</td></tr>
              : !filas.length ? <tr><td colSpan={7} className="text-center text-gray-400 py-8">Todavía no hay evaluaciones de {year}.</td></tr>
              : filas.map((ev) => {
                const r = calcular(ev.datos_lider, competenciasDe(lista, ev.datos_lider))
                const est = estadoDe(ev)
                return (
                  <tr key={ev.id} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="px-3 py-2">
                      <span className="font-semibold text-ink">{ev.colaborador}</span>
                      {(ev.puesto || esPrueba(ev)) && <div className="text-xs text-ink-3">{[esPrueba(ev) && 'Período de prueba', ev.puesto].filter(Boolean).join(' · ')}</div>}
                    </td>
                    <td className="px-3 py-2">{ev.area || '—'}</td>
                    <td className="px-3 py-2">{ev.lider || '—'}</td>
                    <td className="px-3 py-2">{ev.auto_lista ? 'Sí' : <span className="text-ink-3">—</span>}</td>
                    <td className="px-3 py-2"><span className={`text-xs font-medium px-2 py-1 rounded-full whitespace-nowrap ${est.clase}`}>{est.texto}</span>{est.texto !== 'Completa' && avisadoEl(ev) && <div className="text-xs text-ink-2 mt-1 whitespace-nowrap">Enviada el {fechaCorta(avisadoEl(ev))}</div>}</td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      {r.final == null ? '—' : <><b>{mostrar(r.final)}</b> <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${RESULTADOS[r.resultado]}`}>{r.resultado}</span></>}
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex items-center justify-end gap-3 text-gray-400">
                        <button onClick={() => setAbierta(ev.id)} aria-label={`${est.texto === 'Completa' ? 'Ver' : 'Completar'} evaluación de ${ev.colaborador}`}
                          className={`flex items-center gap-1.5 whitespace-nowrap text-sm font-semibold px-3 py-1.5 rounded-lg border border-[#8B5CF6] ${est.texto === 'Completa' ? 'bg-white text-[#6D28D9] hover:bg-[#8B5CF6]/10' : 'bg-[#8B5CF6] text-white hover:bg-[#7C3AED]'}`}>
                          {est.texto === 'Completa' ? <><Eye className="w-4 h-4" />Ver</> : <><ClipboardCheck className="w-4 h-4" />Completar</>}
                        </button>
                        {est.texto !== 'Completa' && <button onClick={() => setAvisar(ev)} aria-label={`Enviar la evaluación de ${ev.colaborador}`} className="flex items-center gap-1.5 whitespace-nowrap text-sm font-medium px-3 py-1.5 rounded-lg border border-line text-gray-700 hover:border-brand-300 hover:text-brand-600"><Send className="w-4 h-4" />{avisadoEl(ev) ? 'Reenviar' : 'Enviar'}</button>}
                        <button onClick={() => setEditar(ev)} aria-label={`Editar datos de ${ev.colaborador}`} className="hover:text-brand-600"><Pencil className="w-4 h-4" /></button>
                        <button onClick={() => borrar(ev)} aria-label={`Eliminar evaluación de ${ev.colaborador}`} className="hover:text-red-500"><Trash2 className="w-4 h-4" /></button>
                      </div>
                    </td>
                  </tr>
                )
              })}
          </tbody>
        </table>
      </div>

      {editar && <PersonaModal ev={editar === 'nueva' ? null : editar} year={year} areas={areas} onClose={() => setEditar(null)} onSaved={cargar} />}
      {avisar && <MailEvaluacion ev={avisar} filas={filas} onClose={() => setAvisar(null)} onEnviado={cargar} />}
      {verCompetencias && <CompetenciasModal lista={lista} onClose={() => setVerCompetencias(false)} onSaved={cargar} />}
    </div>
  )
}
