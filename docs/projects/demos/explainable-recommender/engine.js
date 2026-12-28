// The recommender in the browser. Same sums as explainrec/model.py; a test compares the two.
function unpackLinks(links) {
  const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;
  return { ...links, index: new Uint16Array(bytes(links.index)), value: new Int16Array(bytes(links.value)) };
}

// How much each rated book counts: liked = 1, didn't like = -0.5, ignored = 0.
function profile(model, liked, disliked, ignored = []) {
  const x = new Float64Array(model.n);
  for (const i of liked) x[i] = 1;
  for (const i of disliked) x[i] = -model.dislike;
  for (const i of ignored) x[i] = 0;
  return x;
}

// One part per rated book with a link to `book`, largest first. The parts add up to the score.
function reasons(model, x, book) {
  const parts = [];
  for (let k = book * model.keep; k < (book + 1) * model.keep; k++) {
    const i = model.index[k], part = x[i] * model.value[k] / model.scale;
    if (part) parts.push({ book: i, part });
  }
  return parts.sort((a, b) => b.part - a.part || a.book - b.book);
}

function allScores(model, x) {
  const scores = new Float64Array(model.n);
  for (let j = 0; j < model.n; j++) {
    let sum = 0;
    for (let k = j * model.keep; k < (j + 1) * model.keep; k++) sum += x[model.index[k]] * model.value[k];
    scores[j] = sum / model.scale;
  }
  return scores;
}

// Every book the reader has not rated and `allow` accepts, best first.
function ranking(model, x, read, allow = () => true) {
  const scores = allScores(model, x), seen = new Set(read), order = [];
  for (let j = 0; j < model.n; j++) if (!seen.has(j) && allow(j)) order.push(j);
  order.sort((a, b) => scores[b] - scores[a] || a - b);
  return { scores, order };
}

// Take away the strongest remaining reason until the book leaves the first `n`.
function fewestToDrop(model, x, read, book, n = 10, allow, limit = 10) {
  const y = x.slice(), removed = [];
  while (removed.length < limit) {
    const first = reasons(model, y, book)[0];
    if (!first || first.part <= 0) return null;
    y[first.book] = 0;
    removed.push(first.book);
    if (!ranking(model, y, read, allow).order.slice(0, n).includes(book)) return removed;
  }
  return null;
}

if (typeof module !== "undefined") module.exports = { unpackLinks, profile, reasons, allScores, ranking, fewestToDrop };
