// Etapas y datos de las búsquedas
import { STAGES_EXTERNAL, STAGES_INTERNAL } from './constants'

// Estas etapas no son parte del embudo: van juntas al final como "Descartados"
export const DESCARTES = ['No continua', 'Aceptó otra propuesta', 'En standby']

export const etapasDe = (tipo) => (tipo === 'interna' ? STAGES_INTERNAL : STAGES_EXTERNAL)
export const embudoDe = (tipo) => etapasDe(tipo).filter((s) => !DESCARTES.includes(s))
export const esDescarte = (stage) => DESCARTES.includes(stage)

export const ESTADOS_BUSQUEDA = [
  { id: 'activa', label: 'Abierta', tono: 'bg-green-50 text-green-700 border-green-200' },
  { id: 'pausa', label: 'En pausa', tono: 'bg-amber-50 text-amber-700 border-amber-200' },
]
export const MOTIVOS_CIERRE = ['Cubierta', 'Cancelada', 'Se cubrió internamente', 'Otro']
export const MODALIDADES = ['Presencial', 'Híbrida', 'Remota']
export const PRIORIDADES = ['Alta', 'Media', 'Baja']
export const TONO_PRIORIDAD = { Alta: 'text-red-600', Media: 'text-amber-600', Baja: 'text-gray-500' }

const DIA = 24 * 60 * 60 * 1000
export function diasDesde(fecha) {
  if (!fecha) return null
  const d = typeof fecha === 'string' && fecha.length === 10 ? new Date(`${fecha}T00:00:00`) : new Date(fecha)
  return Math.max(0, Math.floor((Date.now() - d.getTime()) / DIA))
}

export const iniciales = (n = '') => n.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase()
