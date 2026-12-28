/** Enlace que abre el programa de mail con destinatario, asunto y texto ya escritos. */
export function armarMail(mail, asunto, cuerpo) {
  const e = encodeURIComponent
  return `mailto:${e((mail || '').trim()).replace('%40', '@')}?subject=${e(asunto)}&body=${e(cuerpo.replace(/\n/g, '\r\n'))}`
}
export const mailValido = (m) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test((m || '').trim())
