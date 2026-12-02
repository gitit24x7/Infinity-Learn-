/* The live "What's slowing us down?" line. It reads the simulator's
   state and names the bottleneck in one plain sentence. */
import type { Sim } from "./sim";

export type Diagnosis = { icon: string; text: string; bad: boolean };
const gb = (b: number) => (b / 1e9).toFixed(b < 1e10 ? 1 : 0) + " GB";

export function diagnose(s: Sim, sampling: boolean): Diagnosis {
  const c = s.cfg;
  if (!s.fits) return { icon: "💥", bad: true, text: `The model needs ${gb(s.W)} for its weights, but the GPU${c.gpus > 1 ? "s hold" : " holds"} only ${gb(s.card.mem * 0.95e9 * c.gpus)}. It can't even start.` };
  if (s.oomBlocked > 0 && !c.flash) return { icon: "📄", bad: true, text: "Long documents need a giant attention table (tokens × tokens) in memory. It doesn't fit." };
  if (c.split === "words" && s.finished.some(r => r.c.rare && !r.happy)) return { icon: "❓", bad: true, text: "Whole-word cutting fails on rare words: the model has never seen them." };
  if (c.split === "letters") return { icon: "🐢", bad: true, text: "Letter by letter, every word needs about 5 passes of the model. Answers crawl." };
  if (sampling) {
    const v = s.sampling;
    if (v.factBad > 0.05) return { icon: "🎲", bad: true, text: `Silly words still get picked ${(v.factBad * 100).toFixed(0)}% of the time on fact questions.` };
    if (v.storyEff < 3) return { icon: "😴", bad: true, text: `Stories only ever choose from about ${v.storyEff.toFixed(1)} words. Too predictable.` };
    return { icon: "✅", bad: false, text: `Facts stay correct and stories pick from about ${v.storyEff.toFixed(0)} good words.` };
  }
  const waiting = s.queue.length, seats = s.active.length;
  const kvFull = c.kv && waiting > 0 && s.kvCap - s.kvUsed < s.reserve(s.queue[0], s.queue[0].gen);
  const waste = c.kv ? s.kvUsed - s.kvActual : 0;
  if (waiting > 2 && kvFull) {
    if (!c.paged && waste > s.kvUsed * 0.3) return { icon: "🧱", bad: true, text: `Memory is "full", but ${gb(waste)} of it is reserved and empty. Seats can't be filled.` };
    return { icon: "📒", bad: true, text: `Customers' notes (KV cache) fill all ${gb(s.kvCap)} of free memory. No room for more seats.` };
  }
  if (waiting > 2 && !c.continuous && seats > 0) return { icon: "⏳", bad: true, text: "New customers wait for the slowest answer in the current group to finish." };
  if (waiting > 2 && seats >= c.batch) return { icon: "🚏", bad: true, text: `All ${c.batch} seat${c.batch > 1 ? "s are" : " is"} taken and ${waiting} people are waiting. Each pass could carry more.` };
  const busy = s.busy.prefill + s.busy.decode;
  if (busy > 0 && s.busy.prefill / busy > 0.45 && seats > 0) return { icon: "📖", bad: true, text: `${Math.round(s.busy.prefill / busy * 100)}% of GPU time goes into reading prompts, which stalls everyone's writing.` };
  const L = s.last;
  if (L.kind === "decode" && !c.kv) return { icon: "🔁", bad: true, text: "Every new word redoes the math for the whole conversation so far." };
  if (L.kind === "decode") {
    if (L.comp > L.mem) return { icon: "🧮", bad: false, text: "The chip's math is the limit now: it's doing useful work every pass." };
    return { icon: "🚚", bad: false, text: `Each pass reads ${gb(s.W / c.gpus)} of weights${c.gpus > 1 ? " per GPU" : ""} for just ${L.batch} customer${L.batch === 1 ? "" : "s"}${c.spec ? ", but the guesser lets it write several tokens per pass" : ""}. Memory speed is the limit.` };
  }
  if (L.kind === "prefill") return { icon: "📖", bad: false, text: "Reading new prompts: one big burst of math." };
  return { icon: "☕", bad: false, text: "Waiting for customers." };
}
