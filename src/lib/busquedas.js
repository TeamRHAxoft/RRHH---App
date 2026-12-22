// Etapas y datos de las búsquedas
import { STAGES_EXTERNAL, STAGES_INTERNAL } from './constants'

// Estas etapas no son parte del embudo: van juntas al final como "Descartados"
export const DESCARTES = ['No continua', 'Aceptó otra propuesta', 'En standby']

export const MANDO_MEDIO = 'Mando medio'
// Usa el campo Seniority; si está vacío, se fija si el nombre del puesto dice líder, jefe, coordinador, etc.
export const esMandoMedio = (search) => (search.seniority
  ? search.seniority === MANDO_MEDIO
  : /(^|[^\p{L}])(l[ií]der|team lead|jef[ea]|coordinador|supervisor|gerente|mandos? medios?)/iu.test(search.name || ''))

// En las internas, los mandos medios hacen evaluación de potencial y el resto psicotécnico.
// "enUso" son etapas donde ya hay alguien: se muestran siempre, para que nadie quede escondido.
export const etapasDe = (search, enUso = []) => {
  if (search.type !== 'interna') return STAGES_EXTERNAL
  const noVa = esMandoMedio(search) ? 'Psicotécnico' : 'Evaluación de potencial'
  return STAGES_INTERNAL.filter((s) => s !== noVa || enUso.includes(s))
}
export const embudoDe = (search, enUso) => etapasDe(search, enUso).filter((s) => !DESCARTES.includes(s))
export const esDescarte = (stage) => DESCARTES.includes(stage)

export const ESTADOS_BUSQUEDA = [
  { id: 'activa', label: 'Abierta', tono: 'bg-green-50 text-green-700 border-green-200' },
  { id: 'pausa', label: 'En pausa', tono: 'bg-amber-50 text-amber-700 border-amber-200' },
]
export const MOTIVOS_CIERRE = ['Cubierta', 'Cancelada', 'Se cubrió internamente', 'Otro']
export const MODALIDADES = ['Presencial', 'Híbrida', 'Remota']
export const SENIORITIES = ['Trainee', 'JR', 'SSR', 'SR', MANDO_MEDIO]
// Las referencias laborales se piden solo para estos puestos
// Usa el campo Seniority; si está vacío, se fija si el nombre del puesto dice SSR, SR o senior.
export const pideReferencias = (search) => (search.seniority
  ? ['SSR', 'SR'].includes(search.seniority)
  : /(^|[^\p{L}])(ssr|sr|(semi[\s-]?)?s[eé]nior)(?!\p{L})/iu.test(search.name || ''))
export const PRIORIDADES = ['Alta', 'Media', 'Baja']
export const TONO_PRIORIDAD = { Alta: 'text-red-600', Media: 'text-amber-600', Baja: 'text-gray-500' }

const DIA = 24 * 60 * 60 * 1000
export function diasDesde(fecha) {
  if (!fecha) return null
  const d = typeof fecha === 'string' && fecha.length === 10 ? new Date(`${fecha}T00:00:00`) : new Date(fecha)
  return Math.max(0, Math.floor((Date.now() - d.getTime()) / DIA))
}

export const iniciales = (n = '') => n.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase()

// Un color por etapa: va del gris (recién llega) al verde (ingresa)
const RAMPA = ['#64748B', '#1FA3DF', '#0EA5A4', '#6366F1', '#8B5CF6', '#EC4899', '#F97316', '#F59E0B', '#22A06B']
export const COLOR_DESCARTE = '#E5484D'
export function colorEtapa(tipo, stage) {
  if (esDescarte(stage)) return COLOR_DESCARTE
  const e = (tipo === 'interna' ? STAGES_INTERNAL : STAGES_EXTERNAL).filter((s) => !esDescarte(s))
  const i = e.indexOf(stage)
  if (i < 0) return '#94A3B8'
  if (i === e.length - 1) return RAMPA[RAMPA.length - 1]
  return RAMPA[Math.round((i / Math.max(1, e.length - 1)) * (RAMPA.length - 1))]
}

// Color según cuánto hace que está abierta la búsqueda
export const colorDias = (d) => (d === null ? '#94A3B8' : d < 15 ? '#22A06B' : d < 30 ? '#F59E0B' : '#E5484D')
export const COLOR_PRIORIDAD = { Alta: '#E5484D', Media: '#F59E0B', Baja: '#64748B' }
