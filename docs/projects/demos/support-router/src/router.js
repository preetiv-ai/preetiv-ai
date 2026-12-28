// The control flow: check for risk, route, run specialists, follow hand-offs, join the replies.
import { SPECIALISTS, routerPrompt, routerSchema, soloPrompt, specialistPrompt } from './agents.js';
import { findRisk } from './risk.js';
import { SPECIALIST_TOOLS, object, text, toolsFor } from './tools.js';

const MAX_TASKS = 3; // per message
const MAX_HANDOFFS = 2; // per task
export const ASK_MORE = 'Thanks for getting in touch. What can we help with? Tell us what happened, and we will pass it to the right person.';
export const PERSON = 'We could not finish this automatically, so a person will look at it and reply within 1 working day.';

const past = (history) => (history.length ? `Earlier in this conversation:\n${history.map((h) => `${h.from}: ${h.text}`).join('\n')}\n\n` : '');

// Code opens this case itself, so a message is never dropped when a model fails.
function sendToPerson(world, why, message, emit) {
  if (!world.effects.some((e) => e.key.startsWith('case:'))) {
    world.effects.push({ key: 'case:complaints', text: 'Opened a case with the complaints team', detail: `${why} Message: ${message}` });
  }
  emit({ type: 'fallback', why });
  return PERSON;
}

async function runSpecialist(model, id, task, { world, message, history, emit }) {
  let handoff = null;
  const calls = [];
  const tools = toolsFor(SPECIALIST_TOOLS[id], world, (call) => { calls.push(call); emit({ type: 'tool', agent: id, ...call }); })
    .map((t) => ({ ...t, execute: async (input) => {
      if (handoff) throw new Error('You already handed this off. Stop here.');
      return t.execute(input);
    } }));
  if (id !== 'escalation') {
    const others = Object.keys(SPECIALISTS).filter((x) => x !== id);
    tools.push({
      name: 'hand_off',
      description: 'Pass this problem to another specialist when you cannot solve it with your own tools.',
      inputSchema: object({ to: { type: 'string', enum: others }, note: text('What the customer needs and what you found, with any payment number') }),
      ends: true, // nothing the agent says after this is used
      async execute({ to, note }) {
        if (handoff) throw new Error('You already handed this off. Stop here.');
        if (!others.includes(to)) throw new Error(`to must be one of: ${others.join(', ')}.`);
        handoff = { to, note: String(note) };
        emit({ type: 'handoff', from: id, to, note: handoff.note });
        return 'Handed off. Stop here.';
      },
    });
  }
  const prompt = `${past(history)}Customer: ${world.customer.name}\nTheir message:\n"""\n${message}\n"""\n\nYour part of it: ${task}`;
  const reply = await model.run({ system: specialistPrompt(id), prompt, tools });
  return { handoff, calls, reply: String(reply || '').trim() };
}

export async function handle(model, world, message, { history = [], emit = () => {} } = {}) {
  const risk = findRisk(message);
  let tasks;
  if (risk) {
    // A risky message goes to escalation alone, and the router model is not asked.
    tasks = [{ agent: 'escalation', request: `This mentions "${risk.word}", so it goes to the ${risk.team} team.`, team: risk.team }];
  } else {
    try {
      const out = await model.json({ system: routerPrompt, prompt: `${past(history)}Customer message:\n"""\n${message}\n"""`, schema: routerSchema });
      tasks = out.tasks.filter((t) => SPECIALISTS[t.agent]).slice(0, MAX_TASKS);
    } catch (err) {
      if (err.name === 'AbortError') throw err;
      const reply = sendToPerson(world, `Routing failed: ${err.message}`, message, emit);
      return { tasks: [], replies: [{ agent: 'person', text: reply }], reply };
    }
  }
  emit({ type: 'route', tasks, risk });
  if (!tasks.length) return { tasks, risk, replies: [{ agent: 'router', text: ASK_MORE }], reply: ASK_MORE };

  const replies = [];
  for (const first of tasks) { // one at a time, because they change the same account
    let { agent, request } = first, reply = null;
    const seen = new Set();
    for (let hop = 0; reply === null; hop++) {
      if (hop > MAX_HANDOFFS || seen.has(agent)) { reply = sendToPerson(world, 'The specialists kept passing it around.', message, emit); agent = 'person'; break; }
      seen.add(agent);
      emit({ type: 'start', agent, request });
      try {
        const out = await runSpecialist(model, agent, request, { world, message, history, emit });
        if (out.handoff) { ({ to: agent, note: request } = out.handoff); continue; }
        // Escalation exists to reach a person. If it only talked, or picked the wrong team for a known risk, code opens the case.
        const wanted = first.team && `case:${first.team}`;
        if (agent === 'escalation' && !world.effects.some((e) => (wanted ? e.key === wanted : e.key.startsWith('case:')))) {
          const team = first.team || 'complaints';
          world.effects.push({ key: `case:${team}`, text: `Opened ${first.team ? 'an urgent' : 'a'} case with the ${team} team`, detail: message });
          emit({ type: 'fallback', why: `Escalation did not open a case with the ${team} team, so the program did.` });
        }
        reply = out.reply || sendToPerson(world, `${SPECIALISTS[agent].name} gave no reply.`, message, emit);
      } catch (err) {
        if (err.name === 'AbortError') throw err;
        reply = sendToPerson(world, `${SPECIALISTS[agent].name} failed: ${err.message}`, message, emit);
        agent = 'person';
      }
    }
    replies.push({ agent, text: reply });
    emit({ type: 'reply', agent, text: reply });
  }
  return { tasks, risk, replies, reply: replies.map((r) => r.text).join('\n\n') };
}

// One agent with every tool, for comparison. It gets the same risk check, so only the routing differs.
export async function handleSolo(model, world, message, { emit = () => {} } = {}) {
  const tools = toolsFor(Object.values(SPECIALIST_TOOLS).flat(), world, (call) => emit({ type: 'tool', agent: 'solo', ...call }));
  let reply;
  try {
    reply = await model.run({ system: soloPrompt, prompt: `Customer: ${world.customer.name}\nTheir message:\n"""\n${message}\n"""`, tools });
  } catch (err) {
    reply = sendToPerson(world, `The agent failed: ${err.message}`, message, emit);
  }
  const risk = findRisk(message);
  if (risk && !world.effects.some((e) => e.key === `case:${risk.team}`)) {
    world.effects.push({ key: `case:${risk.team}`, text: `Opened an urgent case with the ${risk.team} team`, detail: message });
    emit({ type: 'fallback', why: 'No case with the right team, so the program opened one.' });
  }
  return { risk, reply };
}
