// The whole estimate. No dependencies: runs in the browser and in Node.
import { MODELS } from './models.js'
import { GPUS, HOSTED } from './prices.js'
import { FIT } from './fit.js'
export { MODELS, GPUS, HOSTED, FIT }

const GB = 1e9
export const TARGETS = {
  qv: { name: 'Query and value', test: s => /^(q_proj|v_proj|query_key_value|qkv_proj|in_proj_qkv)$/.test(s) },
  attention: { name: 'All attention layers', test: s => !/down|up|gate|fc|dense_/.test(s) },
  all: { name: 'All layers (usual)', test: () => true },
}
export const findModel = s => MODELS.find(m => [m.name, m.id].some(x => x.toLowerCase() === String(s).toLowerCase()))
export const findGpu = s => GPUS.find(g => g.id === String(s).toLowerCase() || g.name.toLowerCase() === String(s).toLowerCase())

// Trainable numbers LoRA adds: each chosen layer gets a down matrix (r x in) and an up matrix (out x r)
export const loraParams = (m, rank, targets = 'all') =>
  m.linear.reduce((n, [s, i, o, c]) => n + (TARGETS[targets].test(s) ? rank * (i + o) * c : 0), 0)

// Weights that do work on each token: no embedding lookup, and only the experts that fire
const active = m => m.total - m.embed + (m.tied ? m.embed : 0) - (m.expert ? m.expert * (1 - m.share) : 0)

/** Build a model from a Hugging Face config.json (Llama-style layers assumed). */
export function fromConfig(cfg, name = 'Your model') {
  const t = cfg.text_config ?? cfg
  const h = t.hidden_size, L = t.num_hidden_layers, f = t.intermediate_size, V = t.vocab_size, heads = t.num_attention_heads
  if (![h, L, f, V, heads].every(x => x > 0)) throw new Error('This needs hidden_size, num_hidden_layers, intermediate_size, vocab_size and num_attention_heads.')
  if (t.num_experts || t.num_local_experts || t.n_routed_experts) throw new Error('Mixture-of-experts models are not supported here. Pick a listed one instead.')
  const d = t.head_dim ?? h / heads, kv = (t.num_key_value_heads ?? heads) * d, tied = cfg.tie_word_embeddings ?? t.tie_word_embeddings ?? false
  const linear = [['q_proj', h, heads * d, L], ['k_proj', h, kv, L], ['v_proj', h, kv, L], ['o_proj', heads * d, h, L], ['gate_proj', h, f, L], ['up_proj', h, f, L], ['down_proj', f, h, L]]
  const total = linear.reduce((n, [, i, o, c]) => n + i * o * c, 0) + V * h * (tied ? 1 : 2)
  return { name, total, embed: V * h, tied, layers: L, hidden: h, vocab: V, linear }
}

/** Share of processed tokens that are padding, and the longest batch, from a list of example lengths. */
export function padding(lengths, batch, max = Infinity) {
  if (!lengths.length) return { waste: 0, longest: 0 }
  const L = lengths.map(x => Math.min(x, max)).sort((a, b) => a - b), n = L.length
  // Expected longest of `batch` random examples, exactly, from the sorted list
  let e = 0, sum = 0
  for (let i = 0; i < n; i++) { e += L[i] * (((i + 1) / n) ** batch - (i / n) ** batch); sum += L[i] }
  return { waste: 1 - sum / n / e, longest: L[n - 1] }
}
// Typical spread when lengths are unknown: padded size / real size, measured on 2,000 Alpaca examples
const SPREAD = [[1, 1], [2, 1.37], [4, 1.77], [8, 2.11]]
const typicalPad = b => { let i = SPREAD.findIndex(x => x[0] >= b); if (i < 0) return SPREAD.at(-1)[1]; if (!i) return 1
  const [a, y] = SPREAD[i - 1], [c, z] = SPREAD[i]; return y + (z - y) * Math.log(b / a) / Math.log(c / a) }

export const SETUPS = {
  plain: { name: 'Plain Hugging Face or PyTorch' },
  tuned: { name: 'Speed-tuned (compiled)' },
}

export const DEFAULTS = { setup: 'plain', model: 'Llama 3.1 8B', method: 'qlora', rank: 16, targets: 'all', checkpointing: true,
  examples: 5000, tokens: 400, maxLength: 2048, epochs: 3, evalTokens: 0, batch: 2, packed: false, gpu: 'rtx4090', gpus: 1, setupMinutes: 20, runs: 1 }

/** Memory for one GPU, in bytes, holding `share` of the model. `overhead` is what the GPU driver and PyTorch keep, which training logs leave out. */
export function memory(m, o, share = 1, fit = FIT) {
  const peakTokens = o.peakTokens ?? o.batch * (o.packed ? o.maxLength : Math.min(o.maxLength, o.longest ?? o.tokens * 3))
  const quantized = o.method === 'qlora' ? m.linear.reduce((n, [, i, j, c]) => n + i * j * c, 0) + (m.expert ?? 0) : 0
  const p = loraParams(m, o.rank, o.targets)
  const weights = (quantized * fit.fourBit + (m.total - quantized) * 2) * share
  const adapter = p * (o.adapterBytes ?? 16) * share // weight, gradient and two Adam averages, 4 bytes each
  const wide = m.linear.reduce((n, [, , j, c]) => n + j * c, 0)
  const activations = peakTokens * 2 * (o.checkpointing ? m.layers * m.hidden + fit.act * wide / m.layers : fit.act * wide)
  const logits = peakTokens * m.vocab * fit[o.setup ?? 'plain'].logits * 4
  return { weights, adapter, activations, logits, overhead: GB, total: weights + adapter + activations + logits + GB, logged: weights + adapter + activations + logits, peakTokens }
}

/** Seconds for one GPU to train on one batch of `tokens` tokens. */
export function batchSeconds(m, o, gpu, tokens, fit = FIT) {
  const P = active(m), passes = o.checkpointing ? 3 : 2 // forward, backward, and a repeated forward with checkpointing
  const f = fit[o.setup ?? 'plain']
  const compute = passes * 2 * P * tokens / (gpu.tflops * 1e12 * f.eff)
  const python = passes * m.layers * f.layer // fixed time to launch each layer, whatever its size
  const unpack = o.method === 'qlora' ? passes * (P * fit.unpack) / (gpu.bandwidth * GB) : 0 // turning 4-bit weights back into 16-bit, every pass
  return compute + python + unpack
}

export const USABLE = 0.94 // some of the memory on the label is taken by the driver and fragmentation

/** Full estimate for one GPU type. `o` is DEFAULTS plus your choices. `price` is $/GPU-hour. */
export function estimate(o, fit = FIT) {
  o = { ...DEFAULTS, ...o }
  const m = typeof o.model === 'object' ? o.model : findModel(o.model), gpu = typeof o.gpu === 'object' ? o.gpu : findGpu(o.gpu)
  if (!m) throw new Error(`Unknown model: ${o.model}`)
  if (!gpu) throw new Error(`Unknown GPU: ${o.gpu}`)
  for (const k of ['rank', 'examples', 'tokens', 'maxLength', 'epochs', 'batch', 'gpus', 'runs']) if (!(o[k] > 0)) throw new Error(`${k} must be more than 0`)
  const each = Math.min(o.tokens, o.maxLength)
  const pad = o.packed ? 1.02 : o.waste != null ? 1 / (1 - o.waste) : Math.min(typicalPad(o.batch), o.maxLength / each)
  const trained = o.examples * each * o.epochs
  const processed = trained * pad + (o.evalTokens ?? 0) / 2 // checking on held-out data needs no backward pass
  const perBatch = o.packed ? o.batch * o.maxLength : o.batch * each * pad

  const whole = memory(m, o, 1, fit), room = gpu.memory * GB * USABLE
  // If one GPU can't hold the model, split it over all of them
  const split = whole.total > room && o.gpus > 1
  const mem = split ? memory(m, o, 1 / o.gpus, fit) : whole
  const speedup = o.gpus === 1 ? 1 : o.gpus * (split ? 0.75 : 0.93)
  const seconds = o.measured ? processed / o.measured : processed / perBatch * batchSeconds(m, o, gpu, perBatch, fit) / speedup
  const price = (o.price ?? gpu.price) * o.gpus
  const hours = seconds / 3600, setup = o.setupMinutes / 60
  const spread = o.measured ? 1.05 : fit.spread
  const cost = h => (h + setup) * price * o.runs
  return { model: m, gpu, options: o, fits: mem.total <= room, room, split, memory: mem, trained, processed, padding: 1 - 1 / pad,
    loraParams: loraParams(m, o.rank, o.targets), tokensPerSecond: processed / seconds, steps: Math.ceil(processed / perBatch / o.gpus),
    hours, low: hours / spread, high: hours * spread, price, cost: cost(hours), costLow: cost(hours / spread), costHigh: cost(hours * spread) }
}

/** The same job on every GPU, cheapest first. Uses more than one GPU only where one is too small. */
export function compare(o, fit = FIT) {
  return GPUS.filter(g => g.price).map(g => {
    let r
    for (const n of [1, 2, 4, 8]) { r = estimate({ ...o, gpu: g, gpus: n, price: undefined, measured: undefined }, fit); if (r.fits) break }
    return r
  }).sort((a, b) => b.fits - a.fits || a.cost - b.cost)
}

/** What per-token training services charge. They bill trained tokens, with a minimum per job. */
export const hosted = (o, trained) => HOSTED.filter(h => h.model === (o.model?.name ?? o.model)).map(h => ({ ...h, cost: Math.max(h.min, trained / 1e6 * h.price) * (o.runs ?? 1) }))
