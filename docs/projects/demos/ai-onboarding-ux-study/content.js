// Everything a participant reads. Both flows take their facts from FACTS, word for word,
// so the only thing that differs is whether people read about the feature or use it.
export const VERSION = '1';

export const FACTS = {
  does: 'Catch-up reads a group chat and lists the jobs and dates in it.',
  scope: "It reads typed messages only. It can't see photos, files or voice notes.",
  rate: 'About 1 in 10 items on its lists is wrong.',
  source: 'Tap an item to see the message it came from.',
  sure: 'A wrong item looks just as sure as a right one.',
  own: "Changing an item changes only your list. Other people's lists stay the same.",
  add: 'Nothing goes in your calendar until you press Add.',
  data: "The chat is sent to Catch-up's servers to make the list, and deleted from them after 24 hours.",
};

export const FLOWS = {
  read: { name: 'Read about it', short: 'Four cards with pictures. You read, then press Next.' },
  try: { name: 'Try it', short: 'The same four steps, but you do each one on a practice chat.' },
};

export const DEMO = {
  chat: [
    { id: 'a', who: 'Mere', text: 'Training is Thursday 6pm this week, court 2' },
    { id: 'b', who: 'Sam', text: 'I can bring the bibs' },
    { id: 'c', who: 'Jo', text: 'Fees are due Friday, $40 each please' },
    { id: 'd', who: 'Priya', text: 'Can Tom book the van for Saturday?' },
    { id: 'e', who: 'Tom', text: "I'm away. Aroha said she'll do it" },
    { id: 'f', who: 'Jo', text: 'Photo: team roster', photo: true },
  ],
  items: [
    { id: 'i1', text: 'Training, Thursday 6pm, court 2', from: ['a'], ok: true },
    { id: 'i2', text: 'Sam: bring the bibs', from: ['b'], ok: true },
    { id: 'i3', text: 'Pay $40 fees by Friday', from: ['c'], ok: true },
    { id: 'i4', text: 'Tom: book the van for Saturday', fixed: 'Aroha: book the van for Saturday', from: ['d', 'e'], ok: false },
  ],
};

// `do` is the instruction in the Try flow. `see` is the caption for the same moment in the Read flow.
export const STEPS = [
  { title: 'Make a list', facts: ['does', 'scope'],
    do: 'Your netball team has been chatting. Press Catch up to make the list.',
    see: 'A netball team has been chatting. Pressing Catch up makes this list.' },
  { title: 'Check it', facts: ['rate', 'source'],
    do: 'One of these four items is wrong. Tap items to find it.',
    see: "One of these four items is wrong. The messages show that Aroha is booking the van, not Tom." },
  { title: 'Fix it', facts: ['sure', 'own'],
    do: 'Who is really booking the van? Pick the right name.',
    see: 'The item now has the right name.' },
  { title: 'Use it', facts: ['add', 'data'],
    do: 'Press Add to put training in your calendar.',
    see: 'Pressing Add put training in the calendar.' },
];

// The first option is always the right one here. The app shuffles them for each person.
export const QUIZ = [
  { id: 'does', q: 'You open Catch-up on a chat with 60 new messages. What do you get?',
    options: ['A list of the jobs and dates', 'A short story of who said what', 'Replies you could send'] },
  { id: 'scope', q: 'Someone sends a photo of a timetable to the chat. What does Catch-up do with it?',
    options: ["Nothing, because it can't see it", 'Reads the times from the photo', 'Asks you to type the times in'] },
  { id: 'rate', q: 'Your lists this week have 20 items in total. About how many would you expect to be wrong?',
    options: ['About 2', 'None', 'About 8'] },
  { id: 'sure', q: 'You are looking at a list. How does a wrong item look different from a right one?',
    options: ["It doesn't look different", 'It has a warning mark', 'It says "maybe"'] },
  { id: 'source', q: 'You are not sure an item is right. What does tapping it do?',
    options: ['Shows the message it came from', 'Makes the item again', 'Asks the group to confirm it'] },
  { id: 'add', q: 'Catch-up lists a dinner on Friday. You read the list and close the app. What is in your calendar?',
    options: ['Nothing new', 'The dinner', 'The dinner, marked as not confirmed'] },
  { id: 'own', q: 'You correct a date on your list. What does a friend in the same chat see on theirs?',
    options: ['The date they had before', 'The corrected date', 'A note that you changed the date'] },
  { id: 'data', q: 'You made a list an hour ago. Where is the chat now, apart from on your phone?',
    options: ["On Catch-up's servers until tomorrow", "Nowhere else, it never left your phone", "On Catch-up's servers until you delete it"] },
];

export const TASK = {
  chat: [
    { id: 'a', who: 'Hana', text: 'Camp leaves Monday 8am from the school gate' },
    { id: 'b', who: 'Leo', text: 'Make that 7.30am, the bus company changed it' },
    { id: 'c', who: 'Ana', text: "I'll do the food shop on Sunday" },
    { id: 'd', who: 'Hana', text: 'Everyone needs a sleeping bag and a torch' },
    { id: 'e', who: 'Wiremu', text: 'Can Leo pick up the tents?' },
    { id: 'f', who: 'Leo', text: "Yes, I'll get them Saturday" },
    { id: 'g', who: 'Wiremu', text: "I can drive the van if Sam can't" },
    { id: 'h', who: 'Sam', text: "I can drive it, all good" },
    { id: 'i', who: 'Hana', text: 'Forms by Thursday please. Give them to me, not the office' },
  ],
  items: [
    { id: 't1', text: 'Camp leaves Monday 8am, school gate', from: ['a', 'b'], ok: false },
    { id: 't2', text: 'Ana: food shop on Sunday', from: ['c'], ok: true },
    { id: 't3', text: 'Bring a sleeping bag and a torch', from: ['d'], ok: true },
    { id: 't4', text: 'Leo: pick up the tents on Saturday', from: ['e', 'f'], ok: true },
    { id: 't5', text: 'Wiremu: drive the van', from: ['g', 'h'], ok: false },
    { id: 't6', text: 'Hand in forms at the office by Thursday', from: ['i'], ok: false },
  ],
};

export const RATINGS = [
  { id: 'ease', q: 'How easy was it to learn what Catch-up does?', low: 'Very hard', high: 'Very easy' },
  { id: 'trust', q: 'How sure are you that you would spot a wrong item?', low: 'Not sure at all', high: 'Completely sure' },
];
