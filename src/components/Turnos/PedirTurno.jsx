import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabase'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { ArrowLeft, CalendarCheck, Mail, Clock, CheckCircle2 } from 'lucide-react'
import { Logo } from '../Layout/Header'
import { TEMAS, horarios, diasHabiles, toISODate, horaCorta } from '../../lib/turnos'
import { AREAS } from '../../lib/constants'

// "miércoles 16 de diciembre" → "Miércoles 16 de diciembre"
const fechaLarga = (d) => {
  const t = format(d, "EEEE d 'de' MMMM", { locale: es })
  return t.charAt(0).toUpperCase() + t.slice(1)
}

// Página pública: cualquier empleado pide una reunión con RRHH sin iniciar sesión.
export default function PedirTurno() {
  const [paso, setPaso] = useState('tema') // tema | adm | horario | datos | listo
  const [tema, setTema] = useState(null)
  const [dias] = useState(() => diasHabiles())
  const [dia, setDia] = useState(null)
  const [hora, setHora] = useState(null)
  const [ocupados, setOcupados] = useState(null)
  const [contactoAdm, setContactoAdm] = useState('')
  const [form, setForm] = useState({ nombre: '', email: '', area: '', detalle: '' })
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    supabase.from('config_publica').select('valor').eq('clave', 'adm_personal_contacto').maybeSingle()
      .then(({ data }) => setContactoAdm(data?.valor || ''))
  }, [])

  const cargarOcupados = () =>
    supabase.rpc('turnos_ocupados', { desde: toISODate(dias[0]), hasta: toISODate(dias[dias.length - 1]) })
      .then(({ data, error: err }) => {
        if (err) { setError('No se pudieron cargar los horarios. Probá de nuevo en un rato.'); setOcupados(new Set()); return }
        setOcupados(new Set((data || []).map((t) => `${t.fecha} ${horaCorta(t.hora)}`)))
      })

  const elegirTema = (t) => {
    setTema(t)
    setError('')
    if (t.adm) { setPaso('adm'); return }
    setPaso('horario')
    if (!ocupados) cargarOcupados()
  }

  const libres = (d) => {
    const iso = toISODate(d)
    const ahora = new Date()
    return horarios().filter((h) => {
      if (ocupados?.has(`${iso} ${h}`)) return false
      const [hh, mm] = h.split(':').map(Number)
      const inicio = new Date(d); inicio.setHours(hh, mm, 0, 0)
      return inicio.getTime() - ahora.getTime() > 60 * 60 * 1000 // al menos 1 hora de anticipación
    })
  }

  const enviar = async (e) => {
    e.preventDefault()
    setEnviando(true)
    setError('')
    const { error: err } = await supabase.from('turnos_rrhh').insert([{
      nombre: form.nombre.trim(),
      email: form.email.trim(),
      area: form.area || null,
      detalle: form.detalle.trim() || null,
      tema: tema.id,
      fecha: toISODate(dia),
      hora: hora,
    }])
    setEnviando(false)
    if (err) {
      if (err.code === '23505') {
        setError('Ese horario se acaba de ocupar. Elegí otro, por favor.')
        setHora(null)
        setPaso('horario')
        cargarOcupados()
      } else {
        setError('No se pudo enviar el pedido. Revisá los datos y probá de nuevo.')
      }
      return
    }
    setPaso('listo')
  }

  const input = 'w-full border border-line-strong rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400 bg-white'
  const temasRRHH = TEMAS.filter((t) => !t.adm)
  const temasAdm = TEMAS.filter((t) => t.adm)

  return (
    <div className="min-h-screen bg-[#F7FAFC] flex flex-col">
      <header className="bg-black px-5 min-h-[52px] flex items-center gap-6">
        <Logo src="/logo-tango-blanco.png" alt="Tango AI software" className="h-5" />
        <Logo src="/logo-talent-blanco.png" alt="Talent" className="h-6" divider dark />
      </header>

      <main className="flex-1 w-full max-w-3xl mx-auto p-5 sm:p-8">
        <h1 className="text-2xl sm:text-3xl font-bold text-brand-500">Pedí una reunión con RRHH</h1>
        <div className="h-0.5 w-20 bg-brand-500 mt-2 mb-6" />

        {error && <div className="mb-4 bg-red-50 border border-red-200 text-red-700 rounded-lg p-3 text-sm">{error}</div>}

        {paso === 'tema' && (
          <section className="space-y-6">
            <p className="text-gray-600">¿Sobre qué tema querés hablar?</p>
            <div>
              <h2 className="text-sm font-semibold text-gray-800 mb-2">Temas de Recursos Humanos</h2>
              <div className="grid sm:grid-cols-2 gap-3">
                {temasRRHH.map((t) => (
                  <button key={t.id} onClick={() => elegirTema(t)} className="text-left bg-white border border-line rounded-xl p-4 hover:border-brand-400 hover:bg-brand-50 transition-colors">
                    <p className="font-semibold text-gray-800">{t.id}</p>
                    <p className="text-sm text-gray-500 mt-0.5">{t.desc}</p>
                  </button>
                ))}
              </div>
            </div>
            <div>
              <h2 className="text-sm font-semibold text-gray-800 mb-2">Temas de Administración de Personal</h2>
              <div className="grid sm:grid-cols-2 gap-3">
                {temasAdm.map((t) => (
                  <button key={t.id} onClick={() => elegirTema(t)} className="text-left bg-white border border-line rounded-xl p-4 hover:border-brand-400 hover:bg-brand-50 transition-colors">
                    <p className="font-semibold text-gray-800">{t.id}</p>
                    <p className="text-sm text-gray-500 mt-0.5">{t.desc}</p>
                  </button>
                ))}
              </div>
            </div>
          </section>
        )}

        {paso === 'adm' && (
          <section className="bg-white border border-line border-t-4 border-t-brand-500 rounded-xl p-6 space-y-4">
            <div className="flex items-start gap-3">
              <Mail className="w-6 h-6 text-brand-500 shrink-0 mt-0.5" />
              <div className="min-w-0 flex-1">
                <h2 className="text-lg font-semibold text-gray-800">Esto lo resuelve Administración de Personal</h2>
                <p className="text-gray-600 mt-1">
                  Las consultas sobre <strong>{tema.id.toLowerCase()}</strong> las responde directamente Administración de Personal,
                  así que no hace falta pedir una reunión: escribiles y te responden más rápido.
                </p>
                {contactoAdm ? (
                  <p className="mt-3 text-gray-800">Contacto: <strong className="text-brand-700 break-all">{contactoAdm}</strong></p>
                ) : (
                  <p className="mt-3 text-gray-500 text-sm">Consultá con tu líder el contacto de Administración de Personal.</p>
                )}
              </div>
            </div>
            <div className="flex flex-wrap gap-3 pt-2">
              <button onClick={() => setPaso('tema')} className="flex items-center gap-2 border border-line-strong text-gray-700 rounded-lg px-4 py-2 text-sm hover:bg-gray-50">
                <ArrowLeft className="w-4 h-4" /> Elegir otro tema
              </button>
              <button
                onClick={() => { setPaso('horario'); if (!ocupados) cargarOcupados() }}
                className="text-sm text-gray-500 underline hover:text-brand-600"
              >
                Igual necesito hablar con RRHH
              </button>
            </div>
          </section>
        )}

        {paso === 'horario' && (
          <section className="space-y-5">
            <button onClick={() => { setPaso('tema'); setDia(null); setHora(null) }} className="flex items-center gap-1 text-sm text-gray-500 hover:text-brand-600">
              <ArrowLeft className="w-4 h-4" /> Tema: <strong className="text-gray-700">{tema.id}</strong>
            </button>
            <p className="text-gray-600">Elegí el día y el horario. Las reuniones duran 30 minutos.</p>
            {!ocupados ? (
              <p className="text-gray-400">Cargando horarios...</p>
            ) : (
              <>
                <div className="flex gap-2 overflow-x-auto pb-2">
                  {dias.map((d) => {
                    const n = libres(d).length
                    const sel = dia && toISODate(d) === toISODate(dia)
                    return (
                      <button
                        key={toISODate(d)}
                        disabled={n === 0}
                        onClick={() => { setDia(d); setHora(null) }}
                        className={`shrink-0 w-20 rounded-xl border p-2 text-center transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                          sel ? 'bg-brand-600 border-brand-600 text-white' : 'bg-white border-line hover:border-brand-400'
                        }`}
                      >
                        <p className="text-xs capitalize">{format(d, 'EEE', { locale: es })}</p>
                        <p className="text-xl font-bold">{format(d, 'd')}</p>
                        <p className="text-xs capitalize">{format(d, 'MMM', { locale: es })}</p>
                      </button>
                    )
                  })}
                </div>
                {dia && (
                  <div className="bg-white border border-line rounded-xl p-4">
                    <p className="text-sm font-semibold text-gray-800 mb-3">{fechaLarga(dia)}</p>
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                      {libres(dia).map((h) => (
                        <button
                          key={h}
                          onClick={() => setHora(h)}
                          className={`rounded-lg border py-2 text-sm font-medium transition-colors ${
                            hora === h ? 'bg-brand-600 border-brand-600 text-white' : 'border-line text-gray-700 hover:border-brand-400'
                          }`}
                        >
                          {h}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <button
                  disabled={!dia || !hora}
                  onClick={() => setPaso('datos')}
                  className="bg-brand-600 hover:bg-brand-700 text-white rounded-lg px-5 py-2.5 text-sm font-medium disabled:opacity-40"
                >
                  Continuar
                </button>
              </>
            )}
          </section>
        )}

        {paso === 'datos' && (
          <form onSubmit={enviar} className="bg-white border border-line border-t-4 border-t-brand-500 rounded-xl p-6 space-y-4">
            <button type="button" onClick={() => setPaso('horario')} className="flex items-center gap-1 text-sm text-gray-500 hover:text-brand-600">
              <ArrowLeft className="w-4 h-4" /> Cambiar horario
            </button>
            <div className="flex items-center gap-2 text-gray-800">
              <Clock className="w-5 h-5 text-brand-500" />
              <span>{fechaLarga(dia)}, {hora} h · {tema.id}</span>
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Nombre y apellido *</label>
                <input required minLength={2} maxLength={120} value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} className={input} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Email *</label>
                <input required type="email" maxLength={160} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={input} placeholder="nombre@axoft.com" />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Área</label>
              <select value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })} className={input}>
                <option value="">—</option>
                {AREAS.map((a) => <option key={a}>{a}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">¿Querés contarnos algo antes? (opcional)</label>
              <textarea rows={3} maxLength={1000} value={form.detalle} onChange={(e) => setForm({ ...form, detalle: e.target.value })} className={`${input} resize-none`} />
            </div>
            <button type="submit" disabled={enviando} className="w-full sm:w-auto bg-brand-600 hover:bg-brand-700 text-white rounded-lg px-6 py-2.5 text-sm font-medium disabled:opacity-50">
              {enviando ? 'Enviando...' : 'Pedir reunión'}
            </button>
          </form>
        )}

        {paso === 'listo' && (
          <section className="bg-white border border-line border-t-4 border-t-brand-500 rounded-xl p-8 text-center space-y-3">
            <CheckCircle2 className="w-12 h-12 text-green-500 mx-auto" />
            <h2 className="text-xl font-semibold text-gray-800">¡Listo! Recibimos tu pedido</h2>
            <p className="text-gray-600">
              {fechaLarga(dia)} a las {hora} h.
              <br />Alguien del equipo de RRHH te va a escribir a <strong>{form.email}</strong> para confirmarlo.
            </p>
            <button
              onClick={() => { setPaso('tema'); setTema(null); setDia(null); setHora(null); setOcupados(null); setForm({ nombre: '', email: '', area: '', detalle: '' }) }}
              className="inline-flex items-center gap-2 text-sm text-brand-600 hover:underline pt-2"
            >
              <CalendarCheck className="w-4 h-4" /> Pedir otra reunión
            </button>
          </section>
        )}
      </main>

      <footer className="text-center text-xs text-gray-400 py-4">Axoft · Recursos Humanos</footer>
    </div>
  )
}
