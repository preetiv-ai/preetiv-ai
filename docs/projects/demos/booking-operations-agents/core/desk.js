// Joins the database, the agents and a model. The web page, the server and the tests all use this one class.
import { Agents } from './agents.js';
import { NOW } from './seed.js';

const FN = /^[a-z_]+$/;
// `sql(role, text, params)` must run one statement as that database role, in its own transaction.
export class Desk {
  constructor({ sql, ask, onStep, oneAgent }) { Object.assign(this, { sql, ask, onStep, oneAgent }); }

  call = async (role, fn, ...args) => {
    if (!FN.test(fn)) throw new Error('bad function name');
    for (let n = 0; ; n++) {
      try { return (await this.sql(role, `select ${fn}(${args.map((_, i) => '$' + (i + 1)).join(',')}) as r`, args)).rows[0].r; }
      catch (e) { if (n > 4 || !['40P01', '40001'].includes(e.code)) throw e; }
    }
  };

  async open() {
    const rows = async q => (await this.sql(null, q, [])).rows;
    this.clinic = { business: (await rows('select business from desk'))[0].business, clinics: await rows('select id, name from clinics order by id'), services: await rows('select id, name, minutes, price_cents from services order by price_cents'),
      staff: await rows(`select s.id, s.name, c.name as clinic, (select array_agg(service_id order by service_id) from staff_services x where x.staff_id = s.id) as does from staff s join clinics c on c.id = s.clinic_id order by s.id`) };
    return this;
  }
  now = async () => (await this.sql(null, `select to_char(app_now(), 'YYYY-MM-DD HH24:MI') as t`, [])).rows[0].t;
  // Practice clock only. A real desk runs on real time.
  async setClock(t) { const r = await this.sql(null, `update clock set at = $1::timestamptz where at is not null returning 1`, [t]); if (!r.rows.length) throw new Error('this desk runs on real time'); return this.background(); }

  receive = (customer, body, key = null) => this.call('frontdesk', 'receive', customer, body, key);

  // Take one waiting message and deal with it. Safe to run in many processes at once.
  async answerOne() {
    const m = await this.call('frontdesk', 'next_message');
    if (!m) return false;
    const agents = new Agents({ call: this.call, ask: this.ask, clinic: this.clinic, oneAgent: this.oneAgent, onStep: s => this.onStep?.({ message: m.id, ...s }) });
    let r;
    try { r = await agents.handle(m, await this.now(), m.tries > 3); }
    catch (e) { await this.call('frontdesk', 'try_later', m.id); throw e; }      // model down: try again in 20 seconds, then give it to a person
    await this.call('frontdesk', 'finish_message', m.id, r.agent, r.text);
    await this.background();
    return r;
  }
  // The agents that wait for events, not messages. None of them needs a model.
  async background() {
    await this.call('noshow', 'noshow_work');
    for (let more = true; more;) more = [await this.call('refunds', 'refund_work'), await this.call('waitlist', 'waitlist_work')].some(Boolean);
  }
  board = (from, to) => this.call('staff', 'board', from, to);
  thread = customer => this.call('staff', 'thread', customer);
  async decide(id, yes, who) { const r = await this.call('staff', 'decide', id, yes, who); await this.background(); return r; }
  checkIn = id => this.call('staff', 'check_in', id);
  async clinicCancel(id) { const r = await this.call('staff', 'clinic_cancel', id); await this.background(); return r; }
}
export { NOW };
