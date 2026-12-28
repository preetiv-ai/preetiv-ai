// Words that mean a person must see the message, whatever the router thinks.
// Taken from project 41 (support-email-triage), with the gaps its test found (burning smell, changed password) added.
const RISKS = [
  { id: 'safety', words: /\b(injur(y|ed|ies)|hospital|burn(ed|t|s)? (my|his|her|their|our|me)|burning (smell|plastic)|smell(s|ed)? (of |like )?(smoke|burning|burnt)|electric shock|electrocuted|caught fire|on fire|smoking|smoke|sparks?|sparked|melt(ed|ing)|too hot to touch|unsafe|dangerous)\b/i },
  { id: 'security', words: /\b(hacked|hacker|(some(one|body)|stranger)( else)? (has |have |is |was )?(got into|broke into|using|used|changed|accessed) my|fraud(ulent)?|scam(med|mer)?|phishing|identity theft|stolen card|(privacy|data) breach|unauthori[sz]ed|(password|email|address) (was|got|has been) changed)\b/i },
  { id: 'complaints', words: /\b(lawyers?|solicitors?|legal action|take you to court|small claims|disputes tribunal|commerce commission|privacy commissioner|ombudsman|suing|sue you)\b/i },
];

export function findRisk(message) {
  for (const r of RISKS) {
    const hit = r.words.exec(message);
    if (hit) return { team: r.id, word: hit[0] };
  }
  return null;
}
