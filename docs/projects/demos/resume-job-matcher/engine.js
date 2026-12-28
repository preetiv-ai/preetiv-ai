// Resume to job description matching. No page code here, so it runs in the browser and in Node.
(function (root) {
  const { SKILLS, byName } = typeof module !== 'undefined' ? require('./skills.js') : root.Skills;

  // Cosine similarities at or below LOW count as unrelated, at or above HIGH as a full match.
  const CONFIG = { low: 0.15, high: 0.65, named: 0.7, strong: 0.65, partial: 0.4, field: 0.5, weights: { must: 1, duty: 0.6, nice: 0.35 } };

  // ---------- text to lines ----------
  function toLines(text) {
    return text.replace(/\r/g, '').replace(/\u00a0/g, ' ')
      // PDF text is cut at the page width: rejoin a line that carries on in lower case
      .replace(/([a-z,&])-?[ \t]*\n[ \t]*(?=[a-z][a-z]*[ ,])/g, '$1 ')
      .replace(/[\u2022\u25cf\u25aa\u25e6\u2023\u00b7\uf0b7]/g, '\n')
      // Pasted text often loses its line breaks: "costs.Managed", "Requirements:Strong"
      .replace(/([A-Za-z0-9)%]{2})([.;!?])(?=[A-Z][a-z]+[ ,])/g, '$1$2\n')
      .replace(/(^|[\n.)])\s*(Responsibilities|Qualifications|Requirements|Skills|Education|Experience|Benefits|Duties|Summary|Description)(?=[A-Z][a-z])/g, '$1\n$2:\n')
      .replace(/([a-z)]):(?=[A-Z][a-z])/g, '$1:\n')
      .replace(/(^|\n)[ \t]*((?:technical |key |core |preferred )?(?:skills|requirements|responsibilities|qualifications|education|experience|benefits|duties)|nice to have|preferred)[ \t]*:[ \t]+(?=\S)/gi, '$1$2:\n')
      .split(/\n| {3,}/).flatMap(splitSentences)
      .map((s) => s.replace(/^[\s\-–—*>|,;]+/, '').replace(/\s+/g, ' ').trim())
      .filter((s) => /[A-Za-z]{2}/.test(s));
  }
  function splitSentences(line) {
    const safe = line.replace(/\b(e\.g|i\.e|etc|inc|ltd|dr|mr|ms|mrs|vs|no|approx|st|sr|jr)\.(?=\s)/gi, '$1\u0001');
    return safe.split(/(?<=[a-z0-9)%\]][.!?])\s+(?=[A-Z])|;\s+/).map((s) => s.replace(/\u0001/g, '.'));
  }
  const isHeadingShape = (s) => s.length < 70 && s.split(' ').length <= 8 && !/[.!?,;]$/.test(s);

  // ---------- skills ----------
  function findSkills(text) {
    const hits = [];
    for (const s of SKILLS) for (const re of [s.loose, s.exact]) {
      if (!re) continue;
      re.lastIndex = 0;
      for (let m; (m = re.exec(text));) hits.push({ name: s.name, start: m.index, end: m.index + m[0].length });
    }
    // The longest name wins, so "SQL Server" does not also report "SQL".
    hits.sort((a, b) => (b.end - b.start) - (a.end - a.start));
    const kept = [];
    for (const h of hits) if (!kept.some((k) => h.start < k.end && k.start < h.end)) kept.push(h);
    const names = [...new Set(kept.sort((a, b) => a.start - b.start).map((h) => h.name))];
    // "AWS cloud services" asks for AWS; the general name adds nothing
    return names.filter((n) => n !== 'Cloud platforms' || !names.some((o) => byName.get(o).implies.includes(n)));
  }
  function withImplied(names) {
    const all = new Set(names);
    for (const n of all) for (const i of byName.get(n).implies) all.add(i);
    return all;
  }

  // ---------- job description ----------
  const JOB_HEADINGS = [
    ['skip', /^(about (us|the (company|team|employer))|more about|who we are|our (story|culture|values|company|benefits)|(what|why).*(we offer|join|in it for you|you.ll (get|love))|why (us|work)|(the )?(benefits|perks)|benefits|compensation|salary|pay|how to apply|apply|application|equal opportunit|diversity|eeo|disclaimer|location|schedule|work (location|schedule)|job type|physical (demands|requirements)|working conditions|company (overview|description))/i],
    ['nice', /(nice.to.have|preferred|desir(ed|able)|bonus|good to have|advantageous|would be (great|a plus)|pluses)/i],
    ['must', /(requirement|qualification|must.have|what you(.?ll| will| should)? (need|bring|have)|you (have|bring|are)|about you|who you are|skills|experience|education|what we.re looking for|we.re looking for|ideal candidate|competenc|knowledge|abilities|certification|licen[cs]e)/i],
    ['duty', /(responsibilit|duties|what you(.?ll| will) (do|be doing)|you will|the role|the job|day.to.day|key (tasks|accountabilities)|job (description|summary|purpose)|position (summary|overview)|role (summary|overview)|in this role|essential functions|scope of work|overview|about the (role|position|job))/i],
  ];
  const NOISE = /(equal opportunit|without regard to|regardless of (race|age|gender)|sexual orientation|protected veteran|reasonable accommodation|401\s?\(?k|dental|vision insurance|health insurance|paid (time|leave|holiday)|\bpto\b|parental leave|bonus (plan|scheme|structure)|base (salary|pay)|per (hour|annum)|salary range|\$\s?\d|https?:|www\.|@\w+\.|apply (now|today|online|via)|click|cover letter|resume to|submit your|recruit(er|ment agenc)|third part(y|ies) (cv|resume)|we (offer|provide|believe|are (a|an|the|proud|committed))|our (mission|company|culture|benefits)|founded in|headquarter|opportunit(?:y|ies) (?:for|to|you)|(?:more|other) open roles|volume of applica|culture fit|covid|was awarded|job description is not|not designed to cover|good as the people|our (?:colleagues|employees|communities)|other duties|additional responsibilities|background check|drug (test|screen)|e-verify|contract duration|job type|duration:|pay rate)/i;
  const CUE = /(experience|knowledge|proficien|familiar|understanding|ability to|able to|skill|degree|bachelor|master'?s|diploma|certif|licen[cs]|qualif|must|required|years?|background in|grasp|expertise|fluent|competen|demonstrated|proven|track record)/i;
  const NICE = /(\bnice to have|preferred\b|\bbonus\b|desirable|\ba plus\b|advantage(ous)?\b|\bideally\b|would be (great|good|a plus)|not (required|essential))/i;
  // Facts a resume rarely states either way. These are shown but never scored.
  const CHECK = /(right to work|work (visa|permit|authori[sz]ation)|authori[sz]ed to work|citizen|permanent resident|sponsorship|security clearance|willing(ness)? to (travel|relocate|work)|(ability|able) to (travel|relocate|lift|stand|sit|commute)|travel (up to|required)|on[- ]call|shift work|weekends?|overtime|must (live|reside|be located)|\blift(ing)? (up to )?\d|18 years|police (check|vetting)|driver.?s? licen[cs]e|own (vehicle|transport))/i;
  const TRAIT = /(team player|self[- ](starter|motivated)|passion|positive attitude|attention to detail|detail[- ]oriented|fast[- ]paced|communication skills|interpersonal|work (independently|under pressure)|adaptab|multi-?task|enthusias|can-do|organi[sz]ed|organi[sz]ational skills|problem[- ]solv)/i;

  const ACTION = /^(manage|lead|develop|design|build|create|maintain|support|provide|work|ensure|assist|perform|prepare|coordinate|deliver|drive|analy[sz]e|monitor|review|implement|collaborate|partner|conduct|identify|plan|oversee|write|test|deploy|define|document|participate|translate|own|report|process|troubleshoot|communicate|evaluate|establish|track|research|respond)s?\b/i;
  // Sentences about the employer rather than the work
  const CHATTER = /^(together|at [A-Z][\w ]{2,30},|by \w+ing|by sustain|visit|due to|as (?:we|they|the company)|you(?:'|’)?re ready|you will be a|the (organi[sz]ation|company|client|hiring)|they|it|its|we|our|i|if you|in addition|for over|more than|founded|join|come|thank|please|note)\b/i;

  function parseJob(text) {
    const lines = toLines(text);
    let kind = 'intro', sawHeading = false;
    const reqs = [], skipped = [], seen = new Set();
    for (const line of lines) {
      const head = line.replace(/:$/, '');
      if (isHeadingShape(line) && (line.endsWith(':') || !CUE_VERB.test(line))) {
        const hit = JOB_HEADINGS.find(([, re]) => re.test(head));
        const looksLikeHeading = line.endsWith(':') || (head.split(' ').length <= 5 && !findSkills(head).length && !/\d/.test(head));
        if (hit && looksLikeHeading) { kind = hit[0]; sawHeading = true; continue; }
        if (line.endsWith(':')) continue;
      }
      const words = line.split(' ').length;
      if (kind === 'intro' && isHeadingShape(line) && !CUE.test(line) && !ACTION.test(line)) { skipped.push(line); continue; } // job title, place
      const skills = findSkills(line);
      if (words < 3 && !skills.length) continue;
      if (kind === 'skip' || NOISE.test(line)) { skipped.push(line); continue; }
      const cue = CUE.test(line);
      if (kind === 'intro' && !cue && !skills.length && !ACTION.test(line)) { skipped.push(line); continue; }
      if (!cue && (CHATTER.test(line) || (kind === 'intro' && !ACTION.test(line) && /\b(we|our|us)\b/i.test(line)))) { skipped.push(line); continue; }
      const key = line.toLowerCase().replace(/\W+/g, '');
      if (seen.has(key)) continue;
      seen.add(key);
      let importance = kind === 'duty' ? 'duty' : kind === 'nice' ? 'nice' : 'must';
      if (kind === 'intro' && !/(must|required|years?|degree|experience|knowledge|proficien|familiar|certif)/i.test(line)) importance = 'duty';
      if (NICE.test(line)) importance = 'nice';
      reqs.push({
        text: line, importance, skills, trait: TRAIT.test(line) && !skills.length,
        check: CHECK.test(line) && !skills.length && words < 30,
        anyOf: isAnyOf(line, skills), years: yearsAsked(line), degree: degreeAsked(line),
      });
    }
    return { requirements: reqs, skipped, sawHeading };
  }
  // Headings are noun phrases; a line that starts with one of these is a requirement.
  const CUE_VERB = /^(must|proven|strong|excellent|solid|good|great|current|previous|prior|relevant experience (in|with)|experienced? (?!required|needed|and (skills|qualif|education)|level|&)\w|knowledge (of|in)|skills in|skilled|ability|able|proficien|familiar|understanding|at least|minimum|an? |bachelor|master|degree|diploma|certificate in|\d)/i;
  const isAnyOf = (line, skills) => skills.length > 1 &&
    (/\b(such as|e\.g|like|one or more|at least one|similar|equivalent|any of|including but not limited)\b/i.test(line) || (/\bor\b/i.test(line) && !/\band\b/i.test(line)));
  const WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
  function yearsAsked(line) {
    const m = line.match(/\b(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten)\s*(?:\(\d+\)\s*)?(?:\+|plus|or more)?\s*(?:(?:-|–|to)\s*\d{1,2}\s*\+?\s*)?(?:years?|yrs?)\b(?!\s*(?:old|of age))/i);
    if (!m) return null;
    const n = WORDS[m[1].toLowerCase()] || Number(m[1]);
    return n > 0 && n <= 20 ? n : null;
  }
  const DEGREES = [
    [4, 'a doctorate', /\b(ph\.?d|doctorate|doctoral)\b/i],
    [3, "a master's degree", /\b(master['’]?s? (?:degree|of|in)\b|master['’]s\b|m\.?sc|mba|m\.eng|postgraduate)\b/i],
    [2, "a bachelor's degree", /(\bbachelor|\bb\.?sc\b|\bb\.?tech\b|\bbs\b(?=[ /,]*(?:degree|in|or|ms))|\bb\.?com\b|\bundergraduate degree|\buniversity degree|\btertiary qualification|\bcollege degree|\bdegree (?:in|or)\b|\b4[- ]year degree)/i],
    [1, 'a diploma or associate degree', /\b(associate(?:'|’)?s? (?:degree|of)|diploma(?! or ged)|technical degree)\b/i],
  ];
  function degreeAsked(line) { // the lowest level that would satisfy the line
    const levels = DEGREES.filter(([, , re]) => re.test(line)).map(([n]) => n);
    if (levels.length > 1 && levels.includes(2) && !/bachelor|b\.?sc|b\.?com|undergraduate/i.test(line)) levels.splice(levels.indexOf(2), 1); // "degree in" after "master's"
    if (!levels.length) return null;
    return { level: Math.min(...levels), orExperience: /(equivalent|or (?:relevant |related |work )?experience|in lieu)/i.test(line) };
  }

  // ---------- resume ----------
  const RESUME_HEADINGS = [
    ['education', /^(education|academic|qualifications?|training( and .*)?$|certifications?|courses|licen[cs]es)/i],
    ['skills', /^(technical |key |core |professional |relevant |it )*(skills|competenc|technologies|tools|areas? of expertise|highlights|tech stack)/i],
    ['experience', /^(work |professional |employment |relevant |career )*(experience|history|employment|background)( and .*|:|s)?$|^(personal |side |key )?projects?:?$/i],
    ['summary', /^(professional |career |executive )*(summary|profile|objective|about( me)?|overview)/i],
    ['skip', /^(references?|referees|hobbies|interests)/i],
  ];
  function parseResume(text, now = new Date()) {
    // Heading glued to its text, as in "SummaryHighly motivated" or "ExperienceHoneywell"
    text = text.replace(/(^|\n)\s*(Summary|Skills|Education|Experience|Professional Summary|Work History|Certifications|Highlights|Accomplishments)(?=[A-Z0-9])/g, '$1$2\n');
    let section = 'summary';
    const lines = [], seen = new Set();
    for (const line of toLines(text)) {
      if (isHeadingShape(line) && line.split(' ').length <= 4) {
        const hit = !findSkills(line).length && RESUME_HEADINGS.find(([, re]) => re.test(line.replace(/:$/, '')));
        if (hit) { section = hit[0]; continue; }
      }
      if (section === 'skip' || /^\S+@\S+$|^\+?[\d\s()-]{7,}$/.test(line)) continue;
      const key = line.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      lines.push({ text: line, section, skills: findSkills(line) });
    }
    return { lines, years: yearsWorked(lines, text, now), degree: degreeHeld(lines) };
  }
  const MONTHS = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
  function yearsWorked(lines, text, now) {
    const body = lines.filter((l) => l.section !== 'education').map((l) => l.text).join('\n');
    const point = '(?:(\\d{1,2})[/.]|([A-Za-z]{3,9})\\.?,? ?)?((?:19|20)\\d{2})';
    const re = new RegExp(point + '\\s*(?:-|–|—|to|until)\\s*(?:' + point + '|(current|present|now|today))', 'gi');
    const month = (num, name, fallback) => {
      if (num) return Math.min(12, Number(num) || 1) - 1;
      const i = name ? MONTHS.indexOf(name.slice(0, 3).toLowerCase()) : -1;
      return i >= 0 ? i : fallback;
    };
    const today = now.getFullYear() + now.getMonth() / 12;
    const spans = [];
    for (const m of body.matchAll(re)) {
      const start = Number(m[3]) + month(m[1], m[2], 0) / 12;
      const end = m[7] ? today : Number(m[6]) + (month(m[4], m[5], 0) + (m[4] || m[5] ? 1 : 0)) / 12;
      if (end > start && end - start < 50 && start <= today) spans.push([start, Math.min(end, today)]);
    }
    spans.sort((a, b) => a[0] - b[0]);
    let total = 0, reach = -Infinity; // overlapping jobs count once
    for (const [s, e] of spans) { total += Math.max(0, e - Math.max(s, reach)); reach = Math.max(reach, e); }
    const said = [...text.matchAll(/\b(\d{1,2})\s*\+?\s*(?:years?|yrs?)\b/gi)].map((m) => Number(m[1])).filter((n) => n <= 45);
    const stated = Math.max(0, ...said);
    if (!total && !stated) return null;
    return total >= stated ? { value: total, from: 'dates' } : { value: stated, from: 'statement' };
  }
  function degreeHeld(lines) {
    let best = null;
    for (let i = 0; i < lines.length; i++) for (const [level, label, re] of DEGREES)
      if (lines[i].section === 'education' || level !== 1) if (re.test(lines[i].text) && (!best || level > best.level)) best = { level, label, line: i };
    return best;
  }

  // ---------- matching ----------
  const dot = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
  const clamp = (x) => Math.max(0, Math.min(1, x));
  const STOP = new Set('a an and the of in to for with on or at by as is are be will you your our we their this that from have has using use used strong excellent proven ability able experience experienced knowledge skills skill work working must required including such other etc years year good plus team'.split(' '));
  const stem = (w) => w.replace(/(ations?|ing|ments?|ers?|ed|es|s|e)$/, '');
  const terms = (s) => new Set((s.toLowerCase().match(/[a-z][a-z+#.]{2,}/g) || []).filter((w) => !STOP.has(w)).map(stem));
  function overlap(req, line) { // share of the requirement's words found in the line
    const a = terms(req), b = terms(line);
    if (!a.size) return 0;
    let n = 0; for (const t of a) if (b.has(t)) n++;
    return n / a.size;
  }

  function similarityTable(job, resume, vectors) {
    return job.requirements.map((r, i) => resume.lines.map((l, j) => vectors
      ? clamp((dot(vectors.job[i], vectors.resume[j]) - CONFIG.low) / (CONFIG.high - CONFIG.low))
      : clamp(overlap(r.text, l.text) * 1.5)));
  }

  const NAMES_FIELD = /(degree|bachelor|master|diploma|ph\.?d|b\.?sc?)\b[^.]{0,25}\b(in|of)\b/i;
  function scoreRequirement(r, sims, resume, dropped) {
    let best = -1, close = 0;
    const has = new Map(); // skill -> { line, shown } ; shown = in use in a job, not only listed
    resume.lines.forEach((l, j) => {
      if (j === dropped) return;
      if (sims[j] > close) { close = sims[j]; best = j; }
      if (r.skills.length) for (const s of withImplied(l.skills)) {
        const shown = l.section !== 'skills', old = has.get(s);
        if (!old || (shown && !old.shown) || (shown === old.shown && sims[j] > sims[old.line])) has.set(s, { line: j, shown });
      }
    });
    const out = { closeness: close, evidence: best, met: [], missing: [], related: [], notes: [] };
    let score = close;
    if (r.skills.length) {
      let credit = 0, top = 0;
      for (const s of r.skills) {
        const hit = has.get(s);
        let c = 0;
        if (hit) { out.met.push({ skill: s, ...hit }); c = hit.shown ? 1 : 0.85; }
        else {
          const fam = byName.get(s).family;
          const rel = fam && [...has.keys()].find((k) => byName.get(k).family === fam);
          if (rel) { out.related.push({ skill: s, has: rel, line: has.get(rel).line }); c = 0.4; } else out.missing.push(s);
        }
        credit += c; top = Math.max(top, c);
      }
      const coverage = r.anyOf ? top : credit / r.skills.length;
      if (r.anyOf && top >= 0.85) out.missing = [];
      score = CONFIG.named * coverage + (1 - CONFIG.named) * close;
      if (out.missing.length) score = Math.min(score, CONFIG.strong - 0.01); // a named skill is absent, so never "covered"
      const proof = out.met.slice().sort((a, b) => sims[b.line] - sims[a.line])[0] || out.related[0];
      if (proof && (best < 0 || !out.met.some((m) => m.line === best))) out.evidence = proof.line;
    }
    if (r.degree) {
      const held = resume.degree && resume.degree.line !== dropped ? resume.degree : null;
      if (held && held.level >= r.degree.level) {
        const sameField = sims[held.line] >= CONFIG.field || !NAMES_FIELD.test(r.text);
        score = sameField ? Math.max(score, 0.9) : 0.55; out.evidence = held.line;
        out.notes.push(sameField ? `Resume shows ${held.label}.` : `Resume shows ${held.label}, but the subject looks different from what the job asks for.`);
      }
      else if (r.degree.orExperience) out.notes.push('No matching degree found, but the job accepts equivalent experience.');
      else { score = Math.min(score, 0.35); out.notes.push(held ? `Resume shows ${held.label}, which is below what the job asks for.` : 'No matching degree found on the resume.'); }
    }
    if (r.years) {
      const y = resume.years;
      if (!y) out.notes.push(`Asks for ${r.years}+ years. No work dates were found to check this.`);
      else {
        const v = Math.round(y.value * 10) / 10;
        const src = y.from === 'dates' ? `Work dates add up to about ${v} years` : `The resume says ${v} years`;
        if (y.value + 0.25 >= r.years) out.notes.push(`Asks for ${r.years}+ years. ${src} in total, across all jobs.`);
        else { score *= Math.max(0.5, y.value / r.years); out.notes.push(`Asks for ${r.years}+ years. ${src}.`); }
      }
    }
    out.score = clamp(score);
    out.status = r.check ? 'check' : out.score >= CONFIG.strong ? 'strong' : out.score >= CONFIG.partial ? 'partial' : 'gap';
    if (out.status === 'gap' && close < 0.15 && !out.met.length && !r.degree) out.evidence = -1;
    return out;
  }

  const weightOf = (r) => r.check || r.off ? 0 : CONFIG.weights[r.importance] * (r.trait ? 0.4 : 1);
  function total(reqs, results) {
    let w = 0, s = 0;
    reqs.forEach((r, i) => { const k = weightOf(r); w += k; s += k * results[i].score; });
    return w ? s / w : null;
  }

  // vectors: { job: [unit vector per requirement], resume: [unit vector per line] }, or null for word overlap only
  function match(job, resume, vectors, valueLines = true) {
    const sims = similarityTable(job, resume, vectors);
    const run = (dropped) => job.requirements.map((r, i) => scoreRequirement(r, sims[i], resume, dropped));
    const results = run(-1);
    const score = total(job.requirements, results);
    if (!valueLines) return { score, results, semantic: !!vectors };
    // Leave one resume line out and score again: the drop is what that line is worth.
    const cited = new Set(results.flatMap((r) => [r.evidence, ...r.met.map((m) => m.line)]).filter((j) => j >= 0));
    const lineValue = [...cited].map((j) => ({ line: j, drop: score - total(job.requirements, run(j)) }))
      .filter((x) => x.drop > 0.001).sort((a, b) => b.drop - a.drop);
    return { score, results, lineValue, semantic: !!vectors };
  }

  async function matchTexts(jobText, resumeText, embed, now) {
    const job = parseJob(jobText), resume = parseResume(resumeText, now);
    let vectors = null;
    if (embed && job.requirements.length && resume.lines.length) {
      const all = await embed([...job.requirements.map((r) => r.text), ...resume.lines.map((l) => l.text)]);
      vectors = { job: all.slice(0, job.requirements.length), resume: all.slice(job.requirements.length) };
    }
    return { job, resume, ...match(job, resume, vectors) };
  }

  const api = { CONFIG, toLines, findSkills, withImplied, parseJob, parseResume, match, matchTexts, weightOf, overlap, terms, dot };
  if (typeof module !== 'undefined') module.exports = api; else root.Matcher = api;
})(typeof self !== 'undefined' ? self : this);
