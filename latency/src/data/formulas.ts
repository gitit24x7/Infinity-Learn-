/* =====================================================================
   SCRATCHPAD FORMULAS (show the working step by step) + a tiny safe
   arithmetic evaluator for free calculations.
   ===================================================================== */

export type Formula = { id: string; name: string; ins: [string, string, number][]; run: (x: Record<string, number>) => string[] };
export const FORMULAS: Formula[] = [
  { id: "answer", name: "Answer time", ins: [["ttft", "Time to first token (s)", 0.5], ["tokens", "Answer tokens", 300], ["tps", "Tokens per second", 40]],
    run: x => [`total = TTFT + tokens ÷ speed`, `      = ${x.ttft} + ${x.tokens} ÷ ${x.tps}`, `      = ${x.ttft} + ${(x.tokens / x.tps).toFixed(3)}`, `      = ${(x.ttft + x.tokens / x.tps).toFixed(3)} s`] },
  { id: "words", name: "Words → tokens", ins: [["words", "Words", 225], ["wpt", "Words per token", 0.75]],
    run: x => [`tokens = words ÷ words-per-token`, `       = ${x.words} ÷ ${x.wpt}`, `       = ${(x.words / x.wpt).toFixed(1)} tokens`] },
  { id: "mem", name: "Model memory", ins: [["p", "Parameters (billions)", 7], ["b", "Bytes per parameter", 2]],
    run: x => [`memory = parameters × bytes per parameter`, `       = ${x.p} × 10⁹ × ${x.b}`, `       = ${(x.p * x.b).toFixed(2)} × 10⁹ bytes = ${(x.p * x.b).toFixed(2)} GB`] },
  { id: "decode", name: "Decode step (memory-bound)", ins: [["w", "Weights to read (GB)", 14], ["bw", "Bandwidth (GB/s)", 2000]],
    run: (x) => { const t = x.w / x.bw; return [`step time ≈ bytes read ÷ bandwidth`, `          = ${x.w} GB ÷ ${x.bw} GB/s`, `          = ${(t * 1000).toFixed(2)} ms per token`, `speed     = 1 ÷ ${t.toFixed(4)} s = ${(1 / t).toFixed(1)} tokens/s`]; } },
  { id: "prefill", name: "Prefill time (compute-bound)", ins: [["p", "Parameters (billions)", 7], ["n", "Prompt tokens", 2000], ["f", "Compute (TFLOPS)", 300]],
    run: (x) => { const fl = 2 * x.p * 1e9 * x.n; return [`FLOPs ≈ 2 × parameters × tokens`, `      = 2 × ${x.p}×10⁹ × ${x.n} = ${(fl / 1e12).toFixed(2)} × 10¹²`, `time  = FLOPs ÷ FLOPS = ${(fl / 1e12).toFixed(2)}×10¹² ÷ ${x.f}×10¹²`, `      = ${(fl / (x.f * 1e12)).toFixed(4)} s`]; } },
  { id: "kv", name: "KV cache size", ins: [["L", "Layers", 32], ["h", "KV heads", 32], ["d", "Head dimension", 128], ["s", "Sequence length (tokens)", 4096], ["bt", "Batch (users)", 1], ["by", "Bytes per number", 2]],
    run: (x) => { const per = 2 * x.L * x.h * x.d * x.by; const tot = per * x.s * x.bt; return [`KV = 2 × layers × kv_heads × head_dim × seq_len × batch × bytes`, `per token = 2 × ${x.L} × ${x.h} × ${x.d} × ${x.by} = ${per.toLocaleString("en-US")} bytes`, `total     = ${per.toLocaleString("en-US")} × ${x.s} × ${x.bt}`, `          = ${tot.toLocaleString("en-US")} bytes ≈ ${(tot / 1e9).toFixed(2)} GB`]; } },
  { id: "spec", name: "Speculative speedup", ins: [["a", "Acceptance rate α", 0.8], ["k", "Guesses per round k", 5], ["c", "Draft cost ÷ big-model cost", 0.043]],
    run: (x) => { const e = (1 - Math.pow(x.a, x.k + 1)) / (1 - x.a); const s = e / (x.k * x.c + 1); return [`tokens per round = (1 − α^(k+1)) ÷ (1 − α)`, `                 = (1 − ${x.a}^${x.k + 1}) ÷ ${(1 - x.a).toFixed(2)} = ${e.toFixed(3)}`, `cost per round   = k × c + 1 = ${(x.k * x.c + 1).toFixed(3)} big-model steps`, `speedup          = ${e.toFixed(3)} ÷ ${(x.k * x.c + 1).toFixed(3)} = ${s.toFixed(3)}×`]; } },
  { id: "bubble", name: "Pipeline bubble", ins: [["p", "Pipeline stages (GPUs)", 4], ["m", "Micro-batches", 12]],
    run: x => [`bubble share = (p − 1) ÷ (m + p − 1)`, `             = ${x.p - 1} ÷ ${x.m + x.p - 1}`, `             = ${((x.p - 1) / (x.m + x.p - 1) * 100).toFixed(1)}%`] },
  { id: "attn", name: "Attention memory traffic", ins: [["N", "Sequence length N", 4096], ["d", "Head dimension d", 128], ["br", "Query tile rows Br (0 = no tiling)", 256]],
    run: (x) => { const mib = (v: number) => (v / 1048576).toFixed(1) + " MiB"; const qkvo = 4 * x.N * x.d * 2; if (!x.br) { const sc = 4 * x.N * x.N * 2; return [`standard = Q,K,V,O + write/read scores + write/read probabilities`, `         = 4·N·d·2 + 4·N²·2 bytes`, `         = ${mib(qkvo)} + ${mib(sc)} = ${mib(qkvo + sc)}`]; } const t = 2 * x.N * x.d * 2 + (x.N / x.br) * 2 * x.N * x.d * 2; return [`tiled = read Q + write O + (N ÷ Br) × read K and V`, `      = ${mib(2 * x.N * x.d * 2)} + ${x.N / x.br} × ${mib(2 * x.N * x.d * 2)}`, `      = ${mib(t)}`]; } }
];

/* tiny safe arithmetic evaluator for the scratchpad: + - * / ^ ( ) and numbers */
export function evalExpr(src: string): number {
  let i = 0; const s = src.replace(/\s+/g, "").replace(/×/g, "*").replace(/÷/g, "/");
  const peek = () => s[i];
  function num(): number { const m = /^\d*\.?\d+(e[+-]?\d+)?/i.exec(s.slice(i)); if (!m) throw new Error("expected a number at position " + (i + 1)); i += m[0].length; return parseFloat(m[0]); }
  function atom(): number { if (peek() === "(") { i++; const v = add(); if (peek() !== ")") throw new Error("missing )"); i++; return v; } if (peek() === "-") { i++; return -atom(); } return num(); }
  function pow(): number { let v = atom(); if (peek() === "^") { i++; v = Math.pow(v, pow()); } return v; }
  function mul(): number { let v = pow(); while (peek() === "*" || peek() === "/") { const o = s[i++]; const r = pow(); v = o === "*" ? v * r : v / r; } return v; }
  function add(): number { let v = mul(); while (peek() === "+" || peek() === "-") { const o = s[i++]; const r = mul(); v = o === "+" ? v + r : v - r; } return v; }
  const v = add(); if (i < s.length) throw new Error("unexpected “" + s[i] + "”"); return v;
}

