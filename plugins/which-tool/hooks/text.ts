// Text a pane can draw. The app refuses control characters other than line
// breaks and tabs, and one anywhere, such as a badly encoded quote in a
// plugin's description, leaves the whole pane blank.

/** The text with each run of refused characters as one space. */
export const drawable = (s: string) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f]+/g, ' ')

/** Why something failed, on one line, without the "which-tool: $.model.complete: " the app puts before its reasons. */
export const reasonOf = (err: unknown) => line(err instanceof Error ? err.message : String(err)).replace(/^(which-tool: )?\$\.[\w.]+: /, '')

/** Whether a search's words are in any of these texts. An empty search finds everything. */
export const hasWords = (search: string, ...texts: string[]) => {
  const words = search.trim().toLowerCase()
  return words === '' || texts.some(x => x.toLowerCase().includes(words))
}

/** One line of drawable text, at most `max` long; '' for anything but text. */
export function line(v: unknown, max = Infinity) {
  const s = typeof v === 'string' ? drawable(v).replace(/\s+/g, ' ').trim() : ''
  return s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s
}
