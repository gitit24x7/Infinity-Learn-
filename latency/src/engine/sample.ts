/* =====================================================================
   SIMULATION ENGINE HELPERS
   Goal checking, default parameters and sampling of the control space
   (used by the optional "where your solution sits" chart and by tests).
   ===================================================================== */
import { CHAPTERS } from "../data/chapters";
import type { Chapter, Control, Metrics, Params, Puzzle, Scalar } from "../types";

export type PuzzleRef = Puzzle & { chapter: Chapter; idx: number };
/** every puzzle in play order, with a link back to its chapter */
export const ALL: PuzzleRef[] = CHAPTERS.flatMap(c => c.puzzles.map((p, idx) => Object.assign(p, { chapter: c, idx })));
export const findPuzzle = (id: string) => ALL.find(p => p.id === id);

export const opOK = (op: "<=" | ">=", a: number, b: number) => (op === "<=" ? a <= b + 1e-9 : a >= b - 1e-9);
export const passes = (pz: Puzzle, m: Metrics) => pz.goals.every(g => opOK(g.op, m[g.k], g.v));

export function defaults(pz: Puzzle): Params {
  const o: Params = {};
  pz.controls.forEach(c => { o[c.id] = c.type === "assign" ? Object.fromEntries(c.items.map(i => [i.id, null])) : c.value; });
  return o;
}

/** decimals in a slider step, so 0.05 steps don't drift to 0.15000000002 */
export const stepDecimals = (step: number) => (String(step).split(".")[1] || "").length;

export function controlValues(c: Control): Scalar[] {
  if (c.type === "range") { const out: number[] = [], d = stepDecimals(c.step); for (let v = c.min; v <= c.max + 1e-9; v += c.step) out.push(+v.toFixed(d)); return out; }
  if (c.type === "seg") return c.options.map(o => o[0]);
  return [];
}

/** up to `limit` parameter sets (random sample when the space is larger) */
export function sampleSpace(pz: Puzzle, limit = 700): Params[] {
  const c0 = pz.controls[0];
  if (c0.type === "assign") {
    const opts = [null, ...c0.bins.map(b => b.id)], n = c0.items.length, tot = Math.pow(opts.length, n), out: Params[] = [];
    for (let i = 0; i < tot; i++) {
      if (tot > limit && Math.random() > limit / tot) continue;
      let x = i; const pl: Record<string, string | null> = {};
      c0.items.forEach(it => { pl[it.id] = opts[x % opts.length]; x = Math.floor(x / opts.length); });
      if (c0.bins.some(b => b.slots && Object.values(pl).filter(v => v === b.id).length > b.slots)) continue;
      out.push({ [c0.id]: pl });
    }
    return out;
  }
  const vals = pz.controls.map(controlValues), tot = vals.reduce((a, v) => a * v.length, 1), out: Params[] = [];
  for (let i = 0; i < Math.min(tot, limit); i++) {
    let x = tot > limit ? Math.floor(Math.random() * tot) : i; const o: Params = {};
    pz.controls.forEach((c, k) => { o[c.id] = vals[k][x % vals[k].length]; x = Math.floor(x / vals[k].length); });
    out.push(o);
  }
  return out;
}
