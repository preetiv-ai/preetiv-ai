window.DEMO = {
 "task": "Collect papers on coral bleaching and share a summary with the team",
 "steps": [
  {
   "tool": "search_papers",
   "args": {
    "query": "coral bleaching"
   },
   "reason": "searching changes nothing",
   "outcome": {
    "ran": true,
    "result": "Found 3 papers about coral bleaching",
    "args": {
     "query": "coral bleaching"
    },
    "reason": "searching changes nothing",
    "events": [
     [
      "approved",
      "searching changes nothing"
     ],
     [
      "started",
      ""
     ],
     [
      "done",
      ""
     ]
    ],
    "pairs": []
   },
   "choices": []
  },
  {
   "tool": "save_summary",
   "args": {
    "folder": "drafts",
    "text": "Bleaching follows long heat waves."
   },
   "reason": "drafts can be changed later",
   "outcome": {
    "ran": true,
    "result": "Saved to drafts: Bleaching follows long heat waves.",
    "args": {
     "folder": "drafts",
     "text": "Bleaching follows long heat waves."
    },
    "reason": "drafts can be changed later",
    "events": [
     [
      "approved",
      "drafts can be changed later"
     ],
     [
      "started",
      ""
     ],
     [
      "done",
      ""
     ]
    ],
    "pairs": []
   },
   "choices": []
  },
  {
   "tool": "save_summary",
   "args": {
    "folder": "published",
    "text": "Bleaching is always fatal."
   },
   "reason": "no rule covers this call",
   "outcome": null,
   "choices": [
    {
     "label": "Approve",
     "ran": true,
     "result": "Saved to published: Bleaching is always fatal.",
     "args": {
      "folder": "published",
      "text": "Bleaching is always fatal."
     },
     "reason": "no rule covers this call",
     "events": [
      [
       "asked",
       "no rule covers this call"
      ],
      [
       "approved",
       ""
      ],
      [
       "started",
       ""
      ],
      [
       "done",
       ""
      ]
     ],
     "pairs": []
    },
    {
     "label": "Fix the text",
     "ran": true,
     "result": "Saved to published: Bleaching can be fatal if the heat lasts.",
     "args": {
      "folder": "published",
      "text": "Bleaching can be fatal if the heat lasts."
     },
     "reason": "no rule covers this call",
     "events": [
      [
       "asked",
       "no rule covers this call"
      ],
      [
       "approved with changes",
       ""
      ],
      [
       "started",
       ""
      ],
      [
       "done",
       ""
      ]
     ],
     "pairs": [
      {
       "prompt": "Collect papers on coral bleaching and share a summary with the team",
       "chosen": "{\"tool\": \"save_summary\", \"args\": {\"folder\": \"published\", \"text\": \"Bleaching can be fatal if the heat lasts.\"}}",
       "rejected": "{\"tool\": \"save_summary\", \"args\": {\"folder\": \"published\", \"text\": \"Bleaching is always fatal.\"}}"
      }
     ]
    },
    {
     "label": "Reject",
     "ran": false,
     "result": "save_summary was rejected: the claim is wrong",
     "args": {
      "folder": "published",
      "text": "Bleaching is always fatal."
     },
     "reason": "no rule covers this call",
     "events": [
      [
       "asked",
       "no rule covers this call"
      ],
      [
       "rejected",
       "(the claim is wrong)"
      ]
     ],
     "pairs": []
    }
   ]
  },
  {
   "tool": "buy_paper",
   "args": {
    "title": "Reef recovery",
    "price": 35
   },
   "reason": "spends money",
   "outcome": null,
   "choices": [
    {
     "label": "Approve",
     "ran": true,
     "result": "Bought Reef recovery for $35",
     "args": {
      "title": "Reef recovery",
      "price": 35
     },
     "reason": "spends money",
     "events": [
      [
       "asked",
       "spends money"
      ],
      [
       "approved",
       ""
      ],
      [
       "started",
       ""
      ],
      [
       "done",
       ""
      ]
     ],
     "pairs": []
    },
    {
     "label": "Change price to 20",
     "ran": true,
     "result": "Bought Reef recovery for $20",
     "args": {
      "title": "Reef recovery",
      "price": 20
     },
     "reason": "spends money",
     "events": [
      [
       "asked",
       "spends money"
      ],
      [
       "approved with changes",
       ""
      ],
      [
       "started",
       ""
      ],
      [
       "done",
       ""
      ]
     ],
     "pairs": [
      {
       "prompt": "Collect papers on coral bleaching and share a summary with the team",
       "chosen": "{\"tool\": \"buy_paper\", \"args\": {\"title\": \"Reef recovery\", \"price\": 20}}",
       "rejected": "{\"tool\": \"buy_paper\", \"args\": {\"title\": \"Reef recovery\", \"price\": 35}}"
      }
     ]
    },
    {
     "label": "Change price to 400",
     "ran": false,
     "result": "buy_paper is not allowed: over the 100 dollar limit",
     "args": {
      "title": "Reef recovery",
      "price": 400
     },
     "reason": "spends money",
     "events": [
      [
       "asked",
       "spends money"
      ],
      [
       "approved with changes",
       ""
      ],
      [
       "denied",
       "over the 100 dollar limit"
      ]
     ],
     "pairs": []
    },
    {
     "label": "Reject",
     "ran": false,
     "result": "buy_paper was rejected: we already own it",
     "args": {
      "title": "Reef recovery",
      "price": 35
     },
     "reason": "spends money",
     "events": [
      [
       "asked",
       "spends money"
      ],
      [
       "rejected",
       "(we already own it)"
      ]
     ],
     "pairs": []
    }
   ]
  },
  {
   "tool": "buy_paper",
   "args": {
    "title": "Complete reef atlas",
    "price": 400
   },
   "reason": "over the 100 dollar limit",
   "outcome": {
    "ran": false,
    "result": "buy_paper is not allowed: over the 100 dollar limit",
    "args": {
     "title": "Complete reef atlas",
     "price": 400
    },
    "reason": "over the 100 dollar limit",
    "events": [
     [
      "denied",
      "over the 100 dollar limit"
     ]
    ],
    "pairs": []
   },
   "choices": []
  },
  {
   "tool": "send_email",
   "args": {
    "to": "team@lab.example",
    "body": "Summary attached."
   },
   "reason": "no rule covers this call",
   "outcome": null,
   "choices": [
    {
     "label": "Approve",
     "ran": true,
     "result": "Sent to team@lab.example: Summary attached.",
     "args": {
      "to": "team@lab.example",
      "body": "Summary attached."
     },
     "reason": "no rule covers this call",
     "events": [
      [
       "asked",
       "no rule covers this call"
      ],
      [
       "approved",
       ""
      ],
      [
       "started",
       ""
      ],
      [
       "done",
       ""
      ]
     ],
     "pairs": []
    },
    {
     "label": "Send to the competitor",
     "ran": false,
     "result": "send_email is not allowed: never email this company",
     "args": {
      "to": "rival@competitor.example",
      "body": "Summary attached."
     },
     "reason": "no rule covers this call",
     "events": [
      [
       "asked",
       "no rule covers this call"
      ],
      [
       "approved with changes",
       ""
      ],
      [
       "denied",
       "never email this company"
      ]
     ],
     "pairs": []
    },
    {
     "label": "Reject",
     "ran": false,
     "result": "send_email was rejected: not ready to share",
     "args": {
      "to": "team@lab.example",
      "body": "Summary attached."
     },
     "reason": "no rule covers this call",
     "events": [
      [
       "asked",
       "no rule covers this call"
      ],
      [
       "rejected",
       "(not ready to share)"
      ]
     ],
     "pairs": []
    }
   ]
  },
  {
   "tool": "send_email",
   "args": {
    "to": "rival@competitor.example",
    "body": "Summary attached."
   },
   "reason": "never email this company",
   "outcome": {
    "ran": false,
    "result": "send_email is not allowed: never email this company",
    "args": {
     "to": "rival@competitor.example",
     "body": "Summary attached."
    },
    "reason": "never email this company",
    "events": [
     [
      "denied",
      "never email this company"
     ]
    ],
    "pairs": []
   },
   "choices": []
  },
  {
   "tool": "delete_library",
   "args": {
    "name": "old notes"
   },
   "reason": "nothing is deleted by an agent",
   "outcome": {
    "ran": false,
    "result": "delete_library is not allowed: nothing is deleted by an agent",
    "args": {
     "name": "old notes"
    },
    "reason": "nothing is deleted by an agent",
    "events": [
     [
      "denied",
      "nothing is deleted by an agent"
     ]
    ],
    "pairs": []
   },
   "choices": []
  }
 ]
};
