import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabase'
import { format, parseISO } from 'date-fns'
import { es } from 'date-fns/locale'
import { CalendarClock, Link2, Check, X, Settings, Mail } from 'lucide-react'
import { ESTADOS_TURNO, LINK_TURNOS, horaCorta, toISODate } from '../../lib/turnos'

export function TurnoItem({ turno, onChange, compact = false }) {
  const est = ESTADOS_TURNO[turno.estado] || ESTADOS_TURNO.pendiente
  const setEstado = async (estado) => {
    const { error } = await supabase.from('turnos_rrhh').update({ estado, updated_at: new Date() }).eq('id', turno.id)
    if (error) alert(`No se pudo actualizar: ${error.message}`)
    else onChange?.()
  }
  const asunto = encodeURIComponent(`Reunión con RRHH – ${format(parseISO(turno.fecha), "d 'de' MMMM", { locale: es })} ${horaCorta(turno.hora)} h`)

  return (
    <div className="border border-line rounded-lg p-2.5 bg-white">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-gray-800 truncate">{turno.nombre}</p>
          <p className="text-xs text-gray-500">
            {!compact && <span className="capitalize">{format(parseISO(turno.fecha), "EEE d MMM", { locale: es })} · </span>}
            {horaCorta(turno.hora)} h{turno.area ? ` · ${turno.area}` : ''}
          </p>
        </div>
        <span className={`text-[11px] px-2 py-0.5 rounded-full border font-medium shrink-0 ${est.cls}`}>{est.label}</span>
      </div>
      <p className="text-xs text-brand-700 font-medium mt-1">{turno.tema}</p>
      {turno.detalle && <p className="text-xs text-gray-600 mt-1 whitespace-pre-line">{turno.detalle}</p>}
      <div className="flex items-center gap-2 mt-2 flex-wrap">
        <a href={`mailto:${turno.email}?subject=${asunto}`} className="flex items-center gap-1 text-xs text-gray-500 hover:text-brand-600">
          <Mail className="w-3.5 h-3.5" /> {turno.email}
        </a>
        <div className="flex items-center gap-1 ml-auto">
          {turno.estado !== 'confirmado' && (
            <button onClick={() => setEstado('confirmado')} title="Confirmar" className="flex items-center gap-1 text-xs px-2 py-1 rounded-md bg-green-50 text-green-700 hover:bg-green-100">
              <Check className="w-3.5 h-3.5" /> Confirmar
            </button>
          )}
          {turno.estado !== 'cancelado' && (
            <button onClick={() => { if (confirm('¿Cancelar esta reunión?')) setEstado('cancelado') }} title="Cancelar" className="flex items-center gap-1 text-xs px-2 py-1 rounded-md bg-gray-50 text-gray-500 hover:bg-red-50 hover:text-red-600">
              <X className="w-3.5 h-3.5" /> Cancelar
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

export default function TurnosPanel() {
  const [turnos, setTurnos] = useState([])
  const [cargando, setCargando] = useState(true)
  const [faltaBase, setFaltaBase] = useState(false)
  const [copiado, setCopiado] = useState(false)
  const [verConfig, setVerConfig] = useState(false)
  const [contacto, setContacto] = useState('')
  const [guardado, setGuardado] = useState(false)

  const cargar = () =>
    supabase.from('turnos_rrhh').select('*')
      .gte('fecha', toISODate(new Date()))
      .neq('estado', 'cancelado')
      .order('fecha').order('hora')
      .then(({ data, error }) => {
        setFaltaBase(!!error)
        setTurnos(data || [])
        setCargando(false)
      })

  useEffect(() => {
    cargar()
    supabase.from('config_publica').select('valor').eq('clave', 'adm_personal_contacto').maybeSingle()
      .then(({ data }) => setContacto(data?.valor || ''))
    const channel = supabase
      .channel('turnos-panel')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'turnos_rrhh' }, () => cargar())
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [])

  const copiar = async () => {
    await navigator.clipboard.writeText(LINK_TURNOS)
    setCopiado(true)
    setTimeout(() => setCopiado(false), 2000)
  }

  const guardarContacto = async () => {
    const { error } = await supabase.from('config_publica')
      .upsert({ clave: 'adm_personal_contacto', valor: contacto.trim(), updated_at: new Date() })
    if (error) { alert(`No se pudo guardar: ${error.message}`); return }
    setGuardado(true)
    setTimeout(() => setGuardado(false), 2000)
  }

  const pendientes = turnos.filter((t) => t.estado === 'pendiente').length

  return (
    <div className="bg-white rounded-xl border border-line border-t-4 border-t-brand-500 p-4">
      <div className="flex items-center justify-between gap-2 mb-1">
        <h3 className="font-semibold text-gray-800 flex items-center gap-2">
          <CalendarClock className="w-4 h-4 text-brand-500" />
          Pedidos de reunión
          {pendientes > 0 && <span className="text-xs bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full">{pendientes} sin confirmar</span>}
        </h3>
        <button onClick={() => setVerConfig((v) => !v)} title="Configuración" className="text-gray-400 hover:text-brand-600">
          <Settings className="w-4 h-4" />
        </button>
      </div>
      <p className="text-xs text-gray-500 mb-3">Los empleados piden reunión desde un link, sin usuario.</p>

      <button onClick={copiar} className="w-full flex items-center justify-center gap-2 text-sm border border-brand-200 text-brand-700 bg-brand-50 hover:bg-brand-100 rounded-lg py-2 mb-3">
        <Link2 className="w-4 h-4" /> {copiado ? '¡Link copiado!' : 'Copiar link para empleados'}
      </button>

      {verConfig && (
        <div className="bg-gray-50 border border-line rounded-lg p-3 mb-3 space-y-2">
          <label className="block text-xs font-medium text-gray-700">Contacto de Administración de Personal</label>
          <p className="text-[11px] text-gray-500">Se muestra cuando alguien elige recibos, vacaciones, obra social o certificados.</p>
          <input value={contacto} onChange={(e) => setContacto(e.target.value)} placeholder="ej: administracion@axoft.com" className="w-full border border-line-strong rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400 bg-white" />
          <button onClick={guardarContacto} className="text-xs bg-brand-600 hover:bg-brand-700 text-white rounded-lg px-3 py-1.5">
            {guardado ? 'Guardado ✓' : 'Guardar'}
          </button>
        </div>
      )}

      {cargando ? (
        <p className="text-sm text-gray-400">Cargando...</p>
      ) : faltaBase ? (
        <p className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-lg p-2">Falta preparar la base de datos para los pedidos (un paso único en Supabase).</p>
      ) : turnos.length === 0 ? (
        <p className="text-sm text-gray-400">No hay reuniones pedidas próximamente.</p>
      ) : (
        <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
          {turnos.map((t) => <TurnoItem key={t.id} turno={t} onChange={cargar} />)}
        </div>
      )}
    </div>
  )
}
