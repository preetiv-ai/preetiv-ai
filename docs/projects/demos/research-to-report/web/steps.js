// One line of the "How it got there" list for each thing the agent does. Recorded runs store these lines.
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

export function step(event, parts) {
  switch (event.type) {
    case "search": {
      const titles = [...new Set(event.passages.map((p) => p.title))];
      return { title: `Searched "${event.query}"`, detail: [titles.length ? titles.join(", ") : "Nothing found"] };
    }
    case "plan":
      return { title: `Split the question into ${plural(event.parts.length, "part")}`, detail: event.parts.map((p) => p.question) };
    case "notes":
      return { title: `Took ${plural(event.notes.length, "note")}${event.answered ? "" : ", still looking"}`, detail: [parts[event.part]] };
    case "draft":
      return { title: "Wrote a first draft", detail: ["Next, each sentence is checked against the text it cites"] };
    case "revise":
      return { title: "Checked every sentence", detail: [`${event.revised} rewritten, ${event.dropped.length} cut`] };
    case "done":
      return event.report.dropped.length || event.report.revised ? null
        : { title: event.report.notes.length ? "Every sentence passed the check" : "Found nothing to report", detail: [] };
    default:
      return null;
  }
}
