// The record that is filed once staff approve: each value, and the words in the call it came from.
import { read, problem } from './form.js';

const hash = (s) => { let a = 0xdeadbeef, b = 0x41c6ce57; for (const c of s) { const x = c.codePointAt(0); a = Math.imul(a ^ x, 2654435761); b = Math.imul(b ^ x, 1597334677); } return ((a ^ b >>> 15) >>> 0).toString(16).padStart(8, '0') + ((b ^ a >>> 13) >>> 0).toString(16).padStart(8, '0'); };
export function caseOf(form, call) {
  const r = read(form, call.turns, call.edits);
  const fields = r.fields.map((f) => ({ id: f.id, label: f.label, value: f.value, how: { typed: 'entered by staff', confirmed: 'heard more than once', heard: f.model ? 'found by the model' : 'heard once' }[f.status] ?? f.status, words: (f.turns ?? []).map((i) => `${call.turns[i].who}: ${call.turns[i].text}`) }));
  return { ready: r.ready, digest: hash(JSON.stringify([call.id, r.request.value, fields.map((f) => [f.id, f.value])])), body: { form: form.id, request: r.request.value, call: call.id, fields } };
}
// Only known boxes, as text of a sensible length. Values that break a rule are kept but block approval, so staff can see and fix them.
export function cleanEdits(form, { request, fields }) {
  const out = {};
  if (typeof request === 'string' && Object.hasOwn(form.requests, request)) out.request = request;
  if (fields && typeof fields === 'object') out.fields = Object.fromEntries(Object.entries(fields).filter(([k, v]) => Object.hasOwn(form.fields, k) && (v === null || typeof v === 'string')).map(([k, v]) => [k, v === null ? null : tidy(form.fields[k], v.trim().slice(0, 500))]));
  return out;
}
function tidy(f, v) {
  if (f.type === 'digits') return v.replace(/[\s()+-]/g, '');
  if (f.type === 'amount') return v.replace(/[$,\s]/g, '');
  if (f.type === 'time') return v.toUpperCase().replace(/\.|\s/g, '').replace(/^(\d{1,2})([AP]M)$/, '$1:00$2').replace(/([AP]M)$/, ' $1');
  return v;
}
export { problem };
