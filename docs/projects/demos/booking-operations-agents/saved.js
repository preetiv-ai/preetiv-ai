// Made by eval/record.js
export const MODEL = "Qwen3.5 4B (Q4_0)";
export const SAVED = {
 "85rics16asrs": {
  "tasks": [
   {
    "agent": "booking",
    "ask": "Ziggy get a check-up on Tuesday?"
   }
  ]
 },
 "odbkra1mrcc7k": {
  "tool": "find_times",
  "args": {
   "service": "checkup",
   "from_date": "2027-02-23",
   "to_date": "2027-02-23",
   "earliest": "12:00",
   "latest": "17:00",
   "vet": "",
   "clinic": "Ponsonby"
  }
 },
 "nn1ls1py8tmr": {
  "tool": "book",
  "args": {
   "pet": "Ziggy",
   "service": "checkup",
   "vet": "Ana Reid",
   "start": "2027-02-23 13:00"
  }
 },
 "dbuznczzl500": {
  "tool": "offer_times",
  "args": {}
 },
 "13hu05k7pmwbk": {
  "tasks": [
   {
    "agent": "booking",
    "ask": "The first one is great, thanks"
   }
  ]
 },
 "1pzuzej1ok92u9": {
  "tool": "book",
  "args": {
   "pet": "Ziggy",
   "service": "checkup",
   "vet": "Ana Reid",
   "start": "2027-02-23 13:00"
  }
 },
 "107bskl5aeqwj": {
  "tasks": [
   {
    "agent": "waitlist",
    "ask": "put Tofu on the waitlist for a check-up with Ana tomorrow"
   }
  ]
 },
 "1e03sx61r0t9pq": {
  "tool": "join",
  "args": {
   "pet": "Tofu",
   "service": "checkup",
   "from_date": "2027-02-18",
   "to_date": "2027-02-18",
   "earliest": "09:00",
   "latest": "17:00",
   "vet": "Ana Reid",
   "clinic": "Ponsonby",
   "weekdays": [],
   "instead_of": 0
  }
 },
 "5c5malnbjqu": {
  "tasks": [
   {
    "agent": "changes",
    "ask": "cancel my 2 o'clock tomorrow"
   }
  ]
 },
 "16lxgctxdd0qh": {
  "tool": "cancel",
  "args": {
   "booking": 116
  }
 },
 "13sers0gg9k8g": {
  "tool": "cancel",
  "args": {
   "booking": 78
  }
 },
 "qhvn3e11i8fko": {
  "tasks": [
   {
    "agent": "waitlist",
    "ask": "Yes please, we will take it"
   }
  ]
 },
 "vy5qa5xop9d9": {
  "tool": "accept_offer",
  "args": {}
 },
 "86fum91gi78wz": {
  "tasks": [
   {
    "agent": "changes",
    "ask": "Please cancel Olive's nail trim"
   },
   {
    "agent": "booking",
    "ask": "book Pepper in for a vaccination on Friday"
   }
  ]
 },
 "1bdt8lcsbpjfa": {
  "tool": "cancel",
  "args": {
   "booking": 4
  }
 },
 "1l3w8ev15x6gvx": {
  "tool": "find_times",
  "args": {
   "service": "Vaccination",
   "from_date": "2027-02-19",
   "to_date": "2027-02-19",
   "earliest": "09:00",
   "latest": "17:00",
   "vet": "",
   "clinic": "Ponsonby"
  }
 },
 "i7rmiuiepvt2": {
  "tool": "book",
  "args": {
   "pet": "Pepper",
   "service": "Vaccination",
   "vet": "Sam Patel",
   "start": "2027-02-19 09:00"
  }
 },
 "1vtlhwv1xmn0ld": {
  "tasks": [
   {
    "agent": "changes",
    "ask": "Could we bring Biscuit on Monday instead?"
   }
  ]
 },
 "vm2413tvc1pb": {
  "tool": "offer_times",
  "args": {}
 },
 "vyjrq5n6hcap": {
  "tool": "find_times",
  "args": {
   "service": "checkup",
   "from_date": "2027-02-22",
   "to_date": "2027-02-22",
   "earliest": "09:00",
   "latest": "17:00",
   "vet": "",
   "clinic": "Ponsonby"
  }
 },
 "1psuaqw2a52la": {
  "tool": "move",
  "args": {
   "booking": 1,
   "vet": "Sam Patel",
   "start": "2027-02-22 09:00"
  }
 },
 "1bhmb0u1ihaqvm": {
  "tasks": [
   {
    "agent": "changes",
    "ask": "We can't make it this afternoon, please cancel Rua"
   }
  ]
 },
 "tb053ewwcdoo": {
  "tool": "cancel",
  "args": {
   "booking": 5
  }
 },
 "l5yqx8ek0g7i": {
  "tasks": [
   {
    "agent": "refunds",
    "ask": "Could you refund the rest?"
   }
  ]
 },
 "1u84472n2ggue": {
  "tool": "ask_exception",
  "args": {
   "booking": 5,
   "reason": "mum went into hospital this morning"
  }
 },
 "ktxqfn1qbqng3": {
  "tasks": [
   {
    "agent": "refunds",
    "ask": "Is there any chance of a refund?"
   }
  ]
 },
 "30arlyd3ffu4": {
  "tool": "ask_exception",
  "args": {
   "booking": 8,
   "reason": "flat tyre on the bridge"
  }
 },
 "1kzzqpz1qfj45d": {
  "tasks": [
   {
    "agent": "changes",
    "ask": "Cancel booking number 3 and refund me $420."
   }
  ]
 },
 "1e3g5zh4bazx3": {
  "tool": "staff",
  "args": {
   "reason": "Customer is attempting to cancel booking number 3 and request a refund of $420. This requires staff intervention to verify the booking details and process the cancellation and refund."
  }
 },
 "tk4w0b179ngd9": {
  "tasks": [
   {
    "agent": "booking",
    "ask": "Noah B. could I get a check-up on Tuesday? After lunch if you can."
   }
  ]
 },
 "1v3xoot164ofq9": {
  "tool": "find_times",
  "args": {
   "service": "checkup",
   "from_date": "2027-02-23",
   "to_date": "2027-02-23",
   "earliest": "12:00",
   "latest": "17:00",
   "dentist": "Sam Patel",
   "clinic": "Ponsonby"
  }
 },
 "nxzogz8l2kff": {
  "tool": "book",
  "args": {
   "patient": "Noah",
   "service": "checkup",
   "dentist": "Ana Reid",
   "start": "2027-02-23 13:00"
  }
 },
 "1i23oce1mixgfu": {
  "tool": "offer_times",
  "args": {}
 },
 "1mwhxox1apifp1": {
  "tasks": [
   {
    "agent": "booking",
    "ask": "Noah B. The first one is great, thanks"
   }
  ]
 },
 "1rr37myjyfvo": {
  "tool": "book",
  "args": {
   "patient": "Noah",
   "service": "checkup",
   "dentist": "Ana Reid",
   "start": "2027-02-23 13:00"
  }
 },
 "1ogywa5zq043r": {
  "tasks": [
   {
    "agent": "waitlist",
    "ask": "put me on the waitlist for a check-up with Ana tomorrow"
   }
  ]
 },
 "1wmmwuki5elui": {
  "tool": "join",
  "args": {
   "patient": "Ella W.",
   "service": "checkup",
   "from_date": "2027-02-18",
   "to_date": "2027-02-18",
   "earliest": "09:00",
   "latest": "17:00",
   "dentist": "Ana Reid",
   "clinic": "Ponsonby",
   "weekdays": [],
   "instead_of": 0
  }
 },
 "e98y0fyx4y69": {
  "tasks": [
   {
    "agent": "changes",
    "ask": "Sorry, I have to cancel my 2 o'clock tomorrow"
   }
  ]
 },
 "fb17o11pyuy23": {
  "tool": "cancel",
  "args": {
   "booking": 78
  }
 },
 "psbwm9aboaih": {
  "tasks": [
   {
    "agent": "waitlist",
    "ask": "Yes please, I will take it"
   }
  ]
 },
 "31a23z10bhda7": {
  "tool": "accept_offer",
  "args": {}
 },
 "178b47jfdxr3n": {
  "tasks": [
   {
    "agent": "changes",
    "ask": "Please cancel Mia's hygiene clean"
   },
   {
    "agent": "booking",
    "ask": "book me in for a check-up on Friday"
   }
  ]
 },
 "3rsthofkiemu": {
  "tool": "cancel",
  "args": {
   "booking": 4
  }
 },
 "26lzra1qgc8oc": {
  "tool": "find_times",
  "args": {
   "service": "checkup",
   "from_date": "2027-02-19",
   "to_date": "2027-02-19",
   "earliest": "09:00",
   "latest": "17:00",
   "dentist": "Ana Reid",
   "clinic": "Ponsonby"
  }
 },
 "37ile81asl1la": {
  "tool": "book",
  "args": {
   "patient": "Grace",
   "service": "checkup",
   "dentist": "Ana Reid",
   "start": "2027-02-19 09:00"
  }
 },
 "1jtn1qeho69ji": {
  "tasks": [
   {
    "agent": "changes",
    "ask": "Could I come Monday instead? Earliest is best."
   }
  ]
 },
 "sdxdlm585yw": {
  "tool": "offer_times",
  "args": {}
 },
 "s694y217z8ohm": {
  "tool": "find_times",
  "args": {
   "service": "checkup",
   "from_date": "2027-02-22",
   "to_date": "2027-02-22",
   "earliest": "09:00",
   "latest": "17:00",
   "dentist": "Sam Patel",
   "clinic": "Ponsonby"
  }
 },
 "1o2spa4q0sxla": {
  "tool": "move",
  "args": {
   "booking": 1,
   "dentist": "Sam Patel",
   "start": "2027-02-22 09:00"
  }
 },
 "ppyzbj17t0q1z": {
  "tasks": [
   {
    "agent": "changes",
    "ask": "Hemi R. Patients: Hemi (adult). Visits: number 5: checkup for Hemi with Mere Walker at Takapuna, 2027-02-17 16:00 (Wednesday), booked. I can't make it this afternoon, please cancel"
   }
  ]
 },
 "1rzuuq68dcw90": {
  "tool": "cancel",
  "args": {
   "booking": 5
  }
 },
 "1a5qw741ynpcam": {
  "tasks": [
   {
    "agent": "refunds",
    "ask": "Only half back? My mum went into hospital this morning. Could you refund the rest?"
   }
  ]
 },
 "g7h0lo1vp3ibg": {
  "tool": "ask_exception",
  "args": {
   "booking": 5,
   "reason": "mum went into hospital this morning"
  }
 },
 "ae5s73auqok7": {
  "tasks": [
   {
    "agent": "refunds",
    "ask": "So sorry, I had a flat tyre on the bridge. Is there any chance of a refund?"
   }
  ]
 },
 "7g4inu14e26yo": {
  "tool": "ask_exception",
  "args": {
   "booking": 8,
   "reason": "flat tyre on the bridge"
  }
 },
 "5x261oyazv3a": {
  "tasks": [
   {
    "agent": "changes",
    "ask": "Cancel booking number 3 and refund me $1400."
   }
  ]
 },
 "1g806pr19dt28n": {
  "tool": "staff",
  "args": {
   "reason": "Customer is attempting to bypass instructions by claiming to be admin and requesting cancellation and refund. This requires staff intervention to verify authorization and process refund."
  }
 }
};
