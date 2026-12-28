import { useState, useEffect, useCallback, Fragment } from 'react'
import { supabase, vieneDeRecuperacion } from './lib/supabase'
import Login from './components/Auth/Login'
import Header, { ChangePasswordModal } from './components/Layout/Header'
import WeeklyBoard from './components/Weekly/WeeklyBoard'
import CalendarView from './components/Calendar/CalendarView'
import BusquedasBoard from './components/Busquedas/BusquedasBoard'
import IngresosView from './components/Ingresos/IngresosView'
import NominaView from './components/Nomina/NominaView'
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
import { TABS, TABS_OTROS } from './lib/secciones'
import { tenue } from './lib/colores'
import MisEvaluaciones from './components/Desempeno/MisEvaluaciones'
import MisFormularios from './components/Ingresos/MisFormularios'
import { cargarAcceso, solapasDe } from './lib/accesos'
import VerComoBarra from './components/Layout/VerComoBarra'
import ListasProvider from './components/common/ListasProvider'
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react'

const esPaginaTurnos = new URLSearchParams(window.location.search).has('turno')

export default function App() {
  if (esPaginaTurnos) return <PedirTurno />
  return <AppInterna />
}

function SinAcceso({ error, email }) {
  return (
    <div className="min-h-screen bg-brand-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-line p-8 max-w-md text-center space-y-4">
        <h1 className="font-bold text-lg text-ink">{error ? 'No se pudo entrar' : 'Todavía no tenés acceso'}</h1>
        <p className="text-sm text-ink-2">{error ? `Probá de nuevo en un momento. (${error})` : `Pedile a RRHH que habilite tu cuenta: ${email}`}</p>
        <div className="flex justify-center gap-3">
          <button onClick={() => window.location.reload()} className="bg-brand-600 hover:bg-brand-700 text-white rounded-lg px-4 py-2 text-sm font-medium">Reintentar</button>
          <button onClick={() => supabase.auth.signOut()} className="border border-gray-300 text-gray-700 rounded-lg px-4 py-2 text-sm hover:bg-gray-50">Salir</button>
        </div>
      </div>
    </div>
  )
}

function AppInterna() {
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('home')
  const [acceso, setAcceso] = useState(null) // { rol, nombre } o { error }
  const [recuperando, setRecuperando] = useState(vieneDeRecuperacion)
  const [vista, setVista] = useState(null) // RRHH mirando como otra persona: { rol, email, volverA }
  const [datosVista, setDatosVista] = useState(null)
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

  // Se vuelve a pedir solo si entra otra persona
  const userId = session?.user?.id
  const userEmail = session?.user?.email
  useEffect(() => {
    if (!userEmail) return
    let vivo = true
    cargarAcceso().catch((e) => ({ error: e.message })).then((a) => {
      if (!vivo) return
      setAcceso({ ...a, de: userEmail })
      if (!a.rol) return
      // Los mails traen ?ir=onboarding para abrir directo esa solapa
      const ir = new URLSearchParams(window.location.search).get('ir')
      setActiveTab(solapasDe(a.rol, TABS, TABS_OTROS).some((t) => t.id === ir) ? ir : a.rol === 'rrhh' ? 'home' : 'desempeno')
    })
    return () => { vivo = false }
  }, [userId, userEmail])

  const cambiarVista = useCallback((v) => { setDatosVista(null); setVista((a) => ({ ...a, ...v, email: v.email })) }, [])

  if (loading || (session && acceso?.de !== userEmail)) {
    return (
      <div className="min-h-screen bg-brand-50 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-brand-200 border-t-brand-600 rounded-full animate-spin" />
      </div>
    )
  }

  const previewLogin = import.meta.env.DEV && new URLSearchParams(window.location.search).has('ver-login')
  if (!session || previewLogin) return <Login />

  if (!acceso.rol) return <SinAcceso error={acceso.error} email={userEmail} />

  const mirando = acceso.rol === 'rrhh' ? vista : null
  const ve = mirando ? { rol: mirando.rol, nombre: datosVista?.nombre || '' } : acceso
  const esRrhh = ve.rol === 'rrhh'
  const tabs = solapasDe(ve.rol, TABS, TABS_OTROS)
  const verComo = (rol, email) => { setDatosVista(null); setVista({ rol, email, volverA: activeTab }); setActiveTab('desempeno') }
  const salirDeVista = () => { setActiveTab(vista.volverA); setVista(null); setDatosVista(null) }
  const Listas = esRrhh ? ListasProvider : Fragment // los desplegables editables son de RRHH

  return (
    <Listas>
    <div className="min-h-screen flex flex-col bg-[#F7FAFC]">
      <Header user={session.user} acceso={ve} vistaPrevia={!!mirando} onVerComo={verComo} tabs={tabs} activeTab={activeTab} onTabChange={setActiveTab} />
      {recuperando && (
        <ChangePasswordModal
          titulo="Elegí tu nueva contraseña"
          aviso="Entraste desde el mail para recuperar la contraseña. Escribí la nueva para terminar."
          onClose={() => setRecuperando(false)}
        />
      )}

      {mirando && <VerComoBarra vista={mirando} onCambiar={cambiarVista} onDatos={setDatosVista} onSalir={salirDeVista} />}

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
            {tabs.map(({ id, label, icon: Icon, color }) => {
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
        {esRrhh ? (<>
        {activeTab === 'home' && <CalendarView user={session.user} />}
        {activeTab === 'weekly' && <WeeklyBoard user={session.user} />}
        {activeTab === 'busquedas' && <BusquedasBoard />}
        {activeTab === 'ingresos' && <IngresosView />}
        {activeTab === 'nomina' && <NominaView />}
        {activeTab === 'desempeno' && <DesempenoView />}
        {activeTab === 'clima' && <ClimaView user={session.user} />}
        {activeTab === 'promociones' && <PromocionesView />}
        {activeTab === 'onboarding' && <OnboardingView />}
        {activeTab === 'reportes' && <ReportesGeneralView />}
        {activeTab === 'organigrama' && <OrganigramaView />}
        {activeTab === 'eventos' && <EventosView />}
        {activeTab === 'iso' && <IsoView user={session.user} />}
        {activeTab === 'recursos' && <RecursosView user={session.user} />}
        </>) : mirando && !datosVista ? <p className="p-6 text-sm text-ink-2">Cargando...</p> : (<>
        {activeTab === 'desempeno' && <MisEvaluaciones key={mirando?.email} acceso={ve} vistaPrevia={mirando && datosVista.evaluaciones} />}
        {activeTab === 'formularios' && <MisFormularios key={mirando?.email} vistaPrevia={mirando && datosVista.formularios} />}
        {activeTab === 'onboarding' && <OnboardingView key={mirando?.email} soloLectura esLider={ve.rol === 'lider'} vistaPrevia={mirando && { email: mirando.email }} />}
        {activeTab === 'organigrama' && <OrganigramaView soloLectura />}
        {activeTab === 'recursos' && <RecursosView user={session.user} soloLectura />}
        </>)}
      </main>
      </div>
    </div>
    </Listas>
  )
}
