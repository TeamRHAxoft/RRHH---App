/** Enlace que abre el programa de mail con todo escrito. Lo envía la persona: la app no manda mails. */
export function armarMail(mail, asunto, cuerpo) {
  const e = encodeURIComponent
  return `mailto:${e((mail || '').trim()).replace('%40', '@')}?subject=${e(asunto)}&body=${e(cuerpo.replace(/\n/g, '\r\n'))}`
}
