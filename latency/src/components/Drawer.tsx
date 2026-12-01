/* =====================================================================
   DRAWER — Explain this (recursive glossary), Field notebook, Stack map,
   Scratchpad and Save code. Opens from the right; Escape closes it.
   ===================================================================== */
import { useEffect, useRef, useState } from "react";
import { CHAPTERS } from "../data/chapters";
import { FORMULAS, evalExpr } from "../data/formulas";
import { GLOSSARY } from "../data/glossary";
import { ALL } from "../engine/sample";
import { initialState, useGame, type GameState } from "../store";
import { Md } from "./Md";

export function Drawer() {
  const { drawer, closeDrawer, setTrail } = useGame();
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === "Escape") closeDrawer(); }; document.addEventListener("keydown", k); return () => document.removeEventListener("keydown", k); }, [closeDrawer]);
  useEffect(() => { if (drawer) closeRef.current?.focus(); }, [drawer?.kind]);
  const title = drawer ? { term: "Explain this", notebook: "Field notebook", map: "Map of the inference stack", calc: "Scratchpad", save: "Save code" }[drawer.kind] : "";
  return <>
    {drawer && <div className="fixed inset-0 z-40 bg-black/20" onClick={closeDrawer} />}
    <aside aria-hidden={!drawer} className={`fixed inset-y-0 right-0 z-50 flex w-[min(460px,100vw)] flex-col border-l border-rule bg-card transition-transform duration-200 ${drawer ? "translate-x-0" : "translate-x-[105%]"}`}>
      <header className="flex items-center gap-2 border-b border-rule-2 px-3 py-2">
        {drawer?.kind === "term" && drawer.trail.length > 1 && <button className="btn btn-quiet btn-sm" aria-label="Back" onClick={() => setTrail(drawer.trail.slice(0, -1))}>←</button>}
        <h3 className="m-0 flex-1 text-[1.05rem] font-medium">{title}</h3>
        <button ref={closeRef} className="btn btn-quiet btn-sm" onClick={closeDrawer}>Close</button>
      </header>
      <div className="flex-1 overflow-auto px-4 pt-3.5 pb-10" id="drawerBody">
        {drawer?.kind === "term" && <TermView trail={drawer.trail} />}
        {drawer?.kind === "notebook" && <Notebook />}
        {drawer?.kind === "map" && <StackMap />}
        {drawer?.kind === "calc" && <Calc />}
        {drawer?.kind === "save" && <Save />}
      </div>
    </aside>
  </>;
}

/* ---- Explain this: one plain sentence, then "Go deeper" links that nest ---- */
function TermView({ trail }: { trail: string[] }) {
  const { setTrail } = useGame();
  const g = GLOSSARY[trail[trail.length - 1]]; if (!g) return null;
  return <div>
    {trail.length > 1 && <div className="mb-2.5 flex flex-wrap items-center gap-1 font-sans text-[0.8rem] text-ink-3">
      {trail.map((k, i) => <span key={i}>{i > 0 && "› "}<button className="min-h-8 cursor-pointer p-1 text-flow" onClick={() => setTrail(trail.slice(0, i + 1))}>{GLOSSARY[k].t}</button></span>)}</div>}
    <div className="font-mono text-[0.72rem] text-ink-3">depth {trail.length}</div>
    <h3 className="mt-1 mb-2 text-lg font-medium">{g.t}</h3>
    <p><Md s={g.d} /></p>{g.x && <p className="mt-2 text-ink-3"><Md s={g.x} /></p>}
    {g.go.length ? <><div className="kicker mt-4">Go deeper</div><div className="mt-2 grid gap-1.5">
      {g.go.map(k => <button key={k} className="btn justify-start text-left" data-deeper={k} onClick={() => { setTrail([...trail, k]); document.getElementById("drawerBody")?.scrollTo(0, 0); }}>{GLOSSARY[k].t} →</button>)}</div></>
      : <p className="simpl">This is a fundamental: there's nothing simpler underneath it in this game.</p>}
  </div>;
}

/* ---- Field notebook: permanent entry 1, then the player's own discoveries ---- */
const FOUNDATION = {
  title: "The Foundation: “Attention Is All You Need” (2017)",
  body: "In 2017, Vaswani and seven co-authors at Google published the paper that introduced the [[transformer|Transformer]]. Earlier language models read text one word after another, which made them slow to train. The Transformer instead relies on [[attention|attention]]: every token produces a query, a key and a value; each token's query is compared with the keys of the tokens it may look at, and their values are blended by how well they match. The paper also ran several attention calculations side by side, [[mha|multi-head attention]], and stacked many such layers. Every large language model in this game is built on this design. Inference engineering doesn't change it; it runs it efficiently.",
  links: [["c1", "Answers come out one token at a time because each new token runs the whole stack of attention layers again."], ["c2", "The weights of those layers are what must fit in memory."],
    ["c3", "Reading prompts runs attention over all tokens in parallel (prefill); writing answers runs it once per token (decode)."], ["c4", "The KV cache stores attention's keys and values so they aren't recomputed."],
    ["c5", "Batching shares each read of the layers' weights among many users."], ["c6", "Paged memory stores attention's keys and values in blocks."],
    ["c7", "Quantization shrinks the layers' weights."], ["c8", "GQA and MQA modify the paper's multi-head attention to share keys and values."],
    ["c9", "Prefix caching reuses attention's keys and values across requests."], ["c10", "Speculative decoding lets the model check several tokens in one pass through its layers."],
    ["c11", "FlashAttention computes the paper's attention math with far less data movement."], ["c12", "Parallelism splits the layers across GPUs."], ["c13", "Sampling turns the final layer's scores into a choice of token."]] as [string, string][]
};
const chapterDone = (s: GameState, id: string) => CHAPTERS.find(c => c.id === id)!.puzzles.every(p => s.solved[p.id]);
const chapterStarted = (s: GameState, id: string) => CHAPTERS.find(c => c.id === id)!.puzzles.some(p => s.solved[p.id]);

function Notebook() {
  const { state } = useGame();
  const entries = ALL.filter(p => state.notes[p.id]);
  return <div>
    <div className="border-b border-rule-2 py-3"><div className="kicker">Entry 1 · permanent</div><h4 className="mt-0.5 mb-1.5 text-[1.05rem] font-medium">{FOUNDATION.title}</h4><p><Md s={FOUNDATION.body} /></p>
      <ul className="mt-2 list-disc pl-5 text-[0.92rem]">{FOUNDATION.links.map(([id, t]) => { const C = CHAPTERS.find(x => x.id === id)!;
        return <li key={id}><b>Ch {C.n} {C.title}{chapterDone(state, id) ? " ✓" : ""}:</b> {t}</li>; })}</ul></div>
    {entries.length ? entries.map((p, i) => <div key={p.id} className="border-b border-rule-2 py-3">
      <div className="kicker">Entry {i + 2} · {p.chapter.id === "fin" ? "Finale" : `Ch ${p.chapter.n}`}</div><h4 className="mt-0.5 mb-1 text-[1.05rem] font-medium">{p.reveal.name}</h4>
      <p className="font-sans text-sm text-ink-3">Puzzle: {p.title}</p><p className="my-1">Your solution: {state.notes[p.id].mine}.</p><div className="formula text-[0.8rem]">{state.notes[p.id].formula}</div></div>)
      : <p className="mt-3 text-ink-3">Your own discoveries will appear here as you solve puzzles: the concept, your solution, its real name and the formula with your numbers.</p>}
  </div>;
}

/* ---- Stack map: the Transformer at the centre, techniques around the part they speed up ---- */
const MAP_POS: Record<string, number> = { c1: -112, c3: -84, c10: -56, c13: -24, c4: 10, c6: 38, c8: 66, c9: 94, c11: 122, c5: 154, c2: 190, c7: 218, c12: 246 };
const MAP_NOTE: Record<string, string> = { c1: "the generation loop: one token per pass", c2: "the weights that must fit", c3: "the two phases of the loop", c4: "attention's keys and values, cached", c5: "the scheduler: who shares each step",
  c6: "where the KV cache lives in memory", c7: "the weights, in fewer bits", c8: "attention heads sharing keys and values", c9: "attention cache reused across requests", c10: "the loop, checking guesses in one pass",
  c11: "the attention computation itself", c12: "the layers, split across GPUs", c13: "the output: scores into a choice" };
function StackMap() {
  const { state, go, closeDrawer } = useGame();
  const cx = 230, cy = 215, rx = 170, ry = 165, fd = chapterDone(state, "fin");
  const open = (id: string) => { const c = CHAPTERS.find(x => x.id === id)!; closeDrawer(); go({ name: "puzzle", id: (c.puzzles.find(p => !state.solved[p.id]) || c.puzzles[0]).id }); };
  return <div>
    <p className="font-sans text-[0.88rem] text-ink-3">At the centre: the Transformer and its attention, unchanged. Around it, each technique sits next to the part of the system it speeds up. Chapters light up as you complete them; tap one to go there.</p>
    <svg viewBox="0 0 460 430" className="h-auto w-full">
      {[70, 56, 42].map(r => <circle key={r} cx={cx} cy={cy} r={r} fill="none" className="s-faint" />)}
      {CHAPTERS.filter(c => c.id !== "fin").map(c => { const a = MAP_POS[c.id] * Math.PI / 180, x = cx + rx * Math.cos(a), y = cy + ry * Math.sin(a), done = chapterDone(state, c.id), st = chapterStarted(state, c.id), co = Math.cos(a);
        return <g key={c.id} className="cursor-pointer" data-inspect={`Ch ${c.n} ${c.title}: ${MAP_NOTE[c.id]}`} onClick={() => open(c.id)}>
          <line x1={cx + 70 * co} y1={cy + 70 * Math.sin(a)} x2={x} y2={y} className={done ? "s-flow" : "s-faint"} strokeWidth={done ? 2 : 1} />
          <circle cx={x} cy={y} r={21} className={done ? "f-flow" : st ? "f-flowsoft s-flow" : "f-card s-faint"} strokeWidth={1.5} />
          <text x={x} y={y + 4} textAnchor="middle" fontSize={12} className={done ? "t-paper" : "t-ink"}>{c.n}</text>
          <text x={x + (co > 0.2 ? 26 : co < -0.2 ? -26 : 0)} y={y + (Math.abs(co) <= 0.2 ? (Math.sin(a) > 0 ? 36 : -28) : 4)} textAnchor={co > 0.2 ? "start" : co < -0.2 ? "end" : "middle"} fontSize={11} className="t-ink">{c.title}</text>
        </g>; })}
      <circle cx={cx} cy={cy} r={56} className={`${fd ? "f-flow" : "f-card"} s-ink`} strokeWidth={1.5} />
      <text x={cx} y={cy - 4} textAnchor="middle" fontSize={13} className={fd ? "t-paper" : "t-ink"}>Transformer</text>
      <text x={cx} y={cy + 13} textAnchor="middle" fontSize={11} className={fd ? "t-paper" : "t-muted"}>attention · 2017</text>
    </svg>
    <ul className="pl-1 font-sans text-[0.85rem]">{CHAPTERS.filter(c => c.id !== "fin").map(c => <li key={c.id}>{chapterDone(state, c.id) ? "●" : chapterStarted(state, c.id) ? "◐" : "○"} Ch {c.n} {c.title}: {MAP_NOTE[c.id]}</li>)}
      <li>{fd ? "●" : "○"} Finale: the whole stack at once</li></ul>
  </div>;
}

/* ---- Scratchpad: the game's formulas with step-by-step working, plus free arithmetic ---- */
function Calc() {
  const [fid, setFid] = useState(FORMULAS[0].id);
  const F = FORMULAS.find(x => x.id === fid)!;
  const [vals, setVals] = useState<Record<string, Record<string, string>>>({});
  const cur = vals[fid] ?? Object.fromEntries(F.ins.map(([k, , v]) => [k, String(v)]));
  const [expr, setExpr] = useState("");
  let steps: string; try { steps = F.run(Object.fromEntries(Object.entries(cur).map(([k, v]) => [k, parseFloat(v) || 0]))).join("\n"); } catch { steps = "Check the inputs."; }
  let exprOut = "—"; if (expr.trim()) { try { exprOut = `${expr.trim()}\n= ${+evalExpr(expr).toPrecision(10)}`; } catch (e) { exprOut = "Not yet a complete expression: " + (e as Error).message; } }
  const field = "min-h-10 rounded-md border border-rule bg-paper px-2 py-1 font-mono";
  return <div>
    <p className="font-sans text-[0.88rem] text-ink-3">Pick one of the game's formulas, enter numbers, and see each step of the working.</p>
    <select id="fSel" className={`${field} mt-2 w-full`} value={fid} onChange={e => setFid(e.target.value)}>{FORMULAS.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}</select>
    <div className="mt-2.5">{F.ins.map(([k, l]) => <label key={k} className="my-1.5 grid grid-cols-[1fr_130px] items-center gap-1.5 font-sans text-[0.88rem]"><span>{l}</span>
      <input type="number" step="any" className={field} value={cur[k]} onChange={e => setVals(v => ({ ...v, [fid]: { ...cur, [k]: e.target.value } }))} /></label>)}</div>
    <div className="formula mt-2 text-[0.84rem]">{steps}</div>
    <h3 className="mt-5 mb-1 text-lg font-medium">Free arithmetic</h3>
    <p className="font-sans text-[0.85rem] text-ink-3">Numbers with + − × ÷ ^ and brackets, e.g. <span className="font-mono">(80 - 14 - 1) / 1.05</span></p>
    <input id="expr" className={`${field} mt-1.5 w-full`} placeholder="type an expression" autoComplete="off" value={expr} onChange={e => setExpr(e.target.value)} />
    <div id="exprOut" className="formula mt-2 text-[0.84rem]">{exprOut}</div>
  </div>;
}

/* ---- Save code: progress lives only in this page; export / import it ---- */
function Save() {
  const { state, setState, go, closeDrawer } = useGame();
  const code = btoa(unescape(encodeURIComponent(JSON.stringify({ v: 1, s: state }))));
  const [input, setInput] = useState(""), [msg, setMsg] = useState(""), [copied, setCopied] = useState("Copy");
  const load = () => {
    try {
      const d = JSON.parse(decodeURIComponent(escape(atob(input.trim()))));
      if (!d || d.v !== 1 || typeof d.s !== "object") throw new Error();
      const n: GameState = { ...initialState(), ...d.s };
      n.solved = Object.fromEntries(Object.entries(n.solved || {}).filter(([k]) => ALL.some(p => p.id === k)));
      setState(() => n); setMsg("Loaded."); setTimeout(() => { closeDrawer(); go({ name: "home" }); }, 400);
    } catch { setMsg("That code couldn't be read."); }
  };
  const ta = "min-h-[90px] w-full rounded-md border border-rule bg-paper p-2 font-mono text-[0.78rem]";
  return <div>
    <p>Your progress lives only in this page. Copy this code to keep it; paste it back later (even on another device) to continue.</p>
    <textarea id="saveOut" readOnly className={`${ta} mt-2`} value={code} />
    <button className="btn mt-1" onClick={async () => { try { await navigator.clipboard.writeText(code); setCopied("Copied"); } catch { setCopied("Select the text and copy it"); } }}>{copied}</button>
    <h3 className="mt-5 mb-1 text-lg font-medium">Load a save code</h3>
    <textarea id="saveIn" className={ta} placeholder="paste a save code here" value={input} onChange={e => setInput(e.target.value)} />
    <div className="mt-1 flex items-center gap-2"><button id="loadBtn" className="btn btn-primary" onClick={load}>Load</button><span className="font-sans text-ink-3">{msg}</span></div>
  </div>;
}
