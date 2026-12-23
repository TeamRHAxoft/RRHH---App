// Cada solapa del menú con su ícono y su color propio
import { Home, Search, CalendarDays, UserCheck, ClipboardList, BookOpen, TrendingUp, FolderOpen, BarChart3, ShieldCheck, Thermometer, HandHeart, Network, FileText, Users } from 'lucide-react'

export const SECCIONES = {
  home: { label: 'Inicio', icon: Home, color: '#1FA3DF' },
  weekly: { label: 'Semana', icon: CalendarDays, color: '#6366F1' },
  busquedas: { label: 'Búsquedas', icon: Search, color: '#0EA5A4' },
  ingresos: { label: 'Ingresos y Egresos', icon: UserCheck, color: '#22A06B' },
  nomina: { label: 'Nómina', icon: Users, color: '#A16207' },
  onboarding: { label: 'Onboarding', icon: BookOpen, color: '#F59E0B' },
  promociones: { label: 'Promociones Internas', icon: TrendingUp, color: '#E5484D' },
  desempeno: { label: 'Evaluación de Desempeño', icon: ClipboardList, color: '#8B5CF6' },
  clima: { label: 'Clima laboral', icon: Thermometer, color: '#F97316' },
  reportes: { label: 'Reportes', icon: BarChart3, color: '#0F5B80' },
  organigrama: { label: 'Organigrama', icon: Network, color: '#65A30D' },
  eventos: { label: 'Eventos y donaciones', icon: HandHeart, color: '#EC4899' },
  iso: { label: 'ISO', icon: ShieldCheck, color: '#2563EB' },
  recursos: { label: 'Recursos', icon: FolderOpen, color: '#64748B' },
  formularios: { label: 'Formularios', icon: FileText, color: '#0B7FB8' },
}

// Solo para líderes y colaboradores: RRHH los maneja en Ingresos → Envíos
const SOLO_OTROS = ['formularios']

// Inicio y Semana van primero; el resto del menú se ordena solo por abecedario
const PRIMERAS = ['home', 'weekly']
const ordenadas = [
  ...PRIMERAS,
  ...Object.keys(SECCIONES).filter((id) => !PRIMERAS.includes(id))
    .sort((x, y) => SECCIONES[x].label.localeCompare(SECCIONES[y].label, 'es', { sensitivity: 'base' })),
].map((id) => ({ id, ...SECCIONES[id] }))
export const TABS = ordenadas.filter((t) => !SOLO_OTROS.includes(t.id))
export const TABS_OTROS = ordenadas
