import { FileText, FileSpreadsheet, FileImage, File as FileIcon, Presentation } from 'lucide-react'

// Ayudas para archivos subidos (Recursos, ISO, ...)

export function fileIcon(name = '') {
  const ext = name.split('.').pop().toLowerCase()
  if (['xls', 'xlsx', 'csv'].includes(ext)) return { Icon: FileSpreadsheet, tone: 'bg-green-50 text-green-600' }
  if (['ppt', 'pptx'].includes(ext)) return { Icon: Presentation, tone: 'bg-orange-50 text-orange-600' }
  if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'].includes(ext)) return { Icon: FileImage, tone: 'bg-purple-50 text-purple-600' }
  if (['pdf', 'doc', 'docx', 'txt'].includes(ext)) return { Icon: FileText, tone: 'bg-brand-50 text-brand-600' }
  return { Icon: FileIcon, tone: 'bg-gray-100 text-gray-500' }
}

export function formatSize(bytes) {
  if (!bytes) return ''
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

// Nombre seguro para guardar el archivo (sin tildes ni caracteres raros)
export function safeName(name) {
  return name.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9._-]+/g, '_')
}
