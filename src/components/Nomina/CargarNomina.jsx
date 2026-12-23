import { useState } from 'react'
import { X, Upload, FileText } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useListas } from '../../lib/listas'
import { COLUMNAS, NOMBRE_CAMPO, leerNomina, personasDeArchivo, tieneNombre, compararArchivo, diferencias, planDe, guardarPlan } from '../../lib/nomina'
import { hoy, fecha } from '../../lib/enviosIngreso'

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`
const campo = 'border border-gray-300 rounded-lg px-2 py-1.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand-400'
const mostrar = (d, v) => (d.campo === 'fecha_ingreso' && v ? fecha(v) : v || 'sin dato')

/** Revisar antes de guardar. Sin `inicial` se elige un Excel; con `inicial`, son las novedades de Ingresos y Promociones. */
export default function CargarNomina({ personas, inicial, onClose, onGuardado }) {
  const { listas } = useListas()
  const [archivo, setArchivo] = useState('')
  const [hoja, setHoja] = useState(null) // { titulos, filas, mapa }
  const [datos, setDatos] = useState(inicial ? { filas: inicial, faltan: [] } : null)
  const [dia, setDia] = useState(hoy())
  const [ocupado, setOcupado] = useState('')
  const [error, setError] = useState('')

  const comparar = (h) => { setHoja(h); setDatos(tieneNombre(h.mapa) ? compararArchivo(personasDeArchivo(h, listas), personas) : null) }
  const elegir = async (e) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    setError(''); setHoja(null); setDatos(null); setArchivo(f.name)
    if (f.size > 20 * 1024 * 1024) { setError('El archivo supera los 20 MB.'); return }
    setOcupado('leyendo')
    try { comparar(await leerNomina(await f.arrayBuffer(), f.name)) } catch (err) { setError(err.message) }
    setOcupado('')
  }
  const cambiarColumna = (id, v) => {
    const mapa = { ...hoja.mapa }
    if (v === '') delete mapa[id]; else mapa[id] = Number(v)
    if (v !== '' && id === 'completo') { delete mapa.nombre; delete mapa.apellido }
    if (v !== '' && ['nombre', 'apellido'].includes(id)) delete mapa.completo
    comparar({ ...hoja, mapa })
  }
  const cambiarFila = (clave, x) => setDatos((d) => ({ ...d, filas: d.filas.map((f) => (f.clave === clave ? { ...f, ...x } : f)) }))

  const filas = (datos?.filas || []).map((f) => ({ ...f, difs: f.existente ? diferencias(f.existente, f.nueva) : [] }))
  const nuevas = filas.filter((f) => !f.existente)
  const cambian = filas.filter((f) => f.existente && f.difs.length)
  const iguales = filas.length - nuevas.length - cambian.length
  const elegidas = [...nuevas, ...cambian].filter((f) => f.incluir)
  const usadas = new Set(filas.map((f) => f.existente?.id).filter(Boolean))
  const faltan = (datos?.faltan || []).filter((p) => !usadas.has(p.id))

  const guardar = async () => {
    const ids = elegidas.map((f) => f.existente?.id).filter(Boolean)
    const repetida = ids.find((id, i) => ids.indexOf(id) !== i)
    if (repetida) { setError(`Hay dos filas marcadas para ${personas.find((p) => p.id === repetida)?.nombre_apellido}. Dejá una sola.`); return }
    setOcupado('guardando'); setError('')
    try { await guardarPlan(supabase, planDe(elegidas, dia)); onGuardado() } catch (err) { setError(err.message); setOcupado('') }
  }
  const marcarTodas = (lista, incluir) => { const k = new Set(lista.map((f) => f.clave)); setDatos((d) => ({ ...d, filas: d.filas.map((f) => (k.has(f.clave) ? { ...f, incluir } : f)) })) }

  const bloque = (titulo, lista, detalle) => lista.length > 0 && (
    <section>
      <div className="flex items-center justify-between gap-3 mb-2">
        <h4 className="font-semibold text-ink">{titulo}</h4>
        <label className="flex items-center gap-2 text-sm text-ink-2"><input type="checkbox" checked={lista.every((f) => f.incluir)} onChange={(e) => marcarTodas(lista, e.target.checked)} />Marcar todas</label>
      </div>
      <ul className="border border-line rounded-xl divide-y divide-gray-100 max-h-80 overflow-y-auto">
        {lista.map((f) => (
          <li key={f.clave} className="flex items-start gap-3 px-3 py-2 text-sm">
            <input type="checkbox" checked={f.incluir} onChange={(e) => cambiarFila(f.clave, { incluir: e.target.checked })} aria-label={`Incluir a ${f.nueva.nombre_apellido}`} className="mt-1" />
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-ink">{f.nueva.nombre_apellido}{f.existente && f.parecidos.length > 0 && <span className="font-normal text-ink-2"> (en la nómina: {f.existente.nombre_apellido})</span>}</p>
              {detalle(f)}
              {f.notas.map((n) => <p key={n} className="text-xs text-yellow-900">{n}</p>)}
              {f.parecidos.length > 0 && (
                <label className="flex items-center gap-2 flex-wrap mt-1 text-yellow-900">Hay alguien parecido:
                  <select value={f.existente?.id || ''} onChange={(e) => cambiarFila(f.clave, { existente: f.parecidos.find((p) => p.id === e.target.value) || null, incluir: true })} aria-label={`¿Quién es ${f.nueva.nombre_apellido}?`} className={`${campo} text-ink`}>
                    <option value="">Es otra persona</option>
                    {f.parecidos.map((p) => <option key={p.id} value={p.id}>Es {p.nombre_apellido}</option>)}
                  </select>
                </label>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  )

  return (
    <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50 p-4">
      <div role="dialog" aria-label={inicial ? 'Traer novedades' : 'Subir la nómina'} className="bg-white rounded-2xl shadow-xl w-full max-w-3xl max-h-[92vh] flex flex-col">
        <div className="flex items-start justify-between p-5 border-b">
          <div>
            <h3 className="font-bold text-ink">{inicial ? 'Traer de Ingresos y Promociones' : 'Subir la nómina'}</h3>
            <p className="text-sm text-ink-2">{inicial ? 'Lo que se cargó en esas solapas y todavía no está en la nómina.' : 'La app compara el archivo con lo cargado y te muestra qué cambió antes de guardar.'}</p>
          </div>
          <button onClick={onClose} aria-label="Cerrar" className="text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
        </div>
        <div className="p-5 space-y-5 overflow-y-auto">
          {!inicial && (
            <label className="flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-line hover:border-brand-400 py-4 text-sm font-semibold text-brand-600 cursor-pointer focus-within:ring-2 focus-within:ring-brand-400">
              {archivo ? <FileText className="w-4 h-4" /> : <Upload className="w-4 h-4" />}
              {ocupado === 'leyendo' ? 'Leyendo el archivo...' : archivo ? `${archivo} · Elegir otro` : 'Elegir Excel (.xlsx o .csv)'}
              <input type="file" accept=".xlsx,.xlsm,.xls,.csv" disabled={!!ocupado} onChange={elegir} className="sr-only" aria-label="Archivo de la nómina" />
            </label>
          )}
          {!inicial && !hoja && <p className="text-sm text-ink-2">Sirve cualquier Excel con una persona por fila. Toma nombre, legajo, mail, fecha de ingreso, área, puesto, equipo y líder. El resto de las columnas, como sueldos o DNI, no se guarda.</p>}
          {hoja && (
            <details open={!tieneNombre(hoja.mapa)} className="border border-line rounded-xl p-3">
              <summary className="text-sm font-semibold text-ink cursor-pointer">{tieneNombre(hoja.mapa) ? 'Columnas que tomé del archivo' : 'No encontré la columna del nombre: elegila acá'}</summary>
              <div className="grid sm:grid-cols-2 gap-3 mt-3">
                {COLUMNAS.map((c) => (
                  <label key={c.id} className="text-sm text-ink-2">{c.nombre}
                    <select value={hoja.mapa[c.id] ?? ''} onChange={(e) => cambiarColumna(c.id, e.target.value)} className={`${campo} w-full mt-1 text-ink`}>
                      <option value="">No está</option>
                      {hoja.titulos.map((t, i) => <option key={i} value={i}>{t}</option>)}
                    </select>
                  </label>
                ))}
              </div>
            </details>
          )}
          {datos && filas.length === 0 && <p className="text-sm text-ink-2 text-center py-6">{inicial ? 'No hay novedades: la nómina está al día.' : 'No encontré personas en el archivo.'}</p>}
          {datos && filas.length > 0 && (
            <>
              <p role="status" className="text-sm text-ink"><b>{plural(nuevas.length, 'persona nueva', 'personas nuevas')}</b>, <b>{plural(cambian.length, 'con cambios', 'con cambios')}</b>{iguales > 0 && ` y ${plural(iguales, 'igual', 'iguales')}`}.</p>
              {bloque('Cambios', cambian, (f) => f.difs.map((d) => <p key={d.campo} className="text-ink"><span className="text-ink-2">{NOMBRE_CAMPO[d.campo]}:</span> {mostrar(d, d.antes)} → <b>{mostrar(d, d.despues)}</b></p>))}
              {!inicial && cambian.length > 0 && <label className="flex items-center gap-2 flex-wrap text-sm text-ink">Los cambios valen desde el <input type="date" value={dia} onChange={(e) => setDia(e.target.value || hoy())} aria-label="Fecha de los cambios" className={campo} /></label>}
              {bloque('Personas nuevas', nuevas, (f) => <p className="text-ink-2">{[f.nueva.puesto, f.nueva.area, f.nueva.equipo, f.nueva.lider && `Líder: ${f.nueva.lider}`, f.nueva.fecha_ingreso && `Ingreso: ${fecha(f.nueva.fecha_ingreso)}`].filter(Boolean).join(' · ') || 'Sin más datos'}</p>)}
              {faltan.length > 0 && (
                <div className="text-sm text-yellow-900 bg-yellow-50 border border-yellow-200 rounded-lg px-4 py-3">
                  <p><b>{plural(faltan.length, 'persona activa no está', 'personas activas no están')} en el archivo.</b> No las toco. Si se fueron, dales la baja desde su ficha:</p>
                  <p>{faltan.map((p) => p.nombre_apellido).join(', ')}.</p>
                </div>
              )}
            </>
          )}
        </div>
        <div className="p-5 border-t space-y-3">
          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
          <div className="flex justify-end gap-3">
            <button onClick={onClose} className="border border-gray-300 text-gray-700 rounded-lg px-5 py-2 text-sm hover:bg-gray-50">Cancelar</button>
            {filas.length > 0 && <button onClick={guardar} disabled={!!ocupado || !elegidas.length} className="bg-brand-600 hover:bg-brand-700 text-white rounded-lg px-5 py-2 text-sm font-medium disabled:opacity-50">{ocupado === 'guardando' ? 'Guardando...' : `Guardar (${elegidas.length})`}</button>}
          </div>
        </div>
      </div>
    </div>
  )
}
