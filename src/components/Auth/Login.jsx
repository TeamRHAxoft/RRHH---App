import { useState } from 'react'
import { supabase } from '../../lib/supabase'
import { LogIn } from 'lucide-react'
import { Logo } from '../Layout/Header'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const handleLogin = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) setError(error.message)
    setLoading(false)
  }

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
          <h1 className="text-3xl font-semibold text-brand-500">Iniciar sesión</h1>
          <div className="h-0.5 bg-brand-500 mt-3 mb-3" />
          <p className="text-ink-2 text-sm mb-8">Ingresá con tu cuenta del equipo de RRHH.</p>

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
        </form>
        </div>
      </div>
    </div>
  )
}
