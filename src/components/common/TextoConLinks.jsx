// Las páginas web que haya en un texto se abren con un clic. El resto queda igual.
const LINK = /((?:[Hh]ttps?:\/\/|[Ww]ww\.)[^\s<>"]+|(?<![@\w.-])(?:[a-z0-9-]+\.)+(?:com|net|org|edu|gob|io|ar)(?![\w-]|\.\w)(?:[/?#][^\s<>"]*)?)/g

export default function TextoConLinks({ children, className = '' }) {
  return String(children || '').split(LINK).map((t, i) => {
    if (i % 2 === 0) return t
    let link = t.replace(/[.,;:!?'»]+$/, '')
    while (link.endsWith(')') && link.split(')').length > link.split('(').length) link = link.slice(0, -1)
    return (
      <span key={i}>
        <a href={/^https?:\/\//i.test(link) ? link : `https://${link}`} target="_blank" rel="noopener noreferrer" title={link}
          className={`text-brand-600 underline hover:text-brand-700 break-all ${className}`}>{link.replace(/^https?:\/\//i, '').replace(/\/$/, '').replace(/^(.{60}).+$/, '$1…')}</a>
        {t.slice(link.length)}
      </span>
    )
  })
}
