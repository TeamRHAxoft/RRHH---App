import { useState } from 'react'
import { supabase } from '../../lib/supabase'
import { LogIn, Mail, ArrowLeft } from 'lucide-react'
import { Logo } from '../Layout/Header'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [olvide, setOlvide] = useState(false)
  const [enviado, setEnviado] = useState(false)

  const handleLogin = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) setError(error.message)
    setLoading(false)
  }

  const handleRecuperar = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: window.location.origin,
    })
    setLoading(false)
    if (error && !/not found|no user/i.test(error.message)) {
      setError(/rate limit|security purposes/i.test(error.message)
        ? 'Ya se pidió hace un momento. Esperá unos minutos y probá de nuevo.'
        : error.message)
      return
    }
    setEnviado(true)
  }

  const cambiarModo = (valor) => { setOlvide(valor); setEnviado(false); setError(null) }

  const inputClase = 'w-full border border-line-strong rounded-lg px-4 py-2.5 bg-white focus:outline-none focus:ring-2 focus:ring-brand-400 focus:border-transparent text-sm'

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-white">
      {/* Panel de marca */}
      <div className="bg-black text-white lg:w-1/2 flex flex-col justify-between px-8 py-6 lg:px-16 lg:py-12">
        <Logo src="/logo-tango-blanco.png" alt="Tango AI software" className="h-5 lg:h-6" />
        <div className="hidden lg:block">
          <Logo src="/logo-talent-blanco.png" alt="Talent" className="h-20" />
          <div className="w-16 h-1 bg-brand-500 rounded-full mt-8 mb-6" />
          <p className="text-2xl font-medium leading-snug max-w-md">
            Gestión del equipo de Recursos Humanos
          </p>
          <p className="text-white/60 text-sm mt-3 max-w-md">
            Búsquedas, ingresos, onboarding, promociones y desempeño, todo en un solo lugar.
          </p>
        </div>
        <p className="hidden lg:block text-xs text-white/40">Axoft · Recursos Humanos</p>
      </div>

      {/* Formulario */}
      <div className="flex-1 flex items-center justify-center p-6 lg:p-12 bg-[#F7FAFC]">
        <div className="w-full max-w-sm">
          <div className="lg:hidden mb-8 flex justify-center">
            <div className="bg-black rounded-xl px-6 py-4">
              <Logo src="/logo-talent-blanco.png" alt="Talent" className="h-10" />
            </div>
          </div>
          <h1 className="text-3xl font-semibold text-brand-500">{olvide ? 'Recuperar contraseña' : 'Iniciar sesión'}</h1>
          <div className="h-0.5 bg-brand-500 mt-3 mb-3" />
          <p className="text-ink-2 text-sm mb-8">
            {olvide ? 'Te mandamos un mail con un enlace para elegir una contraseña nueva.' : 'Ingresá con tu cuenta del equipo de RRHH.'}
          </p>

        {olvide ? (
          enviado ? (
            <div className="space-y-4">
              <div className="bg-green-50 border border-green-200 text-green-800 text-sm rounded-lg p-4 flex gap-3">
                <Mail className="w-5 h-5 shrink-0 mt-0.5" />
                <p>Si <strong>{email.trim()}</strong> tiene una cuenta, en unos minutos le llega un mail con el enlace. Revisá también la carpeta de correo no deseado.</p>
              </div>
              <button type="button" onClick={() => cambiarModo(false)} className="text-sm text-brand-600 hover:underline flex items-center gap-1">
                <ArrowLeft className="w-4 h-4" /> Volver a iniciar sesión
              </button>
            </div>
          ) : (
            <form onSubmit={handleRecuperar} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus className={inputClase} placeholder="tu@axoft.com" />
              </div>
              {error && <p className="text-red-500 text-sm bg-red-50 p-3 rounded-lg">{error}</p>}
              <button type="submit" disabled={loading} className="w-full bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white font-medium py-2.5 rounded-lg flex items-center justify-center gap-2 transition-colors">
                <Mail className="w-4 h-4" /> {loading ? 'Enviando...' : 'Enviarme el enlace'}
              </button>
              <button type="button" onClick={() => cambiarModo(false)} className="text-sm text-brand-600 hover:underline flex items-center gap-1">
                <ArrowLeft className="w-4 h-4" /> Volver a iniciar sesión
              </button>
            </form>
          )
        ) : (

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full border border-line-strong rounded-lg px-4 py-2.5 bg-white focus:outline-none focus:ring-2 focus:ring-brand-400 focus:border-transparent text-sm"
              placeholder="tu@axoft.com"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Contraseña</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="w-full border border-line-strong rounded-lg px-4 py-2.5 bg-white focus:outline-none focus:ring-2 focus:ring-brand-400 focus:border-transparent text-sm"
              placeholder="••••••••"
            />
          </div>

          {error && (
            <p className="text-red-500 text-sm bg-red-50 p-3 rounded-lg">{error}</p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white font-medium py-2.5 rounded-lg flex items-center justify-center gap-2 transition-colors"
          >
            <LogIn className="w-4 h-4" />
            {loading ? 'Ingresando...' : 'Ingresar'}
          </button>
          <button type="button" onClick={() => cambiarModo(true)} className="w-full text-center text-sm text-brand-600 hover:underline">
            ¿Olvidaste tu contraseña?
          </button>
        </form>
        )}
        </div>
      </div>
    </div>
  )
}
