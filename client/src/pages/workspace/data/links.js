// Web addresses in typed text. Only http and https ever become links.
const ADDRESS = /\bhttps?:\/\/[^\s<>"'`]+/gi
// Punctuation at the end of a sentence is not part of the address.
const TRAILING = /[.,;:!?'")\]}]+$/

export function trimAddress(raw) {
  let url = raw
  let cut = url.match(TRAILING)?.[0] ?? ''
  // Keep a closing bracket that has its opening one inside the address, as in Wikipedia titles.
  while (cut.startsWith(')') && (url.slice(0, -cut.length).match(/\(/g)?.length ?? 0) > (url.slice(0, -cut.length).match(/\)/g)?.length ?? 0)) cut = cut.slice(1)
  if (cut) url = url.slice(0, -cut.length)
  return url
}

/** Splits text into `{ text }` and `{ text, href }` pieces. */
export function linkPieces(text) {
  const pieces = []
  let last = 0
  for (const match of String(text ?? '').matchAll(ADDRESS)) {
    const url = trimAddress(match[0])
    if (url.length <= match[0].indexOf('//') + 2) continue // nothing after the slashes
    if (match.index > last) pieces.push({ text: text.slice(last, match.index) })
    pieces.push({ text: url, href: url })
    last = match.index + url.length
  }
  if (last < String(text ?? '').length) pieces.push({ text: text.slice(last) })
  return pieces
}
