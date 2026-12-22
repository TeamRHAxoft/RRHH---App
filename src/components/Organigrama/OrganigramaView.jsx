import { useState, useEffect, useMemo, useRef } from 'react'
import { supabase } from '../../lib/supabase'
import {
  Plus, Minus, X, Search, Network, MapPin, Camera, Trash2, ChevronDown, ChevronUp, Eye, EyeOff, Maximize2, FileUp, UserPlus,
} from 'lucide-react'
import { useListas } from '../../lib/listas'
import { safeName } from '../../lib/files'
import { colorArea } from '../../lib/colores'
import Titulo from '../common/Titulo'
import CargarPersonas from './CargarPersonas'

const BUCKET = 'organigrama'
const MAX_FOTO_MB = 5
const MUCHOS = 4 // si un líder tiene más de esta cantidad de personas sin equipo a cargo, se muestran en columna

const iniciales = (n = '') => n.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase()

// Ejemplo con personas inventadas, solo para ver cómo queda (no se guarda)
const EJEMPLO = (() => {
  const p = (id, nombre, puesto, area, ubicacion, reporta_a = null) => ({ id, nombre, puesto, area, ubicacion, reporta_a, foto_path: null })
  return [
    p('e1', 'Nombre Apellido', 'Gerente General', 'Administración', 'Piso 3 - Oficina 1'),
    p('e2', 'Nombre Apellido', 'Gerente de Desarrollo', 'Desarrollo', 'Piso 2', 'e1'),
    p('e3', 'Nombre Apellido', 'Gerente de Ventas', 'Ventas', 'Piso 1', 'e1'),
    p('e4', 'Nombre Apellido', 'Gerente de RRHH', 'Administración', 'Piso 3', 'e1'),
    p('e5', 'Nombre Apellido', 'Líder de equipo', 'Desarrollo', 'Piso 2 - Isla A', 'e2'),
    p('e6', 'Nombre Apellido', 'Líder de equipo', 'Tfactura', 'Piso 2 - Isla B', 'e2'),
    p('e7', 'Nombre Apellido', 'Desarrollador/a', 'Desarrollo', 'Piso 2 - Isla A', 'e5'),
    p('e8', 'Nombre Apellido', 'Desarrollador/a', 'Desarrollo', 'Piso 2 - Isla A', 'e5'),
    p('e9', 'Nombre Apellido', 'Desarrollador/a', 'Desarrollo', 'Piso 2 - Isla A', 'e5'),
    p('e10', 'Nombre Apellido', 'QA', 'Desarrollo', 'Piso 2 - Isla A', 'e5'),
    p('e11', 'Nombre Apellido', 'Desarrollador/a', 'Desarrollo', 'Remoto', 'e5'),
    p('e12', 'Nombre Apellido', 'Desarrollador/a', 'Tfactura', 'Piso 2 - Isla B', 'e6'),
    p('e13', 'Nombre Apellido', 'Desarrollador/a', 'Tfactura', 'Piso 2 - Isla B', 'e6'),
    p('e14', 'Nombre Apellido', 'Ejecutivo/a de cuentas', 'Ventas', 'Piso 1', 'e3'),
    p('e15', 'Nombre Apellido', 'Ejecutivo/a de cuentas', 'Ventas', 'Piso 1', 'e3'),
    p('e16', 'Nombre Apellido', 'Analista de RRHH', 'Administración', 'Piso 3', 'e4'),
    p('e17', 'Nombre Apellido', 'Administración de Personal', 'Administración', 'Piso 3', 'e4'),
  ]
})()

function Foto({ persona, url, size = 'w-12 h-12', texto = 'text-sm' }) {
  const color = colorArea(persona.area)
  if (url) return <img src={url} alt="" className={`${size} rounded-full object-cover border-2 shrink-0`} style={{ borderColor: color }} />
  return (
    <span className={`${size} ${texto} rounded-full flex items-center justify-center font-semibold text-white shrink-0`} style={{ background: color }}>
      {iniciales(persona.nombre) || '?'}
    </span>
  )
}

function Tarjeta({ persona, url, aCargo, abierto, onToggle, onClick, resaltada, atenuada }) {
  const color = colorArea(persona.area)
  return (
    <div
      onClick={onClick}
      className={`relative inline-flex flex-col items-center w-48 bg-white rounded-xl border px-3 pt-3 pb-2.5 shadow-sm transition-all ${
        onClick ? 'cursor-pointer hover:shadow-md' : ''
      } ${resaltada ? 'ring-2 ring-brand-400 border-brand-300' : 'border-line'} ${atenuada ? 'opacity-35' : ''}`}
      style={{ borderTop: `4px solid ${color}` }}
    >
      <Foto persona={persona} url={url} />
      <p className="mt-2 text-sm font-semibold text-gray-800 leading-tight">{persona.nombre}</p>
      <p className="text-xs text-gray-500 leading-tight mt-0.5">{persona.puesto || '—'}</p>
      {persona.area && (
        <span className="mt-1.5 text-[11px] font-medium px-2 py-0.5 rounded-full" style={{ background: `${color}1A`, color }}>{persona.area}</span>
      )}
      {persona.ubicacion && (
        <p className="mt-1 text-[11px] text-gray-400 flex items-center gap-0.5"><MapPin className="w-3 h-3" />{persona.ubicacion}</p>
      )}
      {aCargo > 0 && (
        <button
          onClick={(e) => { e.stopPropagation(); onToggle() }}
          title={abierto ? 'Ocultar equipo' : 'Mostrar equipo'}
          className="absolute -bottom-3 left-1/2 -translate-x-1/2 bg-white border border-line rounded-full px-1.5 h-6 text-[11px] text-gray-500 hover:text-brand-600 hover:border-brand-300 flex items-center gap-0.5 z-10"
        >
          {aCargo} {abierto ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
        </button>
      )}
    </div>
  )
}

// Fila compacta para equipos grandes (se muestran en columna)
function FilaCompacta({ persona, url, onClick, resaltada, atenuada }) {
  return (
    <div onClick={onClick}
      className={`flex items-center gap-2 text-left bg-white rounded-lg border px-2 py-1.5 ${onClick ? 'cursor-pointer hover:shadow-sm' : ''} ${
        resaltada ? 'ring-2 ring-brand-400 border-brand-300' : 'border-line'} ${atenuada ? 'opacity-35' : ''}`}
      style={{ borderLeft: `3px solid ${colorArea(persona.area)}` }}>
      <Foto persona={persona} url={url} size="w-8 h-8" texto="text-[11px]" />
      <div className="min-w-0">
        <p className="text-xs font-semibold text-gray-800 truncate">{persona.nombre}</p>
        <p className="text-[11px] text-gray-500 truncate">{persona.puesto || '—'}{persona.ubicacion ? ` · ${persona.ubicacion}` : ''}</p>
      </div>
    </div>
  )
}

function Nodo({ persona, ctx }) {
  const hijos = ctx.hijosDe[persona.id] || []
  const abierto = !ctx.cerrados.has(persona.id)
  const sinEquipo = hijos.filter((h) => !(ctx.hijosDe[h.id] || []).length)
  const conEquipo = hijos.filter((h) => (ctx.hijosDe[h.id] || []).length)
  const columna = sinEquipo.length > MUCHOS
  const props = (p) => ({
    persona: p,
    url: ctx.fotos[p.id],
    onClick: ctx.onEditar ? () => ctx.onEditar(p) : null,
    resaltada: ctx.coincide(p),
    atenuada: ctx.buscando && !ctx.coincide(p),
  })

  return (
    <li>
      <Tarjeta {...props(persona)} aCargo={hijos.length} abierto={abierto} onToggle={() => ctx.toggle(persona.id)} />
      {abierto && hijos.length > 0 && (
        <ul>
          {(columna ? conEquipo : hijos).map((h) => <Nodo key={h.id} persona={h} ctx={ctx} />)}
          {columna && (
            <li>
              <div className="inline-flex flex-col gap-1.5 w-52 bg-gray-50 border border-line rounded-xl p-2">
                {sinEquipo.map((h) => <FilaCompacta key={h.id} {...props(h)} />)}
              </div>
            </li>
          )}
        </ul>
      )}
    </li>
  )
}

function PersonaPanel({ persona, personas, onClose, onSaved }) {
  const { listas } = useListas()
  const [form, setForm] = useState({
    nombre: persona?.nombre || '',
    puesto: persona?.puesto || '',
    area: persona?.area || '',
    ubicacion: persona?.ubicacion || '',
    reporta_a: persona?.reporta_a || '',
  })
  const [foto, setFoto] = useState(null)
  const fotoNueva = useMemo(() => (foto ? URL.createObjectURL(foto) : null), [foto])
  useEffect(() => () => { if (fotoNueva) URL.revokeObjectURL(fotoNueva) }, [fotoNueva])
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  const ref = useRef(null)
  const fotoRef = useRef(null)
  useEffect(() => { ref.current?.focus() }, [])

  // No se puede elegir como líder a uno mismo ni a alguien de su propio equipo
  const prohibidos = useMemo(() => {
    const s = new Set()
    if (!persona) return s
    const cola = [persona.id]
    while (cola.length) {
      const id = cola.pop()
      s.add(id)
      personas.filter((p) => p.reporta_a === id).forEach((p) => cola.push(p.id))
    }
    return s
  }, [persona, personas])

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const input = 'w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400 bg-white'

  const guardar = async (e) => {
    e.preventDefault()
    setGuardando(true); setError('')
    const datos = {
      nombre: form.nombre.trim(),
      puesto: form.puesto.trim() || null,
      area: form.area.trim() || null,
      ubicacion: form.ubicacion.trim() || null,
      reporta_a: form.reporta_a || null,
      updated_at: new Date(),
    }
    let id = persona?.id
    if (id) {
      const { error: err } = await supabase.from('organigrama_personas').update(datos).eq('id', id)
      if (err) { setGuardando(false); setError(err.message); return }
    } else {
      const { data, error: err } = await supabase.from('organigrama_personas').insert([datos]).select('id').single()
      if (err) { setGuardando(false); setError(err.message); return }
      id = data.id
    }
    if (foto) {
      const path = `${id}/${crypto.randomUUID()}-${safeName(foto.name)}`
      const { error: upErr } = await supabase.storage.from(BUCKET).upload(path, foto, { contentType: foto.type })
      if (upErr) { setGuardando(false); setError(`Se guardó la persona, pero no la foto: ${upErr.message}`); return }
      if (persona?.foto_path) await supabase.storage.from(BUCKET).remove([persona.foto_path])
      await supabase.from('organigrama_personas').update({ foto_path: path }).eq('id', id)
    }
    setGuardando(false)
    onSaved()
  }

  const borrar = async () => {
    const equipo = personas.filter((p) => p.reporta_a === persona.id).length
    const msg = equipo
      ? `¿Borrar a ${persona.nombre}? Las ${equipo} personas a su cargo quedan sin líder (podés reasignarlas).`
      : `¿Borrar a ${persona.nombre} del organigrama?`
    if (!confirm(msg)) return
    if (persona.foto_path) await supabase.storage.from(BUCKET).remove([persona.foto_path])
    await supabase.from('organigrama_personas').delete().eq('id', persona.id)
    onSaved()
  }

  const elegirFoto = (e) => {
    const f = e.target.files?.[0]
    if (!f) return
    if (!f.type.startsWith('image/')) { setError('Tiene que ser una imagen (JPG o PNG).'); return }
    if (f.size > MAX_FOTO_MB * 1024 * 1024) { setError(`La foto supera los ${MAX_FOTO_MB} MB.`); return }
    setError(''); setFoto(f)
  }

  const lideres = personas.filter((p) => !prohibidos.has(p.id)).sort((a, b) => a.nombre.localeCompare(b.nombre))

  return (
    <div className="bg-white rounded-xl border border-line border-t-4 border-t-brand-500">
      <div className="flex items-center justify-between px-4 py-3 border-b border-line">
        <h3 className="font-semibold text-gray-800">{persona ? 'Editar persona' : 'Agregar persona'}</h3>
        <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
      </div>
      <form onSubmit={guardar} className="p-4 space-y-3">
        <div className="flex items-center gap-3">
          {foto
            ? <img src={fotoNueva} alt="" className="w-14 h-14 rounded-full object-cover" />
            : <Foto persona={{ ...form }} url={persona?.fotoUrl} size="w-14 h-14" />}
          <input ref={fotoRef} type="file" accept="image/*" className="hidden" onChange={elegirFoto} />
          <button type="button" onClick={() => fotoRef.current?.click()} className="flex items-center gap-1.5 text-sm text-brand-600 hover:underline">
            <Camera className="w-4 h-4" /> {persona?.foto_path || foto ? 'Cambiar foto' : 'Subir foto'}
          </button>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Nombre y apellido *</label>
          <input ref={ref} required maxLength={150} value={form.nombre} onChange={set('nombre')} className={input} />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Puesto</label>
          <input maxLength={150} value={form.puesto} onChange={set('puesto')} className={input} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Área</label>
            <input list="org-areas" maxLength={100} value={form.area} onChange={set('area')} className={input} />
            <datalist id="org-areas">{listas.area.map((a) => <option key={a} value={a} />)}</datalist>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Ubicación</label>
            <input maxLength={150} value={form.ubicacion} onChange={set('ubicacion')} className={input} placeholder="Ej: Piso 2" />
          </div>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Reporta a</label>
          <select value={form.reporta_a} onChange={set('reporta_a')} className={input}>
            <option value="">— Nadie (está arriba de todo) —</option>
            {lideres.map((p) => <option key={p.id} value={p.id}>{p.nombre}{p.puesto ? ` · ${p.puesto}` : ''}</option>)}
          </select>
        </div>
        {error && <p className="text-red-500 text-xs">{error}</p>}
        <div className="flex gap-3 pt-1">
          {persona && (
            <button type="button" onClick={borrar} title="Borrar persona" className="border border-red-200 text-red-500 hover:bg-red-50 rounded-lg px-3">
              <Trash2 className="w-4 h-4" />
            </button>
          )}
          <button type="button" onClick={onClose} className="flex-1 border border-gray-300 text-gray-700 rounded-lg py-2 text-sm hover:bg-gray-50">Cancelar</button>
          <button type="submit" disabled={guardando} className="flex-1 bg-brand-600 hover:bg-brand-700 text-white rounded-lg py-2 text-sm font-medium disabled:opacity-50">
            {guardando ? 'Guardando...' : 'Guardar'}
          </button>
        </div>
      </form>
    </div>
  )
}

export default function OrganigramaView({ soloLectura }) {
  const [personas, setPersonas] = useState([])
  const [fotos, setFotos] = useState({})
  const [loading, setLoading] = useState(true)
  const [faltaBase, setFaltaBase] = useState(false)
  const [verEjemplo, setVerEjemplo] = useState(false)
  const [panel, setPanel] = useState(null) // null | { persona }
  const [cargar, setCargar] = useState(null) // null | 'archivo' | 'ingresos'
  const [cerrados, setCerrados] = useState(new Set())
  const [zoom, setZoom] = useState(1)
  const [busqueda, setBusqueda] = useState('')
  const [area, setArea] = useState('')
  const [recarga, setRecarga] = useState(0)

  useEffect(() => {
    let vivo = true
    supabase.from('organigrama_personas').select('*').order('orden').order('nombre').then(async ({ data, error }) => {
      if (!vivo) return
      setFaltaBase(!!error)
      const lista = data || []
      setPersonas(lista)
      const conFoto = lista.filter((p) => p.foto_path)
      if (conFoto.length) {
        const { data: urls } = await supabase.storage.from(BUCKET).createSignedUrls(conFoto.map((p) => p.foto_path), 3600)
        if (vivo && urls) setFotos(Object.fromEntries(conFoto.map((p, i) => [p.id, urls[i]?.signedUrl]).filter(([, u]) => u)))
      } else setFotos({})
      setLoading(false)
    })
    return () => { vivo = false }
  }, [recarga])

  const ejemplo = verEjemplo
  const lista = ejemplo ? EJEMPLO : personas

  const hijosDe = useMemo(() => {
    const ids = new Set(lista.map((p) => p.id))
    const m = {}
    lista.forEach((p) => {
      const jefe = p.reporta_a && ids.has(p.reporta_a) ? p.reporta_a : '__raiz'
      ;(m[jefe] = m[jefe] || []).push(p)
    })
    return m
  }, [lista])
  const raices = hijosDe.__raiz || []

  const q = busqueda.trim().toLowerCase()
  const buscando = !!(q || area)
  const coincide = (p) => buscando
    && (!area || p.area === area)
    && (!q || `${p.nombre} ${p.puesto || ''} ${p.ubicacion || ''}`.toLowerCase().includes(q))
  const encontrados = buscando ? lista.filter(coincide).length : 0
  const areas = [...new Set(lista.map((p) => p.area).filter(Boolean))].sort()

  const toggle = (id) => setCerrados((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })

  const ctx = {
    hijosDe, cerrados, toggle, fotos: ejemplo ? {} : fotos, buscando, coincide,
    onEditar: ejemplo || soloLectura ? null : (p) => setPanel({ persona: { ...p, fotoUrl: fotos[p.id] } }),
  }

  const btn = 'w-8 h-8 flex items-center justify-center rounded-lg border border-line bg-white text-gray-600 hover:text-brand-600 hover:border-brand-300'

  return (
    <div className="p-6 flex flex-col xl:flex-row gap-4 items-start">
      <div className="flex-1 min-w-0 w-full space-y-4">
        <div className="flex items-end justify-between gap-3 flex-wrap">
          <Titulo seccion="organigrama" subtitulo="Estructura completa de la empresa: quién reporta a quién, puesto, área y ubicación.">Organigrama</Titulo>
          {!soloLectura && (
            <div className="flex items-center gap-2 flex-wrap">
              <button onClick={() => { setVerEjemplo((v) => !v); setCerrados(new Set()); setPanel(null) }}
                className="flex items-center gap-1.5 text-sm px-3 py-2 rounded-lg border border-line bg-white text-gray-600 hover:text-brand-600 hover:border-brand-300">
                {verEjemplo ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />} {verEjemplo ? 'Salir del ejemplo' : 'Ver ejemplo'}
              </button>
              {!verEjemplo && !faltaBase && !loading && [['archivo', FileUp, 'Cargar Visio o PDF'], ['ingresos', UserPlus, 'Traer de Ingresos']].map(([id, Icono, texto]) => (
                <button key={id} onClick={() => { setPanel(null); setCargar(id) }} className="flex items-center gap-1.5 text-sm font-medium px-3 py-2 rounded-lg border border-brand-300 bg-white text-brand-700 hover:bg-brand-50"><Icono className="w-4 h-4" /> {texto}</button>
              ))}
              {!verEjemplo && !panel && !faltaBase && (
                <button onClick={() => setPanel({ persona: null })} className="flex items-center gap-2 bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium px-4 py-2 rounded-lg">
                  <Plus className="w-4 h-4" /> Agregar persona
                </button>
              )}
            </div>
          )}
        </div>

        {faltaBase && !ejemplo ? (
          <div className="bg-amber-50 border border-amber-200 text-amber-800 rounded-xl p-4 text-sm">
            Todavía no está preparada la base de datos para el organigrama (un paso único en Supabase). Mientras, tocá "Ver ejemplo".
          </div>
        ) : loading && !ejemplo ? (
          <div className="flex items-center justify-center h-40 text-gray-400">Cargando...</div>
        ) : !ejemplo && personas.length === 0 ? (
          <div className="bg-white rounded-xl border border-dashed border-line-strong p-10 text-center">
            <Network className="w-10 h-10 text-gray-300 mx-auto" />
            <p className="text-gray-600 mt-2 font-medium">El organigrama está vacío</p>
            <p className="text-sm text-gray-400">{soloLectura ? 'RRHH todavía no lo cargó.' : 'Cargalo desde un Visio o PDF, traé a las personas de Ingresos o agregalas de a una.'}</p>
          </div>
        ) : (
          <>
            {ejemplo && (
              <div className="bg-amber-50 border border-amber-200 text-amber-800 rounded-lg px-4 py-2 text-xs">
                Esto es un <strong>ejemplo con personas inventadas</strong> para ver cómo queda. No se guarda nada.
              </div>
            )}
            <div className="flex items-center gap-2 flex-wrap">
              <div className="relative">
                <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar persona, puesto o ubicación..."
                  className="pl-9 pr-3 py-1.5 border border-line rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-400 bg-white w-72" />
              </div>
              <select value={area} onChange={(e) => setArea(e.target.value)} className="border border-line rounded-lg px-3 py-1.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand-400">
                <option value="">Todas las áreas</option>
                {areas.map((a) => <option key={a} value={a}>{a}</option>)}
              </select>
              {buscando && <span className="text-xs text-gray-500">{encontrados} encontrada{encontrados === 1 ? '' : 's'}</span>}
              <div className="ml-auto flex items-center gap-1.5">
                <span className="text-xs text-gray-400 mr-1">{lista.length} personas</span>
                <button onClick={() => setCerrados(new Set())} title="Abrir todo" className={btn}><Maximize2 className="w-4 h-4" /></button>
                <button onClick={() => setZoom((z) => Math.max(0.4, +(z - 0.1).toFixed(1)))} title="Alejar" className={btn}><Minus className="w-4 h-4" /></button>
                <span className="text-xs text-gray-500 w-10 text-center">{Math.round(zoom * 100)}%</span>
                <button onClick={() => setZoom((z) => Math.min(1.5, +(z + 0.1).toFixed(1)))} title="Acercar" className={btn}><Plus className="w-4 h-4" /></button>
              </div>
            </div>

            <div className="flex flex-wrap gap-x-3 gap-y-1">
              {areas.map((a) => (
                <span key={a} className="flex items-center gap-1.5 text-xs text-gray-600">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ background: colorArea(a) }} />{a}
                </span>
              ))}
            </div>

            <div className="bg-white rounded-xl border border-line overflow-auto p-6" style={{ maxHeight: 'calc(100vh - 260px)' }}>
              <div className="org-tree w-max mx-auto" style={{ zoom }}>
                <ul>
                  {raices.map((p) => <Nodo key={p.id} persona={p} ctx={ctx} />)}
                </ul>
              </div>
            </div>
            {!ejemplo && <p className="text-xs text-gray-400">{!soloLectura && 'Tip: hacé clic en una persona para editarla. '}El número debajo de cada tarjeta abre o cierra su equipo.</p>}
          </>
        )}
      </div>

      {cargar && !ejemplo && <CargarPersonas origen={cargar} personas={personas} onClose={() => setCargar(null)} onGuardado={() => { setCargar(null); setRecarga((n) => n + 1) }} />}

      {panel && !ejemplo && (
        <aside className="w-full xl:w-96 shrink-0 xl:sticky xl:top-4">
          <PersonaPanel
            key={panel.persona?.id || 'nueva'}
            persona={panel.persona}
            personas={personas}
            onClose={() => setPanel(null)}
            onSaved={() => { setPanel(null); setRecarga((n) => n + 1) }}
          />
        </aside>
      )}
    </div>
  )
}
