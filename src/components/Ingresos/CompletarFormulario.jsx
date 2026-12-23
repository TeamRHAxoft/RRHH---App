import { Fragment, useState } from 'react'
import { Check, FileText, X } from 'lucide-react'
import { agrupar, faltantes } from '../../lib/formularios'

const input = 'w-full border border-gray-300 rounded-lg px-3 py-2 text-sm font-normal focus:outline-none focus:ring-2 focus:ring-brand-400 bg-white disabled:bg-gray-50 disabled:text-gray-700'

function Campo({ c, etiqueta = c.texto, valor, onChange, falta, bloqueado }) {
  if (c.tipo === 'titulo') return <h4 className="font-bold text-brand-600 border-b border-line pb-1 pt-2">{c.texto}</h4>
  const props = { disabled: bloqueado, 'aria-label': c.texto, className: `${input} ${falta ? '!border-red-400' : ''}` }
  const elegir = (opciones, varias) => (
    <div role="group" aria-label={c.texto} className="flex flex-wrap gap-2">
      {opciones.map(([v, t]) => {
        const activo = varias ? (valor || []).includes(v) : valor === v
        return (
          <button key={v} type="button" disabled={bloqueado} aria-pressed={activo}
            onClick={() => onChange(varias ? (activo ? valor.filter((x) => x !== v) : [...(valor || []), v]) : activo ? '' : v)}
            className={`px-3 py-1.5 rounded-lg text-sm border text-left ${activo ? 'bg-brand-600 border-brand-600 text-white font-semibold' : `bg-white text-ink ${falta ? 'border-red-400' : 'border-gray-300'} ${bloqueado ? 'opacity-60' : 'hover:border-brand-400'}`}`}>{t}</button>
        )
      })}
    </div>
  )
  return (
    <div className="space-y-1.5">
      <p className="text-sm font-semibold text-ink">{etiqueta}{c.obligatorio && <span className="text-red-600"> *</span>}</p>
      {c.ayuda && <p className="text-xs text-ink-2 whitespace-pre-line">{c.ayuda}</p>}
      {c.tipo === 'parrafo' ? <textarea rows={3} maxLength={5000} value={valor || ''} onChange={(e) => onChange(e.target.value)} {...props} />
        : c.tipo === 'fecha' ? <input type="date" value={valor || ''} onChange={(e) => onChange(e.target.value)} {...props} className={`${props.className} !w-44`} />
          : c.tipo === 'si_no' ? elegir([['si', 'Sí'], ['no', 'No']])
            : c.tipo === 'puntaje' ? elegir(['1', '2', '3', '4', '5'].map((n) => [n, n]))
              : c.tipo === 'opcion' || c.tipo === 'varias' ? elegir((c.opciones || []).map((o) => [o, o]), c.tipo === 'varias')
                : <input maxLength={500} value={valor || ''} onChange={(e) => onChange(e.target.value)} {...props} />}
      {falta && <p className="text-xs text-red-600">Falta completar.</p>}
    </div>
  )
}

/** Ventana para responder un formulario o verlo terminado. onGuardar(respuestas, terminado) tira error si no se pudo. */
export default function CompletarFormulario({ titulo, persona, intro, campos, respuestas, terminado, nota, vistaPrevia, onGuardar, onPdf, onReabrir, onClose }) {
  const [valores, setValores] = useState(respuestas)
  const [cambio, setCambio] = useState(false)
  const [revisar, setRevisar] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [aviso, setAviso] = useState(null) // { ok, texto }
  const faltan = faltantes(campos, valores)

  const guardar = async (terminar) => {
    if (terminar && faltan.length) { setRevisar(true); setAviso({ texto: `Falta completar: ${faltan.map((c) => c.texto).join(', ')}.` }); return }
    if (terminar && !confirm('¿Terminar el formulario? Después no se puede cambiar; si hay un error, RRHH lo vuelve a abrir.')) return
    setGuardando(true); setAviso(null)
    try { await onGuardar(valores, terminar); setCambio(false); setAviso({ ok: true, texto: terminar ? 'Listo, quedó terminado.' : 'Borrador guardado.' }) } catch (e) { setAviso({ texto: e.message }) }
    setGuardando(false)
  }
  const campo = (c, etiqueta) => (
    <Campo key={c.id} c={c} etiqueta={etiqueta} valor={valores[c.id]} bloqueado={terminado || guardando} falta={revisar && !terminado && faltan.includes(c)}
      onChange={(v) => { setValores((x) => ({ ...x, [c.id]: v })); setCambio(true); setAviso(null) }} />
  )
  const accion = async (f) => { setGuardando(true); setAviso(null); try { await f() } catch (e) { setAviso({ texto: e.message }) } setGuardando(false) }
  const cerrar = () => { if (!cambio || vistaPrevia || confirm('Hay cambios sin guardar. ¿Cerrar igual?')) onClose() }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50 p-4">
      <div role="dialog" aria-label={titulo} className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[92vh] flex flex-col">
        <div className="flex items-start justify-between p-5 border-b">
          <div><h3 className="font-bold text-ink">{titulo}</h3><p className="text-sm text-ink-2">{persona}</p></div>
          <button onClick={cerrar} aria-label="Cerrar" className="text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
        </div>
        <div className="p-5 space-y-5 overflow-y-auto">
          {nota && <p className="text-sm text-green-800 bg-green-50 rounded-lg px-3 py-2">{nota}</p>}
          {intro && <p className="text-sm text-ink whitespace-pre-line">{intro}</p>}
          {agrupar(campos).map((b, i) => (b.tipo === 'titulo' ? <Campo key={i} c={b} />
            : b.tipo !== 'tabla' ? <Fragment key={i}>{(b.campos || [b.c]).map((c) => campo(c))}</Fragment>
              : <div key={i} className="divide-y divide-line">{b.filas.map(({ c, nota }) => <div key={c.id} className="grid sm:grid-cols-2 gap-3 py-3">{campo(c)}{nota && campo(nota, b.notas)}</div>)}</div>))}
        </div>
        <div className="border-t p-4 space-y-3">
          {aviso && <p role={aviso.ok ? 'status' : 'alert'} className={`text-sm ${aviso.ok ? 'text-green-700' : 'text-red-600'}`}>{aviso.texto}</p>}
          {vistaPrevia && !terminado && <p className="text-sm text-ink-2">Vista previa: podés probar el formulario, pero no se guarda.</p>}
          <div className="flex flex-wrap gap-3 justify-end">
            <button type="button" disabled={guardando || cambio} title={cambio ? 'Guardá primero' : undefined} onClick={() => accion(onPdf)} className="flex items-center gap-1.5 border border-gray-300 text-gray-700 rounded-lg px-4 py-2 text-sm hover:bg-gray-50 disabled:opacity-50"><FileText className="w-4 h-4" />Descargar PDF</button>
            {terminado ? onReabrir && <button type="button" disabled={guardando} onClick={() => confirm('¿Volver a abrirlo para corregir? Va a figurar sin responder hasta que se termine de nuevo.') && accion(onReabrir)} className="border border-gray-300 text-gray-700 rounded-lg px-4 py-2 text-sm hover:bg-gray-50 disabled:opacity-50">Volver a abrir</button>
              : <>
                <button type="button" disabled={guardando || vistaPrevia} onClick={() => guardar(false)} className="border border-brand-600 text-brand-600 rounded-lg px-4 py-2 text-sm font-medium hover:bg-brand-50 disabled:opacity-50">Guardar borrador</button>
                <button type="button" disabled={guardando || vistaPrevia} onClick={() => guardar(true)} className="flex items-center gap-1.5 bg-brand-600 hover:bg-brand-700 text-white rounded-lg px-4 py-2 text-sm font-medium disabled:opacity-50"><Check className="w-4 h-4" />Terminar</button>
              </>}
          </div>
        </div>
      </div>
    </div>
  )
}
