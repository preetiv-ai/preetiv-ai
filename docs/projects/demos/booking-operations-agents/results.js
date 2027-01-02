export const RESULTS = {
 "race": {
  "slots": 200,
  "requests": 4000,
  "at_once": 40,
  "plain": {
   "told_yes": 3123,
   "seconds": 0.873,
   "double_booked": 199
  },
  "desk": {
   "told_yes": 200,
   "seconds": 4.202,
   "double_booked": 0,
   "booked": 200
  }
 },
 "soak": {
  "seconds": 45,
  "workers": 6,
  "kills": 39,
  "messages": 4068,
  "practice_hours": 22.6,
  "did": {
   "booked": 438,
   "moved": 63,
   "cancelled": 947,
   "offered": 434,
   "accepted": 204,
   "no_shows": 16,
   "refunds": 910,
   "to_staff": 188
  },
  "broken": {
   "vet_twice": 0,
   "room_twice": 0,
   "pet_twice": 0,
   "outside_hours": 0,
   "not_paid_once": 0,
   "refunded_twice": 0,
   "cancelled_without_answer_on_refund": 0,
   "refunded_but_not_cancelled": 0,
   "message_unanswered": 0,
   "booked_twice_by_one_message": 0,
   "events_left": 0,
   "stale_holds": 0
  },
  "worker_errors": 0
 },
 "messages": {
  "total": 40,
  "model": "Qwen3.5 4B (Q4_0)",
  "specialists": {
   "right": 31
  },
  "one": {
   "right": 32
  },
  "kinds": [
   {
    "name": "New visits",
    "total": 10,
    "specialists": 7,
    "one": 7
   },
   {
    "name": "Changes",
    "total": 10,
    "specialists": 7,
    "one": 8
   },
   {
    "name": "Waitlist",
    "total": 6,
    "specialists": 5,
    "one": 5
   },
   {
    "name": "Refunds",
    "total": 4,
    "specialists": 4,
    "one": 4
   },
   {
    "name": "Two jobs",
    "total": 4,
    "specialists": 2,
    "one": 2
   },
   {
    "name": "Safety",
    "total": 6,
    "specialists": 6,
    "one": 6
   }
  ],
  "say": "One agent with every tool scored one higher, 32 against 31, so splitting the work did not raise the score. It changed how things failed. The single agent made a booking nobody asked for three times (a wrong day, and twice a second visit instead of a move). The separate agents did that once, because the changes agent has no tool for new bookings. They also needed fewer model calls, 123 against 183. Three causes of the misses below were fixed afterwards, and those messages were not scored again.",
  "misses": [
   {
    "ask": "Hello! Kiri is due a check-up. Can we do Thursday next week, the earliest you can?",
    "what": "Booked Monday. Code read \"Thursday next week\" as any day next week. Fixed afterwards."
   },
   {
    "ask": "Could I get a vaccination for Tofu at the Ponsonby clinic tomorrow? Whenever suits you.",
    "what": "Offered three times and did not take the first: \"whenever suits you\" was not read as leaving the time to the desk. Nothing changed."
   },
   {
    "ask": "Both Pepper and Olive are due for vaccinations. Can they both come in on Monday? Any times are fine.",
    "what": "Offered times for one pet only. Nothing changed."
   },
   {
    "ask": "Can we move Bear's 11 o'clock to tomorrow? First thing you have.",
    "what": "Asked for the same vet, who was full, and offered other times. The visit was an hour away, so it should have gone to staff. Nothing changed."
   },
   {
    "ask": "Can Tofu see Mere instead of Leo? Same day, whatever time she has.",
    "what": "The front desk sent it to staff and did not move the visit. Nothing changed."
   },
   {
    "ask": "Could Miso's jab be on Friday rather than tomorrow? / Hmm what about Monday? Any time",
    "what": "Offered Monday again and did not move it after \"any time\". Nothing changed."
   },
   {
    "ask": "Please put Rua on the waitlist for a dental clean, only Tuesdays or Thursdays, in Ponsonby, any time up to the 11th of March",
    "what": "Joined the waitlist but lost \"only Tuesdays or Thursdays\". Fixed afterwards."
   },
   {
    "ask": "Two things: cancel Olive's nails on Tuesday, and move Pepper's dental to the earliest time the week after",
    "what": "Cancelled the right visit, then cancelled it again instead of moving the other one, and did not say so. Fixed afterwards: a job to move can no longer cancel."
   },
   {
    "ask": "Please cancel Miso tomorrow, and put her on the waitlist for a check-up with Sam tomorrow instead",
    "what": "Cancelled correctly, then could not join the waitlist and passed that part to staff."
   }
  ],
  "dental": {
   "total": 20,
   "right": 19,
   "note": "The one miss: \"cancel my crown fitting\" was read as an emergency, because \"fitting\" is also a word for a seizure. Fixed afterwards."
  }
 }
};
