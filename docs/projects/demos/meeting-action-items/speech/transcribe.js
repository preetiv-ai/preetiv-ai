// Audio samples in, transcript lines out. Runs in a browser worker and in Node.
// `lib` is the Transformers.js module, passed in because each loads it its own way.
import { groupVoices } from './speakers.js';

export const RATE = 16000;
export const SIZES = { tiny: 'onnx-community/whisper-tiny.en', base: 'onnx-community/whisper-base.en', small: 'onnx-community/whisper-small.en' };
const VOICES = 'onnx-community/wespeaker-voxceleb-resnet34-LM';
const WINDOW = 30, OVERLAP = 5;
const loaded = {};

export async function transcribe(lib, audio, { size = 'base', people = null, voices = true, onProgress = () => {} } = {}) {
  const progress_callback = (p) => { if (p.status === 'progress_total' || p.status === 'progress') onProgress({ step: 'download', file: p.file ?? '', part: (p.progress ?? 0) / 100 }); };
  const total = audio.length / RATE;

  onProgress({ step: 'download', file: '', part: 0 });
  const hear = await (loaded[size] ??= lib.pipeline('automatic-speech-recognition', SIZES[size], { dtype: 'q8', progress_callback }));
  const windows = Math.max(1, Math.ceil((total - WINDOW) / (WINDOW - 2 * OVERLAP)) + 1);
  let done = 0;
  onProgress({ step: 'listen', part: 0 });
  const streamer = new lib.WhisperTextStreamer(hear.tokenizer, { callback_function: () => {}, on_finalize: () => onProgress({ step: 'listen', part: Math.min(1, ++done / windows) }) });
  const { chunks } = await hear(audio, { return_timestamps: true, chunk_length_s: WINDOW, stride_length_s: OVERLAP, streamer });
  const segments = chunks
    .map((c) => ({ start: c.timestamp[0], end: c.timestamp[1] ?? Math.min(total, c.timestamp[0] + 5), text: c.text.trim() }))
    .filter((s) => /[\p{L}\p{N}]/u.test(s.text) && !/^[[(].*[\])]$/.test(s.text)); // drops "[BLANK_AUDIO]"
  if (!voices || !segments.length) return segments;

  onProgress({ step: 'voices', part: 0 });
  const [model, prepare] = await (loaded.voices ??= Promise.all([
    lib.AutoModel.from_pretrained(VOICES, { dtype: 'q8' }), lib.AutoProcessor.from_pretrained(VOICES)]));
  const prints = [];
  for (const [i, s] of segments.entries()) {
    const clip = audio.slice(Math.floor(s.start * RATE), Math.floor(Math.min(s.end, s.start + 10) * RATE));
    prints.push(clip.length < RATE / 2 ? null : Array.from((await model(await prepare(clip))).last_hidden_state.data));
    onProgress({ step: 'voices', part: (i + 1) / segments.length });
  }
  const groups = groupVoices(prints, segments.map((s) => s.end - s.start), { people });
  return segments.map((s, i) => ({ ...s, voice: groups[i] }));
}
