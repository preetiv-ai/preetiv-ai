// Runs the zero-shot model. Works in Node and in the browser: pass in the transformers.js library.
(function (root) {
  const MODEL = { id: 'MoritzLaurer/deberta-v3-xsmall-zeroshot-v1.1-all-33', revision: '262ae02f29173eec1c250f90804dc7edc677dcff', dtype: 'q8' };

  async function load(lib, { model = MODEL, onProgress } = {}) {
    const options = { revision: model.revision, progress_callback: onProgress };
    const [tokenizer, net] = await Promise.all([
      lib.AutoTokenizer.from_pretrained(model.id, options),
      lib.AutoModelForSequenceClassification.from_pretrained(model.id, { ...options, dtype: model.dtype }),
    ]);
    const labels = Object.entries(net.config.id2label);
    const yes = +labels.find(([, name]) => /^entail/i.test(name))[0];

    // One number per hypothesis: how much more the model believes "the email implies this" than not.
    return async function entail(text, hypotheses) {
      const inputs = tokenizer(hypotheses.map(() => text), { text_pair: hypotheses, padding: true, truncation: true });
      const { logits } = await net(inputs);
      const width = logits.dims[1];
      return hypotheses.map((_, i) => {
        const row = Array.from(logits.data.slice(i * width, (i + 1) * width));
        const rest = row.filter((_, k) => k !== yes), top = Math.max(...rest);
        return row[yes] - (top + Math.log(rest.reduce((sum, x) => sum + Math.exp(x - top), 0)));
      });
    };
  }

  const api = { MODEL, load };
  if (typeof module !== 'undefined') module.exports = api; else root.TriageModel = api;
})(this);
