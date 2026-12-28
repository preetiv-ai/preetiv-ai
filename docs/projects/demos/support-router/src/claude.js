// Runs the agents on Claude. Works in Node and in the browser: pass in an SDK client.
export const DEFAULT_MODEL = 'claude-opus-5-6';
const MAX_TURNS = 12;

export function claudeModel(client, { model = DEFAULT_MODEL, effort = 'medium', onUsage = () => {} } = {}) {
  async function send(body) {
    // A reply that broke its schema must be thrown away. Asking again usually works.
    for (let attempt = 0; ; attempt++) {
      const res = await client.beta.messages.create({
        model,
        max_tokens: 16000,
        cache_control: { type: 'ephemeral' },
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        ...body,
        output_config: { effort, ...body.output_config },
      });
      onUsage(res.usage);
      if (res.stop_reason === 'schema_enforcement_failed' && attempt < 2) continue;
      if (res.stop_reason === 'refusal') throw new Error('Claude declined to handle this message.');
      return res;
    }
  }
  const textOf = (res) => res.content.filter((b) => b.type === 'text').map((b) => b.text).join('');

  return {
    async run({ system, prompt, tools }) {
      const byName = new Map(tools.map((t) => [t.name, t]));
      const messages = [{ role: 'user', content: prompt }];
      for (let turn = 0; turn < MAX_TURNS; turn++) {
        const res = await send({
          system,
          messages,
          tools: tools.map((t) => ({ name: t.name, description: t.description, input_schema: t.inputSchema, strict: true })),
        });
        if (res.stop_reason === 'end_turn') return textOf(res);
        if (res.stop_reason !== 'tool_use') throw new Error(`Claude stopped early: ${res.stop_reason}`);
        messages.push({ role: 'assistant', content: res.content });
        const results = await Promise.all(
          res.content.filter((b) => b.type === 'tool_use').map(async (b) => {
            const base = { type: 'tool_result', tool_use_id: b.id };
            try {
              const tool = byName.get(b.name);
              if (!tool) throw new Error(`There is no tool called ${b.name}.`);
              return { ...base, content: await tool.execute(b.input) };
            } catch (err) {
              return { ...base, content: err.message, is_error: true };
            }
          }),
        );
        const ended = results.some((r) => !r.is_error && byName.get(res.content.find((b) => b.id === r.tool_use_id).name)?.ends);
        if (ended) return textOf(res);
        messages.push({ role: 'user', content: results });
      }
      throw new Error(`No answer after ${MAX_TURNS} turns.`);
    },

    async json({ system, prompt, schema }) {
      const res = await send({
        system,
        messages: [{ role: 'user', content: prompt }],
        output_config: { format: { type: 'json_schema', schema } },
      });
      if (res.stop_reason !== 'end_turn') throw new Error(`Claude stopped early: ${res.stop_reason}`);
      return JSON.parse(textOf(res));
    },
  };
}
