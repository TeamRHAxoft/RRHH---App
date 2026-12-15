import { useState } from 'react'
import { FileSpreadsheet, FileDown } from 'lucide-react'
import { exportExcel, exportPdf } from '../../lib/exporters'

/**
 * Botones "Excel" y "PDF".
 * getExport(): { fileName, title, subtitle?, sections: [{ title?, kpis?, columns, rows }] }
 * Se llama al hacer clic, así siempre descarga lo que se ve en ese momento.
 */
export default function ExportButtons({ getExport, disabled = false, size = 'md' }) {
  const [busy, setBusy] = useState(null)

  const run = async (kind) => {
    setBusy(kind)
    try {
      const data = await getExport()
      if (kind === 'excel') {
        await exportExcel({
          fileName: data.fileName,
          sheets: data.sections.map((s, i) => ({
            name: s.sheetName || s.title || `Hoja ${i + 1}`,
            columns: s.columns,
            rows: s.rows,
            kpis: s.kpis,
          })),
        })
      } else {
        await exportPdf(data)
      }
    } catch (err) {
      alert(`No se pudo generar el archivo: ${err.message}`)
    } finally {
      setBusy(null)
    }
  }

  const pad = size === 'sm' ? 'px-2.5 py-1.5 text-xs' : 'px-3 py-2 text-sm'
  const btn = `flex items-center gap-1.5 ${pad} rounded-lg border font-medium transition-colors disabled:opacity-50`

  return (
    <div className="flex items-center gap-2">
      <button
        onClick={() => run('excel')}
        disabled={disabled || busy}
        title="Descargar en Excel"
        className={`${btn} border-green-200 text-green-700 bg-white hover:bg-green-50`}
      >
        <FileSpreadsheet className="w-4 h-4" />
        {busy === 'excel' ? 'Generando...' : 'Excel'}
      </button>
      <button
        onClick={() => run('pdf')}
        disabled={disabled || busy}
        title="Descargar en PDF"
        className={`${btn} border-red-200 text-red-600 bg-white hover:bg-red-50`}
      >
        <FileDown className="w-4 h-4" />
        {busy === 'pdf' ? 'Generando...' : 'PDF'}
      </button>
    </div>
  )
}
