import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabase'
import { X, Upload, FileText, AlertTriangle } from 'lucide-react'
import { useListas } from '../../lib/listas'
import { ingresosActivos, filasDeArchivo, filasDeIngresos, planDeCarga, cambia, DE_LA_BASE } from '../../lib/cargaOrganigrama'

const MAX_MB = 30
const campo = 'w-full border border-gray-300 rounded-lg px-2 py-1.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand-400 disabled:bg-gray-50 disabled:text-ink-3'

/** origen: 'archivo' (Visio o PDF) o 'ingresos'. Siempre se revisa antes de guardar. */
export default function CargarPersonas({ origen, personas, onClose, onGuardado }) {
  const { listas } = useListas()
  const [filas, setFilas] = useState(null)
  const [archivo, setArchivo] = useState('')
  const [leyendo, setLeyendo] = useState(origen === 'ingresos')
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')

  const leerIngresos = async () => {
    const [i, e] = await Promise.all([supabase.from('ingresos').select('*'), supabase.from('egresos').select('*')])
    if (i.error || e.error) throw new Error(`No se pudieron leer los ingresos: ${(i.error || e.error).message}`)
    return ingresosActivos(i.data, e.data)
  }
  useEffect(() => {
    if (origen !== 'ingresos') return
    let vivo = true
    leerIngresos().then((a) => vivo && setFilas(filasDeIngresos(a, personas))).catch((e) => vivo && setError(e.message)).finally(() => vivo && setLeyendo(false))
    return () => { vivo = false }
  }, [origen, personas])

  const elegir = async (e) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    setError(''); setFilas(null); setArchivo(f.name)
    if (f.size > MAX_MB * 1024 * 1024) { setError(`El archivo supera los ${MAX_MB} MB.`); return }
    setLeyendo(true)
    try {
      const { leerOrganigrama } = await import('../../lib/leerOrganigrama')
      const leidas = await leerOrganigrama(f, listas.area)
      setFilas(filasDeArchivo(leidas, personas, await leerIngresos()))
    } catch (err) { setError(err.message) }
    setLeyendo(false)
  }

  const cambiar = (clave, x) => setFilas((fs) => fs.map((f) => (f.clave === clave ? { ...f, ...x } : f)))
  const guardar = async () => {
    const plan = planDeCarga(filas, personas)
    if (plan.error) { setError(plan.error); return }
    setGuardando(true); setError('')
    if (plan.agregar.length) {
      const { error: err } = await supabase.from('organigrama_personas').insert(plan.agregar)
      if (err) { setError(`No se guardó nada: ${err.message}`); setGuardando(false); return }
    }
    const fallas = []
    for (const a of plan.actualizar) {
      const { error: err } = await supabase.from('organigrama_personas').update({ ...a.datos, updated_at: new Date() }).eq('id', a.id)
      if (err) fallas.push(a.nombre)
    }
    if (fallas.length) alert(`No se pudo actualizar a: ${fallas.join(', ')}. El resto quedó guardado.`)
    onGuardado()
  }

  const enArchivo = new Set((filas || []).map((f) => f.existente?.id).filter(Boolean))
  const otros = personas.filter((p) => !enArchivo.has(p.id))
  const elegidas = (filas || []).filter((f) => f.incluir)
  const nuevas = elegidas.filter((f) => !f.existente).length
  const sinJefe = elegidas.filter((f) => !f.jefe && !f.existente?.reporta_a).length
  const dudosas = (filas || []).filter((f) => f.dudosa).length
  const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`

  return (
    <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50 p-4">
      <div role="dialog" aria-label="Cargar personas al organigrama" className="bg-white rounded-2xl shadow-xl w-full max-w-6xl max-h-[92vh] flex flex-col">
        <div className="flex items-start justify-between p-5 border-b">
          <div>
            <h3 className="font-bold text-ink">{origen === 'archivo' ? 'Cargar desde un Visio o PDF' : 'Traer personas de Ingresos'}</h3>
            <p className="text-sm text-ink-2">{origen === 'archivo' ? 'La app lee nombres, puestos y quién reporta a quién. Vos lo revisás antes de guardar.' : 'Quienes ingresaron, siguen en la empresa y todavía no están en el organigrama.'}</p>
          </div>
          <button onClick={onClose} aria-label="Cerrar" className="text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
        </div>
        <div className="p-5 space-y-4 overflow-y-auto">
          {origen === 'archivo' && (
            <label className="flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-line hover:border-brand-400 py-4 text-sm font-semibold text-brand-600 cursor-pointer focus-within:ring-2 focus-within:ring-brand-400">
              {archivo ? <FileText className="w-4 h-4" /> : <Upload className="w-4 h-4" />}
              {leyendo ? 'Leyendo el archivo...' : archivo ? `${archivo} · Elegir otro` : 'Elegir archivo (.vsdx o .pdf)'}
              <input type="file" accept=".vsdx,.vsdm,.vsd,.pdf" disabled={leyendo || guardando} onChange={elegir} className="sr-only" aria-label="Archivo del organigrama" />
            </label>
          )}
          {origen === 'ingresos' && leyendo && <p className="text-sm text-ink-2 text-center py-6">Cargando...</p>}
          {filas?.length === 0 && <p className="text-sm text-ink-2 text-center py-6">Ya están todos en el organigrama.</p>}
          {filas?.length > 0 && (
            <>
              <p className="text-sm text-ink">
                <strong>{plural(nuevas, 'persona nueva', 'personas nuevas')}</strong>
                {elegidas.length > nuevas && <> y <strong>{plural(elegidas.length - nuevas, 'que ya estaba y se actualiza', 'que ya estaban y se actualizan')}</strong></>}.
                {sinJefe > 0 && ` ${plural(sinJefe, 'no reporta a nadie: queda arriba de todo', 'no reportan a nadie: quedan arriba de todo')}.`}
              </p>
              {dudosas > 0 && (
                <p className="text-sm text-yellow-900 bg-yellow-50 border border-yellow-200 rounded-lg px-3 py-2 flex gap-2"><AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  {plural(dudosas, 'recuadro no parece una persona (puede ser un área) y quedó sin marcar', 'recuadros no parecen personas (pueden ser áreas) y quedaron sin marcar')}. Si lo dejás así, su equipo pasa a reportar al de más arriba.</p>
              )}
              <div className="border border-line rounded-xl overflow-x-auto">
                <table className="w-full text-sm" style={{ minWidth: 900 }}>
                  <thead><tr className="text-left text-xs">{['', 'Nombre y apellido', 'Puesto', 'Área', 'Reporta a', 'Estado'].map((t, i) => <th key={i} className="px-2 py-2 bg-gray-50 font-semibold">{t}</th>)}</tr></thead>
                  <tbody>
                    {filas.map((f) => {
                      const apagada = !f.incluir
                      return (
                        <tr key={f.clave} className={`border-t border-gray-100 ${apagada ? 'opacity-60' : ''}`}>
                          <td className="px-2 py-1.5"><input type="checkbox" checked={f.incluir} onChange={(e) => cambiar(f.clave, { incluir: e.target.checked })} aria-label={`Incluir a ${f.nombre}`} /></td>
                          <td className="px-2 py-1.5"><input value={f.nombre} maxLength={150} disabled={apagada || !!f.existente} onChange={(e) => cambiar(f.clave, { nombre: e.target.value })} aria-label="Nombre y apellido" className={campo} /></td>
                          <td className="px-2 py-1.5"><input value={f.puesto} maxLength={150} disabled={apagada} onChange={(e) => cambiar(f.clave, { puesto: e.target.value })} aria-label={`Puesto de ${f.nombre}`} className={campo} /></td>
                          <td className="px-2 py-1.5"><input value={f.area} maxLength={100} disabled={apagada} list="carga-areas" onChange={(e) => cambiar(f.clave, { area: e.target.value })} aria-label={`Área de ${f.nombre}`} className={campo} /></td>
                          <td className="px-2 py-1.5">
                            <select value={f.jefe} onChange={(e) => cambiar(f.clave, { jefe: e.target.value })} aria-label={`A quién reporta ${f.nombre}`} className={campo}>
                              <option value="">{f.existente?.reporta_a ? '— Dejar como está —' : '— Nadie —'}</option>
                              {filas.filter((x) => x.clave !== f.clave).map((x) => <option key={x.clave} value={x.clave}>{x.nombre}</option>)}
                              {otros.map((p) => <option key={p.id} value={DE_LA_BASE + p.id}>{p.nombre}</option>)}
                            </select>
                          </td>
                          <td className="px-2 py-1.5 text-xs text-ink-2">
                            {f.dudosa ? 'Revisar' : !f.existente ? 'Nueva' : cambia(f, filas) ? 'Ya está: se actualiza' : 'Ya está, sin cambios'}
                            {f.nota && <span className="block text-brand-700">{f.nota}</span>}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
                <datalist id="carga-areas">{listas.area.map((a) => <option key={a} value={a} />)}</datalist>
              </div>
              {origen === 'archivo' && otros.length > 0 && <p className="text-xs text-ink-2">Están en el organigrama pero no en el archivo, y no se tocan: {otros.map((p) => p.nombre).join(', ')}.</p>}
            </>
          )}
        </div>
        <div className="p-5 border-t space-y-3">
          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
          <div className="flex justify-end gap-3">
            <button onClick={onClose} className="border border-gray-300 text-gray-700 rounded-lg px-5 py-2 text-sm hover:bg-gray-50">Cancelar</button>
            {filas?.length > 0 && <button onClick={guardar} disabled={guardando || leyendo || !elegidas.length} className="bg-brand-600 hover:bg-brand-700 text-white rounded-lg px-5 py-2 text-sm font-medium disabled:opacity-50">{guardando ? 'Guardando...' : `Guardar (${elegidas.length})`}</button>}
          </div>
        </div>
      </div>
    </div>
  )
}
