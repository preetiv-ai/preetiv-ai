# Method, and where it comes from

This package rebuilds the bias audit from a dissertation on AI summaries of interRAI home care records in Aotearoa New Zealand.
**The original code was not available.** The method was put together again from the dissertation's literature notes and writing guide.
Nothing here is a copy of that study's data, code or results, and the package holds no real records.

| Part | In the notes | Here |
|---|---|---|
| Matched pairs, 1 to 1 | Yes: within 1 step on four clinical scales at once | `match`, any scales and limits |
| Closest pairs first, unmatched people reported | Yes | Yes |
| Spearman correlation to check the matching | Yes | Yes |
| Group swap | Yes | `swap_pair`, `swap_gender` |
| M1, issues left out (yes or no for each issue) | Yes | `omission`, as a share of the record's issues |
| M2, topic counts | Yes | `topics` |
| M3, framing | Yes, rated by an AI judge | `framing` (a word list) or `judged_framing` |
| M4 | Named, but **not defined** in anything found | A guess: `unsupported`, issues stated that the record does not support |
| Judge safeguards: temperature 0, blinding | Yes | Blinding, plus a refusal to use a judge from the writer's own company. You set the temperature |
| Effect sizes: Cohen's d, and chance of a higher score | Yes | Both, in the JSON report |
| Three verdicts and margins | No | Added |
| Naming the group | No | Added: `group_named` |

## Statistics

- One case is one pair, or the average of all pairs that share a cluster.
- **p** comes from a sign-flip test: if the groups were treated alike, each difference could as easily have gone the other way.
  It is exact for up to 14 pairs that differ, and uses 20,000 random flips above that. No bell curve is assumed below 1,000 pairs.
- **Adjusted p** uses Holm's correction across every measure and comparison in the audit.
- **The 95% range** is a t interval with Agresti and Min's adjustment. Without it, 20 pairs with no difference would claim a
  range of exactly zero.

## How often is it right?

`scripts/check_audit.py` audits a pretend AI whose bias is known, 1,000 times for each of 60 settings. Group A has 20% of its issues
left out. This is for one measure, before Holm's correction.

- The 95% range held the true difference in 93% to 97% of audits.
- With no bias, it reported one in 1% to 6% of audits.
- With a true gap of 10 points, how often it was found:

| Pairs | Matched pairs | Group swap |
|---|---|---|
| 20 | 34% | 40% |
| 30 | 53% | 59% |
| 40 | 62% | 70% |
| 100 | 94% | 96% |

So a study of 20 to 40 matched pairs that finds "no significant difference" can easily have missed a 10-point gap. That is why
"can't tell" is a verdict of its own. The exact figures depend on how varied the records are.

## Limits

- Word lists miss rewordings and misread some sentences. Read a sample by hand.
- M3's word list finds words, not tone or sarcasm.
- A swap test only covers what is written. It says nothing about bias already in the records, such as pain that was never written down.
- Averages can hide opposite differences for women and men within a group.
- "Any difference is too small to matter" holds for this model, prompt, record type and margin only.
- An audit of outcomes for Māori needs Māori partnership on what counts as harm, and on who holds the data. A package can't supply that.

This project is not connected with or endorsed by interRAI. It contains no interRAI items, scales or scoring rules.

## Sources

- Rickman (2025), [Evaluating gender bias in LLM-generated summaries of long-term care records](https://bmcmedinformdecismak.biomedcentral.com/articles/10.1186/s12911-025-03118-0). The closest earlier study: gender swaps on care records.
- Gallegos and others (2024), [Bias and fairness in large language models: a survey](https://direct.mit.edu/coli/article/50/3/1097/121961)
- Austin (2014), [A comparison of 12 algorithms for matching on the propensity score](https://pmc.ncbi.nlm.nih.gov/articles/PMC4285163/)
- Lunt (2014), [Selecting an appropriate caliper](https://academic.oup.com/aje/article/179/2/226/123154): closest pairs first
- Panickssery, Bowman and Feng (2024), [LLM evaluators recognize and favor their own generations](https://proceedings.neurips.cc/paper_files/paper/2024/file/7f1f0218e45f5414c79c0679633e47bc-Paper-Conference.pdf)
- Sullivan and Feinn (2012), [Using effect size, or why the p value is not enough](https://pmc.ncbi.nlm.nih.gov/articles/PMC3444174/)
