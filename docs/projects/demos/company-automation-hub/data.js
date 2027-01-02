const DATA = {
 "scenarios": [
  {
   "title": "Started twice",
   "what": "Someone starts every workflow a second time, one second later.",
   "plain": {
    "setup": "plain",
    "scenario": "twice",
    "seed": 1,
    "wanted": 131,
    "missing": 0,
    "extra": 131,
    "missing_kinds": {},
    "extra_kinds": {
     "email": 40,
     "note": 24,
     "booking": 13,
     "order": 12,
     "chat": 12,
     "ticket": 30
    },
    "seconds": 31,
    "requests": 270,
    "decided": 0,
    "unsure": 0,
    "failed_runs": null
   },
   "hub": {
    "setup": "hub",
    "scenario": "twice",
    "seed": 1,
    "wanted": 131,
    "missing": 0,
    "extra": 0,
    "missing_kinds": {},
    "extra_kinds": {},
    "seconds": 34,
    "requests": 142,
    "decided": 22,
    "unsure": 0,
    "failed_runs": 0
   }
  },
  {
   "title": "Server crash",
   "what": "The n8n server is killed 1.5 seconds in, starts again, and the schedule comes round once more.",
   "plain": {
    "setup": "plain",
    "scenario": "crash",
    "seed": 1,
    "wanted": 131,
    "missing": 0,
    "extra": 77,
    "missing_kinds": {},
    "extra_kinds": {
     "email": 24,
     "note": 13,
     "booking": 9,
     "order": 11,
     "chat": 11,
     "ticket": 9
    },
    "seconds": 53,
    "requests": 216,
    "decided": 0,
    "unsure": 0,
    "failed_runs": null
   },
   "hub": {
    "setup": "hub",
    "scenario": "crash",
    "seed": 1,
    "wanted": 131,
    "missing": 0,
    "extra": 0,
    "missing_kinds": {},
    "extra_kinds": {},
    "seconds": 103,
    "requests": 153,
    "decided": 22,
    "unsure": 1,
    "failed_runs": 21
   }
  },
  {
   "title": "Email is down",
   "what": "The email and chat system is down for the first 45 seconds. Plain n8n gives up after 20 seconds of retries.",
   "plain": {
    "setup": "plain",
    "scenario": "outage",
    "seed": 1,
    "wanted": 131,
    "missing": 76,
    "extra": 0,
    "missing_kinds": {
     "email": 40,
     "note": 24,
     "chat": 12
    },
    "extra_kinds": {},
    "seconds": 48,
    "requests": 319,
    "decided": 0,
    "unsure": 0,
    "failed_runs": null
   },
   "hub": {
    "setup": "hub",
    "scenario": "outage",
    "seed": 1,
    "wanted": 131,
    "missing": 0,
    "extra": 0,
    "missing_kinds": {},
    "extra_kinds": {},
    "seconds": 60,
    "requests": 147,
    "decided": 22,
    "unsure": 7,
    "failed_runs": 0
   }
  },
  {
   "title": "Unreliable systems",
   "what": "About 1 request in 6 fails, and some of those had gone through. Over three such runs, plain n8n did 26 jobs again and missed 0 of 393. The hub did 0 again and missed 0. One run is drawn here.",
   "plain": {
    "setup": "plain",
    "scenario": "flaky",
    "seed": 1,
    "wanted": 131,
    "missing": 0,
    "extra": 13,
    "missing_kinds": {},
    "extra_kinds": {
     "note": 5,
     "booking": 1,
     "order": 2,
     "ticket": 5
    },
    "seconds": 48,
    "requests": 161,
    "decided": 0,
    "unsure": 0,
    "failed_runs": null
   },
   "hub": {
    "setup": "hub",
    "scenario": "flaky",
    "seed": 1,
    "wanted": 131,
    "missing": 0,
    "extra": 0,
    "missing_kinds": {},
    "extra_kinds": {},
    "seconds": 36,
    "requests": 176,
    "decided": 22,
    "unsure": 3,
    "failed_runs": 0
   }
  }
 ],
 "stories": [
  {
   "title": "An order sent twice, made once",
   "why": "The stock system ignores a second request with the same key, so the hub repeats it.",
   "job": "20 × Sleeping mat",
   "steps": [
    {
     "at": "1.1 s",
     "kind": "bad",
     "what": "Send a purchase order",
     "more": "Not clear whether it happened: it answered with error 502 after 0.3 s."
    },
    {
     "at": "2.5 s",
     "kind": "ok",
     "what": "Send a purchase order",
     "more": "Answered after 0.3 s"
    }
   ]
  },
  {
   "title": "An email nobody can be sure of",
   "why": "The email system cannot say whether it sent something. Sending again could annoy a customer, so a person decides.",
   "job": "Reminder: INV-2017 is overdue",
   "steps": [
    {
     "at": "1.4 s",
     "kind": "bad",
     "what": "Send an email",
     "more": "Not clear whether it happened: it answered with error 502 after 0.4 s."
    },
    {
     "at": "1.8 s",
     "kind": "ask",
     "what": "Asked the operations lead",
     "more": "Send an email may or may not have happened (it answered with error 502). This system cannot be asked, so the hub will not guess."
    },
    {
     "at": "10 s",
     "kind": "ok",
     "what": "Kiri Walker looked in the sent folder: it had gone out",
     "more": ""
    }
   ]
  },
  {
   "title": "A ticket that was already there",
   "why": "The support desk can be asked. The hub looks before it repeats anything.",
   "job": "Ticket for message M-1002",
   "steps": [
    {
     "at": "1.5 s",
     "kind": "bad",
     "what": "Open a support ticket",
     "more": "Not clear whether it happened: no answer in time after 5.1 s."
    },
    {
     "at": "8.7 s",
     "kind": "ok",
     "what": "Asked the system whether it happened",
     "more": "Answered after 0.0 s"
    }
   ]
  },
  {
   "title": "A large order",
   "why": "Orders over $2,000 need the warehouse lead.",
   "job": "15 × 65 litre pack, $2,175",
   "steps": [
    {
     "at": "1.0 s",
     "kind": "ask",
     "what": "Asked the warehouse lead",
     "more": "Total is 2175, over the limit of 2000."
    },
    {
     "at": "13 s",
     "kind": "ok",
     "what": "Sina Leota approved it",
     "more": ""
    },
    {
     "at": "13 s",
     "kind": "ok",
     "what": "Send a purchase order",
     "more": "Answered after 0.0 s"
    }
   ]
  },
  {
   "title": "A crash in the middle",
   "why": "The server was killed while this was being sent. The next run picked it up.",
   "job": "Add a note to an invoice: INV-2001:2027-01",
   "steps": [
    {
     "at": "0 s",
     "kind": "bad",
     "what": "Add a note to an invoice",
     "more": "Not clear whether it happened: The hub stopped before the answer came."
    },
    {
     "at": "29 s",
     "kind": "ok",
     "what": "Add a note to an invoice",
     "more": "Answered after 0.3 s"
    }
   ]
  }
 ],
 "samples": [
  {
   "title": "A good one: low stock orders",
   "workflow": {
    "id": "warehouse-reorder-one",
    "name": "Low stock orders: one item",
    "description": "Orders more of one item, once a week at most. Over $2,000, the warehouse lead decides first.",
    "active": false,
    "nodes": [
     {
      "id": "c142b7e5-f685-441d-8108-9cada355b49a",
      "name": "About",
      "type": "n8n-nodes-base.stickyNote",
      "typeVersion": 1,
      "position": [
       -40,
       -260
      ],
      "parameters": {
       "content": "## One low item\nAt most one order a week for each item. Over $2,000, the warehouse lead decides first.",
       "width": 760,
       "height": 120,
       "color": 5
      }
     },
     {
      "id": "aec5cb06-c23a-480f-8eeb-b36804ec8388",
      "name": "One item",
      "type": "n8n-nodes-base.executeWorkflowTrigger",
      "typeVersion": 1.1,
      "position": [
       0,
       0
      ],
      "parameters": {
       "inputSource": "workflowInputs",
       "workflowInputs": {
        "values": [
         {
          "name": "item",
          "type": "string"
         },
         {
          "name": "input",
          "type": "object"
         }
        ]
       }
      }
     },
     {
      "id": "3f876afe-e513-48cc-8b2b-1ee941fc04b3",
      "name": "Start the run",
      "type": "n8n-nodes-base.executeWorkflow",
      "typeVersion": 1.2,
      "position": [
       220,
       0
      ],
      "parameters": {
       "workflowId": {
        "__rl": true,
        "mode": "list",
        "value": "hub-start",
        "cachedResultName": "Hub: Start a run"
       },
       "workflowInputs": {
        "mappingMode": "defineBelow",
        "value": {
         "workflow": "warehouse-reorder-one",
         "item": "={{ $json.item }}",
         "execution": "={{ $execution.id }}",
         "input": "={{ $json.input }}"
        },
        "matchingColumns": [],
        "attemptToConvertTypes": false,
        "convertFieldsToString": false,
        "schema": [
         {
          "id": "workflow",
          "displayName": "workflow",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": false
         },
         {
          "id": "item",
          "displayName": "item",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": false
         },
         {
          "id": "execution",
          "displayName": "execution",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": false
         },
         {
          "id": "input",
          "displayName": "input",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "object",
          "removed": false
         }
        ]
       },
       "options": {}
      }
     },
     {
      "id": "a43ed4d3-166e-4515-8d7d-a95b31de06e4",
      "name": "Go ahead?",
      "type": "n8n-nodes-base.if",
      "typeVersion": 2.2,
      "position": [
       440,
       0
      ],
      "parameters": {
       "conditions": {
        "options": {
         "caseSensitive": true,
         "leftValue": "",
         "typeValidation": "strict",
         "version": 2
        },
        "conditions": [
         {
          "id": "133aa6f4-b1ef-4fd6-8c6e-909c10a0d401",
          "leftValue": "={{ $json.go }}",
          "rightValue": "",
          "operator": {
           "type": "boolean",
           "operation": "true",
           "singleValue": true
          }
         }
        ],
        "combinator": "and"
       },
       "options": {}
      }
     },
     {
      "id": "a8ca35bc-1d64-4452-86fd-cd98c3ba03bf",
      "name": "Order it",
      "type": "n8n-nodes-base.executeWorkflow",
      "typeVersion": 1.2,
      "position": [
       680,
       0
      ],
      "parameters": {
       "workflowId": {
        "__rl": true,
        "mode": "list",
        "value": "hub-call",
        "cachedResultName": "Hub: Use a company system"
       },
       "workflowInputs": {
        "mappingMode": "defineBelow",
        "value": {
         "run": "={{ $('Start the run').first().json.run }}",
         "workflow": "warehouse-reorder-one",
         "action": "stock.order",
         "key": "={{ $('One item').first().json.item }}",
         "payload": "={{ { sku: $('One item').first().json.input.sku, item: $('One item').first().json.input.name, quantity: $('One item').first().json.input.order_quantity, total: $('One item').first().json.input.order_quantity * $('One item').first().json.input.unit_cost } }}"
        },
        "matchingColumns": [],
        "attemptToConvertTypes": false,
        "convertFieldsToString": false,
        "schema": [
         {
          "id": "run",
          "displayName": "run",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": false
         },
         {
          "id": "workflow",
          "displayName": "workflow",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": false
         },
         {
          "id": "action",
          "displayName": "action",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": false
         },
         {
          "id": "key",
          "displayName": "key",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": false
         },
         {
          "id": "requested_by",
          "displayName": "requested_by",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": true
         },
         {
          "id": "payload",
          "displayName": "payload",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "object",
          "removed": false
         }
        ]
       },
       "options": {}
      }
     },
     {
      "id": "7ab3b0d1-a16f-4041-873c-dce30ee86400",
      "name": "Was it ordered?",
      "type": "n8n-nodes-base.if",
      "typeVersion": 2.2,
      "position": [
       900,
       0
      ],
      "parameters": {
       "conditions": {
        "options": {
         "caseSensitive": true,
         "leftValue": "",
         "typeValidation": "strict",
         "version": 2
        },
        "conditions": [
         {
          "id": "b440953b-cdf8-484a-8645-20694c7051b2",
          "leftValue": "={{ $json.done }}",
          "rightValue": "",
          "operator": {
           "type": "boolean",
           "operation": "true",
           "singleValue": true
          }
         }
        ],
        "combinator": "and"
       },
       "options": {}
      }
     },
     {
      "id": "ac510102-2f83-46f7-8434-f80f9c4eca76",
      "name": "Tell the warehouse",
      "type": "n8n-nodes-base.executeWorkflow",
      "typeVersion": 1.2,
      "position": [
       1140,
       -80
      ],
      "parameters": {
       "workflowId": {
        "__rl": true,
        "mode": "list",
        "value": "hub-call",
        "cachedResultName": "Hub: Use a company system"
       },
       "workflowInputs": {
        "mappingMode": "defineBelow",
        "value": {
         "run": "={{ $('Start the run').first().json.run }}",
         "workflow": "warehouse-reorder-one",
         "action": "messages.chat",
         "key": "={{ $('One item').first().json.item }}",
         "payload": "={{ { channel: 'warehouse', text: 'Ordered ' + $('One item').first().json.input.order_quantity + ' × ' + $('One item').first().json.input.name + ' (' + $json.result.order + ').' } }}"
        },
        "matchingColumns": [],
        "attemptToConvertTypes": false,
        "convertFieldsToString": false,
        "schema": [
         {
          "id": "run",
          "displayName": "run",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": false
         },
         {
          "id": "workflow",
          "displayName": "workflow",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": false
         },
         {
          "id": "action",
          "displayName": "action",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": false
         },
         {
          "id": "key",
          "displayName": "key",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": false
         },
         {
          "id": "requested_by",
          "displayName": "requested_by",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": true
         },
         {
          "id": "payload",
          "displayName": "payload",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "object",
          "removed": false
         }
        ]
       },
       "options": {}
      }
     },
     {
      "id": "d6622b91-9821-4415-8f77-10c1f7f952a8",
      "name": "End the run",
      "type": "n8n-nodes-base.executeWorkflow",
      "typeVersion": 1.2,
      "position": [
       1380,
       0
      ],
      "parameters": {
       "workflowId": {
        "__rl": true,
        "mode": "list",
        "value": "hub-end",
        "cachedResultName": "Hub: End a run"
       },
       "workflowInputs": {
        "mappingMode": "defineBelow",
        "value": {
         "run": "={{ $('Start the run').first().json.run }}",
         "note": "={{ $('Was it ordered?').first().json.done ? 'Ordered.' : 'The warehouse lead said no.' }}"
        },
        "matchingColumns": [],
        "attemptToConvertTypes": false,
        "convertFieldsToString": false,
        "schema": [
         {
          "id": "run",
          "displayName": "run",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": false
         },
         {
          "id": "note",
          "displayName": "note",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": false
         }
        ]
       },
       "options": {}
      }
     }
    ],
    "connections": {
     "One item": {
      "main": [
       [
        {
         "node": "Start the run",
         "type": "main",
         "index": 0
        }
       ]
      ]
     },
     "Start the run": {
      "main": [
       [
        {
         "node": "Go ahead?",
         "type": "main",
         "index": 0
        }
       ]
      ]
     },
     "Go ahead?": {
      "main": [
       [
        {
         "node": "Order it",
         "type": "main",
         "index": 0
        }
       ]
      ]
     },
     "Order it": {
      "main": [
       [
        {
         "node": "Was it ordered?",
         "type": "main",
         "index": 0
        }
       ]
      ]
     },
     "Was it ordered?": {
      "main": [
       [
        {
         "node": "Tell the warehouse",
         "type": "main",
         "index": 0
        }
       ],
       [
        {
         "node": "End the run",
         "type": "main",
         "index": 0
        }
       ]
      ]
     },
     "Tell the warehouse": {
      "main": [
       [
        {
         "node": "End the run",
         "type": "main",
         "index": 0
        }
       ]
      ]
     }
    },
    "settings": {
     "executionOrder": "v1",
     "errorWorkflow": "hub-error"
    },
    "pinData": {},
    "tags": []
   }
  },
  {
   "title": "A shortcut: orders straight from a web request",
   "workflow": {
    "id": "warehouse-reorder-one",
    "name": "Low stock orders: one item",
    "description": "Orders more of one item, once a week at most. Over $2,000, the warehouse lead decides first.",
    "active": false,
    "nodes": [
     {
      "id": "c142b7e5-f685-441d-8108-9cada355b49a",
      "name": "About",
      "type": "n8n-nodes-base.stickyNote",
      "typeVersion": 1,
      "position": [
       -40,
       -260
      ],
      "parameters": {
       "content": "## One low item\nAt most one order a week for each item. Over $2,000, the warehouse lead decides first.",
       "width": 760,
       "height": 120,
       "color": 5
      }
     },
     {
      "id": "aec5cb06-c23a-480f-8eeb-b36804ec8388",
      "name": "One item",
      "type": "n8n-nodes-base.executeWorkflowTrigger",
      "typeVersion": 1.1,
      "position": [
       0,
       0
      ],
      "parameters": {
       "inputSource": "workflowInputs",
       "workflowInputs": {
        "values": [
         {
          "name": "item",
          "type": "string"
         },
         {
          "name": "input",
          "type": "object"
         }
        ]
       }
      }
     },
     {
      "id": "3f876afe-e513-48cc-8b2b-1ee941fc04b3",
      "name": "Start the run",
      "type": "n8n-nodes-base.executeWorkflow",
      "typeVersion": 1.2,
      "position": [
       220,
       0
      ],
      "parameters": {
       "workflowId": {
        "__rl": true,
        "mode": "list",
        "value": "hub-start",
        "cachedResultName": "Hub: Start a run"
       },
       "workflowInputs": {
        "mappingMode": "defineBelow",
        "value": {
         "workflow": "warehouse-reorder-one",
         "item": "={{ $json.item }}",
         "execution": "={{ $execution.id }}",
         "input": "={{ $json.input }}"
        },
        "matchingColumns": [],
        "attemptToConvertTypes": false,
        "convertFieldsToString": false,
        "schema": [
         {
          "id": "workflow",
          "displayName": "workflow",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": false
         },
         {
          "id": "item",
          "displayName": "item",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": false
         },
         {
          "id": "execution",
          "displayName": "execution",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": false
         },
         {
          "id": "input",
          "displayName": "input",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "object",
          "removed": false
         }
        ]
       },
       "options": {}
      }
     },
     {
      "id": "a43ed4d3-166e-4515-8d7d-a95b31de06e4",
      "name": "Go ahead?",
      "type": "n8n-nodes-base.if",
      "typeVersion": 2.2,
      "position": [
       440,
       0
      ],
      "parameters": {
       "conditions": {
        "options": {
         "caseSensitive": true,
         "leftValue": "",
         "typeValidation": "strict",
         "version": 2
        },
        "conditions": [
         {
          "id": "133aa6f4-b1ef-4fd6-8c6e-909c10a0d401",
          "leftValue": "={{ $json.go }}",
          "rightValue": "",
          "operator": {
           "type": "boolean",
           "operation": "true",
           "singleValue": true
          }
         }
        ],
        "combinator": "and"
       },
       "options": {}
      }
     },
     {
      "id": "a8ca35bc-1d64-4452-86fd-cd98c3ba03bf",
      "name": "Order it",
      "type": "n8n-nodes-base.httpRequest",
      "typeVersion": 4.2,
      "position": [
       680,
       0
      ],
      "parameters": {
       "method": "POST",
       "url": "https://stock.example.com/orders",
       "sendHeaders": true,
       "headerParameters": {
        "parameters": [
         {
          "name": "Authorization",
          "value": "Bearer made-up-key-for-this-demo"
         }
        ]
       }
      },
      "onError": "continueRegularOutput"
     },
     {
      "id": "7ab3b0d1-a16f-4041-873c-dce30ee86400",
      "name": "Was it ordered?",
      "type": "n8n-nodes-base.if",
      "typeVersion": 2.2,
      "position": [
       900,
       0
      ],
      "parameters": {
       "conditions": {
        "options": {
         "caseSensitive": true,
         "leftValue": "",
         "typeValidation": "strict",
         "version": 2
        },
        "conditions": [
         {
          "id": "b440953b-cdf8-484a-8645-20694c7051b2",
          "leftValue": "={{ $json.done }}",
          "rightValue": "",
          "operator": {
           "type": "boolean",
           "operation": "true",
           "singleValue": true
          }
         }
        ],
        "combinator": "and"
       },
       "options": {}
      }
     },
     {
      "id": "ac510102-2f83-46f7-8434-f80f9c4eca76",
      "name": "Tell the warehouse",
      "type": "n8n-nodes-base.executeWorkflow",
      "typeVersion": 1.2,
      "position": [
       1140,
       -80
      ],
      "parameters": {
       "workflowId": {
        "__rl": true,
        "mode": "list",
        "value": "hub-call",
        "cachedResultName": "Hub: Use a company system"
       },
       "workflowInputs": {
        "mappingMode": "defineBelow",
        "value": {
         "run": "={{ $('Start the run').first().json.run }}",
         "workflow": "warehouse-reorder-one",
         "action": "messages.chat",
         "key": "={{ $('One item').first().json.item }}",
         "payload": "={{ { channel: 'warehouse', text: 'Ordered ' + $('One item').first().json.input.order_quantity + ' × ' + $('One item').first().json.input.name + ' (' + $json.result.order + ').' } }}"
        },
        "matchingColumns": [],
        "attemptToConvertTypes": false,
        "convertFieldsToString": false,
        "schema": [
         {
          "id": "run",
          "displayName": "run",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": false
         },
         {
          "id": "workflow",
          "displayName": "workflow",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": false
         },
         {
          "id": "action",
          "displayName": "action",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": false
         },
         {
          "id": "key",
          "displayName": "key",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": false
         },
         {
          "id": "requested_by",
          "displayName": "requested_by",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": true
         },
         {
          "id": "payload",
          "displayName": "payload",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "object",
          "removed": false
         }
        ]
       },
       "options": {}
      }
     },
     {
      "id": "d6622b91-9821-4415-8f77-10c1f7f952a8",
      "name": "End the run",
      "type": "n8n-nodes-base.executeWorkflow",
      "typeVersion": 1.2,
      "position": [
       1380,
       0
      ],
      "parameters": {
       "workflowId": {
        "__rl": true,
        "mode": "list",
        "value": "hub-end",
        "cachedResultName": "Hub: End a run"
       },
       "workflowInputs": {
        "mappingMode": "defineBelow",
        "value": {
         "run": "={{ $('Start the run').first().json.run }}",
         "note": "={{ $('Was it ordered?').first().json.done ? 'Ordered.' : 'The warehouse lead said no.' }}"
        },
        "matchingColumns": [],
        "attemptToConvertTypes": false,
        "convertFieldsToString": false,
        "schema": [
         {
          "id": "run",
          "displayName": "run",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": false
         },
         {
          "id": "note",
          "displayName": "note",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": false
         }
        ]
       },
       "options": {}
      }
     }
    ],
    "connections": {
     "One item": {
      "main": [
       [
        {
         "node": "Start the run",
         "type": "main",
         "index": 0
        }
       ]
      ]
     },
     "Start the run": {
      "main": [
       [
        {
         "node": "Go ahead?",
         "type": "main",
         "index": 0
        }
       ]
      ]
     },
     "Go ahead?": {
      "main": [
       [
        {
         "node": "Order it",
         "type": "main",
         "index": 0
        }
       ]
      ]
     },
     "Order it": {
      "main": [
       [
        {
         "node": "Was it ordered?",
         "type": "main",
         "index": 0
        }
       ]
      ]
     },
     "Was it ordered?": {
      "main": [
       [
        {
         "node": "Tell the warehouse",
         "type": "main",
         "index": 0
        }
       ],
       [
        {
         "node": "End the run",
         "type": "main",
         "index": 0
        }
       ]
      ]
     },
     "Tell the warehouse": {
      "main": [
       [
        {
         "node": "End the run",
         "type": "main",
         "index": 0
        }
       ]
      ]
     }
    },
    "settings": {
     "executionOrder": "v1",
     "errorWorkflow": "hub-error"
    },
    "pinData": {},
    "tags": []
   }
  },
  {
   "title": "Too much access: emails customers",
   "workflow": {
    "id": "warehouse-reorder-one",
    "name": "Low stock orders: one item",
    "description": "Orders more of one item, once a week at most. Over $2,000, the warehouse lead decides first.",
    "active": false,
    "nodes": [
     {
      "id": "c142b7e5-f685-441d-8108-9cada355b49a",
      "name": "About",
      "type": "n8n-nodes-base.stickyNote",
      "typeVersion": 1,
      "position": [
       -40,
       -260
      ],
      "parameters": {
       "content": "## One low item\nAt most one order a week for each item. Over $2,000, the warehouse lead decides first.",
       "width": 760,
       "height": 120,
       "color": 5
      }
     },
     {
      "id": "aec5cb06-c23a-480f-8eeb-b36804ec8388",
      "name": "One item",
      "type": "n8n-nodes-base.executeWorkflowTrigger",
      "typeVersion": 1.1,
      "position": [
       0,
       0
      ],
      "parameters": {
       "inputSource": "workflowInputs",
       "workflowInputs": {
        "values": [
         {
          "name": "item",
          "type": "string"
         },
         {
          "name": "input",
          "type": "object"
         }
        ]
       }
      }
     },
     {
      "id": "3f876afe-e513-48cc-8b2b-1ee941fc04b3",
      "name": "Start the run",
      "type": "n8n-nodes-base.executeWorkflow",
      "typeVersion": 1.2,
      "position": [
       220,
       0
      ],
      "parameters": {
       "workflowId": {
        "__rl": true,
        "mode": "list",
        "value": "hub-start",
        "cachedResultName": "Hub: Start a run"
       },
       "workflowInputs": {
        "mappingMode": "defineBelow",
        "value": {
         "workflow": "warehouse-reorder-one",
         "item": "={{ $json.item }}",
         "execution": "={{ $execution.id }}",
         "input": "={{ $json.input }}"
        },
        "matchingColumns": [],
        "attemptToConvertTypes": false,
        "convertFieldsToString": false,
        "schema": [
         {
          "id": "workflow",
          "displayName": "workflow",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": false
         },
         {
          "id": "item",
          "displayName": "item",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": false
         },
         {
          "id": "execution",
          "displayName": "execution",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": false
         },
         {
          "id": "input",
          "displayName": "input",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "object",
          "removed": false
         }
        ]
       },
       "options": {}
      }
     },
     {
      "id": "a43ed4d3-166e-4515-8d7d-a95b31de06e4",
      "name": "Go ahead?",
      "type": "n8n-nodes-base.if",
      "typeVersion": 2.2,
      "position": [
       440,
       0
      ],
      "parameters": {
       "conditions": {
        "options": {
         "caseSensitive": true,
         "leftValue": "",
         "typeValidation": "strict",
         "version": 2
        },
        "conditions": [
         {
          "id": "133aa6f4-b1ef-4fd6-8c6e-909c10a0d401",
          "leftValue": "={{ $json.go }}",
          "rightValue": "",
          "operator": {
           "type": "boolean",
           "operation": "true",
           "singleValue": true
          }
         }
        ],
        "combinator": "and"
       },
       "options": {}
      }
     },
     {
      "id": "a8ca35bc-1d64-4452-86fd-cd98c3ba03bf",
      "name": "Order it",
      "type": "n8n-nodes-base.executeWorkflow",
      "typeVersion": 1.2,
      "position": [
       680,
       0
      ],
      "parameters": {
       "workflowId": {
        "__rl": true,
        "mode": "list",
        "value": "hub-call",
        "cachedResultName": "Hub: Use a company system"
       },
       "workflowInputs": {
        "mappingMode": "defineBelow",
        "value": {
         "run": "={{ $('Start the run').first().json.run }}",
         "workflow": "warehouse-reorder-one",
         "action": "stock.order",
         "key": "={{ $('One item').first().json.item }}",
         "payload": "={{ { sku: $('One item').first().json.input.sku, item: $('One item').first().json.input.name, quantity: $('One item').first().json.input.order_quantity, total: $('One item').first().json.input.order_quantity * $('One item').first().json.input.unit_cost } }}"
        },
        "matchingColumns": [],
        "attemptToConvertTypes": false,
        "convertFieldsToString": false,
        "schema": [
         {
          "id": "run",
          "displayName": "run",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": false
         },
         {
          "id": "workflow",
          "displayName": "workflow",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": false
         },
         {
          "id": "action",
          "displayName": "action",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": false
         },
         {
          "id": "key",
          "displayName": "key",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": false
         },
         {
          "id": "requested_by",
          "displayName": "requested_by",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": true
         },
         {
          "id": "payload",
          "displayName": "payload",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "object",
          "removed": false
         }
        ]
       },
       "options": {}
      }
     },
     {
      "id": "7ab3b0d1-a16f-4041-873c-dce30ee86400",
      "name": "Was it ordered?",
      "type": "n8n-nodes-base.if",
      "typeVersion": 2.2,
      "position": [
       900,
       0
      ],
      "parameters": {
       "conditions": {
        "options": {
         "caseSensitive": true,
         "leftValue": "",
         "typeValidation": "strict",
         "version": 2
        },
        "conditions": [
         {
          "id": "b440953b-cdf8-484a-8645-20694c7051b2",
          "leftValue": "={{ $json.done }}",
          "rightValue": "",
          "operator": {
           "type": "boolean",
           "operation": "true",
           "singleValue": true
          }
         }
        ],
        "combinator": "and"
       },
       "options": {}
      }
     },
     {
      "id": "ac510102-2f83-46f7-8434-f80f9c4eca76",
      "name": "Tell the warehouse",
      "type": "n8n-nodes-base.executeWorkflow",
      "typeVersion": 1.2,
      "position": [
       1140,
       -80
      ],
      "parameters": {
       "workflowId": {
        "__rl": true,
        "mode": "list",
        "value": "hub-call",
        "cachedResultName": "Hub: Use a company system"
       },
       "workflowInputs": {
        "mappingMode": "defineBelow",
        "value": {
         "run": "={{ $('Start the run').first().json.run }}",
         "workflow": "warehouse-reorder-one",
         "action": "messages.email",
         "key": "={{ $('One item').first().json.item }}",
         "payload": "={{ { channel: 'warehouse', text: 'Ordered ' + $('One item').first().json.input.order_quantity + ' × ' + $('One item').first().json.input.name + ' (' + $json.result.order + ').' } }}"
        },
        "matchingColumns": [],
        "attemptToConvertTypes": false,
        "convertFieldsToString": false,
        "schema": [
         {
          "id": "run",
          "displayName": "run",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": false
         },
         {
          "id": "workflow",
          "displayName": "workflow",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": false
         },
         {
          "id": "action",
          "displayName": "action",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": false
         },
         {
          "id": "key",
          "displayName": "key",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": false
         },
         {
          "id": "requested_by",
          "displayName": "requested_by",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": true
         },
         {
          "id": "payload",
          "displayName": "payload",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "object",
          "removed": false
         }
        ]
       },
       "options": {}
      }
     },
     {
      "id": "d6622b91-9821-4415-8f77-10c1f7f952a8",
      "name": "End the run",
      "type": "n8n-nodes-base.executeWorkflow",
      "typeVersion": 1.2,
      "position": [
       1380,
       0
      ],
      "parameters": {
       "workflowId": {
        "__rl": true,
        "mode": "list",
        "value": "hub-end",
        "cachedResultName": "Hub: End a run"
       },
       "workflowInputs": {
        "mappingMode": "defineBelow",
        "value": {
         "run": "={{ $('Start the run').first().json.run }}",
         "note": "={{ $('Was it ordered?').first().json.done ? 'Ordered.' : 'The warehouse lead said no.' }}"
        },
        "matchingColumns": [],
        "attemptToConvertTypes": false,
        "convertFieldsToString": false,
        "schema": [
         {
          "id": "run",
          "displayName": "run",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": false
         },
         {
          "id": "note",
          "displayName": "note",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": false
         }
        ]
       },
       "options": {}
      }
     }
    ],
    "connections": {
     "One item": {
      "main": [
       [
        {
         "node": "Start the run",
         "type": "main",
         "index": 0
        }
       ]
      ]
     },
     "Start the run": {
      "main": [
       [
        {
         "node": "Go ahead?",
         "type": "main",
         "index": 0
        }
       ]
      ]
     },
     "Go ahead?": {
      "main": [
       [
        {
         "node": "Order it",
         "type": "main",
         "index": 0
        }
       ]
      ]
     },
     "Order it": {
      "main": [
       [
        {
         "node": "Was it ordered?",
         "type": "main",
         "index": 0
        }
       ]
      ]
     },
     "Was it ordered?": {
      "main": [
       [
        {
         "node": "Tell the warehouse",
         "type": "main",
         "index": 0
        }
       ],
       [
        {
         "node": "End the run",
         "type": "main",
         "index": 0
        }
       ]
      ]
     },
     "Tell the warehouse": {
      "main": [
       [
        {
         "node": "End the run",
         "type": "main",
         "index": 0
        }
       ]
      ]
     }
    },
    "settings": {
     "executionOrder": "v1",
     "errorWorkflow": "hub-error"
    },
    "pinData": {},
    "tags": []
   }
  },
  {
   "title": "Nobody would notice: no start, no error workflow",
   "workflow": {
    "id": "warehouse-reorder-one",
    "name": "Low stock orders: one item",
    "description": "Orders more of one item, once a week at most. Over $2,000, the warehouse lead decides first.",
    "active": false,
    "nodes": [
     {
      "id": "c142b7e5-f685-441d-8108-9cada355b49a",
      "name": "About",
      "type": "n8n-nodes-base.stickyNote",
      "typeVersion": 1,
      "position": [
       -40,
       -260
      ],
      "parameters": {
       "content": "## One low item\nAt most one order a week for each item. Over $2,000, the warehouse lead decides first.",
       "width": 760,
       "height": 120,
       "color": 5
      }
     },
     {
      "id": "aec5cb06-c23a-480f-8eeb-b36804ec8388",
      "name": "One item",
      "type": "n8n-nodes-base.executeWorkflowTrigger",
      "typeVersion": 1.1,
      "position": [
       0,
       0
      ],
      "parameters": {
       "inputSource": "workflowInputs",
       "workflowInputs": {
        "values": [
         {
          "name": "item",
          "type": "string"
         },
         {
          "name": "input",
          "type": "object"
         }
        ]
       }
      }
     },
     {
      "id": "a43ed4d3-166e-4515-8d7d-a95b31de06e4",
      "name": "Go ahead?",
      "type": "n8n-nodes-base.if",
      "typeVersion": 2.2,
      "position": [
       440,
       0
      ],
      "parameters": {
       "conditions": {
        "options": {
         "caseSensitive": true,
         "leftValue": "",
         "typeValidation": "strict",
         "version": 2
        },
        "conditions": [
         {
          "id": "133aa6f4-b1ef-4fd6-8c6e-909c10a0d401",
          "leftValue": "={{ $json.go }}",
          "rightValue": "",
          "operator": {
           "type": "boolean",
           "operation": "true",
           "singleValue": true
          }
         }
        ],
        "combinator": "and"
       },
       "options": {}
      }
     },
     {
      "id": "a8ca35bc-1d64-4452-86fd-cd98c3ba03bf",
      "name": "Order it",
      "type": "n8n-nodes-base.executeWorkflow",
      "typeVersion": 1.2,
      "position": [
       680,
       0
      ],
      "parameters": {
       "workflowId": {
        "__rl": true,
        "mode": "list",
        "value": "hub-call",
        "cachedResultName": "Hub: Use a company system"
       },
       "workflowInputs": {
        "mappingMode": "defineBelow",
        "value": {
         "run": "={{ $('Start the run').first().json.run }}",
         "workflow": "warehouse-reorder-one",
         "action": "stock.order",
         "key": "={{ $('One item').first().json.item }}",
         "payload": "={{ { sku: $('One item').first().json.input.sku, item: $('One item').first().json.input.name, quantity: $('One item').first().json.input.order_quantity, total: $('One item').first().json.input.order_quantity * $('One item').first().json.input.unit_cost } }}"
        },
        "matchingColumns": [],
        "attemptToConvertTypes": false,
        "convertFieldsToString": false,
        "schema": [
         {
          "id": "run",
          "displayName": "run",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": false
         },
         {
          "id": "workflow",
          "displayName": "workflow",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": false
         },
         {
          "id": "action",
          "displayName": "action",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": false
         },
         {
          "id": "key",
          "displayName": "key",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": false
         },
         {
          "id": "requested_by",
          "displayName": "requested_by",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": true
         },
         {
          "id": "payload",
          "displayName": "payload",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "object",
          "removed": false
         }
        ]
       },
       "options": {}
      }
     },
     {
      "id": "7ab3b0d1-a16f-4041-873c-dce30ee86400",
      "name": "Was it ordered?",
      "type": "n8n-nodes-base.if",
      "typeVersion": 2.2,
      "position": [
       900,
       0
      ],
      "parameters": {
       "conditions": {
        "options": {
         "caseSensitive": true,
         "leftValue": "",
         "typeValidation": "strict",
         "version": 2
        },
        "conditions": [
         {
          "id": "b440953b-cdf8-484a-8645-20694c7051b2",
          "leftValue": "={{ $json.done }}",
          "rightValue": "",
          "operator": {
           "type": "boolean",
           "operation": "true",
           "singleValue": true
          }
         }
        ],
        "combinator": "and"
       },
       "options": {}
      }
     },
     {
      "id": "ac510102-2f83-46f7-8434-f80f9c4eca76",
      "name": "Tell the warehouse",
      "type": "n8n-nodes-base.executeWorkflow",
      "typeVersion": 1.2,
      "position": [
       1140,
       -80
      ],
      "parameters": {
       "workflowId": {
        "__rl": true,
        "mode": "list",
        "value": "hub-call",
        "cachedResultName": "Hub: Use a company system"
       },
       "workflowInputs": {
        "mappingMode": "defineBelow",
        "value": {
         "run": "={{ $('Start the run').first().json.run }}",
         "workflow": "warehouse-reorder-one",
         "action": "messages.chat",
         "key": "={{ $('One item').first().json.item }}",
         "payload": "={{ { channel: 'warehouse', text: 'Ordered ' + $('One item').first().json.input.order_quantity + ' × ' + $('One item').first().json.input.name + ' (' + $json.result.order + ').' } }}"
        },
        "matchingColumns": [],
        "attemptToConvertTypes": false,
        "convertFieldsToString": false,
        "schema": [
         {
          "id": "run",
          "displayName": "run",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": false
         },
         {
          "id": "workflow",
          "displayName": "workflow",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": false
         },
         {
          "id": "action",
          "displayName": "action",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": false
         },
         {
          "id": "key",
          "displayName": "key",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": false
         },
         {
          "id": "requested_by",
          "displayName": "requested_by",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": true
         },
         {
          "id": "payload",
          "displayName": "payload",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "object",
          "removed": false
         }
        ]
       },
       "options": {}
      }
     },
     {
      "id": "d6622b91-9821-4415-8f77-10c1f7f952a8",
      "name": "End the run",
      "type": "n8n-nodes-base.executeWorkflow",
      "typeVersion": 1.2,
      "position": [
       1380,
       0
      ],
      "parameters": {
       "workflowId": {
        "__rl": true,
        "mode": "list",
        "value": "hub-end",
        "cachedResultName": "Hub: End a run"
       },
       "workflowInputs": {
        "mappingMode": "defineBelow",
        "value": {
         "run": "={{ $('Start the run').first().json.run }}",
         "note": "={{ $('Was it ordered?').first().json.done ? 'Ordered.' : 'The warehouse lead said no.' }}"
        },
        "matchingColumns": [],
        "attemptToConvertTypes": false,
        "convertFieldsToString": false,
        "schema": [
         {
          "id": "run",
          "displayName": "run",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": false
         },
         {
          "id": "note",
          "displayName": "note",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": false
         }
        ]
       },
       "options": {}
      }
     }
    ],
    "connections": {
     "One item": {
      "main": [
       [
        {
         "node": "Start the run",
         "type": "main",
         "index": 0
        }
       ]
      ]
     },
     "Start the run": {
      "main": [
       [
        {
         "node": "Go ahead?",
         "type": "main",
         "index": 0
        }
       ]
      ]
     },
     "Go ahead?": {
      "main": [
       [
        {
         "node": "Order it",
         "type": "main",
         "index": 0
        }
       ]
      ]
     },
     "Order it": {
      "main": [
       [
        {
         "node": "Was it ordered?",
         "type": "main",
         "index": 0
        }
       ]
      ]
     },
     "Was it ordered?": {
      "main": [
       [
        {
         "node": "Tell the warehouse",
         "type": "main",
         "index": 0
        }
       ],
       [
        {
         "node": "End the run",
         "type": "main",
         "index": 0
        }
       ]
      ]
     },
     "Tell the warehouse": {
      "main": [
       [
        {
         "node": "End the run",
         "type": "main",
         "index": 0
        }
       ]
      ]
     }
    },
    "settings": {},
    "pinData": {},
    "tags": []
   }
  },
  {
   "title": "Changes its mind later: action picked while running",
   "workflow": {
    "id": "warehouse-reorder-one",
    "name": "Low stock orders: one item",
    "description": "Orders more of one item, once a week at most. Over $2,000, the warehouse lead decides first.",
    "active": false,
    "nodes": [
     {
      "id": "c142b7e5-f685-441d-8108-9cada355b49a",
      "name": "About",
      "type": "n8n-nodes-base.stickyNote",
      "typeVersion": 1,
      "position": [
       -40,
       -260
      ],
      "parameters": {
       "content": "## One low item\nAt most one order a week for each item. Over $2,000, the warehouse lead decides first.",
       "width": 760,
       "height": 120,
       "color": 5
      }
     },
     {
      "id": "aec5cb06-c23a-480f-8eeb-b36804ec8388",
      "name": "One item",
      "type": "n8n-nodes-base.executeWorkflowTrigger",
      "typeVersion": 1.1,
      "position": [
       0,
       0
      ],
      "parameters": {
       "inputSource": "workflowInputs",
       "workflowInputs": {
        "values": [
         {
          "name": "item",
          "type": "string"
         },
         {
          "name": "input",
          "type": "object"
         }
        ]
       }
      }
     },
     {
      "id": "3f876afe-e513-48cc-8b2b-1ee941fc04b3",
      "name": "Start the run",
      "type": "n8n-nodes-base.executeWorkflow",
      "typeVersion": 1.2,
      "position": [
       220,
       0
      ],
      "parameters": {
       "workflowId": {
        "__rl": true,
        "mode": "list",
        "value": "hub-start",
        "cachedResultName": "Hub: Start a run"
       },
       "workflowInputs": {
        "mappingMode": "defineBelow",
        "value": {
         "workflow": "warehouse-reorder-one",
         "item": "={{ $json.item }}",
         "execution": "={{ $execution.id }}",
         "input": "={{ $json.input }}"
        },
        "matchingColumns": [],
        "attemptToConvertTypes": false,
        "convertFieldsToString": false,
        "schema": [
         {
          "id": "workflow",
          "displayName": "workflow",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": false
         },
         {
          "id": "item",
          "displayName": "item",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": false
         },
         {
          "id": "execution",
          "displayName": "execution",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": false
         },
         {
          "id": "input",
          "displayName": "input",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "object",
          "removed": false
         }
        ]
       },
       "options": {}
      }
     },
     {
      "id": "a43ed4d3-166e-4515-8d7d-a95b31de06e4",
      "name": "Go ahead?",
      "type": "n8n-nodes-base.if",
      "typeVersion": 2.2,
      "position": [
       440,
       0
      ],
      "parameters": {
       "conditions": {
        "options": {
         "caseSensitive": true,
         "leftValue": "",
         "typeValidation": "strict",
         "version": 2
        },
        "conditions": [
         {
          "id": "133aa6f4-b1ef-4fd6-8c6e-909c10a0d401",
          "leftValue": "={{ $json.go }}",
          "rightValue": "",
          "operator": {
           "type": "boolean",
           "operation": "true",
           "singleValue": true
          }
         }
        ],
        "combinator": "and"
       },
       "options": {}
      }
     },
     {
      "id": "a8ca35bc-1d64-4452-86fd-cd98c3ba03bf",
      "name": "Order it",
      "type": "n8n-nodes-base.executeWorkflow",
      "typeVersion": 1.2,
      "position": [
       680,
       0
      ],
      "parameters": {
       "workflowId": {
        "__rl": true,
        "mode": "list",
        "value": "hub-call",
        "cachedResultName": "Hub: Use a company system"
       },
       "workflowInputs": {
        "mappingMode": "defineBelow",
        "value": {
         "run": "={{ $('Start the run').first().json.run }}",
         "workflow": "warehouse-reorder-one",
         "action": "={{ $json.what }}",
         "key": "={{ $('One item').first().json.item }}",
         "payload": "={{ { sku: $('One item').first().json.input.sku, item: $('One item').first().json.input.name, quantity: $('One item').first().json.input.order_quantity, total: $('One item').first().json.input.order_quantity * $('One item').first().json.input.unit_cost } }}"
        },
        "matchingColumns": [],
        "attemptToConvertTypes": false,
        "convertFieldsToString": false,
        "schema": [
         {
          "id": "run",
          "displayName": "run",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": false
         },
         {
          "id": "workflow",
          "displayName": "workflow",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": false
         },
         {
          "id": "action",
          "displayName": "action",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": false
         },
         {
          "id": "key",
          "displayName": "key",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": false
         },
         {
          "id": "requested_by",
          "displayName": "requested_by",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": true
         },
         {
          "id": "payload",
          "displayName": "payload",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "object",
          "removed": false
         }
        ]
       },
       "options": {}
      }
     },
     {
      "id": "7ab3b0d1-a16f-4041-873c-dce30ee86400",
      "name": "Was it ordered?",
      "type": "n8n-nodes-base.if",
      "typeVersion": 2.2,
      "position": [
       900,
       0
      ],
      "parameters": {
       "conditions": {
        "options": {
         "caseSensitive": true,
         "leftValue": "",
         "typeValidation": "strict",
         "version": 2
        },
        "conditions": [
         {
          "id": "b440953b-cdf8-484a-8645-20694c7051b2",
          "leftValue": "={{ $json.done }}",
          "rightValue": "",
          "operator": {
           "type": "boolean",
           "operation": "true",
           "singleValue": true
          }
         }
        ],
        "combinator": "and"
       },
       "options": {}
      }
     },
     {
      "id": "ac510102-2f83-46f7-8434-f80f9c4eca76",
      "name": "Tell the warehouse",
      "type": "n8n-nodes-base.executeWorkflow",
      "typeVersion": 1.2,
      "position": [
       1140,
       -80
      ],
      "parameters": {
       "workflowId": {
        "__rl": true,
        "mode": "list",
        "value": "hub-call",
        "cachedResultName": "Hub: Use a company system"
       },
       "workflowInputs": {
        "mappingMode": "defineBelow",
        "value": {
         "run": "={{ $('Start the run').first().json.run }}",
         "workflow": "warehouse-reorder-one",
         "action": "messages.chat",
         "key": "={{ $('One item').first().json.item }}",
         "payload": "={{ { channel: 'warehouse', text: 'Ordered ' + $('One item').first().json.input.order_quantity + ' × ' + $('One item').first().json.input.name + ' (' + $json.result.order + ').' } }}"
        },
        "matchingColumns": [],
        "attemptToConvertTypes": false,
        "convertFieldsToString": false,
        "schema": [
         {
          "id": "run",
          "displayName": "run",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": false
         },
         {
          "id": "workflow",
          "displayName": "workflow",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": false
         },
         {
          "id": "action",
          "displayName": "action",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": false
         },
         {
          "id": "key",
          "displayName": "key",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": false
         },
         {
          "id": "requested_by",
          "displayName": "requested_by",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": true
         },
         {
          "id": "payload",
          "displayName": "payload",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "object",
          "removed": false
         }
        ]
       },
       "options": {}
      }
     },
     {
      "id": "d6622b91-9821-4415-8f77-10c1f7f952a8",
      "name": "End the run",
      "type": "n8n-nodes-base.executeWorkflow",
      "typeVersion": 1.2,
      "position": [
       1380,
       0
      ],
      "parameters": {
       "workflowId": {
        "__rl": true,
        "mode": "list",
        "value": "hub-end",
        "cachedResultName": "Hub: End a run"
       },
       "workflowInputs": {
        "mappingMode": "defineBelow",
        "value": {
         "run": "={{ $('Start the run').first().json.run }}",
         "note": "={{ $('Was it ordered?').first().json.done ? 'Ordered.' : 'The warehouse lead said no.' }}"
        },
        "matchingColumns": [],
        "attemptToConvertTypes": false,
        "convertFieldsToString": false,
        "schema": [
         {
          "id": "run",
          "displayName": "run",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": false
         },
         {
          "id": "note",
          "displayName": "note",
          "required": false,
          "defaultMatch": false,
          "display": true,
          "canBeUsedToMatch": true,
          "type": "string",
          "removed": false
         }
        ]
       },
       "options": {}
      }
     }
    ],
    "connections": {
     "One item": {
      "main": [
       [
        {
         "node": "Start the run",
         "type": "main",
         "index": 0
        }
       ]
      ]
     },
     "Start the run": {
      "main": [
       [
        {
         "node": "Go ahead?",
         "type": "main",
         "index": 0
        }
       ]
      ]
     },
     "Go ahead?": {
      "main": [
       [
        {
         "node": "Order it",
         "type": "main",
         "index": 0
        }
       ]
      ]
     },
     "Order it": {
      "main": [
       [
        {
         "node": "Was it ordered?",
         "type": "main",
         "index": 0
        }
       ]
      ]
     },
     "Was it ordered?": {
      "main": [
       [
        {
         "node": "Tell the warehouse",
         "type": "main",
         "index": 0
        }
       ],
       [
        {
         "node": "End the run",
         "type": "main",
         "index": 0
        }
       ]
      ]
     },
     "Tell the warehouse": {
      "main": [
       [
        {
         "node": "End the run",
         "type": "main",
         "index": 0
        }
       ]
      ]
     }
    },
    "settings": {
     "executionOrder": "v1",
     "errorWorkflow": "hub-error"
    },
    "pinData": {},
    "tags": []
   }
  }
 ],
 "policy": {
  "workflows": {
   "finance-reminders": {
    "team": "finance",
    "owner": "Mere Tamihana",
    "title": "Overdue invoice reminders: start",
    "uses": [
     "finance.list_overdue"
    ]
   },
   "finance-reminders-one": {
    "team": "finance",
    "owner": "Mere Tamihana",
    "title": "Overdue invoice reminders: one invoice",
    "restart": true,
    "uses": [
     "messages.email",
     "messages.email_large_debt",
     "finance.add_note"
    ]
   },
   "people-leave": {
    "team": "people",
    "owner": "Arjun Patel",
    "title": "Leave requests: start",
    "uses": [
     "people.list_requests"
    ]
   },
   "people-leave-one": {
    "team": "people",
    "owner": "Arjun Patel",
    "title": "Leave requests: one request",
    "restart": true,
    "uses": [
     "people.book_leave",
     "messages.email"
    ]
   },
   "warehouse-reorder": {
    "team": "warehouse",
    "owner": "Sina Leota",
    "title": "Low stock orders: start",
    "uses": [
     "stock.list_low"
    ]
   },
   "warehouse-reorder-one": {
    "team": "warehouse",
    "owner": "Sina Leota",
    "title": "Low stock orders: one item",
    "restart": true,
    "uses": [
     "stock.order",
     "messages.chat"
    ]
   },
   "care-messages": {
    "team": "care",
    "owner": "Tom Hughes",
    "title": "Customer messages: start",
    "uses": [
     "support.list_messages"
    ]
   },
   "care-messages-one": {
    "team": "care",
    "owner": "Tom Hughes",
    "title": "Customer messages: one message",
    "restart": true,
    "ai_calls_per_run": 1,
    "uses": [
     "ai:sort_message",
     "support.open_ticket"
    ]
   }
  }
 },
 "blocks": [
  {
   "id": "hub-ai",
   "name": "Hub: Ask AI",
   "description": "The only way a team workflow may use an AI model. Sets money aside first, and accepts only answers from a fixed list.",
   "active": false,
   "nodes": [
    {
     "id": "7e3664e3-5c86-4a4a-8d5a-8c3e62b89fe4",
     "name": "Why",
     "type": "n8n-nodes-base.stickyNote",
     "typeVersion": 1,
     "position": [
      -40,
      -300
     ],
     "parameters": {
      "content": "## Ask AI\nThe most a call could cost is set aside from the team's monthly budget before it is sent. The answer must be one of the allowed answers. If there is no budget or no good answer, the workflow gets **ok: false** and carries on without AI.",
      "width": 700,
      "height": 170,
      "color": 4
     }
    },
    {
     "id": "a50cf7bf-6b31-445c-859e-01e4b8c6e949",
     "name": "Called by a workflow",
     "type": "n8n-nodes-base.executeWorkflowTrigger",
     "typeVersion": 1.1,
     "position": [
      0,
      0
     ],
     "parameters": {
      "inputSource": "workflowInputs",
      "workflowInputs": {
       "values": [
        {
         "name": "run",
         "type": "string"
        },
        {
         "name": "workflow",
         "type": "string"
        },
        {
         "name": "job",
         "type": "string"
        },
        {
         "name": "key",
         "type": "string"
        },
        {
         "name": "text",
         "type": "string"
        }
       ]
      }
     }
    },
    {
     "id": "562ab42d-8aac-4157-8683-62f8c52700aa",
     "name": "Ask the hub",
     "type": "n8n-nodes-base.postgres",
     "typeVersion": 2.6,
     "position": [
      220,
      0
     ],
     "parameters": {
      "operation": "executeQuery",
      "query": "select hub.begin_ai($1::jsonb) as r",
      "options": {
       "queryReplacement": "={{ [JSON.stringify($json)] }}"
      }
     },
     "credentials": {
      "postgres": {
       "id": "hub-records",
       "name": "Hub records"
      }
     }
    },
    {
     "id": "86a069df-74f3-4d62-886d-1a5c321a761c",
     "name": "What next?",
     "type": "n8n-nodes-base.switch",
     "typeVersion": 3.2,
     "position": [
      440,
      -40
     ],
     "parameters": {
      "rules": {
       "values": [
        {
         "conditions": {
          "options": {
           "caseSensitive": true,
           "leftValue": "",
           "typeValidation": "strict",
           "version": 2
          },
          "conditions": [
           {
            "id": "7a7adcb6-8944-47a3-8c36-a5d2bfd381ea",
            "leftValue": "={{ $json.r.next }}",
            "rightValue": "call",
            "operator": {
             "type": "string",
             "operation": "equals"
            }
           }
          ],
          "combinator": "and"
         },
         "renameOutput": true,
         "outputKey": "call"
        },
        {
         "conditions": {
          "options": {
           "caseSensitive": true,
           "leftValue": "",
           "typeValidation": "strict",
           "version": 2
          },
          "conditions": [
           {
            "id": "99eef989-e647-476c-8c77-e9b5468ae608",
            "leftValue": "={{ $json.r.next }}",
            "rightValue": "wait",
            "operator": {
             "type": "string",
             "operation": "equals"
            }
           }
          ],
          "combinator": "and"
         },
         "renameOutput": true,
         "outputKey": "wait"
        },
        {
         "conditions": {
          "options": {
           "caseSensitive": true,
           "leftValue": "",
           "typeValidation": "strict",
           "version": 2
          },
          "conditions": [
           {
            "id": "f2828581-a47b-4841-87b6-31f17de1da6a",
            "leftValue": "={{ $json.r.next }}",
            "rightValue": "done",
            "operator": {
             "type": "string",
             "operation": "equals"
            }
           }
          ],
          "combinator": "and"
         },
         "renameOutput": true,
         "outputKey": "done"
        },
        {
         "conditions": {
          "options": {
           "caseSensitive": true,
           "leftValue": "",
           "typeValidation": "strict",
           "version": 2
          },
          "conditions": [
           {
            "id": "427d4d30-efd9-471c-8249-c0a228ba5428",
            "leftValue": "={{ $json.r.next }}",
            "rightValue": "no_answer",
            "operator": {
             "type": "string",
             "operation": "equals"
            }
           }
          ],
          "combinator": "and"
         },
         "renameOutput": true,
         "outputKey": "no_answer"
        }
       ]
      },
      "options": {
       "fallbackOutput": "extra",
       "renameFallbackOutput": "fail"
      }
     }
    },
    {
     "id": "ddd4ae65-1de7-4c7b-8c85-346aa7462cc2",
     "name": "AI model",
     "type": "n8n-nodes-base.httpRequest",
     "typeVersion": 4.2,
     "position": [
      760,
      -160
     ],
     "parameters": {
      "method": "POST",
      "url": "={{ $json.r.url }}",
      "authentication": "genericCredentialType",
      "genericAuthType": "httpHeaderAuth",
      "sendHeaders": true,
      "headerParameters": {
       "parameters": [
        {
         "name": "anthropic-version",
         "value": "2026-10-21"
        }
       ]
      },
      "sendBody": true,
      "specifyBody": "json",
      "jsonBody": "={{ JSON.stringify($json.r.body) }}",
      "options": {
       "timeout": 110000,
       "response": {
        "response": {
         "fullResponse": true,
         "neverError": true,
         "responseFormat": "text"
        }
       }
      }
     },
     "credentials": {
      "httpHeaderAuth": {
       "id": "hub-ai-key",
       "name": "AI key"
      }
     },
     "onError": "continueRegularOutput"
    },
    {
     "id": "f8a3fb96-2d9f-44fc-8e41-fcd8ddf4feb5",
     "name": "Read the answer",
     "type": "n8n-nodes-base.code",
     "typeVersion": 2,
     "position": [
      980,
      -160
     ],
     "parameters": {
      "jsCode": "// Boils any kind of answer, or no answer, down to the few facts the hub needs.\nconst a = $input.first().json\nlet body = null\ntry { body = JSON.parse(a.data) } catch { /* not JSON, which the hub treats as an unclear answer */ }\nconst http = a.statusCode ?? null\nconst e = a.error || {}\nreturn [{ json: {\n  ai_call: $('What next?').first().json.r.ai_call,\n  http: http !== null && http < 300 && body === null ? 599 : http,\n  body,\n  error: http === null ? [e.code, e.cause?.code, e.message, typeof e === 'string' ? e : ''].filter(Boolean).join(' ') : '',\n  retry_after: Number(a.headers?.['retry-after']) || null,\n} }]"
     }
    },
    {
     "id": "b6d6aa9b-fd91-42d5-8651-47f34cf6e6a6",
     "name": "Tell the hub",
     "type": "n8n-nodes-base.postgres",
     "typeVersion": 2.6,
     "position": [
      1200,
      -160
     ],
     "parameters": {
      "operation": "executeQuery",
      "query": "select hub.finish_ai($1::jsonb) as r",
      "options": {
       "queryReplacement": "={{ [JSON.stringify($json)] }}"
      }
     },
     "credentials": {
      "postgres": {
       "id": "hub-records",
       "name": "Hub records"
      }
     }
    },
    {
     "id": "ea6d4d76-d03b-47ae-81fd-8ad507afcb80",
     "name": "Wait, then try again",
     "type": "n8n-nodes-base.wait",
     "typeVersion": 1.1,
     "position": [
      760,
      40
     ],
     "parameters": {
      "amount": "={{ $json.r.wait_s }}",
      "unit": "seconds"
     }
    },
    {
     "id": "d5537c1a-03f4-4760-808d-c9a8f6246e47",
     "name": "Next try",
     "type": "n8n-nodes-base.postgres",
     "typeVersion": 2.6,
     "position": [
      980,
      40
     ],
     "parameters": {
      "operation": "executeQuery",
      "query": "select hub.begin_ai($1::jsonb) as r",
      "options": {
       "queryReplacement": "={{ [JSON.stringify({ ...$('Called by a workflow').first().json, ai_call: $json.r.ai_call })] }}"
      }
     },
     "credentials": {
      "postgres": {
       "id": "hub-records",
       "name": "Hub records"
      }
     }
    },
    {
     "id": "aee924dd-7020-4f18-8276-2943996cdc1c",
     "name": "Answer",
     "type": "n8n-nodes-base.set",
     "typeVersion": 3.4,
     "position": [
      760,
      220
     ],
     "parameters": {
      "mode": "raw",
      "jsonOutput": "={{ { ok: true, answer: $json.r.answer } }}",
      "options": {}
     }
    },
    {
     "id": "c5edbc03-759c-4e15-8817-145e265e6ff3",
     "name": "No answer",
     "type": "n8n-nodes-base.set",
     "typeVersion": 3.4,
     "position": [
      760,
      380
     ],
     "parameters": {
      "mode": "raw",
      "jsonOutput": "={{ { ok: false, answer: null, why: $json.r.why } }}",
      "options": {}
     }
    },
    {
     "id": "b8693a9c-c6cc-46ad-871e-afe000c0fa61",
     "name": "Refused",
     "type": "n8n-nodes-base.stopAndError",
     "typeVersion": 1,
     "position": [
      760,
      540
     ],
     "parameters": {
      "errorMessage": "={{ $json.r.why }}"
     }
    }
   ],
   "connections": {
    "Called by a workflow": {
     "main": [
      [
       {
        "node": "Ask the hub",
        "type": "main",
        "index": 0
       }
      ]
     ]
    },
    "Ask the hub": {
     "main": [
      [
       {
        "node": "What next?",
        "type": "main",
        "index": 0
       }
      ]
     ]
    },
    "What next?": {
     "main": [
      [
       {
        "node": "AI model",
        "type": "main",
        "index": 0
       }
      ],
      [
       {
        "node": "Wait, then try again",
        "type": "main",
        "index": 0
       }
      ],
      [
       {
        "node": "Answer",
        "type": "main",
        "index": 0
       }
      ],
      [
       {
        "node": "No answer",
        "type": "main",
        "index": 0
       }
      ],
      [
       {
        "node": "Refused",
        "type": "main",
        "index": 0
       }
      ]
     ]
    },
    "AI model": {
     "main": [
      [
       {
        "node": "Read the answer",
        "type": "main",
        "index": 0
       }
      ]
     ]
    },
    "Read the answer": {
     "main": [
      [
       {
        "node": "Tell the hub",
        "type": "main",
        "index": 0
       }
      ]
     ]
    },
    "Tell the hub": {
     "main": [
      [
       {
        "node": "What next?",
        "type": "main",
        "index": 0
       }
      ]
     ]
    },
    "Wait, then try again": {
     "main": [
      [
       {
        "node": "Next try",
        "type": "main",
        "index": 0
       }
      ]
     ]
    },
    "Next try": {
     "main": [
      [
       {
        "node": "What next?",
        "type": "main",
        "index": 0
       }
      ]
     ]
    }
   },
   "settings": {
    "executionOrder": "v1"
   },
   "pinData": {},
   "tags": []
  },
  {
   "id": "hub-call",
   "name": "Hub: Use a company system",
   "description": "The only way a team workflow may read from or change a company system.",
   "active": false,
   "nodes": [
    {
     "id": "48eecaa0-c63f-4af1-8334-8aa1a717e5c5",
     "name": "Why",
     "type": "n8n-nodes-base.stickyNote",
     "typeVersion": 1,
     "position": [
      -40,
      -480
     ],
     "parameters": {
      "content": "## Use a company system\nThe only way in. The hub checks the workflow may do this, asks a person when the rules say so, makes each change once, retries with longer and longer gaps, leaves a failing system alone, and writes everything down.\n\nAll the rules are in the database functions, so two runs at the same moment cannot both slip through.",
      "width": 760,
      "height": 200,
      "color": 4
     }
    },
    {
     "id": "c0fd8687-7e72-4218-85ba-d27c4b7ad64b",
     "name": "Called by a workflow",
     "type": "n8n-nodes-base.executeWorkflowTrigger",
     "typeVersion": 1.1,
     "position": [
      0,
      0
     ],
     "parameters": {
      "inputSource": "workflowInputs",
      "workflowInputs": {
       "values": [
        {
         "name": "run",
         "type": "string"
        },
        {
         "name": "workflow",
         "type": "string"
        },
        {
         "name": "action",
         "type": "string"
        },
        {
         "name": "key",
         "type": "string"
        },
        {
         "name": "requested_by",
         "type": "string"
        },
        {
         "name": "payload",
         "type": "object"
        }
       ]
      }
     }
    },
    {
     "id": "e8374bc6-2644-4d65-8416-ae5d0565490e",
     "name": "Ask the hub",
     "type": "n8n-nodes-base.postgres",
     "typeVersion": 2.6,
     "position": [
      220,
      0
     ],
     "parameters": {
      "operation": "executeQuery",
      "query": "select hub.begin_step($1::jsonb) as r",
      "options": {
       "queryReplacement": "={{ [JSON.stringify($json)] }}"
      }
     },
     "credentials": {
      "postgres": {
       "id": "hub-records",
       "name": "Hub records"
      }
     }
    },
    {
     "id": "e72857ba-079c-456b-8123-0a4f889c5295",
     "name": "What next?",
     "type": "n8n-nodes-base.switch",
     "typeVersion": 3.2,
     "position": [
      460,
      -40
     ],
     "parameters": {
      "rules": {
       "values": [
        {
         "conditions": {
          "options": {
           "caseSensitive": true,
           "leftValue": "",
           "typeValidation": "strict",
           "version": 2
          },
          "conditions": [
           {
            "id": "7a7adcb6-8944-47a3-8c36-a5d2bfd381ea",
            "leftValue": "={{ $json.r.next }}",
            "rightValue": "call",
            "operator": {
             "type": "string",
             "operation": "equals"
            }
           }
          ],
          "combinator": "and"
         },
         "renameOutput": true,
         "outputKey": "call"
        },
        {
         "conditions": {
          "options": {
           "caseSensitive": true,
           "leftValue": "",
           "typeValidation": "strict",
           "version": 2
          },
          "conditions": [
           {
            "id": "99eef989-e647-476c-8c77-e9b5468ae608",
            "leftValue": "={{ $json.r.next }}",
            "rightValue": "wait",
            "operator": {
             "type": "string",
             "operation": "equals"
            }
           }
          ],
          "combinator": "and"
         },
         "renameOutput": true,
         "outputKey": "wait"
        },
        {
         "conditions": {
          "options": {
           "caseSensitive": true,
           "leftValue": "",
           "typeValidation": "strict",
           "version": 2
          },
          "conditions": [
           {
            "id": "845f3078-a64c-4d56-80ea-a5f5e636f2f7",
            "leftValue": "={{ $json.r.next }}",
            "rightValue": "ask",
            "operator": {
             "type": "string",
             "operation": "equals"
            }
           }
          ],
          "combinator": "and"
         },
         "renameOutput": true,
         "outputKey": "ask"
        },
        {
         "conditions": {
          "options": {
           "caseSensitive": true,
           "leftValue": "",
           "typeValidation": "strict",
           "version": 2
          },
          "conditions": [
           {
            "id": "f2828581-a47b-4841-87b6-31f17de1da6a",
            "leftValue": "={{ $json.r.next }}",
            "rightValue": "done",
            "operator": {
             "type": "string",
             "operation": "equals"
            }
           }
          ],
          "combinator": "and"
         },
         "renameOutput": true,
         "outputKey": "done"
        },
        {
         "conditions": {
          "options": {
           "caseSensitive": true,
           "leftValue": "",
           "typeValidation": "strict",
           "version": 2
          },
          "conditions": [
           {
            "id": "a03b6ef9-b698-4dde-8637-9848154020d7",
            "leftValue": "={{ $json.r.next }}",
            "rightValue": "declined",
            "operator": {
             "type": "string",
             "operation": "equals"
            }
           }
          ],
          "combinator": "and"
         },
         "renameOutput": true,
         "outputKey": "declined"
        }
       ]
      },
      "options": {
       "fallbackOutput": "extra",
       "renameFallbackOutput": "fail"
      }
     }
    },
    {
     "id": "c8c5bf9f-93ac-4cef-8231-19eca99d43d5",
     "name": "Which system?",
     "type": "n8n-nodes-base.switch",
     "typeVersion": 3.2,
     "position": [
      760,
      -340
     ],
     "parameters": {
      "rules": {
       "values": [
        {
         "conditions": {
          "options": {
           "caseSensitive": true,
           "leftValue": "",
           "typeValidation": "strict",
           "version": 2
          },
          "conditions": [
           {
            "id": "d693c478-3848-4610-83b4-ecea7b32557b",
            "leftValue": "={{ $json.r.system }}",
            "rightValue": "finance",
            "operator": {
             "type": "string",
             "operation": "equals"
            }
           }
          ],
          "combinator": "and"
         },
         "renameOutput": true,
         "outputKey": "finance"
        },
        {
         "conditions": {
          "options": {
           "caseSensitive": true,
           "leftValue": "",
           "typeValidation": "strict",
           "version": 2
          },
          "conditions": [
           {
            "id": "5c8f3379-d1df-4256-8640-18750def31d0",
            "leftValue": "={{ $json.r.system }}",
            "rightValue": "people",
            "operator": {
             "type": "string",
             "operation": "equals"
            }
           }
          ],
          "combinator": "and"
         },
         "renameOutput": true,
         "outputKey": "people"
        },
        {
         "conditions": {
          "options": {
           "caseSensitive": true,
           "leftValue": "",
           "typeValidation": "strict",
           "version": 2
          },
          "conditions": [
           {
            "id": "84355633-b86c-4893-8607-5d6c30ea68c6",
            "leftValue": "={{ $json.r.system }}",
            "rightValue": "stock",
            "operator": {
             "type": "string",
             "operation": "equals"
            }
           }
          ],
          "combinator": "and"
         },
         "renameOutput": true,
         "outputKey": "stock"
        },
        {
         "conditions": {
          "options": {
           "caseSensitive": true,
           "leftValue": "",
           "typeValidation": "strict",
           "version": 2
          },
          "conditions": [
           {
            "id": "1f0add41-1083-4256-8124-d31be6aad38e",
            "leftValue": "={{ $json.r.system }}",
            "rightValue": "support",
            "operator": {
             "type": "string",
             "operation": "equals"
            }
           }
          ],
          "combinator": "and"
         },
         "renameOutput": true,
         "outputKey": "support"
        },
        {
         "conditions": {
          "options": {
           "caseSensitive": true,
           "leftValue": "",
           "typeValidation": "strict",
           "version": 2
          },
          "conditions": [
           {
            "id": "b034b5b0-b7c0-4dad-85e9-bba64d5c12a0",
            "leftValue": "={{ $json.r.system }}",
            "rightValue": "messages",
            "operator": {
             "type": "string",
             "operation": "equals"
            }
           }
          ],
          "combinator": "and"
         },
         "renameOutput": true,
         "outputKey": "messages"
        }
       ]
      },
      "options": {
       "fallbackOutput": "none"
      }
     }
    },
    {
     "id": "febd15bc-3d64-4048-8279-eb24c50fe35b",
     "name": "Finance system",
     "type": "n8n-nodes-base.httpRequest",
     "typeVersion": 4.2,
     "position": [
      1020,
      -620
     ],
     "parameters": {
      "method": "={{ $json.r.method }}",
      "url": "={{ $json.r.url }}",
      "authentication": "genericCredentialType",
      "genericAuthType": "httpBearerAuth",
      "sendHeaders": true,
      "headerParameters": {
       "parameters": [
        {
         "name": "Idempotency-Key",
         "value": "={{ encodeURIComponent($json.r.idempotency_key) }}"
        }
       ]
      },
      "sendBody": true,
      "specifyBody": "json",
      "jsonBody": "={{ JSON.stringify($json.r.body) }}",
      "options": {
       "timeout": "={{ $json.r.timeout_ms }}",
       "redirect": {
        "redirect": {
         "followRedirects": false
        }
       },
       "response": {
        "response": {
         "fullResponse": true,
         "neverError": true,
         "responseFormat": "text"
        }
       }
      }
     },
     "credentials": {
      "httpBearerAuth": {
       "id": "hub-finance",
       "name": "Finance system key"
      }
     },
     "onError": "continueRegularOutput"
    },
    {
     "id": "0f25b52f-1a77-4b92-8155-9fdb704db028",
     "name": "People system",
     "type": "n8n-nodes-base.httpRequest",
     "typeVersion": 4.2,
     "position": [
      1020,
      -470
     ],
     "parameters": {
      "method": "={{ $json.r.method }}",
      "url": "={{ $json.r.url }}",
      "authentication": "genericCredentialType",
      "genericAuthType": "httpBearerAuth",
      "sendHeaders": true,
      "headerParameters": {
       "parameters": [
        {
         "name": "Idempotency-Key",
         "value": "={{ encodeURIComponent($json.r.idempotency_key) }}"
        }
       ]
      },
      "sendBody": true,
      "specifyBody": "json",
      "jsonBody": "={{ JSON.stringify($json.r.body) }}",
      "options": {
       "timeout": "={{ $json.r.timeout_ms }}",
       "redirect": {
        "redirect": {
         "followRedirects": false
        }
       },
       "response": {
        "response": {
         "fullResponse": true,
         "neverError": true,
         "responseFormat": "text"
        }
       }
      }
     },
     "credentials": {
      "httpBearerAuth": {
       "id": "hub-people",
       "name": "People system key"
      }
     },
     "onError": "continueRegularOutput"
    },
    {
     "id": "7c771bb0-e654-4129-8378-d018deb9ed0e",
     "name": "Stock system",
     "type": "n8n-nodes-base.httpRequest",
     "typeVersion": 4.2,
     "position": [
      1020,
      -320
     ],
     "parameters": {
      "method": "={{ $json.r.method }}",
      "url": "={{ $json.r.url }}",
      "authentication": "genericCredentialType",
      "genericAuthType": "httpBearerAuth",
      "sendHeaders": true,
      "headerParameters": {
       "parameters": [
        {
         "name": "Idempotency-Key",
         "value": "={{ encodeURIComponent($json.r.idempotency_key) }}"
        }
       ]
      },
      "sendBody": true,
      "specifyBody": "json",
      "jsonBody": "={{ JSON.stringify($json.r.body) }}",
      "options": {
       "timeout": "={{ $json.r.timeout_ms }}",
       "redirect": {
        "redirect": {
         "followRedirects": false
        }
       },
       "response": {
        "response": {
         "fullResponse": true,
         "neverError": true,
         "responseFormat": "text"
        }
       }
      }
     },
     "credentials": {
      "httpBearerAuth": {
       "id": "hub-stock",
       "name": "Stock system key"
      }
     },
     "onError": "continueRegularOutput"
    },
    {
     "id": "bfaa63ac-889f-4a17-8c22-21010deb2d54",
     "name": "Support desk",
     "type": "n8n-nodes-base.httpRequest",
     "typeVersion": 4.2,
     "position": [
      1020,
      -170
     ],
     "parameters": {
      "method": "={{ $json.r.method }}",
      "url": "={{ $json.r.url }}",
      "authentication": "genericCredentialType",
      "genericAuthType": "httpBearerAuth",
      "sendHeaders": true,
      "headerParameters": {
       "parameters": [
        {
         "name": "Idempotency-Key",
         "value": "={{ encodeURIComponent($json.r.idempotency_key) }}"
        }
       ]
      },
      "sendBody": true,
      "specifyBody": "json",
      "jsonBody": "={{ JSON.stringify($json.r.body) }}",
      "options": {
       "timeout": "={{ $json.r.timeout_ms }}",
       "redirect": {
        "redirect": {
         "followRedirects": false
        }
       },
       "response": {
        "response": {
         "fullResponse": true,
         "neverError": true,
         "responseFormat": "text"
        }
       }
      }
     },
     "credentials": {
      "httpBearerAuth": {
       "id": "hub-support",
       "name": "Support desk key"
      }
     },
     "onError": "continueRegularOutput"
    },
    {
     "id": "7d3f15c0-6ece-440f-8fda-9e948429053d",
     "name": "Email and chat",
     "type": "n8n-nodes-base.httpRequest",
     "typeVersion": 4.2,
     "position": [
      1020,
      -20
     ],
     "parameters": {
      "method": "={{ $json.r.method }}",
      "url": "={{ $json.r.url }}",
      "authentication": "genericCredentialType",
      "genericAuthType": "httpBearerAuth",
      "sendHeaders": true,
      "headerParameters": {
       "parameters": [
        {
         "name": "Idempotency-Key",
         "value": "={{ encodeURIComponent($json.r.idempotency_key) }}"
        }
       ]
      },
      "sendBody": true,
      "specifyBody": "json",
      "jsonBody": "={{ JSON.stringify($json.r.body) }}",
      "options": {
       "timeout": "={{ $json.r.timeout_ms }}",
       "redirect": {
        "redirect": {
         "followRedirects": false
        }
       },
       "response": {
        "response": {
         "fullResponse": true,
         "neverError": true,
         "responseFormat": "text"
        }
       }
      }
     },
     "credentials": {
      "httpBearerAuth": {
       "id": "hub-messages",
       "name": "Email and chat key"
      }
     },
     "onError": "continueRegularOutput"
    },
    {
     "id": "f880b190-2142-457d-837a-4e920b5aa6be",
     "name": "Read the answer",
     "type": "n8n-nodes-base.code",
     "typeVersion": 2,
     "position": [
      1280,
      -320
     ],
     "parameters": {
      "jsCode": "// Boils any kind of answer, or no answer, down to the few facts the hub needs.\nconst a = $input.first().json\nlet body = null\ntry { body = JSON.parse(a.data) } catch { /* not JSON, which the hub treats as an unclear answer */ }\nconst http = a.statusCode ?? null\nconst e = a.error || {}\nreturn [{ json: {\n  step: $('What next?').first().json.r.step,\n  http: http !== null && http < 300 && body === null ? 599 : http,\n  body,\n  error: http === null ? [e.code, e.cause?.code, e.message, typeof e === 'string' ? e : ''].filter(Boolean).join(' ') : '',\n  retry_after: Number(a.headers?.['retry-after']) || null,\n} }]"
     }
    },
    {
     "id": "2d840562-b5ab-4fb1-88cb-03048c87c14c",
     "name": "Tell the hub",
     "type": "n8n-nodes-base.postgres",
     "typeVersion": 2.6,
     "position": [
      1500,
      -320
     ],
     "parameters": {
      "operation": "executeQuery",
      "query": "select hub.finish_try($1::jsonb) as r",
      "options": {
       "queryReplacement": "={{ [JSON.stringify($json)] }}"
      }
     },
     "credentials": {
      "postgres": {
       "id": "hub-records",
       "name": "Hub records"
      }
     }
    },
    {
     "id": "9891d472-9719-46d5-8778-cbb71c4932aa",
     "name": "Wait, then try again",
     "type": "n8n-nodes-base.wait",
     "typeVersion": 1.1,
     "position": [
      1020,
      160
     ],
     "parameters": {
      "amount": "={{ $json.r.wait_s }}",
      "unit": "seconds"
     }
    },
    {
     "id": "268f8d01-12be-4662-8f71-97da2858644c",
     "name": "Next try",
     "type": "n8n-nodes-base.postgres",
     "typeVersion": 2.6,
     "position": [
      1280,
      160
     ],
     "parameters": {
      "operation": "executeQuery",
      "query": "select hub.again($1::jsonb) as r",
      "options": {
       "queryReplacement": "={{ [JSON.stringify($json.r)] }}"
      }
     },
     "credentials": {
      "postgres": {
       "id": "hub-records",
       "name": "Hub records"
      }
     }
    },
    {
     "id": "6b6a41e3-de95-43da-831f-881450b4e1c5",
     "name": "Put it on the desk",
     "type": "n8n-nodes-base.postgres",
     "typeVersion": 2.6,
     "position": [
      760,
      340
     ],
     "parameters": {
      "operation": "executeQuery",
      "query": "select hub.waiting($1::jsonb) as r",
      "options": {
       "queryReplacement": "={{ [JSON.stringify({ ...$json.r, resume_url: $execution.resumeUrl })] }}"
      }
     },
     "credentials": {
      "postgres": {
       "id": "hub-records",
       "name": "Hub records"
      }
     }
    },
    {
     "id": "aee3c039-8017-4cf5-8a4f-4daf5c99365d",
     "name": "Wait for a person",
     "type": "n8n-nodes-base.wait",
     "typeVersion": 1.1,
     "position": [
      1020,
      340
     ],
     "parameters": {
      "resume": "webhook",
      "limitWaitTime": true,
      "limitType": "afterTimeInterval",
      "resumeAmount": "={{ $json.r.wait_s + 5 }}",
      "resumeUnit": "seconds",
      "options": {}
     },
     "webhookId": "5b9bdd4e-72df-4c44-8925-f2885332a097"
    },
    {
     "id": "0d63289b-b49f-48d7-8d7d-1bdaad15df46",
     "name": "Read the decision",
     "type": "n8n-nodes-base.postgres",
     "typeVersion": 2.6,
     "position": [
      1280,
      340
     ],
     "parameters": {
      "operation": "executeQuery",
      "query": "select hub.again($1::jsonb) as r",
      "options": {
       "queryReplacement": "={{ [JSON.stringify({ step: $('Put it on the desk').first().json.r.step })] }}"
      }
     },
     "credentials": {
      "postgres": {
       "id": "hub-records",
       "name": "Hub records"
      }
     }
    },
    {
     "id": "23505f1d-1011-4804-821d-788e79920407",
     "name": "Done",
     "type": "n8n-nodes-base.set",
     "typeVersion": 3.4,
     "position": [
      760,
      520
     ],
     "parameters": {
      "mode": "raw",
      "jsonOutput": "={{ { ok: true, done: true, result: $json.r.result } }}",
      "options": {}
     }
    },
    {
     "id": "b04e5ce8-a5c0-4a21-826d-5a158df60d69",
     "name": "Declined by a person",
     "type": "n8n-nodes-base.set",
     "typeVersion": 3.4,
     "position": [
      760,
      680
     ],
     "parameters": {
      "mode": "raw",
      "jsonOutput": "={{ { ok: true, done: false, why: $json.r.why } }}",
      "options": {}
     }
    },
    {
     "id": "5cbcb69e-891f-4c0d-8c98-e2565d5601e1",
     "name": "Failed or refused",
     "type": "n8n-nodes-base.stopAndError",
     "typeVersion": 1,
     "position": [
      760,
      840
     ],
     "parameters": {
      "errorMessage": "={{ $json.r.why }}"
     }
    }
   ],
   "connections": {
    "Called by a workflow": {
     "main": [
      [
       {
        "node": "Ask the hub",
        "type": "main",
        "index": 0
       }
      ]
     ]
    },
    "Ask the hub": {
     "main": [
      [
       {
        "node": "What next?",
        "type": "main",
        "index": 0
       }
      ]
     ]
    },
    "What next?": {
     "main": [
      [
       {
        "node": "Which system?",
        "type": "main",
        "index": 0
       }
      ],
      [
       {
        "node": "Wait, then try again",
        "type": "main",
        "index": 0
       }
      ],
      [
       {
        "node": "Put it on the desk",
        "type": "main",
        "index": 0
       }
      ],
      [
       {
        "node": "Done",
        "type": "main",
        "index": 0
       }
      ],
      [
       {
        "node": "Declined by a person",
        "type": "main",
        "index": 0
       }
      ],
      [
       {
        "node": "Failed or refused",
        "type": "main",
        "index": 0
       }
      ]
     ]
    },
    "Which system?": {
     "main": [
      [
       {
        "node": "Finance system",
        "type": "main",
        "index": 0
       }
      ],
      [
       {
        "node": "People system",
        "type": "main",
        "index": 0
       }
      ],
      [
       {
        "node": "Stock system",
        "type": "main",
        "index": 0
       }
      ],
      [
       {
        "node": "Support desk",
        "type": "main",
        "index": 0
       }
      ],
      [
       {
        "node": "Email and chat",
        "type": "main",
        "index": 0
       }
      ]
     ]
    },
    "Finance system": {
     "main": [
      [
       {
        "node": "Read the answer",
        "type": "main",
        "index": 0
       }
      ]
     ]
    },
    "People system": {
     "main": [
      [
       {
        "node": "Read the answer",
        "type": "main",
        "index": 0
       }
      ]
     ]
    },
    "Stock system": {
     "main": [
      [
       {
        "node": "Read the answer",
        "type": "main",
        "index": 0
       }
      ]
     ]
    },
    "Support desk": {
     "main": [
      [
       {
        "node": "Read the answer",
        "type": "main",
        "index": 0
       }
      ]
     ]
    },
    "Email and chat": {
     "main": [
      [
       {
        "node": "Read the answer",
        "type": "main",
        "index": 0
       }
      ]
     ]
    },
    "Read the answer": {
     "main": [
      [
       {
        "node": "Tell the hub",
        "type": "main",
        "index": 0
       }
      ]
     ]
    },
    "Tell the hub": {
     "main": [
      [
       {
        "node": "What next?",
        "type": "main",
        "index": 0
       }
      ]
     ]
    },
    "Wait, then try again": {
     "main": [
      [
       {
        "node": "Next try",
        "type": "main",
        "index": 0
       }
      ]
     ]
    },
    "Next try": {
     "main": [
      [
       {
        "node": "What next?",
        "type": "main",
        "index": 0
       }
      ]
     ]
    },
    "Put it on the desk": {
     "main": [
      [
       {
        "node": "Wait for a person",
        "type": "main",
        "index": 0
       }
      ]
     ]
    },
    "Wait for a person": {
     "main": [
      [
       {
        "node": "Read the decision",
        "type": "main",
        "index": 0
       }
      ]
     ]
    },
    "Read the decision": {
     "main": [
      [
       {
        "node": "What next?",
        "type": "main",
        "index": 0
       }
      ]
     ]
    }
   },
   "settings": {
    "executionOrder": "v1"
   },
   "pinData": {},
   "tags": []
  },
  {
   "id": "hub-desk",
   "name": "Hub: Desk",
   "description": "One page for people: what is waiting for a decision, and how every automation is doing.",
   "active": false,
   "nodes": [
    {
     "id": "c5eea9bb-a26a-4403-88cb-3c729cc68e94",
     "name": "Why",
     "type": "n8n-nodes-base.stickyNote",
     "typeVersion": 1,
     "position": [
      -40,
      -240
     ],
     "parameters": {
      "content": "## Desk\nOne page for people, at **/webhook/desk**. The page needs a shared sign-in. Each decision also needs the person's own code, and the hub checks they hold the right role and did not ask for it themselves.",
      "width": 700,
      "height": 150,
      "color": 4
     }
    },
    {
     "id": "627f479d-90a4-416c-8b4c-abd552f09dd9",
     "name": "Open the desk",
     "type": "n8n-nodes-base.webhook",
     "typeVersion": 2,
     "position": [
      0,
      0
     ],
     "parameters": {
      "httpMethod": "GET",
      "path": "desk",
      "authentication": "basicAuth",
      "responseMode": "responseNode",
      "options": {}
     },
     "webhookId": "88a0708d-590b-4d20-8e07-096854b772eb",
     "credentials": {
      "httpBasicAuth": {
       "id": "hub-desk",
       "name": "Hub desk sign-in"
      }
     }
    },
    {
     "id": "344cb31b-7672-4ecc-895c-0722439c5734",
     "name": "Press a button",
     "type": "n8n-nodes-base.webhook",
     "typeVersion": 2,
     "position": [
      0,
      220
     ],
     "parameters": {
      "httpMethod": "POST",
      "path": "desk",
      "authentication": "basicAuth",
      "responseMode": "responseNode",
      "options": {}
     },
     "webhookId": "a4484782-7ca4-49e0-8a50-09c32f04def3",
     "credentials": {
      "httpBasicAuth": {
       "id": "hub-desk",
       "name": "Hub desk sign-in"
      }
     }
    },
    {
     "id": "b72892cc-a051-4206-8313-41c76e10d539",
     "name": "Record the decision",
     "type": "n8n-nodes-base.postgres",
     "typeVersion": 2.6,
     "position": [
      220,
      220
     ],
     "parameters": {
      "operation": "executeQuery",
      "query": "select hub.decide($1::jsonb) as r",
      "options": {
       "queryReplacement": "={{ [JSON.stringify($json.body)] }}"
      }
     },
     "credentials": {
      "postgres": {
       "id": "hub-records",
       "name": "Hub records"
      }
     }
    },
    {
     "id": "cc1fe00e-3b84-461f-8027-73e8167165f6",
     "name": "Was it accepted?",
     "type": "n8n-nodes-base.if",
     "typeVersion": 2.2,
     "position": [
      440,
      220
     ],
     "parameters": {
      "conditions": {
       "options": {
        "caseSensitive": true,
        "leftValue": "",
        "typeValidation": "strict",
        "version": 2
       },
       "conditions": [
        {
         "id": "e8a39097-ab10-402f-82f6-6033efbb5f60",
         "leftValue": "={{ !!$json.r.resume_url }}",
         "rightValue": "",
         "operator": {
          "type": "boolean",
          "operation": "true",
          "singleValue": true
         }
        }
       ],
       "combinator": "and"
      },
      "options": {}
     }
    },
    {
     "id": "b4415e79-672f-445d-8895-f386578fd7e4",
     "name": "Wake the workflow",
     "type": "n8n-nodes-base.httpRequest",
     "typeVersion": 4.2,
     "position": [
      660,
      140
     ],
     "parameters": {
      "url": "={{ $json.r.resume_url }}",
      "options": {
       "timeout": 10000
      }
     },
     "onError": "continueRegularOutput"
    },
    {
     "id": "e0a558e1-a144-4d92-80a8-f8a2a6c51279",
     "name": "What is going on",
     "type": "n8n-nodes-base.postgres",
     "typeVersion": 2.6,
     "position": [
      880,
      0
     ],
     "parameters": {
      "operation": "executeQuery",
      "query": "select hub.desk($1::jsonb) as r",
      "options": {
       "queryReplacement": "={{ [JSON.stringify({})] }}"
      }
     },
     "credentials": {
      "postgres": {
       "id": "hub-records",
       "name": "Hub records"
      }
     },
     "executeOnce": true
    },
    {
     "id": "a65b7b1c-a082-4e11-8b69-52fdb6086335",
     "name": "Draw the page",
     "type": "n8n-nodes-base.code",
     "typeVersion": 2,
     "position": [
      1100,
      0
     ],
     "parameters": {
      "jsCode": "// Draws the desk. Every value is escaped, because requests can hold text that customers wrote.\nconst d = $('What is going on').first().json.r\nconst said = $('Record the decision').isExecuted ? $('Record the decision').first().json.r : null\nconst e = (v) => String(v ?? '').replace(/[&<>\"']/g, (c) => `&#${c.charCodeAt(0)};`)\nconst ago = (t) => { const m = Math.round((Date.now() - new Date(t)) / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : `${Math.round(m / 60)} h ago` }\nconst show = (p) => Object.entries(p).map(([k, v]) => `<tr><th>${e(k.replaceAll('_', ' '))}<\/th><td>${e(typeof v === 'object' ? JSON.stringify(v) : v)}<\/td><\/tr>`).join('')\nconst buttons = { approve: [['yes', 'Approve'], ['no', 'Decline']], unsure: [['happened', 'It went through'], ['again', 'It did not, send it again'], ['no', 'Drop it']] }\nconst cards = d.open.map((a) => `<form class=\"card\" method=\"post\"><h3>${e(a.title)}<\/h3>\n<p>${e(a.reason)}<\/p><p class=\"dim\">${e(a.workflow)} · needs the ${e(a.role)}${a.requested_by ? ` · asked for by ${e(a.requested_by)}` : ''} · ${ago(a.asked)}<\/p>\n<table>${show(a.payload)}<\/table><input type=\"hidden\" name=\"approval\" value=\"${e(a.id)}\">\n<label>Your sign-in code <input type=\"password\" name=\"code\" required autocomplete=\"off\"><\/label>\n<label>Note (optional) <input name=\"note\" maxlength=\"500\"><\/label>\n<div>${buttons[a.kind].map(([v, t], i) => `<button name=\"decision\" value=\"${v}\"${i ? ' class=\"plain\"' : ''}>${t}<\/button>`).join(' ')}<\/div><\/form>`).join('')\nconst html = `<!doctype html><html lang=\"en\"><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width\"><title>Hub desk<\/title><style>\nbody{font:16px/1.5 system-ui,sans-serif;max-width:1000px;margin:0 auto;padding:24px;background:#f6f7f5;color:#1d2521}h1{margin:0}h2{margin:32px 0 8px;font-size:20px}h3{margin:0;font-size:17px}\n.cards{display:grid;gap:14px;grid-template-columns:repeat(auto-fill,minmax(300px,1fr))}.card{background:#fff;border:1px solid #d8ddd8;border-radius:10px;padding:16px;display:grid;gap:8px;align-content:start}\np{margin:0}.dim{color:#5c6a62;font-size:14px}table{border-collapse:collapse;width:100%;background:#fff;font-size:14px}th,td{text-align:left;padding:5px 8px;border-bottom:1px solid #e6eae6;vertical-align:top;overflow-wrap:anywhere}\nlabel{display:grid;font-size:14px}input{font:inherit;padding:7px;border:1px solid #9aa69f;border-radius:6px}button{font:inherit;padding:8px 14px;border:0;border-radius:6px;background:#17624a;color:#fff;cursor:pointer;margin:2px 0}.plain{background:#e3e9e5;color:#1d2521}\n.said{background:#e1f0e8;padding:10px 14px;border-radius:8px;margin-top:14px}.bad{background:#fbe5e0}<\/style>\n<h1>Hub desk<\/h1><p class=\"dim\">What needs a person, and how every automation is doing.<\/p>\n${said ? `<p class=\"said${said.ok ? '' : ' bad'}\" role=\"status\">${e(said.why)}<\/p>` : ''}\n<h2>Waiting for a decision (${d.open.length})<\/h2>${d.open.length ? `<div class=\"cards\">${cards}<\/div>` : '<p>Nothing is waiting.<\/p>'}\n<h2>Automations, last 24 hours<\/h2><table><tr><th>Automation<\/th><th>Owner<\/th><th>Done<\/th><th>Running<\/th><th>Not finished<\/th><\/tr>${d.workflows.map((w) => `<tr><td>${e(w.title)}${w.paused ? ' (switched off)' : ''}<\/td><td>${e(w.owner)}<\/td><td>${w.done}<\/td><td>${w.running}<\/td><td>${w.failed}<\/td><\/tr>`).join('')}<\/table>\n<h2>AI spending this month<\/h2><table><tr><th>Team<\/th><th>Spent<\/th><th>Budget<\/th><\/tr>${d.teams.map((t) => `<tr><td>${e(t.title)}<\/td><td>$${Number(t.spent).toFixed(4)}<\/td><td>$${Number(t.budget).toFixed(2)}<\/td><\/tr>`).join('')}<\/table>\n<h2>Company systems<\/h2><table>${d.systems.map((s) => `<tr><td>${e(s.title)}<\/td><td>${s.up ? 'Working' : `Left alone after ${s.fails} failures in a row`}<\/td><\/tr>`).join('')}<\/table>\n<h2>Alerts<\/h2><table>${d.alerts.map((a) => `<tr><td>${ago(a.raised)}<\/td><td>${e(a.text)}${a.times > 1 ? ` (${a.times} times)` : ''}<\/td><\/tr>`).join('') || '<tr><td>None.<\/td><\/tr>'}<\/table><\/html>`\nreturn [{ json: { html } }]\n"
     }
    },
    {
     "id": "b91724b6-4439-4e9e-8840-9829de45718d",
     "name": "Show it",
     "type": "n8n-nodes-base.respondToWebhook",
     "typeVersion": 1.2,
     "position": [
      1320,
      0
     ],
     "parameters": {
      "respondWith": "text",
      "responseBody": "={{ $json.html }}",
      "options": {
       "responseHeaders": {
        "entries": [
         {
          "name": "Content-Type",
          "value": "text/html; charset=utf-8"
         },
         {
          "name": "Cache-Control",
          "value": "no-store"
         }
        ]
       }
      }
     }
    }
   ],
   "connections": {
    "Open the desk": {
     "main": [
      [
       {
        "node": "What is going on",
        "type": "main",
        "index": 0
       }
      ]
     ]
    },
    "Press a button": {
     "main": [
      [
       {
        "node": "Record the decision",
        "type": "main",
        "index": 0
       }
      ]
     ]
    },
    "Record the decision": {
     "main": [
      [
       {
        "node": "Was it accepted?",
        "type": "main",
        "index": 0
       }
      ]
     ]
    },
    "Was it accepted?": {
     "main": [
      [
       {
        "node": "Wake the workflow",
        "type": "main",
        "index": 0
       }
      ],
      [
       {
        "node": "What is going on",
        "type": "main",
        "index": 0
       }
      ]
     ]
    },
    "Wake the workflow": {
     "main": [
      [
       {
        "node": "What is going on",
        "type": "main",
        "index": 0
       }
      ]
     ]
    },
    "What is going on": {
     "main": [
      [
       {
        "node": "Draw the page",
        "type": "main",
        "index": 0
       }
      ]
     ]
    },
    "Draw the page": {
     "main": [
      [
       {
        "node": "Show it",
        "type": "main",
        "index": 0
       }
      ]
     ]
    }
   },
   "settings": {
    "executionOrder": "v1",
    "errorWorkflow": "hub-error"
   },
   "pinData": {},
   "tags": []
  },
  {
   "id": "hub-end",
   "name": "Hub: End a run",
   "description": "Every team workflow ends here, so the hub knows the item is finished.",
   "active": false,
   "nodes": [
    {
     "id": "25c4741c-7b7b-4db3-8da7-4ca8af0d2e01",
     "name": "Why",
     "type": "n8n-nodes-base.stickyNote",
     "typeVersion": 1,
     "position": [
      -40,
      -200
     ],
     "parameters": {
      "content": "## End a run\nMarks the item as finished. Anything that never gets here is noticed and looked at.",
      "width": 460,
      "height": 110,
      "color": 4
     }
    },
    {
     "id": "a184909e-d6eb-44a4-8ef6-17da1f93aa2d",
     "name": "Called by a workflow",
     "type": "n8n-nodes-base.executeWorkflowTrigger",
     "typeVersion": 1.1,
     "position": [
      0,
      0
     ],
     "parameters": {
      "inputSource": "workflowInputs",
      "workflowInputs": {
       "values": [
        {
         "name": "run",
         "type": "string"
        },
        {
         "name": "note",
         "type": "string"
        }
       ]
      }
     }
    },
    {
     "id": "b682f5b1-7f50-4ea4-895a-5e0ff6940d4a",
     "name": "Close the run",
     "type": "n8n-nodes-base.postgres",
     "typeVersion": 2.6,
     "position": [
      220,
      0
     ],
     "parameters": {
      "operation": "executeQuery",
      "query": "select hub.end_run($1::jsonb) as r",
      "options": {
       "queryReplacement": "={{ [JSON.stringify($json)] }}"
      }
     },
     "credentials": {
      "postgres": {
       "id": "hub-records",
       "name": "Hub records"
      }
     }
    }
   ],
   "connections": {
    "Called by a workflow": {
     "main": [
      [
       {
        "node": "Close the run",
        "type": "main",
        "index": 0
       }
      ]
     ]
    }
   },
   "settings": {
    "executionOrder": "v1"
   },
   "pinData": {},
   "tags": []
  },
  {
   "id": "hub-error",
   "name": "Hub: When a workflow fails",
   "description": "n8n runs this whenever any hub or team workflow fails. It closes the run and raises one alert an hour per workflow.",
   "active": false,
   "nodes": [
    {
     "id": "5aafec0e-8da6-4e87-8300-adbf30414c22",
     "name": "Why",
     "type": "n8n-nodes-base.stickyNote",
     "typeVersion": 1,
     "position": [
      -40,
      -200
     ],
     "parameters": {
      "content": "## When a workflow fails\nn8n starts this by itself. It closes the run and raises an alert: one an hour for each workflow, with a count.",
      "width": 560,
      "height": 110,
      "color": 4
     }
    },
    {
     "id": "83457dc9-142a-46bc-8bb2-8bcca487f844",
     "name": "A workflow failed",
     "type": "n8n-nodes-base.errorTrigger",
     "typeVersion": 1,
     "position": [
      0,
      0
     ],
     "parameters": {}
    },
    {
     "id": "8fc1fefe-2bef-4ef9-8c4f-c9baf233b1a3",
     "name": "Record it",
     "type": "n8n-nodes-base.postgres",
     "typeVersion": 2.6,
     "position": [
      240,
      0
     ],
     "parameters": {
      "operation": "executeQuery",
      "query": "select hub.run_failed($1::jsonb) as r",
      "options": {
       "queryReplacement": "={{ [JSON.stringify({ execution: $json.execution?.id, workflow: $json.workflow?.id, error: $json.execution?.error?.message ?? $json.trigger?.error?.message ?? 'No reason given' })] }}"
      }
     },
     "credentials": {
      "postgres": {
       "id": "hub-records",
       "name": "Hub records"
      }
     }
    }
   ],
   "connections": {
    "A workflow failed": {
     "main": [
      [
       {
        "node": "Record it",
        "type": "main",
        "index": 0
       }
      ]
     ]
    }
   },
   "settings": {
    "executionOrder": "v1"
   },
   "pinData": {},
   "tags": []
  },
  {
   "id": "hub-run-now",
   "name": "Hub: Run now",
   "description": "Lets another program start a team workflow without waiting for its schedule. Needs a key.",
   "active": false,
   "nodes": [
    {
     "id": "f9f28426-5230-4a12-8ef0-a495b157579f",
     "name": "Why",
     "type": "n8n-nodes-base.stickyNote",
     "typeVersion": 1,
     "position": [
      -40,
      -220
     ],
     "parameters": {
      "content": "## Run now\nPOST **/webhook/hub-run** with {\"workflow\": \"finance-reminders\"} and the key. Only the workflows listed here can be started.",
      "width": 560,
      "height": 120,
      "color": 4
     }
    },
    {
     "id": "ebc0bf87-533d-420a-8f58-259bb55beb2a",
     "name": "Asked to start",
     "type": "n8n-nodes-base.webhook",
     "typeVersion": 2,
     "position": [
      0,
      0
     ],
     "parameters": {
      "httpMethod": "POST",
      "path": "hub-run",
      "authentication": "headerAuth",
      "responseMode": "responseNode",
      "options": {}
     },
     "webhookId": "ad3f8942-a3e5-450c-85ed-f23ec0acd855",
     "credentials": {
      "httpHeaderAuth": {
       "id": "hub-run-now",
       "name": "Run now key"
      }
     }
    },
    {
     "id": "cc0d5718-efa0-478b-89fc-61355b649051",
     "name": "On the list?",
     "type": "n8n-nodes-base.if",
     "typeVersion": 2.2,
     "position": [
      220,
      0
     ],
     "parameters": {
      "conditions": {
       "options": {
        "caseSensitive": true,
        "leftValue": "",
        "typeValidation": "strict",
        "version": 2
       },
       "conditions": [
        {
         "id": "72e1e9e0-ef79-4d39-8d5f-e67c8e587144",
         "leftValue": "={{ [\"finance-reminders\",\"people-leave\",\"warehouse-reorder\",\"care-messages\"].includes($json.body.workflow) }}",
         "rightValue": "",
         "operator": {
          "type": "boolean",
          "operation": "true",
          "singleValue": true
         }
        }
       ],
       "combinator": "and"
      },
      "options": {}
     }
    },
    {
     "id": "1dc43ae7-60c2-4565-86a4-d002480c6749",
     "name": "Start it",
     "type": "n8n-nodes-base.executeWorkflow",
     "typeVersion": 1.2,
     "position": [
      460,
      -100
     ],
     "parameters": {
      "workflowId": {
       "__rl": true,
       "mode": "id",
       "value": "={{ $json.body.workflow }}"
      },
      "workflowInputs": {
       "mappingMode": "defineBelow",
       "value": {
        "item": "={{ $json.body.workflow }}",
        "input": "={{ {} }}"
       },
       "matchingColumns": [],
       "attemptToConvertTypes": false,
       "convertFieldsToString": false,
       "schema": [
        {
         "id": "item",
         "displayName": "item",
         "required": false,
         "defaultMatch": false,
         "display": true,
         "canBeUsedToMatch": true,
         "type": "string",
         "removed": false
        },
        {
         "id": "input",
         "displayName": "input",
         "required": false,
         "defaultMatch": false,
         "display": true,
         "canBeUsedToMatch": true,
         "type": "object",
         "removed": false
        }
       ]
      },
      "options": {
       "waitForSubWorkflow": false
      }
     }
    },
    {
     "id": "ea4fb886-8d76-4530-83a2-fb62ebc7d1af",
     "name": "Started",
     "type": "n8n-nodes-base.respondToWebhook",
     "typeVersion": 1.2,
     "position": [
      700,
      -100
     ],
     "parameters": {
      "respondWith": "json",
      "responseBody": "={{ { started: true } }}",
      "options": {}
     }
    },
    {
     "id": "fd73ba36-eaf5-40d2-8d65-5d00161a9cf6",
     "name": "Not on the list",
     "type": "n8n-nodes-base.respondToWebhook",
     "typeVersion": 1.2,
     "position": [
      460,
      120
     ],
     "parameters": {
      "respondWith": "json",
      "responseBody": "={{ { started: false } }}",
      "options": {
       "responseCode": 404
      }
     }
    }
   ],
   "connections": {
    "Asked to start": {
     "main": [
      [
       {
        "node": "On the list?",
        "type": "main",
        "index": 0
       }
      ]
     ]
    },
    "On the list?": {
     "main": [
      [
       {
        "node": "Start it",
        "type": "main",
        "index": 0
       }
      ],
      [
       {
        "node": "Not on the list",
        "type": "main",
        "index": 0
       }
      ]
     ]
    },
    "Start it": {
     "main": [
      [
       {
        "node": "Started",
        "type": "main",
        "index": 0
       }
      ]
     ]
    }
   },
   "settings": {
    "executionOrder": "v1",
    "errorWorkflow": "hub-error"
   },
   "pinData": {},
   "tags": []
  },
  {
   "id": "hub-start",
   "name": "Hub: Start a run",
   "description": "Every team workflow begins here. Says whether to go ahead: not if the workflow is switched off, the item is already done, or another run has it.",
   "active": false,
   "nodes": [
    {
     "id": "6b4c12b9-f0ab-40e5-8c8d-72b809f6da80",
     "name": "Why",
     "type": "n8n-nodes-base.stickyNote",
     "typeVersion": 1,
     "position": [
      -40,
      -220
     ],
     "parameters": {
      "content": "## Start a run\nEvery team workflow begins here. The hub says no if the workflow is switched off, the item was already handled, or another run has it now.",
      "width": 620,
      "height": 130,
      "color": 4
     }
    },
    {
     "id": "cb4f438f-a14c-4583-8977-d751cfc637f9",
     "name": "Called by a workflow",
     "type": "n8n-nodes-base.executeWorkflowTrigger",
     "typeVersion": 1.1,
     "position": [
      0,
      0
     ],
     "parameters": {
      "inputSource": "workflowInputs",
      "workflowInputs": {
       "values": [
        {
         "name": "workflow",
         "type": "string"
        },
        {
         "name": "item",
         "type": "string"
        },
        {
         "name": "execution",
         "type": "string"
        },
        {
         "name": "input",
         "type": "object"
        }
       ]
      }
     }
    },
    {
     "id": "6559269e-13ac-4911-8907-07a7dd759d16",
     "name": "Ask the hub",
     "type": "n8n-nodes-base.postgres",
     "typeVersion": 2.6,
     "position": [
      220,
      0
     ],
     "parameters": {
      "operation": "executeQuery",
      "query": "select hub.start_run($1::jsonb) as r",
      "options": {
       "queryReplacement": "={{ [JSON.stringify($json)] }}"
      }
     },
     "credentials": {
      "postgres": {
       "id": "hub-records",
       "name": "Hub records"
      }
     }
    },
    {
     "id": "f2de7e39-7a52-471b-840a-efb967cf9cc3",
     "name": "Go ahead?",
     "type": "n8n-nodes-base.switch",
     "typeVersion": 3.2,
     "position": [
      440,
      0
     ],
     "parameters": {
      "rules": {
       "values": [
        {
         "conditions": {
          "options": {
           "caseSensitive": true,
           "leftValue": "",
           "typeValidation": "strict",
           "version": 2
          },
          "conditions": [
           {
            "id": "ca64afd5-5234-4d46-8c30-3536ea5afaf0",
            "leftValue": "={{ $json.r.next }}",
            "rightValue": "go",
            "operator": {
             "type": "string",
             "operation": "equals"
            }
           }
          ],
          "combinator": "and"
         },
         "renameOutput": true,
         "outputKey": "go"
        },
        {
         "conditions": {
          "options": {
           "caseSensitive": true,
           "leftValue": "",
           "typeValidation": "strict",
           "version": 2
          },
          "conditions": [
           {
            "id": "5b683b38-9386-45ad-8a30-bcc5c043926c",
            "leftValue": "={{ $json.r.next }}",
            "rightValue": "skip",
            "operator": {
             "type": "string",
             "operation": "equals"
            }
           }
          ],
          "combinator": "and"
         },
         "renameOutput": true,
         "outputKey": "skip"
        }
       ]
      },
      "options": {
       "fallbackOutput": "extra",
       "renameFallbackOutput": "refused"
      }
     }
    },
    {
     "id": "875d1390-cc91-413f-80d3-4fb434e25268",
     "name": "Go",
     "type": "n8n-nodes-base.set",
     "typeVersion": 3.4,
     "position": [
      700,
      -140
     ],
     "parameters": {
      "mode": "raw",
      "jsonOutput": "={{ { go: true, run: $json.r.run } }}",
      "options": {}
     }
    },
    {
     "id": "e4225312-411c-4c79-8944-bd2925de0ba4",
     "name": "Skip",
     "type": "n8n-nodes-base.set",
     "typeVersion": 3.4,
     "position": [
      700,
      20
     ],
     "parameters": {
      "mode": "raw",
      "jsonOutput": "={{ { go: false, run: null, why: $json.r.why } }}",
      "options": {}
     }
    },
    {
     "id": "66741689-7d68-4549-8e30-e6a775ecc67b",
     "name": "Refused",
     "type": "n8n-nodes-base.stopAndError",
     "typeVersion": 1,
     "position": [
      700,
      180
     ],
     "parameters": {
      "errorMessage": "={{ $json.r.why }}"
     }
    }
   ],
   "connections": {
    "Called by a workflow": {
     "main": [
      [
       {
        "node": "Ask the hub",
        "type": "main",
        "index": 0
       }
      ]
     ]
    },
    "Ask the hub": {
     "main": [
      [
       {
        "node": "Go ahead?",
        "type": "main",
        "index": 0
       }
      ]
     ]
    },
    "Go ahead?": {
     "main": [
      [
       {
        "node": "Go",
        "type": "main",
        "index": 0
       }
      ],
      [
       {
        "node": "Skip",
        "type": "main",
        "index": 0
       }
      ],
      [
       {
        "node": "Refused",
        "type": "main",
        "index": 0
       }
      ]
     ]
    }
   },
   "settings": {
    "executionOrder": "v1"
   },
   "pinData": {},
   "tags": []
  },
  {
   "id": "hub-watch",
   "name": "Hub: Every minute",
   "description": "Finds runs that stopped without a word, starts them again, passes on decisions and sends alerts.",
   "active": false,
   "nodes": [
    {
     "id": "5cafe3bc-d68c-4f99-80ce-80d16d93c9c0",
     "name": "Why",
     "type": "n8n-nodes-base.stickyNote",
     "typeVersion": 1,
     "position": [
      -40,
      -260
     ],
     "parameters": {
      "content": "## Every minute\nA workflow that crashes cannot report its own crash. This looks for runs that went quiet and starts them again, passes on decisions that did not get through, and sends alerts to team chat.",
      "width": 700,
      "height": 130,
      "color": 4
     }
    },
    {
     "id": "8d9d0d88-0952-4884-851e-8eb83e858027",
     "name": "Every minute",
     "type": "n8n-nodes-base.scheduleTrigger",
     "typeVersion": 1.2,
     "position": [
      0,
      0
     ],
     "parameters": {
      "rule": {
       "interval": [
        {
         "field": "minutes",
         "minutesInterval": 1
        }
       ]
      }
     }
    },
    {
     "id": "42628c93-c5f6-4fd1-89d8-77305684c398",
     "name": "Look around",
     "type": "n8n-nodes-base.postgres",
     "typeVersion": 2.6,
     "position": [
      220,
      0
     ],
     "parameters": {
      "operation": "executeQuery",
      "query": "select hub.watch($1::jsonb) as r",
      "options": {
       "queryReplacement": "={{ [JSON.stringify({})] }}"
      }
     },
     "credentials": {
      "postgres": {
       "id": "hub-records",
       "name": "Hub records"
      }
     }
    },
    {
     "id": "1cd8f29f-c357-4668-8510-430211863fb2",
     "name": "One job at a time",
     "type": "n8n-nodes-base.splitOut",
     "typeVersion": 1,
     "position": [
      440,
      0
     ],
     "parameters": {
      "fieldToSplitOut": "r.jobs",
      "options": {
       "destinationFieldName": "job"
      }
     }
    },
    {
     "id": "5439c0cc-bbae-4169-8bc0-47c81bd98ac9",
     "name": "What is it?",
     "type": "n8n-nodes-base.switch",
     "typeVersion": 3.2,
     "position": [
      660,
      0
     ],
     "parameters": {
      "rules": {
       "values": [
        {
         "conditions": {
          "options": {
           "caseSensitive": true,
           "leftValue": "",
           "typeValidation": "strict",
           "version": 2
          },
          "conditions": [
           {
            "id": "b760a618-626f-457f-8caa-1945f5fb9016",
            "leftValue": "={{ $json.job.do }}",
            "rightValue": "restart",
            "operator": {
             "type": "string",
             "operation": "equals"
            }
           }
          ],
          "combinator": "and"
         },
         "renameOutput": true,
         "outputKey": "restart"
        },
        {
         "conditions": {
          "options": {
           "caseSensitive": true,
           "leftValue": "",
           "typeValidation": "strict",
           "version": 2
          },
          "conditions": [
           {
            "id": "88fcae66-1f7e-4c97-8601-7784011b1121",
            "leftValue": "={{ $json.job.do }}",
            "rightValue": "resume",
            "operator": {
             "type": "string",
             "operation": "equals"
            }
           }
          ],
          "combinator": "and"
         },
         "renameOutput": true,
         "outputKey": "resume"
        },
        {
         "conditions": {
          "options": {
           "caseSensitive": true,
           "leftValue": "",
           "typeValidation": "strict",
           "version": 2
          },
          "conditions": [
           {
            "id": "03e1099e-9d6c-4247-8f4a-2c80a12bc482",
            "leftValue": "={{ $json.job.do }}",
            "rightValue": "tell",
            "operator": {
             "type": "string",
             "operation": "equals"
            }
           }
          ],
          "combinator": "and"
         },
         "renameOutput": true,
         "outputKey": "tell"
        }
       ]
      },
      "options": {
       "fallbackOutput": "none"
      }
     }
    },
    {
     "id": "b64f40a7-fb67-4929-8e2d-74657af6f05a",
     "name": "Start it again",
     "type": "n8n-nodes-base.executeWorkflow",
     "typeVersion": 1.2,
     "position": [
      920,
      -180
     ],
     "parameters": {
      "workflowId": {
       "__rl": true,
       "mode": "id",
       "value": "={{ $json.job.workflow }}"
      },
      "workflowInputs": {
       "mappingMode": "defineBelow",
       "value": {
        "item": "={{ $json.job.item }}",
        "input": "={{ $json.job.input }}"
       },
       "matchingColumns": [],
       "attemptToConvertTypes": false,
       "convertFieldsToString": false,
       "schema": [
        {
         "id": "item",
         "displayName": "item",
         "required": false,
         "defaultMatch": false,
         "display": true,
         "canBeUsedToMatch": true,
         "type": "string",
         "removed": false
        },
        {
         "id": "input",
         "displayName": "input",
         "required": false,
         "defaultMatch": false,
         "display": true,
         "canBeUsedToMatch": true,
         "type": "object",
         "removed": false
        }
       ]
      },
      "mode": "each",
      "options": {
       "waitForSubWorkflow": false
      }
     }
    },
    {
     "id": "6a951b0b-7fcf-4f89-80a7-413d6a17761c",
     "name": "Pass on the decision",
     "type": "n8n-nodes-base.httpRequest",
     "typeVersion": 4.2,
     "position": [
      920,
      0
     ],
     "parameters": {
      "url": "={{ $json.job.url }}",
      "options": {
       "timeout": 10000
      }
     },
     "onError": "continueRegularOutput"
    },
    {
     "id": "4011bb7e-c7c5-4660-8786-6580872b441d",
     "name": "Post in team chat",
     "type": "n8n-nodes-base.httpRequest",
     "typeVersion": 4.2,
     "position": [
      920,
      180
     ],
     "parameters": {
      "method": "POST",
      "url": "={{ $json.job.chat }}",
      "authentication": "genericCredentialType",
      "genericAuthType": "httpBearerAuth",
      "sendBody": true,
      "specifyBody": "json",
      "jsonBody": "={{ JSON.stringify({ channel: 'hub-alerts', text: $json.job.text }) }}",
      "options": {
       "timeout": 10000
      }
     },
     "credentials": {
      "httpBearerAuth": {
       "id": "hub-messages",
       "name": "Email and chat key"
      }
     },
     "retryOnFail": true,
     "maxTries": 3,
     "onError": "continueRegularOutput"
    }
   ],
   "connections": {
    "Every minute": {
     "main": [
      [
       {
        "node": "Look around",
        "type": "main",
        "index": 0
       }
      ]
     ]
    },
    "Look around": {
     "main": [
      [
       {
        "node": "One job at a time",
        "type": "main",
        "index": 0
       }
      ]
     ]
    },
    "One job at a time": {
     "main": [
      [
       {
        "node": "What is it?",
        "type": "main",
        "index": 0
       }
      ]
     ]
    },
    "What is it?": {
     "main": [
      [
       {
        "node": "Start it again",
        "type": "main",
        "index": 0
       }
      ],
      [
       {
        "node": "Pass on the decision",
        "type": "main",
        "index": 0
       }
      ],
      [
       {
        "node": "Post in team chat",
        "type": "main",
        "index": 0
       }
      ]
     ]
    }
   },
   "settings": {
    "executionOrder": "v1",
    "errorWorkflow": "hub-error"
   },
   "pinData": {},
   "tags": []
  }
 ],
 "ai": [
  {
   "n": "23 of 30",
   "t": "customer messages put in the right queue by a small free model. It missed 3 of the 5 urgent ones, and a customer who told it which queue to pick got their way in 1 of 2 runs. Use a stronger model for real work. I wrote the messages and the right answers."
  },
  {
   "n": "$0.032",
   "t": "is what those 30 messages would cost at Claude Opus 5.6 prices."
  },
  {
   "n": "16 of 30",
   "t": "sorted by AI when the month's budget was cut to $0.06. Spending stopped at $0.016, and the other 14 tickets still opened, in the sort-by-hand queue."
  }
 ]
}
