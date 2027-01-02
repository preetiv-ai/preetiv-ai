// The two example businesses. The agents, calendar and rules are the same; only this file differs.
// To add your own, add an entry here and pick it with BUSINESS=<id> on an empty database.
const HOURS = { consult: 3, imaging: 1, surgery: 1 };
const rooms = kinds => [1, 2].flatMap(clinic => Object.entries(kinds).flatMap(([kind, n]) => Array.from({ length: n }, (_, i) => [clinic, n > 1 ? `Room ${i + 1}` : kind === 'imaging' ? 'Imaging' : 'Surgery', kind]))).map((r, i) => [i + 1, r[1], r[0], r[2]]);

export const BUSINESSES = {
  vet: {
    id: 'vet', label: 'Vet clinics', group: 'vet clinic group', provider: 'vet', patient: 'pet', emergency: 'go to your nearest after-hours vet',
    urgent: [],
    services: [['checkup', 'Check-up', 30, 8500, 'consult'], ['vaccination', 'Vaccination', 30, 7000, 'consult'], ['nails', 'Nail trim', 30, 3500, 'consult'], ['xray', 'X-ray', 60, 24000, 'imaging'], ['dental', 'Dental clean', 90, 42000, 'surgery']],
    staff: [[1, 'Ana Reid', 1, ['checkup', 'vaccination', 'xray', 'dental']], [2, 'Sam Patel', 1, ['checkup', 'vaccination', 'xray']], [3, 'Jo Park', 1, ['vaccination', 'nails']], [4, 'Mere Walker', 2, ['checkup', 'vaccination', 'xray', 'dental']], [5, 'Leo Chen', 2, ['checkup', 'vaccination', 'xray']], [6, 'Tia Moana', 2, ['vaccination', 'nails']]],
    rooms: rooms(HOURS),
    // The first ten are the people in the examples and tests; the rest fill the calendar.
    people: [['Priya N', [['Biscuit', 'dog']]], ['Tom H', [['Miso', 'cat']]], ['Grace L', [['Pepper', 'dog'], ['Olive', 'cat']]], ['Hemi R', [['Rua', 'dog']]], ['Ella W', [['Tofu', 'rabbit']]], ['Noah B', [['Ziggy', 'dog']]], ['Sofia M', [['Luna', 'cat']]], ['Jack T', [['Bear', 'dog']]], ['Aroha K', [['Kiri', 'cat']]], ['Ben S', [['Duke', 'dog']]]],
    fill: ['Max', 'Bella', 'Coco', 'Archie', 'Ruby', 'Milo', 'Daisy', 'Oscar', 'Poppy', 'Gus', 'Willow', 'Finn', 'Nala', 'Bruno', 'Hazel', 'Otis', 'Maple', 'Remy', 'Juno', 'Koda', 'Pippin', 'Sadie', 'Basil', 'Honey', 'Rocky', 'Mabel', 'Simba', 'Dot', 'Frankie', 'Mochi'],
    fillKind: r => r < .6 ? 'dog' : 'cat',
    // The service of each fixed visit, in the order listed in seed.js.
    visits: ['checkup', 'vaccination', 'dental', 'nails', 'checkup', 'checkup', 'xray', 'checkup', 'vaccination', 'checkup', 'checkup'],
    short: ['checkup', 'nails'],
  },
  dental: {
    id: 'dental', label: 'Dental practice', group: 'dental practice group', provider: 'dentist', patient: 'patient', emergency: 'go to your nearest emergency dentist or hospital',
    self: true,          // the customer is usually the patient
    urgent: [/\b(knocked|fell|came|come) out\b[^.!?]{0,30}\b(tooth|teeth)\b/i, /\b(tooth|teeth)\b[^.!?]{0,30}\b(knocked|fell|came|come) out\b/i, /\bknocked (out )?(a|his|her|my|their|the)\b[^.!?]{0,20}\b(tooth|teeth)\b/i,
      /\b(face|jaw|cheek|eye|neck)\b[^.!?]{0,30}\b(swell\w*|swollen)\b/i, /\b(swell\w*|swollen)\b[^.!?]{0,30}\b(face|jaw|cheek|eye|neck)\b/i, /\b(can'?t|cannot|hard to|trouble|struggling to) (swallow|open (my|his|her|their) mouth)/i, /\bbroken? (my |his |her |their )?jaw\b/i, /\b(unbearable|severe|excruciating) (pain|toothache)\b/i, /\babscess\b/i],
    services: [['checkup', 'Check-up', 30, 9500, 'consult'], ['hygiene', 'Hygiene clean', 30, 13000, 'consult'], ['filling', 'Filling', 60, 26000, 'surgery'], ['crown', 'Crown fitting', 90, 140000, 'surgery']],
    staff: [[1, 'Ana Reid', 1, ['checkup', 'filling', 'crown']], [2, 'Sam Patel', 1, ['checkup', 'filling']], [3, 'Jo Park', 1, ['hygiene']], [4, 'Mere Walker', 2, ['checkup', 'filling', 'crown']], [5, 'Leo Chen', 2, ['checkup', 'filling']], [6, 'Tia Moana', 2, ['hygiene']]],
    rooms: rooms({ consult: 3, surgery: 2 }),
    people: [['Priya N', [['Priya', 'adult']]], ['Tom H', [['Tom', 'adult']]], ['Grace L', [['Grace', 'adult'], ['Mia', 'child']]], ['Hemi R', [['Hemi', 'adult']]], ['Ella W', [['Ella', 'adult']]], ['Noah B', [['Noah', 'adult']]], ['Sofia M', [['Sofia', 'adult']]], ['Jack T', [['Jack', 'adult']]], ['Aroha K', [['Aroha', 'adult']]], ['Ben S', [['Ben', 'adult']]]],
    fill: ['Liam', 'Olivia', 'Amir', 'Chloe', 'Wei', 'Anika', 'Manaia', 'Lucas', 'Isla', 'Ravi', 'Zoe', 'Ethan', 'Nikau', 'Freya', 'Omar', 'Hana', 'Mason', 'Ivy', 'Arjun', 'Lily', 'Tane', 'Elena', 'Marcus', 'Yuna', 'Caleb', 'Sienna', 'Diego', 'Amelia', 'Kai', 'Rosa'],
    fillKind: r => r < .7 ? 'adult' : 'child',
    visits: ['checkup', 'hygiene', 'crown', 'hygiene', 'checkup', 'checkup', 'filling', 'checkup', 'hygiene', 'checkup', 'checkup'],
    short: ['checkup', 'hygiene'],
  },
};
