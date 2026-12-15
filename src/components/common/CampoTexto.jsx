import { useState } from 'react'

const celda = 'w-full bg-transparent border border-transparent rounded-md px-2 py-1.5 text-sm focus:outline-none focus:border-brand-300 focus:bg-white hover:border-gray-200'

// Texto que se guarda al salir del campo (o con Enter)
export default function CampoTexto({ value, placeholder, maxLength, onSave, className = '' }) {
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
