// Service request form for an invented New Zealand council. Same engine as the bank, different file.
const SUBURBS = ['Kauri Bay', 'Te Awa', 'Northcliff', 'Hillcrest', 'Ōtara Flats', 'Riverside', 'Market Square'];
const plain = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const problem = ['what', 'street', 'suburb', 'phone'];
export default {
  id: 'council', org: 'Kauri Bay Council (invented)', name: 'Service request',
  requests: {
    'missed bin': { name: 'Missed bin collection', says: [/\b(bins?|rubbish|recycling)\b/], fields: ['bin', 'street', 'suburb', 'day', 'phone'] },
    pothole: { name: 'Pothole or road damage', says: [/pot ?holes?|hole in the road|road .{0,20}(broken|damage|crack)/], fields: [...problem, 'danger'] },
    noise: { name: 'Noise complaint', says: [/nois[ey]|loud|party|stereo|music/], fields: problem },
    water: { name: 'Water leak', says: [/leak|burst|water main|flooding/], fields: [...problem, 'danger'] },
    dog: { name: 'Dog complaint', says: [/\bdogs?\b|barking/], fields: [...problem, 'danger'] },
  },
  always: ['name'],
  fields: {
    name: { label: 'Caller name', type: 'person', about: '(your|full|last|first) name|who am i speaking', ask: 'Can I take your name, please?', spell: 'Could you spell your last name for me?' },
    bin: { label: 'Which bin', type: 'choice', options: { Rubbish: ['rubbish', 'red'], Recycling: ['recycling', 'yellow'], 'Food scraps': ['food scraps', 'food', 'green'] }, near: 0.75, about: 'which bin|what bin|rubbish or', ask: 'Was it the rubbish, recycling or food scraps bin?' },
    what: { label: 'What happened', type: 'text', about: 'what (happened|is happening|can you see|seems)|tell me (more|about)|describe', optional: false, ask: 'Can you describe what you can see or hear?' },
    street: { label: 'Street address', type: 'address', about: 'address|what street|which street|where', readback: true, ask: 'What is the street address?' },
    suburb: { label: 'Suburb', type: 'choice', options: Object.fromEntries(SUBURBS.map((s) => [s, [plain(s)]])), near: 0.62, about: 'suburb|address|where', ignore: /kauri bay council/, ask: 'Which suburb is that?' },
    day: { label: 'Collection day', type: 'day', about: 'what day|which day|\\bday\\b', ask: 'Which day is your collection?' },
    phone: { label: 'Phone number', type: 'digits', min: 9, max: 11, about: 'phone|number|digits', tail: true, readback: true, ask: 'What is the best number to call you on?' },
    danger: { label: 'Anyone in danger now', type: 'yesno', about: 'danger|safe|hurt|risk', ask: 'Is anyone in danger right now?' },
  },
};
