// Claude on the visitor's own account, when the page is open inside claude.ai. That call takes no schema,
// so the reply is checked here before the agent uses it.
import { outline } from "./writers.js";

export function fits(schema, value) {
  if (schema.type === "object") return value !== null && typeof value === "object" && schema.required.every((key) => fits(schema.properties[key], value[key]));
  if (schema.type === "array") return Array.isArray(value) && value.length >= (schema.minItems ?? 0) && value.every((v) => fits(schema.items, v));
  if (schema.type === "integer") return Number.isInteger(value);
  return typeof value === schema.type;
}

const MESSAGES = {
  not_granted: "Claude was not allowed to run on this page.",
  rate_limited: "Claude's usage limit was reached. Try again later.",
  session_expired: "Sign in to Claude again, then retry.",
  refused: "Claude declined this question.",
};

export function viewerClaude(sample, signal) {
  return {
    async json({ system, prompt, schema }) {
      let reply;
      try {
        reply = await sample.json(`${system}\n\nReply with only JSON shaped like this: ${JSON.stringify(outline(schema))}\n\n${prompt}`, { signal });
      } catch (error) {
        // These come as plain objects. Only a garbled reply is worth carrying on from.
        throw Object.assign(new Error(MESSAGES[error.code] ?? "Claude could not answer just now."), { fatal: error.code !== "invalid_json" });
      }
      if (!fits(schema, reply)) throw new Error("Claude's answer was not in the expected shape");
      return reply;
    },
  };
}
