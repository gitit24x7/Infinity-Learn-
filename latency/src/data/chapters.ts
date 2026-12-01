/* =====================================================================
   CHAPTERS — all puzzle content lives here.
   Markup inside strings:  [[glossaryKey|shown text]]  and **bold**.
   ===================================================================== */
import type { AssignControl, AssignItem, Chapter, GanttRow, GanttSeg, GridCell, Params } from "../types";
import { FLOP_PER_TOKEN_7, FRANCE, GPU, KV7, LENGTHS, M70, MEM_STEP_7, REQ6, STORY, WEATHER, finaleSim, fmt, kvBytesPerToken, rng, sampleDist, scheduleSim, specSpeed, stepTime, sum } from "./physics";

/* items for drag-and-drop puzzles, defined once so their sims can read sizes */
const C2P1: AssignControl = { id: "place", type: "assign", label: "Drag (or tap, then tap a GPU) to place models",
  items: [{ id: "m13", label: "13B", size: 26 }, { id: "m8", label: "8B", size: 16 }, { id: "m7", label: "7B", size: 14 }, { id: "m3", label: "3B", size: 6 }, { id: "m2", label: "2B", size: 4 }, { id: "m34", label: "34B", size: 68 }],
  bins: [{ id: "A", label: "GPU A", cap: 24 }, { id: "B", label: "GPU B", cap: 24 }, { id: "C", label: "GPU C", cap: 40 }], hideSize: true, unit: "GB" };
const C5P2: AssignControl = { id: "place", type: "assign", label: "Group the requests into two batches",
  items: [{ id: "r1", label: "R1 · 40", size: 40 }, { id: "r2", label: "R2 · 380", size: 380 }, { id: "r3", label: "R3 · 60", size: 60 }, { id: "r4", label: "R4 · 400", size: 400 }, { id: "r5", label: "R5 · 50", size: 50 }, { id: "r6", label: "R6 · 420", size: 420 }],
  bins: [{ id: "A", label: "Batch A (runs first)", slots: 3 }, { id: "B", label: "Batch B (runs second)", slots: 3 }] };
const C9P2: AssignControl = { id: "place", type: "assign", label: "Drag apps into the cache",
  items: [{ id: "A", label: "App A · 4,000 tok · 40%", size: 4000 * KV7 / 1e9, tok: 4000, share: 0.4 }, { id: "B", label: "App B · 1,000 tok · 30%", size: 1000 * KV7 / 1e9, tok: 1000, share: 0.3 },
    { id: "C", label: "App C · 6,000 tok · 5%", size: 6000 * KV7 / 1e9, tok: 6000, share: 0.05 }, { id: "D", label: "App D · 2,000 tok · 20%", size: 2000 * KV7 / 1e9, tok: 2000, share: 0.2 },
    { id: "E", label: "App E · 3,000 tok · 5%", size: 3000 * KV7 / 1e9, tok: 3000, share: 0.05 }],
  bins: [{ id: "cache", label: "Prefix cache", cap: 4 }], unit: "GB" };
const sz = (i: { size?: number }) => i.size ?? 0;
/** look up a table by a control value (numbers and strings both work as keys) */
const pick = (o: Record<string, number>, k: unknown) => o[String(k)];
/** the contiguous-allocation picture for Chapter 6, puzzle 2 */
function contig6() { const cells: GridCell[] = []; for (let i = 0; i < 4; i++) for (let c = 0; c < 14; c++) cells.push({ o: i, k: c < REQ6[i] ? "used" : "waste" }); while (cells.length < 64) cells.push({ o: -1, k: "free" });
  return { m: { admitted: 4, need: 56, entries: 4, waste: (56 - 32) / 64, failed: 0 }, T: 64, viz: { type: "grid" as const, cols: 16, cells } }; }

export const CHAPTERS: Chapter[] = [
/* ------------------------------------------------------------------ */
{ id: "c1", n: 1, title: "Tokens", blurb: "Models read and write text in small pieces, one piece at a time.", part: "loop",
  summary: { can: ["what a token is", "why answers stream out word by word", "why short and long answers are limited by different things"],
    para: "A language model doesn't write a whole answer at once. It writes one token, a chunk of text roughly three-quarters of a word long, then feeds everything so far back in to choose the next one. So answer time is two parts: a wait before the first token, then a fixed time per token. For a short reply, the first wait dominates; for a long essay, the time per token does." },
  puzzles: [
  { id: "c1p1", title: "How long is too long?",
    situation: "Your product manager wants every answer to finish within **8 seconds**, and wants answers as long as possible. The model shows its first [[token|token]] after 0.5 s, then writes **40 tokens per second**. One token is about ¾ of a word.",
    predict: { q: "When the model answers, how does the text come out?", o: ["All at once, after the model has thought of the whole answer", "One token at a time, each chosen after the previous one", "In random order, then rearranged"], a: 1,
      why: "Models are [[autoregressive|autoregressive]]: token 10 is chosen using tokens 1 to 9, so it can't exist before them." },
    controls: [{ id: "words", type: "range", label: "Maximum answer length (words)", min: 50, max: 600, step: 10, value: 100, fmt: v => v + " words" }],
    sim(p: Params) { const tokens = Math.round(p.words / 0.75), total = 0.5 + tokens / 40;
      return { m: { tokens, total, words: p.words }, T: Math.min(tokens, 160),
        viz: { type: "stream", tmax: Math.max(10, total + 1), deadline: 8, lanes: [{ label: p.words + " words", ttft: 0.5, n: tokens, tpot: 1 / 40 }] } }; },
    metrics: [{ k: "tokens", l: "Answer tokens", f: fmt.int, term: "token" }, { k: "total", l: "Total time", f: fmt.s, term: "latency" }],
    goals: [{ k: "total", op: "<=", v: 8, l: "Answer finishes within 8 s", f: fmt.s }, { k: "words", op: ">=", v: 200, l: "Allow at least 200 words (as long as possible)", f: v => v + " words" }],
    why: (m) => m.total > 8 ? `${m.tokens} tokens at 40 per second take ${(m.tokens / 40).toFixed(1)} s on top of the 0.5 s wait, which passes the 8 s line.` : `It fits, but the answer could be longer: there is still ${(8 - m.total).toFixed(1)} s of unused time.`,
    hints: ["How much of the 8 seconds is actually available for writing tokens?", "Subtract the 0.5 s wait, multiply by 40 tokens per second to get a token budget, then convert tokens to words.", "(8 − 0.5) × 40 = 300 tokens. At ¾ of a word per token that is 225 words; pick the largest setting that doesn't exceed it."],
    reveal: { name: "Autoregressive generation", cite: "",
      body: "You treated the answer as a queue of tokens leaving one at a time. That is exactly what happens: for every token, the GPU runs a full [[forward|forward pass]] through every layer of the model, picks one token, appends it, and runs again. The text you see streaming is the model's actual working speed, not a typing animation. Many tokenizers are built with byte-pair encoding, which Sennrich, Haddow and Birch adapted for neural translation in 2016.",
      formula: (p, m) => `total time = TTFT + tokens ÷ speed\n           = 0.5 s + ${m.tokens} ÷ 40\n           = ${m.total.toFixed(2)} s`,
      simpl: "Real speed is not perfectly constant, and the words-per-token ratio depends on the language and tokenizer." },
    reflect: { q: "Why can't the model simply write token 50 before token 49?", o: ["It could, but it would be slower", "Choosing token 50 uses token 49 as input, so token 49 must exist first", "Token 50 is always a space"], a: 1,
      why: "Each token is predicted from all previous tokens. The order is a dependency, not a style choice." },
    chart: { x: "words", y: "total", xl: "answer length (words)", yl: "total time (s)" },
    mine: (p, m) => `allowed ${p.words} words (${m.tokens} tokens), finishing in ${m.total.toFixed(2)} s` },

  { id: "c1p2", title: "Where to spend the effort",
    situation: "You have **10 units of engineering effort**. Each unit spent on the start cuts 0.2 s from the first-token wait (starting at 2.0 s). Each unit spent on speed adds 10 tokens per second (starting at 20). Two kinds of request must both feel fast: a **30-token chat reply within 1.5 s** and a **500-token report within 12 s**.",
    predict: { q: "Which request cares most about the wait before the first token?", o: ["The 30-token chat reply", "The 500-token report", "Both equally"], a: 0,
      why: "For a short reply, most of the total time is the initial wait, so that is where it is won or lost." },
    controls: [{ id: "a", type: "range", label: "Units spent on the first-token wait (the rest go to speed)", min: 0, max: 10, step: 1, value: 2, fmt: v => `${v} start · ${10 - v} speed` }],
    sim(p: Params) { const ttft = 2 - 0.2 * p.a, tps = 20 + 10 * (10 - p.a), short = ttft + 30 / tps, long = ttft + 500 / tps;
      return { m: { ttft, tps, short, long }, T: 120,
        viz: { type: "stream", tmax: Math.max(14, long + 1), lanes: [{ label: "chat · 30 tok", ttft, n: 30, tpot: 1 / tps, deadline: 1.5 }, { label: "report · 500 tok", ttft, n: 500, tpot: 1 / tps, deadline: 12 }] } }; },
    metrics: [{ k: "ttft", l: "Time to first token", f: fmt.s, term: "ttft" }, { k: "tps", l: "Speed", f: fmt.tps, term: "tpot" }, { k: "short", l: "Chat reply total", f: fmt.s }, { k: "long", l: "Report total", f: fmt.s }],
    goals: [{ k: "short", op: "<=", v: 1.5, l: "Chat reply done within 1.5 s", f: fmt.s }, { k: "long", op: "<=", v: 12, l: "Report done within 12 s", f: fmt.s }],
    why: (m) => m.short > 1.5 ? `The chat reply is mostly waiting: ${m.ttft.toFixed(1)} s of its ${m.short.toFixed(2)} s is the first-token wait.` : `The report is mostly writing: 500 tokens at ${m.tps} per second take ${(500 / m.tps).toFixed(1)} s.`,
    hints: ["Look at each request's total. Which part of it, the wait or the writing, is bigger?", "Short replies need a small first-token wait; long reports need many tokens per second. Find the split that is good enough for both.", "Try spending 5, 6 or 7 units on the start."],
    reveal: { name: "TTFT and TPOT: the two halves of latency", cite: "",
      body: "You found that one number, “speed”, isn't enough. Engineers split [[latency|latency]] into [[ttft|time to first token]] (TTFT), which users feel as responsiveness, and [[tpot|time per output token]] (TPOT), which sets how fast text streams. Different products weigh them differently, which is why serving systems report both.",
      formula: (p, m) => `chat   = TTFT + 30 × TPOT  = ${m.ttft.toFixed(1)} + 30 ÷ ${m.tps} = ${m.short.toFixed(2)} s\nreport = TTFT + 500 × TPOT = ${m.ttft.toFixed(1)} + 500 ÷ ${m.tps} = ${m.long.toFixed(2)} s`,
      simpl: "The effort “units” are invented; in later chapters you'll meet the real techniques that improve each half." },
    reflect: { q: "A voice assistant speaks its answer aloud as it's generated. Which matters more for it?", o: ["TTFT, since speech is slower than generation once it starts", "TPOT, because long answers dominate", "Neither"], a: 0,
      why: "Once speech begins, generation only needs to stay ahead of the speaking rate, so the initial wait is what the user notices." },
    chart: { x: "short", y: "long", xl: "chat reply time (s)", yl: "report time (s)" },
    mine: (p, m) => `${p.a} units on the start, ${10 - p.a} on speed: chat ${m.short.toFixed(2)} s, report ${m.long.toFixed(1)} s` }
  ] },
/* ------------------------------------------------------------------ */
{ id: "c2", n: 2, title: "Memory", blurb: "Before a model can answer, it has to fit.", part: "weights",
  summary: { can: ["how to compute a model's memory from its parameter count", "why a GPU's memory has to hold more than the weights", "why some models need more than one GPU"],
    para: "A model is billions of numbers called parameters. Each one takes a fixed number of bytes; 2 bytes in the common FP16 format. So a 7-billion-parameter model needs about 7 × 2 = 14 GB just to exist on a GPU. And that's not the whole bill: every conversation in progress also needs its own working memory, so the space left after the weights decides how many people you can serve at once." },
  puzzles: [
  { id: "c2p1", title: "Fit the models",
    situation: "You have three [[gpu|GPUs]] (24, 24 and 40 GB) and six models stored in [[fp16|FP16]], which uses 2 bytes per [[parameter|parameter]]. Place every model that can fit. One of them may not fit anywhere; leave it in the tray.",
    predict: { q: "How much memory does a 7-billion-parameter model need in FP16?", o: ["3.5 GB", "7 GB", "14 GB", "28 GB"], a: 2,
      why: "7 billion parameters × 2 bytes each = 14 billion bytes = 14 GB." },
    controls: [C2P1],
    sim(p: Params) { const it = C2P1.items, bins = C2P1.bins; let over = 0, placed = 0;
      const gpus = bins.map(b => { const parts = it.filter(i => p.place[i.id] === b.id).map(i => ({ label: i.label, v: sz(i), kind: "ink" as const })); const used = sum(parts.map(x => x.v)); over = Math.max(over, used - (b.cap ?? 0)); return { label: b.label, cap: b.cap ?? 0, parts }; });
      it.forEach(i => { if (p.place[i.id] && i.id !== "m34") placed++; });
      const bad34 = !!p.place.m34;
      return { m: { placed, over: Math.max(0, over), bad34: bad34 ? 1 : 0 }, T: 40, viz: { type: "gpus", gpus } }; },
    metrics: [{ k: "placed", l: "Models that fit, placed", f: v => v + " of 5" }, { k: "over", l: "Worst overflow", f: fmt.gb, term: "gb" }],
    goals: [{ k: "placed", op: ">=", v: 5, l: "Every model that can fit is placed", f: v => v + " / 5" }, { k: "over", op: "<=", v: 0, l: "No GPU over capacity", f: fmt.gb }],
    why: (m) => m.over > 0 ? `One GPU is asked to hold ${m.over.toFixed(0)} GB more than it has; memory can't be borrowed from a neighbour.` : m.bad34 ? "The 34B model needs 68 GB, more than any single GPU here, so it can never fit." : "Some model that would fit is still in the tray.",
    hints: ["Before placing anything: how many GB does each model need?", "Multiply billions of parameters by 2 bytes. Place the largest model that fits first, then fill the gaps.", "13B = 26 GB and 7B = 14 GB fill GPU C exactly. 34B = 68 GB fits nowhere."],
    reveal: { name: "Weight memory = parameters × bytes per parameter", cite: "",
      body: "You did the first calculation every inference engineer does. The model's [[weights|weights]] must sit entirely in the GPU's own memory, [[hbm|HBM]], because they are read during every [[forward|forward pass]]. A model that's too big for one GPU must be split across several, which costs communication (Chapter 12), or stored with fewer bytes per parameter (Chapter 7).",
      formula: (p, m) => `13B × 2 bytes = 26 GB    8B × 2 = 16 GB    7B × 2 = 14 GB\n 3B × 2 bytes =  6 GB    2B × 2 =  4 GB   34B × 2 = 68 GB (> 40 GB)`,
      simpl: "Real deployments also need memory for activations, the runtime and the KV cache; here only weights are counted." },
    reflect: { q: "A 34B model would fit on GPU C if it were stored with how many bytes per parameter or fewer?", o: ["2", "1.5", "1 (about 34 GB)", "It never fits"], a: 2,
      why: "34B × 1 byte = 34 GB, under 40 GB. Using fewer bytes per number is called quantization, Chapter 7." },
    chart: null,
    mine: (p, m) => { const by: Record<string, string[]> = {}; Object.entries(p.place as Record<string, string | null>).forEach(([k, v]) => { if (v) (by[v] = by[v] || []).push(k.slice(1) + "B"); }); return Object.entries(by).map(([g, l]) => `GPU ${g}: ${l.join(" + ")}`).join("; "); } },

  { id: "c2p2", title: "Room for conversations",
    situation: "A 7B model (14 GB) runs on a **24 GB** GPU. The runtime needs 1 GB. Each conversation in progress also needs its own working memory: about **1.05 GB** for a 2,000-token conversation. (Chapter 4 explains what this memory holds.) Serve as many people at once as possible.",
    predict: { q: "Roughly how many simultaneous conversations fit?", o: ["About 2", "About 8", "About 20", "Unlimited; conversations are just text"], a: 1,
      why: "24 − 14 − 1 = 9 GB left, and 9 ÷ 1.05 ≈ 8.6, so 8 whole conversations." },
    controls: [{ id: "users", type: "range", label: "Simultaneous conversations", min: 1, max: 16, step: 1, value: 3, fmt: v => v + " users" }],
    sim(p: Params) { const per = 2000 * KV7 / 1e9; const parts = [{ label: "weights", v: 14, kind: "ink" }, { label: "runtime", v: 1, kind: "soft" }, { label: p.users + " conversations", v: p.users * per, kind: "flow" }];
      const mem = 15 + p.users * per; return { m: { mem, users: p.users, free: 24 - mem }, T: 40, viz: { type: "gpus", gpus: [{ label: "GPU · 24 GB", cap: 24, parts }] } }; },
    metrics: [{ k: "mem", l: "Memory used", f: fmt.gb, term: "gb" }, { k: "free", l: "Memory free", f: fmt.gb }],
    goals: [{ k: "mem", op: "<=", v: 24, l: "Fits in 24 GB", f: fmt.gb }, { k: "users", op: ">=", v: 8, l: "Serve as many as possible (at least 8)", f: v => v + " users" }],
    why: (m) => m.mem > 24 ? `${m.users} conversations need ${(m.mem - 15).toFixed(1)} GB, but only 9 GB is left after weights and runtime.` : `There's still ${m.free.toFixed(1)} GB free; at 1.05 GB each, more people would fit.`,
    hints: ["After the weights and the runtime, how much memory is left?", "Divide what's left by the memory per conversation and round down.", "(24 − 14 − 1) ÷ 1.05 ≈ 8.6, so 8 conversations."],
    reveal: { name: "The memory budget: weights + working memory + overhead", cite: "",
      body: "You discovered that the weights are a fixed cost, and the leftover space decides how many people a GPU can serve. That leftover is mostly spent on the [[kv-cache|KV cache]], a per-conversation memory you'll meet in Chapter 4. Many later techniques in this game exist to stretch this leftover space.",
      formula: (p, m) => `free for conversations = 24 − 14 − 1 = 9 GB\nper conversation       = 2,000 tokens × 524,288 bytes ≈ 1.05 GB\nusers                  = ⌊9 ÷ 1.05⌋ = 8   (you chose ${p.users}: ${m.mem.toFixed(2)} GB used)`,
      simpl: "The per-conversation memory grows with conversation length; here every conversation is assumed to be 2,000 tokens." },
    reflect: { q: "If conversations were twice as long (4,000 tokens), how many would fit?", o: ["About 8", "About 4", "About 16"], a: 1,
      why: "Per-conversation memory grows in proportion to length: 2.1 GB each, so 9 ÷ 2.1 ≈ 4." },
    chart: null,
    mine: (p, m) => `${p.users} conversations, ${m.mem.toFixed(2)} GB of 24 GB used` }
  ] },
/* ------------------------------------------------------------------ */
{ id: "c3", n: 3, title: "Prefill and decode", blurb: "Why reading the question is fast and writing the answer is slow.", part: "loop",
  summary: { can: ["why reading a prompt is fast but writing an answer is slow", "what “memory-bound” and “compute-bound” mean", "why a GPU with more bandwidth speeds up long answers more than one with more compute"],
    para: "Every step, the GPU must move all the model's weights from memory to its arithmetic units. When it reads a prompt, it processes thousands of tokens in that one trip, so the arithmetic is the bottleneck: prefill is compute-bound. When it writes an answer, it produces one token per trip, so it spends most of its time waiting for weights to arrive: decode is memory-bound. That's why long answers are slow even on very powerful chips." },
  puzzles: [
  { id: "c3p1", title: "The crossover",
    situation: "Each step, the GPU reads all 14 GB of a 7B model's weights, which takes **7 ms** at 2,000 GB/s. It also does about **2 calculations per weight per token** processed in that step, at 300 trillion calculations per second. Find the **smallest number of tokens per step** at which the arithmetic takes as long as reading the weights.",
    predict: { q: "When the GPU writes an answer one token per step, what is it mostly doing?", o: ["Arithmetic", "Waiting for weights to arrive from memory", "Talking to other GPUs"], a: 1,
      why: "One token needs only about 14 billion calculations, under 0.05 ms at 300 TFLOPS, but reading 14 GB takes 7 ms." },
    controls: [{ id: "n", type: "range", label: "Tokens processed in one step", min: 1, max: 400, step: 1, value: 1, fmt: v => v + " tokens" }],
    sim(p: Params) { const memT = MEM_STEP_7 * 1000, comp = (n: number) => FLOP_PER_TOKEN_7 * n / (GPU.tflops * 1e12) * 1000; const compT = comp(p.n);
      const xs = []; for (let n = 1; n <= 400; n += 3) xs.push(n);
      return { m: { memT, compT, ratio: compT / memT, n: p.n }, T: 60,
        viz: { type: "curve", xl: "tokens per step", yl: "time per step (ms)", xmax: 400, ymax: 20, marker: { x: p.n, label: p.n + " tok" },
          series: [{ label: "reading weights", kind: "pile", pts: xs.map(n => [n, memT]) }, { label: "arithmetic", kind: "flow", pts: xs.map(n => [n, comp(n)]) }] } }; },
    metrics: [{ k: "memT", l: "Reading weights", f: fmt.ms, term: "bandwidth" }, { k: "compT", l: "Arithmetic", f: fmt.ms, term: "flops" }, { k: "ratio", l: "Arithmetic ÷ reading", f: fmt.x, term: "arith" }],
    goals: [{ k: "ratio", op: ">=", v: 1, l: "Arithmetic time has caught up with reading time", f: fmt.x }, { k: "n", op: "<=", v: 160, l: "…using the smallest number of tokens (within 10)", f: v => v + " tok" }],
    why: (m) => m.ratio < 1 ? `At ${m.n} token${m.n === 1 ? "" : "s"} per step the arithmetic takes ${m.compT.toFixed(2)} ms, but the weights still take 7 ms to arrive; the arithmetic units are idle ${((1 - m.ratio) * 100).toFixed(0)}% of the time.` : `It works, but ${m.n} tokens is past the crossover; find the smallest number that still catches up.`,
    hints: ["How long does the arithmetic for ONE token take?", "One token needs 2 × 7 billion calculations. Divide by 300 trillion per second, then ask how many tokens fill 7 ms.", "Arithmetic per token ≈ 0.0467 ms, and 7 ÷ 0.0467 = 150 tokens."],
    reveal: { name: "Arithmetic intensity and the roofline", cite: "The roofline model: Williams, Waterman and Patterson, 2009.",
      body: "You found the GPU's balance point: about 150 tokens per step. Below it, a step is [[memory-bound|memory-bound]]: the chip waits for data. Above it, it is [[compute-bound|compute-bound]]. The ratio of calculations to bytes moved is called [[arith|arithmetic intensity]]. Decoding one token at a time sits far below the line, which is the root of most of this game.",
      formula: (p, m) => `crossover ≈ FLOPS ÷ bandwidth ÷ (FLOPs per token per byte of weights)\n          = 300×10¹² ÷ 2,000×10⁹ ÷ (2 × 7×10⁹ ÷ 14×10⁹)\n          = 150 ÷ 1 = 150 tokens        (you chose ${p.n}: ratio ${m.ratio.toFixed(2)})`,
      simpl: "We ignore attention's own arithmetic and memory traffic, and real GPUs reach only part of their peak numbers." },
    reflect: { q: "A new GPU doubles compute but keeps the same bandwidth. Where does the crossover move?", o: ["To about 75 tokens", "To about 300 tokens", "It stays at 150"], a: 1,
      why: "Arithmetic gets twice as fast, so you need twice as many tokens per step to keep it busy while the weights load." },
    chart: { x: "n", y: "ratio", xl: "tokens per step", yl: "arithmetic ÷ reading" },
    mine: (p, m) => `crossover at ${p.n} tokens per step (ratio ${m.ratio.toFixed(2)})` },

  { id: "c3p2", title: "Two jobs, two chips",
    situation: "Two GPUs are available. **GPU X** has double compute (600 TFLOPS, 2,000 GB/s). **GPU Y** has double bandwidth (300 TFLOPS, 4,000 GB/s). Two jobs on a 7B model: **Summarize** a 20,000-token document into 100 tokens within 1.2 s, and **write a Story** of 1,000 tokens from a 50-token prompt within 4.5 s. Give each job its GPU.",
    predict: { q: "Which job spends most of its time in prefill (reading the prompt)?", o: ["Summarize", "Story"], a: 0,
      why: "Summarize reads 20,000 tokens and writes only 100. Story reads 50 and writes 1,000." },
    controls: [{ id: "place", type: "assign", label: "Assign each job to a GPU", items: [{ id: "sum", label: "Summarize" }, { id: "story", label: "Story" }],
      bins: [{ id: "X", label: "GPU X · 600 TFLOPS · 2,000 GB/s", slots: 1 }, { id: "Y", label: "GPU Y · 300 TFLOPS · 4,000 GB/s", slots: 1 }] }],
    sim(p: Params) { const G = { X: [600, 2000], Y: [300, 4000] };
      const job = (g: string | null, pr: number, out: number) => { if (!g) return { pre: Infinity, dec: Infinity }; const [f, bw] = G[g as "X" | "Y"]; return { pre: stepTime(pr, 7e9, 14, f, bw), dec: out * stepTime(1, 7e9, 14, f, bw) }; };
      const a = job(p.place.sum, 20000, 100), b = job(p.place.story, 50, 1000);
      const S = a.pre + a.dec, T = b.pre + b.dec;
      return { m: { sum: S, story: T }, T: 50, viz: { type: "bars", unit: "s", max: 8, rows: [
        { label: "Summarize" + (p.place.sum ? " on " + p.place.sum : ""), limit: 1.2, parts: isFinite(S) ? [{ v: a.pre, kind: "flow", label: "prefill" }, { v: a.dec, kind: "pile", label: "decode" }] : [] },
        { label: "Story" + (p.place.story ? " on " + p.place.story : ""), limit: 4.5, parts: isFinite(T) ? [{ v: b.pre, kind: "flow", label: "prefill" }, { v: b.dec, kind: "pile", label: "decode" }] : [] }] } }; },
    metrics: [{ k: "sum", l: "Summarize total", f: fmt.s, term: "prefill" }, { k: "story", l: "Story total", f: fmt.s, term: "decode" }],
    goals: [{ k: "sum", op: "<=", v: 1.2, l: "Summarize within 1.2 s", f: fmt.s }, { k: "story", op: "<=", v: 4.5, l: "Story within 4.5 s", f: fmt.s }],
    why: (m) => !isFinite(m.sum) || !isFinite(m.story) ? "Both jobs need a GPU." : m.story > 4.5 ? "Story writes 1,000 tokens one per step; each step waits for 14 GB of weights, so only bandwidth helps it." : "Summarize's 20,000-token prompt is pure arithmetic in parallel, so only compute helps it.",
    hints: ["For each job, which phase is bigger: reading the prompt, or writing the answer?", "Prefill is limited by compute; decode by bandwidth. Match each job to the chip that is strong where it is weak.", "Summarize → GPU X (compute). Story → GPU Y (bandwidth)."],
    reveal: { name: "Prefill is compute-bound; decode is memory-bound", cite: "",
      body: "You matched work to hardware by its bottleneck. [[prefill|Prefill]] reads the whole prompt in parallel, with thousands of tokens per weight read, so it is limited by arithmetic. [[decode|Decode]] makes one token per step, re-reading every weight each time, so it is limited by [[bandwidth|memory bandwidth]]. Some real systems even run the two phases on separate machines for this reason.",
      formula: (p, m) => `decode step = max(14 GB ÷ bandwidth, 2 × 7×10⁹ ÷ FLOPS)\n  on Y: max(3.5 ms, 0.05 ms) = 3.5 ms → 1,000 tokens ≈ 3.5 s\nprefill     = 2 × 7×10⁹ × 20,000 ÷ FLOPS\n  on X: 2.8×10¹⁴ ÷ 6×10¹⁴ = 0.47 s  (+100 × 7 ms decode = 1.17 s)`,
      simpl: "We ignore the attention calculation, which grows with prompt length, and assume peak hardware speed." },
    reflect: { q: "Why doesn't GPU X's extra compute help the Story job?", o: ["It does, a little", "Each decode step is spent waiting for weights; the arithmetic was already idle most of the time", "The Story is too short"], a: 1,
      why: "Faster arithmetic only shortens the part of the step that wasn't the bottleneck." },
    chart: null,
    mine: (p, m) => `Summarize on ${p.place.sum}, Story on ${p.place.story}: ${m.sum.toFixed(2)} s and ${m.story.toFixed(2)} s` }
  ] },
/* ------------------------------------------------------------------ */
{ id: "c4", n: 4, title: "The KV cache", blurb: "Trading memory for speed: don't recompute the past.", part: "attention",
  summary: { can: ["what the KV cache stores and why", "why it turns quadratic work into linear work", "how to calculate its size"],
    para: "When a Transformer writes a new token, attention compares that token with every earlier token using their keys and values. Those keys and values never change once computed, so instead of recomputing them for the whole past at every step, we store them: the KV cache. It saves an enormous amount of work, but it costs memory: 2 × layers × KV heads × head size × tokens × users × bytes. For a 7B model that's half a megabyte per token, which is why long conversations and many users fill a GPU fast." },
  puzzles: [
  { id: "c4p1", title: "Remembering the past",
    situation: "A 7B model must write a **1,000-token** answer after a 50-token prompt, within **10 s**. To write each new token, [[attention|attention]] needs the [[qkv|keys and values]] of every earlier token. You can recompute them each step, or keep them.",
    predict: { q: "If you recompute everything each step, how does the total work grow as the answer gets longer?", o: ["In proportion to the length", "Roughly with the square of the length", "It stays constant"], a: 1,
      why: "Step n redoes n tokens of work, so the total is 1 + 2 + … + n, which grows like n²/2." },
    controls: [{ id: "cache", type: "seg", label: "For each new token…", options: [["off", "Recompute keys and values for all earlier tokens"], ["on", "Keep earlier keys and values in memory"]], value: "off" }],
    sim(p: Params) { const pts = [], other = []; let total = 0, alt = 0;
      for (let t = 1; t <= 1000; t++) { const s = 50 + t;
        const rec = stepTime(s, 7e9, 14, 300, 2000), cached = MEM_STEP_7 + s * KV7 / 1e9 / 2000;
        const cur = p.cache === "on" ? cached : rec, oth = p.cache === "on" ? rec : cached; total += cur; alt += oth;
        if (t % 10 === 0) { pts.push([t, cur * 1000]); other.push([t, oth * 1000]); } }
      const kvGB = 1050 * KV7 / 1e9;
      return { m: { total, kvGB: p.cache === "on" ? kvGB : 0 }, T: 80,
        viz: { type: "curve", xl: "token number", yl: "time for that step (ms)", xmax: 1000, ymax: 55,
          series: [{ label: p.cache === "on" ? "keeping keys/values" : "recomputing", kind: p.cache === "on" ? "flow" : "pile", pts }, { label: p.cache === "on" ? "(recomputing)" : "(keeping)", kind: "faint", pts: other }] } }; },
    metrics: [{ k: "total", l: "Answer time", f: fmt.s, term: "decode" }, { k: "kvGB", l: "Extra memory used", f: fmt.gb, term: "kv-cache" }],
    goals: [{ k: "total", op: "<=", v: 10, l: "1,000 tokens within 10 s", f: fmt.s }],
    why: (m) => `Recomputing means step 900 processes about 950 tokens of work again; past the ~150-token crossover each step turns compute-bound and keeps growing, for ${m.total.toFixed(0)} s in total.`,
    hints: ["Does the key of token 5 change when token 600 is written?", "If something never changes, you only need to compute it once.", "Choose “Keep earlier keys and values in memory”."],
    reveal: { name: "The KV cache", cite: "Attention itself comes from “Attention Is All You Need” (Vaswani et al., 2017).",
      body: "What you kept is called the [[kv-cache|KV cache]]. The 2017 paper's [[attention|attention]] gives every token a query, key and value. A new token's query is compared with all earlier keys, and their values are blended. Because earlier keys and values never change ([[why-cache|why?]]), storing them turns a growing recomputation into a memory read. The price is memory, which grows with every token, and that price is the next puzzle.",
      formula: (p, m) => `without cache: work ∝ 1 + 2 + … + n ≈ n²/2   (n = 1,050 → ~551,000 token-passes)\nwith cache:    work ∝ n                     (1,050 token-passes)\nyour time: ${m.total.toFixed(2)} s, extra memory ${m.kvGB.toFixed(2)} GB`,
      simpl: "We model recomputation as a forward pass over the whole sequence and ignore attention's own n² arithmetic." },
    reflect: { q: "Why is it safe to reuse token 5's key at step 600?", o: ["Because keys are random", "Because token 5's key depends only on tokens 1–5, which never change", "It isn't fully safe, just approximately"], a: 1,
      why: "In a model that only looks backward, later tokens can't affect an earlier token's key or value. The reuse is exact." },
    chart: null,
    mine: (p, m) => p.cache === "on" ? `kept keys and values: ${m.total.toFixed(2)} s for 1,000 tokens, using ${m.kvGB.toFixed(2)} GB` : `recomputed: ${m.total.toFixed(1)} s` },

  { id: "c4p2", title: "The memory bill",
    situation: "Our 7B model has 32 [[layer|layers]], 32 [[head|heads]], a [[head-dim|head dimension]] of 128, and stores keys and values in FP16 (2 bytes). It runs on a **40 GB** GPU (14 GB weights, 1 GB runtime). The product requires conversations of at least **4,096 tokens**. Serve as many users at once as possible.",
    predict: { q: "How much KV cache does ONE token need in this model?", o: ["About 1 KB", "About 0.5 MB", "About 14 GB"], a: 1,
      why: "2 × 32 × 32 × 128 × 2 bytes = 524,288 bytes ≈ 0.5 MB, for every single token." },
    controls: [{ id: "ctx", type: "seg", label: "Maximum conversation length (tokens)", options: [[1024, "1,024"], [2048, "2,048"], [4096, "4,096"], [8192, "8,192"]], value: 2048 },
      { id: "users", type: "range", label: "Users served at once", min: 1, max: 32, step: 1, value: 4, fmt: v => v + " users" }],
    sim(p: Params) { const kv = p.users * p.ctx * KV7 / 1e9, mem = 15 + kv;
      return { m: { kv, mem, users: p.users, ctx: +p.ctx }, T: 40, viz: { type: "gpus", gpus: [{ label: "GPU · 40 GB", cap: 40, parts: [{ label: "weights", v: 14, kind: "ink" }, { label: "runtime", v: 1, kind: "soft" }, { label: "KV cache", v: kv, kind: "flow" }] }] } }; },
    metrics: [{ k: "kv", l: "KV cache", f: fmt.gb, term: "kv-cache" }, { k: "mem", l: "Total memory", f: fmt.gb }],
    goals: [{ k: "ctx", op: ">=", v: 4096, l: "Conversations of at least 4,096 tokens", f: fmt.int }, { k: "mem", op: "<=", v: 40, l: "Fits in 40 GB", f: fmt.gb }, { k: "users", op: ">=", v: 11, l: "As many users as possible (at least 11)", f: v => v + " users" }],
    why: (m) => m.ctx < 4096 ? "The product needs conversations of at least 4,096 tokens." : m.mem > 40 ? `${m.users} users × ${m.ctx} tokens × 0.5 MB = ${m.kv.toFixed(1)} GB of cache, more than the 25 GB left.` : "It fits, but there is room for more users.",
    hints: ["How much memory is left for the cache, and how much does one user need at 4,096 tokens?", "One token is 524,288 bytes. Multiply by 4,096 tokens to get one user's cache, then divide the 25 GB left.", "One user ≈ 2.15 GB; 25 ÷ 2.15 ≈ 11.6, so 11 users."],
    reveal: { name: "Sizing the KV cache", cite: "",
      body: "You used the formula every serving system uses to decide how many requests it can admit. Each layer stores one key and one value vector per head per token. The cache grows with **every** token of **every** user, and it's often larger than the model itself. The next chapters are largely about making this memory go further.",
      formula: (p, m) => `KV = 2 × layers × kv_heads × head_dim × seq_len × batch × bytes\n   = 2 × 32 × 32 × 128 × ${p.ctx} × ${p.users} × 2\n   = ${(m.kv * 1e9).toLocaleString("en-US")} bytes ≈ ${m.kv.toFixed(2)} GB`,
      simpl: "Real servers reserve memory differently; they don't all reach the maximum length at once (see Chapter 6)." },
    reflect: { q: "Why is there a 2 at the front of the formula?", o: ["FP16 uses 2 bytes", "One key and one value are stored", "Two GPUs"], a: 1,
      why: "The bytes have their own term at the end; the leading 2 counts K and V." },
    chart: { x: "users", y: "mem", xl: "users", yl: "memory (GB)" },
    mine: (p, m) => `${p.users} users × ${p.ctx} tokens → ${m.kv.toFixed(2)} GB of KV cache` }
  ] },
/* ------------------------------------------------------------------ */
{ id: "c5", n: 5, title: "Batching", blurb: "One trip for the weights, many users served.", part: "scheduler",
  summary: { can: ["why serving many users at once is nearly free per step", "why static batching wastes the GPU", "how continuous batching fixes it"],
    para: "Since every decode step re-reads all the weights anyway, serving 30 users in one step costs barely more than serving one: the weights are read once and used 30 times. That's batching. But if a batch only starts when the previous one fully finishes, short answers leave their slots idle while one long answer drags on. Continuous batching fixes this by letting a new request take a slot the moment one frees up, at every single step." },
  puzzles: [
  { id: "c5p1", title: "Sharing the trip",
    situation: "A 7B model on a 40 GB GPU. Each step reads the weights once (7 ms), plus each user's own 1,000-token [[kv-cache|KV cache]] (about 0.26 ms per user). Reach **1,000 tokens per second in total**, while each user still gets at least **50 tokens per second**, within memory.",
    predict: { q: "If 10 users share one step instead of 1, how much longer does the step take?", o: ["About 10× longer", "About 1.4× longer", "Exactly the same"], a: 1,
      why: "The 7 ms weight read is shared; only the small per-user cache reads add up: 7 + 10 × 0.26 ≈ 9.6 ms." },
    controls: [{ id: "B", type: "range", label: "Users per step (batch size)", min: 1, max: 64, step: 1, value: 1, fmt: v => v + " users" }],
    sim(p: Params) { const kvT = 1000 * KV7 / 1e9 / 2000 * 1000, w = 7, comp = p.B * FLOP_PER_TOKEN_7 / (GPU.tflops * 1e12) * 1000;
      const step = Math.max(w + p.B * kvT, comp), tput = p.B / step * 1000, per = 1000 / step, mem = 15 + p.B * 1000 * KV7 / 1e9;
      return { m: { step, tput, per, mem, B: p.B }, T: 40, viz: { type: "bars", unit: "ms", max: 30, rows: [
        { label: "one step", parts: [{ v: w, kind: "ink", label: "weights" }, { v: p.B * kvT, kind: "flow", label: "KV caches" }], limit: 20, limitLabel: "50 tok/s line" },
        { label: "memory (GB)", scale: 1 / 50, parts: [{ v: 15, kind: "ink", label: "weights+rt" }, { v: mem - 15, kind: "flow", label: "KV" }], limit: 40, limitLabel: "40 GB" }] } }; },
    metrics: [{ k: "step", l: "Step time", f: fmt.ms, term: "tpot" }, { k: "tput", l: "Total throughput", f: fmt.tps, term: "throughput" }, { k: "per", l: "Per-user speed", f: fmt.tps }, { k: "mem", l: "Memory", f: fmt.gb }],
    goals: [{ k: "tput", op: ">=", v: 1000, l: "At least 1,000 tokens/s in total", f: fmt.tps }, { k: "per", op: ">=", v: 50, l: "Each user gets at least 50 tokens/s", f: fmt.tps }, { k: "mem", op: "<=", v: 40, l: "Fits in 40 GB", f: fmt.gb }],
    why: (m) => m.tput < 1000 ? `Each step still spends most of its time reading the weights for only ${m.B} user${m.B === 1 ? "" : "s"}; the trip is under-used.` : m.mem > 40 ? `${m.B} KV caches don't fit in the memory left after the weights.` : `With ${m.B} users the per-user cache reads add up and each step slows below 50 tokens/s.`,
    hints: ["What does one step cost when it serves one user, and what does adding a second user add?", "Throughput = users ÷ step time. Find the smallest batch where that reaches 1,000 per second.", "Any batch from 10 to 47 users works."],
    reveal: { name: "Batching", cite: "",
      body: "You found that decode's bottleneck, reading the weights, can be shared. A [[batch|batch]] of users rides the same trip: the weights are read once and multiplied against everyone's token. [[throughput|Throughput]] rises almost in proportion while each user's speed drops only a little, until the per-user [[kv-cache|KV cache]] reads and memory catch up with you.",
      formula: (p, m) => `step       = 7 ms + batch × 0.262 ms = 7 + ${p.B} × 0.262 = ${m.step.toFixed(2)} ms\nthroughput = batch ÷ step = ${p.B} ÷ ${(m.step / 1000).toFixed(4)} s = ${m.tput.toFixed(0)} tokens/s`,
      simpl: "We assume every user has a 1,000-token cache and ignore attention arithmetic." },
    reflect: { q: "Why doesn't batching help much once the step becomes compute-bound?", o: ["Because the weight read is no longer the main cost to share", "Because memory runs out", "Because users get bored"], a: 0,
      why: "Batching shares the weight read. Once arithmetic dominates, extra users add real arithmetic time." },
    chart: { x: "per", y: "tput", xl: "per-user speed (tok/s)", yl: "total throughput (tok/s)" },
    mine: (p, m) => `batch of ${p.B}: ${m.tput.toFixed(0)} tok/s total, ${m.per.toFixed(0)} tok/s each` },

  { id: "c5p2", title: "The slowest passenger",
    situation: "Six requests need answers of different lengths. The GPU runs **two batches of 3**, one after the other, and a batch ends only when its **longest** answer is done. Finish all six within **480 steps**.",
    predict: { q: "In a batch with answers of 40, 60 and 420 tokens, how long are the 40-token slot's last 380 steps used?", o: ["Fully used", "Idle: the slot waits for the 420-token answer", "Given to another batch"], a: 1,
      why: "In [[static-batching|static batching]], a finished slot can't be reused until the whole batch ends." },
    controls: [C5P2],
    sim(p: Params) { const it = C5P2.items; const A = it.filter(i => p.place[i.id] === "A"), Bb = it.filter(i => p.place[i.id] === "B");
      const mA = Math.max(0, ...A.map(sz)), mB = Math.max(0, ...Bb.map(sz)), total = mA + mB, placed = A.length + Bb.length;
      const used = sum(it.filter(i => p.place[i.id]).map(sz)), waste = 3 * total - used;
      const rows: GanttRow[] = []; ([[A, 0, mA, "A"], [Bb, mA, mB, "B"]] as [AssignItem[], number, number, string][]).forEach(([g, s0, mx, nm]) => { for (let k = 0; k < 3; k++) { const r = g[k]; const segs: GanttSeg[] = [];
        if (r) { segs.push({ s: s0, e: s0 + sz(r), kind: "flow", label: r.label.split(" ")[0] }); if (sz(r) < mx) segs.push({ s: s0 + sz(r), e: s0 + mx, kind: "pile" }); } else if (mx) segs.push({ s: s0, e: s0 + mx, kind: "pile" });
        rows.push({ label: nm + " slot " + (k + 1), segs }); } });
      return { m: { total: placed === 6 ? total : Infinity, placed, waste: placed === 6 ? waste / (3 * total) : 1 }, T: 80, viz: { type: "gantt", tmax: Math.max(900, total), rows, mark: 480 } }; },
    metrics: [{ k: "total", l: "Total steps", f: v => isFinite(v) ? fmt.steps(v) : "—" }, { k: "waste", l: "Idle slot-steps", f: fmt.pct, term: "utilization" }],
    goals: [{ k: "placed", op: ">=", v: 6, l: "All six requests placed", f: v => v + " / 6" }, { k: "total", op: "<=", v: 480, l: "All finished within 480 steps", f: v => isFinite(v) ? fmt.steps(v) : "—" }],
    why: (m) => m.placed < 6 ? "Every request needs a batch." : `Each batch lasts as long as its longest answer; mixing a long answer into each batch makes both batches long (${m.total} steps).`,
    hints: ["What decides how long a batch takes?", "If every batch takes as long as its longest member, which requests should travel together?", "Put the three short ones (40, 60, 50) together and the three long ones together."],
    reveal: { name: "Static batching and its waste", cite: "",
      body: "You found the trick: group similar lengths so nobody waits long for the slowest passenger. But there's a catch: in real serving, **you don't know how long an answer will be until it ends**. So this sorting isn't available, and static batching wastes the idle slot-steps you saw in amber. The next puzzle removes the need to know.",
      formula: (p, m) => `batch time  = longest answer in the batch\ntotal       = max(A) + max(B) = ${m.total} steps\nidle share  = 1 − (sum of lengths) ÷ (3 × total) = ${(m.waste * 100).toFixed(1)}%`,
      simpl: "Real batches are larger and requests arrive over time; the principle is the same." },
    reflect: { q: "Why can't a real server simply sort requests by answer length?", o: ["Sorting is too slow", "The answer length is only known after generation finishes", "Users would object"], a: 1,
      why: "Generation stops when the model emits an end token. Nobody knows when that will be in advance." },
    chart: null,
    mine: (p, m) => `grouped short answers together: ${m.total} steps, ${(m.waste * 100).toFixed(0)}% idle` },

  { id: "c5p3", title: "A better rule",
    situation: "Now 12 requests **arrive over time**, and their lengths are unknown until they finish. Choose the number of [[slot|slots]] and a rule for what happens when an answer finishes. Finish everything within **300 steps**, with an average wait under **105 steps**, while keeping slots at least **80% busy** (each slot reserves memory, so idle slots are wasted memory).",
    predict: { q: "When one answer in a batch finishes, what's the most useful thing to do with its slot?", o: ["Leave it empty until the batch ends", "Give it to a waiting request at the next step", "Split it between two requests"], a: 1,
      why: "Every step a slot stays empty is a step of wasted GPU work." },
    controls: [{ id: "policy", type: "seg", label: "When an answer finishes…", options: [["static", "Keep its slot empty until the whole batch ends"], ["continuous", "Let a waiting request take the slot at the next step"]], value: "static" },
      { id: "S", type: "range", label: "Slots", min: 1, max: 8, step: 1, value: 4, fmt: v => v + " slots" }],
    sim(p: Params) { const r = scheduleSim(p.policy, p.S); return { m: { span: r.span, lat: r.lat, util: r.util }, T: 90, viz: { type: "gantt", tmax: Math.max(r.span, 300), rows: r.rows, mark: 300 } }; },
    metrics: [{ k: "span", l: "All done after", f: fmt.steps }, { k: "lat", l: "Average wait to finish", f: fmt.steps, term: "latency" }, { k: "util", l: "Slots busy", f: fmt.pct, term: "utilization" }],
    goals: [{ k: "span", op: "<=", v: 300, l: "Everything done within 300 steps", f: fmt.steps }, { k: "lat", op: "<=", v: 105, l: "Average wait under 105 steps", f: fmt.steps }, { k: "util", op: ">=", v: 0.8, l: "Slots at least 80% busy", f: fmt.pct }],
    why: (m, p) => p.policy === "static" ? "Short answers finish early, but their slots stay empty until the longest answer in the batch ends; requests that arrived meanwhile just wait." : m.util < 0.8 ? "Too many slots: there aren't enough requests to keep them busy, so reserved memory sits idle." : "Too few slots: requests queue up waiting for a free one.",
    hints: ["Look at the amber stretches. What are those slots waiting for?", "A finished slot doesn't need to wait for anyone. Then find a slot count that is neither crowded nor idle.", "Choose “take the slot at the next step” with 5 or 6 slots."],
    reveal: { name: "Continuous batching", cite: "Introduced as iteration-level scheduling in Orca (Yu et al., OSDI 2022).",
      body: "You invented scheduling at the level of single steps. Instead of treating a batch as a fixed group, the server re-decides who is in the batch **every step**: finished requests leave, waiting ones join. This needs no knowledge of answer lengths, which is exactly what static batching lacked. It's a standard feature of modern serving engines.",
      formula: (p, m) => `utilization = total tokens ÷ (slots × steps)\n            = ${sum(LENGTHS)} ÷ (${p.S} × ${m.span}) = ${(m.util * 100).toFixed(1)}%\naverage wait = ${m.lat.toFixed(1)} steps`,
      simpl: "Each step is treated as equal length; really, longer caches make steps slightly slower, and new requests also need a prefill." },
    reflect: { q: "Why does continuous batching help both throughput and latency?", o: ["It makes each step faster", "Slots stop idling, so more work is done per step and new requests start sooner", "It uses less memory per token"], a: 1,
      why: "Step speed is unchanged. The gain is that no slot-step is wasted waiting for the batch's slowest member." },
    chart: { x: "lat", y: "util", xl: "average wait (steps)", yl: "slots busy" },
    mine: (p, m) => `${p.policy === "continuous" ? "refill slots every step" : "static batches"} with ${p.S} slots: done at ${m.span}, wait ${m.lat.toFixed(0)}, ${(m.util * 100).toFixed(0)}% busy` }
  ] },
/* ------------------------------------------------------------------ */
{ id: "c6", n: 6, title: "Paged memory", blurb: "Stop reserving for the worst case.", part: "attention",
  summary: { can: ["why reserving memory for the longest possible answer wastes it", "how fixed-size blocks fix fragmentation", "the trade-off in choosing a block size"],
    para: "A request's KV cache grows one token at a time and nobody knows its final length. If you reserve one contiguous region big enough for the worst case, most of it sits empty. The fix borrows an old operating-system idea: split memory into small fixed-size blocks, hand them out only as a request actually grows, and keep a small table of where each request's blocks are. Waste shrinks to less than one block per request." },
  puzzles: [
  { id: "c6p1", title: "Reserve for the worst",
    situation: "A GPU's KV memory is a grid of **64 cells** (each holds 16 tokens). Eight requests arrive; each will grow to between 2 and 14 cells, but you only learn how big when it finishes. Each request gets **one contiguous region** of the size you choose. A request that outgrows its region fails. Run as many as possible with **no failures** (at least 4).",
    predict: { q: "If you reserve 14 cells for every request, how many fit in 64 cells?", o: ["8", "4", "2"], a: 1,
      why: "64 ÷ 14 = 4.57, and a region can't be split, so 4." },
    controls: [{ id: "res", type: "range", label: "Cells reserved per request", min: 1, max: 16, step: 1, value: 6, fmt: v => v + " cells" }],
    sim(p: Params) { const admitted = Math.min(8, Math.floor(64 / p.res)); const cells = []; let failed = 0, used = 0;
      for (let i = 0; i < admitted; i++) { const L = REQ6[i]; const ok = L <= p.res; if (!ok) failed++; for (let c = 0; c < p.res; c++) cells.push({ o: i, k: c < Math.min(L, p.res) ? (ok ? "used" : "fail") : "waste" }); if (ok) used += L; }
      while (cells.length < 64) cells.push({ o: -1, k: "free" });
      const waste = admitted ? (admitted * p.res - used) / 64 : 0;
      return { m: { admitted, failed, waste }, T: 64, viz: { type: "grid", cols: 16, cells } }; },
    metrics: [{ k: "admitted", l: "Requests running", f: v => v + " of 8" }, { k: "failed", l: "Failed (outgrew region)", f: v => String(v) }, { k: "waste", l: "Reserved but unused", f: fmt.pct, term: "fragmentation" }],
    goals: [{ k: "failed", op: "<=", v: 0, l: "No request outgrows its region", f: v => v + " failed" }, { k: "admitted", op: ">=", v: 4, l: "At least 4 requests running", f: v => v + " running" }],
    why: (m) => m.failed > 0 ? `${m.failed} request(s) grew past the reserved region; with contiguous memory there is no room to extend.` : `Only ${m.admitted} requests fit because each region is so large.`,
    hints: ["What's the largest any request might grow to?", "To be safe, every region must cover the worst case. How many such regions fit?", "Reserve 14 cells or more: 4 requests fit, none fail."],
    reveal: { name: "Worst-case reservation and fragmentation", cite: "",
      body: "You found the only safe contiguous strategy: reserve for the worst case. The amber cells are [[fragmentation|fragmentation]]: memory that is reserved but never used. Here more than a third of the GPU's cache memory sits idle, which means fewer users served. Can you avoid reserving in advance at all?",
      formula: (p, m) => `regions that fit = ⌊64 ÷ ${p.res}⌋ = ${Math.floor(64 / p.res)}\nwasted share     = (reserved − used) ÷ 64 = ${(m.waste * 100).toFixed(1)}%`,
      simpl: "Real systems also suffer external fragmentation: free gaps between regions that are each too small to use." },
    reflect: { q: "What makes worst-case reservation necessary here?", o: ["Requests are too small", "A region can't grow past its neighbours, and lengths are unknown in advance", "GPUs can't count"], a: 1,
      why: "Contiguous regions are fixed once placed, so you must guess big." },
    chart: null,
    mine: (p, m) => `reserved ${p.res} cells: ${m.admitted} running, ${(m.waste * 100).toFixed(0)}% wasted` },

  { id: "c6p2", title: "Blocks, anywhere",
    situation: "New idea: hand out memory in **fixed-size blocks**, one at a time as a request grows, and let blocks sit anywhere. A small [[block-table|table]] remembers where each request's blocks are. Run **all 8 requests** at once with no failures, but keep the table small: **at most 30 entries**.",
    predict: { q: "With blocks handed out as needed, how much can a request waste at most?", o: ["Up to its worst-case size", "Less than one block", "Nothing at all"], a: 1,
      why: "Only the last, partly filled block can have unused space." },
    controls: [{ id: "mode", type: "seg", label: "Allocation", options: [["contig", "One contiguous region per request (14 cells)"], ["paged", "Fixed-size blocks, anywhere"]], value: "contig" },
      { id: "blk", type: "range", label: "Block size (cells)", min: 1, max: 8, step: 1, value: 4, fmt: v => v + " cell" + (v > 1 ? "s" : "") + " = " + v * 16 + " tokens" }],
    sim(p: Params) { let cells: GridCell[] = [], entries = 0, failed = 0, used = 0;
      if (p.mode === "contig") return contig6();
      const owners: GridCell[] = []; REQ6.forEach((L, i) => { const nb = Math.ceil(L / p.blk); for (let b = 0; b < nb; b++) for (let c = 0; c < p.blk; c++) owners.push({ o: i, k: b * p.blk + c < L ? "used" : "waste" }); });
      // blocks are scattered: interleave requests' blocks to show they can live anywhere
      const blocks: GridCell[][] = []; for (let i = 0; i < owners.length; i += p.blk) blocks.push(owners.slice(i, i + p.blk));
      const r = rng(7); for (let i = blocks.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [blocks[i], blocks[j]] = [blocks[j], blocks[i]]; }
      cells = blocks.flat(); const need = cells.length; entries = blocks.length;
      if (need > 64) { cells = cells.slice(0, 64); failed = 1; }
      while (cells.length < 64) cells.push({ o: -1, k: "free" });
      used = sum(REQ6); const waste = (Math.min(need, 64) - used) / 64;
      return { m: { admitted: need <= 64 ? 8 : 0, need, entries, waste: Math.max(0, waste), failed }, T: 64, viz: { type: "grid", cols: 16, cells, blk: p.blk } }; },
    metrics: [{ k: "admitted", l: "Requests running", f: v => v + " of 8" }, { k: "need", l: "Cells needed", f: v => v + " of 64" }, { k: "entries", l: "Table entries", f: v => String(v), term: "block-table" }, { k: "waste", l: "Wasted", f: fmt.pct, term: "fragmentation" }],
    goals: [{ k: "admitted", op: ">=", v: 8, l: "All 8 requests running", f: v => v + " / 8" }, { k: "entries", op: "<=", v: 30, l: "Block table of at most 30 entries", f: v => v + " entries" }],
    why: (m, p) => p.mode === "contig" ? "Contiguous regions must be sized for the worst case, so only 4 fit." : m.need > 64 ? `With ${p.blk}-cell blocks, the partly empty last blocks add up: ${m.need} cells needed, only 64 exist.` : `Blocks this small need ${m.entries} table entries; each lookup costs time.`,
    hints: ["What's wasted when blocks are handed out only as needed?", "Bigger blocks waste more in each request's last block; smaller blocks need more table entries. Look for the middle.", "Blocks of 2 or 3 cells: everything fits, and the table stays at 28 or 20 entries."],
    reveal: { name: "PagedAttention", cite: "Kwon et al., “Efficient Memory Management for Large Language Model Serving with PagedAttention” (SOSP 2023), the paper behind vLLM.",
      body: "You reinvented [[paging|paging]], the operating-system technique for virtual memory, applied to the [[kv-cache|KV cache]]. Each request's cache lives in fixed-size blocks scattered anywhere in GPU memory, and attention reads them through a [[block-table|block table]]. Waste drops to less than one block per request, so many more requests fit. vLLM's default block holds 16 tokens.",
      formula: (p, m) => `cells used = Σ ⌈length ÷ block⌉ × block = ${m.need}\ntable entries = Σ ⌈length ÷ block⌉ = ${m.entries}\nwaste per request < 1 block = ${p.blk * 16} tokens`,
      simpl: "Real block tables are cheap; the 30-entry limit stands in for the cost of finer blocks (bookkeeping and less efficient memory reads)." },
    reflect: { q: "Why don't blocks need to be next to each other?", o: ["Attention reads them in any order through the table", "GPUs sort them first", "They do need to be adjacent"], a: 0,
      why: "The attention kernel follows the block table to find each block, wherever it sits." },
    chart: { x: "entries", y: "waste", xl: "table entries", yl: "wasted share" },
    mine: (p, m) => p.mode === "paged" ? `${p.blk}-cell blocks (${p.blk * 16} tokens): ${m.need}/64 cells, ${m.entries} entries` : "contiguous regions" }
  ] },
/* ------------------------------------------------------------------ */
{ id: "c7", n: 7, title: "Quantization", blurb: "Fewer bits per number: smaller and faster, almost as good.", part: "weights",
  summary: { can: ["what quantization is", "why fewer bits make decoding faster, not just smaller", "why mixed precision and outlier handling exist"],
    para: "A weight stored in 16 bits can usually be stored in 8 or even 4 bits with only a small loss of quality. Since decode is limited by how many bytes move from memory each step, halving the bytes almost halves the time per token, as well as the memory. The skill is spending your bits wisely: keep the most sensitive parts, like rare very large values, at higher precision and compress the rest." },
  puzzles: [
  { id: "c7p1", title: "Seventy billion on one chip",
    situation: "A **70B** model must run on **one 80 GB** GPU, with at least **20 GB free** for the KV cache, at **50 tokens/s** or faster, and a [[quality|quality score]] of at least **97**. Choose how many bits each weight gets.",
    predict: { q: "If the weights take half the bytes, what happens to decode speed?", o: ["Roughly doubles", "Stays the same; only memory changes", "Halves"], a: 0,
      why: "Decode is memory-bound: each step's time is mostly bytes ÷ bandwidth, so half the bytes is nearly half the time." },
    controls: [{ id: "prec", type: "seg", label: "Weight precision", options: [["FP16", "FP16 · 2 bytes"], ["FP8", "FP8 · 1 byte"], ["INT8", "INT8 · 1 byte"], ["INT4", "INT4 · ½ byte"]], value: "FP16" }],
    sim(p: Params) { const b = pick({ FP16: 2, FP8: 1, INT8: 1, INT4: 0.5 }, p.prec), q = pick({ FP16: 100, FP8: 99.5, INT8: 99.3, INT4: 97.5 }, p.prec), mem = 70 * b;
      return { m: { mem, free: 80 - mem, speed: GPU.bwGBs / mem, q }, T: 40, viz: { type: "gpus", gpus: [{ label: "GPU · 80 GB", cap: 80, parts: [{ label: "70B weights · " + p.prec, v: mem, kind: "ink" }, { label: "KV room", v: Math.max(0, Math.min(20, 80 - mem)), kind: "flow" }] }] } }; },
    metrics: [{ k: "mem", l: "Weights", f: fmt.gb }, { k: "speed", l: "Decode speed", f: fmt.tps, term: "decode" }, { k: "q", l: "Quality (illustrative)", f: fmt.n1, term: "quality" }],
    goals: [{ k: "free", op: ">=", v: 20, l: "At least 20 GB free for the KV cache", f: fmt.gb }, { k: "speed", op: ">=", v: 50, l: "At least 50 tokens/s", f: fmt.tps }, { k: "q", op: ">=", v: 97, l: "Quality at least 97", f: fmt.n1 }],
    why: (m) => m.free < 0 ? `${m.mem} GB of weights doesn't even fit in the GPU's 80 GB.` : m.free < 20 ? `${m.mem} GB of weights leaves only ${m.free} GB, under the 20 GB needed for conversations.` : `Each token must still read ${m.mem} GB: ${(m.mem / 2000 * 1000).toFixed(1)} ms per token is too slow.`,
    hints: ["How many GB does 70B take at each precision?", "Memory: 70 × bytes. Speed: 2,000 GB/s ÷ weight GB.", "INT4: 35 GB, 57 tokens/s, quality 97.5."],
    reveal: { name: "Weight quantization", cite: "Examples: LLM.int8() (Dettmers et al., 2022) and GPTQ (Frantar et al., 2022).",
      body: "You traded a small amount of precision for a large gain in memory and speed. [[quantization|Quantization]] stores each weight in fewer bits plus shared scale factors. Because decode is [[memory-bound|memory-bound]], fewer bytes per weight directly mean fewer milliseconds per token. Careful methods choose scales group by group so the error stays small.",
      formula: (p, m) => `memory = 70×10⁹ × ${m.mem / 70} bytes = ${m.mem} GB\nspeed  ≈ bandwidth ÷ weight bytes = 2,000 ÷ ${m.mem} = ${m.speed.toFixed(1)} tokens/s`,
      simpl: "Quality scores are invented for the puzzle. Real speed also depends on GPU support for the format; INT4 weights are usually converted back to 16-bit inside the chip before multiplying." },
    reflect: { q: "Why did INT4 make the model faster, not only smaller?", o: ["4-bit arithmetic is always faster", "Each decode step moves a quarter of the bytes, and moving bytes was the bottleneck", "The model has fewer layers"], a: 1,
      why: "Decode waits on memory. Fewer bytes to move means less waiting." },
    chart: { x: "speed", y: "q", xl: "decode speed (tok/s)", yl: "quality" },
    mine: (p, m) => `${p.prec}: ${m.mem} GB, ${m.speed.toFixed(0)} tok/s, quality ${m.q}` },

  { id: "c7p2", title: "Spend the bits wisely",
    situation: "Same 70B model, 80 layers. Now each layer can be **INT8 or INT4**, and you can **protect outlier weights** (keep the largest 1% of each INT4 layer in FP16). Reach quality **98.6**, at **44 tokens/s** or faster.",
    predict: { q: "Most of 4-bit quantization's error comes from…", o: ["Every weight equally", "A small number of unusually large values", "The first layer only"], a: 1,
      why: "[[outlier|Outliers]] stretch the range that 16 levels must cover, so everything else gets rounded coarsely." },
    controls: [{ id: "L8", type: "range", label: "Layers kept at INT8 (rest INT4)", min: 0, max: 80, step: 1, value: 0, fmt: v => `${v} INT8 · ${80 - v} INT4` },
      { id: "prot", type: "seg", label: "Outlier weights in INT4 layers", options: [["no", "Quantize them too"], ["yes", "Keep the top 1% in FP16"]], value: "no" }],
    sim(p: Params) { const f8 = p.L8 / 80, f4 = 1 - f8, pr = p.prot === "yes";
      const mem = 70 * f8 + 35 * f4 + (pr ? 1.4 * f4 : 0), q = 97.5 + 1.8 * f8 + (pr ? 0.9 * f4 : 0), speed = GPU.bwGBs / mem;
      return { m: { mem, q, speed }, T: 40, viz: { type: "bars", unit: "GB", max: 80, rows: [{ label: "weights", limit: 2000 / 44, limitLabel: "44 tok/s line", parts: [{ v: 70 * f8, kind: "ink", label: "INT8" }, { v: 35 * f4, kind: "flow", label: "INT4" }, { v: pr ? 1.4 * f4 : 0, kind: "pile", label: "FP16 outliers" }] }] } }; },
    metrics: [{ k: "mem", l: "Weights", f: fmt.gb }, { k: "speed", l: "Decode speed", f: fmt.tps }, { k: "q", l: "Quality (illustrative)", f: fmt.n2, term: "quality" }],
    goals: [{ k: "q", op: ">=", v: 98.6, l: "Quality at least 98.6", f: fmt.n2 }, { k: "speed", op: ">=", v: 44, l: "At least 44 tokens/s", f: fmt.tps }],
    why: (m, p) => m.q < 98.6 ? (p.prot === "no" ? "Without protecting outliers, INT4 layers lose too much; you'd need so many INT8 layers that speed collapses." : "Add a few more INT8 layers to lift quality.") : `${m.mem.toFixed(1)} GB per token is too much to read at 44 tokens/s.`,
    hints: ["Which change buys the most quality for the fewest extra bytes?", "Protecting outliers costs about 1.4 GB but adds almost a whole quality point. Then add just enough INT8 layers.", "Protect outliers and keep 18 to 21 layers at INT8."],
    reveal: { name: "Mixed precision and outlier handling", cite: "Related methods: LLM.int8() (Dettmers et al., 2022) keeps outlier activation features in 16-bit; SpQR (Dettmers et al., 2023) stores outlier weights at higher precision.",
      body: "You found that bits are worth most where errors are largest. Keeping a tiny fraction of sensitive values at high precision protects quality cheaply, and spending 8 bits only where needed keeps the byte count, and so the speed, close to pure 4-bit.",
      formula: (p, m) => `memory  = 70 × ${(p.L8 / 80).toFixed(3)} + 35 × ${(1 - p.L8 / 80).toFixed(3)}${p.prot === "yes" ? " + 1.4 × " + (1 - p.L8 / 80).toFixed(3) : ""} = ${m.mem.toFixed(2)} GB\nspeed   = 2,000 ÷ ${m.mem.toFixed(2)} = ${m.speed.toFixed(1)} tokens/s`,
      simpl: "The quality model is invented and linear; in reality some layers are much more sensitive than others, and outlier storage also needs index bookkeeping." },
    reflect: { q: "Why not keep all 80 layers at INT8 for the best quality?", o: ["INT8 is lower quality", "70 GB of weights would cut decode speed to about 29 tokens/s", "INT8 doesn't exist on GPUs"], a: 1,
      why: "Quality and speed pull in opposite directions through the same quantity: bytes read per token." },
    chart: { x: "speed", y: "q", xl: "decode speed (tok/s)", yl: "quality" },
    mine: (p, m) => `${p.L8} INT8 layers, outliers ${p.prot === "yes" ? "protected" : "not protected"}: q ${m.q.toFixed(2)}, ${m.speed.toFixed(1)} tok/s` }
  ] },
/* ------------------------------------------------------------------ */
{ id: "c8", n: 8, title: "Sharing KV heads", blurb: "Many questions, fewer keys to keep.", part: "attention",
  summary: { can: ["what attention heads are", "how sharing keys and values across heads shrinks the KV cache", "why it costs a little quality"],
    para: "The 2017 Transformer runs several attention heads side by side, each with its own keys and values, and the KV cache must store all of them. Multi-query attention lets every query head share one set of keys and values; grouped-query attention shares them within groups. The cache shrinks by the sharing factor, so many more users fit, at a small cost in quality. It's a change made when the model is trained, but its payoff is at serving time." },
  puzzles: [
  { id: "c8p1", title: "Fewer keys to keep",
    situation: "A 70B-class model: 80 layers, **64 query [[head|heads]]**, head size 128. You must serve **32 users × 4,096 tokens**, and only **45 GB** is left for the KV cache. You may train the model so that groups of query heads **share** keys and values. Keep quality at least **99.5**.",
    predict: { q: "If 8 query heads share one key/value head, the KV cache becomes…", o: ["8× smaller", "8× larger", "Unchanged"], a: 0,
      why: "The cache stores one key and value per KV head. Fewer KV heads means proportionally less cache." },
    controls: [{ id: "kv", type: "seg", label: "Key/value heads per layer", options: [[64, "64 (no sharing)"], [32, "32"], [16, "16"], [8, "8"], [4, "4"], [2, "2"], [1, "1 (all share)"]], value: 64 }],
    sim(p: Params) { const kv = +p.kv, gb = kvBytesPerToken(M70, kv) * 32 * 4096 / 1e9, q = pick({ 64: 100, 32: 99.9, 16: 99.8, 8: 99.6, 4: 99.2, 2: 98.8, 1: 98.0 }, kv);
      return { m: { gb, q, kv }, T: 40, viz: { type: "bars", unit: "GB", max: 360, rows: [{ label: "KV cache", limit: 45, limitLabel: "45 GB", parts: [{ v: gb, kind: gb > 45 ? "pile" : "flow", label: kv + " KV heads" }] }], heads: { q: 64, kv } } }; },
    metrics: [{ k: "gb", l: "KV cache", f: fmt.gb, term: "kv-cache" }, { k: "q", l: "Quality (illustrative)", f: fmt.n1, term: "quality" }],
    goals: [{ k: "gb", op: "<=", v: 45, l: "KV cache within 45 GB", f: fmt.gb }, { k: "q", op: ">=", v: 99.5, l: "Quality at least 99.5", f: fmt.n1 }],
    why: (m) => m.gb > 45 ? `With ${m.kv} KV heads, every token stores ${(kvBytesPerToken(M70, m.kv) / 1e6).toFixed(2)} MB; 131,072 tokens need ${m.gb.toFixed(0)} GB.` : "So much sharing makes the heads too similar; quality drops below 99.5.",
    hints: ["How does the cache size change each time you halve the KV heads?", "Cache = 2 × 80 × kv_heads × 128 × 2 bytes × 131,072 tokens. Find the most heads that still fit.", "8 KV heads: about 43 GB, quality 99.6."],
    reveal: { name: "Grouped-query attention (GQA)", cite: "Multi-query attention: Shazeer, 2019. Grouped-query attention: Ainslie et al., 2023.",
      body: "The 2017 paper introduced [[mha|multi-head attention]]: each head has its own queries, keys and values. You kept all 64 query heads but let groups of 8 share one key/value head. That's [[gqa|grouped-query attention]]; sharing across all heads is [[mqa|multi-query attention]]. It's a change to the model, made at training time, chosen because it shrinks the cache that serving must hold. Llama 2 70B uses exactly this shape: 64 query heads and 8 KV heads.",
      formula: (p, m) => `KV = 2 × 80 × ${p.kv} × 128 × 2 bytes × 32 users × 4,096 tokens\n   = ${m.gb.toFixed(2)} GB`,
      simpl: "Quality numbers are illustrative. Models are usually trained (or briefly retrained) for a given head layout." },
    reflect: { q: "Why share keys and values rather than queries?", o: ["Queries are cached too", "Only keys and values are stored in the KV cache; queries are used once and discarded", "It's arbitrary"], a: 1,
      why: "A query is used only for its own token's step; keys and values must be kept for all future tokens." },
    chart: null,
    mine: (p, m) => `${p.kv} KV heads for 64 query heads: ${m.gb.toFixed(1)} GB, quality ${m.q}` },

  { id: "c8p2", title: "How many more users?",
    situation: "Same model, now with **40 GB** for the cache and conversations of 4,096 tokens. The product can accept quality down to **99.0**. Serve **at least 48 users** at once.",
    predict: { q: "Going from 8 to 4 KV heads lets you serve…", o: ["The same number of users", "About twice as many users", "About 4 more users"], a: 1,
      why: "Each user's cache halves, so twice as many fit in the same memory." },
    controls: [{ id: "kv", type: "seg", label: "Key/value heads per layer", options: [[16, "16"], [8, "8"], [4, "4"], [2, "2"], [1, "1"]], value: 8 },
      { id: "users", type: "range", label: "Users", min: 8, max: 96, step: 1, value: 24, fmt: v => v + " users" }],
    sim(p: Params) { const kv = +p.kv, per = kvBytesPerToken(M70, kv) * 4096 / 1e9, gb = per * p.users, q = pick({ 16: 99.8, 8: 99.6, 4: 99.2, 2: 98.8, 1: 98.0 }, kv);
      return { m: { gb, q, users: p.users, per }, T: 40, viz: { type: "bars", unit: "GB", max: 80, rows: [{ label: "KV cache", limit: 40, limitLabel: "40 GB", parts: [{ v: gb, kind: gb > 40 ? "pile" : "flow", label: p.users + " users" }] }], heads: { q: 64, kv } } }; },
    metrics: [{ k: "per", l: "Cache per user", f: fmt.gb }, { k: "gb", l: "KV cache total", f: fmt.gb }, { k: "q", l: "Quality (illustrative)", f: fmt.n1, term: "quality" }],
    goals: [{ k: "users", op: ">=", v: 48, l: "At least 48 users", f: v => v + " users" }, { k: "gb", op: "<=", v: 40, l: "Within 40 GB", f: fmt.gb }, { k: "q", op: ">=", v: 99, l: "Quality at least 99.0", f: fmt.n1 }],
    why: (m) => m.q < 99 ? "That much sharing drops quality below 99." : m.gb > 40 ? `${m.users} users × ${m.per.toFixed(2)} GB = ${m.gb.toFixed(1)} GB, over 40.` : "Not enough users yet.",
    hints: ["Which head counts keep quality at 99 or above?", "Among those, which one gives each user a small enough cache for 48 users?", "4 KV heads: 0.67 GB per user, up to 59 users."],
    reveal: { name: "GQA's payoff: more users per GPU", cite: "Ainslie et al., 2023.",
      body: "You turned an attention design choice into capacity. Halving KV heads halves the per-user cache, so twice as many conversations fit, at a small quality cost that you decided was acceptable.",
      formula: (p, m) => `per user = 2 × 80 × ${p.kv} × 128 × 2 × 4,096 = ${m.per.toFixed(3)} GB\nusers    = ${p.users} → ${m.gb.toFixed(2)} GB  (max ⌊40 ÷ ${m.per.toFixed(3)}⌋ = ${Math.floor(40 / m.per)})`,
      simpl: "Quality values are illustrative." },
    reflect: { q: "GQA makes the KV cache smaller. Does it make the weights smaller too?", o: ["Yes, by the same factor", "Only slightly; the key and value projection weights shrink, but most weights are elsewhere", "No, they get larger"], a: 1,
      why: "Only the K and V projection matrices shrink, a small share of all parameters." },
    chart: { x: "users", y: "q", xl: "users", yl: "quality" },
    mine: (p, m) => `${p.kv} KV heads, ${p.users} users: ${m.gb.toFixed(1)} GB` }
  ] },
/* ------------------------------------------------------------------ */
{ id: "c9", n: 9, title: "Prefix caching", blurb: "Many requests, same opening words.", part: "attention",
  summary: { can: ["why requests that start the same way can share work", "why the shared part must come first", "how to choose what to keep cached"],
    para: "Many apps send the same long instructions at the start of every request. Because a token's keys and values depend only on the tokens before it, any requests that match token for token from the very beginning have identical KV caches for that stretch. Keep that cache and later requests skip recomputing it. The catch: it only works for a shared prefix, so put the fixed instructions first and the user's question after." },
  puzzles: [
  { id: "c9p1", title: "Same opening, every time",
    situation: "Every request to a support bot contains the same **3,000-token** set of instructions plus a **200-token** customer question. Prefill runs at about 21,000 tokens per second. Get the [[ttft|time to first token]] under **50 ms**.",
    predict: { q: "Two prompts share their first 3,000 tokens exactly. Are those tokens' keys and values identical in both?", o: ["Yes", "No, they depend on the whole prompt", "Only in the first layer"], a: 0,
      why: "A token's key and value depend only on itself and the tokens before it, never on what comes after." },
    controls: [{ id: "order", type: "seg", label: "Prompt layout", options: [["q", "Customer question, then instructions"], ["i", "Instructions, then customer question"]], value: "q" },
      { id: "cache", type: "seg", label: "Reuse keys and values from earlier requests", options: [["off", "Off"], ["on", "On, for matching opening tokens"]], value: "off" }],
    sim(p: Params) { const hit = p.cache === "on" && p.order === "i"; const computed = hit ? 200 : 3200; const ttft = Math.max(computed * FLOP_PER_TOKEN_7 / (GPU.tflops * 1e12), MEM_STEP_7);
      const reqs = [0, 1, 2].map(r => ({ segs: p.order === "i" ? [{ n: 3000, kind: "shared", cached: hit && r > 0 }, { n: 200, kind: "unique" }] : [{ n: 200, kind: "unique" }, { n: 3000, kind: "shared", cached: false }] }));
      return { m: { ttft, computed }, T: 60, viz: { type: "strip", reqs, total: 3200 } }; },
    metrics: [{ k: "computed", l: "Prompt tokens computed", f: fmt.int, term: "prefill" }, { k: "ttft", l: "Time to first token", f: fmt.s, term: "ttft" }],
    goals: [{ k: "ttft", op: "<=", v: 0.05, l: "First token within 50 ms", f: fmt.s }],
    why: (m, p) => p.cache === "off" ? "Without reuse, all 3,200 tokens are prefilled every time." : "The question comes first and differs per customer, so the very first tokens already differ, and from that point on every key and value is different.",
    hints: ["Which part of the prompt is identical across customers?", "Reuse only works if prompts match from the very first token.", "Instructions first, and reuse on."],
    reveal: { name: "Prefix caching", cite: "Implemented, for example, as automatic prefix caching in vLLM and as RadixAttention in SGLang (Zheng et al., 2023).",
      body: "You reused the [[kv-cache|KV cache]] across requests. Because each token's keys and values depend only on earlier tokens, identical [[prefix|prefixes]] produce identical caches. This is the same reason the KV cache works within one request (Chapter 4), now applied between requests. Prompt layout matters: fixed content first, variable content last.",
      formula: (p, m) => `TTFT ≈ computed tokens × 2 × 7×10⁹ ÷ 300×10¹²\n     = ${m.computed} × 46.7 µs = ${(m.ttft * 1000).toFixed(1)} ms`,
      simpl: "Real caches match prefixes in blocks of tokens and must evict old entries when memory runs out." },
    reflect: { q: "A prompt starts with today's date, then 3,000 tokens of fixed instructions. What happens to prefix caching?", o: ["Works fine", "Breaks every day: the very first tokens change, so nothing after them can be reused", "Works only for the date"], a: 1,
      why: "A prefix must match from token one; a changing first token makes every later key and value different." },
    chart: null,
    mine: (p, m) => `${p.order === "i" ? "instructions first" : "question first"}, reuse ${p.cache}: TTFT ${(m.ttft * 1000).toFixed(1)} ms` },

  { id: "c9p2", title: "What's worth keeping?",
    situation: "Five apps share one GPU. Each has its own fixed instructions and a share of the traffic. The prefix cache holds only **4 GB**. Choose which apps' instructions to keep, so the **average prompt tokens computed per request** is at most **700** (each request also has 200 unique tokens).",
    predict: { q: "Which prefix is most valuable to cache?", o: ["The longest one", "The one used most often", "The one saving the most tokens per GB, weighted by how often it's used"], a: 2,
      why: "Value = traffic share × tokens saved; cost = cache size, which grows with tokens." },
    controls: [C9P2],
    sim(p: Params) { const it = C9P2.items; const inC = it.filter(i => p.place[i.id] === "cache"); const gb = sum(inC.map(sz));
      const saved = (i: AssignItem) => (i.share ?? 0) * (i.tok ?? 0); const avg = 200 + sum(it.map(saved)) - sum(inC.map(saved));
      return { m: { gb, avg }, T: 40, viz: { type: "bars", unit: "tokens", max: 3000, rows: [{ label: "avg tokens computed", limit: 700, limitLabel: "700", parts: [{ v: 200, kind: "ink", label: "unique" }, { v: avg - 200, kind: "pile", label: "uncached instructions" }] },
        { label: "cache used (GB)", scale: 1 / 6, limit: 4, limitLabel: "4 GB", parts: inC.map(i => ({ v: sz(i), kind: "flow", label: i.id })) }] } }; },
    metrics: [{ k: "gb", l: "Cache used", f: fmt.gb }, { k: "avg", l: "Average tokens computed", f: fmt.int, term: "prefill" }],
    goals: [{ k: "gb", op: "<=", v: 4, l: "Cache within 4 GB", f: fmt.gb }, { k: "avg", op: "<=", v: 700, l: "At most 700 tokens computed on average", f: fmt.int }],
    why: (m) => m.gb > 4 ? "Those prefixes need more than 4 GB of cache." : `Requests still compute ${m.avg.toFixed(0)} tokens on average; something more valuable could be in the cache.`,
    hints: ["For each app, how many tokens per request does caching it save on average?", "Saved = share × length, and cost is proportional to length. Rank apps by share, then check sizes.", "A, B and D: 3.67 GB, saving 2,300 tokens per request."],
    reveal: { name: "Choosing what to cache", cite: "",
      body: "You solved a small knapsack problem: maximize value (traffic × tokens saved) within a memory budget. Since a prefix's cache size is proportional to its length, value per GB boils down to how often it's used. Real systems approximate this automatically, for example by evicting the least-recently-used prefixes first.",
      formula: (p, m) => `average computed = 200 + Σ share × length (uncached apps)\n                 = ${m.avg.toFixed(0)} tokens\ncache = Σ length × 524,288 bytes = ${m.gb.toFixed(2)} GB`,
      simpl: "We assume traffic shares are known and fixed." },
    reflect: { q: "App C has the longest instructions. Why isn't it worth caching?", o: ["It's too long to cache", "It's used by only 5% of requests, so it saves little on average for a lot of memory", "Long prompts can't share prefixes"], a: 1,
      why: "Value depends on how often a cached prefix is hit, not just on how long it is." },
    chart: { x: "gb", y: "avg", xl: "cache used (GB)", yl: "avg tokens computed" },
    mine: (p, m) => `cached ${Object.keys(p.place).filter(k => p.place[k]).join(", ") || "nothing"}: ${m.avg.toFixed(0)} tokens, ${m.gb.toFixed(2)} GB` }
  ] },
/* ------------------------------------------------------------------ */
{ id: "c10", n: 10, title: "Speculative decoding", blurb: "Guess ahead cheaply, check in one pass.", part: "loop",
  summary: { can: ["why checking several tokens costs about the same as producing one", "how a small draft model speeds up a big one with identical output", "how acceptance rate and guess length interact"],
    para: "During decode the big model is memory-bound: reading its weights takes the same time whether it scores 1 token or 6. Speculative decoding uses that idle arithmetic: a small draft model quickly guesses several tokens, and the big model checks all of them in a single pass, keeping the guesses it agrees with. With the right acceptance rule the output follows exactly the big model's own probabilities. The speedup depends on how often guesses are accepted, and on not guessing too far ahead." },
  puzzles: [
  { id: "c10p1", title: "Guess, then check",
    situation: "A 70B model writes code. A small [[draft|draft model]] guesses **k** tokens; the 70B model checks them all in one pass, keeping guesses up to the first one it rejects, plus one token of its own. Choose the draft model and k to reach a **3× speedup**.",
    predict: { q: "With speculative decoding, is the output different from what the 70B model alone would produce?", o: ["Yes, it's a blend of both models", "No; the acceptance rule keeps the big model's own probabilities", "Only for long answers"], a: 1,
      why: "Rejected guesses are replaced by the big model's own choice; the method is designed so the final distribution is identical." },
    controls: [{ id: "draft", type: "seg", label: "Draft model (acceptance rate on this task)", options: [["0.5", "0.5B · 60%"], ["1", "1B · 70%"], ["3", "3B · 80%"], ["7", "7B · 85%"]], value: "1" },
      { id: "k", type: "range", label: "Guesses per round (k)", min: 1, max: 10, step: 1, value: 2, fmt: v => v + " tokens" }],
    sim(p: Params) { const a = pick({ 0.5: 0.6, 1: 0.7, 3: 0.8, 7: 0.85 }, p.draft), c = +p.draft / 70, s = specSpeed(a, p.k, c), e = (1 - Math.pow(a, p.k + 1)) / (1 - a);
      const r = rng(11), rounds = []; let made = 0; while (made < 40) { let acc = 0; while (acc < p.k && r() < a) acc++; rounds.push({ k: p.k, acc }); made += acc + 1; }
      return { m: { s, e, a, c }, T: rounds.length, viz: { type: "spec", rounds, c, k: p.k } }; },
    metrics: [{ k: "e", l: "Tokens per big-model pass", f: fmt.n2, term: "acceptance" }, { k: "s", l: "Speedup", f: fmt.x, term: "speculative" }],
    goals: [{ k: "s", op: ">=", v: 3, l: "At least 3× faster", f: fmt.x }],
    why: (m, p) => m.a <= 0.7 ? `With ${Math.round(m.a * 100)}% acceptance, long runs of correct guesses are rare: each round averages only ${m.e.toFixed(2)} tokens.` : m.c >= 0.1 ? "This draft model is good but slow: its guessing time eats the gain." : `k = ${p.k} stops guessing too early; more guesses per round would pay off at this acceptance rate.`,
    hints: ["What makes a draft model useful: being accurate, being fast, or both?", "Compare tokens gained per round with what the guesses cost. A middle-sized draft may be the sweet spot.", "The 3B draft with k between 5 and 10."],
    reveal: { name: "Speculative decoding", cite: "Leviathan, Kalman and Matias, “Fast Inference from Transformers via Speculative Decoding” (2022); Chen et al., “Accelerating Large Language Model Decoding with Speculative Sampling” (2023).",
      body: "You used the big model's idle arithmetic. Because decode is [[memory-bound|memory-bound]], checking k+1 tokens in one pass costs about the same as producing one. A cheap draft supplies the guesses. The acceptance rule accepts a guess with probability min(1, p_big ÷ p_draft) and otherwise resamples, which keeps the output distribution exactly that of the big model.",
      formula: (p, m) => `tokens per pass = (1 − α^(k+1)) ÷ (1 − α) = (1 − ${m.a}^${p.k + 1}) ÷ ${(1 - m.a).toFixed(2)} = ${m.e.toFixed(2)}\nspeedup         = that ÷ (k·c + 1) = ${m.e.toFixed(2)} ÷ ${(p.k * m.c + 1).toFixed(3)} = ${m.s.toFixed(2)}×`,
      simpl: "We treat acceptances as independent with a fixed rate α, set the draft's cost c to its size ÷ 70, and assume the verify pass costs one normal step." },
    reflect: { q: "Why does the verify pass cost about the same as a normal step?", o: ["The big model skips layers", "The step is memory-bound: the weights are read once either way, and the extra arithmetic was otherwise idle", "It doesn't; it's k times slower"], a: 1,
      why: "Same reason batching is cheap: you're sharing one weight read across more tokens." },
    chart: { x: "e", y: "s", xl: "tokens per pass", yl: "speedup" },
    mine: (p, m) => `${p.draft}B draft, k = ${p.k}: ${m.s.toFixed(2)}×` },

  { id: "c10p2", title: "When guessing is harder",
    situation: "Now the task is **creative writing**, where guesses are accepted less often (each draft's rate is lower). Find a setting that still gives at least a **1.65× speedup**.",
    predict: { q: "When acceptance drops, should you guess more tokens per round or fewer?", o: ["More, to make up for it", "Fewer: long guesses are likely to be thrown away", "It doesn't matter"], a: 1,
      why: "The chance that all k guesses survive is α^k, which falls quickly when α is small." },
    controls: [{ id: "draft", type: "seg", label: "Draft model (acceptance rate on this task)", options: [["0.5", "0.5B · 35%"], ["1", "1B · 45%"], ["3", "3B · 50%"], ["7", "7B · 55%"]], value: "3" },
      { id: "k", type: "range", label: "Guesses per round (k)", min: 1, max: 10, step: 1, value: 8, fmt: v => v + " tokens" }],
    sim(p: Params) { const a = pick({ 0.5: 0.35, 1: 0.45, 3: 0.5, 7: 0.55 }, p.draft), c = +p.draft / 70, s = specSpeed(a, p.k, c), e = (1 - Math.pow(a, p.k + 1)) / (1 - a);
      const r = rng(5), rounds = []; let made = 0; while (made < 30) { let acc = 0; while (acc < p.k && r() < a) acc++; rounds.push({ k: p.k, acc }); made += acc + 1; }
      return { m: { s, e, a, c }, T: rounds.length, viz: { type: "spec", rounds, c, k: p.k } }; },
    metrics: [{ k: "e", l: "Tokens per big-model pass", f: fmt.n2 }, { k: "s", l: "Speedup", f: fmt.x, term: "speculative" }],
    goals: [{ k: "s", op: ">=", v: 1.65, l: "At least 1.65× faster", f: fmt.x }],
    why: (m, p) => p.k > 5 ? `At ${Math.round(m.a * 100)}% acceptance, guesses past the first few are almost always discarded but still cost draft time.` : `Not quite: try a different draft model or k.`,
    hints: ["Watch the amber (rejected) guesses. Where in each round do they pile up?", "Lower k until rejected guesses become rare, then compare draft models.", "3B with k = 3 or 4, or 1B with k = 3 to 5."],
    reveal: { name: "Tuning speculation to the acceptance rate", cite: "",
      body: "You found that the best guess length depends on how predictable the text is. Real systems tune k per workload, and some adjust it on the fly. Predictable text like code or structured output gains the most.",
      formula: (p, m) => `speedup = (1 − α^(k+1)) ÷ ((1 − α)(k·c + 1))\n        = (1 − ${m.a}^${p.k + 1}) ÷ (${(1 - m.a).toFixed(2)} × ${(p.k * m.c + 1).toFixed(3)}) = ${m.s.toFixed(2)}×`,
      simpl: "Acceptance rates are illustrative." },
    reflect: { q: "Can speculative decoding make the output worse?", o: ["Yes, if the draft model is bad", "No; a bad draft only makes it slower, because rejected guesses are replaced by the big model's own choice", "Only at high temperature"], a: 1,
      why: "Correctness is guaranteed by the acceptance rule; only speed depends on the draft." },
    chart: { x: "e", y: "s", xl: "tokens per pass", yl: "speedup" },
    mine: (p, m) => `${p.draft}B draft, k = ${p.k}: ${m.s.toFixed(2)}×` }
  ] },
/* ------------------------------------------------------------------ */
{ id: "c11", n: 11, title: "Memory hierarchy", blurb: "Same math, far less data movement.", part: "attention",
  summary: { can: ["why the score table makes attention slow for long texts", "what tiling is", "how FlashAttention computes exact attention without the big table"],
    para: "A GPU has a big, slow main memory (HBM) and a tiny, fast memory next to its arithmetic units (SRAM). Standard attention computes a score for every pair of tokens, a table that grows with the square of the text length, and writes it to the slow memory and reads it back. FlashAttention computes the very same result tile by tile inside the fast memory, using a running softmax, so the big table never touches main memory." },
  puzzles: [
  { id: "c11p1", title: "The table that grows",
    situation: "Standard [[attention|attention]] for one head writes an N × N table of scores to [[hbm|main memory]], reads it back for [[softmax|softmax]], writes the probabilities and reads them again. Q, K, V and the output are each N × 128 numbers. Find the **shortest sequence** at which the score table moves **10× more data** than Q, K, V and the output together.",
    predict: { q: "If the text gets twice as long, the score table…", o: ["Doubles", "Quadruples", "Stays the same"], a: 1,
      why: "It has one entry per pair of tokens: (2N)² = 4N²." },
    controls: [{ id: "N", type: "range", label: "Sequence length N (tokens)", min: 128, max: 8192, step: 128, value: 512, fmt: v => v.toLocaleString("en-US") + " tokens" }],
    sim(p: Params) { const qkvo = 4 * p.N * 128 * 2, sc = 4 * p.N * p.N * 2, ratio = sc / qkvo; const xs = []; for (let n = 128; n <= 8192; n += 128) xs.push(n);
      return { m: { qkvo: qkvo / 1048576, sc: sc / 1048576, ratio, N: p.N }, T: 50, viz: { type: "curve", xl: "sequence length N", yl: "data moved (MiB)", xmax: 8192, ymax: 140, marker: { x: p.N, label: p.N + "" },
        series: [{ label: "score table traffic", kind: "pile", pts: xs.map(n => [n, 4 * n * n * 2 / 1048576]) }, { label: "Q, K, V, O traffic", kind: "flow", pts: xs.map(n => [n, 4 * n * 128 * 2 / 1048576]) }] } }; },
    metrics: [{ k: "qkvo", l: "Q, K, V, O traffic", f: fmt.mib, term: "hbm" }, { k: "sc", l: "Score table traffic", f: fmt.mib }, { k: "ratio", l: "Ratio", f: fmt.x }],
    goals: [{ k: "ratio", op: ">=", v: 10, l: "Score table moves at least 10× more", f: fmt.x }, { k: "N", op: "<=", v: 1280, l: "…at the shortest such length", f: v => v + " tokens" }],
    why: (m) => m.ratio < 10 ? `At N = ${m.N}, the ratio is N ÷ 128 = ${m.ratio.toFixed(1)}.` : "Correct ratio, but a shorter sequence already reaches 10×.",
    hints: ["Write both amounts as formulas in N. What's their ratio?", "Score traffic ∝ N², Q/K/V/O traffic ∝ N × 128. The ratio is N ÷ 128.", "N = 1,280."],
    reveal: { name: "Attention's quadratic memory traffic", cite: "",
      body: "You saw why attention gets expensive for long texts. The arithmetic is fine; the problem is moving an N² table through slow [[hbm|HBM]] twice. Since the GPU's arithmetic is much faster than its memory, attention ends up waiting on data, the same memory-bound story as decode, inside a single layer.",
      formula: (p, m) => `ratio = (4 × N² × 2) ÷ (4 × N × 128 × 2) = N ÷ 128 = ${p.N} ÷ 128 = ${m.ratio.toFixed(1)}`,
      simpl: "One head, FP16, no masking; real implementations may fuse some of these passes." },
    reflect: { q: "Which part of attention grows fastest with text length?", o: ["Q, K, V", "The N × N score table", "The output"], a: 1,
      why: "Everything else grows like N; the scores grow like N²." },
    chart: null,
    mine: (p, m) => `N = ${p.N}: ratio ${m.ratio.toFixed(1)}×` },

  { id: "c11p2", title: "Work in tiles",
    situation: "Now N = 4,096. Each compute unit has **100 KB** of fast [[sram|SRAM]]. Instead of writing the score table, you can process attention in **tiles**: load a block of Br query rows, then stream Bc key/value rows at a time through SRAM, keeping running softmax totals. Get total main-memory traffic under **40 MiB**, with each tile fitting in SRAM.",
    predict: { q: "Can softmax be computed if you only see part of a row of scores at a time?", o: ["No, it needs the whole row", "Yes, by keeping a running maximum and running sum and rescaling", "Only approximately"], a: 1,
      why: "[[online-softmax|Online softmax]] gives the exact result piece by piece." },
    controls: [{ id: "tile", type: "seg", label: "Method", options: [["off", "Standard (write the score table)"], ["on", "Tiled in SRAM"]], value: "off" },
      { id: "br", type: "seg", label: "Query rows per tile (Br)", options: [[32, "32"], [64, "64"], [128, "128"], [256, "256"]], value: 64 },
      { id: "bc", type: "seg", label: "Key/value rows per tile (Bc)", options: [[16, "16"], [32, "32"], [64, "64"], [128, "128"]], value: 64 }],
    sim(p: Params) { const N = 4096, d = 128, br = +p.br, bc = +p.bc, on = p.tile === "on";
      const std = (4 * N * d * 2 + 4 * N * N * 2) / 1048576, tiled = (2 * N * d * 2 + (N / br) * 2 * N * d * 2) / 1048576, sramUse = 2 * (br * d + 2 * bc * d + br * bc);
      const traffic = on ? tiled : std;
      return { m: { traffic, sramUse: on ? sramUse : 0, fits: on ? (sramUse <= 102400 ? 1 : 0) : 1 }, T: 64, viz: { type: "tiles", N, br, bc, on, sramUse, sramCap: 102400, traffic, std } }; },
    metrics: [{ k: "traffic", l: "Main-memory traffic", f: fmt.mib, term: "hbm" }, { k: "sramUse", l: "SRAM per tile", f: fmt.kb, term: "sram" }],
    goals: [{ k: "fits", op: ">=", v: 1, l: "Each tile fits in 100 KB of SRAM", f: fmt.yn }, { k: "traffic", op: "<=", v: 40, l: "Traffic under 40 MiB", f: fmt.mib }],
    why: (m, p) => p.tile === "off" ? "The N × N table goes out to main memory and back twice: 128 MiB just for scores." : !m.fits ? `This tile needs ${(m.sramUse / 1024).toFixed(0)} KB, more than the 100 KB of SRAM.` : `K and V are re-read once per query tile: ${4096 / p.br} times. Bigger query tiles mean fewer re-reads.`,
    hints: ["In the tiled method, how many times are K and V read from main memory?", "Once per block of query rows, so make Br large. Then shrink Bc until the tile fits in SRAM.", "Br = 256 with Bc = 16 or 32."],
    reveal: { name: "FlashAttention", cite: "Dao et al., “FlashAttention: Fast and Memory-Efficient Exact Attention with IO-Awareness” (2022).",
      body: "You computed **exactly** the attention of the 2017 paper, with the same math and the same result, but reorganized so the score table lives only briefly in [[sram|SRAM]]. That's [[flashattention|FlashAttention]]: [[tiling|tiling]] plus [[online-softmax|online softmax]], designed around data movement rather than arithmetic. It is the default attention implementation in many modern serving engines.",
      formula: (p, m) => `tiled traffic = read Q + write O + (N ÷ Br) × read K,V\n              = 1 + 1 + (4,096 ÷ ${p.br}) × 2 = ${m.traffic.toFixed(1)} MiB   (standard: 132 MiB)\nSRAM per tile = 2 × (Br·d + 2·Bc·d + Br·Bc) = ${(m.sramUse / 1024).toFixed(1)} KB`,
      simpl: "Real FlashAttention versions differ in loop order and also store small softmax statistics; SRAM size and traffic are simplified." },
    reflect: { q: "FlashAttention does the same arithmetic as standard attention (slightly more, in fact). Why is it faster?", o: ["It skips some tokens", "It moves far less data through slow memory, and data movement was the bottleneck", "It uses lower precision"], a: 1,
      why: "When a computation is memory-bound, removing traffic beats removing arithmetic." },
    chart: { x: "sramUse", y: "traffic", xl: "SRAM per tile (bytes)", yl: "traffic (MiB)" },
    mine: (p, m) => p.tile === "on" ? `tiles Br = ${p.br}, Bc = ${p.bc}: ${m.traffic.toFixed(0)} MiB, ${(m.sramUse / 1024).toFixed(0)} KB SRAM` : "standard" }
  ] },
/* ------------------------------------------------------------------ */
{ id: "c12", n: 12, title: "Parallelism", blurb: "When one GPU isn't enough.", part: "weights",
  summary: { can: ["the difference between tensor and pipeline parallelism", "why adding GPUs gives diminishing returns", "what a pipeline bubble is and how micro-batches shrink it"],
    para: "A 70B model in FP16 is 140 GB, too big for one 80 GB GPU. Tensor parallelism splits every layer across GPUs; each reads only its slice of weights, so decode gets faster, but GPUs must combine partial results after every layer, and that communication adds up. Pipeline parallelism gives each GPU a run of whole layers, like an assembly line; the cost is idle 'bubbles' while the line fills and drains, which you shrink by sending work through in smaller slices." },
  puzzles: [
  { id: "c12p1", title: "Split every layer",
    situation: "A 70B model in FP16 (140 GB) on GPUs of 80 GB, each also needing 8 GB for its KV cache. With [[tensor-parallel|tensor parallelism]], each GPU holds a slice of every layer and reads only its slice, but after each layer the GPUs must combine results ([[all-reduce|all-reduce]]). Reach **40 tokens/s** using **at most 4 GPUs**.",
    predict: { q: "Going from 4 to 8 GPUs, decode speed will…", o: ["Double", "Improve, but less than double", "Stay the same"], a: 1,
      why: "Each GPU reads half as much, but communication between them doesn't shrink." },
    controls: [{ id: "g", type: "seg", label: "GPUs (tensor-parallel degree)", options: [[1, "1"], [2, "2"], [4, "4"], [8, "8"]], value: 2 }],
    sim(p: Params) { const g = +p.g, mem = 140 / g + 8, read = 140 / g / 2000 * 1000, comm = g > 1 ? 160 * 0.01 * Math.log2(g) : 0, step = read + comm;
      return { m: { mem, speed: 1000 / step, g, read, comm }, T: 40, viz: { type: "bars", unit: "ms", max: 80, rows: [{ label: "one decode step", limit: 25, limitLabel: "40 tok/s line", parts: [{ v: read, kind: "flow", label: "read weights" }, { v: comm, kind: "pile", label: "all-reduce" }] },
        { label: "memory per GPU (GB)", scale: 1 / 160, limit: 80, limitLabel: "80 GB", parts: [{ v: 140 / g, kind: "ink", label: "weights" }, { v: 8, kind: "flow", label: "KV" }] }] } }; },
    metrics: [{ k: "mem", l: "Memory per GPU", f: fmt.gb }, { k: "speed", l: "Decode speed", f: fmt.tps }, { k: "comm", l: "Communication per step", f: fmt.ms, term: "all-reduce" }],
    goals: [{ k: "mem", op: "<=", v: 80, l: "Fits on each GPU", f: fmt.gb }, { k: "speed", op: ">=", v: 40, l: "At least 40 tokens/s", f: fmt.tps }, { k: "g", op: "<=", v: 4, l: "At most 4 GPUs", f: v => v + " GPUs" }],
    why: (m) => m.mem > 80 ? "148 GB doesn't fit in 80." : m.g > 4 ? "Fast, but uses more GPUs than the budget allows." : `Each GPU still reads ${(140 / m.g).toFixed(0)} GB per token: ${m.read.toFixed(1)} ms.`,
    hints: ["What does adding a GPU remove from each step, and what does it add?", "Read time = 140 ÷ GPUs ÷ 2,000 s. Communication grows slowly with GPU count.", "4 GPUs: 17.5 ms reading + 3.2 ms communicating ≈ 48 tokens/s."],
    reveal: { name: "Tensor parallelism", cite: "Popularized for Transformers by Megatron-LM (Shoeybi et al., 2019).",
      body: "You split each layer's weight matrices across GPUs. Each GPU reads 1/N of the weights per step, a direct win for memory-bound decode, but partial results must be combined with an [[all-reduce|all-reduce]] twice per layer. Communication doesn't shrink as you add GPUs, so returns diminish, and tensor parallelism is usually kept within one machine's fast GPU-to-GPU links.",
      formula: (p, m) => `step = 140 GB ÷ ${p.g} ÷ 2,000 GB/s + 160 × 10 µs × log₂(${p.g})\n     = ${m.read.toFixed(2)} + ${m.comm.toFixed(2)} = ${(m.read + m.comm).toFixed(2)} ms → ${m.speed.toFixed(1)} tokens/s`,
      simpl: "Real all-reduce time depends on message size, interconnect and algorithm; our 10 µs × log₂(GPUs) per all-reduce is a stand-in." },
    reflect: { q: "Why does tensor parallelism need communication after every layer?", o: ["To check for errors", "Each GPU has only part of the layer's result; the next layer needs the whole thing", "To share the KV cache"], a: 1,
      why: "Splitting a matrix multiplication leaves each GPU with a partial sum." },
    chart: null,
    mine: (p, m) => `${p.g} GPUs: ${m.speed.toFixed(1)} tok/s, ${m.mem.toFixed(0)} GB each` },

  { id: "c12p2", title: "The assembly line",
    situation: "Alternatively, give each GPU a run of whole layers: [[pipeline-parallel|pipeline parallelism]]. Each GPU's weights must stay **at most 60 GB** (to leave room for KV). A batch is split into **micro-batches** that flow through the stages. Keep idle time ([[bubble|bubbles]]) **at most 20%**. You can split the batch into at most 16 micro-batches.",
    predict: { q: "With 4 stages and the whole batch sent as one piece, how much of the time is each GPU busy?", o: ["100%", "About 25%", "About 75%"], a: 1,
      why: "Only one stage can work on the single piece at a time; the other three wait." },
    controls: [{ id: "p", type: "seg", label: "Pipeline stages (GPUs)", options: [[2, "2"], [4, "4"], [8, "8"]], value: 2 },
      { id: "m", type: "range", label: "Micro-batches", min: 1, max: 16, step: 1, value: 1, fmt: v => v + "" }],
    sim(p: Params) { const P = +p.p, M = p.m, bubble = (P - 1) / (M + P - 1), w = 140 / P;
      const rows = []; for (let s = 0; s < P; s++) { const segs = []; if (s > 0) segs.push({ s: 0, e: s, kind: "pile" }); for (let k = 0; k < M; k++) segs.push({ s: s + k, e: s + k + 1, kind: "flow", label: "" + (k + 1) }); if (P - 1 - s > 0) segs.push({ s: s + M, e: M + P - 1, kind: "pile" }); rows.push({ label: "GPU " + (s + 1), segs }); }
      return { m: { bubble, w }, T: 60, viz: { type: "gantt", tmax: M + P - 1, rows, unit: "slot" } }; },
    metrics: [{ k: "w", l: "Weights per GPU", f: fmt.gb }, { k: "bubble", l: "Idle (bubble) share", f: fmt.pct, term: "bubble" }],
    goals: [{ k: "w", op: "<=", v: 60, l: "At most 60 GB of weights per GPU", f: fmt.gb }, { k: "bubble", op: "<=", v: 0.2, l: "Bubbles at most 20%", f: fmt.pct }],
    why: (m, p) => m.w > 60 ? `${m.w} GB of weights per GPU leaves too little room.` : `${p.p - 1} stage-slots at the start and end are idle whatever you do; with only ${p.m} micro-batch(es) to fill the middle, that's ${(m.bubble * 100).toFixed(0)}%.`,
    hints: ["The amber is the line filling up and draining. Does it depend on the number of micro-batches?", "The idle part is fixed, (p − 1) slots per GPU; more micro-batches make the busy part longer. Fewer stages also help.", "4 stages and 12 to 16 micro-batches."],
    reveal: { name: "Pipeline parallelism and bubbles", cite: "Micro-batch pipelining: GPipe (Huang et al., 2019).",
      body: "You found that a pipeline is efficient only when it's kept full. Each GPU holds a consecutive group of layers and passes activations to the next, a small hand-off compared with tensor parallelism's per-layer all-reduce. The cost is [[bubble|bubbles]] while the line fills and drains; splitting work into [[micro-batch|micro-batches]] shrinks them.",
      formula: (p, m) => `bubble = (p − 1) ÷ (m + p − 1) = ${p.p - 1} ÷ ${p.m + +p.p - 1} = ${(m.bubble * 100).toFixed(1)}%`,
      simpl: "We assume every stage takes equal time and ignore transfer time between stages." },
    reflect: { q: "Pipeline parallelism doesn't make a single request's token faster. Why?", o: ["Each token must still pass through every layer in order", "Pipelines skip layers", "It does make it faster"], a: 0,
      why: "A pipeline raises throughput by overlapping different work; one token's path is just as long." },
    chart: null,
    mine: (p, m) => `${p.p} stages × ${p.m} micro-batches: ${(m.bubble * 100).toFixed(1)}% idle` }
  ] },
/* ------------------------------------------------------------------ */
{ id: "c13", n: 13, title: "Sampling", blurb: "Choosing the next word: varied, but not nonsense.", part: "output",
  summary: { can: ["how the model's scores become a choice of word", "what temperature, top-k and top-p each do", "why top-p adapts to how sure the model is"],
    para: "At every step, the model scores every possible next token. Softmax turns the scores into probabilities, and the server picks one. Temperature sharpens or flattens the probabilities; top-k keeps only the k most likely tokens; top-p keeps the most likely tokens until their probabilities add up to p. Top-p adapts on its own: when the model is sure, it keeps one or two tokens; when many continuations are reasonable, it keeps many." },
  puzzles: [
  { id: "c13p1", title: "Varied, not nonsense",
    situation: "The model is continuing “After a long week, the weather today is …”. The bars are its probabilities for the next word. Make the output **varied** (between **3 and 6** [[effective|effective choices]]) while leaving at most **1%** chance of [[nonsense|nonsense]].",
    predict: { q: "Raising temperature above 1 makes the probabilities…", o: ["Sharper: the top word gets more", "Flatter: unlikely words get more", "Unchanged"], a: 1,
      why: "Dividing scores by a larger number shrinks the gaps between them before softmax." },
    controls: [{ id: "T", type: "range", label: "Temperature", min: 0.1, max: 2, step: 0.05, value: 1.4, fmt: v => v.toFixed(2) },
      { id: "k", type: "range", label: "Top-k", min: 1, max: 14, step: 1, value: 14, fmt: v => v + "" },
      { id: "pp", type: "range", label: "Top-p", min: 0.05, max: 1, step: 0.05, value: 1, fmt: v => v.toFixed(2) }],
    sim(p: Params) { const r = sampleDist(WEATHER, p.T, p.k, p.pp); const g = rng(3), samples = [];
      for (let i = 0; i < 8; i++) { let u = g(), c = 0, w = WEATHER[0].w; for (let j = 0; j < WEATHER.length; j++) { c += r.fin[j]; if (u <= c) { w = WEATHER[j].w; break; } } samples.push(w); }
      return { m: { eff: r.eff, bad: r.bad }, T: 8, viz: { type: "probs", items: WEATHER, r, samples } }; },
    metrics: [{ k: "eff", l: "Effective choices", f: fmt.n2, term: "effective" }, { k: "bad", l: "Nonsense share", f: fmt.pct, term: "nonsense" }],
    goals: [{ k: "eff", op: ">=", v: 3, l: "At least 3 effective choices", f: fmt.n2 }, { k: "eff", op: "<=", v: 6, l: "At most 6 effective choices", f: fmt.n2 }, { k: "bad", op: "<=", v: 0.01, l: "Nonsense at most 1%", f: fmt.pct }],
    why: (m) => m.bad > 0.01 ? `The tail of unlikely words still holds ${(m.bad * 100).toFixed(1)}% of the probability; across many answers that's a lot of nonsense.` : m.eff > 6 ? "Too spread out: the choice is almost random among many words." : "Too narrow: nearly always the same word.",
    hints: ["Which control removes the tail entirely, and which one reshapes everything?", "Cut the tail with top-k or top-p, then use temperature to tune how spread out the rest is.", "For example: temperature 1.0, top-k 5. Or temperature 0.8, top-p 0.7."],
    reveal: { name: "Temperature, top-k and top-p", cite: "Top-k sampling: Fan, Lewis and Dauphin, 2018. Top-p (nucleus) sampling: Holtzman et al., 2019 (published at ICLR 2020).",
      body: "You shaped a probability distribution. [[temperature|Temperature]] rescales the [[logits|logits]] before [[softmax|softmax]]; [[top-k|top-k]] and [[top-p|top-p]] cut off the unreliable tail. None of these change the model; they change how its output is turned into a choice, and they cost almost nothing to compute.",
      formula: (p, m) => `p_i = exp(logit_i ÷ T) ÷ Σ exp(logit_j ÷ T),  T = ${p.T.toFixed(2)}\nkeep top ${p.k}, then the smallest set with Σp ≥ ${p.pp.toFixed(2)}, renormalise\neffective choices = 2^entropy = ${m.eff.toFixed(2)}`,
      simpl: "Scores are hand-made; a real model scores tens of thousands of tokens, and “nonsense” is not labelled for you." },
    reflect: { q: "Temperature near 0 makes the model…", o: ["Creative", "Nearly always pick the single most likely token", "Refuse to answer"], a: 1,
      why: "Dividing by a tiny number blows up the gaps; softmax then puts almost all probability on the top token." },
    chart: { x: "eff", y: "bad", xl: "effective choices", yl: "nonsense share" },
    mine: (p, m) => `T ${p.T.toFixed(2)}, k ${p.k}, p ${p.pp.toFixed(2)}: ${m.eff.toFixed(2)} choices, ${(m.bad * 100).toFixed(2)}% nonsense` },

  { id: "c13p2", title: "One setting, two moods",
    situation: "One sampling setting must serve two contexts. Fact: “The capital of France is …”, where wrong cities must be almost impossible (at most **0.1%**). Story: “When the door opened, …”, which should stay lively (at least **6** effective choices, at most 0.5% nonsense). Temperature is fixed at 1.0 here, so only the cut-offs can help.",
    predict: { q: "Top-k = 6 keeps how many words in the France context?", o: ["Just “Paris”, since the model is sure", "Six words, including wrong cities", "None"], a: 1,
      why: "Top-k always keeps k words, however sure the model is." },
    controls: [{ id: "k", type: "range", label: "Top-k", min: 1, max: 14, step: 1, value: 6, fmt: v => v + "" },
      { id: "pp", type: "range", label: "Top-p", min: 0.05, max: 1, step: 0.05, value: 1, fmt: v => v.toFixed(2) }],
    sim(p: Params) { const a = sampleDist(FRANCE, 1, p.k, p.pp), b = sampleDist(STORY, 1, p.k, p.pp);
      return { m: { wrong: a.bad, eff: b.eff, sbad: b.bad }, T: 8, viz: { type: "probs2", sets: [{ title: "The capital of France is …", items: FRANCE, r: a }, { title: "When the door opened, …", items: STORY, r: b }] } }; },
    metrics: [{ k: "wrong", l: "France: wrong-city share", f: fmt.pct }, { k: "eff", l: "Story: effective choices", f: fmt.n2, term: "effective" }, { k: "sbad", l: "Story: nonsense", f: fmt.pct }],
    goals: [{ k: "wrong", op: "<=", v: 0.001, l: "France: wrong answers ≤ 0.1%", f: fmt.pct }, { k: "eff", op: ">=", v: 6, l: "Story: at least 6 effective choices", f: fmt.n2 }, { k: "sbad", op: "<=", v: 0.005, l: "Story: nonsense ≤ 0.5%", f: fmt.pct }],
    why: (m) => m.wrong > 0.001 ? `A fixed cut-off keeps Lyon and Marseille in play for France: ${(m.wrong * 100).toFixed(2)}% chance of a wrong capital.` : m.eff < 6 ? "The story became too predictable; the same settings that protect the fact squeeze the story." : "The story's nonsense tail is still in play.",
    hints: ["Which cut-off keeps a different number of words depending on how sure the model is?", "Top-k keeps a fixed count. Top-p keeps “enough to cover p” — one word when sure, many when unsure.", "Leave top-k high (10 or more) and set top-p between about 0.6 and 0.95."],
    reveal: { name: "Top-p adapts to the model's confidence", cite: "Holtzman et al., “The Curious Case of Neural Text Degeneration” (2019).",
      body: "You found why nucleus sampling is so widely used. Top-p's cut-off moves with the shape of the distribution: when the model is confident, the nucleus is tiny; when many continuations are reasonable, it's wide. At a fixed temperature, no single top-k can do both: any k above 1 lets wrong cities in, and k = 1 kills the story.",
      formula: (p, m) => `France: nucleus keeps words until Σp ≥ ${p.pp.toFixed(2)} → wrong share ${(m.wrong * 100).toFixed(3)}%\nStory:  effective choices ${m.eff.toFixed(2)}, nonsense ${(m.sbad * 100).toFixed(2)}%`,
      simpl: "Probabilities are hand-made for the puzzle." },
    reflect: { q: "Why does a single top-k fail here?", o: ["It's too slow", "It keeps the same number of words in a confident context as in an open one", "It ignores temperature"], a: 1,
      why: "The right number of candidates depends on context; top-k is blind to that, top-p isn't." },
    chart: { x: "eff", y: "wrong", xl: "story: effective choices", yl: "France: wrong share" },
    mine: (p, m) => `k ${p.k}, p ${p.pp.toFixed(2)}: France wrong ${(m.wrong * 100).toFixed(3)}%, story ${m.eff.toFixed(1)} choices` }
  ] },
/* ------------------------------------------------------------------ */
{ id: "fin", n: 14, title: "Launch day", blurb: "Everything at once. Several good answers exist.", part: "all",
  summary: { can: ["how the techniques combine", "which ones help latency, which help throughput, and which help memory", "how to reason about the cost of serving a model"],
    para: "Serving a large model is a balance between four things that pull against each other: how fast each user's answer streams, how many tokens the system produces per second, how much memory it uses, and what it costs. Quantization and tensor parallelism attack bytes per step; batching shares the weight read; paging and grouped KV heads stretch memory; prefix caching skips repeated prefill; speculative decoding uses idle arithmetic when steps are memory-bound. A good design is one where you can say which bottleneck each choice removes." },
  puzzles: [
  { id: "fin1", title: "Launch day",
    situation: "Tomorrow, a **70B** model (8 KV heads, 80 layers) goes live. Conversations average 2,000 tokens (up to 8,192); every prompt starts with the same 1,000-token instructions. Requirements: **4,000 tokens/s** in total, each user **at least 25 tokens/s**, first token within **0.2 s**, quality **at least 97**, and cost **at most $0.50 per million tokens** ($2 per GPU-hour).",
    predict: { q: "Which single choice probably matters most for total throughput?", o: ["Batch size, with continuous batching", "Temperature", "Prompt length"], a: 0,
      why: "Throughput comes from sharing each weight read among many users and keeping slots busy." },
    controls: [
      { id: "prec", type: "seg", label: "Weight precision", options: [["FP16", "FP16"], ["FP8", "FP8"], ["INT4", "INT4"]], value: "FP16" },
      { id: "gpus", type: "seg", label: "GPUs (tensor-parallel)", options: [[1, "1"], [2, "2"], [4, "4"], [8, "8"]], value: 2 },
      { id: "batch", type: "range", label: "Batch size (users per step)", min: 8, max: 256, step: 8, value: 32, fmt: v => v + " users" },
      { id: "sched", type: "seg", label: "Scheduling", options: [["static", "Static batches"], ["continuous", "Continuous"]], value: "static" },
      { id: "paged", type: "seg", label: "KV memory", options: [[false, "Reserve max length"], [true, "Paged blocks"]], value: false },
      { id: "prefix", type: "seg", label: "Prefix caching", options: [[false, "Off"], [true, "On"]], value: false },
      { id: "spec", type: "seg", label: "Speculative decoding (3B draft)", options: [[false, "Off"], [true, "On"]], value: false }],
    sim(p: Params) { const r = finaleSim(p);
      return { m: { mem: r.memPerGPU, per: r.perUser, tput: r.tput, ttft: r.ttft, cost: r.cost, q: r.quality }, T: 40,
        viz: { type: "bars", unit: "", max: 1, rows: [
          { label: "memory per GPU", scale: 1 / 80, limit: 80, limitLabel: "80 GB", parts: [{ v: r.memPerGPU, kind: r.memPerGPU > 80 ? "pile" : "flow", label: r.memPerGPU.toFixed(0) + " GB" }] },
          { label: "decode step", scale: 1 / 0.08, limit: 0.04, limitLabel: "25 tok/s", parts: [{ v: Math.max(r.memT, r.compT), kind: r.compT > r.memT ? "pile" : "flow", label: r.compT > r.memT ? "compute-bound" : "memory-bound" }, { v: r.comm, kind: "pile", label: "comm" }] },
          { label: "time to first token", scale: 1 / 1, limit: 0.2, limitLabel: "0.2 s", parts: [{ v: Math.min(r.ttft, 1), kind: r.ttft > 0.2 ? "pile" : "flow", label: fmt.s(r.ttft) }] },
          { label: "throughput", scale: 1 / 12000, limit: 4000, limitLabel: "4,000 tok/s", parts: [{ v: Math.min(r.tput, 12000), kind: r.tput < 4000 ? "pile" : "flow", label: r.tput.toFixed(0) + " tok/s" }] },
          { label: "cost per M tokens", scale: 1 / 2, limit: 0.5, limitLabel: "$0.50", parts: [{ v: Math.min(r.cost, 2), kind: r.cost > 0.5 ? "pile" : "flow", label: "$" + r.cost.toFixed(2) }] }] } }; },
    metrics: [{ k: "mem", l: "Memory per GPU", f: fmt.gb }, { k: "per", l: "Per-user speed", f: fmt.tps, term: "tpot" }, { k: "tput", l: "Throughput", f: fmt.tps, term: "throughput" }, { k: "ttft", l: "Time to first token", f: fmt.s, term: "ttft" }, { k: "cost", l: "Cost / M tokens", f: fmt.usd, term: "cost" }, { k: "q", l: "Quality (illustrative)", f: fmt.n1, term: "quality" }],
    goals: [{ k: "mem", op: "<=", v: 80, l: "Fits in 80 GB per GPU", f: fmt.gb }, { k: "per", op: ">=", v: 25, l: "Each user ≥ 25 tokens/s", f: fmt.tps }, { k: "tput", op: ">=", v: 4000, l: "Total ≥ 4,000 tokens/s", f: fmt.tps },
      { k: "ttft", op: "<=", v: 0.2, l: "First token ≤ 0.2 s", f: fmt.s }, { k: "q", op: ">=", v: 97, l: "Quality ≥ 97", f: fmt.n1 }, { k: "cost", op: "<=", v: 0.5, l: "Cost ≤ $0.50 per M tokens", f: fmt.usd }],
    why: (m, p) => m.mem > 80 ? (p.paged ? "Weights plus every user's KV cache don't fit; fewer users, more GPUs or fewer bytes per weight." : "Reserving 8,192 tokens of cache per user, when most use 2,000, is filling the memory.") :
      m.ttft > 0.2 ? (p.sched === "static" ? "With static batches, a new request waits for the current batch to finish before it even starts." : "Prefill of the long prompt is too slow; the shared instructions are recomputed every time, or there are too few GPUs.") :
      m.per < 25 ? "Each step takes too long: too many bytes per step, or the batch is so big the step became compute-bound." :
      m.tput < 4000 ? "Not enough users share each weight read, or slots sit idle." : m.cost > 0.5 ? "It works, but too many GPUs for the tokens produced." : "Quality is below 97.",
    hints: ["Start from memory: what precision and GPU count let a large batch fit?", "Turn on everything that removes waste for free here: continuous batching, paged KV, prefix caching. Then raise the batch until per-user speed or memory pushes back.", "One solution: FP8, 4 GPUs, batch 128, continuous, paged blocks, prefix caching on, speculation off."],
    reveal: { name: "An inference stack", cite: "",
      body: "You combined a decade of ideas into one design, and every choice had a reason: a bottleneck it removed. Notice that some techniques fight each other: speculative decoding pays off only while steps are memory-bound, so it helps small batches and fades at large ones. That tension, between latency for one user and throughput for all, is the heart of inference engineering.",
      formula: (p, m) => `memory/GPU  = (weights + draft + batch × KV per user) ÷ GPUs + 2 = ${m.mem.toFixed(1)} GB\nthroughput  = batch × busy share × tokens per step ÷ step time = ${m.tput.toFixed(0)} tok/s\ncost        = GPUs × $2 ÷ (throughput × 3,600) × 10⁶ = $${m.cost.toFixed(2)} per M tokens`,
      simpl: "This finale combines all the earlier simplifications, plus assumed busy shares (95% continuous, 55% static) and a fixed speculative gain. Treat it as a reasoning tool, not a capacity planner." },
    reflect: { q: "Your design meets every requirement. Traffic doubles overnight. What's the first thing to check?", o: ["Temperature", "Whether a bigger batch still fits in memory and keeps per-user speed, before adding GPUs", "The tokenizer"], a: 1,
      why: "The cheapest extra throughput is a bigger batch, until memory or the compute-bound limit says no." },
    chart: { x: "cost", y: "per", xl: "cost ($ per M tokens)", yl: "per-user speed (tok/s)" },
    mine: (p, m) => `${p.prec}, ${p.gpus} GPU(s), batch ${p.batch}, ${p.sched}${p.paged ? ", paged" : ""}${p.prefix ? ", prefix cache" : ""}${p.spec ? ", speculative" : ""}: ${m.tput.toFixed(0)} tok/s, ${m.per.toFixed(0)} tok/s each, $${m.cost.toFixed(2)}/M` }
  ] }
];

