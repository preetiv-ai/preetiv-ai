// Meeting transcript in, action items out: what, who, by when.
// Runs unchanged in the browser and in Node. Load dates.js first.
(() => {
  const { findDates, findDue, MONTH, month, make, toISO } = globalThis.MeetingDates;

  // ---------------------------------------------------------------- transcript

  const TIME = '(?:\\d{1,2}:)?\\d{1,2}:\\d{2}(?:[.,]\\d{1,3})?';
  const NAME = "[\\p{Lu}][\\p{L}\\p{M}.'’-]*(?: [\\p{Lu}][\\p{L}\\p{M}.'’-]*){0,3}(?: \\([^)]{1,30}\\))?|Speaker \\d+|SPEAKER_\\d+";
  const LINE = new RegExp(`^(?:[-*•]\\s*)?(?:\\[?(${TIME})\\]?\\s*[-–]?\\s*)?(${NAME})\\s*(?:[\\[(]?(${TIME})[\\])]?)?\\s*:\\s*(.*)$`, 'u');
  const NAME_ONLY = new RegExp(`^(?:(${TIME})\\s+)?(${NAME})(?:\\s+[\\[(]?(${TIME})(?:\\s*[ap]m)?[\\])]?)?$`, 'u');
  const CUE = new RegExp(`^(${TIME})\\s*-->\\s*${TIME}`);
  const HEADER = /^(date|time|when|attendees|present|participants|apologies|subject|title|meeting|location|where|agenda|topic|recorded|duration|transcript|notes?|project|team|absent|chair)$/i;

  const tidyTime = (t) => t?.replace(/[.,]\d+$/, '') ?? null;
  const bareName = (n) => n.replace(/ \([^)]*\)$/, '').trim();

  function headerDate(text) {
    const iso = text.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
    if (iso) return make(+iso[1], +iso[2] - 1, +iso[3]);
    const num = text.match(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/);
    if (num) return make(+num[3], +num[2] - 1, +num[1]);
    const dmy = text.match(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTH},?\\s+(\\d{4})`, 'i'));
    if (dmy) return make(+dmy[3], month(dmy[2]), +dmy[1]);
    const mdy = text.match(new RegExp(`\\b${MONTH}\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(\\d{4})`, 'i'));
    return mdy ? make(+mdy[3], month(mdy[1]), +mdy[2]) : null;
  }

  // Reads "Name: text", "[00:12] Name: text", WebVTT, SRT, and layouts that
  // put the name on its own line above the text.
  function parseTranscript(raw) {
    const lines = raw.replace(/\r/g, '').replace(/^\uFEFF/, '').split('\n').map((l) => l.trim());
    const turns = [], attendees = [];
    let date = null, cueTime = null, current = null;
    const start = (speaker, time, text) => {
      speaker = bareName(speaker);
      if (current && current.speaker === speaker && cueTime && !current.closed) { current.text += ' ' + text; return; }
      current = { speaker, time: tidyTime(time ?? cueTime), text };
      turns.push(current);
    };
    lines.forEach((line, i) => {
      if (!line || /^WEBVTT/.test(line) || /^NOTE\b/.test(line)) return;
      const cue = line.match(CUE);
      if (cue) { cueTime = cue[1]; return; }
      if (/^\d+$/.test(line) && CUE.test(lines[i + 1] ?? '')) return;
      const voice = line.match(/^<v(?:\.[\w.]+)? ([^>]+)>(.*)$/);
      if (voice) return start(voice[1], null, voice[2].replace(/<\/?v[^>]*>/g, '').trim());
      const m = line.match(LINE);
      if (m && !HEADER.test(m[2]) && !/^(Action|Actions|Action Item|Todo|TODO|Decision|Next Steps?)$/i.test(m[2])) return start(m[2], m[1] ?? m[3], m[4]);
      const head = line.match(/^([A-Za-z ]{3,20}):\s*(.+)$/);
      if (!turns.length && head && HEADER.test(head[1].trim())) {
        if (/^(date|when|meeting|recorded|time)$/i.test(head[1].trim())) date ??= headerDate(head[2]);
        if (/^(attendees|present|participants)$/i.test(head[1].trim())) attendees.push(...head[2].split(/,|;| and /).map(bareName).filter(Boolean));
        return;
      }
      if (!turns.length) date ??= headerDate(line);
      const solo = line.match(NAME_ONLY);
      if (solo && !HEADER.test(solo[2]) && (solo[1] || solo[3]) && lines[i + 1]) return start(solo[2], solo[1] ?? solo[3], '');
      if (current) current.text += (current.text ? ' ' : '') + line;
    });
    const clean = turns.filter((t) => t.text.trim());
    return { turns: clean, attendees, date: date && toISO(date) };
  }

  // Speech recogniser output: [{ start, end, text, speaker? }] with times in
  // seconds. Segments often stop mid-sentence, so they are joined first, and
  // each sentence remembers the segment it began in.
  const clock = (s) => { const n = Math.floor(s), h = Math.floor(n / 3600); return `${h ? `${h}:` : ''}${String(Math.floor(n / 60) % 60).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`; };
  function parseSegments(segments) {
    const turns = [];
    segments.forEach((seg, index) => {
      const text = String(seg.text ?? '').trim();
      if (!text) return;
      const speaker = seg.speaker || null, last = turns.at(-1);
      const joins = last && last.speaker === speaker && (speaker || !/[.?!…]["']?$/.test(last.text));
      const turn = joins ? last : { speaker, time: Number.isFinite(seg.start) ? clock(seg.start) : null, text: '', marks: [] };
      if (!joins) turns.push(turn);
      if (turn.text) turn.text += ' ';
      turn.marks.push({ at: turn.text.length, segment: index, start: seg.start ?? null });
      turn.text += text;
    });
    return { turns, attendees: [], date: null };
  }

  const SENTENCE = /[^.?!]+(?:[.?!]+(?=\s|$)|$|[.?!](?=\S))+/g;
  function sentences(text) {
    const kept = text.replace(/\b(Dr|Mr|Mrs|Ms|St|vs|e\.g|i\.e|etc|approx|no)\.(?=\s)/gi, '$1\u2024');
    return (kept.match(SENTENCE) ?? []).map((s) => s.replace(/\u2024/g, '.').trim()).filter(Boolean);
  }

  // -------------------------------------------------------------------- people

  const NOT_NAMES = new Set(`i we you he she it they this that these those there here the a an and but so or if when then who what where why how
    someone somebody anyone everyone everybody nobody no yes yeah yep okay ok right well great thanks cool sure perfect alright also just maybe
    one all let please can could would will should may next last first second monday tuesday wednesday thursday friday saturday sunday january
    february march april june july august september october november december action actions todo which as at in on by for from with once until
    marketing legal finance engineering design sales support hr it's that's everything something nothing anything his her their our my your nice
    hi hey hello morning cheers sorry actually ideally basically hopefully obviously good lovely brilliant awesome agreed done`.split(/\s+/));
  const GROUPS = 'marketing|legal|finance|engineering|design|sales|support|hr|ops|operations|procurement|comms|security';

  function roster(parsed) {
    const full = [...new Set([...parsed.turns.map((t) => t.speaker), ...parsed.attendees])].filter(Boolean);
    const byFirst = new Map();
    for (const n of full) {
      for (const key of new Set([n.toLowerCase(), n.split(' ')[0].toLowerCase()])) {
        byFirst.set(key, byFirst.has(key) && byFirst.get(key) !== n ? null : n);
      }
    }
    return { full, resolve: (s) => byFirst.get(s.toLowerCase().replace(/^the /, '')) ?? s, known: (s) => byFirst.has(s.toLowerCase()) };
  }

  // --------------------------------------------------------------------- rules

  const ADV = "(?:(?:also|just|then|probably|definitely|quickly|actually|really|still|don't forget to|remember to|be able to|each|please|maybe|kindly|either|now|both|all|personally|at least|go ahead and|go and|try and|try to|be sure to|make sure (?:to|you)|make sure we)\\s+)*";
  const VERB = "(?!not\\b|never\\b)(?<verb>[a-z][a-z'-]*)";
  const REST = '(?<rest>.*)$';
  const MODAL = "(?:'ll|’ll| will| is going to| is gonna| are going to| are gonna| needs? to| has to| have to| should| can| must| to)";
  const PERSON = "[\\p{Lu}][\\p{L}\\p{M}'-]+";

  // Verbs that describe a state, a feeling or the meeting itself, not work.
  const NOT_WORK = new Set(`be know think see hear feel guess hope wonder want like love hate remember forget agree disagree understand believe
    suppose assume imagine mean say admit argue bet miss need seem appear stop start begin jump move share kick hand pass wrap keep go come leave
    stay wait stand sit talk speak ask tell explain show repeat mute unmute read skip pause recap summarise summarize live relax cope manage
    expect notice pretend swear concede confess struggle depend happen work have get give take let look end finish do put pick help use try
    become lose win sound wish worry fail break hit cost last mind`.split(/\s+/));
  // ...unless followed by one of these, which make it real work.
  const WORK_IF = {
    have: /^(?:a (?:look|chat|think|word|go|draft|crack|play)|(?:it|that|this|them|the|an?|my|our|those|something)\b.*\b(?:ready|done|finished|sorted|over|back|out|up|to|by|for|drafted|written)\b)/i,
    get: /^(?!the feeling|it$|that$|(?:it|that|this),|there$|(?:back )?to (?:that|this|it)|into (?:that|this|it)|started\b|used|worried|confused|better|worse)/i,
    give: /^(?!up\b|(?:you|everyone|people|us) (?:a|the) (?:second|minute|moment|bit of|quick|sense|background|overview|example|rundown)|it (?:a|some) (?:second|minute|thought))/i,
    take: /^(?!(?:a|that|your|the) (?:point|minute|second|break|step)|(?:that|this) (?:as|offline)|a while|time|about|\d|(?:us|me|you|them) )/i,
    look: /^(?:into|at (?!this|that|me|the (?:screen|slide))|over|after|for|up|through)/i,
    put: /^(?:together|the|a|an|it|that|this|them|in|up|out|some|my|our|something)\b(?! (?:way|point))/i,
    pick: /^(?:up|out|a|the|one|(?:it|that|this) (?:up|out))/i,
    share: /^(?!my screen|the screen|(?:this|that) (?:now|quickly)|a (?:thought|story))/i,
    move: /^(?!on\b|along|forward|to the next)/i,
    start: /^(?!with\b|by\b|off\b|us\b|$)/i,
    stop: /^(?:the|all|our|sending|using)/i,
    finish: /^(?!up\b|there|here|with that|$)/i,
    do: /^(?!that$|it$|so$|this$|(?:my|our|the) best|well|fine|you\b|we\b|i\b)/i,
    use: /^(?:the|our|my|a|that|this)/i,
    try: /^(?:the|a|out|it|that|this|calling|getting|again)/i,
    ask: /^(?!you\b|a (?:quick )?question|(?:one|another|why|what|how|if)\b|$)/i,
    tell: /^(?!you\b|$)/i,
    talk: /^(?:to|with) (?!you|you guys|that|this)/i,
    speak: /^(?:to|with) (?!you|that|this)/i,
    show: /^(?!you\b|everyone|that|this|up)/i,
    explain: /^(?:to|the|it to|that to)/i,
    keep: /^(?:an eye|track|a (?:log|list|record)|you (?:posted|updated)|everyone (?:posted|updated)|them (?:posted|updated))/i,
    go: /^(?:through|over|back to|and|to (?!the next))/i,
    come: /^(?:up with|back to (?:you|everyone|us|the team))/i,
    hand: /^(?:over (?:the|my|our)|the|out)/i,
    pass: /^(?:that on|it on|this on|on (?:the|that|it)|the|along|them)/i,
    leave: /^(?:a|the) (?:note|comment|message|review)/i,
    work: /^(?:on|with|out|up|through|together)/i,
    help: /^(?:you|him|her|them|with|the|out|\p{Lu})/iu,
    read: /^(?:through|over|the|up)/i,
    recap: /^(?:the|that|this) .*(?:email|writing|doc)/i,
    summarise: /^(?:the|that|this|our|what|it)/i,
    summarize: /^(?:the|that|this|our|what|it)/i,
    manage: /^(?:the|our)/i,
    let: /^(?!you (?:all )?(?:go|get)\b)(?:the|them|him|her|people|everyone|you know|us know|me know|\p{Lu})/iu,
    end: /^(?:the|our)/i,
    break: /^(?:the|it|that|down)/i,
    see: /^(?:if|whether) (?:i|we|they|he|she|there|\p{Lu})/iu,
    wrap: /^(?:up the|the)/i,
    begin: /^(?!with|by|$)/i,
    kick: /^(?:off (?:the|a|an)|it off with)/i,
    be: /^(?:(?:the one )?(?:doing|writing|sending|working|handling|looking|preparing|running|leading|organising|organizing|thinking about|responsible for|in charge of|making|designing|updating|contacting|focusing|focussing)\b)/i,
    say: /^(?!that|so|this|$)(?:to|in)/i,
    sit: /^down with/i,
    jump: /^on (?:a call|the phone) with/i,
    fail: /^$/,
  };
  const GERUND = { doing: 'do', writing: 'write', sending: 'send', working: 'work', handling: 'handle', looking: 'look', preparing: 'prepare', running: 'run', leading: 'lead', organising: 'organise', organizing: 'organize', thinking: 'think', making: 'make', designing: 'design', updating: 'update', contacting: 'contact', focusing: 'focus', focussing: 'focus', booking: 'book', drafting: 'draft', calling: 'call', checking: 'check', fixing: 'fix', ordering: 'order', setting: 'set', getting: 'get', reviewing: 'review', chasing: 'chase', finishing: 'finish', building: 'build', testing: 'test', arranging: 'arrange', emailing: 'email', taking: 'take', putting: 'put', pulling: 'pull', confirming: 'confirm', scheduling: 'schedule', following: 'follow', talking: 'talk', finding: 'find', investigating: 'investigate', migrating: 'migrate', sorting: 'sort', collecting: 'collect', creating: 'create' };

  // "Priya, <verb> ..." is only an order when the verb is one of these.
  const ORDERS = new Set(`add approve arrange ask assign book bring build buy call cancel change chase check clean close collect compile complete
    confirm contact copy create cut deliver design do document draft email fill find finish fix follow forward get give go hire install invite
    investigate keep let list look make measure message move order organise organize pay phone pick plan post prepare print pull push put raise
    record remove rename reply report request research reserve review ring run schedule send set share sort speak submit switch take talk tell
    test text tidy try update upgrade upload use work write don't`.split(/\s+/));

  function isWork(verb, rest) {
    if (/^\s*[,.;]/.test(rest)) return false;
    verb = verb.toLowerCase(); rest = rest.replace(/[.?!,\s]+$/, '');
    if (!NOT_WORK.has(verb)) return !/^(?:ll|re|ve|only|already|have|been|always|really|the|a|an|my|your|this|that|it|in|on|at|say|as|of|no|too|more|less|for)$/.test(verb);
    return WORK_IF[verb]?.test(rest) ?? false;
  }

  const R = (src, flags = 'iu') => new RegExp(src, flags);
  const LEADIN = "^(?:(?:okay|ok|so|and|but|well|right|yeah|yes|yep|sure|great|cool|alright|then|also|um|uh|oh|no problem|no worries|sounds good|good point|good idea|fair enough|absolutely|of course|perfect|actually|look|fine|thanks|in that case|happy to|i think|i guess|i reckon|maybe|first|second|next|finally|lastly|for now|in the meantime|meanwhile|after this|after that|once (?:that's|that is) done)[,.]?\\s+)*";

  // Each rule says who the sentence makes responsible.
  // speaker: whoever is talking; addressee: whoever they are talking to;
  // named: the person in the sentence; open: nobody yet.
  const RULES = [
    ['named', R(`\\baction(?: item| point)?s?(?:\\s+(?:for|on)\\s+(?<who>${PERSON}))?\\s*[:,-]\\s*(?:(?<who2>${PERSON})\\s+(?:to|will)\\s+)?${ADV}${VERB}\\b\\s*${REST}`, 'u'), 0.95],
    ['open', R(`\\b(?:who(?:'s| is| can| could| will| wants to| would like to)|(?:can|could|would|will) (?:someone|somebody|anyone|one of (?:you|us))|(?:someone|somebody|one of us|one of you) (?:needs to|should|has to|will need to|could|can))\\s+${ADV}(?:be able to\\s+)?${VERB}\\b\\s*${REST}`), 0.7],
    ['open', R(`\\bneeds? (?:someone|somebody) to\\s+${ADV}${VERB}\\b\\s*${REST}`), 0.7],
    ['suggest', R(`\\byou (?:could|might want to|may want to|might like to)\\s+${ADV}${VERB}\\b\\s*${REST}`), 0.55],
    ['offer', R(`\\b(?:should i|shall i|do you want me to|would you like me to|want me to|i can|i could|i'm happy to|i’m happy to|i am happy to|happy to|i don't mind|let me)\\s+${ADV}${VERB}\\b\\s*${REST}`), 0.7],
    ['addressee', R(`\\b(?:(?:would|do) you mind|(?:can|could|would|will)\\s+(?:you|(?<who>${PERSON}))|(?:i|we)(?:'d| would)? (?:need|want|like) (?:you|(?<who2>${PERSON})) to|(?:are|would) you (?:able|happy|ok|okay) to|you(?:'ll| will| do)? ${ADV}(?:need to|have to|should|must)|you(?:'re|’re| are) (?:going to|gonna)|you(?:'ll|’ll| will))\\s+(?:guys\\s+)?${ADV}${VERB}\\b\\s*${REST}`), 0.8],
    ['speaker', R(`\\b(?:i(?:'ll|’ll| will| shall)|i(?:'m|’m| am) (?:going to|gonna)|i(?:'ve| have)? ${ADV}(?:need|got|have) to|i ${ADV}(?:should|must)|i(?:'d|’d) better)\\s+${ADV}${VERB}\\b\\s*${REST}`), 0.85],
    ['named', R(`(?<who>\\bthe [a-z ]{0,25}?(?:designer|manager|expert|executive|engineer|lead|team|director|analyst|developer|editor|coordinator|secretary|treasurer)|\\b(?:${GROUPS}))${MODAL}\\s+${ADV}${VERB}\\b\\s*${REST}`), 0.75],
    ['named', R(`(?<who>${PERSON}(?:(?:, ${PERSON})*,? and (?:${PERSON}|I|i))?)(?: and [Yy]ou)?${MODAL}\\s+${ADV}${VERB}\\b\\s*${REST}`, 'u'), 0.85],
    ['named', R(`(?<who>${PERSON}(?: and (?:${PERSON}|I))?)(?:'s|’s| is| are)\\s+${ADV}(?<ing>[a-z]+ing)\\b\\s*${REST}`, 'u'), 0.6],
    ['group', R(`\\b(?:we(?:'ll|’ll| will)?(?: all)? ${ADV}(?:need to|have to|should|must|got to|gotta)|everyone (?:needs to|has to|should|must)|we(?:'ve|’ve) got to|we(?:'re|’re| are) (?:going to|gonna)|we(?:'ll|’ll| will)|let's|let’s)\\s+${ADV}${VERB}\\b\\s*${REST}`), 0.5],
    ['speaker', R(`\\bmy (?:guys|team|people|crew|staff|office|assistant)${MODAL}\\s+${ADV}${VERB}\\b\\s*${REST}`), 0.7],
    ['open', R(`${LEADIN}(?<subj>(?:the|that|this|it|our|those|these|all) ?[\\w' -]{0,40}?)\\s+(?:still |really |also )?(?:needs?|has|have|must|should)(?: to)? be (?<pp>\\w+ed|done|sent|made|built|bought|written|redone|rewritten|taken|put)\\b\\s*${REST}`), 0.65],
    ['addressee', R(`^(?:.*,\\s*)?(?<who>${PERSON})?,?\\s*please\\s+${ADV}${VERB}\\b\\s*${REST}`), 0.8],
    ['addressee', R(`${LEADIN}(?<who>${PERSON}),\\s+(?:can you |could you )?${ADV}${VERB}\\b\\s*${REST}`), 0.55],
    ['order', R(`${LEADIN}(?<cue>(?:(?:don't forget|remember|try|be sure|make sure)(?: to| you)?\\s+)?)${VERB}\\b\\s*${REST}`), 0.55],
  ];

  const HYPOTHETICAL = /\b(?:if i|if we|if you|if they|(?:would|could|should) have (?:\w+ed|been|done|had|gone|got|made|taken|known|thought)|would've|could've|should've|i'd have|don't think|not going to|won't|cannot|can't|don't (?:need|have|want)|doesn't need|didn't|never|no need|used to)\b/i;
  const LISTENING = /\b(?:hear me|see my screen|see (?:this|that|it)\b|on mute|repeat that|say that again|remind me|bear with|hang on|hold on)\b/i;
  const ACCEPT = /^(?:(?:oh|um|uh|okay|ok|right|so|and|well|yeah|great|ah),?\s+)*(?:yes|yeah|yep|yup|sure|okay|ok|will do|of course|no problem|no worries|absolutely|definitely|happy to|can do|sounds good|good (?:idea|call|point|thinking)|on it|consider it done|leave it with me|leave that with me|sweet as|i can do that|i'll do (?:that|it)|that's fine|that works|got it|fine|right|perfect|sorted|please do|that would be (?:great|good|helpful)|go for it|yes please)\b/i;
  const TAKE = /\b(?:(?:i(?:'ll| will| can| could)|let me|happy to|i'm happy to|i don't mind)\s+(?:just\s+|probably\s+)?(?:do|take|handle|own|grab|sort|fix|pick|look after|get|cover|tackle|finish|have)\s+(?:it|that|this|those|them|that one|this one|that bit|both)(?:\s+(?:on|up|out))?(?=\s*(?:[,.!?]|$|by\b|before\b|on\b|for\b|this\b|today\b|tomorrow\b|tonight\b|next\b|and\b|then\b|over\b|done\b|ready\b|sorted\b|to you\b|with\b|as well\b|if\b|after\b|first\b|straight\b))|leave (?:it|that|this) with me|i'm on it|i’m on it|on it\b|consider it done|i've got (?:it|that|this)(?: one)?|that's (?:mine|me|on me)|i'll take (?:the )?action|i volunteer|(?:^|[,.] |\b(?:yes|yep|yeah|sure|okay|ok|cool) )will do(?=\s*(?:[,.!]|$))|(?:^|\bi )can do\b(?! \w+ing))/i;
  const REFUSE = /\b(?:i can't|i can’t|i cannot|i won't|i won’t|i'm not able|i don't have (?:time|capacity|access|bandwidth)|i'm (?:away|on leave|off|flat out|swamped|snowed under)|not me|no can do|i'd rather not|i'm afraid not)\b|^(?:um,?\s+|sorry,?\s+)*(?:no|nah|nope)[,.]/i;
  const CANCEL = /\b(?:don't worry about (?:it|that|this|the)|no need(?: to|,|\.|$)|scrap that|never ?mind|leave (?:it|that) for now|park (?:it|that|this)|don't bother|hold off on|forget (?:it|about it|that)|not needed any ?more)\b/i;
  const DONE = /\b(?:already (?:done|did|have|sent|sorted|finished|booked)|(?:that's|it's|that is|it is) (?:already )?(?:done|sorted|finished)|i(?:'ve| have) (?:already )?(?:done|sent|sorted|finished) (?:it|that|them))\b/i;
  const REDATE = /\b(?:make|push|move|bring) (?:it|that|them)\b|\binstead\b/i;
  const DELIVER = /\b(?:have|get) (?:it|that|them|this|those|(?:a|an|the|my) (?:[\w-]+ )?[\w-]+) (?:ready|done|finished|over|to you|with you|sorted|back|by)\b/i;
  const RESCHEDULE = /\b(?:make (?:it|that)|push (?:it|that)|move (?:it|that)|say|instead|rather|actually|better|more like|can it be|could it be|need (?:it|that|them)|due|deadline)\b/i;

  // "I'll draft it and Sam will send it" holds two actions.
  const SPLIT = new RegExp(`(?:[,;]\\s*|\\s+)(?:and then|and|but|then|so|while|plus)\\s+(?=(?:i(?:'ll|’ll| will|'m going to| can)|we(?:'ll| need to| should| will)|(?:can|could|would) (?:you|someone|somebody|[A-Z])|${PERSON}(?: and ${PERSON})?(?:'ll|’ll| will| can| could| should| needs to| is going to| to)|you(?:'ll| will| need to| can| should))\\s)`, 'u');
  const SPLICE = "|,\\s+(?:and\\s+)?(?=" + PERSON + "(?:'s| is| has| will)\\s)|\\s+and\\s+(?=" + PERSON + "(?:'s| is| has)\\s)|,\\s+(?=(?:[Ii]'ll|[Ii] will|[Ii]'m going to|can you|could you)\\s)";
  const CUT = new RegExp(SPLIT.source.replaceAll('i(?:', '[Ii](?:') + SPLICE, 'u');
  const LONE_NAME = new RegExp(`^(?:\\w+,? )?${PERSON}$`, 'u');
  function clauses(sentence) {
    const parts = sentence.split(CUT).map((c) => c.trim()).filter(Boolean);
    // "Bo and Cy will book it" is one clause with two people.
    if (parts.length > 1 && LONE_NAME.test(parts[0]) && /^\S+(?: \S+)? and\b/.test(sentence)) parts.splice(0, 2, `${parts[0]} and ${parts[1]}`);
    return parts;
  }

  const isName = (w, people) => w && (people.known(w) || (!NOT_NAMES.has(w.toLowerCase()) && !ORDERS.has(w.toLowerCase()) && /^\p{Lu}\p{Ll}/u.test(w)));

  // Every way the clause could be an action. The first match wins.
  function matchRule(clause, people) {
    const text = clause.replace(/’/g, "'");
    if (LISTENING.test(text)) return null;
    for (const [kind, re, weight] of RULES) {
      const m = text.match(re);
      if (!m) continue;
      const g = m.groups;
      let verb = g.verb, rest = g.rest ?? '', who = g.who ?? g.who2 ?? null;
      if (/^who/i.test(m[0]) && GERUND[verb.toLowerCase()]) verb = GERUND[verb.toLowerCase()];
      if (g.pp) { verb = 'get'; rest = `${g.subj.trim().replace(/^./, (c) => c.toLowerCase())} ${g.pp} ${rest}`; }
      if (kind === 'order' && (!ORDERS.has(verb.toLowerCase()) || !(g.cue || /\bme\b/.test(rest) || findDue(rest, '2026-01-01')))) continue;
      if (g.ing) { verb = GERUND[g.ing]; if (!verb) continue; }
      const group = who && new RegExp(`^(?:the .*|${GROUPS})$`, 'i').test(who);
      if (kind === 'named' && who && !group && !who.split(/,? and |, /).every((w) => /^i$/i.test(w) || isName(w, people))) continue;
      if (kind === 'addressee' && who && !isName(who, people)) { if (re.source.startsWith('^')) continue; who = null; continue; }
      if (verb === 'be' || verb === 'do') { const ing = rest.match(/^(?:the one )?([a-z]+ing)\b\s*(.*)$/i); if (ing && GERUND[ing[1].toLowerCase()]) { verb = GERUND[ing[1].toLowerCase()]; rest = ing[2]; if (verb === 'think') verb = 'think'; return { kind, verb, rest, who, weight, index: m.index }; } }
      if (kind === 'addressee' && re.source.startsWith('^') && !/please/i.test(m[0].slice(0, m[0].length - rest.length)) && !ORDERS.has(verb.toLowerCase())) continue;
      if (kind === 'addressee' && /^(?:would|do) you mind/i.test(m[0]) && GERUND[verb]) verb = GERUND[verb];
      if (!isWork(verb, rest)) continue;
      const before = text.slice(0, m.index + m[0].length - rest.length);
      if (HYPOTHETICAL.test(before) || /\b(?:if|when|unless|whether|because|that|which|what|where|how|why|as)\s*$/i.test(text.slice(0, m.index)) && kind !== 'speaker') continue;
      if (kind === 'group' && /^(?:see|talk|discuss|cover|go|come|look|start|move|have|think|find)$/i.test(verb) && /^let'?s|^we'?ll/i.test(m[0])) continue;
      return { kind: kind === 'order' ? 'addressee' : kind, verb: verb.toLowerCase(), rest, who, weight, index: m.index };
    }
    return null;
  }

  // ------------------------------------------------------------- tidy the task

  const TAIL = /[\s,]*\b(?:please|thanks|thank you|okay|ok|right|yeah|then|though|if that's (?:ok|okay|alright|all right|fine)|if you can|if possible|if you don't mind|for me|for us|as well|too|instead|i think|i guess|i reckon|or something|or so|you know|myself|ourselves|now|first thing|and that|at some point)$/i;
  function tidy(verb, rest, due, base, selves) {
    let t = rest;
    for (const d of findDates(rest, base)) {
      if (!d.event && (!due || d.text === due.text)) { t = rest.slice(0, d.index) + ' ' + rest.slice(d.index + d.text.length); break; }
    }
    t = t.replace(/\b(?:um|uh|erm|er|you know|like,|sort of|kind of|basically)\b,?\s*/gi, '').replace(/\s+/g, ' ').replace(/\s+([,.?!])/g, '$1').replace(/[\s,.;:?!-]+$/, '');
    t = t.replace(/, (?:last|it's|i'm|i|we|he|she|they|you|that's|there|as|which|usually|he's|she's|we're|they're)\b.*$/i, '');
    t = t.replace(/,?\s+(?:because|since|cause|'cause|so that|which would|otherwise|but)\b.*$/i, '');
    for (let prev; prev !== t;) { prev = t; t = t.replace(TAIL, '').replace(/[\s,.;:?!-]+$/, '').replace(/\s+(?:by|on|before|for|at|to|and|due|the|first thing)$/i, ''); }
    // "send me the draft" said by Tom means send Tom the draft.
    if (selves.request && selves.speaker) t = t.replace(/\bme\b/g, selves.speaker.split(' ')[0]).replace(/\bmy\b/g, `${selves.speaker.split(' ')[0]}'s`);
    if (!selves.request && selves.other) t = t.replace(/\byou\b/g, selves.other.split(' ')[0]).replace(/\byour\b/g, `${selves.other.split(' ')[0]}'s`);
    t = `${verb} ${t}`.trim();
    return t[0].toUpperCase() + t.slice(1);
  }

  const STOP = new Set(`the a an to of and or for in on at by with it that this them those these my your our his her their me you us i we is are be
    will can up out so just some all any from about into over as if get do have make sure new one`.split(/\s+/));
  for (const w of ['not', 'yet', 'yes', 'no', 'okay', 'here', 'there', 'now', 'well', 'good', 'right', 'yeah', 'yep', 'ah', 'oh', 'sorry', 'thanks', 'great', 'fine', 'sure']) STOP.add(w);
  const stem = (w) => w.replace(/(?:ies)$/, 'y').replace(/(?:ing|ed|es|s)$/, '');
  const content = (t) => new Set((t.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter((w) => !STOP.has(w)).map(stem));
  function overlap(a, b) {
    const x = content(a), y = content(b);
    if (!x.size || !y.size) return 0;
    let n = 0;
    for (const w of x) if (y.has(w)) n++;
    return n / Math.min(x.size, y.size) * (n > 1 || Math.min(x.size, y.size) === 1 ? 1 : 0.6);
  }

  // ----------------------------------------------------------------- the model

  // Feature strings for utterance i, given what was said around it. A small
  // logistic regression trained on the AMI corpus scores them (see eval/).
  const tokens = (s) => s.toLowerCase().replace(/’/g, "'").match(/[a-z]+(?:'[a-z]+)?|\d+|\?/g) ?? [];
  const NOBODY = { known: () => false, resolve: (s) => s };
  function features(utterances, i, people = NOBODY, context = true) {
    const f = new Set(), u = utterances[i];
    const t = u.tokens ??= tokens(u.text);
    t.forEach((w, k) => { f.add(`w=${w}`); if (k) f.add(`w=${t[k - 1]}_${w}`); });
    f.add(`len=${Math.min(6, Math.floor(Math.log2(t.length + 1)))}`);
    const rule = u.rule !== undefined ? u.rule : (u.rule = matchRule(u.text, people));
    f.add(`rule=${rule?.kind ?? 'none'}`);
    if (u.due ??= Boolean(findDue(u.text, '2026-01-01'))) f.add('date');
    if (!context) return f;
    for (const [d, tag] of [[-2, 'far'], [-1, 'near'], [1, 'near'], [2, 'far']]) {
      const n = utterances[i + d];
      if (!n) continue;
      for (const w of n.tokens ??= tokens(n.text)) f.add(`${tag}=${w}`);
      const r = n.rule !== undefined ? n.rule : (n.rule = matchRule(n.text, people));
      if (r) f.add(`${tag}rule=${r.kind}`);
      if (d === -1 && n.speaker !== u.speaker) f.add('newturn');
    }
    f.add(`place=${Math.floor((10 * i) / utterances.length)}`);
    return f;
  }
  function modelScore(model, feats) {
    let z = model.bias;
    for (const f of feats) z += model.weights[f] ?? 0;
    return 1 / (1 + Math.exp(-z));
  }

  // -------------------------------------------------------------- the pipeline

  function extract(input, { date, model = null } = {}) {
    const parsed = typeof input === 'string' ? parseTranscript(input) : Array.isArray(input) ? parseSegments(input) : input;
    const base = date || parsed.date || toISO(new Date());
    const people = roster(parsed);
    const { turns } = parsed;
    const items = [], flat = [];
    turns.forEach((t, turn) => { let from = 0; sentences(t.text).forEach((text) => {
      const at = Math.max(from, t.text.indexOf(text, from));
      from = at + text.length;
      const mark = t.marks?.findLast((m) => m.at <= at);
      const source = mark ? { segment: mark.segment, start: mark.start } : {};
      for (const clause of clauses(text.replace(/’/g, "'"))) flat.push({ speaker: t.speaker, text, clause, turn, time: t.time, source });
    }); });

    const others = (speaker) => people.full.filter((n) => n !== speaker);
    const vocative = (text) => {
      const m = text.match(new RegExp(`^(?:(?:okay|ok|so|and|hey|hi|thanks|right|great|cool|well|alright|yeah|then|yes|perfect|good),?\\s+)*(${PERSON}(?: and ${PERSON})?),`, 'iu'))
        ?? text.match(new RegExp(`,\\s*(${PERSON})\\s*[?.!]*$`, 'u')) ?? text.match(new RegExp(`\\b(?:you|thanks|please),?\\s+(${PERSON})\\b`, 'u'));
      return m && m[1].split(' and ').every((w) => people.known(w) || (!people.full.length && isName(w, people))) ? m[1] : null;
    };
    const names = (s, speaker) => s.split(/,? and |, /).map((w) => (/^i$/i.test(w) ? speaker : people.resolve(w))).filter(Boolean);
    // With no speaker names, a reply may or may not come from someone else.
    const same = (a, b) => Boolean(a) && a === b;
    const me = (speaker) => (speaker ? [speaker] : []);

    // Compare tasks by their own words, or with the context when they are only "do that".
    const key = (x) => (x.core && content(x.core).size >= 2 ? x.core : x.task);
    function add(item) {
      const twin = items.findLast((x) => !x.cancelled && overlap(key(x), key(item)) >= 0.66
        && (!x.owners.length || !item.owners.length || x.owners.some((o) => item.owners.includes(o))));
      if (!twin) { items.push(item); return item; }
      if (!twin.owners.length) twin.owners = item.owners;
      if (item.due) twin.due = item.due;
      if ((item.kind !== 'group' && twin.kind === 'group') || (/\(re: |^Follow up: /.test(twin.task) && !/\(re: /.test(item.task))) { twin.task = item.task; twin.core = item.core; twin.kind = item.kind; }
      twin.confidence = Math.min(0.98, Math.max(twin.confidence, item.confidence) + 0.05);
      twin.evidence.push(...item.evidence);
      twin.last = item.last;
      twin.pending = false;
      return twin;
    }

    flat.forEach((s, i) => {
      const plain = s.clause;
      const evidence = { speaker: s.speaker, text: s.text, time: s.time, turn: s.turn, ...s.source };
      const recent = items.findLast((x) => !x.cancelled && s.turn - x.last <= 3 && i - x.at <= 8);
      const due = findDue(plain, base);

      const cancel = plain.match(CANCEL);
      if (cancel && cancel.index > 25) return; // "I was going to paint it, but never mind"
      if (recent && cancel) { recent.cancelled = true; return; }
      const newDate = REDATE.test(plain) && findDates(plain, base)[0];
      if (recent && newDate) {
        recent.due = newDate; recent.last = s.turn; recent.evidence.push(evidence);
        return;
      }

      // Replies: someone takes, accepts, refuses or re-dates the last action.
      const reply = recent && recent.last !== s.turn && s.turn - recent.last <= 2;
      if (reply && !same(s.speaker, recent.asker) && REFUSE.test(plain) && !recent.settled) {
        recent.owners = recent.owners.filter((o) => o !== s.speaker);
        recent.open = !recent.owners.length;
        if (recent.open) recent.confidence = Math.min(recent.confidence, 0.6);
        recent.evidence.push(evidence);
        recent.last = s.turn;
        return;
      }
      if (reply && !same(s.speaker, recent.asker) && !recent.settled && DONE.test(plain)) { recent.cancelled = true; return; }
      const mine = recent && recent.owners.includes(s.speaker) && !recent.pending;
      if (due && mine && (DELIVER.test(plain) || (recent.evidence.at(-1).turn === s.turn && TAKE.test(plain)))) {
        recent.due ??= due; recent.last = s.turn; recent.evidence.push(evidence);
        return;
      }
      if (due && recent && !recent.due && /^\W*(?:\w+\W+){0,7}\w+\W*$/.test(plain) && due.index <= 6) {
        recent.due = due; recent.last = s.turn; recent.evidence.push(evidence);
        return;
      }
      if (TAKE.test(plain) && !HYPOTHETICAL.test(plain)) {
        const free = items.findLast((x) => !x.cancelled && !x.settled && s.turn - x.last <= 3 && (!x.owners.length || x.owners.includes(s.speaker) || x.kind === 'group'));
        if (free && (free.last !== s.turn || !free.owners.length)) {
          free.owners = s.speaker || !free.owners.length ? me(s.speaker) : free.owners; free.settled = true; free.pending = false; free.open = false; free.last = s.turn;
          free.confidence = Math.min(0.98, Math.max(free.confidence, 0.85) + 0.05);
          free.evidence.push(evidence);
          if (due) free.due = due;
          return;
        }
        const vague = !/\b(?:will do|can do|on it)\b/i.test(plain);
        const topic = flat.slice(Math.max(0, i - 3), i).findLast((p) => content(p.clause).size >= 2);
        if (topic && vague && !(recent && recent.owners.includes(s.speaker))) {
          add({ task: `Follow up: ${topic.clause.replace(/[.?!\s]+$/, '')}`, owners: me(s.speaker), due, kind: 'speaker', confidence: 0.6, evidence: [{ speaker: topic.speaker, text: topic.text, time: topic.time, turn: topic.turn, ...topic.source }, evidence], asker: s.speaker, last: s.turn, at: i, settled: true });
        }
        return;
      }
      if (reply && !same(s.speaker, recent.asker) && ACCEPT.test(plain)) {
        if (recent.pending) recent.pending = false;
        if (!recent.owners.length && recent.kind === 'addressee') recent.owners = me(s.speaker);
        if (recent.owners.includes(s.speaker)) { recent.confidence = Math.min(0.98, recent.confidence + 0.08); recent.settled = true; }
        if (due && !recent.due) recent.due = due;
        recent.evidence.push(evidence);
      }

      let found = false;
      const m = matchRule(plain, people);
      if (m) (() => {
        const clause = plain;
        const spot = findDue(clause, base);
        let owners = [], kind = m.kind;
        if (kind === 'speaker' || kind === 'offer') owners = me(s.speaker);
        else if (m.who) owners = names(m.who, s.speaker);
        else if (kind === 'addressee' || kind === 'suggest') {
          const called = vocative(s.text) ?? (flat[i - 1]?.turn === s.turn ? vocative(flat[i - 1].text) : null);
          if (called) owners = names(called, s.speaker);
          else if (others(s.speaker).length === 1) owners = others(s.speaker);
          else if (/\b(?:you all|you guys|everyone)\b/i.test(clause)) kind = 'group';
        }
        const request = kind !== 'speaker' && kind !== 'offer';
        let task = tidy(m.verb, m.rest, spot, base, {
          request: kind === 'addressee' || kind === 'open', speaker: s.speaker,
          other: others(s.speaker).length === 1 ? others(s.speaker)[0] : null,
        });
        if (/^\S+(?: (?:it|that|this|them|her|him|so|you|to|on|up|out|over|back|with|through|at|into|in|off|done|for|across))+$/i.test(task)) {
          // Only a pronoun to go on: fold it into the action just discussed.
          if (recent && s.turn - recent.last <= 2 && !(kind === 'open' && recent.owners.length) && (recent.owners.some((o) => owners.includes(o)) || (!owners.length && recent.kind !== 'group') || (!recent.owners.length && recent.kind !== 'group' && !same(s.speaker, recent.asker)))) {
            if (!recent.owners.length) recent.owners = owners;
            if (spot) recent.due = spot;
            recent.last = s.turn; recent.evidence.push(evidence); found = true;
            return;
          }
        }
        if (content(task).size < 1 || (task.split(' ').length < 2)) return;
        // A reply such as "Yep, I'll dig into it by Monday" restates the request.
        if (reply && recent.asker && !same(s.speaker, recent.asker) && owners.includes(s.speaker) && kind === 'speaker' && !/^(?:and|also|plus)\b/i.test(plain)) {
          if (recent.kind === 'suggest' && recent.owners.includes(s.speaker)) recent.cancelled = true;
          else if (recent.kind !== 'group' && (!recent.owners.length || recent.owners.includes(s.speaker)) && !recent.replied && /\b(?:it|that|them|this|those)\b/i.test(task.split(/ and /)[0]) && (recent.at === i - 1 || flat[recent.at].turn >= s.turn - 1)) {
            const extra = task.match(/^\S+(?: \S+){0,3}? (?:it|that|them|this|those) and ([a-z].*)$/)?.[1];
            if (extra) recent.task += ` and ${extra}`;
            recent.owners = me(s.speaker); recent.replied = true; recent.pending = false; recent.settled = true;
            if (spot) recent.due = spot;
            recent.last = s.turn; recent.evidence.push(evidence); found = true;
            return;
          }
        }
        const core = task;
        if (/^Get (?:that|this|those|these)\b|\b(?:it|them|her|him)\b|\b(?:those|these|one|some|some more)$|\b(?:at|of|about|with|on|for) (?:that|this|those|these)\b(?! \w)|\bat that when\b|\b(?:that|this)(?: (?:up|out|over|on))?$/i.test(task)) {
          const before = flat.slice(Math.max(0, i - 6), i).filter((p) => content(p.clause).size >= 2);
          const prev = before.findLast((p) => !/\b(?:it|that|this|them|one|him|her|they)\b/i.test(p.clause)) ?? before.at(-1);
          if (prev) task += ` (re: ${prev.clause.replace(/^(?:and|so|but|okay|then|well)\b,?\s*/i, '').replace(/^what about\s+/i, '').replace(/[.?!\s]+$/, '')})`;
        }
        add({
          task, core, owners, due: spot, kind, evidence: [evidence],
          confidence: Math.min(0.95, m.weight + (spot ? 0.05 : 0) - (kind === 'addressee' && !owners.length ? 0.15 : 0)),
          guess: request && !owners.length && kind === 'addressee' ? turns[s.turn - 1]?.speaker : null,
          asker: request ? s.speaker : null, last: s.turn, at: i,
          pending: kind === 'suggest' || (kind === 'offer' && !/\b(?:i can|let me|happy to)\b/i.test(clause)), settled: kind === 'speaker', open: kind === 'open',
        });
        found = true;
      })();

      if (!found && recent && due && s.turn - recent.last <= 3 && RESCHEDULE.test(plain) && plain.split(/\s+/).length <= 14) {
        recent.due = due;
        recent.evidence.push(evidence);
        recent.last = s.turn;
      }
      s.found = found;
    });

    // "You need to..." with no name: assume it answers whoever spoke before.
    for (const x of items) if (!x.owners.length && x.kind === 'addressee' && x.guess) { x.owners = [x.guess]; x.confidence = Math.min(x.confidence, 0.6); }
    const kept = items.filter((x) => !x.cancelled && !x.pending).map((x, n) => ({
      id: n + 1, task: x.task, owners: x.owners, due: x.due ? { text: x.due.text, date: x.due.date } : null,
      kind: x.kind, confidence: Math.round(x.confidence * 100) / 100, evidence: x.evidence,
    }));

    // Second opinion: sentences the model likes that no rule picked up.
    const used = new Set(kept.flatMap((x) => x.evidence.map((e) => `${e.turn}|${e.text}`)));
    const maybe = !model ? [] : flat.filter((s, i) => s.text !== flat[i - 1]?.text).map((s, i, all) => ({ s, p: modelScore(model, features(all, i, people)) }))
      .filter(({ s, p }) => p >= model.threshold && !used.has(`${s.turn}|${s.text}`) && content(s.text).size >= 3)
      .map(({ s, p }) => ({ speaker: s.speaker, text: s.text, time: s.time, turn: s.turn, ...s.source, score: Math.round(p * 100) / 100 }));

    return { items: kept, maybe, people: people.full, date: base, turns };
  }

  // ------------------------------------------------------------------- export

  const ownerText = (x) => x.owners.join(' and ') || 'No owner yet';
  const said = (e) => (e.speaker ? `${e.speaker}: ` : '') + e.text;
  const cell = (s) => { const t = /^[=+\-@\t]/.test(s) ? `'${s}` : s; return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
  function toCSV(items) {
    const rows = items.map((x) => [x.task, x.owners.join('; '), x.due?.date ?? '', x.due?.text ?? '', said(x.evidence[0])]);
    return [['Task', 'Owner', 'Due', 'Due as said', 'Said in the meeting'], ...rows].map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
  }
  function toMarkdown(items) {
    return items.map((x) => `- [ ] ${x.task} (${ownerText(x)}${x.due ? `, due ${x.due.date ?? x.due.text}` : ''})`).join('\n') + '\n';
  }

  // ------------------------------------------------------------------- scoring

  // Pair extracted items with hand labels by shared words, best pairs first.
  function score(items, gold) {
    const pairs = [];
    items.forEach((x, i) => gold.forEach((g, j) => {
      const o = overlap(`${x.task} ${x.evidence[0].text}`, g.task);
      if (o >= 0.5) pairs.push([o, i, j]);
    }));
    pairs.sort((a, b) => b[0] - a[0]);
    const usedI = new Set(), usedG = new Set(), matched = [];
    for (const [, i, j] of pairs) if (!usedI.has(i) && !usedG.has(j)) { usedI.add(i); usedG.add(j); matched.push([items[i], gold[j]]); }
    const same = (a, b) => [...a].sort().join('|') === [...b].sort().join('|');
    return {
      found: matched.length, extracted: items.length, labelled: gold.length,
      owner: matched.filter(([x, g]) => same(x.owners, g.owners)).length,
      due: matched.filter(([x, g]) => (x.due?.date ?? null) === g.due).length,
      missed: gold.filter((_, j) => !usedG.has(j)), extra: items.filter((_, i) => !usedI.has(i)), matched,
    };
  }

  globalThis.ActionItems = { parseTranscript, parseSegments, sentences, extract, matchRule, features, modelScore, tokens, toCSV, toMarkdown, score, overlap };
})();
