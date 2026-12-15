// Columnas (y sus nombres) que se usan en pantallas, reportes y descargas.

export const INGRESO_COLUMNS = {
  nombre_apellido: 'Nombre y apellido',
  area: 'Área',
  puesto: 'Puesto',
  solicitado_por: 'Quien lo solicita',
  fuente_reclutamiento: 'Fuente de reclutamiento',
  fecha_estimada_ingreso: 'Fecha estimada de ingreso',
  fecha_entrevista_seguimiento: 'Entrevista seguimiento 60 días',
  entrevista_seguimiento_hecha: '¿Se hizo entrevista seguimiento?',
  fecha_envio_consulta_prueba: 'Envío consulta período de prueba',
  consulta_prueba_enviada: '¿Se envió consulta período de prueba?',
  paso_periodo_prueba: '¿Pasó el período de prueba?',
  renuncia: 'Renuncia',
  kit_tango_entregado: '¿Se entregó el Kit Tango?',
  es_referido: '¿Es referido?',
  referido_por: '¿Quién lo refirió?',
  resultado_psicotecnico: 'Resultado psicotécnico',
}

export const EGRESO_COLUMNS = {
  nombre_apellido: 'Nombre y apellido',
  area: 'Área',
  puesto: 'Puesto',
  fecha_ingreso: 'Fecha de ingreso',
  fecha_egreso: 'Fecha de egreso',
  tipo_egreso: 'Tipo de egreso',
  motivo: 'Motivo',
  entrevista_salida: '¿Se hizo entrevista de salida?',
  recontratable: '¿Es recontratable?',
  observaciones: 'Observaciones',
}

export const TIPOS_EGRESO = [
  'Renuncia',
  'Despido',
  'No superó período de prueba',
  'Mutuo acuerdo',
  'Fin de contrato',
  'Jubilación',
  'Otro',
]

// Egresos que cuentan como decisión de la persona (para el % de rotación voluntaria)
export const EGRESOS_VOLUNTARIOS = ['Renuncia', 'Jubilación']

export const asColumns = (map) => Object.entries(map).map(([key, header]) => ({ key, header }))

export const PROMOCION_COLUMNS = {
  nombre_apellido: 'Nombre y apellido',
  area_anterior: 'Área anterior',
  puesto_anterior: 'Puesto anterior',
  lider_anterior: 'Líder anterior',
  fecha_nuevo_puesto: 'Fecha ingreso nuevo puesto',
  area_actual: 'Área actual',
  puesto_actual: 'Puesto actual',
  lider_actual: 'Líder actual',
  entrevista_status_: 'Entrevista status RH (90 días)',
  entrevista_status_hecha: '¿Se hizo entrevista de status?',
  fecha_envio_consulta_prueba: 'Envío consulta período de prueba',
  consulta_prueba_enviada: '¿Se envió consulta período de prueba?',
  paso_periodo_prueba: '¿Pasó el período de prueba?',
  renuncia: 'Renuncia',
  despido: 'Despido',
}

export const DESEMPENO_COLUMNS = {
  area: 'Área',
  nombre_mando_medio: 'Equipo',
  evaluaciones_subidas: 'Eval. subidas',
  feedback_colaboradores: 'Feedback',
  periodo_prueba_subido: 'Per. de prueba',
  evaluacion_faltante: 'Eval. faltante',
  estado: 'Estado',
  total_equipo: 'Total equipo',
  total_completo: 'Completo',
  total_en_proceso: 'En proceso',
  total_reclamado: 'Reclamado',
}

export const CANDIDATO_COLUMNS = {
  busqueda: 'Búsqueda',
  tipo_busqueda: 'Tipo',
  name: 'Candidato',
  stage: 'Etapa',
  stage_date: 'Fecha de etapa',
  consultora: 'Consultora',
  resultado: 'Resultado',
}

// Une candidatos con el nombre y tipo de su búsqueda
export function candidatosConBusqueda(candidates, searches) {
  const byId = Object.fromEntries(searches.map((s) => [s.id, s]))
  return candidates.map((c) => ({
    ...c,
    busqueda: byId[c.search_id]?.name || '',
    tipo_busqueda: byId[c.search_id]?.type === 'interna' ? 'Interna' : byId[c.search_id]?.type === 'externa' ? 'Externa' : '',
  }))
}
