window.SENT = {
 "anthropic": {
  "asks": {
   "path": "/v1/messages",
   "body": {
    "max_tokens": 64000,
    "messages": [
     {
      "role": "user",
      "content": [
       {
        "type": "text",
        "text": "Compare the Auckland and Wellington weather"
       }
      ]
     }
    ],
    "model": "claude-opus-5-6",
    "system": "Answer in one line.",
    "tools": [
     {
      "name": "weather",
      "description": "Temperature in a city now",
      "input_schema": {
       "type": "object",
       "properties": {
        "city": {
         "type": "string"
        }
       },
       "required": [
        "city"
       ]
      }
     }
    ],
    "stream": true
   }
  },
  "then": {
   "anthropic": {
    "path": "/v1/messages",
    "body": {
     "max_tokens": 64000,
     "messages": [
      {
       "role": "user",
       "content": [
        {
         "type": "text",
         "text": "Compare the Auckland and Wellington weather"
        }
       ]
      },
      {
       "role": "assistant",
       "content": [
        {
         "signature": "claude-signature",
         "thinking": "",
         "type": "thinking"
        },
        {
         "text": "Checking.",
         "type": "text"
        },
        {
         "id": "toolu_0",
         "input": {
          "city": "Auckland"
         },
         "name": "weather",
         "type": "tool_use"
        },
        {
         "id": "toolu_1",
         "input": {
          "city": "Wellington"
         },
         "name": "weather",
         "type": "tool_use"
        }
       ]
      },
      {
       "role": "user",
       "content": [
        {
         "type": "tool_result",
         "tool_use_id": "toolu_0",
         "content": "21 degrees"
        },
        {
         "type": "tool_result",
         "tool_use_id": "toolu_1",
         "content": "16 degrees"
        }
       ]
      }
     ],
     "model": "claude-opus-5-6",
     "system": "Answer in one line.",
     "tools": [
      {
       "name": "weather",
       "description": "Temperature in a city now",
       "input_schema": {
        "type": "object",
        "properties": {
         "city": {
          "type": "string"
         }
        },
        "required": [
         "city"
        ]
       }
      }
     ],
     "stream": true
    }
   },
   "openai": {
    "path": "/v1/responses",
    "body": {
     "model": "gpt-6.3-astra",
     "input": [
      {
       "role": "user",
       "content": "Compare the Auckland and Wellington weather"
      },
      {
       "role": "assistant",
       "content": "Checking."
      },
      {
       "type": "function_call",
       "call_id": "toolu_0",
       "name": "weather",
       "arguments": "{\"city\": \"Auckland\"}"
      },
      {
       "type": "function_call",
       "call_id": "toolu_1",
       "name": "weather",
       "arguments": "{\"city\": \"Wellington\"}"
      },
      {
       "type": "function_call_output",
       "call_id": "toolu_0",
       "output": "21 degrees"
      },
      {
       "type": "function_call_output",
       "call_id": "toolu_1",
       "output": "16 degrees"
      }
     ],
     "instructions": "Answer in one line.",
     "store": false,
     "tools": [
      {
       "type": "function",
       "name": "weather",
       "description": "Temperature in a city now",
       "parameters": {
        "type": "object",
        "properties": {
         "city": {
          "type": "string"
         }
        },
        "required": [
         "city"
        ]
       },
       "strict": false
      }
     ]
    }
   },
   "gemini": {
    "path": "/v1/models/gemini-4-argon:streamGenerateContent",
    "body": {
     "contents": [
      {
       "parts": [
        {
         "text": "Compare the Auckland and Wellington weather"
        }
       ],
       "role": "user"
      },
      {
       "parts": [
        {
         "text": "Checking."
        },
        {
         "functionCall": {
          "id": "toolu_0",
          "args": {
           "city": "Auckland"
          },
          "name": "weather"
         },
         "thoughtSignature": "c2tpcF90aG91Z2h0X3NpZ25hdHVyZV92YWxpZGF0b3I="
        },
        {
         "functionCall": {
          "id": "toolu_1",
          "args": {
           "city": "Wellington"
          },
          "name": "weather"
         }
        }
       ],
       "role": "model"
      },
      {
       "parts": [
        {
         "functionResponse": {
          "id": "toolu_0",
          "name": "weather",
          "response": {
           "output": "21 degrees"
          }
         }
        },
        {
         "functionResponse": {
          "id": "toolu_1",
          "name": "weather",
          "response": {
           "output": "16 degrees"
          }
         }
        }
       ],
       "role": "user"
      }
     ],
     "systemInstruction": {
      "parts": [
       {
        "text": "Answer in one line."
       }
      ],
      "role": "user"
     },
     "tools": [
      {
       "functionDeclarations": [
        {
         "description": "Temperature in a city now",
         "name": "weather",
         "parameters_json_schema": {
          "type": "object",
          "properties": {
           "city": {
            "type": "string"
           }
          },
          "required": [
           "city"
          ]
         }
        }
       ]
      }
     ],
     "generationConfig": {}
    }
   },
   "compat": {
    "path": "/v1/chat/completions",
    "body": {
     "model": "qwen3.5:4b",
     "messages": [
      {
       "role": "system",
       "content": "Answer in one line."
      },
      {
       "role": "user",
       "content": "Compare the Auckland and Wellington weather"
      },
      {
       "role": "assistant",
       "content": "Checking.",
       "tool_calls": [
        {
         "id": "toolu_0",
         "type": "function",
         "function": {
          "name": "weather",
          "arguments": "{\"city\": \"Auckland\"}"
         }
        },
        {
         "id": "toolu_1",
         "type": "function",
         "function": {
          "name": "weather",
          "arguments": "{\"city\": \"Wellington\"}"
         }
        }
       ]
      },
      {
       "role": "tool",
       "tool_call_id": "toolu_0",
       "content": "21 degrees"
      },
      {
       "role": "tool",
       "tool_call_id": "toolu_1",
       "content": "16 degrees"
      }
     ],
     "tools": [
      {
       "type": "function",
       "function": {
        "name": "weather",
        "description": "Temperature in a city now",
        "parameters": {
         "type": "object",
         "properties": {
          "city": {
           "type": "string"
          }
         },
         "required": [
          "city"
         ]
        }
       }
      }
     ]
    }
   }
  }
 },
 "openai": {
  "asks": {
   "path": "/v1/responses",
   "body": {
    "model": "gpt-6.3-astra",
    "input": [
     {
      "role": "user",
      "content": "Compare the Auckland and Wellington weather"
     }
    ],
    "instructions": "Answer in one line.",
    "store": false,
    "tools": [
     {
      "type": "function",
      "name": "weather",
      "description": "Temperature in a city now",
      "parameters": {
       "type": "object",
       "properties": {
        "city": {
         "type": "string"
        }
       },
       "required": [
        "city"
       ]
      },
      "strict": false
     }
    ]
   }
  },
  "then": {
   "anthropic": {
    "path": "/v1/messages",
    "body": {
     "max_tokens": 64000,
     "messages": [
      {
       "role": "user",
       "content": [
        {
         "type": "text",
         "text": "Compare the Auckland and Wellington weather"
        }
       ]
      },
      {
       "role": "assistant",
       "content": [
        {
         "type": "text",
         "text": "Checking."
        },
        {
         "type": "tool_use",
         "id": "call_oai0",
         "name": "weather",
         "input": {
          "city": "Auckland"
         }
        },
        {
         "type": "tool_use",
         "id": "call_oai1",
         "name": "weather",
         "input": {
          "city": "Wellington"
         }
        }
       ]
      },
      {
       "role": "user",
       "content": [
        {
         "type": "tool_result",
         "tool_use_id": "call_oai0",
         "content": "21 degrees"
        },
        {
         "type": "tool_result",
         "tool_use_id": "call_oai1",
         "content": "16 degrees"
        }
       ]
      }
     ],
     "model": "claude-opus-5-6",
     "system": "Answer in one line.",
     "tools": [
      {
       "name": "weather",
       "description": "Temperature in a city now",
       "input_schema": {
        "type": "object",
        "properties": {
         "city": {
          "type": "string"
         }
        },
        "required": [
         "city"
        ]
       }
      }
     ],
     "stream": true
    }
   },
   "openai": {
    "path": "/v1/responses",
    "body": {
     "model": "gpt-6.3-astra",
     "input": [
      {
       "role": "user",
       "content": "Compare the Auckland and Wellington weather"
      },
      {
       "id": "rs_1",
       "summary": [],
       "type": "reasoning",
       "encrypted_content": "openai-secret"
      },
      {
       "id": "msg_1",
       "content": [
        {
         "annotations": [],
         "text": "Checking.",
         "type": "output_text"
        }
       ],
       "role": "assistant",
       "status": "completed",
       "type": "message"
      },
      {
       "arguments": "{\"city\": \"Auckland\"}",
       "call_id": "call_oai0",
       "name": "weather",
       "type": "function_call",
       "id": "fc_0",
       "status": "completed"
      },
      {
       "arguments": "{\"city\": \"Wellington\"}",
       "call_id": "call_oai1",
       "name": "weather",
       "type": "function_call",
       "id": "fc_1",
       "status": "completed"
      },
      {
       "type": "function_call_output",
       "call_id": "call_oai0",
       "output": "21 degrees"
      },
      {
       "type": "function_call_output",
       "call_id": "call_oai1",
       "output": "16 degrees"
      }
     ],
     "instructions": "Answer in one line.",
     "store": false,
     "tools": [
      {
       "type": "function",
       "name": "weather",
       "description": "Temperature in a city now",
       "parameters": {
        "type": "object",
        "properties": {
         "city": {
          "type": "string"
         }
        },
        "required": [
         "city"
        ]
       },
       "strict": false
      }
     ]
    }
   },
   "gemini": {
    "path": "/v1/models/gemini-4-argon:streamGenerateContent",
    "body": {
     "contents": [
      {
       "parts": [
        {
         "text": "Compare the Auckland and Wellington weather"
        }
       ],
       "role": "user"
      },
      {
       "parts": [
        {
         "text": "Checking."
        },
        {
         "functionCall": {
          "id": "call_oai0",
          "args": {
           "city": "Auckland"
          },
          "name": "weather"
         },
         "thoughtSignature": "c2tpcF90aG91Z2h0X3NpZ25hdHVyZV92YWxpZGF0b3I="
        },
        {
         "functionCall": {
          "id": "call_oai1",
          "args": {
           "city": "Wellington"
          },
          "name": "weather"
         }
        }
       ],
       "role": "model"
      },
      {
       "parts": [
        {
         "functionResponse": {
          "id": "call_oai0",
          "name": "weather",
          "response": {
           "output": "21 degrees"
          }
         }
        },
        {
         "functionResponse": {
          "id": "call_oai1",
          "name": "weather",
          "response": {
           "output": "16 degrees"
          }
         }
        }
       ],
       "role": "user"
      }
     ],
     "systemInstruction": {
      "parts": [
       {
        "text": "Answer in one line."
       }
      ],
      "role": "user"
     },
     "tools": [
      {
       "functionDeclarations": [
        {
         "description": "Temperature in a city now",
         "name": "weather",
         "parameters_json_schema": {
          "type": "object",
          "properties": {
           "city": {
            "type": "string"
           }
          },
          "required": [
           "city"
          ]
         }
        }
       ]
      }
     ],
     "generationConfig": {}
    }
   },
   "compat": {
    "path": "/v1/chat/completions",
    "body": {
     "model": "qwen3.5:4b",
     "messages": [
      {
       "role": "system",
       "content": "Answer in one line."
      },
      {
       "role": "user",
       "content": "Compare the Auckland and Wellington weather"
      },
      {
       "role": "assistant",
       "content": "Checking.",
       "tool_calls": [
        {
         "id": "call_oai0",
         "type": "function",
         "function": {
          "name": "weather",
          "arguments": "{\"city\": \"Auckland\"}"
         }
        },
        {
         "id": "call_oai1",
         "type": "function",
         "function": {
          "name": "weather",
          "arguments": "{\"city\": \"Wellington\"}"
         }
        }
       ]
      },
      {
       "role": "tool",
       "tool_call_id": "call_oai0",
       "content": "21 degrees"
      },
      {
       "role": "tool",
       "tool_call_id": "call_oai1",
       "content": "16 degrees"
      }
     ],
     "tools": [
      {
       "type": "function",
       "function": {
        "name": "weather",
        "description": "Temperature in a city now",
        "parameters": {
         "type": "object",
         "properties": {
          "city": {
           "type": "string"
          }
         },
         "required": [
          "city"
         ]
        }
       }
      }
     ]
    }
   }
  }
 },
 "gemini": {
  "asks": {
   "path": "/v1/models/gemini-4-argon:streamGenerateContent",
   "body": {
    "contents": [
     {
      "parts": [
       {
        "text": "Compare the Auckland and Wellington weather"
       }
      ],
      "role": "user"
     }
    ],
    "systemInstruction": {
     "parts": [
      {
       "text": "Answer in one line."
      }
     ],
     "role": "user"
    },
    "tools": [
     {
      "functionDeclarations": [
       {
        "description": "Temperature in a city now",
        "name": "weather",
        "parameters_json_schema": {
         "type": "object",
         "properties": {
          "city": {
           "type": "string"
          }
         },
         "required": [
          "city"
         ]
        }
       }
      ]
     }
    ],
    "generationConfig": {}
   }
  },
  "then": {
   "anthropic": {
    "path": "/v1/messages",
    "body": {
     "max_tokens": 64000,
     "messages": [
      {
       "role": "user",
       "content": [
        {
         "type": "text",
         "text": "Compare the Auckland and Wellington weather"
        }
       ]
      },
      {
       "role": "assistant",
       "content": [
        {
         "type": "text",
         "text": "Checking."
        },
        {
         "type": "tool_use",
         "id": "gem0",
         "name": "weather",
         "input": {
          "city": "Auckland"
         }
        },
        {
         "type": "tool_use",
         "id": "gem1",
         "name": "weather",
         "input": {
          "city": "Wellington"
         }
        }
       ]
      },
      {
       "role": "user",
       "content": [
        {
         "type": "tool_result",
         "tool_use_id": "gem0",
         "content": "21 degrees"
        },
        {
         "type": "tool_result",
         "tool_use_id": "gem1",
         "content": "16 degrees"
        }
       ]
      }
     ],
     "model": "claude-opus-5-6",
     "system": "Answer in one line.",
     "tools": [
      {
       "name": "weather",
       "description": "Temperature in a city now",
       "input_schema": {
        "type": "object",
        "properties": {
         "city": {
          "type": "string"
         }
        },
        "required": [
         "city"
        ]
       }
      }
     ],
     "stream": true
    }
   },
   "openai": {
    "path": "/v1/responses",
    "body": {
     "model": "gpt-6.3-astra",
     "input": [
      {
       "role": "user",
       "content": "Compare the Auckland and Wellington weather"
      },
      {
       "role": "assistant",
       "content": "Checking."
      },
      {
       "type": "function_call",
       "call_id": "gem0",
       "name": "weather",
       "arguments": "{\"city\": \"Auckland\"}"
      },
      {
       "type": "function_call",
       "call_id": "gem1",
       "name": "weather",
       "arguments": "{\"city\": \"Wellington\"}"
      },
      {
       "type": "function_call_output",
       "call_id": "gem0",
       "output": "21 degrees"
      },
      {
       "type": "function_call_output",
       "call_id": "gem1",
       "output": "16 degrees"
      }
     ],
     "instructions": "Answer in one line.",
     "store": false,
     "tools": [
      {
       "type": "function",
       "name": "weather",
       "description": "Temperature in a city now",
       "parameters": {
        "type": "object",
        "properties": {
         "city": {
          "type": "string"
         }
        },
        "required": [
         "city"
        ]
       },
       "strict": false
      }
     ]
    }
   },
   "gemini": {
    "path": "/v1/models/gemini-4-argon:streamGenerateContent",
    "body": {
     "contents": [
      {
       "parts": [
        {
         "text": "Compare the Auckland and Wellington weather"
        }
       ],
       "role": "user"
      },
      {
       "parts": [
        {
         "text": "Weighing it up",
         "thought": true
        },
        {
         "text": "Checking."
        },
        {
         "functionCall": {
          "id": "gem0",
          "args": {
           "city": "Auckland"
          },
          "name": "weather"
         },
         "thoughtSignature": "Z2VtaW5pLXNpZ25hdHVyZQ=="
        },
        {
         "functionCall": {
          "id": "gem1",
          "args": {
           "city": "Wellington"
          },
          "name": "weather"
         }
        }
       ],
       "role": "model"
      },
      {
       "parts": [
        {
         "functionResponse": {
          "id": "gem0",
          "name": "weather",
          "response": {
           "output": "21 degrees"
          }
         }
        },
        {
         "functionResponse": {
          "id": "gem1",
          "name": "weather",
          "response": {
           "output": "16 degrees"
          }
         }
        }
       ],
       "role": "user"
      }
     ],
     "systemInstruction": {
      "parts": [
       {
        "text": "Answer in one line."
       }
      ],
      "role": "user"
     },
     "tools": [
      {
       "functionDeclarations": [
        {
         "description": "Temperature in a city now",
         "name": "weather",
         "parameters_json_schema": {
          "type": "object",
          "properties": {
           "city": {
            "type": "string"
           }
          },
          "required": [
           "city"
          ]
         }
        }
       ]
      }
     ],
     "generationConfig": {}
    }
   },
   "compat": {
    "path": "/v1/chat/completions",
    "body": {
     "model": "qwen3.5:4b",
     "messages": [
      {
       "role": "system",
       "content": "Answer in one line."
      },
      {
       "role": "user",
       "content": "Compare the Auckland and Wellington weather"
      },
      {
       "role": "assistant",
       "content": "Checking.",
       "tool_calls": [
        {
         "id": "gem0",
         "type": "function",
         "function": {
          "name": "weather",
          "arguments": "{\"city\": \"Auckland\"}"
         }
        },
        {
         "id": "gem1",
         "type": "function",
         "function": {
          "name": "weather",
          "arguments": "{\"city\": \"Wellington\"}"
         }
        }
       ]
      },
      {
       "role": "tool",
       "tool_call_id": "gem0",
       "content": "21 degrees"
      },
      {
       "role": "tool",
       "tool_call_id": "gem1",
       "content": "16 degrees"
      }
     ],
     "tools": [
      {
       "type": "function",
       "function": {
        "name": "weather",
        "description": "Temperature in a city now",
        "parameters": {
         "type": "object",
         "properties": {
          "city": {
           "type": "string"
          }
         },
         "required": [
          "city"
         ]
        }
       }
      }
     ]
    }
   }
  }
 },
 "compat": {
  "asks": {
   "path": "/v1/chat/completions",
   "body": {
    "model": "qwen3.5:4b",
    "messages": [
     {
      "role": "system",
      "content": "Answer in one line."
     },
     {
      "role": "user",
      "content": "Compare the Auckland and Wellington weather"
     }
    ],
    "tools": [
     {
      "type": "function",
      "function": {
       "name": "weather",
       "description": "Temperature in a city now",
       "parameters": {
        "type": "object",
        "properties": {
         "city": {
          "type": "string"
         }
        },
        "required": [
         "city"
        ]
       }
      }
     }
    ]
   }
  },
  "then": {
   "anthropic": {
    "path": "/v1/messages",
    "body": {
     "max_tokens": 64000,
     "messages": [
      {
       "role": "user",
       "content": [
        {
         "type": "text",
         "text": "Compare the Auckland and Wellington weather"
        }
       ]
      },
      {
       "role": "assistant",
       "content": [
        {
         "type": "text",
         "text": "Checking."
        },
        {
         "type": "tool_use",
         "id": "chatcmpl-tool_0",
         "name": "weather",
         "input": {
          "city": "Auckland"
         }
        },
        {
         "type": "tool_use",
         "id": "chatcmpl-tool_1",
         "name": "weather",
         "input": {
          "city": "Wellington"
         }
        }
       ]
      },
      {
       "role": "user",
       "content": [
        {
         "type": "tool_result",
         "tool_use_id": "chatcmpl-tool_0",
         "content": "21 degrees"
        },
        {
         "type": "tool_result",
         "tool_use_id": "chatcmpl-tool_1",
         "content": "16 degrees"
        }
       ]
      }
     ],
     "model": "claude-opus-5-6",
     "system": "Answer in one line.",
     "tools": [
      {
       "name": "weather",
       "description": "Temperature in a city now",
       "input_schema": {
        "type": "object",
        "properties": {
         "city": {
          "type": "string"
         }
        },
        "required": [
         "city"
        ]
       }
      }
     ],
     "stream": true
    }
   },
   "openai": {
    "path": "/v1/responses",
    "body": {
     "model": "gpt-6.3-astra",
     "input": [
      {
       "role": "user",
       "content": "Compare the Auckland and Wellington weather"
      },
      {
       "role": "assistant",
       "content": "Checking."
      },
      {
       "type": "function_call",
       "call_id": "chatcmpl-tool:0",
       "name": "weather",
       "arguments": "{\"city\": \"Auckland\"}"
      },
      {
       "type": "function_call",
       "call_id": "chatcmpl-tool:1",
       "name": "weather",
       "arguments": "{\"city\": \"Wellington\"}"
      },
      {
       "type": "function_call_output",
       "call_id": "chatcmpl-tool:0",
       "output": "21 degrees"
      },
      {
       "type": "function_call_output",
       "call_id": "chatcmpl-tool:1",
       "output": "16 degrees"
      }
     ],
     "instructions": "Answer in one line.",
     "store": false,
     "tools": [
      {
       "type": "function",
       "name": "weather",
       "description": "Temperature in a city now",
       "parameters": {
        "type": "object",
        "properties": {
         "city": {
          "type": "string"
         }
        },
        "required": [
         "city"
        ]
       },
       "strict": false
      }
     ]
    }
   },
   "gemini": {
    "path": "/v1/models/gemini-4-argon:streamGenerateContent",
    "body": {
     "contents": [
      {
       "parts": [
        {
         "text": "Compare the Auckland and Wellington weather"
        }
       ],
       "role": "user"
      },
      {
       "parts": [
        {
         "text": "Checking."
        },
        {
         "functionCall": {
          "id": "chatcmpl-tool:0",
          "args": {
           "city": "Auckland"
          },
          "name": "weather"
         },
         "thoughtSignature": "c2tpcF90aG91Z2h0X3NpZ25hdHVyZV92YWxpZGF0b3I="
        },
        {
         "functionCall": {
          "id": "chatcmpl-tool:1",
          "args": {
           "city": "Wellington"
          },
          "name": "weather"
         }
        }
       ],
       "role": "model"
      },
      {
       "parts": [
        {
         "functionResponse": {
          "id": "chatcmpl-tool:0",
          "name": "weather",
          "response": {
           "output": "21 degrees"
          }
         }
        },
        {
         "functionResponse": {
          "id": "chatcmpl-tool:1",
          "name": "weather",
          "response": {
           "output": "16 degrees"
          }
         }
        }
       ],
       "role": "user"
      }
     ],
     "systemInstruction": {
      "parts": [
       {
        "text": "Answer in one line."
       }
      ],
      "role": "user"
     },
     "tools": [
      {
       "functionDeclarations": [
        {
         "description": "Temperature in a city now",
         "name": "weather",
         "parameters_json_schema": {
          "type": "object",
          "properties": {
           "city": {
            "type": "string"
           }
          },
          "required": [
           "city"
          ]
         }
        }
       ]
      }
     ],
     "generationConfig": {}
    }
   },
   "compat": {
    "path": "/v1/chat/completions",
    "body": {
     "model": "qwen3.5:4b",
     "messages": [
      {
       "role": "system",
       "content": "Answer in one line."
      },
      {
       "role": "user",
       "content": "Compare the Auckland and Wellington weather"
      },
      {
       "role": "assistant",
       "content": "Checking.",
       "tool_calls": [
        {
         "id": "chatcmpl-tool:0",
         "function": {
          "arguments": "{\"city\": \"Auckland\"}",
          "name": "weather"
         },
         "type": "function"
        },
        {
         "id": "chatcmpl-tool:1",
         "function": {
          "arguments": "{\"city\": \"Wellington\"}",
          "name": "weather"
         },
         "type": "function"
        }
       ],
       "reasoning_content": "hmm"
      },
      {
       "role": "tool",
       "tool_call_id": "chatcmpl-tool:0",
       "content": "21 degrees"
      },
      {
       "role": "tool",
       "tool_call_id": "chatcmpl-tool:1",
       "content": "16 degrees"
      }
     ],
     "tools": [
      {
       "type": "function",
       "function": {
        "name": "weather",
        "description": "Temperature in a city now",
        "parameters": {
         "type": "object",
         "properties": {
          "city": {
           "type": "string"
          }
         },
         "required": [
          "city"
         ]
        }
       }
      }
     ]
    }
   }
  }
 }
};
