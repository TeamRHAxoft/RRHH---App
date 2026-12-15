import { useState, useEffect, useRef } from 'react'
import { supabase } from '../../lib/supabase'
import {
  format, startOfMonth, endOfMonth, startOfWeek, endOfWeek,
  addDays, subDays, addMonths, subMonths, isSameMonth, isToday, isSameDay, parseISO
} from 'date-fns'
import { es } from 'date-fns/locale'
import { ChevronLeft, ChevronRight, Plus, X, Pencil, Trash2 } from 'lucide-react'
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd'
import TurnosPanel, { TurnoItem } from '../Turnos/TurnosPanel'
import { horaCorta } from '../../lib/turnos'

const STATUS_TEXT = {
  'Por hacer': 'text-amber-700 bg-amber-100',
  'En progreso': 'text-blue-700 bg-blue-100',
  'Hecho': 'text-green-700 bg-green-100',
}

const DETAIL_STYLES = {
  'Por hacer':   'bg-amber-50 border border-amber-200',
  'En progreso': 'bg-blue-50 border border-blue-200',
  'Hecho':       'bg-green-50 border border-green-200',
}
const STATUS_COLORS = {
  'Por hacer': 'bg-amber-400',
  'En progreso': 'bg-blue-400',
  'Hecho': 'bg-green-400',
}

function getWeekStart(date) {
  return format(startOfWeek(date, { weekStartsOn: 1 }), 'yyyy-MM-dd')
}

function AddTaskPanel({ date, currentUser, profiles, onClose, onAdded }) {
  const [form, setForm] = useState({
    title: '',
    description: '',
    status: 'Por hacer',
    assigned_to: currentUser || '',
  })
  const [loading, setLoading] = useState(false)
  const titleRef = useRef(null)

  useEffect(() => { titleRef.current?.focus() }, [])

  useEffect(() => {
    if (currentUser) setForm((f) => ({ ...f, assigned_to: currentUser }))
  }, [currentUser])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    await supabase.from('tasks').insert([{
      ...form,
      due_date: format(date, 'yyyy-MM-dd'),
      week_start: getWeekStart(date),
    }])
    onAdded()
    onClose()
    setLoading(false)
  }

  return (
    <div className="bg-white rounded-xl border border-line border-t-4 border-t-brand-500">
      <div>
        <div className="flex items-center justify-between px-4 py-3 border-b border-line">
          <div>
            <h3 className="font-semibold text-gray-800">Nueva tarea</h3>
            <p className="text-xs text-gray-400 mt-0.5 capitalize">
              {format(date, "EEEE d 'de' MMMM", { locale: es })}
            </p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-4 space-y-3">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Tarea *</label>
            <input
              ref={titleRef}
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400"
              placeholder="¿Qué hay que hacer?"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Descripción</label>
            <textarea
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              rows={2}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400 resize-none"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Estado</label>
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400"
            >
              <option>Por hacer</option>
              <option>En progreso</option>
              <option>Hecho</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Asignado a</label>
            <select
              value={form.assigned_to}
              onChange={(e) => setForm({ ...form, assigned_to: e.target.value })}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400"
            >
              <option value="">— Sin asignar —</option>
              {(profiles || []).map((p) => (
                <option key={p.id} value={p.display_name}>{p.display_name}</option>
              ))}
              <option value="Selva y Lucila">Selva y Lucila</option>
            </select>
          </div>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="flex-1 border border-gray-300 text-gray-700 rounded-lg py-2 text-sm hover:bg-gray-50">Cancelar</button>
            <button type="submit" disabled={loading} className="flex-1 bg-brand-600 hover:bg-brand-700 text-white rounded-lg py-2 text-sm font-medium disabled:opacity-50">
              {loading ? 'Guardando...' : 'Agregar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function EditTaskModal({ task, profiles, onClose, onSaved }) {
  const [form, setForm] = useState({
    title: task.title || '',
    description: task.description || '',
    status: task.status || 'Por hacer',
    assigned_to: task.assigned_to || '',
  })
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    await supabase.from('tasks').update({ ...form, updated_at: new Date() }).eq('id', task.id)
    onSaved({ ...task, ...form })
    onClose()
    setLoading(false)
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md">
        <div className="flex items-center justify-between p-5 border-b">
          <h3 className="font-semibold text-gray-800">Editar tarea</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Tarea *</label>
            <input
              autoFocus
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Descripción</label>
            <textarea
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              rows={2}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400 resize-none"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Estado</label>
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400"
            >
              <option>Por hacer</option>
              <option>En progreso</option>
              <option>Hecho</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Asignado a</label>
            <select
              value={form.assigned_to}
              onChange={(e) => setForm({ ...form, assigned_to: e.target.value })}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400"
            >
              <option value="">— Sin asignar —</option>
              {(profiles || []).map((p) => (
                <option key={p.id} value={p.display_name}>{p.display_name}</option>
              ))}
              <option value="Selva y Lucila">Selva y Lucila</option>
            </select>
          </div>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="flex-1 border border-gray-300 text-gray-700 rounded-lg py-2 text-sm hover:bg-gray-50">Cancelar</button>
            <button type="submit" disabled={loading} className="flex-1 bg-brand-600 hover:bg-brand-700 text-white rounded-lg py-2 text-sm font-medium disabled:opacity-50">
              {loading ? 'Guardando...' : 'Guardar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default function CalendarView({ user }) {
  const [currentMonth, setCurrentMonth] = useState(new Date())
  const [tasks, setTasks] = useState([])
  const [profiles, setProfiles] = useState([])
  const [selectedDay, setSelectedDay] = useState(null)
  const [showAddModal, setShowAddModal] = useState(false)
  const [editingTask, setEditingTask] = useState(null)
  const [loading, setLoading] = useState(true)
  const [turnosMes, setTurnosMes] = useState([])

  useEffect(() => {
    supabase.from('profiles').select('*').order('display_name')
      .then(({ data }) => setProfiles(data || []))
  }, [])

  useEffect(() => {
    fetchTasks()
    const channel = supabase
      .channel('tasks-calendar')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tasks' }, () => fetchTasks({ silent: true }))
      .subscribe()
    return () => supabase.removeChannel(channel)
  }, [currentMonth])

  const fetchTasks = async ({ silent = false } = {}) => {
    if (!silent) setLoading(true)
    const monthStart = format(startOfMonth(currentMonth), 'yyyy-MM-dd')
    const monthEnd = format(endOfMonth(currentMonth), 'yyyy-MM-dd')
    const { data } = await supabase
      .from('tasks')
      .select('*')
      .or(`due_date.gte.${monthStart},week_start.gte.${monthStart}`)
      .or(`due_date.lte.${monthEnd},week_start.lte.${monthEnd}`)
      .order('created_at', { ascending: true })
    setTasks(data || [])
    if (!silent) setLoading(false)
  }

  useEffect(() => {
    const desde = format(startOfWeek(startOfMonth(currentMonth), { weekStartsOn: 1 }), 'yyyy-MM-dd')
    const hasta = format(endOfWeek(endOfMonth(currentMonth), { weekStartsOn: 1 }), 'yyyy-MM-dd')
    const cargar = () =>
      supabase.from('turnos_rrhh').select('*').gte('fecha', desde).lte('fecha', hasta)
        .neq('estado', 'cancelado').order('hora')
        .then(({ data }) => setTurnosMes(data || []))
    cargar()
    const channel = supabase
      .channel('turnos-calendar')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'turnos_rrhh' }, () => cargar())
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [currentMonth])

  const getTurnosForDay = (day) => turnosMes.filter((t) => t.fecha === format(day, 'yyyy-MM-dd'))

  const getTasksForDay = (day) => {
    const dayStr = format(day, 'yyyy-MM-dd')
    const weekStr = getWeekStart(day)
    return tasks.filter((t) => {
      if (t.due_date) return t.due_date === dayStr
      return t.week_start === weekStr && isSameDay(day, startOfWeek(day, { weekStartsOn: 1 }))
    })
  }

  const renderDays = () => {
    const monthStart = startOfMonth(currentMonth)
    const monthEnd = endOfMonth(currentMonth)
    const calStart = startOfWeek(monthStart, { weekStartsOn: 1 })
    const calEnd = endOfWeek(monthEnd, { weekStartsOn: 1 })

    const rows = []
    let day = calStart

    while (day <= calEnd) {
      const week = []
      for (let i = 0; i < 7; i++) {
        const d = day
        const dayStr = format(d, 'yyyy-MM-dd')
        const dayTasks = getTasksForDay(d)
        const isCurrentMonth = isSameMonth(d, currentMonth)
        const isSelected = selectedDay && isSameDay(d, selectedDay)
        const today = isToday(d)

        week.push(
          <Droppable droppableId={dayStr} key={dayStr}>
            {(droppableProvided, droppableSnapshot) => (
              <div
                onClick={() => setSelectedDay(isSameDay(d, selectedDay) ? null : d)}
                className={`min-h-24 p-1.5 border-b border-r cursor-pointer transition-colors ${
                  !isCurrentMonth ? 'bg-gray-50' : droppableSnapshot.isDraggingOver ? 'bg-brand-50' : 'bg-white hover:bg-brand-50'
                } ${isSelected ? 'ring-2 ring-inset ring-brand-400' : ''}`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className={`text-sm font-medium w-6 h-6 flex items-center justify-center rounded-full ${
                    today ? 'bg-brand-600 text-white' : isCurrentMonth ? 'text-gray-800' : 'text-gray-300'
                  }`}>
                    {format(d, 'd')}
                  </span>
                  {isCurrentMonth && (
                    <button
                      onClick={(e) => { e.stopPropagation(); setSelectedDay(d); setShowAddModal(true) }}
                      className="opacity-0 hover:opacity-100 text-gray-300 hover:text-brand-500 transition-opacity"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <div ref={droppableProvided.innerRef} {...droppableProvided.droppableProps} className="space-y-0.5 min-h-2">
                  {dayTasks.slice(0, 3).map((task, taskIndex) => (
                    <Draggable key={task.id} draggableId={task.id} index={taskIndex}>
                      {(draggableProvided, draggableSnapshot) => (
                        <div
                          ref={draggableProvided.innerRef}
                          {...draggableProvided.draggableProps}
                          {...draggableProvided.dragHandleProps}
                          onClick={(e) => e.stopPropagation()}
                          className={`text-xs px-1.5 py-0.5 rounded truncate font-medium cursor-grab active:cursor-grabbing ${STATUS_TEXT[task.status]} ${draggableSnapshot.isDragging ? 'shadow-md opacity-90 rotate-1' : ''}`}
                        >
                          {task.title}
                        </div>
                      )}
                    </Draggable>
                  ))}
                  {droppableProvided.placeholder}
                  {dayTasks.length > 3 && <p className="text-xs text-gray-400 pl-1">+{dayTasks.length - 3} más</p>}
                </div>
                {getTurnosForDay(d).map((t) => (
                  <div
                    key={t.id}
                    title={`${t.nombre} · ${t.tema}`}
                    className={`mt-0.5 text-xs px-1.5 py-0.5 rounded truncate font-medium border ${
                      t.estado === 'confirmado' ? 'bg-brand-50 text-brand-700 border-brand-200' : 'bg-white text-brand-700 border-dashed border-brand-300'
                    }`}
                  >
                    {horaCorta(t.hora)} {t.nombre.split(' ')[0]}
                  </div>
                ))}
              </div>
            )}
          </Droppable>
        )
        day = addDays(day, 1)
      }
      rows.push(<div key={day.toString()} className="grid grid-cols-7">{week}</div>)
    }
    return rows
  }

  const onDragEnd = async (result) => {
    if (!result.destination) return
    const { draggableId, destination } = result
    const newDueDate = destination.droppableId
    const newWeekStart = getWeekStart(parseISO(newDueDate))
    setTasks((prev) => prev.map((t) => t.id === draggableId
      ? { ...t, due_date: newDueDate, week_start: newWeekStart }
      : t
    ))
    await supabase.from('tasks').update({ due_date: newDueDate, week_start: newWeekStart, updated_at: new Date() }).eq('id', draggableId)
  }

  const handleMoveTaskWeek = async (task, delta) => {
    const base = task.due_date ? parseISO(task.due_date) : parseISO(task.week_start)
    const newDate = delta > 0 ? addDays(base, 7) : subDays(base, 7)
    const newDueDate = format(newDate, 'yyyy-MM-dd')
    const newWeekStart = getWeekStart(newDate)
    setTasks((prev) => prev.map((t) => t.id === task.id ? { ...t, due_date: newDueDate, week_start: newWeekStart } : t))
    await supabase.from('tasks').update({ due_date: newDueDate, week_start: newWeekStart, updated_at: new Date() }).eq('id', task.id)
    setSelectedDay(null)
  }

  const handleDeleteTask = async (id) => {
    if (!confirm('¿Eliminar esta tarea?')) return
    setTasks((prev) => prev.filter((t) => t.id !== id))
    await supabase.from('tasks').delete().eq('id', id)
    setSelectedDay(null)
  }

  const selectedDayTasks = selectedDay ? getTasksForDay(selectedDay) : []
  const selectedDayTurnos = selectedDay ? getTurnosForDay(selectedDay) : []

  return (
    <div className="p-4 flex flex-col xl:flex-row gap-4 items-start">
      <div className="flex-1 min-w-0 w-full flex flex-col gap-4">
        <div className="bg-white rounded-xl border border-line overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
            <h2 className="text-base font-semibold text-brand-500 capitalize">
              {format(currentMonth, "MMMM yyyy", { locale: es })}
            </h2>
            <div className="flex items-center gap-1">
              <button onClick={() => setCurrentMonth(subMonths(currentMonth, 1))} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500">
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button onClick={() => setCurrentMonth(new Date())} className="text-xs px-3 py-1.5 rounded-lg border border-line text-gray-600 hover:bg-gray-50">Hoy</button>
              <button onClick={() => setCurrentMonth(addMonths(currentMonth, 1))} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500">
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
          <div className="grid grid-cols-7 border-b border-gray-100">
            {['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map((d) => (
              <div key={d} className="py-2 text-center text-xs font-medium text-gray-400 border-r last:border-r-0">{d}</div>
            ))}
          </div>
          {loading ? (
            <div className="h-64 flex items-center justify-center text-gray-400 text-sm">Cargando...</div>
          ) : (
            <DragDropContext onDragEnd={onDragEnd}>
              <div>{renderDays()}</div>
            </DragDropContext>
          )}
        </div>
        <div className="flex items-center gap-4 text-xs text-gray-500 px-1">
          {[['bg-amber-400', 'Por hacer'], ['bg-blue-400', 'En progreso'], ['bg-green-400', 'Hecho']].map(([color, label]) => (
            <div key={label} className="flex items-center gap-1.5">
              <div className={`w-2 h-2 rounded-full ${color}`} />
              {label}
            </div>
          ))}
        </div>
      </div>

      <aside className="w-full xl:w-96 shrink-0 flex flex-col gap-4 xl:sticky xl:top-4">
      {selectedDay && (
        <>
          {showAddModal && (
            <AddTaskPanel
              key={format(selectedDay, 'yyyy-MM-dd')}
              date={selectedDay}
              currentUser={profiles.find(p => p.id === user?.id)?.display_name || ''}
              profiles={profiles}
              onClose={() => setShowAddModal(false)}
              onAdded={() => { fetchTasks(); setShowAddModal(false) }}
            />
          )}
          <div className="bg-white rounded-xl border border-line p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold text-gray-800 capitalize">
                {format(selectedDay, "EEEE d 'de' MMMM", { locale: es })}
              </h3>
              <button
                onClick={() => setShowAddModal(true)}
                className="flex items-center gap-1.5 text-sm bg-brand-600 hover:bg-brand-700 text-white px-3 py-1.5 rounded-lg font-medium transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Agregar tarea
              </button>
            </div>
            {selectedDayTasks.length === 0 ? (
              <p className="text-sm text-gray-400">No hay tareas pendientes para este día.</p>
            ) : (
              <div className="space-y-2">
                {selectedDayTasks.map((task) => {
                  const currentProfile = profiles.find(p => p.id === user?.id)
                  const isOwn = task.assigned_to === currentProfile?.display_name
                  const assignedToMe = isOwn && task.created_by && task.created_by !== task.assigned_to
                  const assignedByMe = task.created_by === currentProfile?.display_name && !isOwn
                  return (
                    <div key={task.id} className={`flex items-start gap-3 p-2 rounded-lg group ${DETAIL_STYLES[task.status] || DETAIL_STYLES['Por hacer']}`}>
                      <div className={`w-2 h-2 rounded-full mt-1.5 flex-shrink-0 ${STATUS_COLORS[task.status]}`} />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-medium text-gray-800">{task.title}</p>
                          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
                            <button
                              onClick={() => handleMoveTaskWeek(task, -1)}
                              title="Semana anterior"
                              className="text-gray-400 hover:text-brand-500"
                            >
                              <ChevronLeft className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleMoveTaskWeek(task, 1)}
                              title="Semana siguiente"
                              className="text-gray-400 hover:text-brand-500"
                            >
                              <ChevronRight className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => setEditingTask(task)}
                              title="Editar"
                              className="text-gray-400 hover:text-brand-500"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteTask(task.id)}
                              title="Eliminar"
                              className="text-gray-400 hover:text-red-400"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                        {task.description && <p className="text-xs text-gray-500 mt-0.5">{task.description}</p>}
                        <div className="flex items-center gap-2 mt-1 flex-wrap">
                          {task.assigned_to && (
                            <span className={`text-xs font-medium ${isOwn ? 'text-brand-600' : 'text-gray-500'}`}>
                              {task.assigned_to}
                            </span>
                          )}
                          {assignedToMe && (
                            <span className="text-xs bg-orange-50 text-orange-600 border border-orange-200 px-1.5 py-0.5 rounded-full font-medium">
                              ← de {task.created_by}
                            </span>
                          )}
                          {assignedByMe && (
                            <span className="text-xs bg-brand-50 text-brand-500 border border-brand-200 px-1.5 py-0.5 rounded-full font-medium">
                              → vos
                            </span>
                          )}
                        </div>
                      </div>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium flex-shrink-0 ${STATUS_TEXT[task.status]}`}>
                        {task.status}
                      </span>
                    </div>
                  )
                })}
              </div>
            )}
            {selectedDayTurnos.length > 0 && (
              <div className="mt-4 pt-3 border-t border-line space-y-2">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Reuniones pedidas</p>
                {selectedDayTurnos.map((t) => <TurnoItem key={t.id} turno={t} compact />)}
              </div>
            )}
          </div>
        </>
      )}
        <TurnosPanel />
      </aside>

      {editingTask && (
        <EditTaskModal
          task={editingTask}
          profiles={profiles}
          onClose={() => setEditingTask(null)}
          onSaved={(updated) => {
            setTasks((prev) => prev.map((t) => t.id === updated.id ? updated : t))
            setEditingTask(null)
          }}
        />
      )}
    </div>
  )
}
