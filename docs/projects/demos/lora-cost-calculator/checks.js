// Held-out runs. Made by scripts/validate.js --fit
export const CHECKS = [
  {"source":"torchtune","link":"https://github.com/pytorch/torchtune#readme","model":"Llama 3.1 8B","method":"lora","gpu":"RTX 4090","gpus":1,"speed":3083,"estimate":3745,"peak":17.4,"peakEstimate":18.4},
  {"source":"torchtune","link":"https://github.com/pytorch/torchtune#readme","model":"Llama 3.1 8B","method":"qlora","gpu":"RTX 4090","gpus":1,"speed":2413,"estimate":3155,"peak":7.9,"peakEstimate":8.2},
  {"source":"torchtune","link":"https://github.com/pytorch/torchtune#readme","model":"Llama 3.3 70B","method":"lora","gpu":"A100","gpus":8,"speed":3497,"estimate":2451,"peak":29.6,"peakEstimate":25.3},
  {"source":"Hugging Face PEFT","link":"https://github.com/huggingface/peft/tree/main/method_comparison/MetaMathQA/results","model":"Llama 3.2 3B","method":"lora","gpu":"L40S","gpus":1,"speed":7533,"estimate":5005,"peak":22.3,"peakEstimate":28.2},
  {"source":"Hugging Face PEFT","link":"https://github.com/huggingface/peft/tree/main/method_comparison/MetaMathQA/results","model":"Llama 3.2 3B","method":"lora","gpu":"L40S","gpus":1,"speed":7415,"estimate":5005,"peak":22.6,"peakEstimate":28.3},
  {"source":"RTX 4060 study","link":"https://arxiv.org/abs/2509.12229","model":"Qwen2.5 1.5B","method":"qlora","gpu":"RTX 4060","gpus":1,"speed":500,"estimate":486},
  {"source":"RTX 4060 study","link":"https://arxiv.org/abs/2509.12229","model":"Qwen2.5 1.5B","method":"qlora","gpu":"RTX 4060","gpus":1,"note":"fp16","speed":628,"estimate":751},
  {"source":"RTX 4060 study","link":"https://arxiv.org/abs/2509.12229","model":"Qwen2.5 1.5B","method":"qlora","gpu":"RTX 4060","gpus":1,"note":"bf16","speed":360,"estimate":751},
  {"source":"NVIDIA NeMo","link":"https://docs.nvidia.com/nemo-framework/user-guide/25.07/performance/performance-summary.html","model":"Llama 3.3 70B","method":"lora","gpu":"H100 SXM","gpus":8,"note":"8-bit training","speed":22032,"estimate":11089},
  {"source":"NVIDIA NeMo","link":"https://docs.nvidia.com/nemo-framework/user-guide/25.07/performance/performance-summary.html","model":"Llama 3.3 70B","method":"lora","gpu":"B200","gpus":8,"note":"8-bit training","speed":45832,"estimate":23144}
]
