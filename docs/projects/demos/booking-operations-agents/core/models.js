// Ways to get one JSON object from a model. Each returns an ask(prompt, schema) function.
export function firstJSON(text) {
  const s = String(text); for (let i = s.indexOf('{'); i >= 0; i = s.indexOf('{', i + 1)) {
    let depth = 0, q = false, esc = false;
    for (let j = i; j < s.length; j++) { const c = s[j];
      if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') q = !q; else if (!q && c === '{') depth++; else if (!q && c === '}' && !--depth) { try { return JSON.parse(s.slice(i, j + 1)); } catch { break; } } } }
  return null;
}
// Any server with an OpenAI-style chat API: llama.cpp, Ollama, vLLM and others.
export const openAICompatible = ({ url, model = 'local', key }) => async (prompt, schema) => {
  const r = await fetch(url.replace(/\/$/, '') + '/v1/chat/completions', { method: 'POST', headers: { 'content-type': 'application/json', ...(key ? { authorization: `Bearer ${key}` } : {}) },
    body: JSON.stringify({ model, temperature: 0, max_tokens: 500, messages: [{ role: 'user', content: prompt }], response_format: { type: 'json_schema', json_schema: { name: 'step', schema } } }) });
  if (!r.ok) throw new Error(`model server said ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return firstJSON((await r.json()).choices[0].message.content);
};
export const claude = ({ key, model = 'claude-sonnet-5-6', url = 'https://api.anthropic.com' }) => async prompt => {
  const r = await fetch(url + '/v1/messages', { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model, max_tokens: 1000, messages: [{ role: 'user', content: prompt }] }) });
  if (!r.ok) throw new Error(`Claude said ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return firstJSON((await r.json()).content.filter(c => c.type === 'text').map(c => c.text).join(''));
};
export const fromEnv = env => env.ANTHROPIC_API_KEY ? claude({ key: env.ANTHROPIC_API_KEY, model: env.MODEL || undefined }) : openAICompatible({ url: env.MODEL_URL || 'http://127.0.0.1:8080', model: env.MODEL || 'local', key: env.MODEL_KEY });

// Saved answers for the page's ready-made examples: the same question always has the same answer.
export const hash = s => { let a = 0x811c9dc5, b = 5381; for (let i = 0; i < s.length; i++) { a = Math.imul(a ^ s.charCodeAt(i), 16777619); b = Math.imul(b, 33) + s.charCodeAt(i) | 0; } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };
export const saved = (book, otherwise) => async (prompt, schema) => { const h = hash(prompt); if (h in book) return structuredClone(book[h]); if (!otherwise) throw Object.assign(new Error('no saved answer'), { code: 'not_saved' }); return otherwise(prompt, schema); };
export const recording = (book, ask) => async (prompt, schema) => { const h = hash(prompt); return book[h] ??= await ask(prompt, schema); };
