/* Prologue: hover or tap words to see which earlier words each one attends to. */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useGame } from "../store";
import { Term } from "./Md";

const WORDS = ["The", "cat", "sat", "by", "the", "window", "because", "it", "wanted", "the", "sun"];
/** illustrative attention strengths from each word to earlier words (not from a real model) */
const ATTN: Record<number, Record<number, number>> = { 1: { 0: .9 }, 2: { 1: .8, 0: .2 }, 3: { 2: .7, 1: .3 }, 4: { 3: .6, 2: .2, 1: .2 }, 5: { 4: .5, 3: .4, 2: .1 }, 6: { 2: .5, 5: .3, 1: .2 },
  7: { 1: .7, 5: .2, 0: .1 }, 8: { 7: .6, 1: .3, 6: .1 }, 9: { 8: .7, 7: .3 }, 10: { 9: .4, 8: .4, 5: .2 } };

export function Prologue() {
  const { go, setState } = useGame();
  const [active, setActive] = useState<number | null>(null);
  const [seen, setSeen] = useState<Set<number>>(new Set());
  const [ended, setEnded] = useState(false);
  const [paths, setPaths] = useState<{ d: string; w: number }[]>([]);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const sent = useRef<HTMLDivElement>(null), btns = useRef<(HTMLButtonElement | null)[]>([]);

  const show = (i: number) => { setActive(i); setSeen(s => { const n = new Set(s); n.add(i); if (n.size >= 5 || (n.size >= 3 && n.has(7))) setEnded(true); return n; }); };
  // measure word positions and draw the arcs
  const layout = () => {
    if (active == null || !sent.current) return;
    const base = sent.current.getBoundingClientRect(), r = btns.current.map(b => b!.getBoundingClientRect());
    setBox({ w: base.width, h: base.height });
    setPaths(Object.entries(ATTN[active] || {}).map(([js, w]) => { const j = +js;
      const x1 = r[active].left - base.left + r[active].width / 2, y1 = r[active].top - base.top + 6, x2 = r[j].left - base.left + r[j].width / 2, y2 = r[j].top - base.top + 6;
      const lift = Math.min(60, 18 + Math.abs(x1 - x2) * 0.18) + (Math.abs(y1 - y2) > 5 ? 10 : 0), top = Math.min(y1, y2) - lift;
      return { d: `M${x1},${y1} C${x1},${top} ${x2},${top} ${x2},${y2}`, w }; }));
  };
  useLayoutEffect(layout, [active]);
  useEffect(() => { window.addEventListener("resize", layout); const t = setTimeout(() => setEnded(true), 25000); return () => { window.removeEventListener("resize", layout); clearTimeout(t); }; });

  const a = active == null ? null : ATTN[active] || {};
  const topJ = a ? Object.entries(a).sort((x, y) => y[1] - x[1])[0] : null;
  const note = active == null ? "Thicker line = more attention." : active === 0 ? "“The” is the first word: there is nothing earlier to look at."
    : active === 7 ? "“it” attends most strongly to “cat”: that is how the model resolves what “it” refers to."
    : `“${WORDS[active]}” looks most at “${WORDS[+topJ![0]]}”. Each word only looks backward, at words that came before it.`;
  const finish = () => { setState(s => ({ ...s, seenPrologue: true })); go({ name: "puzzle", id: "c1p1" }); };

  return <section className="max-w-[760px]">
    <div className="flex items-center justify-between"><div className="kicker">Prologue · Attention, the foundation</div><button className="btn btn-quiet btn-sm" onClick={finish}>Skip</button></div>
    <h2 className="mt-1 mb-3 text-[1.6rem] font-medium">How does a model know what “it” means?</h2>
    <p>Below is a sentence a language model is reading. Hover over or tap each word. The lines show which <b>earlier</b> words the model “looks at” while processing that word, and how strongly. Try “it”.</p>
    <div ref={sent} className="relative mt-10 mb-4 text-[clamp(1.3rem,4.5vw,2rem)] leading-[2.6] [word-spacing:.2em]">
      <svg className="pointer-events-none absolute inset-0 z-[1] h-full w-full overflow-visible" viewBox={`0 0 ${box.w || 1} ${box.h || 1}`}>
        {paths.map((p, i) => <path key={i} d={p.d} fill="none" className="s-flow" strokeWidth={1 + p.w * 7} strokeLinecap="round" opacity={0.35 + p.w * 0.6} />)}
      </svg>
      {WORDS.map((w, i) => <span key={i}><button ref={el => { btns.current[i] = el; }} onMouseEnter={() => show(i)} onFocus={() => show(i)} onClick={() => show(i)}
        className={`relative z-[2] inline-block min-h-11 cursor-pointer rounded-md px-1.5 leading-[44px] ${active === i ? "bg-flow-soft text-flow" : ""} ${seen.has(i) ? "underline decoration-rule underline-offset-[6px]" : ""}`}>{w}</button>{" "}</span>)}
    </div>
    <p className="min-h-[2.6em] font-sans text-[0.95rem] text-ink-3">{note}</p>
    <div className="simpl"><b>Simplified:</b> these attention strengths are illustrative, not measured from a real model. Real models run many attention heads in every one of dozens of layers, each with its own pattern.</div>
    {ended && <div className="card mt-4 p-5">
      <p>This mechanism is called <Term k="attention">attention</Term>: for each word, the model scores how relevant every earlier word is and blends their information by those scores. It comes from a 2017 paper, <Term k="paper">“Attention Is All You Need”</Term>, which introduced the <Term k="transformer">Transformer</Term>.</p>
      <p className="mt-3">If that paper designed the engine, inference engineering is the pit crew that makes the engine run fast and cheaply for millions of people. The pit crew doesn't redesign the engine. It runs the existing design efficiently.</p>
      <p className="mt-3"><b>This idea, from a 2017 paper, powers modern AI. Making it answer you quickly is a different problem. That problem is this game.</b></p>
      <button className="btn btn-primary mt-4" onClick={finish}>Begin chapter 1</button>
    </div>}
  </section>;
}
