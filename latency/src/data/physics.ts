/* =====================================================================
   PHYSICS: reference hardware, model shapes, formatting and the shared
   simulation helpers used by the chapters. All of it is Simplified (see
   each puzzle's "Simplified:" note).
   ===================================================================== */
import type { Dist, GanttRow, GanttSeg, Params, WordItem } from "../types";


/* =====================================================================
   1. REFERENCE NUMBERS
   One reference GPU and one reference model shape are used throughout,
   so the player's numbers stay comparable from chapter to chapter.
   ===================================================================== */
export const GPU = {
  memGB: 80,          // HBM capacity (round number, like an 80 GB data-center GPU)
  bwGBs: 2000,        // HBM bandwidth in GB/s (close to an NVIDIA A100 80GB: ~2,039 GB/s)
  tflops: 300         // dense FP16 tensor throughput (close to an A100: 312 TFLOPS)
};
// A 7B model shaped like Llama 2 7B: 32 layers, 32 heads, head dimension 128.
export const M7 = { params: 7e9, layers: 32, heads: 32, kvHeads: 32, headDim: 128 };
// A 70B model shaped like Llama 2 70B: 80 layers, 64 query heads, 8 KV heads, head dimension 128.
export const M70 = { params: 70e9, layers: 80, heads: 64, kvHeads: 8, headDim: 128 };

/** KV cache bytes for ONE token: 2 (K and V) × layers × kvHeads × headDim × bytes */
type ModelShape = { layers: number; kvHeads: number; headDim: number };
export function kvBytesPerToken(m: ModelShape, kvHeads?: number, bytes?: number): number { return 2 * m.layers * (kvHeads ?? m.kvHeads) * m.headDim * (bytes ?? 2); }
export const KV7 = kvBytesPerToken(M7);           // 524,288 bytes = 0.5 MiB per token
export const W7_GB = M7.params * 2 / 1e9;         // 14 GB in FP16
export const MEM_STEP_7 = W7_GB / GPU.bwGBs;      // 0.007 s to read all 7B weights once
export const FLOP_PER_TOKEN_7 = 2 * M7.params;    // ~2 FLOPs per parameter per token

/* ---------- small formatting helpers ---------- */
export const fmt: Record<string, (v: number) => string> = {
  s: v => !isFinite(v) ? "—" : v < 0.1 ? (v * 1000).toFixed(1) + " ms" : v < 10 ? v.toFixed(2) + " s" : v.toFixed(1) + " s",
  ms: v => !isFinite(v) ? "—" : v.toFixed(v < 10 ? 2 : 1) + " ms",
  gb: v => !isFinite(v) ? "—" : v.toFixed(v < 10 ? 2 : 1) + " GB",
  mib: v => v.toFixed(1) + " MiB",
  int: v => Math.round(v).toLocaleString("en-US"),
  pct: v => (v * 100).toFixed(1) + "%",
  x: v => v.toFixed(2) + "×",
  tps: v => !isFinite(v) ? "—" : v.toFixed(v < 100 ? 1 : 0) + " tok/s",
  n1: v => v.toFixed(1),
  n2: v => v.toFixed(2),
  usd: v => "$" + v.toFixed(2),
  steps: v => Math.round(v) + " steps",
  yn: v => v ? "yes" : "no",
  kb: v => (v / 1024).toFixed(1) + " KB"
};
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
/* deterministic random numbers so replays are identical */
export function rng(seed: number): () => number { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 100000) / 100000; }; }



/* ---- shared physics helpers (all Simplified; see notes in reveals) ---- */
// time for one forward step over n tokens of a model with P params and W GB of weights
export function stepTime(n: number, P: number, wGB: number, tflops: number, bw: number) { return Math.max(wGB / bw, 2 * P * n / (tflops * 1e12)); }
export function specSpeed(a: number, k: number, c: number) { return (1 - Math.pow(a, k + 1)) / (1 - a) / (k * c + 1); }
export function softmaxT(logits: number[], T: number) { const z = logits.map(l => l / T); const mx = Math.max(...z); const e = z.map(v => Math.exp(v - mx)); const s = sum(e); return e.map(v => v / s); }
/* apply temperature, top-k and top-p; return kept flags and renormalised probabilities */
export function sampleDist(items: WordItem[], T: number, k: number, p: number): Dist {
  const pr = softmaxT(items.map(i => i.l), T);
  const order = pr.map((v, i) => i).sort((a, b) => pr[b] - pr[a]);
  const keep: boolean[] = new Array(items.length).fill(false); let cum = 0;
  order.forEach((idx, rank) => { if (rank < k && cum < p - 1e-12) { keep[idx] = true; cum += pr[idx]; } });
  const ks = sum(pr.filter((v, i) => keep[i]));
  const fin = pr.map((v, i) => keep[i] ? v / ks : 0);
  const H = -sum(fin.filter(v => v > 0).map(v => v * Math.log2(v)));
  const bad = sum(fin.filter((v, i) => items[i].bad));
  return { raw: pr, fin, keep, eff: Math.pow(2, H), bad };
}

/* ---- Chapter 13 word lists (logits are hand-made for the puzzle) ---- */
const word = (a: (string | number)[]): WordItem => ({ w: String(a[0]), l: Number(a[1]), bad: !!a[2] });
export const WEATHER: WordItem[] = ([["sunny", 2.2], ["warm", 1.9], ["perfect", 1.8], ["cloudy", 1.7], ["mild", 1.5], ["lovely", 1.4], ["grey", 1.2], ["windy", 1.0], ["rainy", 0.9], ["cold", 0.7],
  ["purple", -0.3, 1], ["seventeen", -0.5, 1], ["sideways", -0.6, 1], ["banana", -0.8, 1]] as (string | number)[][]).map(word);
export const FRANCE: WordItem[] = ([["Paris", 7.0], ["Lyon", 2.2, 1], ["Marseille", 1.9, 1], ["a", 1.7], ["the", 1.5], ["located", 1.2], ["Berlin", 0.8, 1], ["home", 0.6], ["not", 0.4], ["purple", -1.0, 1]] as (string | number)[][])
  .map(word);
export const STORY: WordItem[] = ([["the", 1.6], ["a", 1.5], ["she", 1.3], ["he", 1.2], ["nobody", 1.0], ["everything", 0.95], ["silence", 0.9], ["rain", 0.8], ["someone", 0.75], ["light", 0.7], ["music", 0.6], ["it", 0.55],
  ["banana", -1.6, 1], ["seventeen", -1.8, 1]] as (string | number)[][]).map(word);

/* ---- Chapter 5 continuous-batching workload ---- */
export const ARRIVALS = [0, 0, 0, 0, 10, 20, 30, 40, 50, 60, 70, 80];
export const LENGTHS = [30, 200, 50, 120, 40, 90, 30, 150, 60, 40, 100, 70];
export function scheduleSim(policy: string, S: number): { span: number; lat: number; util: number; rows: GanttRow[] } {
  const n = ARRIVALS.length, start: number[] = Array(n).fill(-1), fin: number[] = Array(n).fill(-1), slotOf: number[] = Array(n).fill(-1);
  const slots: number[] = Array(S).fill(-1), rem = LENGTHS.slice(); let t = 0, next = 0; const idle: number[][] = Array.from({ length: S }, () => []);
  let guard = 0;
  while (fin.some(v => v < 0) && guard++ < 5000) {
    const anyActive = slots.some(v => v >= 0);
    if (policy === "continuous" || !anyActive) {
      for (let s = 0; s < S; s++) if (slots[s] < 0 && next < n && ARRIVALS[next] <= t) { slots[s] = next; start[next] = t; slotOf[next] = s; next++; }
    }
    if (!slots.some(v => v >= 0)) { t = ARRIVALS[next]; continue; }
    for (let s = 0; s < S; s++) {
      const r = slots[s];
      if (r < 0) { idle[s].push(t); continue; }
      rem[r]--; if (rem[r] === 0) { fin[r] = t + 1; slots[s] = -1; }
    }
    t++;
  }
  const span = Math.max(...fin);
  const lat = sum(fin.map((f, i) => f - ARRIVALS[i])) / n;
  const util = sum(LENGTHS) / (S * span);
  // compress idle steps into segments for drawing
  const rows = Array.from({ length: S }, (_, s) => {
    const segs: GanttSeg[] = [];
    for (let i = 0; i < n; i++) if (slotOf[i] === s) segs.push({ s: start[i], e: fin[i], kind: "flow", label: "R" + (i + 1) });
    let a: number | null = null, prev = 0;
    idle[s].forEach(v => { if (a === null) { a = v; prev = v; } else if (v === prev + 1) prev = v; else { segs.push({ s: a as number, e: prev + 1, kind: "pile" }); a = v; prev = v; } });
    if (a !== null) segs.push({ s: a, e: prev + 1, kind: "pile" });
    return { label: "slot " + (s + 1), segs };
  });
  return { span, lat, util, rows };
}

/* ---- Chapter 6 memory requests (in cells of 16 tokens) ---- */
export const REQ6 = [3, 10, 5, 14, 4, 6, 2, 9];

/* ---- Finale model: 70B, GQA with 8 KV heads ---- */
export const KV70 = kvBytesPerToken(M70);  // 327,680 bytes per token in FP16
export function finaleSim(p: Params) {
  const bytes = ({ FP16: 2, FP8: 1, INT4: 0.5 } as Record<string, number>)[p.prec], quality = ({ FP16: 100, FP8: 99.5, INT4: 97.5 } as Record<string, number>)[p.prec];
  const g = +p.gpus, B = p.batch, cont = p.sched === "continuous";
  const wGB = 70 * bytes, ctx = 2000, maxCtx = 8192;
  const kvSeqGB = (p.paged ? ctx : maxCtx) * KV70 / 1e9;              // without paging, reserve for the maximum length
  const draftGB = p.spec ? 3 * bytes : 0;                                // a 3B draft model at the same precision
  const memPerGPU = (wGB + draftGB + B * kvSeqGB) / g + 2;              // +2 GB runtime overhead per GPU
  const memT = (wGB / g + B * (ctx * KV70 / 1e9) / g) / GPU.bwGBs;     // bytes actually read per step
  const compT = 2 * 70e9 * B / (g * GPU.tflops * 1e12);
  const comm = g > 1 ? 160 * 10e-6 * Math.log2(g) : 0;                  // 2 all-reduces × 80 layers × 10 µs × log2(g)
  let step = Math.max(memT, compT) + comm;
  let perStep = 1;
  if (p.spec) { // speculative decoding pays off only while steps are memory-bound
    const memBound = compT < 0.5 * memT; perStep = memBound ? 2.4 : 1.0; step *= memBound ? 1.3 : 1.15;
  }
  const util = cont ? 0.95 : 0.55;
  const perUser = perStep / step;
  const tput = B * util * perUser;
  const prefillTok = p.prefix ? 500 : 1500;
  const prefill = Math.max(2 * 70e9 * prefillTok / (g * GPU.tflops * 1e12), memT);
  const wait = cont ? step * 2 : 0.5 * 500 * step / perStep;          // static: wait on average half a batch
  const ttft = prefill + wait;
  const cost = g * 2 / (tput * 3600) * 1e6;                             // $2 per GPU-hour
  return { memPerGPU, perUser, tput, ttft, cost, quality, step, memT, compT, comm };
}

