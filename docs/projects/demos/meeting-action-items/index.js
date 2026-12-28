// Entry point for other code, in Node or a browser module:
//   import { extractActionItems } from './index.js';
// The first argument is transcript text, or a list of speech segments
// [{ start, end, text, speaker? }]. Returns { items, maybe, people, date }.
import './dates.js';
import './engine.js';
import './model.js';

const { extract, toCSV, toMarkdown } = globalThis.ActionItems;

export function extractActionItems(input, { date, useModel = true } = {}) {
  const { items, maybe, people, date: used } = extract(input, { date, model: useModel ? globalThis.ACTION_MODEL : null });
  return { items, maybe, people, date: used };
}
export { toCSV, toMarkdown };
