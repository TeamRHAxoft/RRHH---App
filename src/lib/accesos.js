// Quién entra y qué ve. El bloqueo de verdad está en la base (supabase/accesos.sql); acá solo se acomoda la pantalla.
import { supabase } from './supabase'

export const ROLES = [
  { id: 'rrhh', nombre: 'RRHH', detalle: 'Ve y modifica toda la app, y da los accesos.' },
  { id: 'lider', nombre: 'Líder', detalle: 'Completa las evaluaciones y los formularios de ingreso de su equipo. Ve Organigrama, Onboarding y Recursos.' },
  { id: 'colaborador', nombre: 'Colaborador', detalle: 'Ve su evaluación, se autoevalúa y responde. Completa sus formularios. Ve Organigrama, Onboarding y Recursos.' },
]
const PARA_TODOS = ['desempeno', 'formularios', 'onboarding', 'organigrama', 'recursos']
export const solapasDe = (rol, tabs, otros) => (rol === 'rrhh' ? tabs : otros.filter((t) => PARA_TODOS.includes(t.id)))

/** { rol, nombre } de quien está usando la app; rol null si no tiene acceso. */
export async function cargarAcceso() {
  const { data, error } = await supabase.rpc('mi_acceso', {})
  // Mientras no se corra accesos.sql, la app sigue como antes (la base tampoco distingue todavía)
  if (error?.code === 'PGRST202') return { rol: 'rrhh', nombre: '', sinConfigurar: true }
  if (error) throw new Error(error.message)
  const a = Array.isArray(data) ? data[0] : data
  return { rol: a?.rol || null, nombre: a?.nombre || '' }
}

/** Lee lo pegado desde Excel: una persona por renglón, con su nombre y su mail en cualquier orden. */
export function leerPersonas(texto) {
  const personas = [], fallas = [], vistos = new Set()
  texto.split(/\r?\n/).map((r) => r.trim()).filter(Boolean).forEach((r) => {
    const email = r.match(/[^\s,;<>()]+@[^\s,;<>()]+\.[^\s,;<>()]+/)?.[0]
    const nombre = email && r.replace(email, ' ').replace(/[<>();\t]+/g, ' ').replace(/^[\s,]+|[\s,]+$/g, '').replace(/\s+/g, ' ')
    if (!email || !nombre) fallas.push(r)
    else if (!vistos.has(email.toLowerCase())) { vistos.add(email.toLowerCase()); personas.push({ email: email.toLowerCase(), nombre }) }
  })
  return { personas, fallas }
}
