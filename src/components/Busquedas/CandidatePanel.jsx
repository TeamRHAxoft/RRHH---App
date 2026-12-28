import { useState, useEffect, useRef } from 'react'
import { supabase } from '../../lib/supabase'
import { X, Upload, Download, Trash2, FileText, ExternalLink, History, Sparkles, Loader2, ClipboardCheck, User, ChevronDown, ChevronUp, PhoneCall, Mail, Phone } from 'lucide-react'
import { textoDelCv, datosDelCv } from '../../lib/leerCv'
import { CONSULTORAS, RESULTADO_OPTIONS } from '../../lib/constants'
import SelectLista from '../common/SelectLista'
import { etapasDe, embudoDe, esDescarte, colorEtapa, pideReferencias, iniciales } from '../../lib/busquedas'
import { tenue } from '../../lib/colores'
import { safeName } from '../../lib/files'

const BUCKET = 'cvs'
// Etapas donde solo se adjunta un archivo (sin texto), con el texto del botón
const SOLO_ARCHIVO = { Test: 'Adjuntar el test (PDF o Word)' }
const MAX_MB = 10

const fechaHora = (f) => new Date(f).toLocaleDateString('es-AR', { day: 'numeric', month: 'short', year: 'numeric' })

export default function CandidatePanel({ search, candidate, etapaInicial, psicologas = [], onClose, onSaved }) {
  const isInternal = search.type === 'interna'
  const STAGES = etapasDe(search, [candidate?.stage, etapaInicial])
  const [form, setForm] = useState({
    name: candidate?.name || '',
    stage: candidate?.stage || etapaInicial || STAGES[0],
    stage_date: candidate?.stage_date || '',
    fuente: candidate?.fuente || '',
    psicologa: candidate?.psicologa || '',
    consultora: candidate?.consultora || '',
    email: candidate?.email || '',
    telefono: candidate?.telefono || '',
    linkedin: candidate?.linkedin || '',
    motivo_descarte: candidate?.motivo_descarte || '',
    resultado: candidate?.resultado || '',
    notes: candidate?.notes || '',
    referencias_texto: candidate?.referencias_texto || '',
  })
  const [cv, setCv] = useState(null)
  const [etapaDatos, setEtapaDatos] = useState([]) // lo guardado de cada etapa
  const [textos, setTextos] = useState({}) // { etapa: texto } lo que se escribió ahora
  const [archivos, setArchivos] = useState({}) // { etapa: File } lo que se eligió ahora
  const etapaRef = useRef(null)
  const [referencias, setReferencias] = useState([]) // archivos de referencias ya guardados
  const [refNuevas, setRefNuevas] = useState([]) // archivos elegidos ahora
  const refRef = useRef(null)
  const [leyendo, setLeyendo] = useState(false)
  const [aviso, setAviso] = useState('')
  const [verDatos, setVerDatos] = useState(false)
  const formRef = useRef(form)
  useEffect(() => { formRef.current = form }, [form])
  const [historial, setHistorial] = useState([])
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  const ref = useRef(null)
  const cvRef = useRef(null)

  useEffect(() => { ref.current?.focus() }, [])
  useEffect(() => {
    if (!candidate) return
    supabase.from('candidate_etapas').select('*').eq('candidate_id', candidate.id).order('created_at')
      .then(({ data }) => setHistorial(data || []))
    supabase.from('candidate_etapa_datos').select('*').eq('candidate_id', candidate.id)
      .then(({ data }) => setEtapaDatos(data || []))
    supabase.from('candidate_referencias').select('*').eq('candidate_id', candidate.id).order('created_at')
      .then(({ data }) => setReferencias(data || []))
  }, [candidate])

  const guardadoDe = (stage) => etapaDatos.find((d) => d.stage === stage)
  const textoDe = (stage) => textos[stage] ?? guardadoDe(stage)?.texto ?? ''
  // Solo SSR y SR; si ya hay algo cargado se sigue viendo aunque cambie el seniority
  const verReferencias = pideReferencias(search) || referencias.length > 0 || !!candidate?.referencias_texto


  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const input = 'w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400 bg-white'

  const elegirCv = (e) => {
    const f = e.target.files?.[0]
    if (!f) return
    if (f.size > MAX_MB * 1024 * 1024) { setError(`El CV supera los ${MAX_MB} MB.`); return }
    setError(''); setCv(f); setAviso(''); setVerDatos(true)
    autocompletar(f)
  }

  // Lee el CV y completa solo los campos que están vacíos
  const NOMBRES = { name: 'nombre', email: 'mail', telefono: 'teléfono', linkedin: 'LinkedIn' }
  const autocompletar = async (f) => {
    setLeyendo(true)
    try {
      const datos = datosDelCv(await textoDelCv(f))
      const vacios = Object.keys(datos).filter((k) => datos[k] && !formRef.current[k]?.trim())
      const completados = vacios.map((k) => NOMBRES[k])
      setForm((actual) => {
        const nuevo = { ...actual }
        for (const k of vacios) if (!actual[k]?.trim()) nuevo[k] = datos[k]
        return nuevo
      })
      setAviso(completados.length
        ? `Completamos desde el CV: ${completados.join(', ')}. Revisalos antes de guardar.`
        : Object.keys(datos).length ? 'Los datos del CV ya estaban cargados.' : 'No encontramos datos para completar en este CV (si es una foto o un escaneo, no se puede leer).')
    } catch {
      setAviso('No pudimos leer este CV para completar los datos. Igual se va a guardar.')
    } finally {
      setLeyendo(false)
    }
  }

  const guardar = async (e) => {
    e.preventDefault()
    setGuardando(true); setError('')
    const datos = {
      name: form.name.trim(),
      stage: form.stage,
      stage_date: form.stage_date || null,
      fuente: form.fuente || null,
      psicologa: form.psicologa.trim() || null,
      consultora: isInternal ? null : (form.consultora || null),
      email: form.email.trim() || null,
      telefono: form.telefono.trim() || null,
      linkedin: form.linkedin.trim() || null,
      motivo_descarte: esDescarte(form.stage) ? (form.motivo_descarte.trim() || null) : null,
      resultado: isInternal ? (form.resultado || null) : candidate?.resultado ?? null,
      notes: form.notes,
      ...(verReferencias && { referencias_texto: form.referencias_texto.trim() || null }),
      updated_at: new Date(),
    }
    let id = candidate?.id
    if (id) {
      const { error: err } = await supabase.from('candidates').update(datos).eq('id', id)
      if (err) { setGuardando(false); setError(err.message); return }
    } else {
      const { data, error: err } = await supabase.from('candidates').insert([{ ...datos, search_id: search.id }]).select('id').single()
      if (err) { setGuardando(false); setError(err.message); return }
      id = data.id
    }
    if (cv) {
      const path = `${id}/${crypto.randomUUID()}-${safeName(cv.name)}`
      const { error: upErr } = await supabase.storage.from(BUCKET).upload(path, cv, { contentType: cv.type || undefined })
      if (upErr) { setGuardando(false); setError(`Se guardó el candidato, pero no el CV: ${upErr.message}`); return }
      if (candidate?.cv_path) await supabase.storage.from(BUCKET).remove([candidate.cv_path])
      await supabase.from('candidates').update({ cv_path: path, cv_nombre: cv.name }).eq('id', id)
    }
    // Lo cargado en cada etapa (texto y/o archivo)
    for (const stage of new Set([...Object.keys(textos), ...Object.keys(archivos)])) {
      const previo = guardadoDe(stage)
      const fila = { candidate_id: id, stage, texto: textoDe(stage).trim() || null, updated_at: new Date() }
      const archivo = archivos[stage]
      if (archivo) {
        const path = `${id}/etapa-${crypto.randomUUID()}-${safeName(archivo.name)}`
        const { error: upErr } = await supabase.storage.from(BUCKET).upload(path, archivo, { contentType: archivo.type || undefined })
        if (upErr) { setGuardando(false); setError(`Se guardó el candidato, pero no el archivo de ${stage}: ${upErr.message}`); return }
        if (previo?.file_path) await supabase.storage.from(BUCKET).remove([previo.file_path])
        Object.assign(fila, { file_path: path, file_nombre: archivo.name })
      }
      const { error: eErr } = await supabase.from('candidate_etapa_datos').upsert(fila, { onConflict: 'candidate_id,stage' })
      if (eErr) { setGuardando(false); setError(`No se guardó lo de ${stage}: ${eErr.message}`); return }
    }
    // Referencias laborales: uno o más archivos
    for (const archivo of refNuevas) {
      const path = `${id}/referencia-${crypto.randomUUID()}-${safeName(archivo.name)}`
      const { error: upErr } = await supabase.storage.from(BUCKET).upload(path, archivo, { contentType: archivo.type || undefined })
      if (upErr) { setGuardando(false); setError(`Se guardó el candidato, pero no la referencia ${archivo.name}: ${upErr.message}`); return }
      const { data: fila, error: rErr } = await supabase.from('candidate_referencias')
        .insert([{ candidate_id: id, file_path: path, file_nombre: archivo.name }]).select().single()
      if (rErr) {
        await supabase.storage.from(BUCKET).remove([path])
        setGuardando(false); setError(`No se guardó la referencia ${archivo.name}: ${rErr.message}`); return
      }
      // Si falla una más adelante, al reintentar no se duplica esta
      setReferencias((l) => [...l, fila])
      setRefNuevas((l) => l.filter((f) => f !== archivo))
    }
    setGuardando(false)
    onSaved()
    onClose()
  }

  const bajarCv = async () => {
    const { data, error: err } = await supabase.storage.from(BUCKET).createSignedUrl(candidate.cv_path, 60, { download: candidate.cv_nombre || 'CV' })
    if (err) { setError(`No se pudo descargar: ${err.message}`); return }
    window.location.assign(data.signedUrl)
  }

  const quitarCv = async () => {
    if (!confirm('¿Quitar el CV de este candidato?')) return
    await supabase.storage.from(BUCKET).remove([candidate.cv_path])
    await supabase.from('candidates').update({ cv_path: null, cv_nombre: null }).eq('id', candidate.id)
    onSaved()
    onClose()
  }

  const bajarArchivo = async (d) => {
    const { data, error: err } = await supabase.storage.from(BUCKET).createSignedUrl(d.file_path, 60, { download: d.file_nombre || 'archivo' })
    if (err) { setError(`No se pudo descargar: ${err.message}`); return }
    window.location.assign(data.signedUrl)
  }

  const quitarArchivo = async (d) => {
    if (!confirm(`¿Quitar el archivo de ${d.stage}?`)) return
    await supabase.storage.from(BUCKET).remove([d.file_path])
    await supabase.from('candidate_etapa_datos').update({ file_path: null, file_nombre: null }).eq('id', d.id)
    setEtapaDatos((lista) => lista.map((x) => (x.id === d.id ? { ...x, file_path: null, file_nombre: null } : x)))
  }

  const elegirArchivo = (e) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    if (f.size > MAX_MB * 1024 * 1024) { setError(`El archivo supera los ${MAX_MB} MB.`); return }
    setError(''); setArchivos((a) => ({ ...a, [form.stage]: f }))
  }

  const elegirReferencias = (e) => {
    const elegidas = [...(e.target.files || [])]
    e.target.value = ''
    const grandes = elegidas.filter((f) => f.size > MAX_MB * 1024 * 1024)
    setError(grandes.length ? `Supera los ${MAX_MB} MB: ${grandes.map((f) => f.name).join(', ')}` : '')
    setRefNuevas((l) => [...l, ...elegidas.filter((f) => !grandes.includes(f))])
  }

  const quitarReferencia = async (r) => {
    if (!confirm(`¿Quitar la referencia "${r.file_nombre || 'archivo'}"?`)) return
    const { error: err } = await supabase.from('candidate_referencias').delete().eq('id', r.id)
    if (err) { setError(`No se pudo quitar: ${err.message}`); return }
    await supabase.storage.from(BUCKET).remove([r.file_path])
    setReferencias((l) => l.filter((x) => x.id !== r.id))
  }

  const borrar = async () => {
    if (!confirm(`¿Borrar a ${candidate.name} de esta búsqueda? No se puede deshacer.`)) return
    const { data: guardados } = await supabase.storage.from(BUCKET).list(candidate.id)
    const paths = [candidate.cv_path, ...(guardados || []).map((f) => `${candidate.id}/${f.name}`)].filter(Boolean)
    if (paths.length) await supabase.storage.from(BUCKET).remove([...new Set(paths)])
    await supabase.from('candidates').delete().eq('id', candidate.id)
    onSaved()
    onClose()
  }

  const embudo = embudoDe(search, [candidate?.stage, etapaInicial])
  const paso = embudo.indexOf(form.stage)
  const colorActual = colorEtapa(search.type, form.stage)
  const linkedinOk = /^https:\/\/([a-z]+\.)?linkedin\.com\//i.test(form.linkedin)
  const acceso = 'inline-flex items-center gap-1.5 text-xs font-semibold text-brand-700 bg-brand-50 hover:bg-brand-100 rounded-lg px-2.5 py-1.5 max-w-full'

  return (
    <div className="fixed inset-0 bg-black/30 z-50 flex justify-end" onClick={onClose}>
      <div className="bg-white w-full max-w-xl h-full overflow-y-auto shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="px-5 py-4 border-b border-line sticky top-0 bg-white z-10">
          <div className="flex items-center gap-3">
            <span className="w-11 h-11 rounded-full text-white text-sm font-bold flex items-center justify-center shrink-0" style={{ background: colorActual }}>
              {candidate ? iniciales(candidate.name) || '?' : <User className="w-5 h-5" />}
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="font-bold text-ink text-lg leading-tight truncate">{candidate ? candidate.name : 'Agregar candidato'}</h3>
              <p className="text-sm text-gray-500 truncate">{search.name}</p>
            </div>
            <button onClick={onClose} title="Cerrar" className="text-gray-400 hover:text-gray-600 shrink-0"><X className="w-5 h-5" /></button>
          </div>
          <div className="mt-3">
            <div className="flex gap-1" aria-hidden="true">
              {embudo.map((s, i) => <span key={s} title={s} className="h-1.5 flex-1 rounded-full" style={{ background: i <= paso ? colorEtapa(search.type, s) : '#E2E8F0' }} />)}
            </div>
            <p className="text-xs text-gray-500 mt-1.5">{paso >= 0 ? `Etapa ${paso + 1} de ${embudo.length}: ` : 'Fuera del proceso: '}<span className="font-semibold text-ink">{form.stage}</span></p>
          </div>
        </div>

        <form onSubmit={guardar} className="p-5 space-y-3">
          {/* Fuera del desplegable, así el botón violeta funciona aunque esté cerrado */}
          <input ref={cvRef} type="file" accept=".pdf,.doc,.docx,image/*" className="hidden" onChange={elegirCv} />
          {candidate && (form.email || form.telefono || linkedinOk || candidate.cv_path) && (
            <div className="flex flex-wrap gap-2">
              {candidate.cv_path && <button type="button" onClick={bajarCv} className={acceso}><FileText className="w-3.5 h-3.5 shrink-0" />Bajar CV</button>}
              {form.email && <a href={`mailto:${form.email}`} className={acceso}><Mail className="w-3.5 h-3.5 shrink-0" /><span className="truncate">{form.email}</span></a>}
              {form.telefono && <a href={`tel:${form.telefono.replace(/[^\d+]/g, '')}`} className={acceso}><Phone className="w-3.5 h-3.5 shrink-0" />{form.telefono}</a>}
              {linkedinOk && <a href={form.linkedin} target="_blank" rel="noopener noreferrer" className={acceso}><ExternalLink className="w-3.5 h-3.5 shrink-0" />LinkedIn</a>}
            </div>
          )}
          {!candidate && !cv && (
            <button type="button" onClick={() => cvRef.current?.click()}
              className="w-full rounded-xl border-2 border-dashed border-violet-300 bg-violet-50 hover:bg-violet-100 text-violet-700 py-3 px-4 text-sm font-semibold flex items-center justify-center gap-2 transition-colors">
              <Sparkles className="w-4 h-4" />Subí el CV y completamos los datos
            </button>
          )}
          {!candidate && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Nombre y apellido *</label>
              <input ref={ref} required maxLength={150} value={form.name} onChange={set('name')} className={input} />
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Etapa</label>
              <select value={form.stage} onChange={set('stage')} className={input}>
                {STAGES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Fecha de la etapa</label>
              <input type="date" value={form.stage_date} onChange={set('stage_date')} className={input} />
            </div>
          </div>
          {/* Recuadro de la etapa actual: solo lo que corresponde a esa etapa */}
          {(() => {
            const stage = form.stage
            const color = colorEtapa(search.type, stage)
            const guardado = guardadoDe(stage)
            const nuevo = archivos[stage]
            return (
              <div className="rounded-xl border-2 p-3 space-y-2" style={{ borderColor: tenue(color, '55'), background: tenue(color, '0D') }}>
                <p className="text-sm font-bold flex items-center gap-1.5" style={{ color }}><ClipboardCheck className="w-4 h-4" />{stage}</p>
                {esDescarte(stage) ? (
                  <input maxLength={300} value={form.motivo_descarte} onChange={set('motivo_descarte')} className={input} placeholder="Motivo. Ej: No cumple el perfil técnico" />
                ) : (
                  <>
                    {stage === 'Psicotécnico' && (
                      <div>
                        <label className="block text-xs font-semibold text-gray-600 mb-1">Psicóloga</label>
                        <input list="psicologas" maxLength={120} value={form.psicologa} onChange={set('psicologa')} className={input} placeholder="Quién toma el psicotécnico" />
                        <datalist id="psicologas">{psicologas.map((p) => <option key={p} value={p} />)}</datalist>
                      </div>
                    )}
                    {stage === 'Devolución' && isInternal && (
                      <div>
                        <label className="block text-xs font-semibold text-gray-600 mb-1">Resultado</label>
                        <select value={form.resultado} onChange={set('resultado')} className={input}>
                          {RESULTADO_OPTIONS.map((r) => <option key={r} value={r}>{r || '—'}</option>)}
                        </select>
                      </div>
                    )}
                    <input ref={etapaRef} type="file" accept=".pdf,.doc,.docx" className="hidden" onChange={elegirArchivo} />
                    {guardado?.file_path && !nuevo ? (
                      <div className="flex items-center gap-2 border border-line bg-white rounded-lg px-3 py-2">
                        <FileText className="w-4 h-4 shrink-0" style={{ color }} />
                        <button type="button" onClick={() => bajarArchivo(guardado)} className="text-sm text-gray-700 hover:underline truncate flex-1 text-left">{guardado.file_nombre || 'Archivo'}</button>
                        <button type="button" onClick={() => bajarArchivo(guardado)} title="Descargar" className="text-gray-400 hover:text-gray-700"><Download className="w-4 h-4" /></button>
                        <button type="button" onClick={() => etapaRef.current?.click()} title="Reemplazar" className="text-gray-400 hover:text-gray-700"><Upload className="w-4 h-4" /></button>
                        <button type="button" onClick={() => quitarArchivo(guardado)} title="Quitar" className="text-gray-300 hover:text-red-500"><Trash2 className="w-4 h-4" /></button>
                      </div>
                    ) : (
                      <button type="button" onClick={() => etapaRef.current?.click()} className="w-full border-2 border-dashed bg-white rounded-lg py-2.5 text-sm flex items-center justify-center gap-2"
                        style={{ borderColor: tenue(color, '66'), color }}>
                        <Upload className="w-4 h-4" /> {nuevo ? nuevo.name : SOLO_ARCHIVO[stage] || 'Adjuntar archivo (PDF o Word)'}
                      </button>
                    )}
                    {!SOLO_ARCHIVO[stage] && (
                      <textarea rows={4} value={textoDe(stage)} onChange={(e) => setTextos((t) => ({ ...t, [stage]: e.target.value }))}
                        className={`${input} resize-y`} placeholder="O escribí acá lo de esta etapa" />
                    )}
                  </>
                )}
              </div>
            )
          })()}
          {verReferencias && (
            <div className="rounded-xl border-2 border-violet-200 bg-violet-50/50 p-3 space-y-2">
              <p className="text-sm font-bold flex items-center gap-1.5 text-violet-700"><PhoneCall className="w-4 h-4" />Referencias laborales</p>
              <input ref={refRef} type="file" multiple accept=".pdf,.doc,.docx" className="hidden" onChange={elegirReferencias} />
              {referencias.map((r) => (
                <div key={r.id} className="flex items-center gap-2 border border-line bg-white rounded-lg px-3 py-2">
                  <FileText className="w-4 h-4 shrink-0 text-violet-600" />
                  <button type="button" onClick={() => bajarArchivo(r)} title="Descargar" className="text-sm text-gray-700 hover:underline truncate flex-1 text-left">{r.file_nombre || 'Archivo'}</button>
                  <button type="button" onClick={() => bajarArchivo(r)} title="Descargar" className="text-gray-400 hover:text-gray-700"><Download className="w-4 h-4" /></button>
                  <button type="button" onClick={() => quitarReferencia(r)} title="Quitar" className="text-gray-300 hover:text-red-500"><Trash2 className="w-4 h-4" /></button>
                </div>
              ))}
              {refNuevas.map((f, i) => (
                <div key={i} className="flex items-center gap-2 border border-dashed border-violet-300 bg-white rounded-lg px-3 py-2">
                  <FileText className="w-4 h-4 shrink-0 text-violet-400" />
                  <span className="text-sm text-gray-700 truncate flex-1">{f.name}</span>
                  <span className="text-xs text-gray-400 shrink-0">Falta guardar</span>
                  <button type="button" onClick={() => setRefNuevas((l) => l.filter((x) => x !== f))} title="Quitar" className="text-gray-300 hover:text-red-500"><X className="w-4 h-4" /></button>
                </div>
              ))}
              <button type="button" onClick={() => refRef.current?.click()}
                className="w-full border-2 border-dashed border-violet-300 bg-white text-violet-700 rounded-lg py-2.5 text-sm flex items-center justify-center gap-2">
                <Upload className="w-4 h-4" />{referencias.length + refNuevas.length ? 'Adjuntar otra referencia' : 'Adjuntar referencias (PDF o Word)'}
              </button>
              <textarea rows={3} value={form.referencias_texto} onChange={set('referencias_texto')} className={`${input} resize-y`}
                placeholder="Con quién hablaste, de qué empresa y qué te dijo" />
            </div>
          )}
          <button type="button" onClick={() => setVerDatos((v) => !v)}
            className="w-full flex items-center justify-between gap-2 text-sm font-semibold text-gray-600 border border-line rounded-lg px-3 py-2 hover:bg-gray-50">
            <span className="flex items-center gap-1.5"><User className="w-4 h-4 text-gray-400" />Datos del candidato</span>
            {verDatos ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
          {verDatos && (
            <div className="space-y-3">
              {candidate && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Nombre y apellido *</label>
                  <input required maxLength={150} value={form.name} onChange={set('name')} className={input} />
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Fuente</label>
                  <SelectLista lista="fuente" value={form.fuente} onChange={(v) => setForm((f) => ({ ...f, fuente: v }))} className={input} />
                </div>
                {!isInternal && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Consultora</label>
                    <select value={form.consultora} onChange={set('consultora')} className={input}>
                      <option value="">—</option>
                      {CONSULTORAS.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                )}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Mail</label>
                  <input type="email" maxLength={150} value={form.email} onChange={set('email')} className={input} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Teléfono</label>
                  <input maxLength={50} value={form.telefono} onChange={set('telefono')} className={input} />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">LinkedIn</label>
                <div className="flex gap-2">
                  <input maxLength={300} value={form.linkedin} onChange={set('linkedin')} className={input} placeholder="https://www.linkedin.com/in/..." />
                  {linkedinOk && (
                    <a href={form.linkedin} target="_blank" rel="noopener noreferrer" title="Abrir LinkedIn" className="shrink-0 w-10 flex items-center justify-center border border-gray-300 rounded-lg text-brand-600 hover:bg-brand-50">
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">CV</label>
                {candidate?.cv_path && !cv ? (
                  <div className="flex items-center gap-2 border border-line rounded-lg px-3 py-2">
                    <FileText className="w-4 h-4 text-brand-600 shrink-0" />
                    <button type="button" onClick={bajarCv} className="text-sm text-gray-700 hover:text-brand-600 hover:underline truncate flex-1 text-left">{candidate.cv_nombre || 'CV'}</button>
                    <button type="button" onClick={bajarCv} title="Descargar" className="text-gray-400 hover:text-brand-600"><Download className="w-4 h-4" /></button>
                    <button type="button" onClick={() => cvRef.current?.click()} title="Reemplazar" className="text-gray-400 hover:text-brand-600"><Upload className="w-4 h-4" /></button>
                    <button type="button" onClick={quitarCv} title="Quitar" className="text-gray-300 hover:text-red-500"><Trash2 className="w-4 h-4" /></button>
                  </div>
                ) : (
                  <button type="button" onClick={() => cvRef.current?.click()} className="w-full border-2 border-dashed border-gray-300 hover:border-brand-400 rounded-lg py-3 text-sm text-gray-500 hover:text-brand-600 flex items-center justify-center gap-2">
                    <Upload className="w-4 h-4" /> {cv ? cv.name : 'Subir CV (PDF o Word)'}
                  </button>
                )}
                {leyendo && <p className="text-xs text-brand-600 mt-1.5 flex items-center gap-1.5"><Loader2 className="w-3.5 h-3.5 animate-spin" />Leyendo el CV…</p>}
                {aviso && !leyendo && <p className="text-xs text-violet-700 bg-violet-50 rounded-lg px-3 py-2 mt-1.5 flex items-start gap-1.5"><Sparkles className="w-3.5 h-3.5 mt-0.5 shrink-0" />{aviso}</p>}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Notas</label>
                <textarea rows={3} value={form.notes} onChange={set('notes')} className={`${input} resize-none`} />
              </div>
            </div>
          )}

          {error && <p className="text-red-500 text-xs">{error}</p>}
          <div className="flex gap-3 sticky bottom-0 bg-white border-t border-line -mx-5 px-5 py-3">
            {candidate && (
              <button type="button" onClick={borrar} title="Borrar candidato" className="border border-red-200 text-red-500 hover:bg-red-50 rounded-lg px-3">
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            <button type="button" onClick={onClose} className="flex-1 border border-gray-300 text-gray-700 rounded-lg py-2 text-sm hover:bg-gray-50">Cancelar</button>
            <button type="submit" disabled={guardando} className="flex-1 bg-brand-600 hover:bg-brand-700 text-white rounded-lg py-2 text-sm font-medium disabled:opacity-50">
              {guardando ? 'Guardando...' : candidate ? 'Guardar' : 'Agregar'}
            </button>
          </div>
        </form>

        {candidate && historial.length > 0 && (
          <div className="px-5 pb-6">
            <p className="text-sm font-semibold text-gray-700 flex items-center gap-1.5 mb-2"><History className="w-4 h-4 text-gray-400" /> Historial de etapas</p>
            <ol className="relative border-l border-line ml-2 space-y-3">
              {historial.map((h, i) => {
                const sig = historial[i + 1]
                const dias = Math.max(0, Math.round(((sig ? new Date(sig.created_at) : new Date()) - new Date(h.created_at)) / 86400000))
                return (
                  <li key={h.id} className="ml-4">
                    <span className={`absolute -left-1.5 w-3 h-3 rounded-full border-2 border-white ${esDescarte(h.stage) ? 'bg-red-400' : 'bg-brand-500'}`} />
                    <p className="text-sm text-gray-800">{h.stage}</p>
                    <p className="text-xs text-gray-400">{fechaHora(h.created_at)} · {dias} día{dias === 1 ? '' : 's'}{sig ? '' : ' (actual)'}</p>
                    {(() => {
                      const d = guardadoDe(h.stage)
                      if (!d || h.stage === form.stage || historial.findIndex((x) => x.stage === h.stage) !== i) return null
                      return (
                        <div className="mt-1 text-xs bg-gray-50 border border-line rounded-lg px-2.5 py-1.5 space-y-1">
                          {d.file_path && (
                            <button type="button" onClick={() => bajarArchivo(d)} className="flex items-center gap-1 text-brand-600 hover:underline"><FileText className="w-3.5 h-3.5" />{d.file_nombre || 'Archivo'}</button>
                          )}
                          {d.texto && <p className="text-gray-600 whitespace-pre-line">{d.texto}</p>}
                        </div>
                      )
                    })()}
                  </li>
                )
              })}
            </ol>
          </div>
        )}
      </div>
    </div>
  )
}
