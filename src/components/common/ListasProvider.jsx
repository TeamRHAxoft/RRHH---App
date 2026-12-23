import { useState, useEffect, useCallback, useMemo } from 'react'
import { supabase } from '../../lib/supabase'
import { Plus, Pencil, Trash2, Check, X } from 'lucide-react'
import { LISTAS, BASE, ListasContext, filasDe, clave } from '../../lib/listas'

const campo = 'flex-1 min-w-0 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400 bg-white'

function EditorListas({ inicial, filas, error, recargar, onRenombrar, onClose }) {
  const [id, setId] = useState(inicial)
  const [nueva, setNueva] = useState('')
  const [edicion, setEdicion] = useState(null) // { id, valor }
  const [aviso, setAviso] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const lista = LISTAS.find((l) => l.id === id)
  const propias = filasDe(lista, filas)
  // Una lista nueva necesita que se corra su archivo en la base antes de poder editarla
  const falta = error || (lista.sql && !propias.length ? `Falta correr ${lista.sql}.` : '')

  const revisar = (texto, salvo) => {
    if (!texto) return 'Escribí un nombre.'
    const igual = propias.find((f) => f.id !== salvo && clave(f.valor) === clave(texto))
    return igual ? `Ya existe «${igual.valor}».` : ''
  }
  const hacer = async (accion) => {
    setOcupado(true); setAviso('')
    try { await accion() } catch (e) { setAviso(e.message) }
    setOcupado(false)
  }
  // Una tabla que todavía no se creó en Supabase no tiene nada para corregir
  const okUso = (r) => { if (!['PGRST205', '42P01'].includes(r.error?.code)) ok(r) }
  const ok = ({ error: e }) => { if (e) throw new Error(`No se guardó: ${e.message}`) }

  const agregar = (e) => {
    e.preventDefault()
    const valor = nueva.trim().replace(/\s+/g, ' ')
    const problema = revisar(valor)
    if (problema) { setAviso(problema); return }
    hacer(async () => {
      ok(await supabase.from('opciones_listas').insert([{ lista: id, valor }]))
      setNueva('')
      await recargar()
    })
  }
  const renombrar = (e, fila) => {
    e.preventDefault()
    const valor = edicion.valor.trim().replace(/\s+/g, ' ')
    if (valor === fila.valor) { setEdicion(null); return }
    const problema = revisar(valor, fila.id)
    if (problema) { setAviso(problema); return }
    hacer(async () => {
      // Primero los registros y al final la opción: si algo se corta, se puede repetir
      for (const [tabla, columna] of lista.usos) okUso(await supabase.from(tabla).update({ [columna]: valor }).eq(columna, fila.valor))
      ok(await supabase.from('opciones_listas').update({ valor }).eq('id', fila.id))
      setEdicion(null)
      await recargar()
      onRenombrar({ lista: id, de: fila.valor, a: valor })
    })
  }
  const quitar = (fila) => {
    if (lista.enOrden && propias.length === 1) { setAviso('Tiene que quedar al menos una. Agregá otra antes de sacarla.'); return }
    if (!confirm(`¿Sacar «${fila.valor}» de la lista? ${lista.alQuitar || 'Los registros que ya la tienen no cambian.'}`)) return
    hacer(async () => { ok(await supabase.from('opciones_listas').delete().eq('id', fila.id)); await recargar() })
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-[60] p-4">
      <div role="dialog" aria-label="Opciones de los desplegables" className="bg-white rounded-2xl shadow-xl w-full max-w-xl max-h-[90vh] flex flex-col">
        <div className="flex items-start justify-between p-5 border-b">
          <div><h3 className="font-bold text-ink">Opciones de los desplegables</h3><p className="text-sm text-ink-2">Los cambios los ve todo el equipo.</p></div>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
        </div>
        <div className="p-5 space-y-4 overflow-y-auto">
          <div className="flex flex-wrap gap-2">
            {LISTAS.map((l) => (
              <button key={l.id} type="button" onClick={() => { setId(l.id); setEdicion(null); setNueva(''); setAviso('') }} aria-pressed={l.id === id}
                className={`px-3 py-1.5 rounded-lg text-sm font-semibold border ${l.id === id ? 'bg-brand-600 border-brand-600 text-white' : 'border-line text-ink-2 hover:bg-gray-50'}`}>{l.titulo}</button>
            ))}
          </div>
          {falta ? <p className="text-sm text-amber-800 bg-amber-50 rounded-lg px-3 py-2">Todavía no está preparada la base de datos para editar las opciones. ({falta})</p> : (
            <>
              <form onSubmit={agregar} className="flex gap-2">
                <input value={nueva} maxLength={120} onChange={(e) => setNueva(e.target.value)} placeholder="Nueva opción" aria-label="Nueva opción" className={campo} />
                <button disabled={ocupado} className="flex items-center gap-1.5 bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium px-4 rounded-lg disabled:opacity-50"><Plus className="w-4 h-4" />Agregar</button>
              </form>
              {aviso && <p role="alert" className="text-sm text-red-600">{aviso}</p>}
              <ul className="divide-y divide-gray-100 border border-line rounded-xl">
                {propias.map((f) => (
                  <li key={f.id} className="px-3 py-2">
                    {edicion?.id === f.id ? (
                      <form onSubmit={(e) => renombrar(e, f)} className="flex flex-wrap items-center gap-2">
                        <input autoFocus value={edicion.valor} maxLength={120} onChange={(e) => setEdicion({ id: f.id, valor: e.target.value })} aria-label={`Nuevo nombre de ${f.valor}`} className={campo} />
                        <button disabled={ocupado} aria-label="Guardar" title="Guardar" className="p-2 rounded-lg bg-green-50 text-green-700 hover:bg-green-100 disabled:opacity-50"><Check className="w-4 h-4" /></button>
                        <button type="button" onClick={() => setEdicion(null)} aria-label="Cancelar" title="Cancelar" className="p-2 rounded-lg text-gray-500 hover:bg-gray-100"><X className="w-4 h-4" /></button>
                        <p className="w-full text-xs text-ink-2">También se corrige en los registros que ya la usan.</p>
                      </form>
                    ) : (
                      <div className="flex items-center gap-2">
                        <span className="flex-1 min-w-0 break-words text-sm text-ink">{f.valor}</span>
                        <button type="button" disabled={ocupado} onClick={() => { setEdicion({ id: f.id, valor: f.valor }); setAviso('') }} aria-label={`Modificar ${f.valor}`} title="Modificar" className="p-1.5 text-gray-500 hover:text-brand-600"><Pencil className="w-4 h-4" /></button>
                        <button type="button" disabled={ocupado} onClick={() => quitar(f)} aria-label={`Sacar ${f.valor}`} title="Sacar" className="p-1.5 text-gray-400 hover:text-red-500"><Trash2 className="w-4 h-4" /></button>
                      </div>
                    )}
                  </li>
                ))}
                {!propias.length && <li className="px-3 py-4 text-sm text-ink-2 text-center">No hay opciones.</li>}
              </ul>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

export default function ListasProvider({ children }) {
  const [filas, setFilas] = useState([])
  const [error, setError] = useState('')
  const [abierta, setAbierta] = useState(null)
  const [cambio, setCambio] = useState(null) // último cambio de nombre: { lista, de, a }

  const recargar = useCallback(async () => {
    const { data, error: e } = await supabase.from('opciones_listas').select('*')
    setError(e?.message || '')
    if (data) setFilas(data)
  }, [])
  useEffect(() => { const t = setTimeout(recargar, 0); return () => clearTimeout(t) }, [recargar])

  const valor = useMemo(() => ({
    // Mientras no haya nada guardado, valen las opciones de siempre
    listas: filas.length ? Object.fromEntries(LISTAS.map((l) => {
      const valores = filasDe(l, filas).map((f) => f.valor)
      return [l.id, l.enOrden && !valores.length ? BASE[l.id] : valores]
    })) : BASE,
    editar: (lista) => { setAbierta(lista); recargar() },
    cambio,
  }), [filas, cambio, recargar])

  return (
    <ListasContext.Provider value={valor}>
      {children}
      {abierta && <EditorListas inicial={abierta} filas={filas} error={error} recargar={recargar} onRenombrar={setCambio} onClose={() => setAbierta(null)} />}
    </ListasContext.Provider>
  )
}
