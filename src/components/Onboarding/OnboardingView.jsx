import { useState, useEffect, useCallback } from 'react'
import { supabase } from '../../lib/supabase'
import { Plus, Trash2, Pencil, Check, ChevronUp, ChevronDown, Settings2, BarChart3 } from 'lucide-react'
import Titulo from '../common/Titulo'
import TextoConLinks from '../common/TextoConLinks'
import EstructuraModal from './EstructuraModal'
import AvanceEquipo from './AvanceEquipo'
import AvanceMiEquipo from './AvanceMiEquipo'
import { MiAvance, MiOpinion } from './MiAvance'
import { EMPRESAS, INICIAL, avanceDe, hijos, opcionesDe } from '../../lib/estructuraOnboarding'

// ── Step card ────────────────────────────────────────────────────────────────
function StepCard({ soloLectura, marcas, step, index, total, onDelete, onUpdate, onMoveUp, onMoveDown }) {
  const [editing, setEditing] = useState(false)
  const hecho = !!marcas?.hechos.has(step.id)
  const [form, setForm] = useState({ titulo: step.titulo, donde_encontrarlo: step.donde_encontrarlo || '' })

  const handleSave = async () => {
    await onUpdate(step.id, form)
    setEditing(false)
  }

  return (
    <div className="flex gap-3 group">
      {/* Timeline */}
      <div className="flex flex-col items-center flex-shrink-0">
        <div className={`w-8 h-8 rounded-full text-white text-sm font-bold flex items-center justify-center z-10 shadow ${hecho ? 'bg-green-600' : 'bg-brand-600'}`}>
          {hecho ? <Check className="w-4 h-4" /> : index + 1}
        </div>
        {index < total - 1 && <div className="w-0.5 bg-brand-200 flex-1 my-1" style={{ minHeight: '24px' }} />}
      </div>

      {/* Card */}
      <div className={`flex-1 mb-4 rounded-xl border transition-all ${editing ? 'border-brand-300 bg-brand-50' : 'border-line bg-white hover:border-brand-200'}`}>
        {editing ? (
          <div className="p-3 space-y-2">
            <input
              autoFocus
              value={form.titulo}
              onChange={(e) => setForm({ ...form, titulo: e.target.value })}
              placeholder="Título del paso"
              className="w-full text-sm border border-brand-300 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-brand-400"
            />
            <input
              value={form.donde_encontrarlo}
              onChange={(e) => setForm({ ...form, donde_encontrarlo: e.target.value })}
              placeholder="Dónde encontrarlo (si pegás un link, se abre con un clic)"
              className="w-full text-sm border border-brand-300 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-brand-400"
            />
            <div className="flex gap-2">
              <button onClick={handleSave} className="flex items-center gap-1 text-xs bg-brand-600 text-white rounded-lg px-3 py-1.5 hover:bg-brand-700">
                <Check className="w-3 h-3" /> Guardar
              </button>
              <button onClick={() => setEditing(false)} className="text-xs border border-gray-300 rounded-lg px-3 py-1.5 hover:bg-gray-50">
                Cancelar
              </button>
            </div>
          </div>
        ) : (
          <div className="p-3 flex items-start justify-between gap-2">
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-gray-800"><TextoConLinks>{step.titulo}</TextoConLinks></p>
              {step.donde_encontrarlo && (
                <p className="text-xs text-ink-2 mt-0.5"><TextoConLinks>{step.donde_encontrarlo}</TextoConLinks></p>
              )}
              {marcas && (
                <label className="mt-2 inline-flex items-center gap-2 text-sm text-ink-2 cursor-pointer">
                  <input type="checkbox" checked={hecho} disabled={marcas.bloqueado} onChange={(e) => marcas.marcar(step.id, e.target.checked)} aria-label={`Ya lo hice: ${step.titulo}`} className="w-4 h-4 accent-green-600" />
                  {hecho ? 'Hecho' : 'Ya lo hice'}
                </label>
              )}
            </div>
            {!soloLectura && <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
              <button onClick={onMoveUp} disabled={index === 0} className="text-gray-300 hover:text-brand-500 p-1 disabled:opacity-20">
                <ChevronUp className="w-3.5 h-3.5" />
              </button>
              <button onClick={onMoveDown} disabled={index === total - 1} className="text-gray-300 hover:text-brand-500 p-1 disabled:opacity-20">
                <ChevronDown className="w-3.5 h-3.5" />
              </button>
              <button onClick={() => setEditing(true)} className="text-gray-300 hover:text-brand-500 p-1">
                <Pencil className="w-3.5 h-3.5" />
              </button>
              <button onClick={() => onDelete(step.id)} className="text-gray-300 hover:text-red-400 p-1">
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>}
          </div>
        )}
      </div>
    </div>
  )
}

// ── Roadmap ──────────────────────────────────────────────────────────────────
function Roadmap({ soloLectura, marcas, onCambio, empresa, area, equipo, puesto }) {
  const [steps, setSteps] = useState([])
  const [loading, setLoading] = useState(true)
  const [newTitle, setNewTitle] = useState('')
  const [newDonde, setNewDonde] = useState('')
  const [adding, setAdding] = useState(false)

  useEffect(() => { fetchSteps() }, [empresa, area, equipo, puesto])

  const fetchSteps = async () => {
    setLoading(true)
    let q = supabase.from('onboarding_recursos').select('*')
      .eq('empresa', empresa).eq('area', area)
    if (equipo) q = q.eq('equipo', equipo); else q = q.is('equipo', null)
    if (puesto) q = q.eq('puesto', puesto); else q = q.is('puesto', null)
    const { data } = await q.order('orden', { ascending: true })
    setSteps(data || [])
    setLoading(false)
  }

  const handleAdd = async () => {
    if (!newTitle.trim()) return
    const orden = steps.length > 0 ? Math.max(...steps.map((s) => s.orden)) + 1 : 1
    await supabase.from('onboarding_recursos').insert([{
      empresa, area,
      equipo: equipo || null,
      puesto: puesto || null,
      titulo: newTitle.trim(),
      donde_encontrarlo: newDonde.trim() || null,
      orden,
    }])
    setNewTitle('')
    setNewDonde('')
    setAdding(false)
    fetchSteps(); onCambio()
  }

  const handleDelete = async (id) => {
    if (confirm('¿Eliminar este paso?')) {
      await supabase.from('onboarding_recursos').delete().eq('id', id)
      fetchSteps(); onCambio()
    }
  }

  const handleUpdate = async (id, fields) => {
    await supabase.from('onboarding_recursos').update({ ...fields, updated_at: new Date() }).eq('id', id)
    fetchSteps()
  }

  const handleMove = async (index, direction) => {
    const newSteps = [...steps]
    const swapIdx = index + direction
    const a = newSteps[index]
    const b = newSteps[swapIdx]
    await Promise.all([
      supabase.from('onboarding_recursos').update({ orden: b.orden }).eq('id', a.id),
      supabase.from('onboarding_recursos').update({ orden: a.orden }).eq('id', b.id),
    ])
    fetchSteps()
  }

  if (loading) return <div className="flex items-center justify-center h-32 text-gray-400 text-sm">Cargando...</div>

  return (
    <div className="pt-2">
      {steps.length === 0 && !adding && (
        <p className="text-sm text-gray-400 mb-4">{soloLectura ? 'RRHH todavía no cargó los pasos.' : 'Sin pasos todavía. Agregá el primero.'}</p>
      )}

      {steps.map((step, i) => (
        <StepCard soloLectura={soloLectura} marcas={marcas}
          key={step.id}
          step={step}
          index={i}
          total={steps.length}
          onDelete={handleDelete}
          onUpdate={handleUpdate}
          onMoveUp={() => handleMove(i, -1)}
          onMoveDown={() => handleMove(i, 1)}
        />
      ))}

      {adding ? (
        <div className="flex gap-3">
          <div className="flex flex-col items-center flex-shrink-0">
            <div className="w-8 h-8 rounded-full bg-brand-200 text-brand-700 text-sm font-bold flex items-center justify-center">
              {steps.length + 1}
            </div>
          </div>
          <div className="flex-1 bg-brand-50 border border-brand-200 rounded-xl p-3 space-y-2">
            <input
              autoFocus
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
              placeholder="Título del paso *"
              className="w-full text-sm border border-brand-300 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-brand-400"
            />
            <input
              value={newDonde}
              onChange={(e) => setNewDonde(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
              placeholder="Dónde encontrarlo (si pegás un link, se abre con un clic)"
              className="w-full text-sm border border-brand-300 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-brand-400"
            />
            <div className="flex gap-2">
              <button onClick={handleAdd} className="flex items-center gap-1 text-xs bg-brand-600 text-white rounded-lg px-3 py-1.5 hover:bg-brand-700">
                <Check className="w-3 h-3" /> Agregar
              </button>
              <button onClick={() => setAdding(false)} className="text-xs border border-gray-300 rounded-lg px-3 py-1.5 hover:bg-gray-50">
                Cancelar
              </button>
            </div>
          </div>
        </div>
      ) : !soloLectura && (
        <button
          onClick={() => setAdding(true)}
          className="flex items-center gap-2 text-sm text-brand-600 hover:bg-brand-50 px-3 py-2 rounded-lg transition-colors"
        >
          <Plus className="w-4 h-4" />
          Agregar paso
        </button>
      )}
    </div>
  )
}

// ── Main view ────────────────────────────────────────────────────────────────
/** vistaPrevia: RRHH mirando el onboarding de otra persona, { email }. No se puede marcar nada. */
export default function OnboardingView({ soloLectura, esLider, vistaPrevia }) {
  const [empresa, setEmpresa] = useState('principal')
  const [elegida, setElegida] = useState({}) // { area, equipo, puesto }
  const [filas, setFilas] = useState(null)
  const [pasos, setPasos] = useState([]) // dónde hay pasos cargados
  const [aviso, setAviso] = useState('')
  const [editar, setEditar] = useState(false)
  const [verAvance, setVerAvance] = useState(false)
  const [mio, setMio] = useState(null) // lo de quien está usando la app: { hechos, recorrido }

  const cargarPasos = useCallback(async () => {
    const { data } = await supabase.from('onboarding_recursos').select('id, empresa, area, equipo, puesto')
    setPasos(data || [])
  }, [])
  const cargar = useCallback(async () => {
    const [e] = await Promise.all([supabase.from('onboarding_estructura').select('*').order('orden'), cargarPasos()])
    // PGRST205 / 42P01: todavía no se corrió onboarding_estructura.sql
    const falta = ['PGRST205', '42P01'].includes(e.error?.code) || /onboarding_estructura/.test(e.error?.message || '')
    setAviso(!e.error ? '' : falta ? 'sql' : `No se pudieron cargar las áreas: ${e.error.message}`)
    setFilas((antes) => e.data || antes || INICIAL)
  }, [cargarPasos])
  useEffect(() => { const t = setTimeout(cargar, 0); return () => clearTimeout(t) }, [cargar])

  // Líderes y colaboradores: qué pasos hicieron y qué opinaron. Se abre en el recorrido que ya venían haciendo.
  const [mirandoA] = useState(vistaPrevia || null)
  useEffect(() => {
    if (!soloLectura) return
    let sigue = true
    const leer = async () => {
      if (!mirandoA) return supabase.rpc('mi_onboarding', {})
      const [r, a] = await Promise.all([supabase.from('onboarding_recorridos').select('*').eq('email', mirandoA.email || ''), supabase.from('onboarding_avance').select('*').eq('email', mirandoA.email || '')])
      return { error: r.error || a.error, data: { recorrido: r.data?.[0] || null, hechos: (a.data || []).map((x) => x.paso) } }
    }
    leer().then(({ data, error }) => {
      if (!sigue) return
      // PGRST202 / PGRST205: falta correr onboarding_estructura.sql. Se ve como antes, sin marcar pasos.
      if (error) { if (!['PGRST202', 'PGRST205', '42P01'].includes(error.code)) setAviso(`No se pudo cargar tu avance: ${error.message}`); return }
      const r = data.recorrido
      setMio({ recorrido: r, hechos: new Set(data.hechos) })
      if (r) { setEmpresa(r.empresa); setElegida({ area: r.area, equipo: r.equipo, puesto: r.puesto }) }
    })
    return () => { sigue = false }
  }, [soloLectura, mirandoA])

  // Si lo elegido cambió de nombre o se quitó, se vuelve a elegir
  const { areas, equipos, puestos, area, equipo, puesto } = opcionesDe(filas || [], { empresa, ...elegida })
  const needsEquipo = equipos.length > 0
  const needsPuesto = puestos.length > 0

  const handleEmpresa = (e) => { setEmpresa(e); setElegida({}) }
  const handleArea = (a) => setElegida({ area: a })
  const handleEquipo = (e) => setElegida({ area, equipo: e })
  const setPuesto = (p) => setElegida({ area, equipo, puesto: p })

  const canShowRoadmap = area && (!needsEquipo || equipo) && (!needsPuesto || puesto)
  // Pasos cargados más arriba (por ejemplo, antes de que el área tuviera equipos): se siguen viendo
  const generales = !area ? [] : [
    { equipo: null, puesto: null, titulo: `Para toda el área ${area}` },
    equipo && { equipo, puesto: null, titulo: `Para todo el equipo ${equipo}` },
    puesto && equipo && { equipo: null, puesto, titulo: `Para ${puesto} de toda el área ${area}` },
  ].filter((g) => g && !(canShowRoadmap && g.equipo === equipo && g.puesto === puesto)
    && pasos.some((p) => p.empresa === empresa && p.area === area && (p.equipo || null) === g.equipo && (p.puesto || null) === g.puesto))

  // Si solo hay pasos generales, líderes y colaboradores no ven un recuadro vacío
  const hayPropios = pasos.some((p) => p.empresa === empresa && p.area === area && (p.equipo || null) === equipo && (p.puesto || null) === puesto)
  const lugar = { empresa, area, equipo, puesto }
  // El líder mira los pasos de su gente: solo marca los suyos, si RRHH le asignó un onboarding para su propio puesto
  const suyo = mio?.recorrido
  const esSuLugar = !!suyo && ['empresa', 'area', 'equipo', 'puesto'].every((k) => (suyo[k] || null) === (lugar[k] || null))
  const avance = mio && canShowRoadmap && (!esLider || esSuLugar) ? avanceDe(pasos, mio.hechos, lugar) : null
  const marcar = async (paso, hecho) => {
    const poner = (si) => setMio((m) => { const hechos = new Set(m.hechos); if (si) hechos.add(paso); else hechos.delete(paso); return { ...m, hechos } })
    poner(hecho); setAviso('')
    const { error } = await supabase.rpc('marcar_onboarding', { paso, hecho, lugar })
    if (error) { poner(!hecho); setAviso(`No se pudo guardar: ${error.message}`) }
  }
  const marcas = avance ? { hechos: mio.hechos, bloqueado: !!vistaPrevia, marcar } : null
  const opinar = async (opinion) => {
    const { error } = await supabase.rpc('opinar_onboarding', { ...opinion, lugar })
    if (error) throw new Error(error.message)
    setMio((m) => ({ ...m, recorrido: { ...m.recorrido, ...lugar, ...opinion } }))
  }

  const breadcrumb = [area, equipo, puesto].filter(Boolean).join(' › ')

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-6">
      <Titulo seccion="onboarding" subtitulo="Roadmap de incorporación por área y puesto">Onboarding</Titulo>
      {aviso && aviso !== 'sql' && <p role="alert" className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">{aviso}</p>}
      {!soloLectura && filas && (aviso === 'sql'
        ? <p className="text-sm text-yellow-800 bg-yellow-50 rounded-lg px-3 py-2">Para agregar o modificar áreas falta correr onboarding_estructura.sql en Supabase.</p>
        : <div className="flex flex-wrap gap-2"><button onClick={() => setEditar(true)} className="flex items-center gap-1.5 border border-brand-600 text-brand-600 bg-white hover:bg-brand-50 text-sm font-medium px-4 py-2 rounded-lg"><Settings2 className="w-4 h-4" />Agregar o modificar áreas y equipos</button>
          <button onClick={() => setVerAvance(true)} className="flex items-center gap-1.5 border border-brand-600 text-brand-600 bg-white hover:bg-brand-50 text-sm font-medium px-4 py-2 rounded-lg"><BarChart3 className="w-4 h-4" />Avance y opiniones</button></div>)}

      {esLider && <AvanceMiEquipo comoOtro={vistaPrevia?.email} />}

      {esLider && (
        <div className="space-y-2">
          <h3 className="font-semibold text-gray-800">{esSuLugar ? 'Tu onboarding' : 'Qué pasos tiene cada puesto'}</h3>
          {esSuLugar ? <p className="text-sm text-ink-2">Es el que RRHH te asignó para tu puesto. Si elegís otro puesto, sus pasos son solo para consultar.</p>
            : <p className="text-sm text-ink-2">Es para consultar: <b>no lo tenés que completar vos</b>. Los pasos los marca cada persona desde su usuario.</p>}
          {suyo && !esSuLugar && <button type="button" onClick={() => { setEmpresa(suyo.empresa); setElegida({ area: suyo.area, equipo: suyo.equipo, puesto: suyo.puesto }) }} className="text-sm font-medium text-brand-600 hover:underline">Volver a mi onboarding</button>}
        </div>
      )}

      {/* Empresa tabs */}
      <div className="flex gap-1 bg-gray-100 p-1 rounded-lg w-fit">
        {EMPRESAS.map(({ id: key, nombre }) => (
          <button
            key={key}
            onClick={() => handleEmpresa(key)}
            className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${
              empresa === key ? 'bg-white text-brand-700 shadow-sm' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            {nombre}
          </button>
        ))}
      </div>

      {/* Área */}
      <div>
        <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Área</p>
        <div className="flex flex-wrap gap-2">
          {!filas && <p className="text-sm text-ink-2">Cargando...</p>}
          {areas.map((a) => (
            <button
              key={a}
              onClick={() => handleArea(a)}
              className={`px-4 py-2 rounded-lg text-sm font-medium border transition-colors ${
                area === a
                  ? 'bg-brand-600 text-white border-brand-600'
                  : 'bg-white border-line text-gray-600 hover:border-brand-300 hover:text-brand-600'
              }`}
            >
              {a}
            </button>
          ))}
        </div>
      </div>

      {/* Equipo */}
      {area && needsEquipo && (
        <div>
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Equipo</p>
          <div className="flex flex-wrap gap-2">
            {equipos.map((e) => (
              <button
                key={e}
                onClick={() => handleEquipo(e)}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium border transition-colors ${
                  equipo === e
                    ? 'bg-brand-600 text-white border-brand-600'
                    : 'bg-white border-line text-gray-600 hover:border-brand-300 hover:text-brand-600'
                }`}
              >
                {e}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Puesto */}
      {area && (!needsEquipo || equipo) && needsPuesto && (
        <div>
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Puesto</p>
          <div className="flex flex-wrap gap-2">
            {puestos.map((p) => (
              <button
                key={p}
                onClick={() => setPuesto(p)}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium border transition-colors ${
                  puesto === p
                    ? 'bg-brand-600 text-white border-brand-600'
                    : 'bg-white border-line text-gray-600 hover:border-brand-300 hover:text-brand-600'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>
      )}

      {!!avance?.total && <MiAvance avance={avance} />}

      {generales.map((g) => (
        <div key={g.titulo} className="bg-white rounded-xl border border-line p-5">
          <h3 className="font-semibold text-gray-800 mb-4">{g.titulo}</h3>
          <Roadmap soloLectura={soloLectura} marcas={marcas} onCambio={cargarPasos} key={`${empresa}-${area}-${g.equipo}-${g.puesto}`} empresa={empresa} area={area} equipo={g.equipo} puesto={g.puesto} />
        </div>
      ))}

      {/* Roadmap */}
      {canShowRoadmap && !(soloLectura && generales.length > 0 && !hayPropios) && (
        <div className="bg-white rounded-xl border border-line p-5">
          <div className="flex items-center gap-2 mb-4">
            <div className="w-2 h-2 rounded-full bg-brand-500" />
            <h3 className="font-semibold text-gray-800">{breadcrumb}</h3>
          </div>
          <Roadmap soloLectura={soloLectura} marcas={marcas} onCambio={cargarPasos}
            key={`${empresa}-${area}-${equipo}-${puesto}`}
            empresa={empresa}
            area={area}
            equipo={equipo}
            puesto={puesto}
          />
        </div>
      )}

      {!!avance?.total && <MiOpinion guardada={mio.recorrido} bloqueado={!!vistaPrevia} onEnviar={opinar} />}

      {area && !canShowRoadmap && (
        <p className="text-sm text-gray-400">
          {needsEquipo && !equipo ? '← Seleccioná un equipo' : '← Seleccioná un puesto'}
        </p>
      )}
      {verAvance && <AvanceEquipo pasos={pasos} onClose={() => setVerAvance(false)} />}
      {editar && <EstructuraModal empresa={empresa} areaInicial={hijos(filas, 'area', { empresa }).find((f) => f.area === area)?.id || null} filas={filas} pasos={pasos} recargar={cargar} onClose={() => setEditar(false)} />}
    </div>
  )
}
