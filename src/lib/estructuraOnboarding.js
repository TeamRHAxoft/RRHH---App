// Áreas, equipos y puestos de Onboarding. Se guardan en onboarding_estructura y RRHH los edita desde la app.
// Cada fila es un lugar del árbol: área; área + equipo; o un puesto del área (para todos sus equipos) o de un equipo.
import { clave } from './listas'

export const EMPRESAS = [{ id: 'principal', nombre: 'Empresa Principal' }, { id: 'tfactura', nombre: 'Tfactura' }]

const DE_FABRICA = {
  principal: {
    Desarrollo: { equipos: ['EECC', 'Framework', 'Plataforma', 'Restó', 'Nexo/Empleados', 'E-commerce', 'TeamQ', 'Pedidos', 'Pagos digitales', 'Facturador', 'Ventas', 'Stock', 'Tesorería', 'Compras'], puestos: ['Programador', 'QA', 'Analista Funcional'] },
    Comercial: { equipos: ['Venta Canal', 'Venta Directa'], puestos: ['Ejecutivo de Cuentas'] },
    'Administración': {},
    Backoffice: { equipos: ['Infraestructura', 'Desarrollo interno'], porEquipo: { Infraestructura: ['Sysadmin', 'Técnico'], 'Desarrollo interno': ['Programador', 'QA'] } },
    Servicios: { equipos: ['Soporte EECC', 'Soporte Canal', 'Soporte Técnico', 'Soporte ERP', 'Soporte Restó', 'Tango University', 'Recepción Soporte'] },
  },
  tfactura: { Desarrollo: { puestos: ['Programador', 'QA'] }, Soporte: {}, Comercial: {}, 'Diseño': {}, Funcional: {} },
}
/** Las de siempre: son las que carga onboarding_estructura.sql y las que se usan hasta que se corra. */
export const INICIAL = Object.entries(DE_FABRICA).flatMap(([empresa, areas]) => Object.entries(areas).flatMap(([area, c]) => [
  { empresa, area, equipo: null, puesto: null },
  ...(c.equipos || []).map((equipo) => ({ empresa, area, equipo, puesto: null })),
  ...(c.puestos || []).map((puesto) => ({ empresa, area, equipo: null, puesto })),
  ...Object.entries(c.porEquipo || {}).flatMap(([equipo, ps]) => ps.map((puesto) => ({ empresa, area, equipo, puesto }))),
])).map((f, i) => ({ id: `f${i}`, oculto: false, orden: i + 1, ...f }))

/** Las filas de una lista: áreas de una empresa, equipos de un área, o puestos de un área o de un equipo. */
export const hijos = (filas, nivel, { empresa, area = null, equipo = null }) => filas.filter((f) => f.empresa === empresa && (
  nivel === 'area' ? !f.equipo && !f.puesto
    : nivel === 'equipo' ? f.area === area && f.equipo && !f.puesto
      : f.area === area && f.equipo === equipo && f.puesto)).sort((a, b) => a.orden - b.orden)
export const visibles = (filas, nivel, donde) => hijos(filas, nivel, donde).filter((f) => !f.oculto).map((f) => f[nivel])

/** Qué se puede elegir en cada nivel y lo elegido, si sigue existiendo (pudo cambiar de nombre o quitarse). */
export function opcionesDe(filas, { empresa, ...elegida }) {
  const areas = visibles(filas, 'area', { empresa })
  const area = areas.includes(elegida.area) ? elegida.area : null
  const equipos = area ? visibles(filas, 'equipo', { empresa, area }) : []
  const equipo = equipos.includes(elegida.equipo) ? elegida.equipo : null
  const puestos = area ? [...new Set([...visibles(filas, 'puesto', { empresa, area }), ...(equipo ? visibles(filas, 'puesto', { empresa, area, equipo }) : [])])] : []
  const puesto = puestos.includes(elegida.puesto) ? elegida.puesto : null
  return { areas, equipos, puestos, area, equipo, puesto }
}

/** Los pasos que cuelgan de una fila, incluidos los de todo lo que tiene adentro. */
export const pasosDe = (pasos, f) => pasos.filter((p) => p.empresa === f.empresa && p.area === f.area
  && (!f.equipo || p.equipo === f.equipo) && (!f.puesto || p.puesto === f.puesto))

export const mismoNombre = (a, b) => clave(a) === clave(b)
/** Una por renglón, sin viñetas ni repetidas. */
export const leerNombres = (texto) => texto.split(/\r?\n/).map((r) => r.replace(/^\s*[•·*–-]\s+/, '').replace(/\s+/g, ' ').trim().slice(0, 100)).filter(Boolean)
  .filter((n, i, t) => t.findIndex((x) => mismoNombre(x, n)) === i)

/** Los pasos que le tocan a quien hace ese recorrido: los de su lugar y los generales de más arriba. */
export const pasosDelLugar = (pasos, lugar) => pasos.filter((p) => p.empresa === lugar.empresa && p.area === lugar.area
  && (!p.equipo || p.equipo === lugar.equipo) && (!p.puesto || p.puesto === lugar.puesto))
/** Cuánto lleva: el 100% aparece solo cuando están todos. */
export const avanceDe = (pasos, hechos, lugar) => {
  const suyos = pasosDelLugar(pasos, lugar), listos = suyos.filter((p) => hechos.has(p.id)).length
  return { total: suyos.length, listos, pct: suyos.length ? Math.floor((listos / suyos.length) * 100) : 0 }
}
export const PUNTAJES = ['Muy malo', 'Malo', 'Regular', 'Bueno', 'Muy bueno']
