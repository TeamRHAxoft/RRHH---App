import { useState } from 'react'
import { ArrowDown, ArrowUp, ClipboardPaste, Eye, ListChecks, Plus, Trash2, X } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import HojaFormulario from './HojaFormulario'
import { TIPOS, DATOS, CONFIRMA, inicial, leerPreguntas, llevaOpciones, nuevoId } from '../../lib/formularios'

const input = 'border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400 bg-white'

/** RRHH arma las preguntas de un envío. Los que ya se terminaron conservan las preguntas que tenían.
    propuesta: lo que se leyó de un archivo, { archivo, campos, intro, omitidas }. No se guarda hasta que RRHH lo revisa. */
export default function ArmarFormulario({ envio, formulario, propuesta, onClose, onGuardado }) {
  const [intro, setIntro] = useState((propuesta || formulario)?.intro || '')
  const [campos, setCampos] = useState(() => (propuesta?.campos || (formulario?.campos?.length ? formulario.campos : inicial(envio.id))).map((c) => ({ ...c, lineas: (c.opciones || []).join('\n') })))
  const [pegado, setPegado] = useState(null)
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [cambio, setCambio] = useState(!!propuesta)
  const tocar = (f) => { setCampos(f); setCambio(true); setError('') }
  const set = (id, x) => tocar((cs) => cs.map((c) => (c.id === id ? { ...c, ...x } : c)))
  const mover = (i, d) => tocar((cs) => { const n = [...cs]; [n[i], n[i + d]] = [n[i + d], n[i]]; return n })
  const cerrar = () => { if (!cambio || confirm('Hay cambios sin guardar. ¿Cerrar igual?')) onClose() }

  const [viendo, setViendo] = useState(false)
  const [prueba, setPrueba] = useState({})
  const limpios = () => campos.map(({ lineas, ...c }) => {
      const r = { id: c.id, tipo: c.tipo, texto: c.texto.trim() }
      if (c.ayuda?.trim()) r.ayuda = c.ayuda.trim()
      if (c.obligatorio && c.tipo !== 'titulo') r.obligatorio = true
      if (c.tipo === 'dato') r.dato = c.dato || DATOS[0].id
      if (llevaOpciones(c.tipo)) r.opciones = [...new Set(lineas.split('\n').map((o) => o.trim()).filter(Boolean))]
      return r
    })
  const guardar = async () => {
    const listos = limpios()
    const sinTexto = listos.findIndex((c) => !c.texto)
    const sinOpciones = listos.find((c) => c.opciones && c.opciones.length < 2)
    if (sinTexto >= 0) { setError(`Falta escribir la pregunta ${sinTexto + 1}.`); return }
    if (sinOpciones) { setError(`«${sinOpciones.texto}» necesita al menos dos opciones, una por renglón.`); return }
    setGuardando(true)
    const { error: e } = await supabase.from('ingreso_formularios').upsert([{ tipo: envio.id, intro: intro.trim(), campos: listos, updated_at: new Date().toISOString() }], { onConflict: 'tipo' })
    setGuardando(false)
    if (e) { setError(`No se guardó: ${e.message}`); return }
    await onGuardado(); onClose()
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50 p-4">
      <div role="dialog" aria-label={`Preguntas de ${envio.titulo}`} className="bg-white rounded-2xl shadow-xl w-full max-w-4xl max-h-[92vh] flex flex-col">
        <div className="flex items-start justify-between p-5 border-b">
          <div><h3 className="font-bold text-ink">Preguntas de «{envio.titulo}»</h3><p className="text-sm text-ink-2">Lo completa {envio.para === 'lider' ? 'el líder' : 'el colaborador'} desde la app. Sirve para todos los ingresos.</p></div>
          <button onClick={cerrar} aria-label="Cerrar" className="text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
        </div>
        <div className="p-5 space-y-4 overflow-y-auto">
          {propuesta && (
            <div role="status" className="text-sm text-ink bg-brand-50 rounded-lg px-4 py-3 space-y-1">
              <p><b>Encontré {propuesta.campos.filter((c) => c.tipo !== 'titulo').length} preguntas en «{propuesta.archivo}».</b> Revisalas, corregí lo que haga falta y tocá Guardar.</p>
              {propuesta.omitidas.length > 0 && <p>No agregué {propuesta.omitidas.map((o) => `«${o}»`).join(' ni ')}: la app ya guarda quién lo completó y qué día.</p>}
              {formulario && <p>Al guardar, reemplazan las {formulario.campos.filter((c) => c.tipo !== 'titulo').length} preguntas que tenías. Los formularios ya terminados no cambian.</p>}
            </div>
          )}
          {viendo ? <HojaFormulario campos={limpios()} intro={intro} valores={{ ...Object.fromEntries(campos.filter((c) => c.tipo === 'dato').map((c) => [c.id, 'Se completa solo'])), ...prueba }} onChange={(id, v) => setPrueba((x) => ({ ...x, [id]: v }))} /> : <>
          <label className="block text-sm font-medium text-gray-700">Texto de presentación (opcional)
            <textarea rows={2} maxLength={3000} value={intro} onChange={(e) => { setIntro(e.target.value); setCambio(true) }} className={`${input} w-full mt-1 font-normal`} /></label>
          <ol className="space-y-3">
            {campos.map((c, i) => {
              const fija = c.id === CONFIRMA
              return (
                <li key={c.id} className="border border-line rounded-xl p-3 space-y-2">
                  <div className="flex items-start gap-2">
                    <span className="text-xs font-bold text-ink-3 w-5 pt-2.5">{i + 1}</span>
                    <input value={c.texto} maxLength={500} onChange={(e) => set(c.id, { texto: e.target.value })} aria-label={`Pregunta ${i + 1}`} placeholder={c.tipo === 'titulo' ? 'Título de la sección' : 'Pregunta'} className={`${input} flex-1 min-w-0 ${c.tipo === 'titulo' ? 'font-bold' : ''}`} />
                    <button type="button" disabled={!i} onClick={() => mover(i, -1)} aria-label={`Subir la pregunta ${i + 1}`} title="Subir" className="p-2 text-gray-500 hover:text-brand-600 disabled:opacity-30"><ArrowUp className="w-4 h-4" /></button>
                    <button type="button" disabled={i === campos.length - 1} onClick={() => mover(i, 1)} aria-label={`Bajar la pregunta ${i + 1}`} title="Bajar" className="p-2 text-gray-500 hover:text-brand-600 disabled:opacity-30"><ArrowDown className="w-4 h-4" /></button>
                    <button type="button" disabled={fija} onClick={() => tocar((cs) => cs.filter((x) => x.id !== c.id))} aria-label={`Sacar la pregunta ${i + 1}`} title={fija ? 'Esta pregunta es fija' : 'Sacar'} className="p-2 text-gray-400 hover:text-red-500 disabled:opacity-30"><Trash2 className="w-4 h-4" /></button>
                  </div>
                  {fija ? <p className="pl-7 text-xs text-ink-2">Sí o no, obligatoria. Actualiza el período de prueba en la planilla de Ingresos.</p> : (
                    <div className="pl-7 flex flex-wrap items-center gap-3">
                      <select value={c.tipo} onChange={(e) => set(c.id, { tipo: e.target.value })} aria-label={`Tipo de la pregunta ${i + 1}`} className={input}>{TIPOS.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}</select>
                      {c.tipo === 'dato' && <select value={c.dato || DATOS[0].id} onChange={(e) => set(c.id, { dato: e.target.value })} aria-label={`Dato de la pregunta ${i + 1}`} className={input}>{DATOS.map((d) => <option key={d.id} value={d.id}>{d.nombre}</option>)}</select>}
                      {c.tipo !== 'titulo' && <label className="flex items-center gap-2 text-sm text-gray-700"><input type="checkbox" checked={!!c.obligatorio} onChange={(e) => set(c.id, { obligatorio: e.target.checked })} />Obligatoria</label>}
                      {llevaOpciones(c.tipo) && <textarea rows={3} value={c.lineas} maxLength={3000} onChange={(e) => set(c.id, { lineas: e.target.value })} aria-label={`Opciones de la pregunta ${i + 1}`} placeholder="Una opción por renglón" className={`${input} w-full`} />}
                    </div>
                  )}
                </li>
              )
            })}
          </ol>
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={() => tocar((cs) => [...cs, { id: nuevoId(), tipo: 'parrafo', texto: '', lineas: '' }])} className="flex items-center gap-1.5 border border-dashed border-brand-300 text-brand-600 rounded-lg px-4 py-2 text-sm font-medium hover:bg-brand-50"><Plus className="w-4 h-4" />Agregar pregunta</button>
            {pegado === null && <button type="button" onClick={() => setPegado('')} className="flex items-center gap-1.5 border border-dashed border-brand-300 text-brand-600 rounded-lg px-4 py-2 text-sm font-medium hover:bg-brand-50"><ClipboardPaste className="w-4 h-4" />Pegar varias juntas</button>}
          </div>
          {pegado !== null && (
            <div className="bg-gray-50 rounded-xl p-3 space-y-2">
              <textarea autoFocus rows={5} value={pegado} onChange={(e) => setPegado(e.target.value)} aria-label="Pegar preguntas" placeholder="Pegá las preguntas desde Word o Excel, una por renglón" className={`${input} w-full`} />
              <div className="flex gap-2">
                <button type="button" disabled={!leerPreguntas(pegado).length} onClick={() => { tocar((cs) => [...cs, ...leerPreguntas(pegado).map((c) => ({ ...c, lineas: '' }))]); setPegado(null) }} className="bg-brand-600 text-white text-sm font-medium px-4 py-2 rounded-lg disabled:opacity-50">Agregar {leerPreguntas(pegado).length || ''} preguntas</button>
                <button type="button" onClick={() => setPegado(null)} className="text-sm text-gray-600 px-3">Cancelar</button>
              </div>
            </div>
          )}
          </>}
        </div>
        <div className="border-t p-4 flex flex-wrap items-center justify-end gap-3">
          <button type="button" onClick={() => setViendo(!viendo)} className="mr-auto flex items-center gap-1.5 border border-brand-600 text-brand-600 rounded-lg px-4 py-2 text-sm font-medium hover:bg-brand-50">{viendo ? <ListChecks className="w-4 h-4" /> : <Eye className="w-4 h-4" />}{viendo ? 'Volver a las preguntas' : 'Ver cómo queda'}</button>
          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
          <button type="button" onClick={cerrar} className="border border-gray-300 text-gray-700 rounded-lg px-4 py-2 text-sm hover:bg-gray-50">Cancelar</button>
          <button type="button" disabled={guardando} onClick={guardar} className="bg-brand-600 hover:bg-brand-700 text-white rounded-lg px-5 py-2 text-sm font-medium disabled:opacity-50">{guardando ? 'Guardando...' : 'Guardar'}</button>
        </div>
      </div>
    </div>
  )
}
