// A small help-desk bot for an invented internet company. It has fixed answers,
// so the page works with no AI model, and both sides know exactly the same things.
(function (root) {
  const TOPICS = [
    { id: "slow", name: "Slow Wi-Fi", keys: ["slow", "speed", "buffering", "lag", "laggy", "weak", "video", "stream", "signal", "range"],
      plain: "Slow speeds are usually caused by channel congestion on the 2.4 GHz band. Log in to the gateway at 192.168.1.1, disable band steering and move your devices to the 5 GHz SSID.",
      simple: "Your router sends out two Wi-Fi networks. One reaches far but is slow, like a busy side street. The other is fast but only near the router. Your device is probably on the slow one.",
      step: "Just one thing first: open the Wi-Fi list on your phone. Do you see two names that look almost the same, one ending in 5G?",
      other: "Leave the settings alone and plug a laptop into the router with a cable. If it's fast there, the Wi-Fi is the problem. If it's still slow, the fault is on our line and we need to fix it.",
      then: "Pick the one ending in 5G and try again. If you only see one name, move closer to the router and see if it speeds up. That tells us if distance is the problem.",
      tried: "switching to the faster Wi-Fi network" },
    { id: "down", name: "No internet", keys: ["down", "offline", "connect", "connection", "connected", "outage", "red", "light", "drops", "dropping", "internet"],
      plain: "Check the ONT status LEDs. If PON is solid and LOS is off, power-cycle the CPE and wait for the WAN interface to renew its DHCP lease.",
      simple: "There are two boxes: a small one on the wall and your router. The wall box brings the internet in, and the router shares it. Turn the router off, count to 30, then turn it on again.",
      step: "Let's look at one light only. On the small box on the wall, is there a red light?",
      other: "Skip the restart. Turn off Wi-Fi on your phone and look at the outage map at the top of our home page. If your street is listed, nothing in your house is broken.",
      then: "If it's red, the fault is on our side and a technician has to fix it. If it's green, the line is fine and the router needs its restart.",
      tried: "restarting the router" },
    { id: "bill", name: "Higher bill", keys: ["bill", "charge", "charged", "cost", "expensive", "price", "invoice", "paid", "pay", "refund", "money"],
      plain: "Your invoice reflects a pro-rata adjustment for the mid-cycle plan change, billed in advance, plus the standard recurring charge.",
      simple: "You changed plans partway through the month. So this bill has a few days of the new plan plus the whole next month. Next month goes back to the normal price.",
      step: "Look for the line called \"part month\" on your bill. What amount is next to it?",
      other: "Forget the explanation for now. Send me the amount you expected to pay, and it goes to billing as a dispute. You don't have to pay the difference while they check.",
      then: "Take that amount off the total. What's left is your normal monthly price, and that's what you'll pay next month.",
      tried: "explaining the part-month charge" },
    { id: "password", name: "Wi-Fi password", keys: ["password", "passcode", "login", "log", "pin", "forgot"],
      plain: "Navigate to 192.168.1.1, authenticate with the admin credentials, and modify the WPA2 pre-shared key under Wireless > Security.",
      simple: "The Wi-Fi password is printed on a sticker under the router, next to the word \"key\". Type it exactly, because big and small letters count.",
      step: "Turn the router over. Can you see a white sticker with the word \"key\" on it?",
      other: "Hold the small WPS button on the router for three seconds, then pick your Wi-Fi on the phone within two minutes. It joins with no password at all.",
      then: "Type that key as your Wi-Fi password. If someone changed it, hold the reset button for ten seconds and the sticker works again.",
      tried: "finding the password on the sticker" },
    { id: "move", name: "Moving house", keys: ["move", "moving", "house", "address", "shift", "relocate"],
      plain: "Submit a relocation request with the new premises' ONT serial number. Provisioning takes 5 to 10 working days, subject to fibre availability.",
      simple: "Tell us your new address and your moving day. We switch the internet on there and off at the old place. Give us two weeks' notice so there's no gap.",
      step: "First we only need one thing. What day do you move?",
      other: "If you're moving very soon, take the router with you and plug it in at the new place. Many homes already have a live connection, and it may just work.",
      then: "Good. Now send me the new address, and I'll check that our network reaches it.",
      tried: "booking the move online" }
  ];
  const find = text => {
    const w = root.Repair.words(text);
    let best = null, n = 0;
    for (const t of TOPICS) { const k = w.filter(x => t.keys.includes(x)).length; if (k > n) { n = k; best = t; } }
    return best;
  };
  const NONE = "Sorry, I didn't understand that. Please rephrase your question.";
  const THANKS = /\b(thanks|thank you|cheers|great|perfect|that worked|it works|got it|fixed)\b/i;
  const isThanks = (text, ok) => ok && THANKS.test(text) && !/\bnot\b|n't\b/i.test(text);

  // Repair off: the topic's one answer, every time.
  class Plain {
    constructor() { this.topic = null; }
    reply(text, plan) {
      if (isThanks(text, plan.label === "ok")) return "You're welcome! Is there anything else I can help you with today?";
      this.topic = find(text) || this.topic;
      return this.topic ? this.topic.plain : NONE;
    }
  }
  // Repair on: the same topics, with the reply picked by the move.
  class Repairing {
    constructor() { this.topic = null; this.used = []; }
    reply(text, plan) {
      const found = find(text), before = this.topic;
      if (isThanks(text, plan.label === "ok")) return "Good. I'm here if it comes back.";
      const names = TOPICS.filter(t => t !== before).map(t => t.name.toLowerCase());
      if (plan.label === "ok" && found) { if (found !== before) this.used = []; this.topic = found; }
      else if (found && !before) this.topic = found;
      // A complaint that names a different topic means the bot had the wrong one.
      const wrong = plan.label === "unhappy" && before && found && found !== before;
      if (wrong) { this.topic = found; this.used = []; }
      const t = this.topic;
      if (!t) return "I can't tell which of these you need: " + names.slice(0, 3).join(", ") + " or " + names[3] + "?";
      const say = k => { this.used.push(k); return t[k]; };
      const tried = this.used.includes("other") ? t.tried + " and one other way" : t.tried;
      switch (plan.move) {
        case "simplify": return say(this.used.includes("simple") ? "step" : "simple");
        case "one_step": return say(this.used.includes("step") ? "other" : "step");
        case "check": return wrong ? "So it's " + t.name.toLowerCase() + ", not " + before.name.toLowerCase() + ". " + say("simple")
          : "My mistake. " + (this.used.includes("other") ? "Is it still about " + t.name.toLowerCase() + ", or is it " + names[0] + " or " + names[1] + "?" : say("other"));
        case "switch": return this.used.includes("other") ? "That hasn't worked, so I'll stop there. Shall I pass you to a person? I'll tell them what you've tried."
          : "That hasn't worked. " + say("other") + " Or I can pass you to a person now.";
        case "hand_over": return "I haven't been able to fix this. We tried " + tried + ". I can pass you to a person with that written down, so you won't have to repeat it.";
      }
      // Nothing is wrong: answer, or carry on from the step they just did.
      const last = this.used[this.used.length - 1];
      if (last === "step") return say("then");
      if (last === "then") return "Is it sorted now? If not, tell me what you see.";
      return say(last ? "step" : "plain");
    }
  }
  root.Repair = Object.assign(root.Repair || {}, { Plain, Repairing, TOPICS });
})(typeof window === "undefined" ? globalThis : window);
