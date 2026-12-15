import { useState, useEffect, useRef, useMemo } from 'react'
import { supabase } from '../../lib/supabase'
import { format, parseISO } from 'date-fns'
import { es } from 'date-fns/locale'
import { Plus, Upload, Download, Trash2, X, Search, CheckCircle2, Circle, Pencil, ShieldCheck } from 'lucide-react'
import { fileIcon, formatSize, safeName } from '../../lib/files'
import ExportButtons from '../common/ExportButtons'

const BUCKET = 'iso'
const MAX_MB = 50
const currentYear = new Date().getFullYear()
const YEARS = Array.from({ length: 5 }, (_, i) => currentYear + 1 - i)
const CATEGORIAS_SUGERIDAS = ['Procedimientos', 'Formularios', 'Registros', 'Planes', 'Indicadores', 'General']

function ItemPanel({ item, year, categorias, onClose, onSaved }) {
  const [form, setForm] = useState({
    titulo: item?.titulo || '',
    codigo: item?.codigo || '',
    categoria: item?.categoria || 'General',
    descripcion: item?.descripcion || '',
    desde_year: item?.desde_year || year,
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const ref = useRef(null)
  useEffect(() => { ref.current?.focus() }, [])

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const input = 'w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400 bg-white'

  const submit = async (e) => {
    e.preventDefault()
    setLoading(true)
    const payload = {
      titulo: form.titulo.trim(),
      codigo: form.codigo.trim() || null,
      categoria: form.categoria.trim() || 'General',
      descripcion: form.descripcion.trim() || null,
      desde_year: Number(form.desde_year),
    }
    const { error: err } = item
      ? await supabase.from('iso_items').update({ ...payload, updated_at: new Date() }).eq('id', item.id)
      : await supabase.from('iso_items').insert([payload])
    setLoading(false)
    if (err) { setError(err.message); return }
    onSaved()
  }

  return (
    <div className="bg-white rounded-xl border border-line border-t-4 border-t-brand-500">
      <div className="flex items-center justify-between px-4 py-3 border-b border-line">
        <h3 className="font-semibold text-gray-800">{item ? 'Editar documento' : 'Nuevo documento del checklist'}</h3>
        <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
      </div>
      <form onSubmit={submit} className="p-4 space-y-3">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Documento *</label>
          <input ref={ref} required maxLength={200} value={form.titulo} onChange={set('titulo')} className={input} placeholder="Ej: Plan de capacitación anual" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Código</label>
            <input maxLength={40} value={form.codigo} onChange={set('codigo')} className={input} placeholder="Ej: F-RHU 45" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Se pide desde</label>
            <select value={form.desde_year} onChange={set('desde_year')} className={input}>
              {[...YEARS].reverse().map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
          </div>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Categoría</label>
          <input list="iso-categorias" maxLength={60} value={form.categoria} onChange={set('categoria')} className={input} />
          <datalist id="iso-categorias">
            {categorias.map((c) => <option key={c} value={c} />)}
          </datalist>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Descripción</label>
          <textarea rows={2} maxLength={1000} value={form.descripcion} onChange={set('descripcion')} className={`${input} resize-none`} placeholder="Qué tiene que tener, quién lo aprueba, etc." />
        </div>
        {error && <p className="text-red-500 text-xs">{error}</p>}
        <div className="flex gap-3 pt-1">
          <button type="button" onClick={onClose} className="flex-1 border border-gray-300 text-gray-700 rounded-lg py-2 text-sm hover:bg-gray-50">Cancelar</button>
          <button type="submit" disabled={loading} className="flex-1 bg-brand-600 hover:bg-brand-700 text-white rounded-lg py-2 text-sm font-medium disabled:opacity-50">
            {loading ? 'Guardando...' : item ? 'Guardar' : 'Agregar'}
          </button>
        </div>
      </form>
    </div>
  )
}

function ItemRow({ item, archivos, year, autor, onChanged, onEdit, onRemove }) {
  const [subiendo, setSubiendo] = useState(false)
  const [arrastrando, setArrastrando] = useState(false)
  const fileRef = useRef(null)
  const completo = archivos.length > 0

  const subir = async (files) => {
    const lista = [...files]
    if (!lista.length) return
    const grande = lista.find((f) => f.size > MAX_MB * 1024 * 1024)
    if (grande) { alert(`"${grande.name}" supera los ${MAX_MB} MB.`); return }
    setSubiendo(true)
    for (const file of lista) {
      const path = `${item.id}/${year}/${crypto.randomUUID()}/${safeName(file.name)}`
      const { error: upErr } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type || undefined })
      if (upErr) { alert(`No se pudo subir "${file.name}": ${upErr.message}`); continue }
      const { error: dbErr } = await supabase.from('iso_archivos').insert([{
        item_id: item.id, year, file_path: path, file_name: file.name,
        file_size: file.size, mime_type: file.type || null, subido_por: autor,
      }])
      if (dbErr) {
        await supabase.storage.from(BUCKET).remove([path])
        alert(`No se pudo registrar "${file.name}": ${dbErr.message}`)
      }
    }
    setSubiendo(false)
    if (fileRef.current) fileRef.current.value = ''
    onChanged()
  }

  const descargar = async (a) => {
    const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(a.file_path, 60, { download: a.file_name })
    if (error) { alert(`No se pudo descargar: ${error.message}`); return }
    window.location.assign(data.signedUrl)
  }

  const borrar = async (a) => {
    if (!confirm(`¿Borrar "${a.file_name}"? No se puede deshacer.`)) return
    await supabase.storage.from(BUCKET).remove([a.file_path])
    await supabase.from('iso_archivos').delete().eq('id', a.id)
    onChanged()
  }

  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setArrastrando(true) }}
      onDragLeave={() => setArrastrando(false)}
      onDrop={(e) => { e.preventDefault(); setArrastrando(false); subir(e.dataTransfer.files) }}
      className={`flex gap-3 px-4 py-3 border-b border-line last:border-b-0 group transition-colors ${arrastrando ? 'bg-brand-50 ring-2 ring-inset ring-brand-300' : ''}`}
    >
      {completo
        ? <CheckCircle2 className="w-5 h-5 text-green-500 shrink-0 mt-0.5" />
        : <Circle className="w-5 h-5 text-gray-300 shrink-0 mt-0.5" />}
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className={`text-sm font-semibold ${completo ? 'text-gray-800' : 'text-gray-700'}`}>
              {item.codigo && <span className="text-xs font-medium text-brand-700 bg-brand-50 border border-brand-200 rounded px-1.5 py-0.5 mr-2">{item.codigo}</span>}
              {item.titulo}
            </p>
            {item.descripcion && <p className="text-xs text-gray-500 mt-0.5">{item.descripcion}</p>}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button onClick={onEdit} title="Editar" className="text-gray-300 hover:text-brand-600 opacity-0 group-hover:opacity-100"><Pencil className="w-4 h-4" /></button>
            <button onClick={onRemove} title="Quitar del checklist" className="text-gray-300 hover:text-red-500 opacity-0 group-hover:opacity-100"><Trash2 className="w-4 h-4" /></button>
            <input ref={fileRef} type="file" multiple className="hidden" onChange={(e) => subir(e.target.files)} />
            <button
              onClick={() => fileRef.current?.click()}
              disabled={subiendo}
              className={`flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg transition-colors disabled:opacity-50 ${
                completo ? 'border border-line text-gray-600 hover:border-brand-300 hover:text-brand-600' : 'bg-brand-600 hover:bg-brand-700 text-white'
              }`}
            >
              <Upload className="w-3.5 h-3.5" /> {subiendo ? 'Subiendo...' : completo ? 'Agregar' : 'Subir archivo'}
            </button>
          </div>
        </div>

        {archivos.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-2">
            {archivos.map((a) => {
              const { Icon, tone } = fileIcon(a.file_name)
              return (
                <div key={a.id} className="flex items-center gap-2 border border-line rounded-lg pl-1.5 pr-2 py-1 bg-white max-w-full">
                  <span className={`w-6 h-6 rounded flex items-center justify-center shrink-0 ${tone}`}><Icon className="w-3.5 h-3.5" /></span>
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-gray-700 truncate max-w-56" title={a.file_name}>{a.file_name}</p>
                    <p className="text-[11px] text-gray-400">
                      {format(parseISO(a.created_at), 'd MMM yyyy', { locale: es })}
                      {a.subido_por ? ` · ${a.subido_por}` : ''}{a.file_size ? ` · ${formatSize(a.file_size)}` : ''}
                    </p>
                  </div>
                  <button onClick={() => descargar(a)} title="Descargar" className="text-gray-400 hover:text-brand-600"><Download className="w-3.5 h-3.5" /></button>
                  <button onClick={() => borrar(a)} title="Borrar archivo" className="text-gray-300 hover:text-red-500"><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

export default function IsoView({ user }) {
  const [year, setYear] = useState(currentYear)
  const [items, setItems] = useState([])
  const [archivos, setArchivos] = useState([])
  const [loading, setLoading] = useState(true)
  const [faltaBase, setFaltaBase] = useState(false)
  const [filtro, setFiltro] = useState('todos')
  const [busqueda, setBusqueda] = useState('')
  const [panel, setPanel] = useState(null) // null | { item }
  const [autor, setAutor] = useState('')
  const [recarga, setRecarga] = useState(0)

  useEffect(() => {
    if (!user) return
    supabase.from('profiles').select('display_name').eq('id', user.id).maybeSingle()
      .then(({ data }) => setAutor(data?.display_name || user.email))
  }, [user])

  useEffect(() => {
    let vivo = true
    Promise.all([
      supabase.from('iso_items').select('*')
        .lte('desde_year', year)
        .or(`hasta_year.is.null,hasta_year.gte.${year}`)
        .order('categoria').order('orden').order('created_at'),
      supabase.from('iso_archivos').select('*').eq('year', year).order('created_at'),
    ]).then(([it, ar]) => {
      if (!vivo) return
      setFaltaBase(!!it.error)
      setItems(it.data || [])
      setArchivos(ar.data || [])
      setLoading(false)
    })
    return () => { vivo = false }
  }, [year, recarga])

  const recargar = () => setRecarga((n) => n + 1)

  const archivosDe = useMemo(() => {
    const m = {}
    archivos.forEach((a) => { (m[a.item_id] = m[a.item_id] || []).push(a) })
    return m
  }, [archivos])

  const categorias = useMemo(
    () => [...new Set([...items.map((i) => i.categoria), ...CATEGORIAS_SUGERIDAS])],
    [items],
  )

  const completos = items.filter((i) => archivosDe[i.id]?.length).length
  const pct = items.length ? Math.round((completos / items.length) * 100) : 0

  const visibles = items.filter((i) => {
    const ok = !!archivosDe[i.id]?.length
    if (filtro === 'pendientes' && ok) return false
    if (filtro === 'completos' && !ok) return false
    const q = busqueda.trim().toLowerCase()
    if (q && !`${i.titulo} ${i.codigo || ''} ${i.descripcion || ''} ${i.categoria}`.toLowerCase().includes(q)) return false
    return true
  })

  const grupos = visibles.reduce((acc, i) => {
    (acc[i.categoria] = acc[i.categoria] || []).push(i)
    return acc
  }, {})

  const quitar = async (item) => {
    const tieneAnteriores = item.desde_year < year
    const msg = tieneAnteriores
      ? `¿Dejar de pedir "${item.titulo}" desde ${year}? En los años anteriores queda como estaba, con sus archivos.`
      : `¿Quitar "${item.titulo}" del checklist? También se borran sus archivos de ${year}.`
    if (!confirm(msg)) return
    if (tieneAnteriores) {
      await supabase.from('iso_items').update({ hasta_year: year - 1, updated_at: new Date() }).eq('id', item.id)
    } else {
      const paths = (archivosDe[item.id] || []).map((a) => a.file_path)
      if (paths.length) await supabase.storage.from(BUCKET).remove(paths)
      await supabase.from('iso_items').delete().eq('id', item.id)
    }
    recargar()
  }

  const exportar = () => ({
    fileName: `Checklist ISO ${year}`,
    title: `Checklist ISO ${year}`,
    subtitle: `${completos} de ${items.length} documentos subidos (${pct}%)`,
    sections: [{
      sheetName: 'Checklist ISO',
      columns: [
        { key: 'categoria', header: 'Categoría' },
        { key: 'codigo', header: 'Código' },
        { key: 'titulo', header: 'Documento' },
        { key: 'estado', header: 'Estado' },
        { key: 'archivos', header: 'Archivos' },
        { key: 'ultima', header: 'Última carga' },
      ],
      rows: items.map((i) => {
        const as = archivosDe[i.id] || []
        const ultimo = as[as.length - 1]
        return {
          ...i,
          estado: as.length ? 'Subido' : 'Pendiente',
          archivos: as.map((a) => a.file_name).join(', '),
          ultima: ultimo ? `${new Date(ultimo.created_at).toLocaleDateString('es-AR')}${ultimo.subido_por ? ` (${ultimo.subido_por})` : ''}` : '',
        }
      }),
    }],
  })

  return (
    <div className="p-6 flex flex-col xl:flex-row gap-4 items-start">
      <div className="flex-1 min-w-0 w-full space-y-4">
        <div className="flex items-end justify-between gap-3 flex-wrap">
          <div>
            <h2 className="text-xl font-bold text-brand-500">ISO</h2>
            <div className="h-0.5 w-16 bg-brand-500 mt-1" />
            <p className="text-sm text-gray-500 mt-2">Checklist de documentos que tienen que estar subidos cada año.</p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <ExportButtons disabled={loading || faltaBase} getExport={exportar} />
            <select value={year} onChange={(e) => { setLoading(true); setYear(Number(e.target.value)) }} className="border border-line rounded-lg px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-brand-400 bg-white">
              {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
            {!panel && (
              <button onClick={() => setPanel({ item: null })} className="flex items-center gap-2 bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium px-4 py-2 rounded-lg">
                <Plus className="w-4 h-4" /> Agregar documento
              </button>
            )}
          </div>
        </div>

        {faltaBase ? (
          <div className="bg-amber-50 border border-amber-200 text-amber-800 rounded-xl p-4 text-sm">
            Todavía no está preparada la base de datos para ISO (un paso único en Supabase).
          </div>
        ) : (
          <>
            <div className="bg-white rounded-xl border border-line border-t-4 border-t-brand-500 p-4 flex items-center gap-4 flex-wrap">
              <ShieldCheck className="w-8 h-8 text-brand-500 shrink-0" />
              <div className="flex-1 min-w-48">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-sm text-gray-600"><strong className="text-2xl text-gray-800">{completos}</strong> de {items.length} documentos subidos en {year}</p>
                  <span className="text-sm font-semibold text-brand-700">{pct}%</span>
                </div>
                <div className="h-2 bg-gray-100 rounded-full mt-2 overflow-hidden">
                  <div className={`h-full rounded-full transition-all ${pct === 100 ? 'bg-green-500' : 'bg-brand-500'}`} style={{ width: `${pct}%` }} />
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {[['todos', `Todos (${items.length})`], ['pendientes', `Pendientes (${items.length - completos})`], ['completos', `Subidos (${completos})`]].map(([id, label]) => (
                <button key={id} onClick={() => setFiltro(id)} className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${
                  filtro === id ? 'bg-brand-600 text-white' : 'bg-white border border-line text-gray-600 hover:border-brand-300 hover:text-brand-600'
                }`}>{label}</button>
              ))}
              <div className="relative ml-auto">
                <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar..." className="pl-9 pr-3 py-1.5 border border-line rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-400 bg-white w-56" />
              </div>
            </div>

            {loading ? (
              <div className="flex items-center justify-center h-40 text-gray-400">Cargando...</div>
            ) : items.length === 0 ? (
              <div className="bg-white rounded-xl border border-dashed border-line-strong p-10 text-center">
                <ShieldCheck className="w-10 h-10 text-gray-300 mx-auto" />
                <p className="text-gray-600 mt-2 font-medium">El checklist está vacío</p>
                <p className="text-sm text-gray-400">Tocá "Agregar documento" para sumar lo que tiene que estar subido.</p>
              </div>
            ) : visibles.length === 0 ? (
              <p className="text-sm text-gray-400 py-6 text-center">No hay documentos con ese filtro.</p>
            ) : (
              Object.entries(grupos).map(([cat, lista]) => {
                const hechos = lista.filter((i) => archivosDe[i.id]?.length).length
                return (
                  <div key={cat} className="bg-white rounded-xl border border-line overflow-hidden">
                    <div className="flex items-center justify-between px-4 py-2.5 bg-gray-50 border-b border-line">
                      <h3 className="text-sm font-semibold text-gray-700">{cat}</h3>
                      <span className="text-xs text-gray-500">{hechos}/{lista.length}</span>
                    </div>
                    {lista.map((i) => (
                      <ItemRow
                        key={i.id}
                        item={i}
                        archivos={archivosDe[i.id] || []}
                        year={year}
                        autor={autor}
                        onChanged={recargar}
                        onEdit={() => setPanel({ item: i })}
                        onRemove={() => quitar(i)}
                      />
                    ))}
                  </div>
                )
              })
            )}
            <p className="text-xs text-gray-400">Tip: podés arrastrar archivos directamente sobre un documento para subirlos.</p>
          </>
        )}
      </div>

      {panel && (
        <aside className="w-full xl:w-96 shrink-0 xl:sticky xl:top-4">
          <ItemPanel
            key={panel.item?.id || 'nuevo'}
            item={panel.item}
            year={year}
            categorias={categorias}
            onClose={() => setPanel(null)}
            onSaved={() => { setPanel(null); recargar() }}
          />
        </aside>
      )}
    </div>
  )
}
