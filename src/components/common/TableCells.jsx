import { useState } from 'react'
import { useListas, conActual, EDITAR } from '../../lib/listas'

// Celdas editables reutilizadas en las tablas (Ingresos, Egresos, ...)

export function BoolCell({ value, onChange }) {
  return (
    <select
      value={value === null || value === undefined ? '' : value.toString()}
      onChange={(e) => {
        const v = e.target.value === '' ? null : e.target.value === 'true'
        onChange(v)
      }}
      className={`text-center text-sm rounded px-1 py-0.5 border-0 focus:outline-none focus:ring-1 focus:ring-brand-400 cursor-pointer w-12 ${
        value === true ? 'bg-green-50 text-green-700' :
        value === false ? 'bg-red-50 text-red-600' :
        'bg-gray-50 text-gray-400'
      }`}
    >
      <option value="">—</option>
      <option value="true">✓</option>
      <option value="false">✗</option>
    </select>
  )
}

export function DateCell({ value, onChange }) {
  return (
    <input
      type="date"
      value={value || ''}
      onChange={(e) => onChange(e.target.value || null)}
      className="text-xs border-0 bg-transparent focus:outline-none focus:ring-1 focus:ring-brand-400 rounded px-1 w-32 text-gray-700"
    />
  )
}

export function TextCell({ value, onChange }) {
  const [editing, setEditing] = useState(false)
  const [local, setLocal] = useState(value || '')

  const handleBlur = () => {
    setEditing(false)
    if (local !== (value || '')) onChange(local)
  }

  if (editing) {
    return (
      <input
        autoFocus
        value={local}
        onChange={(e) => setLocal(e.target.value)}
        onBlur={handleBlur}
        onKeyDown={(e) => e.key === 'Enter' && handleBlur()}
        className="text-xs border border-brand-300 rounded px-2 py-1 focus:outline-none w-full min-w-24"
      />
    )
  }
  return (
    <span
      onClick={() => setEditing(true)}
      className="cursor-pointer text-xs text-gray-700 hover:bg-brand-50 px-1 py-0.5 rounded block min-w-20 min-h-5"
    >
      {value || <span className="text-gray-300">—</span>}
    </span>
  )
}

/** Con `lista` usa una lista editable y suma la opción para modificarla; si no, las `options` que recibe. */
export function SelectCell({ value, onChange, options, lista }) {
  const { listas, editar } = useListas()
  return (
    <select
      value={value || ''}
      onChange={(e) => (e.target.value === EDITAR ? editar(lista) : onChange(e.target.value || null))}
      className="text-xs border-0 bg-transparent focus:outline-none focus:ring-1 focus:ring-brand-400 rounded pr-5 pl-1 text-gray-700 cursor-pointer w-full appearance-auto"
      style={{ minWidth: '100px' }}
    >
      <option value="">—</option>
      {conActual(lista ? listas[lista] : options, value).map((o) => <option key={o} value={o}>{o}</option>)}
      {lista && <option value={EDITAR}>+ Agregar o modificar…</option>}
    </select>
  )
}
