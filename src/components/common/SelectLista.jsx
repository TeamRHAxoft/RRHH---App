import { useEffect } from 'react'
import { useListas, conActual, EDITAR } from '../../lib/listas'

/** Desplegable de formulario con las opciones de una lista editable. onChange recibe el valor. */
export default function SelectLista({ lista, value, onChange, vacio = '—', ...props }) {
  const { listas, editar, cambio } = useListas()
  // Si se le cambió el nombre a la opción elegida mientras el formulario está abierto, se actualiza
  useEffect(() => {
    if (cambio?.lista === lista && value === cambio.de && !listas[lista].includes(value)) onChange(cambio.a)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cambio])
  return (
    <select {...props} value={value || ''} onChange={(e) => (e.target.value === EDITAR ? editar(lista) : onChange(e.target.value))}>
      <option value="">{vacio}</option>
      {conActual(listas[lista], value).map((o) => <option key={o} value={o}>{o}</option>)}
      <option value={EDITAR}>+ Agregar o modificar…</option>
    </select>
  )
}
