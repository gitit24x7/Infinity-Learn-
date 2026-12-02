/* =====================================================================
   LATENCY INC. — the serving simulator behind the tycoon game.
   One engine models every day of the game. Each "iteration" is one
   pass of the model on the GPU, like a real inference server:
     • a PREFILL pass reads new prompts (math-heavy),
     • a DECODE pass writes one more word-piece for everyone seated
       (memory-heavy: all the weights are read once per pass).
   All numbers are Simplified on purpose; see the discovery cards.
   ===================================================================== */
import { FRANCE, STORY, rng, sampleDist } from "../data/physics";

/* ---------------- hardware and models ---------------- */
export type Card = { id: string; name: string; mem: number; bw: number; tf: number; rent: number };
/** rent is dollars per simulated second, per GPU */
export const CARDS: Record<string, Card> = {
  s24: { id: "s24", name: "Small · 24 GB", mem: 24, bw: 1000, tf: 150, rent: 0.05 },
  m48: { id: "m48", name: "Medium · 48 GB", mem: 48, bw: 1000, tf: 150, rent: 0.1 },
  l40: { id: "l40", name: "Pro · 40 GB", mem: 40, bw: 2000, tf: 300, rent: 0.2 },
  l80: { id: "l80", name: "Pro · 80 GB", mem: 80, bw: 2000, tf: 300, rent: 0.4 }
};
export type ModelId = "7B" | "13B" | "70B";
/* shapes follow Llama 2 7B / 13B / 70B (layers, query heads, head size 128);
   `gqa` is the number of shared key/value groups when sharing is on */
export const MODELS: Record<ModelId, { P: number; layers: number; heads: number; gqa: number }> = {
  "7B": { P: 7e9, layers: 32, heads: 32, gqa: 8 },
  "13B": { P: 13e9, layers: 40, heads: 40, gqa: 8 },
  "70B": { P: 70e9, layers: 80, heads: 64, gqa: 8 }
};
export const TOK_PER_WORD = { letters: 5, words: 1, pieces: 1.3 } as const;
const MAX_LEN = 2048;          // tokens reserved per seat when memory is NOT paged
const BLOCK = 16;              // tokens per page when it is
const ALPHA = 0.8, DRAFT_C = 0.05; // speculative decoding: guess acceptance, draft cost

export type Cfg = {
  split: keyof typeof TOK_PER_WORD;
  card: string; upgrade: "none" | "math" | "mem"; gpus: number;
  model: ModelId; bits: 16 | 8 | 4;
  kv: boolean; batch: number; continuous: boolean; paged: boolean; gqa: boolean;
  prefix: boolean; spec: boolean; specK: number; flash: boolean;
  temp: number; topP: number;
};
export const BASE_CFG: Cfg = {
  split: "pieces", card: "l80", upgrade: "none", gpus: 1, model: "7B", bits: 16,
  kv: true, batch: 1, continuous: true, paged: true, gqa: false, prefix: false,
  spec: false, specK: 4, flash: true, temp: 0.7, topP: 0.9
};

/* ---------------- customers ---------------- */
export type Kind = "chat" | "fact" | "story" | "doc";
export type Cust = { id: number; at: number; promptW: number; outW: number; sharedW: number; rare: boolean; picky: boolean; kind: Kind };
export type CrowdSpec = {
  n: number; rate: number; seed: number;
  prompt: [number, number]; out: [number, number]; shared?: number;
  rare?: number; picky?: number; story?: number; fact?: number;
  doc?: { frac: number; words: [number, number] };
};
export function makeCrowd(s: CrowdSpec): Cust[] {
  const r = rng(s.seed), between = (a: [number, number]) => Math.round(a[0] + (a[1] - a[0]) * r());
  const out: Cust[] = []; let t = 0.2;
  for (let i = 0; i < s.n; i++) {
    t += -Math.log(1 - r() * 0.999) / s.rate;
    const isDoc = !!s.doc && r() < s.doc.frac;
    const k = r();
    const kind: Kind = isDoc ? "doc" : s.story && k < s.story ? "story" : s.fact && k < (s.story ?? 0) + s.fact ? "fact" : "chat";
    out.push({
      id: i, at: t, kind,
      promptW: isDoc ? between(s.doc!.words) : between(s.prompt), outW: between(s.out), sharedW: s.shared ?? 0,
      rare: r() < (s.rare ?? 0), picky: r() < (s.picky ?? 0)
    });
  }
  return out;
}

export type Rules = { patience: number; ttftMax: number; speedMin: number; pay: number };

/* ---------------- running requests ---------------- */
export type Phase = "queue" | "prefill" | "decode" | "done";
export type Req = {
  c: Cust; prompt: number; out: number; shared: number;
  gen: number; phase: Phase; seated: number; tFirst: number; tDone: number; res: number;
  happy?: boolean; reason?: string; cat?: string; waitedOut?: boolean;
};
export type StepInfo = { kind: "prefill" | "decode" | "idle"; time: number; mem: number; comp: number; attn: number; draft: number; batch: number };

/** quality of the sampling settings for the two kinds of question (Day 14) */
export function samplingVerdict(cfg: Cfg) {
  const fact = sampleDist(FRANCE, cfg.temp, 99, cfg.topP);
  const story = sampleDist(STORY, cfg.temp, 99, cfg.topP);
  return { factBad: fact.bad, storyBad: story.bad, storyEff: story.eff, fact, story };
}

export class Sim {
  t = 0; money = 0; rentRate: number;
  pending: Req[]; queue: Req[] = []; active: Req[] = []; finished: Req[] = [];
  last: StepInfo = { kind: "idle", time: 0, mem: 0, comp: 0, attn: 0, draft: 0, batch: 0 };
  busy = { prefill: 0, decode: 0 };
  prefixCached = false; seatSeq = 0; oomBlocked = 0; preempted = 0;
  readonly card: Card; readonly m: (typeof MODELS)[ModelId];
  readonly W: number; readonly fits: boolean; readonly kvCap: number; readonly kvb: number;
  readonly bw: number; readonly tf: number; readonly sampling: ReturnType<typeof samplingVerdict>;

  constructor(readonly cfg: Cfg, crowd: Cust[], readonly rules: Rules, readonly useSampling = false) {
    this.card = CARDS[cfg.card]; this.m = MODELS[cfg.model];
    this.bw = this.card.bw * (cfg.upgrade === "mem" ? 2 : 1) * 1e9;
    this.tf = this.card.tf * (cfg.upgrade === "math" ? 2 : 1) * 1e12;
    this.W = this.m.P * cfg.bits / 8;                                   // bytes of weights
    const perGpu = this.card.mem * 0.95 * 1e9;                           // 5% kept for the system
    this.fits = this.W / cfg.gpus <= perGpu;
    this.kvCap = Math.max(0, perGpu * cfg.gpus - this.W);
    this.kvb = 2 * this.m.layers * (cfg.gqa ? this.m.gqa : this.m.heads) * 128 * 2;
    this.rentRate = this.card.rent * cfg.gpus;
    this.sampling = samplingVerdict(cfg);
    const f = TOK_PER_WORD[cfg.split];
    this.pending = crowd.map(c => ({
      c, prompt: Math.round(c.promptW * f), out: Math.max(1, Math.round(c.outW * f)), shared: Math.round(c.sharedW * f),
      gen: 0, phase: "queue", seated: -1, tFirst: NaN, tDone: NaN, res: 0
    }));
  }

  get done() { return this.pending.length === 0 && this.queue.length === 0 && this.active.length === 0; }
  get kvUsed() { return this.active.reduce((a, r) => a + r.res, 0) + (this.cfg.prefix && this.prefixCached ? this.sharedBytes : 0); }
  get kvActual() { return this.active.reduce((a, r) => a + this.ownTokens(r, r.gen) * this.kvb, 0) + (this.cfg.prefix && this.prefixCached ? this.sharedBytes : 0); }
  get sharedBytes() { return (this.pending[0]?.shared ?? this.finished[0]?.shared ?? this.active[0]?.shared ?? this.queue[0]?.shared ?? 0) * this.kvb; }
  /** tokens this request keeps notes for itself (shared opening counted once elsewhere) */
  ownTokens(r: Req, gen: number) { return (this.cfg.prefix ? r.prompt - r.shared : r.prompt) + gen; }
  reserve(r: Req, gen: number) {
    if (!this.cfg.kv) return 0;
    const own = this.ownTokens(r, gen);
    return this.cfg.paged ? Math.ceil((own + 1) / BLOCK) * BLOCK * this.kvb : Math.max(MAX_LEN, own + r.out) * this.kvb;
  }

  private finish(r: Req, happy: boolean, reason: string, cat = reason) {
    r.phase = "done"; r.happy = happy; r.reason = reason; r.cat = cat; if (isNaN(r.tDone)) r.tDone = this.t;
    if (happy) this.money += this.rules.pay;
    this.finished.push(r);
  }
  private judge(r: Req) {
    const ttft = r.tFirst - r.c.at, words = r.c.outW, speed = words / Math.max(1e-6, r.tDone - r.tFirst);
    if (this.cfg.split === "words" && r.c.rare) return this.finish(r, false, "It didn't know one of my words");
    if (ttft > this.rules.ttftMax) return this.finish(r, false, `Waited ${ttft.toFixed(1)} s for the first word`, "Waited too long for the first word");
    if (speed < this.rules.speedMin) return this.finish(r, false, `Wrote only ${speed.toFixed(0)} words/s`, "Answers were written too slowly");
    if (this.cfg.bits === 4 && r.c.picky) return this.finish(r, false, "Noticed the answer got a bit worse");
    if (this.useSampling) {
      const s = this.sampling;
      if (r.c.kind === "fact" && s.factBad > 0.05) return this.finish(r, false, "It made up a wrong fact");
      if (r.c.kind === "story" && s.storyBad > 0.05) return this.finish(r, false, "Story turned into nonsense");
      if (r.c.kind === "story" && s.storyEff < 3) return this.finish(r, false, "Same boring story every time");
    }
    this.finish(r, true, ttft < 0.5 ? "Fast and helpful!" : "Good answer");
  }

  private arrivals() {
    while (this.pending.length && this.pending[0].c.at <= this.t) {
      const r = this.pending.shift()!;
      if (!this.fits) { r.tDone = this.t; this.finish(r, false, "Server is down: model doesn't fit"); continue; }
      this.queue.push(r);
    }
    // people give up if nothing has started for them
    for (const r of [...this.queue]) if (isNaN(r.tFirst) && this.t - r.c.at > this.rules.patience) {
      this.queue.splice(this.queue.indexOf(r), 1); r.waitedOut = true; this.finish(r, false, `Gave up after ${this.rules.patience} s in line`, "Gave up waiting in line");
    }
  }
  /** attention table size for a prompt when attention is NOT tiled (FlashAttention off) */
  attnTable(n: number) { return this.cfg.flash ? 0 : n * n * this.m.heads * 2 / this.cfg.gpus; }

  private admit() {
    if (!this.cfg.continuous && this.active.length > 0) return;
    while (this.queue.length && this.active.length < this.cfg.batch) {
      const r = this.queue[0];
      const need = this.reserve(r, r.gen);
      const free = this.kvCap - this.kvUsed;
      if (this.attnTable(r.prompt + r.gen) > this.kvCap) { this.queue.shift(); this.oomBlocked++; r.tDone = this.t; this.finish(r, false, "Document too long: out of memory"); continue; }
      if (need > free || this.attnTable(r.prompt + r.gen) > free - need) {
        if (this.active.length === 0 && need > this.kvCap) { this.queue.shift(); r.tDone = this.t; this.finish(r, false, "Out of memory"); continue; }
        break;
      }
      this.queue.shift(); r.res = need; r.phase = "prefill"; r.seated = this.seatSeq++; this.active.push(r);
    }
  }

  private tp() { return 1 + 0.04 * (this.cfg.gpus - 1); }

  /** one model pass; returns the time it took */
  private iterate(): number {
    const pre = this.active.filter(r => r.phase === "prefill");
    const g = this.cfg.gpus, wRead = this.W / g / this.bw;
    if (pre.length) {
      let N = 0, attn = 0;
      for (const r of pre) {
        const skip = this.cfg.prefix && this.prefixCached ? r.shared : 0;
        const n = r.prompt + r.gen - skip; N += n;
        if (!this.cfg.flash) attn += (r.prompt + r.gen) ** 2 * this.m.heads * this.m.layers * 2 * 2 / g / this.bw;
      }
      const comp = 2 * this.m.P * N / g / this.tf;
      const time = (Math.max(wRead, comp) + attn) * this.tp();
      this.last = { kind: "prefill", time, mem: wRead, comp, attn, draft: 0, batch: pre.length };
      this.t += time; this.busy.prefill += time; this.money -= this.rentRate * time;
      for (const r of pre) { r.phase = "decode"; if (isNaN(r.tFirst)) r.tFirst = this.t; r.gen += 1; }
      if (this.cfg.prefix && pre.some(r => r.shared > 0)) this.prefixCached = true;
      for (const r of pre) this.check(r);
      return time;
    }
    const dec = this.active;
    const k = this.cfg.spec ? this.cfg.specK : 0;
    let ctx = 0; for (const r of dec) ctx += r.prompt + r.gen;
    const kvRead = this.cfg.kv ? ctx * this.kvb / g / this.bw : 0;
    const mem = wRead + kvRead;
    const comp = (this.cfg.kv ? 2 * this.m.P * dec.length * (k + 1) : 2 * this.m.P * ctx) / g / this.tf;
    const draft = k * DRAFT_C * wRead;
    const time = (Math.max(mem, comp) + draft) * this.tp();
    const each = k ? (1 - ALPHA ** (k + 1)) / (1 - ALPHA) : 1;
    this.last = { kind: "decode", time, mem, comp, attn: 0, draft, batch: dec.length };
    this.t += time; this.busy.decode += time; this.money -= this.rentRate * time;
    for (const r of [...dec]) { r.gen = Math.min(r.out, r.gen + each); if (this.cfg.paged) r.res = this.reserve(r, r.gen); this.check(r); }
    // paged memory can run out mid-answer: send the newest seat back to the line
    while (this.cfg.paged && this.kvUsed > this.kvCap && this.active.length > 1) {
      const r = this.active.reduce((a, b) => (b.seated > a.seated ? b : a));
      this.active.splice(this.active.indexOf(r), 1); r.phase = "queue"; r.res = 0; this.queue.unshift(r); this.preempted++;
    }
    return time;
  }
  private check(r: Req) {
    if (r.gen >= r.out) { r.tDone = this.t; this.active.splice(this.active.indexOf(r), 1); this.judge(r); }
  }

  /** advance the simulation to time T (or until done); `budget` caps work per call */
  advance(T: number, budget = 20000) {
    let n = 0;
    while (this.t < T && !this.done && n++ < budget) {
      this.arrivals(); this.admit();
      if (this.active.length === 0) {
        if (this.pending.length === 0 && this.queue.length === 0) break;
        // idle: jump to the next arrival or the next give-up moment
        const next = Math.min(this.pending[0]?.c.at ?? Infinity, ...this.queue.map(r => r.c.at + this.rules.patience + 1e-6));
        this.last = { kind: "idle", time: 0, mem: 0, comp: 0, attn: 0, draft: 0, batch: 0 };
        const to = Math.min(T, next);
        this.money -= this.rentRate * (to - this.t); this.t = to;
        continue;
      }
      this.iterate();
    }
    if (this.done) this.arrivals();
  }
  runToEnd() { let guard = 0; while (!this.done && guard++ < 400) this.advance(this.t + 1e9, 50000); }

  /* ---------------- results ---------------- */
  stats() {
    const f = this.finished, happy = f.filter(r => r.happy).length;
    const started = f.filter(r => !isNaN(r.tFirst));
    const avg = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
    return {
      total: this.pending.length + this.queue.length + this.active.length + f.length,
      served: f.length, happy, sad: f.length - happy,
      happyPct: f.length ? happy / f.length : 0,
      ttft: avg(started.map(r => r.tFirst - r.c.at)),
      speed: avg(started.filter(r => !isNaN(r.tDone) && r.tDone > r.tFirst).map(r => r.c.outW / (r.tDone - r.tFirst))),
      profit: this.money, time: this.t
    };
  }
}
