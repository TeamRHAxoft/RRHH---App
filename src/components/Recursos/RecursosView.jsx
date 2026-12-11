import { useState, useEffect, useRef, useMemo } from 'react'
import { supabase } from '../../lib/supabase'
import { format, parseISO } from 'date-fns'
import { es } from 'date-fns/locale'
import {
  Upload, Download, Trash2, X, Search, FileText, FileSpreadsheet,
  FileImage, File as FileIcon, Presentation, FolderOpen,
} from 'lucide-react'

const BUCKET = 'recursos'
const MAX_MB = 50
const CATEGORIAS = ['Plantillas', 'Políticas', 'Formularios', 'Presentaciones', 'Capacitación', 'Otros']

function fileIcon(name = '') {
  const ext = name.split('.').pop().toLowerCase()
  if (['xls', 'xlsx', 'csv'].includes(ext)) return { Icon: FileSpreadsheet, tone: 'bg-green-50 text-green-600' }
  if (['ppt', 'pptx'].includes(ext)) return { Icon: Presentation, tone: 'bg-orange-50 text-orange-600' }
  if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'].includes(ext)) return { Icon: FileImage, tone: 'bg-purple-50 text-purple-600' }
  if (['pdf', 'doc', 'docx', 'txt'].includes(ext)) return { Icon: FileText, tone: 'bg-brand-50 text-brand-600' }
  return { Icon: FileIcon, tone: 'bg-gray-100 text-gray-500' }
}

function formatSize(bytes) {
  if (!bytes) return ''
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

// Nombre seguro para guardar el archivo (sin tildes ni caracteres raros)
function safeName(name) {
  return name.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9._-]+/g, '_')
}

function UploadPanel({ currentUser, onClose, onUploaded }) {
  const [form, setForm] = useState({ titulo: '', descripcion: '', categoria: 'Plantillas' })
  const [file, setFile] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const titleRef = useRef(null)

  useEffect(() => { titleRef.current?.focus() }, [])

  const pickFile = (f) => {
    setError('')
    if (!f) return
    if (f.size > MAX_MB * 1024 * 1024) { setError(`El archivo supera los ${MAX_MB} MB.`); return }
    setFile(f)
    if (!form.titulo) setForm((prev) => ({ ...prev, titulo: f.name.replace(/\.[^.]+$/, '') }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!file) { setError('Elegí un archivo.'); return }
    setLoading(true)
    setError('')
    const path = `${crypto.randomUUID()}/${safeName(file.name)}`
    const { error: upErr } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type || undefined })
    if (upErr) { setLoading(false); setError(`No se pudo subir el archivo: ${upErr.message}`); return }
    const { error: dbErr } = await supabase.from('recursos').insert([{
      titulo: form.titulo.trim(),
      descripcion: form.descripcion.trim() || null,
      categoria: form.categoria,
      file_path: path,
      file_name: file.name,
      file_size: file.size,
      mime_type: file.type || null,
      created_by: currentUser || null,
    }])
    if (dbErr) {
      await supabase.storage.from(BUCKET).remove([path])
      setLoading(false)
      setError(`No se pudo guardar: ${dbErr.message}`)
      return
    }
    setLoading(false)
    onUploaded()
  }

  const input = 'w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400 bg-white'

  return (
    <div className="bg-white rounded-xl border border-line border-t-4 border-t-brand-500">
      <div className="flex items-center justify-between px-4 py-3 border-b border-line">
        <h3 className="font-semibold text-gray-800">Subir archivo</h3>
        <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
      </div>
      <form onSubmit={handleSubmit} className="p-4 space-y-3">
        <label
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => { e.preventDefault(); pickFile(e.dataTransfer.files?.[0]) }}
          className="flex flex-col items-center justify-center gap-1 border-2 border-dashed border-brand-200 rounded-lg p-4 text-center cursor-pointer hover:bg-brand-50 transition-colors"
        >
          <Upload className="w-5 h-5 text-brand-500" />
          {file ? (
            <span className="text-sm font-medium text-gray-800 break-all">{file.name} <span className="text-gray-400 font-normal">· {formatSize(file.size)}</span></span>
          ) : (
            <span className="text-sm text-gray-500">Arrastrá un archivo o <span className="text-brand-600 font-medium">elegilo</span></span>
          )}
          <span className="text-xs text-gray-400">Máximo {MAX_MB} MB</span>
          <input type="file" className="hidden" onChange={(e) => pickFile(e.target.files?.[0])} />
        </label>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Título *</label>
          <input ref={titleRef} required value={form.titulo} onChange={(e) => setForm({ ...form, titulo: e.target.value })} className={input} placeholder="Ej: Plantilla de descripción de puesto" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Categoría</label>
          <select value={form.categoria} onChange={(e) => setForm({ ...form, categoria: e.target.value })} className={input}>
            {CATEGORIAS.map((c) => <option key={c}>{c}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Descripción</label>
          <textarea rows={2} value={form.descripcion} onChange={(e) => setForm({ ...form, descripcion: e.target.value })} className={`${input} resize-none`} placeholder="¿Para qué sirve? (opcional)" />
        </div>
        {error && <p className="text-red-500 text-xs">{error}</p>}
        <div className="flex gap-3 pt-1">
          <button type="button" onClick={onClose} className="flex-1 border border-gray-300 text-gray-700 rounded-lg py-2 text-sm hover:bg-gray-50">Cancelar</button>
          <button type="submit" disabled={loading} className="flex-1 bg-brand-600 hover:bg-brand-700 text-white rounded-lg py-2 text-sm font-medium disabled:opacity-50">
            {loading ? 'Subiendo...' : 'Subir'}
          </button>
        </div>
      </form>
    </div>
  )
}

export default function RecursosView({ user }) {
  const [recursos, setRecursos] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [showUpload, setShowUpload] = useState(false)
  const [categoria, setCategoria] = useState('Todas')
  const [query, setQuery] = useState('')
  const [currentUser, setCurrentUser] = useState('')

  const fetchRecursos = () =>
    supabase.from('recursos').select('*').order('created_at', { ascending: false })
      .then(({ data, error }) => {
        setLoadError(error ? error.message : '')
        setRecursos(data || [])
        setLoading(false)
      })

  useEffect(() => {
    supabase.from('recursos').select('*').order('created_at', { ascending: false })
      .then(({ data, error }) => {
        setLoadError(error ? error.message : '')
        setRecursos(data || [])
        setLoading(false)
      })
    if (user) {
      supabase.from('profiles').select('display_name').eq('id', user.id).single()
        .then(({ data }) => setCurrentUser(data?.display_name || user.email))
    }
    const channel = supabase
      .channel('recursos')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'recursos' }, () => fetchRecursos())
      .subscribe()
    return () => supabase.removeChannel(channel)
  }, [user])

  const visibles = useMemo(() => {
    const q = query.trim().toLowerCase()
    return recursos.filter((r) =>
      (categoria === 'Todas' || r.categoria === categoria) &&
      (!q || [r.titulo, r.descripcion, r.file_name].some((t) => t?.toLowerCase().includes(q)))
    )
  }, [recursos, categoria, query])

  const conteo = useMemo(() => {
    const c = { Todas: recursos.length }
    recursos.forEach((r) => { c[r.categoria] = (c[r.categoria] || 0) + 1 })
    return c
  }, [recursos])

  const handleDownload = async (r) => {
    const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(r.file_path, 60, { download: r.file_name })
    if (error) { alert(`No se pudo descargar: ${error.message}`); return }
    window.location.href = data.signedUrl
  }

  const handleDelete = async (r) => {
    if (!confirm(`¿Eliminar "${r.titulo}"? El archivo se borra para todo el equipo.`)) return
    setRecursos((prev) => prev.filter((x) => x.id !== r.id))
    await supabase.storage.from(BUCKET).remove([r.file_path])
    await supabase.from('recursos').delete().eq('id', r.id)
  }

  return (
    <div className="p-4 lg:p-6 flex flex-col xl:flex-row gap-6 items-start">
      <div className="flex-1 min-w-0 w-full">
        <div className="flex flex-wrap items-end justify-between gap-3 pb-3 border-b-2 border-brand-500">
          <div>
            <h2 className="text-2xl font-semibold text-brand-500">Recursos</h2>
            <p className="text-sm text-ink-2 mt-1">Archivos del equipo de RRHH: plantillas, políticas, formularios y más.</p>
          </div>
          {!showUpload && (
            <button onClick={() => setShowUpload(true)} className="flex items-center gap-1.5 text-sm bg-brand-600 hover:bg-brand-700 text-white px-4 py-2 rounded-lg font-medium transition-colors">
              <Upload className="w-4 h-4" />
              Subir archivo
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 mt-4">
          {['Todas', ...CATEGORIAS].map((c) => (
            <button
              key={c}
              onClick={() => setCategoria(c)}
              className={`text-xs px-3 py-1.5 rounded-full border transition-colors ${
                categoria === c ? 'bg-brand-500 border-brand-500 text-white font-semibold' : 'bg-white border-line text-ink-2 hover:border-brand-300'
              }`}
            >
              {c}{conteo[c] ? ` · ${conteo[c]}` : ''}
            </button>
          ))}
          <div className="relative ml-auto w-full sm:w-64">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar..." className="w-full border border-line rounded-lg pl-9 pr-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand-400" />
          </div>
        </div>

        {loading ? (
          <div className="h-40 flex items-center justify-center text-gray-400 text-sm">Cargando...</div>
        ) : loadError ? (
          <div className="mt-6 bg-amber-50 border border-amber-200 text-amber-800 rounded-xl p-4 text-sm">
            Todavía no está preparada la base de datos para Recursos. ({loadError})
          </div>
        ) : visibles.length === 0 ? (
          <div className="mt-6 bg-white border border-line rounded-xl p-10 flex flex-col items-center text-center gap-2">
            <FolderOpen className="w-8 h-8 text-brand-300" />
            <p className="text-sm text-ink-2">
              {recursos.length === 0 ? 'Todavía no hay archivos. ¡Subí el primero!' : 'No hay archivos que coincidan con la búsqueda.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-4 mt-4">
            {visibles.map((r) => {
              const { Icon, tone } = fileIcon(r.file_name)
              return (
                <div key={r.id} className="bg-white rounded-xl border border-line border-t-4 border-t-brand-500 p-4 flex flex-col gap-3 group">
                  <div className="flex items-start gap-3">
                    <div className={`p-2.5 rounded-lg ${tone}`}><Icon className="w-5 h-5" /></div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-gray-800 leading-snug">{r.titulo}</p>
                      <p className="text-xs text-ink-3 truncate" title={r.file_name}>{r.file_name}{r.file_size ? ` · ${formatSize(r.file_size)}` : ''}</p>
                    </div>
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-brand-50 text-brand-700 border border-brand-100 shrink-0">{r.categoria}</span>
                  </div>
                  {r.descripcion && <p className="text-sm text-ink-2">{r.descripcion}</p>}
                  <div className="flex items-center justify-between mt-auto pt-2 border-t border-line">
                    <span className="text-xs text-ink-3">
                      {r.created_by ? `${r.created_by} · ` : ''}{format(parseISO(r.created_at), "d MMM yyyy", { locale: es })}
                    </span>
                    <div className="flex items-center gap-1">
                      <button onClick={() => handleDelete(r)} title="Eliminar" className="p-1.5 rounded-md text-gray-300 hover:text-red-500 hover:bg-red-50 opacity-0 group-hover:opacity-100 transition-opacity">
                        <Trash2 className="w-4 h-4" />
                      </button>
                      <button onClick={() => handleDownload(r)} className="flex items-center gap-1.5 text-sm text-brand-600 hover:text-white hover:bg-brand-600 border border-brand-200 px-3 py-1 rounded-lg font-medium transition-colors">
                        <Download className="w-4 h-4" />
                        Descargar
                      </button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {showUpload && (
        <aside className="w-full xl:w-96 shrink-0 xl:sticky xl:top-4">
          <UploadPanel
            currentUser={currentUser}
            onClose={() => setShowUpload(false)}
            onUploaded={() => { setShowUpload(false); fetchRecursos() }}
          />
        </aside>
      )}
    </div>
  )
}
