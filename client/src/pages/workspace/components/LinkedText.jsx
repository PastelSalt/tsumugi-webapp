import { linkPieces } from '../data/links'

/** Typed text with its web addresses made openable. Line breaks are kept. */
export default function LinkedText({ text, className = '' }) {
  return (
    <p className={`linked-text ${className}`}>
      {linkPieces(text).map((piece, i) => (piece.href
        ? <a key={i} href={piece.href} target="_blank" rel="noopener noreferrer">{piece.text}</a>
        : <span key={i}>{piece.text}</span>))}
    </p>
  )
}
