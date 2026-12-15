import { useState, useEffect, useRef, useMemo } from 'react'
import { supabase } from '../../lib/supabase'
import { Plus, Paperclip, Download, Trash2, X, Search, ShieldCheck, Folder } from 'lucide-react'
import { fileIcon, formatSize, safeName } from '../../lib/files'
import ExportButtons from '../common/ExportButtons'

const BUCKET = 'iso'
const MAX_MB = 50
const ESTADOS = ['Pendiente', 'Subido']
const currentYear = new Date().getFullYear()
const YEARS = Array.from({ length: 5 }, (_, i) => currentYear + 1 - i)

const celda = 'w-full bg-transparent border border-transparent rounded-md px-2 py-1.5 text-sm focus:outline-none focus:border-brand-300 focus:bg-white hover:border-gray-200'

// Texto que se guarda al salir del campo (o con Enter)
function CampoTexto({ value, placeholder, maxLength, onSave, className = '' }) {
  const [texto, setTexto] = useState(value || '')
  const [antes, setAntes] = useState(value)
  if (value !== antes) { setAntes(value); setTexto(value || '') }
  const guardar = () => {
    const limpio = texto.trim()
    if (limpio !== (value || '')) onSave(limpio)
  }
  return (
    <input
      value={texto}
      maxLength={maxLength}
      placeholder={placeholder}
      onChange={(e) => setTexto(e.target.value)}
      onBlur={guardar}
      onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') { setTexto(value || ''); e.currentTarget.blur() } }}
      className={`${celda} ${className}`}
    />
  )
}

function Fila({ item, estado, archivos, year, autor, onChanged, onRemove }) {
  const [subiendo, setSubiendo] = useState(false)
  const fileRef = useRef(null)
  const subido = estado === 'Subido'

  const actualizarItem = async (cambios) => {
    const { error } = await supabase.from('iso_items').update({ ...cambios, updated_at: new Date() }).eq('id', item.id)
    if (error) alert(`No se pudo guardar: ${error.message}`)
    onChanged()
  }

  const cambiarEstado = async (nuevo) => {
    const { error } = await supabase.from('iso_estados').upsert({
      item_id: item.id, year, estado: nuevo, actualizado_por: autor, updated_at: new Date(),
    })
    if (error) alert(`No se pudo cambiar el estado: ${error.message}`)
    onChanged()
  }

  const subir = async (files) => {
    const lista = [...files]
    if (!lista.length) return
    const grande = lista.find((f) => f.size > MAX_MB * 1024 * 1024)
    if (grande) { alert(`"${grande.name}" supera los ${MAX_MB} MB.`); return }
    setSubiendo(true)
    let alguno = false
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
      } else alguno = true
    }
    setSubiendo(false)
    if (fileRef.current) fileRef.current.value = ''
    if (alguno && !subido) await cambiarEstado('Subido')
    else onChanged()
  }

  const descargar = async (a) => {
    const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(a.file_path, 60, { download: a.file_name })
    if (error) { alert(`No se pudo descargar: ${error.message}`); return }
    window.location.assign(data.signedUrl)
  }

  const borrarArchivo = async (a) => {
    if (!confirm(`¿Borrar el adjunto "${a.file_name}"? No se puede deshacer.`)) return
    await supabase.storage.from(BUCKET).remove([a.file_path])
    await supabase.from('iso_archivos').delete().eq('id', a.id)
    onChanged()
  }

  return (
    <tr className="border-b border-line last:border-b-0 align-top group hover:bg-gray-50/60">
      <td className="px-2 py-1.5">
        <CampoTexto value={item.titulo} maxLength={200} placeholder="Título del documento" className="font-medium text-gray-800"
          onSave={(t) => (t ? actualizarItem({ titulo: t }) : onChanged())} />
      </td>
      <td className="px-2 py-1.5">
        <div className="flex items-center">
          <Folder className="w-4 h-4 text-amber-400 shrink-0 ml-1" />
          <CampoTexto value={item.carpeta} maxLength={500} placeholder="Ej: Drive > RRHH > ISO > 2026" className="text-gray-600"
            onSave={(t) => actualizarItem({ carpeta: t || null })} />
        </div>
      </td>
      <td className="px-2 py-1.5">
        <select
          value={estado}
          onChange={(e) => cambiarEstado(e.target.value)}
          className={`text-xs font-semibold rounded-full px-3 py-1.5 border focus:outline-none focus:ring-2 focus:ring-brand-300 cursor-pointer ${
            subido ? 'bg-green-50 text-green-700 border-green-200' : 'bg-amber-50 text-amber-700 border-amber-200'
          }`}
        >
          {ESTADOS.map((e) => <option key={e} value={e}>{e}</option>)}
        </select>
      </td>
      <td className="px-2 py-1.5">
        <div className="flex flex-col gap-1">
          {archivos.map((a) => {
            const { Icon, tone } = fileIcon(a.file_name)
            return (
              <div key={a.id} className="flex items-center gap-1.5 min-w-0">
                <span className={`w-5 h-5 rounded flex items-center justify-center shrink-0 ${tone}`}><Icon className="w-3 h-3" /></span>
                <button onClick={() => descargar(a)} className="text-xs text-gray-700 hover:text-brand-600 hover:underline truncate max-w-40 text-left"
                  title={`${a.file_name}${a.subido_por ? ` · ${a.subido_por}` : ''}${a.file_size ? ` · ${formatSize(a.file_size)}` : ''}`}>
                  {a.file_name}
                </button>
                <button onClick={() => descargar(a)} title="Descargar" className="text-gray-400 hover:text-brand-600"><Download className="w-3.5 h-3.5" /></button>
                <button onClick={() => borrarArchivo(a)} title="Borrar adjunto" className="text-gray-300 hover:text-red-500"><X className="w-3.5 h-3.5" /></button>
              </div>
            )
          })}
          <input ref={fileRef} type="file" multiple className="hidden" onChange={(e) => subir(e.target.files)} />
          <button onClick={() => fileRef.current?.click()} disabled={subiendo}
            className="flex items-center gap-1 text-xs text-gray-400 hover:text-brand-600 disabled:opacity-50 py-1">
            <Paperclip className="w-3.5 h-3.5" /> {subiendo ? 'Subiendo...' : 'Adjuntar (opcional)'}
          </button>
        </div>
      </td>
      <td className="px-2 py-1.5 text-right">
        <button onClick={onRemove} title="Quitar de la lista" className="text-gray-300 hover:text-red-500 opacity-0 group-hover:opacity-100 p-1.5">
          <Trash2 className="w-4 h-4" />
        </button>
      </td>
    </tr>
  )
}

function FilaNueva({ year, onAdded }) {
  const [titulo, setTitulo] = useState('')
  const [carpeta, setCarpeta] = useState('')
  const [guardando, setGuardando] = useState(false)
  const ref = useRef(null)

  const agregar = async (e) => {
    e?.preventDefault()
    if (!titulo.trim()) { ref.current?.focus(); return }
    setGuardando(true)
    const { error } = await supabase.from('iso_items').insert([{ titulo: titulo.trim(), carpeta: carpeta.trim() || null, desde_year: year }])
    setGuardando(false)
    if (error) { alert(`No se pudo agregar: ${error.message}`); return }
    setTitulo(''); setCarpeta('')
    onAdded()
    ref.current?.focus()
  }

  const enter = (e) => { if (e.key === 'Enter') agregar(e) }
  const input = 'w-full border border-dashed border-gray-300 rounded-md px-2 py-1.5 text-sm focus:outline-none focus:border-brand-400 focus:border-solid bg-white'

  return (
    <tr className="bg-brand-50/40 border-t border-line">
      <td className="px-2 py-2"><input ref={ref} value={titulo} onChange={(e) => setTitulo(e.target.value)} onKeyDown={enter} maxLength={200} placeholder="Escribí el título del documento..." className={input} /></td>
      <td className="px-2 py-2"><input value={carpeta} onChange={(e) => setCarpeta(e.target.value)} onKeyDown={enter} maxLength={500} placeholder="¿En qué carpeta está?" className={input} /></td>
      <td className="px-2 py-2" colSpan={3}>
        <button onClick={agregar} disabled={guardando} className="flex items-center gap-1.5 bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium px-3 py-1.5 rounded-lg disabled:opacity-50">
          <Plus className="w-4 h-4" /> {guardando ? 'Agregando...' : 'Agregar'}
        </button>
      </td>
    </tr>
  )
}

export default function IsoView({ user }) {
  const [year, setYear] = useState(currentYear)
  const [items, setItems] = useState([])
  const [estados, setEstados] = useState([])
  const [archivos, setArchivos] = useState([])
  const [loading, setLoading] = useState(true)
  const [faltaBase, setFaltaBase] = useState(false)
  const [filtro, setFiltro] = useState('todos')
  const [busqueda, setBusqueda] = useState('')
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
        .order('orden').order('created_at'),
      supabase.from('iso_estados').select('*').eq('year', year),
      supabase.from('iso_archivos').select('*').eq('year', year).order('created_at'),
    ]).then(([it, es, ar]) => {
      if (!vivo) return
      setFaltaBase(!!(it.error || es.error))
      setItems(it.data || [])
      setEstados(es.data || [])
      setArchivos(ar.data || [])
      setLoading(false)
    })
    return () => { vivo = false }
  }, [year, recarga])

  const recargar = () => setRecarga((n) => n + 1)

  const estadoDe = useMemo(() => Object.fromEntries(estados.map((e) => [e.item_id, e.estado])), [estados])
  const archivosDe = useMemo(() => {
    const m = {}
    archivos.forEach((a) => { (m[a.item_id] = m[a.item_id] || []).push(a) })
    return m
  }, [archivos])

  const est = (i) => estadoDe[i.id] || 'Pendiente'
  const subidos = items.filter((i) => est(i) === 'Subido').length
  const pct = items.length ? Math.round((subidos / items.length) * 100) : 0

  const visibles = items.filter((i) => {
    if (filtro === 'pendientes' && est(i) !== 'Pendiente') return false
    if (filtro === 'subidos' && est(i) !== 'Subido') return false
    const q = busqueda.trim().toLowerCase()
    if (q && !`${i.titulo} ${i.carpeta || ''}`.toLowerCase().includes(q)) return false
    return true
  })

  const quitar = async (item) => {
    const anteriores = item.desde_year < year
    const msg = anteriores
      ? `¿Dejar de pedir "${item.titulo}" desde ${year}? En los años anteriores queda como estaba.`
      : `¿Quitar "${item.titulo}" de la lista? Si tiene adjuntos de ${year}, también se borran.`
    if (!confirm(msg)) return
    if (anteriores) {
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
    subtitle: `${subidos} de ${items.length} documentos subidos (${pct}%)`,
    sections: [{
      sheetName: 'Checklist ISO',
      columns: [
        { key: 'titulo', header: 'Documento' },
        { key: 'carpeta', header: 'Carpeta' },
        { key: 'estado', header: 'Estado' },
        { key: 'adjuntos', header: 'Adjuntos' },
      ],
      rows: items.map((i) => ({
        titulo: i.titulo,
        carpeta: i.carpeta || '',
        estado: est(i),
        adjuntos: (archivosDe[i.id] || []).map((a) => a.file_name).join(', '),
      })),
    }],
  })

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-end justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-xl font-bold text-brand-500">ISO</h2>
          <div className="h-0.5 w-16 bg-brand-500 mt-1" />
          <p className="text-sm text-gray-500 mt-2">Lista de documentos para ISO: dónde están y si ya están subidos.</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <ExportButtons disabled={loading || faltaBase} getExport={exportar} />
          <select value={year} onChange={(e) => { setLoading(true); setYear(Number(e.target.value)) }} className="border border-line rounded-lg px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-brand-400 bg-white">
            {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
      </div>

      {faltaBase ? (
        <div className="bg-amber-50 border border-amber-200 text-amber-800 rounded-xl p-4 text-sm">
          Falta actualizar la base de datos para la lista de ISO (un paso único en Supabase).
        </div>
      ) : (
        <>
          <div className="bg-white rounded-xl border border-line border-t-4 border-t-brand-500 p-4 flex items-center gap-4">
            <ShieldCheck className="w-8 h-8 text-brand-500 shrink-0" />
            <div className="flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-sm text-gray-600"><strong className="text-2xl text-gray-800">{subidos}</strong> de {items.length} documentos subidos en {year}</p>
                <span className="text-sm font-semibold text-brand-700">{pct}%</span>
              </div>
              <div className="h-2 bg-gray-100 rounded-full mt-2 overflow-hidden">
                <div className={`h-full rounded-full transition-all ${pct === 100 ? 'bg-green-500' : 'bg-brand-500'}`} style={{ width: `${pct}%` }} />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {[['todos', `Todos (${items.length})`], ['pendientes', `Pendientes (${items.length - subidos})`], ['subidos', `Subidos (${subidos})`]].map(([id, label]) => (
              <button key={id} onClick={() => setFiltro(id)} className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${
                filtro === id ? 'bg-brand-600 text-white' : 'bg-white border border-line text-gray-600 hover:border-brand-300 hover:text-brand-600'
              }`}>{label}</button>
            ))}
            <div className="relative ml-auto">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar documento o carpeta..." className="pl-9 pr-3 py-1.5 border border-line rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-400 bg-white w-64" />
            </div>
          </div>

          <div className="bg-white rounded-xl border border-line overflow-x-auto">
            <table className="w-full text-sm">
              <colgroup>
                <col className="w-[34%]" /><col className="w-[34%]" /><col className="w-32" /><col /><col className="w-10" />
              </colgroup>
              <thead>
                <tr className="bg-gray-50 border-b border-line text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">
                  <th className="px-4 py-2.5">Documento</th>
                  <th className="px-4 py-2.5">Carpeta</th>
                  <th className="px-4 py-2.5">Estado</th>
                  <th className="px-4 py-2.5">Archivo</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={5} className="text-center text-gray-400 py-10">Cargando...</td></tr>
                ) : visibles.length === 0 ? (
                  <tr><td colSpan={5} className="text-center text-gray-400 py-8">
                    {items.length === 0 ? 'La lista está vacía. Escribí el primer documento acá abajo.' : 'No hay documentos con ese filtro.'}
                  </td></tr>
                ) : visibles.map((i) => (
                  <Fila key={i.id} item={i} estado={est(i)} archivos={archivosDe[i.id] || []} year={year} autor={autor}
                    onChanged={recargar} onRemove={() => quitar(i)} />
                ))}
                {!loading && <FilaNueva year={year} onAdded={recargar} />}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-gray-400">Tip: hacé clic en el título o la carpeta para corregirlos. Adjuntar el archivo es opcional; si adjuntás uno, el estado pasa a "Subido".</p>
        </>
      )}
    </div>
  )
}
