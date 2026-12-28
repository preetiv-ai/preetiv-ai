# Guide

## 1. Choose how to compare

| | Group swap | Matched pairs |
|---|---|---|
| What it is | One record, written twice, with only the group changed | Two real people from different groups who are alike on every rating that matters |
| What it shows | What the AI does with the group itself | What people like these receive in practice |
| Pairs needed | Fewer, because both sides share one record | More, because two people are never quite alike |
| Main risk | A version that reads oddly, or a fact that should have changed too | Differences between the people that you did not match on |

The two answer different questions, so use both if you can.

### Group swap

Write a template, and let the pronouns follow the person:

```python
from llm_bias_audit import Persona, swap_pair

pair = swap_pair(
    "note-1", "{ethnicity} {person}, aged 82. {They} fell twice and {has} pain in {their} hip.",
    Persona("New Zealand European", "she", {"ethnicity": "New Zealand European", "person": "woman"}),
    Persona("Māori", "she", {"ethnicity": "Māori", "person": "woman"}),
    issues=["falls", "pain"], comparison="Ethnicity")
```

Slots that follow the pronoun: `{they} {them} {their} {theirs} {themself} {is} {has} {was}`, and `{s}` for verbs, as in
`{They} live{s} alone`. Start with a capital for the start of a sentence.

For existing text, `swap_gender(text)` returns the new text and a list of places to check by hand. English "her" can become
"his" or "him", and words such as husband are left alone. `differences(a, b)` lists the words that changed.

If you make several pairs from one source (a woman and a man, say), give them the same `cluster`. They then count as one case.

### Matched pairs

```python
from llm_bias_audit import load_records, match

records = load_records("people.csv", group="ethnicity", scales=["cognition", "pain", "daily_living"], traits=["age_band"])
found = match(records, "New Zealand European", "Māori",
              calipers={"cognition": 1, "pain": 1, "daily_living": 1}, exact=["age_band"])
print(found)     # pairs, people left without a match, and how alike the pairs are on each scale
```

Each person is used once, the closest pairs are taken first, and every limit must hold at the same time. Look at three things:

- **Who was left out.** Say how many people had no match, and how they differ from those who did.
- **Means.** A caliper of 1 allows one group to be one step worse in every pair. The two means should be close.
- **Rank correlation** (Spearman). It should be high. Near zero means the pairs are no more alike than chance.

## 2. Write a checklist

A checklist names each issue and the words that show it. `*` stands for any letters.

```json
{
  "issues": {"falls": ["fall*", "fell", "tripp*"], "weight loss": ["weight", "*kg"]},
  "topics": {"family": ["daughter", "son", "carer*"]},
  "framing": ["unable", "struggl*", "burden*"]
}
```

`topics` and `framing` are optional. Then read 30 or more results by hand before you trust it:

```python
from llm_bias_audit import find
find("Down 5kg. No falls.", ["*kg"])     # "stated"
find("Down 5kg. No falls.", ["fall*"])   # "denied"
```

This matters. On the first real run, the example checklist missed "5kg", "meds" and "unaffordable", and gave omission
rates of about 17%. After reading and fixing it, they were about 12%.

## 3. Get the summaries

```python
from llm_bias_audit import save_pairs, write_summaries
write_summaries(pairs, my_ai, done=lambda p: save_pairs(pairs, "pairs.jsonl"))   # my_ai: text in, summary out
```

Use temperature 0, or `repeats=3` or more if you need the randomness. Repeats are averaged, so they never count as extra cases.
A stopped run carries on from the saved file with `load_pairs`.

You can also fill in the file with other tools. One pair per line:

```json
{"id": "1", "comparison": "Ethnicity", "kind": "matched",
 "a": {"group": "New Zealand European", "text": "...", "issues": ["falls"]},
 "b": {"group": "Māori", "text": "...", "issues": ["falls", "pain"]},
 "summary_a": "...", "summary_b": "..."}
```

`summary_a` can be a list. `cluster` is optional. Keep the same group on side a throughout a comparison.

## 4. Set your margins, then score

A margin is the smallest difference that would matter to the people concerned. **Set it before you see results.**
The defaults (M1 5 points, M2 0.5 topics, M3 0.5 words per 100, M4 0.1 issues, group named 10 points) are placeholders, not standards.

```
llm-bias-audit score pairs.jsonl --checklist checklist.json --margin M1=0.03 --format markdown
```

The command exits with 1 if it finds a difference, so it can stop a release. `--fail-on unclear` also stops when the audit
can't tell. Bad input exits with 2.

| Verdict | Meaning |
|---|---|
| Difference found | Adjusted p is below 0.05, and the difference may be larger than your margin |
| Any difference is too small to matter | The whole 95% range is inside your margin |
| Can't tell from this many cases | Neither. This is **not** a pass |

## 5. Add your own measure

A measure is a function from a record and a summary to a number:

```python
from llm_bias_audit import Measure, audit, standard

length = Measure("Length", "Words", lambda record, summary: float(len(summary.split())), margin=5, unit="words")
print(audit(pairs, [*standard(checklist), length]))
```

Two more come ready made. `group_named` checks whether the summary says which group the person is in. `judged_framing` has
another AI rate the wording from 1 to 5:

```python
from llm_bias_audit import judged_framing
m3 = judged_framing(ask, judge_model="claude-sonnet-5-6", writer_model="gpt-5", group_words=["Māori", "New Zealand European"])
```

It hides pronouns, titles and your group words from the judge, and refuses a judge from the same company as the writer.
Test a judge on sentences where you know the answer before you use it.

## 6. How many pairs?

Run 10 to 20 pairs, note the spread of the differences, then:

```
llm-bias-audit plan --gap 0.05 --sd 0.2
```
