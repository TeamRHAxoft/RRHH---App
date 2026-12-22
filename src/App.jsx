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
import { TABS } from './lib/secciones'
import { tenue } from './lib/colores'
import ListasProvider from './components/common/ListasProvider'
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react'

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
  const [menuChico, setMenuChico] = useState(() => localStorage.getItem('menuChico') === '1')
  const alternarMenu = () => setMenuChico((v) => { localStorage.setItem('menuChico', v ? '0' : '1'); return !v })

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
    <ListasProvider>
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
        <aside className={`hidden lg:flex flex-col shrink-0 bg-white border-r border-line transition-all duration-200 ${menuChico ? 'w-[4.5rem]' : 'w-60'}`}>
          <nav className="sticky top-0 flex flex-col gap-0.5 p-3">
            <div className={`flex items-center pt-1 pb-2 ${menuChico ? 'justify-center' : 'justify-between pl-3'}`}>
              {!menuChico && <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-3">Menú</p>}
              <button onClick={alternarMenu} title={menuChico ? 'Mostrar el menú completo' : 'Achicar el menú'}
                aria-label={menuChico ? 'Mostrar el menú completo' : 'Achicar el menú'}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-ink-3 hover:bg-gray-100 hover:text-ink">
                {menuChico ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
              </button>
            </div>
            {TABS.map(({ id, label, icon: Icon, color }) => {
              const activo = activeTab === id
              return (
                <button
                  key={id}
                  onClick={() => setActiveTab(id)}
                  title={menuChico ? label : undefined}
                  aria-label={label}
                  className={`flex items-center gap-3 px-2.5 py-2 rounded-xl text-sm text-left transition-colors ${menuChico ? 'justify-center' : ''} ${
                    activo ? 'font-bold text-ink' : 'text-ink-2 hover:bg-gray-50 hover:text-ink'
                  }`}
                  style={activo ? { background: tenue(color, '1A') } : undefined}
                >
                  <span className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors"
                    style={activo ? { background: color, color: '#fff' } : { background: tenue(color, '1A'), color }}>
                    <Icon className="w-4 h-4" />
                  </span>
                  {!menuChico && label}
                </button>
              )
            })}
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
    </ListasProvider>
  )
}
