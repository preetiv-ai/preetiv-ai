// Example groups for the page. All people and events are invented.
const Groups = (() => {
  // "Mon 9 2 Team standup" -> Monday 9:00, two half hours. A trailing ~15 means it can move, for 15 points of trouble.
  const D = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4 };
  const events = (ahead, lines) => lines.map(line => {
    const [, d, h, len, title, move] = /^(\w+) ([\d.]+) (\d+) (.+?)(?: ~(\d+))?$/.exec(line);
    return { at: D[d] * 48 + h * 2 - ahead * 2, len: Number(len), title, move: move ? Number(move) : null };
  });
  const person = (name, place, ahead, from, to, prefs, lines, optional = false) => ({
    name, place, ahead, from: from * 2, to: to * 2, optional,
    prefs: { half: null, avoid: [], lunch: false, gaps: false, ...prefs }, events: events(ahead, lines),
  });
  return [
    { name: 'Product launch', len: 2, people: [
      person('Aroha', 'Auckland', 0, 9, 17, { half: 'morning', lunch: true }, ['Mon 9 4 Team planning', 'Mon 13 4 Budget review', 'Tue 10 2 Hiring panel', 'Tue 14 6 Supplier visit', 'Wed 9 2 Board prep', 'Wed 13.5 3 Coaching ~15', 'Thu 9 6 Offsite', 'Thu 14 2 Finance catch-up', 'Fri 11 2 Demo', 'Fri 14 4 Week wrap-up']),
      person('Ben', 'Sydney', -2, 9, 17, { avoid: [0], gaps: true }, ['Mon 10 4 Sprint planning', 'Mon 14 2 Support rota', 'Tue 9 5 Release testing', 'Tue 13 3 Code reviews ~15', 'Wed 9 1 Standup', 'Wed 11 3 Architecture', 'Wed 14 3 Interview', 'Thu 10 2 Bug triage ~25', 'Thu 13 5 Release', 'Fri 9 4 Customer workshop', 'Fri 13 2 Retro']),
      person('Chloe', 'Auckland', 0, 8, 16, { lunch: true }, ['Mon 8 3 Press calls', 'Mon 11 2 Agency call', 'Tue 9 2 Campaign review', 'Tue 13 4 Photo shoot', 'Wed 8 6 Conference', 'Wed 14.5 2 Newsletter ~15', 'Thu 10 4 Workshop', 'Thu 15 2 Copy edits ~15', 'Fri 8 4 Launch dry run', 'Fri 13 3 Site visit']),
      person('Dev', 'Auckland', 0, 9.5, 17.5, { half: 'afternoon' }, ['Mon 10 6 Research interviews', 'Tue 9.5 3 Sketching ~15', 'Tue 15 3 Usability test', 'Wed 10 4 Design critique', 'Wed 15 2 Mentoring', 'Thu 11 4 Prototype session', 'Thu 16 2 Portfolio talk', 'Fri 9.5 3 Handover', 'Fri 13 4 Client lunch and tour'], true),
    ] },
    { name: 'Three time zones', len: 2, people: [
      person('Nikau', 'Auckland', 0, 9, 17.5, { lunch: true }, ['Mon 9 4 Studio day', 'Mon 14 4 Site meeting', 'Tue 13 4 Drawings due', 'Wed 10 4 Council visit', 'Wed 15 3 Quotes ~25', 'Thu 13 3 Client call', 'Thu 16 2 Yoga ~15', 'Fri 9 6 Workshop', 'Fri 14.5 5 School concert']),
      person('Isla', 'Sydney', -2, 8.5, 16.5, { half: 'morning', gaps: true }, ['Mon 9 6 Fabrication', 'Tue 10 4 Audit', 'Tue 14 3 Timesheets ~15', 'Wed 8.5 3 Safety briefing', 'Wed 12 4 Supplier', 'Thu 9 3 Crane booking', 'Thu 12 2 Payroll ~25', 'Fri 10 6 Factory tour']),
      person('Wei', 'Singapore', -5, 9, 18, { avoid: [4] }, ['Mon 9 5 Tender review', 'Tue 9 2 Management call', 'Tue 13 4 Lab visit', 'Wed 9 2 Customs call', 'Wed 14 4 Training', 'Thu 9 2 Stock check ~15', 'Thu 11 4 Inspection', 'Fri 9 8 Travel']),
    ] },
    { name: 'Packed week', len: 1, people: [
      person('Grace', 'Wellington', 0, 8.5, 17, { gaps: true }, ['Mon 8.5 9 Ward round', 'Mon 14 6 Clinic', 'Tue 9 8 Theatre list', 'Tue 14 4 Clinic', 'Wed 8.5 7 Ward round', 'Wed 13 6 Teaching', 'Thu 9 5 Clinic', 'Thu 12 8 Theatre list', 'Fri 8.5 6 Ward round', 'Fri 12.5 7 Audit']),
      person('Hemi', 'Wellington', 0, 8, 16, { avoid: [4], lunch: true }, ['Mon 8 7 Handover', 'Mon 12.5 6 Home visits', 'Tue 8 5 Handover', 'Tue 11 7 Home visits', 'Wed 8 4 Handover', 'Wed 10.5 7 Case review', 'Wed 14.5 3 Notes ~15', 'Thu 8 7 Handover', 'Thu 13 5 Home visits', 'Fri 8 12 Training day']),
      person('Priya', 'Wellington', 0, 9, 17.5, { half: 'afternoon' }, ['Mon 9 8 Pharmacy', 'Mon 14 4 Stock order ~25', 'Tue 9.5 6 Pharmacy', 'Tue 13 6 Pharmacy', 'Wed 9 6 Pharmacy', 'Wed 13 3 Supplier call', 'Wed 15 5 Pharmacy', 'Thu 9 7 Pharmacy', 'Thu 13 7 Pharmacy', 'Fri 10 6 Pharmacy', 'Fri 14 4 Stock order ~25']),
      person('Tom', 'Wellington', 0, 9, 17, { half: 'morning' }, ['Mon 9 6 Rosters', 'Mon 13 4 Finance', 'Tue 9 3 Executive', 'Tue 11 5 Budget', 'Tue 15 4 Rosters ~15', 'Wed 9.5 5 Recruitment', 'Wed 13 6 Board papers', 'Thu 10 6 Executive', 'Thu 14 4 Union meeting', 'Fri 9 7 Budget', 'Fri 13.5 5 Finance'], true),
    ] },
  ];
})();
if (typeof module !== 'undefined') module.exports = Groups;
