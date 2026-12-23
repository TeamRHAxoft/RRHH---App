import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabase'
import { LogOut, History, KeyRound, X, Pencil, Users, Eye } from 'lucide-react'
import AccesosModal from './AccesosModal'
import HistoryPanel from '../History/HistoryPanel'

export function ChangePasswordModal({ onClose, titulo = 'Cambiar contraseña', aviso }) {
  const [form, setForm] = useState({ password: '', confirm: '' })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (form.password !== form.confirm) { setError('Las contraseñas no coinciden'); return }
    if (form.password.length < 6) { setError('Mínimo 6 caracteres'); return }
    setLoading(true)
    setError('')
    const { error } = await supabase.auth.updateUser({ password: form.password })
    setLoading(false)
    if (error) { setError(error.message); return }
    setSuccess(true)
    setTimeout(onClose, 1500)
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm">
        <div className="flex items-center justify-between p-5 border-b">
          <h3 className="font-semibold text-gray-800">{titulo}</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {aviso && !success && <p className="text-sm text-gray-600">{aviso}</p>}
          {success ? (
            <p className="text-green-600 text-sm text-center font-medium">¡Contraseña actualizada!</p>
          ) : (
            <>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Nueva contraseña</label>
                <input
                  type="password"
                  required
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400"
                  placeholder="Mínimo 6 caracteres"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Confirmar contraseña</label>
                <input
                  type="password"
                  required
                  value={form.confirm}
                  onChange={(e) => setForm({ ...form, confirm: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400"
                  placeholder="Repetí la contraseña"
                />
              </div>
              {error && <p className="text-red-500 text-xs">{error}</p>}
              <div className="flex gap-3 pt-1">
                <button type="button" onClick={onClose} className="flex-1 border border-gray-300 text-gray-700 rounded-lg py-2 text-sm hover:bg-gray-50">Cancelar</button>
                <button type="submit" disabled={loading} className="flex-1 bg-brand-600 hover:bg-brand-700 text-white rounded-lg py-2 text-sm font-medium disabled:opacity-50">
                  {loading ? 'Guardando...' : 'Guardar'}
                </button>
              </div>
            </>
          )}
        </form>
      </div>
    </div>
  )
}

function EditNameModal({ currentName, userId, onClose, onSaved }) {
  const [name, setName] = useState(currentName || '')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!name.trim()) { setError('El nombre no puede estar vacío'); return }
    setLoading(true)
    const { error } = await supabase.from('profiles').update({ display_name: name.trim() }).eq('id', userId)
    setLoading(false)
    if (error) { setError(error.message); return }
    onSaved(name.trim())
    onClose()
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm">
        <div className="flex items-center justify-between p-5 border-b">
          <h3 className="font-semibold text-gray-800">Editar nombre</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Tu nombre</label>
            <input
              autoFocus
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400"
              placeholder="Ej: Lucila"
            />
          </div>
          {error && <p className="text-red-500 text-xs">{error}</p>}
          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose} className="flex-1 border border-gray-300 text-gray-700 rounded-lg py-2 text-sm hover:bg-gray-50">Cancelar</button>
            <button type="submit" disabled={loading} className="flex-1 bg-brand-600 hover:bg-brand-700 text-white rounded-lg py-2 text-sm font-medium disabled:opacity-50">
              {loading ? 'Guardando...' : 'Guardar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// Muestra un logo de /public; si el archivo todavía no existe, no muestra nada.
export function Logo({ src, alt, className = '', divider = false, dark = false }) {
  const [ok, setOk] = useState(true)
  if (!ok) return null
  return (
    <div className={divider ? `pl-4 border-l ${dark ? 'border-white/25' : 'border-line'}` : ''}>
      <img src={src} alt={alt} className={`${className} w-auto object-contain`} onError={() => setOk(false)} />
    </div>
  )
}

export default function Header({ user, acceso, vistaPrevia, onVerComo, tabs = [], activeTab, onTabChange }) {
  const esRrhh = acceso?.rol === 'rrhh'
  const [showAccesos, setShowAccesos] = useState(false)
  const [showHistory, setShowHistory] = useState(false)
  const [showChangePassword, setShowChangePassword] = useState(false)
  const [showEditName, setShowEditName] = useState(false)
  const [displayName, setDisplayName] = useState('')
  const handleLogout = () => supabase.auth.signOut()

  useEffect(() => {
    if (!user || !esRrhh) return
    supabase.from('profiles').select('display_name').eq('id', user.id).single()
      .then(({ data }) => { if (data) setDisplayName(data.display_name) })
  }, [user, esRrhh])

  const btn = 'flex items-center gap-1.5 text-sm text-white/70 hover:text-white transition-colors px-2.5 py-1.5 rounded-md hover:bg-white/10 disabled:opacity-40 disabled:pointer-events-none'

  return (
    <>
      <header className="bg-black text-white px-5 flex flex-wrap items-center gap-x-6 min-h-[52px]">
        <div className="flex items-center gap-4 shrink-0 py-2">
          <Logo src="/logo-tango-blanco.png" alt="Tango AI software" className="h-5" />
          <Logo src="/logo-talent-blanco.png" alt="Talent" className="h-6" divider dark />
        </div>

        {/* En pantallas chicas las solapas van debajo de la barra; en grandes, en la columna lateral */}
        <nav className="lg:hidden order-last basis-full flex items-stretch overflow-x-auto scrollbar-hide border-t border-white/15 -mx-2">
          {tabs.map(({ id, label }) => (
            <button
              key={id}
              onClick={() => onTabChange?.(id)}
              className={`px-3 py-3 text-sm whitespace-nowrap border-b-2 transition-colors ${
                activeTab === id
                  ? 'border-brand-500 text-white font-semibold'
                  : 'border-transparent text-white/80 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-1 shrink-0 ml-auto">
          <div className="hidden md:flex items-center gap-1 group mr-1">
            <span className="text-sm text-white/70">{(esRrhh && displayName) || acceso?.nombre || (vistaPrevia ? '' : user?.email)}</span>
            {esRrhh && <button
              onClick={() => setShowEditName(true)}
              className="opacity-0 group-hover:opacity-100 text-white/50 hover:text-white transition-opacity p-0.5"
              title="Editar nombre"
            >
              <Pencil className="w-3 h-3" />
            </button>}
          </div>
          {esRrhh && !acceso.sinConfigurar && (
            <button onClick={() => onVerComo('lider')} className={btn} title="Ver la app como un líder o un colaborador">
              <Eye className="w-4 h-4" /><span className="hidden sm:inline">Ver como</span>
            </button>
          )}
          {esRrhh && !acceso.sinConfigurar && (
            <button onClick={() => setShowAccesos(true)} className={btn} title="Accesos" aria-label="Accesos">
              <Users className="w-4 h-4" />
            </button>
          )}
          <button onClick={() => setShowChangePassword(true)} disabled={vistaPrevia} className={btn} title="Cambiar contraseña">
            <KeyRound className="w-4 h-4" />
          </button>
          {esRrhh && <button onClick={() => setShowHistory(true)} className={btn} title="Historial de semanas">
            <History className="w-4 h-4" />
          </button>}
          <button onClick={handleLogout} disabled={vistaPrevia} className={btn} title="Salir">
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {showAccesos && <AccesosModal miEmail={user?.email} onVerComo={(p) => { setShowAccesos(false); onVerComo(p.rol, p.email) }} onClose={() => setShowAccesos(false)}
        ayuda="Para que alguien pueda entrar, además creale el usuario en Supabase → Authentication → Users → Add user, con el mismo mail y «Auto Confirm User» marcado." />}
      {showHistory && <HistoryPanel onClose={() => setShowHistory(false)} />}
      {showChangePassword && <ChangePasswordModal onClose={() => setShowChangePassword(false)} />}
      {showEditName && (
        <EditNameModal
          currentName={displayName}
          userId={user?.id}
          onClose={() => setShowEditName(false)}
          onSaved={(name) => setDisplayName(name)}
        />
      )}
    </>
  )
}
