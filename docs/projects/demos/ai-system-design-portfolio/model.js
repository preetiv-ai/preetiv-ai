// The arithmetic behind each design. Used by the page, the build and the tests.
// Inputs are assumptions about invented companies. Prices are US$ per million tokens, checked 28 December 2026:
// https://platform.claude.com/docs/en/about-claude/pricing
(function (root) {
  const PRICES = {
    haiku: { name: 'Claude Haiku 5.5', input: 0.1, write: 0.125, read: 0.01, output: 0.5 },
    sonnet: { name: 'Claude Sonnet 5.6', input: 2, write: 2.5, read: 0.1, output: 10 },
    opus: { name: 'Claude Opus 5.6', input: 4, write: 5, read: 0.2, output: 20 },
  };

  // Cost of one model call. A share `hit` of calls finds the fixed part of the prompt in the cache; the rest write it.
  function callCost(price, { cached = 0, fresh, out, hit = 100 }) {
    const h = hit / 100;
    return (cached * (h * price.read + (1 - h) * price.write) + fresh * price.input + out * price.output) / 1e6;
  }

  const int = (n) => Math.round(n).toLocaleString('en-NZ');
  const dec = (d) => (n) => n.toLocaleString('en-NZ', { minimumFractionDigits: d, maximumFractionDigits: d });
  const usd = (d) => (n) => 'US$' + dec(d)(n);
  const pct = (d) => (n) => dec(d)(n) + '%';

  // inputs: [key, label, default, min, max, step]    outputs: [key, label, format]
  const MODELS = {
    'power-bill-helper': {
      inputs: [
        ['customers', 'Customers', 300000, 10000, 2000000, 10000],
        ['chatPct', 'Customers who open a chat each month (%)', 8, 1, 40, 1],
        ['turns', 'Questions per chat', 4, 1, 12, 1],
        ['cached', 'Fixed prompt, cached (tokens)', 3500, 0, 20000, 500],
        ['fresh', 'New text per question (tokens)', 2500, 500, 20000, 500],
        ['out', 'Output per question, with thinking (tokens)', 500, 100, 4000, 100],
        ['hit', 'Prompt cache hits (%)', 90, 0, 100, 5],
        ['peakDay', 'Busiest day against an average day (times)', 2.5, 1, 10, 0.5],
        ['peakHour', 'Share of a day in its busiest hour (%)', 12, 5, 50, 1],
        ['secs', 'Seconds to answer', 6, 1, 30, 1],
        ['call', 'Cost of one phone call (US$)', 5, 1, 30, 1],
      ],
      outputs: [
        ['chats', 'Chats a month', int],
        ['perSec', 'Questions a second in the busiest hour', dec(2)],
        ['inFlight', 'Answers being written at once', dec(1)],
        ['chatCost', 'Model cost per chat, Sonnet 5.6', usd(3)],
        ['month', 'Model cost a month, Sonnet 5.6', usd(0)],
        ['monthHaiku', 'The same on Haiku 5.5', usd(0)],
        ['monthOpus', 'The same on Opus 5.6', usd(0)],
        ['breakEven', 'Chats that must replace a call to pay for the model', pct(1)],
      ],
      run(i) {
        const chats = i.customers * i.chatPct / 100, turns = chats * i.turns;
        const perSec = turns / 30 * i.peakDay * i.peakHour / 100 / 3600;
        const month = (m) => turns * callCost(PRICES[m], i);
        const chatCost = month('sonnet') / chats;
        return { chats, perSec, inFlight: perSec * i.secs, chatCost, month: month('sonnet'), monthHaiku: month('haiku'), monthOpus: month('opus'), breakEven: chatCost / i.call * 100 };
      },
    },
    'scam-payment-check': {
      inputs: [
        ['customers', 'Customers', 1000000, 50000, 5000000, 50000],
        ['each', 'Payments to other people per customer each month', 12, 1, 60, 1],
        ['oneIn', 'One payment in this many is a scam', 20000, 1000, 200000, 1000],
        ['alertPct', 'Payments that get a specific warning (%)', 0.2, 0.01, 5, 0.01],
        ['alertRecall', 'Scams that get that warning (%)', 60, 5, 100, 5],
        ['holdPct', 'Payments held for a call (%)', 0.01, 0.001, 0.5, 0.001],
        ['holdRecall', 'Scams that get held (%)', 25, 5, 100, 5],
        ['mins', 'Staff minutes per held payment', 12, 1, 60, 1],
        ['peakDay', 'Busiest day against an average day (times)', 2, 1, 10, 0.5],
        ['peakHour', 'Share of a day in its busiest hour (%)', 12, 5, 50, 1],
        ['burst', 'Headroom above the busiest hour (times)', 3, 1, 10, 1],
      ],
      outputs: [
        ['payments', 'Payments checked a month', int],
        ['perSec', 'Payments a second in the busiest hour', int],
        ['design', 'Payments a second to build for', int],
        ['scams', 'Scam payments a month', int],
        ['never', 'Accuracy of a model that never warns', pct(3)],
        ['alerts', 'Specific warnings a month', int],
        ['caught', 'Scams among those warnings', int],
        ['falsePer', 'Honest payments warned per scam', int],
        ['holds', 'Payments held a month', int],
        ['holdsReal', 'Scams among those held', int],
        ['staff', 'Full-time staff to make the calls (120 hours a month each)', dec(1)],
      ],
      run(i) {
        const payments = i.customers * i.each, scams = payments / i.oneIn;
        const perSec = payments / 30 * i.peakDay * i.peakHour / 100 / 3600;
        const alerts = payments * i.alertPct / 100, caught = Math.min(alerts, scams * i.alertRecall / 100);
        const holds = payments * i.holdPct / 100, holdsReal = Math.min(holds, scams * i.holdRecall / 100);
        return { payments, perSec, design: perSec * i.burst, scams, never: 100 - 100 / i.oneIn, alerts, caught, falsePer: (alerts - caught) / caught, holds, holdsReal, staff: holds * i.mins / 60 / 120 };
      },
    },
    'home-visit-notes': {
      inputs: [
        ['workers', 'Support workers', 800, 10, 10000, 10],
        ['visits', 'Visits per worker each day', 8, 1, 20, 1],
        ['days', 'Working days a month', 22, 1, 31, 1],
        ['mins', 'Minutes spoken per note', 1.5, 0.5, 10, 0.5],
        ['kbps', 'Audio size (kilobits a second)', 24, 8, 128, 8],
        ['speed', 'Transcription speed (times real time, one GPU)', 20, 1, 200, 1],
        ['windowPct', 'Notes that arrive in the busiest stretch (%)', 50, 10, 100, 5],
        ['windowHours', 'Length of that stretch (hours)', 2, 0.5, 8, 0.5],
        ['fresh', 'Transcript, form and instructions (tokens)', 1200, 200, 10000, 100],
        ['out', 'Output, with thinking (tokens)', 500, 100, 4000, 100],
        ['invent', 'Transcripts with invented words (%)', 1, 0, 10, 0.1],
        ['typed', 'Minutes to type a note now', 4, 1, 20, 0.5],
        ['check', 'Minutes to check a draft', 0.5, 0.1, 5, 0.1],
      ],
      outputs: [
        ['notes', 'Notes a month', int],
        ['hours', 'Hours of audio a month', int],
        ['mb', 'Audio waiting on one phone after a day offline (MB)', dec(1)],
        ['gpus', 'GPUs to keep up in the busiest stretch', dec(1)],
        ['cost', 'Model cost a month for filling the form, Sonnet 5.6', usd(0)],
        ['invented', 'Notes a month with invented words, if nobody checks', int],
        ['saved', 'Minutes saved per worker each day', dec(0)],
      ],
      run(i) {
        const perDay = i.workers * i.visits, notes = perDay * i.days;
        return {
          notes, hours: notes * i.mins / 60,
          mb: i.visits * i.mins * 60 * i.kbps / 8 / 1000,
          gpus: perDay * i.mins / 60 * i.windowPct / 100 / i.windowHours / i.speed,
          cost: notes * callCost(PRICES.sonnet, i),
          invented: notes * i.invent / 100,
          saved: i.visits * (i.typed - i.mins - i.check),
        };
      },
    },
    'flight-rebooking-agent': {
      inputs: [
        ['flights', 'Flights cancelled', 60, 1, 400, 1],
        ['pax', 'Passengers per flight', 110, 10, 300, 5],
        ['perBooking', 'Passengers per booking', 1.6, 1, 4, 0.1],
        ['oneTap', 'Bookings that accept the first offer in one tap (%)', 60, 0, 100, 5],
        ['open', 'Everyone else who opens a chat (%)', 70, 5, 100, 5],
        ['turns', 'Messages per chat', 6, 1, 20, 1],
        ['mins', 'Minutes in which the chats arrive', 30, 5, 240, 5],
        ['secs', 'Seconds to answer', 5, 1, 30, 1],
        ['cached', 'Fixed prompt and tools, cached (tokens)', 4000, 0, 20000, 500],
        ['fresh', 'New text per message (tokens)', 3000, 500, 20000, 500],
        ['out', 'Output per message, with thinking (tokens)', 500, 100, 4000, 100],
        ['hit', 'Prompt cache hits (%)', 95, 0, 100, 5],
        ['seats', 'Spare seats a day on later flights', 1500, 100, 10000, 100],
      ],
      outputs: [
        ['people', 'Passengers to move', int],
        ['days', 'Days to clear on spare seats alone', dec(1)],
        ['chatsAll', 'Chats if everyone has to ask', int],
        ['perSecAll', 'Messages a second if everyone has to ask', dec(1)],
        ['tokensAll', 'Uncached input tokens a minute if everyone has to ask', int],
        ['chats', 'Chats when an offer goes out first', int],
        ['perSec', 'Messages a second when an offer goes out first', dec(1)],
        ['inFlight', 'Answers being written at once, offer first', dec(0)],
        ['tokens', 'Uncached input tokens a minute, offer first', int],
        ['cost', 'Model cost of the storm, offer first, Sonnet 5.6', usd(0)],
      ],
      run(i) {
        const people = i.flights * i.pax, bookings = people / i.perBooking;
        const chatsAll = bookings * i.open / 100, chats = chatsAll * (1 - i.oneTap / 100);
        const rate = (c) => c * i.turns / (i.mins * 60);
        return {
          people, days: people / i.seats, chatsAll, perSecAll: rate(chatsAll), tokensAll: rate(chatsAll) * 60 * i.fresh,
          chats, perSec: rate(chats), inFlight: rate(chats) * i.secs, tokens: rate(chats) * 60 * i.fresh,
          cost: chats * i.turns * callCost(PRICES.sonnet, i),
        };
      },
    },
  };

  const defaults = (id) => Object.fromEntries(MODELS[id].inputs.map(([k, , v]) => [k, v]));
  const api = { PRICES, MODELS, callCost, defaults };
  if (typeof module !== 'undefined') module.exports = api; else root.DesignModel = api;
})(typeof self !== 'undefined' ? self : this);
