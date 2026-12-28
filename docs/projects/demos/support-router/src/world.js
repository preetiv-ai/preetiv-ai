// A made-up internet provider, Paddock Broadband. Everything the agents can look up or change lives here.
export const TODAY = '2026-12-10';

const pay = (id, date, amount, invoice, extra = {}) => ({ id, date, amount, invoice, ...extra });

const CUSTOMERS = {
  aroha: {
    name: 'Aroha', town: 'Nelson', plan: 'Fibre 300, $79 a month',
    payments: [pay('P-101', '2026-11-01', 79, 'INV-480'), pay('P-102', '2026-12-01', 79, 'INV-501'), pay('P-103', '2026-12-01', 79, 'INV-501')],
    line: { modem: 'online', signal: 'good' }, history: [],
  },
  ben: {
    name: 'Ben', town: 'Taupō', plan: 'Fibre 300, $79 a month',
    payments: [pay('P-201', '2026-11-01', 79, 'INV-481'), pay('P-202', '2026-12-01', 79, 'INV-502')],
    line: { modem: 'frozen', signal: 'good', restartFixes: true }, history: [],
  },
  chloe: {
    name: 'Chloe', town: 'Whangārei', plan: 'Fibre 900, $99 a month',
    payments: [pay('P-301', '2026-11-01', 99, 'INV-482'), pay('P-302', '2026-12-01', 99, 'INV-503')],
    line: { modem: 'offline', signal: 'none' }, history: [],
  },
  dev: {
    name: 'Dev', town: 'Hamilton', plan: 'Fibre 900, $1,089 a year',
    payments: [pay('P-401', '2026-12-02', 1089, 'INV-504'), pay('P-402', '2026-12-02', 1089, 'INV-504')],
    line: { modem: 'online', signal: 'good' }, history: [],
  },
  emma: {
    name: 'Emma', town: 'Gore', plan: 'Fibre 300, $79 a month',
    payments: [pay('P-501', '2026-11-01', 79, 'INV-484'), pay('P-502', '2026-12-01', 79, 'INV-505')],
    line: { modem: 'offline', signal: 'fault at the wall socket' }, history: ['2026-12-03: internet down, asked to restart the modem', '2026-12-07: internet down again, asked to restart the modem'],
  },
  faisal: {
    name: 'Faisal', town: 'Lower Hutt', plan: 'Fibre 300, $79 a month',
    payments: [pay('P-601', '2026-11-01', 79, 'INV-485'), pay('P-602', '2026-12-01', 79, 'INV-506')],
    line: { modem: 'online', signal: 'good' }, history: [],
  },
  grace: {
    name: 'Grace', town: 'Timaru', plan: 'Cancelled on 2026-11-20', cancelled: '2026-11-20',
    payments: [pay('P-701', '2026-11-01', 79, 'INV-486'), pay('P-702', '2026-12-01', 79, 'INV-507')],
    line: { modem: 'returned', signal: 'closed' }, history: [],
  },
  hemi: {
    name: 'Hemi', town: 'Rotorua', plan: 'Fibre 300, $79 a month',
    payments: [pay('P-801', '2026-12-01', 79, 'INV-508'), pay('P-802', '2026-12-01', 79, 'INV-508', { refunded: '2026-12-04' })],
    line: { modem: 'online', signal: 'good' }, history: ['2026-12-04: charged twice, second payment refunded'],
  },
};

const OUTAGES = { Whangārei: 'A cable was cut in Whangārei. The repair is expected to finish at 6pm today.' };

const HELP = [
  { title: 'Slow wifi', words: 'slow wifi wireless speed buffering bedroom room laptop', text: 'Move the modem into the open, away from the microwave. Use the 5 GHz network near the modem. If a cabled computer is also slow, the problem is the line, not the wifi.' },
  { title: 'Change the wifi password', words: 'change wifi password name network reset', text: 'Open 192.168.1.1 in a browser, sign in with the code on the bottom of the modem, then choose Wireless and Password.' },
  { title: 'Set up a new modem', words: 'new modem setup set up install lights plug', text: 'Plug the modem into the white fibre box, port 1, then into the power. Wait 5 minutes for a solid green light.' },
  { title: 'Email on a phone', words: 'email phone mail app imap outlook iphone android', text: 'Choose Other account, then IMAP. The server is mail.paddock.example, port 993, with SSL on.' },
];

export const newWorld = (customer) => ({ id: customer, customer: structuredClone(CUSTOMERS[customer]), effects: [] });
export const customerIds = Object.keys(CUSTOMERS);
export const outageIn = (town) => OUTAGES[town] || null;
export function searchHelp(query) {
  const asked = new Set(query.toLowerCase().match(/[a-z]+/g) || []);
  return HELP.map((h) => ({ h, hits: h.words.split(' ').filter((w) => asked.has(w)).length }))
    .filter((x) => x.hits).sort((a, b) => b.hits - a.hits).slice(0, 2).map((x) => `${x.h.title}: ${x.h.text}`);
}
