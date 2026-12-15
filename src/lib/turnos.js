// Configuración de los pedidos de reunión con RRHH.
// Los horarios también están controlados en Supabase (supabase/turnos.sql): si se cambian acá, cambiarlos allá.

export const HORA_INICIO = 10  // 10:00
export const HORA_FIN = 17     // último turno 16:30
export const MINUTOS_TURNO = 30
export const DIAS_ADELANTE = 30 // hasta cuántos días hacia adelante se puede pedir

// adm: true → lo resuelve Administración de Personal (no se pide turno)
export const TEMAS = [
  { id: 'Desarrollo y carrera', desc: 'Crecimiento, cambios de puesto, búsquedas internas', adm: false },
  { id: 'Capacitación', desc: 'Cursos, formación, plan de capacitación', adm: false },
  { id: 'Clima y relación con el equipo', desc: 'Situaciones con compañeros o líderes', adm: false },
  { id: 'Bienestar y situación personal', desc: 'Algo personal que quieras charlar con RRHH', adm: false },
  { id: 'Feedback o evaluación de desempeño', desc: 'Dudas o comentarios sobre tu evaluación', adm: false },
  { id: 'Otro tema', desc: 'Cualquier otra consulta para RRHH', adm: false },
  { id: 'Recibos de sueldo', desc: 'Consultas sobre tu recibo o liquidación', adm: true },
  { id: 'Vacaciones y licencias', desc: 'Días pendientes, pedidos de licencia, certificados médicos', adm: true },
  { id: 'Obra social y ART', desc: 'Altas, cambios y cobertura', adm: true },
  { id: 'Certificados y constancias', desc: 'Certificado de trabajo, constancias', adm: true },
]

export const ESTADOS_TURNO = {
  pendiente: { label: 'Pendiente', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  confirmado: { label: 'Confirmado', cls: 'bg-green-50 text-green-700 border-green-200' },
  cancelado: { label: 'Cancelado', cls: 'bg-gray-50 text-gray-400 border-gray-200 line-through' },
}

export const LINK_TURNOS = 'https://rrhh-app-nine.vercel.app/?turno'

const pad = (n) => String(n).padStart(2, '0')

export function horarios() {
  const out = []
  for (let h = HORA_INICIO; h < HORA_FIN; h++) {
    for (let m = 0; m < 60; m += MINUTOS_TURNO) out.push(`${pad(h)}:${pad(m)}`)
  }
  return out
}

export function toISODate(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

// Próximos días hábiles (lunes a viernes) desde hoy
export function diasHabiles(cantidad = DIAS_ADELANTE) {
  const out = []
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  const limite = new Date(d)
  limite.setDate(limite.getDate() + cantidad)
  while (d <= limite) {
    const dow = d.getDay()
    if (dow !== 0 && dow !== 6) out.push(new Date(d))
    d.setDate(d.getDate() + 1)
  }
  return out
}

export const horaCorta = (h) => (h ? h.slice(0, 5) : '')
