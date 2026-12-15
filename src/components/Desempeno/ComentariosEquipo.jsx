import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabase'
import { format, parseISO } from 'date-fns'
import { es } from 'date-fns/locale'
import { Send, Trash2, Pencil } from 'lucide-react'

// Lista de comentarios de un equipo + caja para escribir uno nuevo.
export default function ComentariosEquipo({ evaluacionId, equipo, autor, userId, onCountChange }) {
  const [comentarios, setComentarios] = useState(null)
  const [texto, setTexto] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')
  const [editando, setEditando] = useState(null) // { id, texto }

  useEffect(() => {
    supabase.from('desempeno_comentarios').select('*').eq('evaluacion_id', evaluacionId).order('created_at')
      .then(({ data, error: err }) => {
        if (err) setError('Falta preparar la base de datos para los comentarios (un paso único en Supabase).')
        setComentarios(data || [])
      })
  }, [evaluacionId])

  const agregar = async (e) => {
    e.preventDefault()
    if (!texto.trim()) return
    setEnviando(true)
    const { data, error: err } = await supabase.from('desempeno_comentarios')
      .insert([{ evaluacion_id: evaluacionId, texto: texto.trim(), autor }])
      .select().single()
    setEnviando(false)
    if (err) { setError(`No se pudo guardar: ${err.message}`); return }
    const nuevos = [...comentarios, data]
    setComentarios(nuevos)
    onCountChange?.(nuevos.length)
    setTexto('')
    setError('')
  }

  const guardarEdicion = async () => {
    const nuevo = editando.texto.trim()
    if (!nuevo) return
    const { error: err } = await supabase.from('desempeno_comentarios')
      .update({ texto: nuevo, updated_at: new Date() }).eq('id', editando.id)
    if (err) { setError(`No se pudo guardar: ${err.message}`); return }
    setComentarios((cs) => cs.map((c) => c.id === editando.id ? { ...c, texto: nuevo, updated_at: new Date().toISOString() } : c))
    setEditando(null)
    setError('')
  }

  const borrar = async (id) => {
    if (!confirm('¿Borrar este comentario?')) return
    const { error: err } = await supabase.from('desempeno_comentarios').delete().eq('id', id)
    if (err) { setError(`No se pudo borrar: ${err.message}`); return }
    const nuevos = comentarios.filter((c) => c.id !== id)
    setComentarios(nuevos)
    onCountChange?.(nuevos.length)
  }

  return (
    <div className="bg-brand-50/60 border-l-4 border-brand-400 px-4 py-3 space-y-3">
      <p className="text-xs font-semibold text-brand-800">Comentarios sobre los feedbacks · {equipo}</p>

      {comentarios === null ? (
        <p className="text-xs text-gray-400">Cargando...</p>
      ) : comentarios.length === 0 ? (
        <p className="text-xs text-gray-400">Todavía no hay comentarios para este equipo.</p>
      ) : (
        <div className="space-y-2">
          {comentarios.map((c) => (
            <div key={c.id} className="bg-white border border-line rounded-lg px-3 py-2 group">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs text-gray-500">
                  <span className="font-semibold text-gray-700">{c.autor || 'Equipo RRHH'}</span>
                  {' · '}{format(parseISO(c.created_at), "d MMM yyyy, HH:mm", { locale: es })}
                  {c.updated_at && <span className="text-gray-400"> · editado</span>}
                </p>
                {c.created_by === userId && editando?.id !== c.id && (
                  <div className="flex items-center gap-2">
                    <button onClick={() => setEditando({ id: c.id, texto: c.texto })} title="Editar" className="flex items-center gap-1 text-xs text-gray-400 hover:text-brand-600">
                      <Pencil className="w-3.5 h-3.5" /> Editar
                    </button>
                    <button onClick={() => borrar(c.id)} title="Borrar" className="flex items-center gap-1 text-xs text-gray-400 hover:text-red-500">
                      <Trash2 className="w-3.5 h-3.5" /> Borrar
                    </button>
                  </div>
                )}
              </div>
              {editando?.id === c.id ? (
                <div className="mt-1.5 space-y-2">
                  <textarea
                    autoFocus
                    rows={3}
                    value={editando.texto}
                    onChange={(e) => setEditando({ ...editando, texto: e.target.value })}
                    className="w-full border border-line-strong rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400 resize-y"
                  />
                  <div className="flex gap-2">
                    <button onClick={guardarEdicion} disabled={!editando.texto.trim()} className="text-xs bg-brand-600 hover:bg-brand-700 text-white rounded-lg px-3 py-1.5 disabled:opacity-40">Guardar</button>
                    <button onClick={() => setEditando(null)} className="text-xs border border-line-strong text-gray-600 rounded-lg px-3 py-1.5 hover:bg-gray-50">Cancelar</button>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-gray-800 whitespace-pre-line mt-0.5">{c.texto}</p>
              )}
            </div>
          ))}
        </div>
      )}

      {error && <p className="text-xs text-amber-700">{error}</p>}

      <form onSubmit={agregar} className="flex items-end gap-2">
        <textarea
          rows={2}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) agregar(e) }}
          placeholder="Escribí un comentario sobre el feedback de este equipo..."
          className="flex-1 border border-line-strong rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400 bg-white resize-y"
        />
        <button type="submit" disabled={enviando || !texto.trim()} className="flex items-center gap-1.5 bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium px-3 py-2 rounded-lg disabled:opacity-40">
          <Send className="w-4 h-4" /> {enviando ? 'Guardando...' : 'Comentar'}
        </button>
      </form>
    </div>
  )
}
