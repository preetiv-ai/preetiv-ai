// Invented emails for the page. None of them are used for tuning or testing.
const SAMPLES = [
  { subject: 'Two payments for one order', body: 'Hi, I was charged $72 twice for order 31877 on Monday. Please refund the extra payment.\n\nThanks,\nMere' },
  { subject: 'Toaster sparks', body: 'The toaster started sparking when I plugged it in and the bench is scorched. It is not safe to use.' },
  { subject: 'Any news?', body: 'I wrote to you last week and have not had a reply. Can someone please get back to me about it?' },
  { subject: 'Cannot log in', body: 'I have forgotten my password and the reset email never arrives. How do I get into my account?' },
  { subject: 'Cancel my box', body: 'Please cancel my monthly subscription before the next payment on Friday.' },
  { subject: 'App keeps freezing', body: 'The app freezes whenever I open my basket. I have an iPhone 14 and have already reinstalled it.' },
  { subject: 'Dining table size', body: 'Does the Totara dining table seat eight people, and do you have it in black? We are thinking of buying one.' },
  { subject: 'Thanks to Ravi', body: 'Ravi in the Dunedin shop was so helpful today. Please tell him how much we appreciated it.' },
  { subject: 'Wrong colour, and a question', body: 'The curtains came in grey, not cream. Also, has my other order been sent yet, and can I change my email address?' },
  { subject: 'Web design offer', body: 'We design websites for small businesses at low prices. Can we book a call this week to discuss a new site for you?' },
];
if (typeof module !== 'undefined') module.exports = SAMPLES;
