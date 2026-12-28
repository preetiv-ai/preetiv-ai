// Every agent talks to a model through one function: json({ system, prompt, schema }).
export const CLAUDE_MODEL = 'claude-opus-5-6';

// Works in Node and in the browser: pass in an Anthropic SDK client.
export function claudeModel(client, { model = CLAUDE_MODEL, effort = 'medium' } = {}) {
  return {
    name: model,
    async json({ system, prompt, schema }) {
      // A reply that broke its schema must be thrown away. Asking again usually works.
      for (let attempt = 0; ; attempt++) {
        const res = await client.beta.messages.create({
          model,
          max_tokens: 16000,
          betas: ['server-side-fallback-2026-07-01'],
          fallbacks: 'default',
          system,
          messages: [{ role: 'user', content: prompt }],
          output_config: { effort, format: { type: 'json_schema', schema } },
        });
        if (res.stop_reason === 'schema_enforcement_failed' && attempt < 2) continue;
        if (res.stop_reason === 'refusal') throw new Error('Claude declined to answer.');
        if (res.stop_reason !== 'end_turn') throw new Error(`Claude stopped early: ${res.stop_reason}`);
        return JSON.parse(res.content.filter((b) => b.type === 'text').map((b) => b.text).join(''));
      }
    },
  };
}

// Small models can repeat themselves without end, so every text and list gets a limit.
export function limit(schema) {
  if (schema.type === 'object') {
    return { ...schema, properties: Object.fromEntries(Object.entries(schema.properties).map(([k, v]) => [k, limit(v)])) };
  }
  if (schema.type === 'array') return { maxItems: 8, ...schema, items: limit(schema.items) };
  if (schema.type === 'string' && !schema.enum) return { ...schema, maxLength: 500 };
  return schema;
}

// Joins a streamed reply. Streaming matters because Node gives up on a silent server after 5 minutes.
async function streamed(res) {
  let reply = '';
  let rest = '';
  const decoder = new TextDecoder();
  const take = (line) => {
    if (!line.startsWith('data:') || line.includes('[DONE]')) return;
    const event = JSON.parse(line.slice(5));
    if (event.error) throw new Error(`The local model failed: ${event.error.message}`);
    reply += event.choices?.[0]?.delta?.content ?? '';
  };
  for await (const chunk of res.body) {
    const lines = (rest + decoder.decode(chunk, { stream: true })).split('\n');
    rest = lines.pop();
    lines.forEach(take);
  }
  take(rest);
  return reply;
}

// Any server with an OpenAI-style API: Ollama, llama.cpp, LM Studio.
export function localModel({ url = 'http://localhost:11434', model = 'qwen3.5:4b' } = {}) {
  return {
    name: model,
    async json({ system, prompt, schema }) {
      for (let attempt = 0; ; attempt++) {
        const res = await fetch(`${url.replace(/\/$/, '')}/v1/chat/completions`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            model,
            stream: true,
            temperature: attempt ? 0.4 : 0,
            max_tokens: 1800,
            reasoning_effort: 'none',
            chat_template_kwargs: { enable_thinking: false },
            messages: [{ role: 'system', content: system }, { role: 'user', content: prompt }],
            response_format: { type: 'json_schema', json_schema: { name: 'reply', strict: true, schema: limit(schema) } },
          }),
        });
        if (!res.ok) throw new Error(`The local model answered ${res.status}: ${(await res.text()).slice(0, 200)}`);
        const reply = await streamed(res);
        try {
          return JSON.parse(reply);
        } catch {
          if (attempt === 2) throw new Error('The local model did not return usable JSON after 3 tries.');
        }
      }
    },
  };
}

// Wraps a model to count calls and run at most `max` of them at once.
export function metered(model, { max = 4, signal } = {}) {
  let running = 0;
  const waiting = [];
  const meter = {
    name: model.name,
    calls: 0,
    async json(request) {
      signal?.throwIfAborted();
      if (running >= max) await new Promise((go) => waiting.push(go));
      else running++;
      try {
        signal?.throwIfAborted();
        meter.calls++;
        return await model.json(request);
      } finally {
        if (waiting.length) waiting.shift()();
        else running--;
      }
    },
  };
  return meter;
}
