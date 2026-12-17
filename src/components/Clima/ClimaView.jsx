import Titulo from '../common/Titulo'
import { useState, useEffect, useMemo, useRef } from 'react'
import { supabase } from '../../lib/supabase'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend, CartesianGrid } from 'recharts'
import { Upload, FileSpreadsheet, Trash2, X, Users, ThumbsUp, Gauge, Heart, MessageSquare, Thermometer, Info } from 'lucide-react'
import ExportButtons from '../common/ExportButtons'
import {
  leerSurveyMonkey, excelDeEjemplo, porPregunta, porDimension, global, enps, areasDe, MIN_GRUPO,
} from '../../lib/clima'

const C_FAV = '#22A06B'
const C_NEU = '#C7CED6'
const C_DESF = '#E5484D'
const currentYear = new Date().getFullYear()

const p0 = (x) => (x === null || x === undefined ? '—' : `${Math.round(x)}%`)
const d1 = (x) => (x === null || x === undefined ? '—' : x.toFixed(1).replace('.', ','))

function colorFav(v) {
  if (v === null || v === undefined) return 'bg-gray-50 text-gray-400'
  if (v >= 75) return 'bg-green-100 text-green-800'
  if (v >= 60) return 'bg-green-50 text-green-700'
  if (v >= 45) return 'bg-amber-50 text-amber-700'
  return 'bg-red-50 text-red-700'
}

function Card({ title, children, action, className = '' }) {
  return (
    <div className={`bg-white rounded-xl border border-line p-4 ${className}`}>
      <div className="flex items-center justify-between gap-2 mb-3">
        <h3 className="text-sm font-semibold text-gray-800">{title}</h3>
        {action}
      </div>
      {children}
    </div>
  )
}

const HEX_TONO = { green: '#22A06B', brand: '#1FA3DF', pink: '#EC4899' }

function Kpi({ icon: Icon, label, value, sub, tone = 'text-brand-600 bg-brand-50' }) {
  const texto = tone.split(' ').find((c) => c.startsWith('text-'))
  const hex = HEX_TONO[texto.split('-')[1]] || '#1FA3DF'
  return (
    <div className="bg-white rounded-2xl border border-line p-4 flex items-center gap-3 shadow-sm" style={{ borderTop: `4px solid ${hex}` }}>
      <span className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${tone}`}><Icon className="w-5 h-5" /></span>
      <div className="min-w-0">
        <p className="text-xs font-medium text-ink-2">{label}</p>
        <p className={`text-2xl font-extrabold leading-tight ${texto}`}>{value}</p>
        {sub && <p className="text-xs text-gray-400 truncate">{sub}</p>}
      </div>
    </div>
  )
}

function Delta({ actual, anterior }) {
  if (actual === null || anterior === null || anterior === undefined) return <span className="text-gray-300">—</span>
  const d = Math.round(actual - anterior)
  if (d === 0) return <span className="text-gray-400">=</span>
  return <span className={d > 0 ? 'text-green-600 font-medium' : 'text-red-600 font-medium'}>{d > 0 ? '▲' : '▼'} {Math.abs(d)}</span>
}

function ImportarPanel({ autor, onClose, onSaved }) {
  const [form, setForm] = useState({ nombre: `Clima laboral ${currentYear}`, year: currentYear })
  const [datos, setDatos] = useState(null)
  const [archivo, setArchivo] = useState('')
  const [esEjemplo, setEsEjemplo] = useState(false)
  const [error, setError] = useState('')
  const [leyendo, setLeyendo] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const fileRef = useRef(null)

  const leer = async (buffer, nombre, ejemplo = false) => {
    setError(''); setDatos(null); setLeyendo(true)
    try {
      const d = await leerSurveyMonkey(buffer)
      setDatos(d); setArchivo(nombre); setEsEjemplo(ejemplo)
      if (ejemplo) setForm((f) => ({ ...f, nombre: `EJEMPLO - Clima laboral ${f.year}` }))
    } catch (err) {
      setError(err.message || 'No se pudo leer el archivo.')
    }
    setLeyendo(false)
  }

  const elegir = async (e) => {
    const f = e.target.files?.[0]
    if (!f) return
    if (!/\.xlsx$/i.test(f.name)) { setError('Tiene que ser un Excel .xlsx exportado de SurveyMonkey.'); return }
    await leer(await f.arrayBuffer(), f.name)
  }

  const usarEjemplo = async () => leer(await excelDeEjemplo(), 'Ejemplo con datos inventados', true)

  const bajarEjemplo = async () => {
    const buf = await excelDeEjemplo()
    const url = URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }))
    const a = document.createElement('a')
    a.href = url; a.download = 'Ejemplo encuesta de clima (datos inventados).xlsx'; a.click()
    URL.revokeObjectURL(url)
  }

  const guardar = async () => {
    setGuardando(true)
    const { error: err } = await supabase.from('clima_encuestas').insert([{
      nombre: form.nombre.trim(), year: Number(form.year), datos, respuestas: datos.respuestas.length,
      es_ejemplo: esEjemplo, subido_por: autor,
    }])
    setGuardando(false)
    if (err) { setError(err.message); return }
    onSaved()
  }

  const likert = datos?.items.filter((i) => i.tipo === 'likert') || []
  const dims = [...new Set(likert.map((i) => i.dimension))]
  const input = 'w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400 bg-white'

  return (
    <div className="bg-white rounded-xl border border-line border-t-4 border-t-brand-500">
      <div className="flex items-center justify-between px-4 py-3 border-b border-line">
        <h3 className="font-semibold text-gray-800">Importar encuesta</h3>
        <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
      </div>
      <div className="p-4 space-y-4 text-sm">
        <div className="bg-gray-50 rounded-lg p-3 text-xs text-gray-600 space-y-1">
          <p className="font-semibold text-gray-700">Cómo exportar de SurveyMonkey</p>
          <p>Analizar resultados → Guardar como → Exportar archivo → <strong>Todas las respuestas individuales</strong> → formato <strong>XLSX</strong>.</p>
          <p>Del archivo solo se guardan las respuestas y el área. No se guardan IP, mails ni nombres.</p>
        </div>

        <input ref={fileRef} type="file" accept=".xlsx" className="hidden" onChange={elegir} />
        <button onClick={() => fileRef.current?.click()} disabled={leyendo}
          className="w-full border-2 border-dashed border-gray-300 hover:border-brand-400 rounded-lg py-4 flex flex-col items-center gap-1 text-gray-500 hover:text-brand-600 disabled:opacity-50">
          <Upload className="w-5 h-5" />
          <span className="font-medium">{leyendo ? 'Leyendo...' : 'Elegir el Excel de SurveyMonkey'}</span>
        </button>

        <div className="flex items-center gap-3 text-xs">
          <span className="text-gray-400">¿Querés probar primero?</span>
          <button onClick={usarEjemplo} className="text-brand-600 hover:underline font-medium">Usar ejemplo inventado</button>
          <span className="text-gray-300">·</span>
          <button onClick={bajarEjemplo} className="text-brand-600 hover:underline font-medium flex items-center gap-1"><FileSpreadsheet className="w-3.5 h-3.5" />Bajar el ejemplo</button>
        </div>

        {error && <p className="text-red-600 bg-red-50 rounded-lg p-3 text-xs">{error}</p>}

        {datos && (
          <>
            <div className="border border-green-200 bg-green-50 rounded-lg p-3 text-xs text-green-800 space-y-1">
              <p className="font-semibold">{archivo}</p>
              <p>{datos.respuestas.length} respuestas · {likert.length} preguntas de escala en {dims.length} dimensiones</p>
              <p>{datos.preguntaArea ? <>Área: "{datos.preguntaArea}"</> : 'No encontré una pregunta de área: no se va a poder filtrar por área.'}</p>
              {datos.items.some((i) => i.tipo === 'nps') && <p>Incluye pregunta de recomendación (eNPS).</p>}
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <label className="block text-xs font-medium text-gray-700 mb-1">Nombre</label>
                <input maxLength={200} value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} className={input} />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Año</label>
                <input type="number" min={2000} max={2100} value={form.year} onChange={(e) => setForm({ ...form, year: e.target.value })} className={input} />
              </div>
            </div>
            <div className="flex gap-3">
              <button onClick={onClose} className="flex-1 border border-gray-300 text-gray-700 rounded-lg py-2 hover:bg-gray-50">Cancelar</button>
              <button onClick={guardar} disabled={guardando || !form.nombre.trim()} className="flex-1 bg-brand-600 hover:bg-brand-700 text-white rounded-lg py-2 font-medium disabled:opacity-50">
                {guardando ? 'Guardando...' : 'Guardar encuesta'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

export default function ClimaView({ user }) {
  const [encuestas, setEncuestas] = useState([])
  const [loading, setLoading] = useState(true)
  const [faltaBase, setFaltaBase] = useState(false)
  const [selId, setSelId] = useState(null)
  const [compId, setCompId] = useState('')
  const [area, setArea] = useState('')
  const [importando, setImportando] = useState(false)
  const [autor, setAutor] = useState('')
  const [recarga, setRecarga] = useState(0)

  useEffect(() => {
    if (!user) return
    supabase.from('profiles').select('display_name').eq('id', user.id).maybeSingle()
      .then(({ data }) => setAutor(data?.display_name || user.email))
  }, [user])

  useEffect(() => {
    let vivo = true
    supabase.from('clima_encuestas').select('*').order('year', { ascending: false }).order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (!vivo) return
        setFaltaBase(!!error)
        setEncuestas(data || [])
        setSelId((actual) => (data || []).some((e) => e.id === actual) ? actual : data?.[0]?.id || null)
        setLoading(false)
      })
    return () => { vivo = false }
  }, [recarga])

  const enc = encuestas.find((e) => e.id === selId)
  const comp = encuestas.find((e) => e.id === compId && e.id !== selId)
  const areas = useMemo(() => (enc ? areasDe(enc.datos.respuestas) : []), [enc])

  const filtrar = (e) => (area ? e.datos.respuestas.filter((r) => r.area === area) : e.datos.respuestas)
  const resp = enc ? filtrar(enc) : []
  const chico = area && resp.length < MIN_GRUPO

  const g = enc && !chico ? global(enc.datos, resp) : null
  const dims = enc && !chico ? porDimension(enc.datos, resp) : []
  const preguntas = enc && !chico ? porPregunta(enc.datos, resp) : []
  const nps = enc && !chico ? enps(enc.datos, resp) : null

  const dimsComp = comp ? Object.fromEntries(porDimension(comp.datos, filtrar(comp)).map((d) => [d.dimension, d.fav])) : {}
  const gComp = comp ? global(comp.datos, filtrar(comp)) : null

  // Mapa de calor: área × dimensión
  const calor = useMemo(() => {
    if (!enc) return []
    return areas.map(({ area: a, n }) => {
      const rs = enc.datos.respuestas.filter((r) => r.area === a)
      const ds = n >= MIN_GRUPO ? Object.fromEntries(porDimension(enc.datos, rs).map((d) => [d.dimension, d.fav])) : null
      return { area: a, n, ds, total: n >= MIN_GRUPO ? global(enc.datos, rs).fav : null }
    })
  }, [enc, areas])
  const nombresDims = enc ? porDimension(enc.datos, enc.datos.respuestas).map((d) => d.dimension) : []

  const textos = enc && !chico ? enc.datos.items.filter((i) => i.tipo === 'texto').map((it) => ({
    ...it, respuestas: resp.map((r) => r.v[it.id]).filter(Boolean),
  })) : []
  const opciones = enc && !chico ? enc.datos.items.filter((i) => i.tipo === 'opcion').map((it) => {
    const m = {}
    resp.forEach((r) => { const v = r.v[it.id]; if (v) m[v] = (m[v] || 0) + 1 })
    return { ...it, conteo: Object.entries(m).sort((a, b) => b[1] - a[1]) }
  }) : []

  const borrar = async () => {
    if (!enc || !confirm(`¿Borrar la encuesta "${enc.nombre}"? No se puede deshacer.`)) return
    await supabase.from('clima_encuestas').delete().eq('id', enc.id)
    setArea(''); setCompId('')
    setRecarga((n) => n + 1)
  }

  const exportar = () => {
    const sufijo = area ? ` - ${area}` : ''
    return {
      fileName: `${enc.nombre}${sufijo}`,
      title: `${enc.nombre}${sufijo}`,
      subtitle: `${resp.length} respuestas${comp ? ` · comparado con ${comp.nombre}` : ''}`,
      sections: [
        {
          title: 'Resumen por dimensión', sheetName: 'Dimensiones',
          kpis: g ? [
            { label: 'Respuestas', value: resp.length },
            { label: '% favorable', value: p0(g.fav) },
            { label: 'Promedio (1 a 5)', value: d1(g.promedio) },
            ...(nps ? [{ label: 'eNPS', value: nps.valor }] : []),
          ] : undefined,
          columns: [
            { key: 'dimension', header: 'Dimensión' }, { key: 'n', header: 'Respuestas' }, { key: 'promedio', header: 'Promedio' },
            { key: 'fav', header: '% favorable' }, { key: 'neu', header: '% neutral' }, { key: 'desf', header: '% desfavorable' },
            ...(comp ? [{ key: 'dif', header: `Dif. vs ${comp.nombre}` }] : []),
          ],
          rows: dims.map((d) => ({
            ...d, promedio: d1(d.promedio), fav: p0(d.fav), neu: p0(d.neu), desf: p0(d.desf),
            dif: comp && dimsComp[d.dimension] !== undefined ? Math.round(d.fav - dimsComp[d.dimension]) : '',
          })),
        },
        {
          title: 'Por pregunta', sheetName: 'Preguntas',
          columns: [
            { key: 'dimension', header: 'Dimensión' }, { key: 'texto', header: 'Pregunta' }, { key: 'n', header: 'Respuestas' },
            { key: 'promedio', header: 'Promedio' }, { key: 'fav', header: '% favorable' }, { key: 'neu', header: '% neutral' }, { key: 'desf', header: '% desfavorable' },
          ],
          rows: preguntas.map((q) => ({ ...q, promedio: d1(q.promedio), fav: p0(q.fav), neu: p0(q.neu), desf: p0(q.desf) })),
        },
        ...(calor.length ? [{
          title: '% favorable por área', sheetName: 'Por área',
          columns: [{ key: 'area', header: 'Área' }, { key: 'n', header: 'Respuestas' }, { key: 'total', header: 'Total' }, ...nombresDims.map((d) => ({ key: d, header: d }))],
          rows: calor.map((c) => ({
            area: c.area, n: c.n, total: c.ds ? p0(c.total) : `Menos de ${MIN_GRUPO}`,
            ...Object.fromEntries(nombresDims.map((d) => [d, c.ds ? p0(c.ds[d]) : ''])),
          })),
        }] : []),
        ...(textos.some((t) => t.respuestas.length) ? [{
          title: 'Comentarios', sheetName: 'Comentarios',
          columns: [{ key: 'pregunta', header: 'Pregunta' }, { key: 'comentario', header: 'Comentario' }],
          rows: textos.flatMap((t) => t.respuestas.map((c) => ({ pregunta: t.texto, comentario: c }))),
        }] : []),
      ],
    }
  }

  const datosGrafico = dims.map((d) => ({
    name: d.dimension, Favorable: Math.round(d.fav), Neutral: Math.round(d.neu), Desfavorable: Math.round(d.desf),
  }))

  return (
    <div className="p-6 flex flex-col xl:flex-row gap-4 items-start">
      <div className="flex-1 min-w-0 w-full space-y-4">
        <div className="flex items-end justify-between gap-3 flex-wrap">
          <Titulo seccion="clima" subtitulo="Resultados de las encuestas de clima importadas de SurveyMonkey.">Clima laboral</Titulo>
          <div className="flex items-center gap-2 flex-wrap">
            {enc && <ExportButtons disabled={!!chico} getExport={exportar} />}
            {!importando && !faltaBase && (
              <button onClick={() => setImportando(true)} className="flex items-center gap-2 bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium px-4 py-2 rounded-lg">
                <Upload className="w-4 h-4" /> Importar encuesta
              </button>
            )}
          </div>
        </div>

        {faltaBase ? (
          <div className="bg-amber-50 border border-amber-200 text-amber-800 rounded-xl p-4 text-sm">
            Todavía no está preparada la base de datos para Clima (un paso único en Supabase).
          </div>
        ) : loading ? (
          <div className="flex items-center justify-center h-40 text-gray-400">Cargando...</div>
        ) : !enc ? (
          <div className="bg-white rounded-xl border border-dashed border-line-strong p-10 text-center">
            <Thermometer className="w-10 h-10 text-gray-300 mx-auto" />
            <p className="text-gray-600 mt-2 font-medium">Todavía no hay encuestas</p>
            <p className="text-sm text-gray-400">Tocá "Importar encuesta" para subir el Excel de SurveyMonkey, o probá con el ejemplo inventado.</p>
          </div>
        ) : (
          <>
            <div className="bg-white rounded-xl border border-line p-3 flex items-center gap-3 flex-wrap text-sm">
              <label className="text-gray-500">Encuesta</label>
              <select value={selId || ''} onChange={(e) => { setSelId(e.target.value); setArea(''); if (e.target.value === compId) setCompId('') }} className="border border-line rounded-lg px-3 py-1.5 bg-white focus:outline-none focus:ring-2 focus:ring-brand-400">
                {encuestas.map((e) => <option key={e.id} value={e.id}>{e.nombre} ({e.year})</option>)}
              </select>
              {areas.length > 0 && (
                <>
                  <label className="text-gray-500 ml-2">Área</label>
                  <select value={area} onChange={(e) => setArea(e.target.value)} className="border border-line rounded-lg px-3 py-1.5 bg-white focus:outline-none focus:ring-2 focus:ring-brand-400">
                    <option value="">Todas</option>
                    {areas.map((a) => <option key={a.area} value={a.area}>{a.area} ({a.n})</option>)}
                  </select>
                </>
              )}
              {encuestas.length > 1 && (
                <>
                  <label className="text-gray-500 ml-2">Comparar con</label>
                  <select value={compId} onChange={(e) => setCompId(e.target.value)} className="border border-line rounded-lg px-3 py-1.5 bg-white focus:outline-none focus:ring-2 focus:ring-brand-400">
                    <option value="">Ninguna</option>
                    {encuestas.filter((e) => e.id !== selId).map((e) => <option key={e.id} value={e.id}>{e.nombre} ({e.year})</option>)}
                  </select>
                </>
              )}
              <button onClick={borrar} title="Borrar esta encuesta" className="ml-auto text-gray-300 hover:text-red-500 p-1"><Trash2 className="w-4 h-4" /></button>
            </div>

            {enc.es_ejemplo && (
              <div className="bg-amber-50 border border-amber-200 text-amber-800 rounded-lg px-4 py-2 text-xs flex items-center gap-2">
                <Info className="w-4 h-4 shrink-0" /> Esta encuesta es un <strong>ejemplo con datos inventados</strong>. Borrala cuando subas la real.
              </div>
            )}

            {chico ? (
              <div className="bg-white rounded-xl border border-line p-8 text-center text-sm text-gray-500">
                {area} tiene menos de {MIN_GRUPO} respuestas: no se muestran sus resultados para cuidar el anonimato.
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <Kpi icon={Users} label="Respuestas" value={resp.length} sub={area || 'Toda la empresa'} />
                  <Kpi icon={ThumbsUp} label="% favorable" value={p0(g?.fav)} tone="text-green-600 bg-green-50"
                    sub={gComp ? <>vs {comp.nombre}: <Delta actual={g?.fav} anterior={gComp.fav} /></> : 'De acuerdo + Totalmente de acuerdo'} />
                  <Kpi icon={Gauge} label="Promedio (1 a 5)" value={d1(g?.promedio)} tone="text-brand-600 bg-brand-50" sub={`${p0(g?.desf)} desfavorable`} />
                  <Kpi icon={Heart} label="eNPS" value={nps ? nps.valor : '—'} tone="text-pink-600 bg-pink-50"
                    sub={nps ? `${p0(nps.promotores)} promotores · ${p0(nps.detractores)} detractores` : 'Sin pregunta de recomendación'} />
                </div>

                <Card title="Resultados por dimensión">
                  <div style={{ height: Math.max(180, dims.length * 44 + 40) }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={datosGrafico} layout="vertical" stackOffset="expand" margin={{ top: 0, right: 16, left: 10, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#EEF1F4" />
                        <XAxis type="number" tickFormatter={(v) => `${Math.round(v * 100)}%`} tick={{ fontSize: 11 }} />
                        <YAxis type="category" dataKey="name" width={170} tick={{ fontSize: 12 }} interval={0} />
                        <Tooltip formatter={(v) => `${v}%`} />
                        <Legend wrapperStyle={{ fontSize: 12 }} />
                        <Bar dataKey="Favorable" stackId="a" fill={C_FAV} />
                        <Bar dataKey="Neutral" stackId="a" fill={C_NEU} />
                        <Bar dataKey="Desfavorable" stackId="a" fill={C_DESF} radius={[0, 4, 4, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="overflow-x-auto mt-3">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-left text-xs text-gray-500 border-b border-line">
                          <th className="py-2 pr-3">Dimensión</th><th className="py-2 px-3 text-right">Promedio</th>
                          <th className="py-2 px-3 text-right">% favorable</th><th className="py-2 px-3 text-right">% desfavorable</th>
                          {comp && <th className="py-2 pl-3 text-right">vs {comp.nombre}</th>}
                        </tr>
                      </thead>
                      <tbody>
                        {[...dims].sort((a, b) => b.fav - a.fav).map((d) => (
                          <tr key={d.dimension} className="border-b border-line last:border-b-0">
                            <td className="py-2 pr-3 font-medium text-gray-700">{d.dimension}</td>
                            <td className="py-2 px-3 text-right">{d1(d.promedio)}</td>
                            <td className="py-2 px-3 text-right"><span className={`px-2 py-0.5 rounded ${colorFav(d.fav)}`}>{p0(d.fav)}</span></td>
                            <td className="py-2 px-3 text-right text-gray-600">{p0(d.desf)}</td>
                            {comp && <td className="py-2 pl-3 text-right"><Delta actual={d.fav} anterior={dimsComp[d.dimension]} /></td>}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>

                {!area && calor.length > 0 && (
                  <Card title="% favorable por área">
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="text-left text-gray-500 border-b border-line">
                            <th className="py-2 pr-3">Área</th><th className="py-2 px-2 text-center">n</th><th className="py-2 px-2 text-center">Total</th>
                            {nombresDims.map((d) => <th key={d} className="py-2 px-2 text-center font-medium">{d}</th>)}
                          </tr>
                        </thead>
                        <tbody>
                          {calor.map((c) => (
                            <tr key={c.area} className="border-b border-line last:border-b-0">
                              <td className="py-1.5 pr-3 font-medium text-gray-700 whitespace-nowrap">{c.area}</td>
                              <td className="py-1.5 px-2 text-center text-gray-500">{c.n}</td>
                              {c.ds ? (
                                <>
                                  <td className="py-1 px-1"><div className={`rounded text-center py-1 font-semibold ${colorFav(c.total)}`}>{p0(c.total)}</div></td>
                                  {nombresDims.map((d) => <td key={d} className="py-1 px-1"><div className={`rounded text-center py-1 ${colorFav(c.ds[d])}`}>{p0(c.ds[d])}</div></td>)}
                                </>
                              ) : (
                                <td colSpan={nombresDims.length + 1} className="py-1.5 px-2 text-gray-400 italic">Menos de {MIN_GRUPO} respuestas (no se muestra por anonimato)</td>
                              )}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <p className="text-[11px] text-gray-400 mt-2">Verde: 60% o más · Amarillo: 45 a 59% · Rojo: menos de 45%</p>
                  </Card>
                )}

                <Card title="Por pregunta">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-left text-xs text-gray-500 border-b border-line">
                          <th className="py-2 pr-3">Pregunta</th><th className="py-2 px-3 w-56">Distribución</th>
                          <th className="py-2 px-3 text-right">Prom.</th><th className="py-2 pl-3 text-right">% fav.</th>
                        </tr>
                      </thead>
                      <tbody>
                        {nombresDims.map((dim) => (
                          <PreguntasDeDimension key={dim} dim={dim} preguntas={preguntas.filter((q) => q.dimension === dim)} />
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>

                {opciones.length > 0 && (
                  <Card title="Otras preguntas">
                    <div className="grid md:grid-cols-2 gap-4">
                      {opciones.map((o) => {
                        const total = o.conteo.reduce((s, [, n]) => s + n, 0)
                        return (
                          <div key={o.id}>
                            <p className="text-xs font-semibold text-gray-700 mb-2">{o.texto}</p>
                            {o.conteo.slice(0, 8).map(([op, n]) => (
                              <div key={op} className="flex items-center gap-2 text-xs mb-1">
                                <span className="w-40 truncate text-gray-600" title={op}>{op}</span>
                                <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden"><div className="h-full bg-brand-400" style={{ width: `${(n / total) * 100}%` }} /></div>
                                <span className="w-10 text-right text-gray-500">{n}</span>
                              </div>
                            ))}
                          </div>
                        )
                      })}
                    </div>
                  </Card>
                )}

                {textos.map((t) => (
                  <Card key={t.id} title={<span className="flex items-center gap-2"><MessageSquare className="w-4 h-4 text-gray-400" />{t.texto} <span className="text-gray-400 font-normal">({t.respuestas.length})</span></span>}>
                    {t.respuestas.length ? (
                      <ul className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
                        {t.respuestas.map((c, i) => <li key={i} className="text-sm text-gray-700 bg-gray-50 rounded-lg px-3 py-2">{c}</li>)}
                      </ul>
                    ) : <p className="text-sm text-gray-400">Sin comentarios.</p>}
                  </Card>
                ))}

                <p className="text-xs text-gray-400">
                  % favorable = De acuerdo + Totalmente de acuerdo (4 y 5). eNPS = % que responde 9-10 menos % que responde 0-6.
                  {enc.subido_por && ` · Importada por ${enc.subido_por}`}
                </p>
              </>
            )}
          </>
        )}
      </div>

      {importando && (
        <aside className="w-full xl:w-[420px] shrink-0 xl:sticky xl:top-4">
          <ImportarPanel autor={autor} onClose={() => setImportando(false)}
            onSaved={() => { setImportando(false); setLoading(true); setSelId(null); setRecarga((n) => n + 1) }} />
        </aside>
      )}
    </div>
  )
}

function PreguntasDeDimension({ dim, preguntas }) {
  return (
    <>
      <tr className="bg-gray-50"><td colSpan={4} className="py-1.5 px-2 text-xs font-semibold text-gray-600">{dim}</td></tr>
      {preguntas.map((q) => (
        <tr key={q.id} className="border-b border-line last:border-b-0">
          <td className="py-2 pr-3 pl-2 text-gray-700">{q.texto}</td>
          <td className="py-2 px-3">
            <div className="flex h-3 rounded-full overflow-hidden bg-gray-100" title={`Favorable ${p0(q.fav)} · Neutral ${p0(q.neu)} · Desfavorable ${p0(q.desf)}`}>
              <div style={{ width: `${q.fav || 0}%`, background: C_FAV }} />
              <div style={{ width: `${q.neu || 0}%`, background: C_NEU }} />
              <div style={{ width: `${q.desf || 0}%`, background: C_DESF }} />
            </div>
          </td>
          <td className="py-2 px-3 text-right text-gray-600">{d1(q.promedio)}</td>
          <td className="py-2 pl-3 text-right"><span className={`px-2 py-0.5 rounded ${colorFav(q.fav)}`}>{p0(q.fav)}</span></td>
        </tr>
      ))}
    </>
  )
}
