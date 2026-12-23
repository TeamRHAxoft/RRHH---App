// Opciones de los desplegables. Se guardan en la tabla opciones_listas y se editan desde la app.
import { createContext, useContext } from 'react'
import { AREAS, AREAS_DESEMPENO, PUESTOS, SOLICITANTES, FUENTES_RECLUTAMIENTO } from './constants.js'

// usos: dónde está guardado cada valor, para corregirlo también ahí al cambiarle el nombre
export const LISTAS = [
  { id: 'area', titulo: 'Áreas', base: AREAS, usos: [['ingresos', 'area'], ['egresos', 'area'], ['searches', 'area'], ['promociones_internas', 'area_anterior'], ['promociones_internas', 'area_actual'], ['organigrama_personas', 'area'], ['nomina', 'area']] },
  { id: 'puesto', titulo: 'Puestos', base: PUESTOS, usos: [['ingresos', 'puesto'], ['egresos', 'puesto'], ['promociones_internas', 'puesto_anterior'], ['promociones_internas', 'puesto_actual'], ['nomina', 'puesto']] },
  { id: 'lider', titulo: 'Líderes / Quien lo solicita', base: SOLICITANTES, usos: [['ingresos', 'solicitado_por'], ['ingresos', 'lider'], ['searches', 'solicitante'], ['promociones_internas', 'lider_anterior'], ['promociones_internas', 'lider_actual'], ['nomina', 'lider']] },
  { id: 'fuente', titulo: 'Fuentes de reclutamiento', base: FUENTES_RECLUTAMIENTO, usos: [['ingresos', 'fuente_reclutamiento'], ['candidates', 'fuente']] },
  // Las solapas de Seguimiento. Van en el orden en que se cargaron, no alfabético.
  { id: 'area_desempeno', titulo: 'Áreas de Desempeño', base: AREAS_DESEMPENO, enOrden: true, sql: 'areas_desempeno.sql', usos: [['evaluacion_desempeno', 'area'], ['evaluaciones_personales', 'area']],
    alQuitar: 'Deja de aparecer en Seguimiento junto con sus equipos. No se borra nada: lo ya cargado sigue contando en el Reporte, y si la volvés a agregar con el mismo nombre, vuelven los equipos.' },
]

export const ordenar = (valores) => [...valores].sort((a, b) => a.localeCompare(b, 'es'))
export const BASE = Object.fromEntries(LISTAS.map((l) => [l.id, l.enOrden ? l.base : ordenar(l.base)]))
/** Las filas guardadas de una lista, en el orden en que se muestran. */
export const filasDe = (l, filas) => filas.filter((f) => f.lista === l.id)
  .sort((a, b) => (l.enOrden && (a.created_at || '').localeCompare(b.created_at || '')) || a.valor.localeCompare(b.valor, 'es'))
/** Para no cargar dos veces lo mismo con distinta mayúscula o tilde. */
export const clave = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim()

export const EDITAR = '__editar__'
export const ListasContext = createContext({ listas: BASE, editar: () => {}, cambio: null })
export const useListas = () => useContext(ListasContext)
/** Si el valor guardado ya no está en la lista, igual se muestra. */
export const conActual = (opciones, valor) => (!valor || opciones.includes(valor) ? opciones : [valor, ...opciones])
