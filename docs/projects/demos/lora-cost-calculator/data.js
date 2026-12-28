// Reads a training file and estimates how many tokens each example has.
// English text runs at about 4.1 to 5.0 characters a token on the tokenizers checked; 4.5 is used here.
export const CHARS_PER_TOKEN = 4.5
const strings = v => typeof v === 'string' ? v.length : Array.isArray(v) ? v.reduce((n, x) => n + strings(x), 0) : v && typeof v === 'object' ? Object.entries(v).reduce((n, [k, x]) => n + (/^(role|from|id|type)$/.test(k) ? 0 : strings(x)), 0) : 0
function csv(text) {
  const rows = []; let row = [], cell = '', q = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += c; i++ } else q = false } else cell += c }
    else if (c === '"') q = true
    else if (c === ',') { row.push(cell); cell = '' }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = '' }
    else if (c !== '\r') cell += c
  }
  if (cell || row.length) { row.push(cell); rows.push(row) }
  return rows.slice(1).filter(r => r.some(Boolean))
}
export function readExamples(text, name = '') {
  let rows
  if (/\.csv$/i.test(name)) rows = csv(text)
  else try { const j = JSON.parse(text); rows = Array.isArray(j) ? j : Object.values(j).find(Array.isArray) ?? [j] }
  catch {
    const lines = text.split('\n').filter(l => l.trim())
    try { rows = lines.map(l => JSON.parse(l)) }
    catch { if (/\.jsonl?$/i.test(name)) throw new Error('This file is not valid JSON or JSONL.'); rows = text.split(/\n\s*\n/).filter(x => x.trim()) }
  }
  // A conversation carries a few extra tokens per turn for the chat template
  const lengths = rows.map(r => { const turns = r?.messages ?? r?.conversations; return Math.ceil(strings(turns ?? r) / CHARS_PER_TOKEN) + (Array.isArray(turns) ? turns.length * 5 : 1) }).filter(n => n > 1)
  if (!lengths.length) throw new Error('No examples found in this file.')
  return lengths
}
