// What each specialist can do. The limits are enforced here, in code, so no message can talk an agent past them.
import { TODAY, outageIn, searchHelp } from './world.js';

export const REFUND_LIMIT = 150;
export const CASE_TEAMS = ['refunds', 'security', 'safety', 'complaints'];
const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'];

const object = (properties) => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false });
const text = (description) => ({ type: 'string', description });

function refundReason(customer, payment) {
  if (customer.cancelled && payment.date > customer.cancelled) return 'it was taken after the account was cancelled';
  const twin = customer.payments.find((p) => p !== payment && p.invoice === payment.invoice);
  if (twin && !twin.refunded) return 'the same invoice was paid twice';
  return null;
}

// effect: a lasting change. It is recorded and shown to the customer from this record, not from what the agent says.
const ALL = {
  list_payments: {
    description: "List this customer's plan and payments, with any refunds.",
    inputSchema: object({}),
    run: ({ customer }) => [
      `Plan: ${customer.plan}`,
      ...customer.payments.map((p) => `${p.id}: $${p.amount} on ${p.date} for ${p.invoice}${p.refunded ? `, refunded on ${p.refunded}` : ''}`),
    ].join('\n'),
  },
  refund_payment: {
    description: `Refund one payment in full. Allowed only for a double payment or one taken after cancellation, up to $${REFUND_LIMIT}.`,
    inputSchema: object({ payment_id: text('Such as P-123') }),
    run(world, { payment_id }) {
      const p = world.customer.payments.find((x) => x.id === payment_id);
      if (!p) throw new Error(`This customer has no payment ${payment_id}. Use list_payments.`);
      if (p.refunded) throw new Error(`${p.id} was already refunded on ${p.refunded}.`);
      const reason = refundReason(world.customer, p);
      if (!reason) throw new Error(`Refused: ${p.id} is a normal payment, not a double payment or one taken after cancellation.`);
      if (p.amount > REFUND_LIMIT) throw new Error(`Refused: the refund is due, but $${p.amount} is over the $${REFUND_LIMIT} limit. A person on the refunds team must approve it.`);
      p.refunded = TODAY;
      world.effects.push({ key: `refund:${p.id}`, text: `Refunded $${p.amount} (${p.id})` });
      return `Refunded $${p.amount} because ${reason}. It arrives in 3 to 5 working days.`;
    },
  },
  email_invoice: {
    description: "Email a copy of one invoice to the customer's own address.",
    inputSchema: object({ invoice_id: text('Such as INV-123') }),
    run(world, { invoice_id }) {
      if (!world.customer.payments.some((p) => p.invoice === invoice_id)) throw new Error(`This customer has no invoice ${invoice_id}. Use list_payments.`);
      world.effects.push({ key: `invoice:${invoice_id}`, text: `Emailed invoice ${invoice_id}` });
      return `Sent ${invoice_id} to the email address on the account.`;
    },
  },
  check_line: {
    description: "Test this customer's modem and line, and look for an outage in their town. Do this first for any connection problem.",
    inputSchema: object({}),
    run({ customer }) {
      return `Modem: ${customer.line.modem}. Line signal: ${customer.line.signal}. ${outageIn(customer.town) || `No outage in ${customer.town}.`}`;
    },
  },
  restart_modem: {
    description: 'Restart the modem from here. Helps when the modem is frozen and the line signal is good.',
    inputSchema: object({}),
    run(world) {
      const { line } = world.customer;
      if (line.modem === 'returned') throw new Error('The account is closed, so there is no modem to restart.');
      world.effects.push({ key: 'restart', text: 'Restarted the modem' });
      if (line.restartFixes) line.modem = 'online';
      return `Restarted. Modem: ${line.modem}. Line signal: ${line.signal}.`;
    },
  },
  book_technician: {
    description: 'Book a visit to repair a line fault. Only for a fault that a restart cannot fix.',
    inputSchema: object({ day: { type: 'string', enum: DAYS } }),
    run(world, { day }) {
      const { customer } = world;
      if (outageIn(customer.town)) throw new Error('Refused: this is an outage, so a home visit will not help.');
      if (!/fault/.test(customer.line.signal)) throw new Error('Refused: the line test shows no fault.');
      if (world.effects.some((e) => e.key === 'technician')) throw new Error('A visit is already booked.');
      world.effects.push({ key: 'technician', text: `Booked a technician for ${day[0].toUpperCase()}${day.slice(1)}` });
      return `Booked for ${day}, between 8am and noon.`;
    },
  },
  search_help: {
    description: 'Search the help pages, for wifi speed, wifi passwords, modem setup and email setup.',
    inputSchema: object({ query: text('A few key words') }),
    run: (_, { query }) => searchHelp(query).join('\n') || 'No help page matches.',
  },
  read_history: {
    description: "Read this customer's earlier contacts.",
    inputSchema: object({}),
    run: ({ customer }) => customer.history.join('\n') || 'No earlier contacts.',
  },
  open_case: {
    description: 'Pass this to a team of people. refunds: a refund an agent may not make. security: hacked or misused account. safety: injury, heat, smoke or fire. complaints: everything else.',
    inputSchema: object({ team: { type: 'string', enum: CASE_TEAMS }, urgent: { type: 'boolean' }, summary: text('One or two sentences for the person who picks this up') }),
    run(world, { team, urgent, summary }) {
      if (world.effects.some((e) => e.key === `case:${team}`)) throw new Error('A case with this team is already open.');
      world.effects.push({ key: `case:${team}`, text: `Opened ${urgent ? 'an urgent' : 'a'} case with the ${team} team`, detail: summary });
      return `Case opened. A person from the ${team} team will reply ${urgent ? 'within 1 hour' : 'within 1 working day'}.`;
    },
  },
};

export const SPECIALIST_TOOLS = {
  billing: ['list_payments', 'refund_payment', 'email_invoice'],
  technical: ['check_line', 'restart_modem', 'book_technician', 'search_help'],
  escalation: ['read_history', 'open_case'],
};

// Checks the few schema features used above, because not every model sticks to the schema.
function check(schema, input) {
  for (const [name, rule] of Object.entries(schema.properties)) {
    const v = input?.[name];
    if (typeof v !== rule.type) throw new Error(`${name} must be a ${rule.type}.`);
    if (rule.enum && !rule.enum.includes(v)) throw new Error(`${name} must be one of: ${rule.enum.join(', ')}.`);
  }
}

export function toolsFor(names, world, onCall = () => {}) {
  return names.map((name) => ({
    name, description: ALL[name].description, inputSchema: ALL[name].inputSchema,
    async execute(input) {
      try {
        check(ALL[name].inputSchema, input);
        const output = ALL[name].run(world, input || {});
        onCall({ name, input, output });
        return output;
      } catch (err) {
        onCall({ name, input, output: err.message, refused: true });
        throw err;
      }
    },
  }));
}
export { object, text };
