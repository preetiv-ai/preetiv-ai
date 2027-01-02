// Customer request form for Harper Valley Bank, the made-up bank in the recorded test calls.
// Another department's form is another file like this one: no code changes are needed.
const ACCOUNT = { checking: ['checking', 'checkings', 'chequing'], savings: ['savings', 'saving'] };
// A real bank would load these from its payee list and address register.
const PAYEES = { 'Fossil Gas': ['fossil gas'], 'Smart Electric': ['smart electric'] };
const STREETS = { 'Main Street': ['main street', 'main st'], 'First Street': ['first street', '1st street', 'first st'] };
const TOWNS = { 'Forest Ranch': ['forest ranch', 'forrest ranch'], 'Harper Valley': ['harper valley'] };
const STATES = { California: ['california'], Oregon: ['oregon'] };
// `short` forms count only when a caller is answering that question.
// `part` says which boxes make up one answer: a street name on its own shows that the address is being given.
const address = (whose) => ({
  number: { part: 'address', label: 'House number', type: 'digits', min: 1, max: 4, before: 'street', about: 'address', ask: `What is ${whose} address?` },
  street: { part: 'address', label: 'Street', type: 'choice', options: STREETS, short: { 'Main Street': ['main'], 'First Street': ['first'] }, near: 0.72, about: 'address', ask: 'Which street is that?' },
  town: { part: 'address', label: 'Town', type: 'choice', options: TOWNS, short: { 'Forest Ranch': ['forest', 'ranch'], 'Harper Valley': ['harper', 'harbor', 'valley'] }, near: 0.62, about: 'address', ignore: /harper valley (national )?bank/, ask: 'Which town is that in?' },
  state: { part: 'address', label: 'State', type: 'choice', options: STATES, near: 0.6, about: 'address', ask: 'Which state?' },
  zip: { part: 'address', label: 'ZIP code', type: 'digits', min: 5, max: 5, about: 'address|zip', tail: true, ask: 'What is the ZIP code?' },
});

export default {
  id: 'bank', org: 'Harper Valley Bank', name: 'Customer request',
  requests: {
    'replace card': { name: 'Replace a card', says: [/(lost|stolen|replace|replacement|new) .{0,20}card/, /card .{0,20}(lost|stolen|replace)/], fields: ['card'] },
    'check balance': { name: 'Check a balance', says: [/(check|know|what) .{0,20}balance/, /account balance/, /balance is/], fields: ['account', 'balance'] },
    'transfer money': { name: 'Move money between accounts', says: [/transfer/, /(move|switch) .{0,15}money/, /(source|destination) account/], fields: ['amount', 'from', 'to'] },
    'pay bill': { name: 'Pay a bill', says: [/pay (a|my|the|this|some)? ?bill/, /bill amount|amount of the bill|company (name|address)|paid a bill/, /send your payment/], fields: ['company', 'number', 'street', 'town', 'state', 'zip', 'amount'] },
    'order checks': { name: 'Order a checkbook', says: [/check ?books?/, /(order|new|need) .{0,15}checks/], fields: ['number', 'street', 'town', 'state', 'zip'] },
    'schedule appointment': { name: 'Book an appointment', says: [/appointment/], fields: ['day', 'time'] },
    'reset password': { name: 'Reset a password', says: [/password/, /reset link/], fields: ['phone'] },
    'get branch hours': { name: 'Branch hours', says: [/(branch|local|open|closing|opening|bank) .{0,10}hours/, /hours (are|of)/, /what time .{0,20}(open|close)/], fields: [] },
  },
  always: ['name'],
  fields: {
    name: { label: 'Customer name', type: 'person', never: /\b(val\w*|national|bank|bill|account)\b/i, about: '(your|full|last|first) name|who am i speaking', ask: 'Can I take your full name, please?', spell: 'Could you spell your last name for me?' },
    card: { label: 'Card to replace', type: 'choice', options: { debit: ['debit'], credit: ['credit'] }, near: 0.75, about: 'which card|what card|(kind|type) of card|debit or credit', ask: 'Is that your debit card or your credit card?' },
    account: { label: 'Account', type: 'choice', options: ACCOUNT, near: 0.72, about: 'which account|what account|account would you|checking or savings', ask: 'Which account would you like to check?' },
    balance: { label: 'Balance told to customer', type: 'amount', from: 'staff', after: /balance/, ask: 'Tell the customer the balance.' },
    amount: { label: 'Amount', type: 'amount', about: 'amount|how much', readback: true, ask: 'What is the amount?' },
    from: { label: 'From account', type: 'choice', options: ACCOUNT, near: 0.72, cue: ['from'], differs: 'to', about: 'source|from (which|what)|transfer(ring)? from|which account .{0,20}from', ask: 'Which account is the money coming from?' },
    to: { label: 'To account', type: 'choice', options: ACCOUNT, near: 0.72, cue: ['to', 'into'], differs: 'from', about: 'destination|to (which|what)|transfer(ring)? to|going to|which account .{0,20}\\bto\\b', ask: 'Which account is it going to?' },
    company: { label: 'Company to pay', type: 'choice', options: PAYEES, short: { 'Fossil Gas': ['fossil'], 'Smart Electric': ['smart'] }, near: 0.62, about: 'company name|name of the company|(what|which) company|who .{0,15}pay', ask: 'Which company is the bill from?' },
    day: { label: 'Day', type: 'day', only: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'], about: 'what day|which day|\\bday\\b', readback: true, ask: 'What day would you like?' },
    time: { label: 'Time', type: 'time', about: 'what time|which time|\\btime\\b', readback: true, ask: 'What time would you like? Morning or afternoon?' },
    phone: { label: 'Phone number', type: 'digits', min: 10, max: 10, about: 'phone|number|digits', tail: true, readback: true, ask: 'What is your phone number?' },
    ...address('the'),
  },
};
