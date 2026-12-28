// Everything except the model: cleaning the email, turning model scores into confidence, risk checks and routing.
(function (root) {
  // Each queue has a few descriptions. The model scores every one, and a queue's score is their average.
  const QUEUES = [
    { id: 'billing', name: 'Billing', says: [
      'This email is about a payment, a charge or an invoice.',
      'The customer was charged the wrong amount.',
      'The topic is billing.',
    ] },
    { id: 'returns', name: 'Returns and refunds', says: [
      'This email is about returning, exchanging or refunding a product.',
      'The customer received a faulty, damaged or wrong product.',
      'The topic is returns and refunds.',
    ] },
    { id: 'delivery', name: 'Delivery', says: [
      'This email is about the delivery of a parcel.',
      'The customer is asking about shipping options or a delivery address.',
    ] },
    { id: 'account', name: 'Account access', says: [
      'The topic is the customer\'s user account.',
    ] },
    { id: 'technical', name: 'Technical support', says: [
      'This email is about a website, app or device that does not work.',
      'A device will not connect or work properly.',
      'A page does not load or a button does not work.',
    ] },
    { id: 'cancel', name: 'Cancellations', says: [
      'This email is a request to cancel an order or subscription.',
      'The customer wants to cancel an order.',
      'The customer no longer wants something they ordered.',
    ] },
    { id: 'sales', name: 'Sales', says: [
      'This email is a question from someone who may buy a product.',
      'The customer is asking about a product\'s features, size or availability.',
      'A business wants to buy in bulk.',
    ] },
    { id: 'feedback', name: 'Feedback', says: [
      'This email is giving feedback, praise or a suggestion.',
      'The customer is unhappy with how the staff treated them.',
    ] },
    // Mail that is not from a customer. It never goes out automatically.
    { id: 'other', name: 'Not a customer request', review: true, says: [
      'This email is about a job application or an employee.',
      'This email is not from a customer.',
      'This email asks for an interview, a donation or a partnership.',
    ] },
  ];

  const RISKS = [
    { id: 'safety', name: 'Safety', team: 'Safety lead', says: ['This email says that a product hurt someone or is dangerous.'],
      words: /\b(injur(y|ed|ies)|hospital|burn(ed|t|s)? (my|his|her|their|our|me)|electric shock|electrocuted|caught fire|on fire|smoking|sparks?|sparked|choking|choked|cut (my|his|her) \w+|unsafe|dangerous)\b/i },
    { id: 'security', name: 'Security or privacy', team: 'Security lead', says: [], // the model could not tell this apart from ordinary login trouble, so it uses words only
      words: /\b(hacked|hacker|(some(one|body)|stranger)( else)? (has |have |is |was )?(got into|broke into|in|using|used|changed|accessed) my|fraud(ulent)?|scam(med|mer)?|phishing|identity theft|stolen card|(privacy|data) breach|unauthori[sz]ed|(did not|didn'?t) (make|authori[sz]e) (this|these|that|the) (payment|purchase|charge|order)s?|(some(one|body) else|stranger|another customer|other (people|customers?))'?s'? (orders?|parcel|details|name|address|account|invoice))\b/i },
    { id: 'legal', name: 'Legal', team: 'Customer relations manager', says: ['The sender threatens legal action.'],
      words: /\b(lawyers?|solicitors?|legal action|take you to court|small claims|disputes tribunal|commerce commission|privacy commissioner|ombudsman|consumer protection|fair go|sue you|suing)\b/i },
  ];

  // Chosen with `node eval/run.js tune`. The best fit there is a temperature of 0.7. 0.9 is kept because the
  // descriptions were picked on the same emails, which makes the model look surer than it should.
  const SETTINGS = { temperature: 0.9, threshold: 0.7, risk: 0 };

  const URGENT = /\b(urgent(ly)?|asap|as soon as possible|immediately|right away|(by|before|need (it|them|this) (on|for)) (today|tonight|tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday)|(second|third|fourth|fifth) (time|email)|(two|three|four|five|several|\d+) (emails|times))\b/i;
  const MAX_WORDS = 250; // the model reads about 500 word pieces, including the queue description

  // Drops quoted replies and signatures, so the model judges only what this sender wrote.
  function clean(raw) {
    let text = String(raw || '').replace(/\r\n?/g, '\n');
    let subject = '';
    const header = /^\s*((?:(?:from|to|cc|date|sent|reply-to):.*\n)*)subject:[ \t]*(.*)\n?((?:(?:from|to|cc|date|sent|reply-to):.*\n)*)/i.exec(text);
    if (header) { subject = header[2].trim(); text = text.slice(header[0].length); }
    text = text.split(/^(?:-- ?$|_{5,}|-{2,} ?original message ?-{2,}|on .{5,120}wrote:\s*$)/im)[0];
    text = text.split('\n').filter((line) => !/^\s*>/.test(line) && !/^sent from my /i.test(line)).join('\n');
    const words = text.trim().split(/\s+/).filter(Boolean);
    const body = words.slice(0, MAX_WORDS).join(' ');
    return { subject: subject.replace(/^((re|fwd?):\s*)+/i, ''), body, cut: words.length > MAX_WORDS };
  }

  const forModel = (mail) => [mail.subject, mail.body].filter(Boolean).join('\n');

  const combine = (list) => list.reduce((a, b) => a + b, 0) / list.length;

  // Shares 100% between the queues. A higher temperature spreads it more evenly, making the model sound less sure.
  function confidence(scores, { temperature } = SETTINGS) {
    const all = scores.map((s) => s / temperature), top = Math.max(...all);
    const e = all.map((s) => Math.exp(s - top)), sum = e.reduce((a, b) => a + b, 0);
    return e.map((x) => x / sum);
  }

  // scores: one per queue. riskScores: one per risk.
  function route(mail, scores, riskScores = [], { queues = QUEUES, settings = SETTINGS } = {}) {
    const shares = confidence(scores, settings);
    const ranked = queues.map((q, i) => ({ id: q.id, name: q.name, confidence: shares[i] })).sort((a, b) => b.confidence - a.confidence);
    const [best, second] = ranked;
    const text = forModel(mail);
    const risks = RISKS.map((r, i) => ({ id: r.id, name: r.name, team: r.team, word: (r.words.exec(text) || [])[0] || null, model: riskScores[i] != null && riskScores[i] >= settings.risk }))
      .filter((r) => r.word || r.model);
    const hurry = (URGENT.exec(text) || [])[0] || null;

    let action = 'auto', to = best.name, reason = `${Math.round(100 * best.confidence)}% sure.`;
    if (risks.length) {
      action = 'escalate'; to = risks[0].team;
      reason = risks.map((r) => (r.word ? `${r.name}: mentions "${r.word}".` : `${r.name}: the model thinks this may apply.`)).join(' ');
    } else if (text.split(/\s+/).filter(Boolean).length < 3) {
      action = 'review'; to = 'Human review'; reason = 'There is too little text to judge.';
    } else if (queues.find((q) => q.id === best.id).review) {
      action = 'review'; to = 'Human review'; reason = 'It does not look like a customer request.';
    } else if (best.confidence < settings.threshold) {
      action = 'review'; to = 'Human review';
      reason = `Not sure enough. The closest queues are ${best.name} and ${second ? second.name : 'none'}.`;
    }
    const priority = risks.length ? 'urgent' : hurry ? 'high' : 'normal';
    return { action, to, queue: best.id, confidence: best.confidence, ranked, risks, priority, hurry, reason };
  }

  async function triage(raw, entail, options = {}) {
    const queues = options.queues || QUEUES;
    const mail = typeof raw === 'string' ? clean(raw) : { ...clean(raw.body), subject: raw.subject || '' };
    if (!forModel(mail).trim()) return { mail, ...route(mail, queues.map(() => 0), [], options) };
    const asked = [...queues, ...RISKS];
    const all = await entail(forModel(mail), asked.flatMap((q) => q.says));
    let from = 0;
    const each = asked.map((q) => { const own = all.slice(from, from += q.says.length); return own.length ? combine(own) : null; });
    const scores = each.slice(0, queues.length), riskScores = each.slice(queues.length);
    return { mail, scores, riskScores, ...route(mail, scores, riskScores, options) };
  }

  const api = { QUEUES, RISKS, SETTINGS, clean, forModel, confidence, route, triage };
  if (typeof module !== 'undefined') module.exports = api; else root.Triage = api;
})(this);
