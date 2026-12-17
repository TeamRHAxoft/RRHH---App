import { useState, useEffect } from 'react'
import { supabase, vieneDeRecuperacion } from './lib/supabase'
import Login from './components/Auth/Login'
import Header, { ChangePasswordModal } from './components/Layout/Header'
import WeeklyBoard from './components/Weekly/WeeklyBoard'
import CalendarView from './components/Calendar/CalendarView'
import BusquedasBoard from './components/Busquedas/BusquedasBoard'
import IngresosView from './components/Ingresos/IngresosView'
import DesempenoView from './components/Desempeno/DesempenoView'
import ClimaView from './components/Clima/ClimaView'
import OnboardingView from './components/Onboarding/OnboardingView'
import PromocionesView from './components/Promociones/PromocionesView'
import RecursosView from './components/Recursos/RecursosView'
import IsoView from './components/Iso/IsoView'
import EventosView from './components/Eventos/EventosView'
import OrganigramaView from './components/Organigrama/OrganigramaView'
import ReportesGeneralView from './components/Reportes/ReportesView'
import PedirTurno from './components/Turnos/PedirTurno'
import { Home, Search, CalendarDays, UserCheck, ClipboardList, BookOpen, TrendingUp, FolderOpen, BarChart3, ShieldCheck, Thermometer, HandHeart, Network } from 'lucide-react'

// Inicio y Semana van primero; el resto del menú se ordena solo por abecedario
const TABS = [
  { id: 'home', label: 'Inicio', icon: Home },
  { id: 'weekly', label: 'Semana', icon: CalendarDays },
  ...[
  { id: 'busquedas', label: 'Búsquedas', icon: Search },
  { id: 'ingresos', label: 'Ingresos y Egresos', icon: UserCheck },
  { id: 'onboarding', label: 'Onboarding', icon: BookOpen },
  { id: 'promociones', label: 'Promociones Internas', icon: TrendingUp },
  { id: 'desempeno', label: 'Evaluación de Desempeño', icon: ClipboardList },
  { id: 'clima', label: 'Clima laboral', icon: Thermometer },
  { id: 'reportes', label: 'Reportes', icon: BarChart3 },
  { id: 'organigrama', label: 'Organigrama', icon: Network },
  { id: 'eventos', label: 'Eventos y donaciones', icon: HandHeart },
  { id: 'iso', label: 'ISO', icon: ShieldCheck },
  { id: 'recursos', label: 'Recursos', icon: FolderOpen },
  ].sort((x, y) => x.label.localeCompare(y.label, 'es', { sensitivity: 'base' })),
]

const esPaginaTurnos = new URLSearchParams(window.location.search).has('turno')

export default function App() {
  if (esPaginaTurnos) return <PedirTurno />
  return <AppInterna />
}

function AppInterna() {
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('home')
  const [recuperando, setRecuperando] = useState(vieneDeRecuperacion)

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
      setLoading(false)
    })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setSession(session)
      if (event === 'PASSWORD_RECOVERY') setRecuperando(true)
    })
    return () => subscription.unsubscribe()
  }, [])

  if (loading) {
    return (
      <div className="min-h-screen bg-brand-50 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-brand-200 border-t-brand-600 rounded-full animate-spin" />
      </div>
    )
  }

  const previewLogin = import.meta.env.DEV && new URLSearchParams(window.location.search).has('ver-login')
  if (!session || previewLogin) return <Login />

  return (
    <div className="min-h-screen flex flex-col bg-[#F7FAFC]">
      <Header user={session.user} tabs={TABS} activeTab={activeTab} onTabChange={setActiveTab} />
      {recuperando && (
        <ChangePasswordModal
          titulo="Elegí tu nueva contraseña"
          aviso="Entraste desde el mail para recuperar la contraseña. Escribí la nueva para terminar."
          onClose={() => setRecuperando(false)}
        />
      )}

      <div className="flex-1 flex min-h-0">
        <aside className="hidden lg:flex flex-col w-60 shrink-0 bg-white border-r border-line">
          <nav className="sticky top-0 flex flex-col gap-0.5 p-3">
            <p className="px-3 pt-2 pb-3 text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-3">Menú</p>
            {TABS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => setActiveTab(id)}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-left transition-colors border-l-4 ${
                  activeTab === id
                    ? 'bg-brand-50 text-brand-700 font-semibold border-brand-500'
                    : 'text-ink-2 hover:bg-gray-50 hover:text-ink border-transparent'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${activeTab === id ? 'text-brand-500' : 'text-ink-3'}`} />
                {label}
              </button>
            ))}
          </nav>
        </aside>

      <main className="flex-1 min-w-0 overflow-y-auto">
        {activeTab === 'home' && <CalendarView user={session.user} />}
        {activeTab === 'weekly' && <WeeklyBoard user={session.user} />}
        {activeTab === 'busquedas' && <BusquedasBoard />}
        {activeTab === 'ingresos' && <IngresosView />}
        {activeTab === 'desempeno' && <DesempenoView />}
        {activeTab === 'clima' && <ClimaView user={session.user} />}
        {activeTab === 'promociones' && <PromocionesView />}
        {activeTab === 'onboarding' && <OnboardingView />}
        {activeTab === 'reportes' && <ReportesGeneralView />}
        {activeTab === 'organigrama' && <OrganigramaView />}
        {activeTab === 'eventos' && <EventosView />}
        {activeTab === 'iso' && <IsoView user={session.user} />}
        {activeTab === 'recursos' && <RecursosView user={session.user} />}
      </main>
      </div>
    </div>
  )
}
