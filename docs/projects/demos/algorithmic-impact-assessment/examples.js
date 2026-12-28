// A made-up agency and system, assessed at the design stage in three versions. None of these documents exist.
(function (root) {
const screen = {q1: 'yes', q2: 'yes', q3: 'yes', q4: 'yes', q5: 'yes'};
const done = evidence => ({answer: 'done', evidence}), planned = evidence => ({answer: 'planned', evidence}), no = (evidence = '') => ({answer: 'no', evidence}), na = evidence => ({answer: 'na', evidence});
const today = 'Caseworkers read each application and place it in one of four priority bands. Two offices often band similar cases differently. A one-page points checklist is the main simpler option.';
const shared = {
  p1: done('Problem statement, version 2'),
  o1: done('Deputy Chief Executive, Housing Services'),
  d1: done('Data register: 3 sources. People with no fixed address are under-recorded'),
  d3: done('Data stays in New Zealand. Sharing agreements signed with both source agencies'),
  s1: done('Access plan: caseworkers and 2 administrators. Every view is logged'),
  s3: na('Built by the agency’s own data team')
};
const rank = {
  name: 'Housing need ranking', owner: 'Deputy Chief Executive, Housing Services',
  about: 'Scores each application for social housing from 0 to 100 and sorts the waiting list. It learned from past applications and from benefit and hospital records. A caseworker decides who is offered a home.',
  instead: today, screen,
  impact: {stake: 3, undo: 3, human: 2, reach: 2, people: 3, data: 3},
  safeguards: {...shared,
    p2: planned('Points checklist to be run on the same 500 past cases'),
    p3: planned('Shorter waits for people in urgent need. Baseline not measured yet'),
    o6: planned('Half-day course for all caseworkers'),
    o2: done('Legal advice: a caseworker must make the decision'),
    o3: done('Screen design: “place elsewhere” sits beside “accept”'),
    o4: planned('Score hidden until the case notes are opened'),
    m1: planned('First meeting set with two iwi housing providers'),
    m2: no('No agreement yet on what happens if partners say no'),
    d2: no('The model learned from who was housed before, not from who needed it most'),
    v1: done('Privacy impact assessment, final version, signed off by the privacy officer'),
    v2: planned('New wording for the application form and a letter to current applicants'),
    f1: planned('Compare by ethnicity, age, gender, disability and region'),
    f2: no(), f3: planned('Test whether suburb predicts ethnicity'),
    t1: planned('Hold back the last 12 months of cases'),
    t2: planned('Three months beside the current process'),
    t3: planned('Monthly check by the service quality lead'),
    s2: done('Current banding process stays in place, tested in one office'),
    e1: no(), x1: planned('Web page draft'),
    x2: planned('Top three reasons shown with each score'),
    a1: done('Existing review team, separate from caseworkers'),
    a2: planned('Phone and in person ready. Te reo Māori and NZSL to be arranged'),
    z1: done('Reassess 12 months after launch. Four reasons to switch off are listed')},
  harms: [
    {what: 'Someone in urgent need is ranked too low and spends longer without a safe place to live', severity: 3, before: 2, after: 1, by: ['o4', 't1', 't2']},
    {what: 'Māori applicants are ranked lower because the records show past service use, not need', severity: 3, before: 3, after: 1, by: ['m2', 'd2', 'f1', 'f2']},
    {what: 'Caseworkers stop questioning the score, so its mistakes become the agency’s mistakes', severity: 2, before: 3, after: 2, by: ['o3', 'o4', 't3']},
    {what: 'People avoid hospital or a benefit because they fear it will count against them', severity: 2, before: 2, after: 1, by: ['v2', 'e1', 'x1']},
    {what: 'Someone can’t find out why they were ranked low, so they can’t correct a wrong record', severity: 2, before: 2, after: 1, by: ['x2', 'a1', 'a2']}]
};
const alone = {...rank, name: 'Automatic housing decisions',
  about: 'Scores each application for social housing and declines those below a cutoff straight away, by letter. Caseworkers see only the applications that pass.',
  impact: {...rank.impact, human: 4},
  safeguards: {...rank.safeguards,
    o2: no('Legal advice: the Act names a caseworker as the decision maker'),
    o3: no('Staff never see declined applications'),
    o4: no('Staff never see declined applications'),
    o5: no('Declining without a person is what this version is for'),
    t4: no()},
  harms: [
    {what: 'Someone in urgent need is declined by letter, and nobody at the agency knows', severity: 3, before: 3, after: 2, by: ['o5', 't1', 't2']},
    ...rank.harms.slice(1, 2),
    {what: 'Someone who can’t read or receive the letter misses the chance to challenge it', severity: 3, before: 2, after: 1, by: ['a1', 'a2']},
    ...rank.harms.slice(3)]
};
const forms = {
  name: 'Missing document check', owner: 'Deputy Chief Executive, Housing Services',
  about: 'Checks each application for missing documents and drafts a reminder for the caseworker to send. It gives no score and never changes someone’s place in the list.',
  instead: 'Caseworkers find gaps when they first open a file, often weeks later. A fixed list of required documents would do most of this without machine learning.',
  screen: {q1: 'no', q2: 'yes', q3: 'yes', q4: 'yes', q5: 'unsure'},
  impact: {stake: 2, undo: 2, human: 1, reach: 2, people: 3, data: 2},
  safeguards: {...shared,
    d1: done('Data register: 1 source, the application itself'),
    d3: done('Held by the agency in New Zealand'),
    p3: done('Fewer days lost to missing papers, measured monthly'),
    o6: done('One-page guide, covered at team meetings'),
    o2: done('Legal advice: no decision is made'),
    o3: done('Caseworker edits or deletes the reminder'),
    m1: planned('Same meeting with two iwi housing providers'),
    v1: done('Short privacy impact assessment'),
    v2: done('Covered by the current application form'),
    f1: planned('Compare missed documents by language and region'),
    t1: planned('200 recent applications'),
    t3: done('Service quality lead checks 50 reminders a month. Pause at 5 wrong'),
    s2: done('Caseworkers check by hand, as they do now'),
    x1: done('Paragraph on the housing web page'),
    x2: done('The reminder names each missing document'),
    a1: done('Reply to the caseworker or the review team'),
    z1: done('Reassess after 12 months, or if it starts to affect order')},
  harms: [
    {what: 'Someone is asked for a document they already sent, and gives up', severity: 2, before: 2, after: 1, by: ['t1', 't3', 'a1']},
    {what: 'Documents in other languages are missed more often', severity: 2, before: 2, after: 1, by: ['f1', 't1']}]
};
const Examples = {alone, rank, forms};
if (typeof module !== 'undefined') module.exports = Examples; else root.Examples = Examples;
})(this);
