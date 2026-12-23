import { agrupar } from '../../lib/formularios'

const input = 'w-full border border-gray-300 rounded-lg px-3 py-2 text-sm font-normal focus:outline-none focus:ring-2 focus:ring-brand-400 bg-white disabled:bg-gray-50 disabled:text-gray-700'

/** Una pregunta: la etiqueta arriba y la respuesta abajo. Sin etiqueta cuando ya la da la tabla. */
function Campo({ c, sinEtiqueta, valor, onChange, falta, bloqueado, pista, centrado }) {
  const props = { disabled: bloqueado, 'aria-label': c.texto, placeholder: pista, className: `${input} ${falta ? '!border-red-400' : ''} ${c.tipo === 'dato' && valor ? '!bg-brand-50' : ''}` }
  const elegir = (opciones, varias) => (
    <div role="group" aria-label={c.texto} className={`flex flex-wrap gap-2 ${centrado ? 'justify-center' : ''}`}>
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
    <div className="space-y-1.5" data-falta={falta || undefined}>
      {!sinEtiqueta && <p className="text-sm font-semibold text-ink">{c.texto}{c.obligatorio && <span className="text-red-600"> *</span>}</p>}
      {c.ayuda && <p className="text-xs text-ink-2 whitespace-pre-line">{c.ayuda}</p>}
      {c.tipo === 'parrafo' ? <textarea rows={sinEtiqueta ? 1 : 3} maxLength={5000} value={valor || ''} onChange={(e) => onChange(e.target.value)} {...props} />
        : c.tipo === 'fecha' ? <input type="date" value={valor || ''} onChange={(e) => onChange(e.target.value)} {...props} />
          : c.tipo === 'si_no' ? elegir([['si', 'Sí'], ['no', 'No']])
            : c.tipo === 'puntaje' ? elegir(['1', '2', '3', '4', '5'].map((n) => [n, n]))
              : c.tipo === 'opcion' || c.tipo === 'varias' ? elegir((c.opciones || []).map((o) => [o, o]), c.tipo === 'varias')
                : <input maxLength={500} value={valor || ''} onChange={(e) => onChange(e.target.value)} {...props} />}
      {falta && <p className="text-xs text-red-600">Falta completar.</p>}
    </div>
  )
}

/** El formulario tal como se completa: un recuadro por sección, los datos en dos columnas y lo que comparte opciones como tabla. */
export default function HojaFormulario({ campos, intro, valores, onChange, bloqueado, faltan = [] }) {
  const campo = (c, mas) => <Campo key={c.id} c={c} valor={valores[c.id]} bloqueado={bloqueado} falta={faltan.includes(c)} onChange={(v) => onChange(c.id, v)} {...mas} />
  const secciones = [{ titulo: '', bloques: [] }]
  agrupar(campos).forEach((b) => (b.tipo === 'titulo' ? secciones.push({ titulo: b.texto, bloques: [] }) : secciones.at(-1).bloques.push(b)))
  const primera = secciones[0].bloques[0]
  if (primera?.tipo === 'datos' && primera.campos[0].tipo === 'dato') secciones[0].titulo = 'Datos'
  return (
    <div className="space-y-4">
      {intro?.trim() && <p className="text-sm text-ink whitespace-pre-line">{intro}</p>}
      {secciones.filter((s) => s.titulo || s.bloques.length).map((s, i) => (
        <section key={i} className="bg-white border border-line rounded-xl p-4 space-y-4">
          {s.titulo && <h4 className="font-bold text-brand-700">{s.titulo}</h4>}
          {s.bloques.map((b, k) => {
            if (b.tipo === 'datos') return <div key={k} className={`grid gap-x-5 gap-y-4 items-end ${b.campos.length > 1 ? 'sm:grid-cols-2' : ''}`}>{b.campos.map((c) => campo(c))}</div>
            if (b.tipo === 'preguntas') return <div key={k} className="space-y-4">{b.campos.map((c) => campo(c))}</div>
            if (b.tipo === 'declaracion') {
              return (
                <div key={k} className="bg-brand-50 rounded-lg p-4 text-center space-y-3">
                  <p className="text-sm font-semibold text-ink">{b.c.texto}{b.c.obligatorio && <span className="text-red-600"> *</span>}</p>
                  {campo(b.c, { sinEtiqueta: true, centrado: true })}
                </div>
              )
            }
            return (
              <div key={k} className="divide-y divide-line">
                {b.filas.map(({ c, nota }) => (
                  <div key={c.id} className={`grid gap-2 py-2.5 sm:gap-4 sm:items-center ${b.notas ? 'sm:grid-cols-[8.5rem_auto_minmax(0,1fr)]' : 'sm:grid-cols-[minmax(0,1fr)_auto]'}`}>
                    <p className="text-sm font-semibold text-ink">{c.texto}{c.obligatorio && <span className="text-red-600"> *</span>}</p>
                    {campo(c, { sinEtiqueta: true })}
                    {nota && campo(nota, { sinEtiqueta: true, pista: b.notas })}
                  </div>
                ))}
              </div>
            )
          })}
        </section>
      ))}
    </div>
  )
}
