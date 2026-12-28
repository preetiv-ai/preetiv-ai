// The same rules as repair/policy.py. tests/ checks that both agree.
(function (root) {
  const MOVES = {
    "answer": "",
    "simplify": "The user did not follow your last reply. Explain the same thing again in plain everyday words, in at most four short sentences. Start with the one idea that matters most. Use one concrete example. Use no term you do not explain. Do not apologise.",
    "one_step": "The user is still lost after a simpler explanation. Give only the first small step, or the single missing idea, in one or two sentences. Then ask one question that shows whether it made sense. Do not repeat your earlier explanation.",
    "check": "Your last reply was wrong, incomplete, or missed the point. In one short sentence, say what you now think they need, using their own details. Then give the corrected answer. If you cannot tell what they need, offer two or three short options to pick from instead. Apologise at most once, in three words or fewer.",
    "switch": "The user is losing patience with your replies. Do not repeat or reword anything you already suggested. Say in a few words that it has not worked, then give one different approach in at most three sentences. Be calm and direct, with no cheerful phrases and no long apology.{person}",
    "hand_over": "You have failed several times in a row. Stop trying to solve it. Say plainly that you have not been able to fix this. List in one line what was tried, so they do not have to repeat it.{person} Three sentences at most."
  };
  const PERSON = " Offer to pass them to {who}, with a summary.", NO_PERSON = " Say what kind of help would be better than you.";
  const HEAT = /\b(useless|stupid|ridiculous|terrible|horrible|awful|worst|rubbish|idiot|dumb|damn|hell|wtf|ffs|fuck\w*|shit\w*|crap|sick of|fed up|waste of time|wasting my time|come on|how many times|already (told|said|tried|asked)|(told|asked) you)\b|[!?]{3,}/i;
  function heated(text) {
    const letters = [...text].filter(c => /\p{L}/u.test(c));
    const up = letters.filter(c => c !== c.toLowerCase()).length;
    return letters.length > 8 && up / letters.length > .8 || HEAT.test(text);
  }
  class Policy {
    constructor(person = "a person") { this.person = person; this.reset(); }
    reset() { this.streak = 0; this.last = "answer"; this.said = []; }
    next(text, signal) {
      let label = signal.label; const reasons = [];
      const again = Math.max(0, ...this.said.slice(-3).map(s => root.Repair.overlap(text, s)));
      if (again >= .8 && text.split(/\s+/).filter(Boolean).length >= 3) {
        reasons.push("asked the same thing again");
        if (label === "ok") label = "unhappy";
      }
      const hot = heated(text);
      if (hot && label === "ok" && this.streak) label = "unhappy";
      this.said.push(text);
      if (label === "ok") {
        const recovered = this.streak > 0;
        this.streak = 0; this.last = "answer";
        return { move: "answer", label, streak: 0, recovered, reasons: [], instruction: "" };
      }
      this.streak++;
      if (hot) reasons.push("sounds angry");
      if (this.streak > 1) reasons.push(this.streak + " problems in a row");
      let move;
      if (this.streak >= 4 || this.streak === 3 && (label === "unhappy" || hot)) move = "hand_over";
      else if (label === "lost" && !hot) move = this.streak === 1 ? "simplify" : "one_step";
      else move = hot || this.streak > 1 ? "switch" : "check";
      this.last = move;
      const who = this.person ? PERSON.replace("{who}", this.person) : NO_PERSON;
      return { move, label, streak: this.streak, recovered: false, reasons,
        instruction: MOVES[move].replace("{person}", who) };
    }
  }
  root.Repair = Object.assign(root.Repair || {}, { Policy, MOVES });
})(typeof window === "undefined" ? globalThis : window);
