// Runs the models off the main thread so the page stays responsive.
import * as lib from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js';
import { transcribe } from './transcribe.js';

self.onmessage = async ({ data }) => {
  try {
    const segments = await transcribe(lib, data.audio, { ...data.options, onProgress: (p) => self.postMessage({ progress: p }) });
    self.postMessage({ segments });
  } catch (e) {
    self.postMessage({ error: String(e?.message ?? e) });
  }
};
self.postMessage({ ready: true });
