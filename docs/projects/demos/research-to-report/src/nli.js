// The 87 MB language-inference model that judges whether a quote supports a sentence. Runs on the CPU,
// in Node or in a web page. Pass in the transformers.js module.
const MODEL = "Xenova/nli-deberta-v3-xsmall";

export async function loadClassifier({ AutoTokenizer, AutoModelForSequenceClassification }, { model = MODEL, ...options } = {}) {
  const tokenizer = await AutoTokenizer.from_pretrained(model, options);
  const network = await AutoModelForSequenceClassification.from_pretrained(model, { dtype: "q8", ...options });
  const labels = Object.values(network.config.id2label).map((l) => l.toLowerCase());
  const order = ["contradiction", "entailment", "neutral"].map((name) => labels.indexOf(name));
  /** Resolves to the probabilities [contradiction, entailment, neutral]. */
  return async (evidence, claim) => {
    const inputs = await tokenizer(evidence, { text_pair: claim, truncation: true, max_length: 384 });
    const { logits } = await network(inputs);
    const values = Array.from(logits.data, Number);
    const top = Math.max(...values);
    const exps = values.map((v) => Math.exp(v - top));
    const total = exps.reduce((a, b) => a + b);
    return order.map((i) => exps[i] / total);
  };
}
