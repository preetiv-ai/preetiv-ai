// $ per GPU-hour, on demand. Checked 2026-12-27 on runpod.io/pricing (Secure Cloud) and lambda.com/pricing.
// tflops: peak 16-bit speed without sparsity. bandwidth: GB/s. GPUs with no price are only used to check the estimates.
export const PRICES_DATE = '2026-12-27'
export const GPUS = [
  { id: 'a5000', name: 'RTX A5000', memory: 24, tflops: 111, bandwidth: 768, price: 0.27 },
  { id: 'rtx3090', name: 'RTX 3090', memory: 24, tflops: 142, bandwidth: 936, price: 0.50 },
  { id: 'a40', name: 'A40', memory: 48, tflops: 150, bandwidth: 696, price: 0.59 },
  { id: 'l4', name: 'L4', memory: 24, tflops: 121, bandwidth: 300, price: 0.69 },
  { id: 'rtx4090', name: 'RTX 4090', memory: 24, tflops: 330, bandwidth: 1008, price: 0.89 },
  { id: 'l40s', name: 'L40S', memory: 48, tflops: 366, bandwidth: 864, price: 1.09 },
  { id: 'rtx5090', name: 'RTX 5090', memory: 32, tflops: 419, bandwidth: 1792, price: 1.39 },
  { id: 'a100', name: 'A100', memory: 80, tflops: 312, bandwidth: 2039, price: 2.19 },
  { id: 'pro6000', name: 'RTX PRO 6000', memory: 96, tflops: 503, bandwidth: 1792, price: 2.69 },
  { id: 'h100', name: 'H100 SXM', memory: 80, tflops: 989, bandwidth: 3350, price: 4.39 },
  { id: 'h200', name: 'H200', memory: 141, tflops: 989, bandwidth: 4800, price: 5.29 },
  { id: 'b200', name: 'B200', memory: 180, tflops: 2250, bandwidth: 8000, price: 8.99 },
  { id: 'a10g', name: 'A10G', memory: 24, tflops: 125, bandwidth: 600 },
  { id: 'rtx4060', name: 'RTX 4060', memory: 8, tflops: 60, bandwidth: 272 },
]
// $ per million trained tokens and minimum per job.
const T = 'Together AI', K = 'Tinker'
export const HOSTED = [
  { by: T, model: 'Llama 3.1 8B', price: 0.34, min: 4 }, { by: T, model: 'Llama 3.3 70B', price: 2.03, min: 4 },
  { by: T, model: 'Qwen3.5 4B', price: 0.34, min: 4 }, { by: T, model: 'Qwen3.5 9B', price: 0.34, min: 4 },
  { by: T, model: 'Qwen3.8 27B', price: 1.05, min: 4 }, { by: T, model: 'Qwen3.6 35B-A3B', price: 1.05, min: 4 },
  { by: T, model: 'Gemma 4 31B', price: 1.05, min: 4 }, { by: T, model: 'gpt-oss 20B', price: 0.40, min: 4 },
  { by: K, model: 'Qwen3.5 4B', price: 0.737, min: 0 }, { by: K, model: 'Qwen3.5 9B', price: 1.463, min: 0 },
  { by: K, model: 'Qwen3.8 27B', price: 4.103, min: 0 }, { by: K, model: 'Qwen3.6 35B-A3B', price: 1.177, min: 0 },
]
