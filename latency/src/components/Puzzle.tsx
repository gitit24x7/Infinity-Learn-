/* =====================================================================
   PUZZLE SCREEN — the loop for every puzzle:
   situation → predict → experiment (controls + live simulation with
   pause/step/speed) → goals → reveal → reflect → optional chart.
   ===================================================================== */
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent as RPointerEvent, type ReactNode } from "react";
import { SFX, reduceMotion } from "../engine/audio";
import { ALL, defaults, findPuzzle, opOK, passes, stepDecimals } from "../engine/sample";
import { useGame } from "../store";
import type { AssignControl, MCQ, Params, Placement } from "../types";
import { DistChart } from "../viz/DistChart";
import { VizView } from "../viz/Renderers";
import { flash } from "./Tip";
import { Md } from "./Md";

type Mode = null | "run" | "why";
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));

export function PuzzleScreen({ id }: { id: string }) {
  const pz = findPuzzle(id)!, ch = pz.chapter;
  const { state, setState, go, openDrawer } = useGame();
  const solvedBefore = state.solved[id];

  const [params, setParams] = useState<Params>(() => solvedBefore ? clone(solvedBefore.params) : defaults(pz));
  const res = useMemo(() => pz.sim(params), [pz, params]);
  const [phase, setPhase] = useState<"predict" | "play">(state.predictions[id] != null ? "play" : "predict");
  const [t, setT] = useState(() => (solvedBefore && state.predictions[id] != null ? res.T : 0));
  const [done, setDone] = useState(() => !!solvedBefore && state.predictions[id] != null);
  const [revealed, setRevealed] = useState(() => !!solvedBefore && state.predictions[id] != null);
  const [mode, setMode] = useState<Mode>(null);
  const [speed, setSpeed] = useState(1);
  const [why, setWhy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [hints, setHints] = useState(0);
  const [showChart, setShowChart] = useState(false);
  const revealRef = useRef<HTMLDivElement>(null);

  // keep latest values for the animation loop
  const live = useRef({ t, res, params, speed }); live.current = { t, res, params, speed };

  /** a valid or invalid run has reached its last frame */
  const finish = () => {
    const { res: r, params: p } = live.current;
    setDone(true); setMode(null); setT(r.T);
    if (passes(pz, r.m)) {
      const first = !state.solved[id];
      setState(s => ({ ...s, solved: { ...s.solved, [id]: { params: clone(p), m: r.m } }, notes: { ...s.notes, [id]: { mine: pz.mine(p, r.m), formula: pz.reveal.formula(p, r.m) } } }));
      SFX.solve(); setFailed(false); setRevealed(true);
      if (first) setTimeout(() => revealRef.current?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" }), 250);
    } else setFailed(true);
  };

  // animation loop: frames advance so a full run lasts ~2.6 s at 1× (1.6 s for the why-replay)
  useEffect(() => {
    if (!mode) return;
    let raf = 0, last = performance.now();
    const loop = (ts: number) => {
      const { t: t0, res: r, speed: sp } = live.current, dt = Math.min(0.1, (ts - last) / 1000); last = ts;
      const nt = Math.min(r.T, t0 + dt * (mode === "why" ? 1 : sp) * r.T / (mode === "why" ? 1.6 : 2.6));
      if (Math.floor(nt) > Math.floor(t0) && mode === "run") SFX.click();
      live.current.t = nt; setT(nt);
      if (nt >= r.T) { if (mode === "run") finish(); else { setMode(null); setDone(true); } return; }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  /* ---- player actions ---- */
  const change = (p: Params) => { setMode(null); setParams(p); setT(0); setDone(false); setWhy(false); setFailed(false); };
  const run = () => {
    if (mode) { setMode(null); return; }
    if (done) { live.current.t = 0; setT(0); setDone(false); setWhy(false); setFailed(false); }
    if (reduceMotion) { live.current.t = res.T; finish(); return; }
    setMode("run");
  };
  const step = () => {
    setMode(null); let base = done ? 0 : t; if (done) { setDone(false); setFailed(false); setWhy(false); }
    const nt = Math.min(res.T, Math.floor(base) + 1); live.current.t = nt; setT(nt); SFX.click(); if (nt >= res.T) finish();
  };
  const replay = () => { live.current.t = 0; setT(0); setDone(false); setFailed(false); setWhy(false); if (reduceMotion) finish(); else setMode("run"); };
  const explainFailure = () => { setWhy(true); if (!reduceMotion) { live.current.t = 0; setT(0); setMode("why"); } };

  // test hook: lets automated checks set controls directly (harmless for players)
  useEffect(() => { (window as unknown as Record<string, unknown>).__setParams = change; });

  const f = phase === "predict" ? 0.0001 : Math.max(0.0001, res.T ? t / res.T : 1);
  const badKeys = new Set(done ? pz.goals.filter(g => !opOK(g.op, res.m[g.k], g.v)).map(g => g.k) : []);
  const isLast = pz.idx === ch.puzzles.length - 1, nextP = ALL[ALL.indexOf(pz) + 1];

  return <section>
    <div className="flex flex-wrap items-center gap-1.5 font-sans text-[0.82rem] text-ink-3">
      <button className="btn btn-quiet btn-sm" onClick={() => go({ name: "home" })}>← Chapters</button>
      <span>{ch.id === "fin" ? "Finale" : `Chapter ${ch.n}`} · {ch.title}</span><span>· Puzzle {pz.idx + 1} of {ch.puzzles.length}</span>{state.solved[id] && <span>· solved</span>}
    </div>
    <h2 className="mt-1 mb-3 text-[1.6rem] font-medium">{pz.title}</h2>

    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-[18px] lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <div>
        <p className="text-[1.08rem]"><Md s={pz.situation} /></p>
        <Predict q={pz.predict} pick={state.predictions[id]} canChange={phase === "predict"}
          onPick={i => setState(s => ({ ...s, predictions: { ...s.predictions, [id]: i } }))}
          onStart={phase === "predict" ? () => setPhase("play") : undefined} />
        {phase === "play" && <>
          <div className="card">
            <div className="kicker">Goal</div>
            <ul className="mt-1 font-sans text-[0.9rem]">
              {pz.goals.map((g, i) => { const ok = done && opOK(g.op, res.m[g.k], g.v);
                return <li key={i} className="flex items-baseline gap-2 border-b border-dashed border-rule-2 py-1 last:border-0">
                  <span className={`w-[1.2em] flex-none font-mono ${!done ? "text-ink-3" : ok ? "text-ok" : "text-pile"}`}>{!done ? "○" : ok ? "✓" : "✗"}</span>
                  <span><Md s={g.l} /></span><span className="ml-auto font-mono text-[0.82rem] text-ink-2">{done ? g.f(res.m[g.k]) : ""}</span></li>; })}
            </ul>
          </div>
          <div className="card mt-3">
            <div className="kicker">Your controls</div>
            {pz.controls.map(c => {
              if (c.type === "range") return <div key={c.id} className="my-3">
                <label htmlFor={"c_" + c.id} className="mb-1 flex justify-between gap-2 font-sans text-[0.9rem]"><span><Md s={c.label} /></span><span className="font-mono text-flow">{c.fmt ? c.fmt(params[c.id]) : params[c.id]}</span></label>
                <input id={"c_" + c.id} type="range" className="h-11 w-full" min={c.min} max={c.max} step={c.step} value={params[c.id]}
                  onChange={e => change({ ...params, [c.id]: +(+e.target.value).toFixed(stepDecimals(c.step)) })} /></div>;
              if (c.type === "seg") return <div key={c.id} className="my-3"><div className="mb-1.5 font-sans text-[0.9rem]"><Md s={c.label} /></div>
                <div className="flex flex-wrap gap-1.5" role="group">{c.options.map(([val, label], i) => { const on = String(val) === String(params[c.id]);
                  return <button key={i} aria-pressed={on} onClick={() => change({ ...params, [c.id]: val })}
                    className={`min-h-11 cursor-pointer rounded-lg border px-3 py-1.5 font-sans text-[0.88rem] ${on ? "border-ink bg-ink text-paper" : "border-rule bg-paper"}`}>{label}</button>; })}</div></div>;
              return <AssignField key={c.id} c={c} value={params[c.id]} onChange={v => change({ ...params, [c.id]: v })} />;
            })}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button className="btn" disabled={hints >= 3} onClick={() => setHints(h => Math.min(3, h + 1))}>{hints === 0 ? "Hint" : hints < 3 ? "Another hint" : "All hints shown"}</button>
            <button className="btn btn-quiet" onClick={() => openDrawer("calc")}>Scratchpad</button>
            <button className="btn btn-quiet" title="Put every control back where it started" onClick={() => change(defaults(pz))}>Reset controls</button>
          </div>
          {pz.hints.slice(0, hints).map((h, i) => <div key={i} className="mt-2 rounded-r-lg border-l-[3px] border-flow bg-flow-soft px-3 py-2 text-[0.95rem]">
            <b className="block font-sans text-[0.78rem] uppercase tracking-wider text-ink-2">{["A question", "A direction", "Nearly there"][i]}</b><Md s={h} /></div>)}
        </>}
      </div>

      <div>
        <div className={`card viz p-2 ${why ? "whymode" : ""}`}><VizView v={res.viz} f={f} /></div>
        {phase === "play" && <>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <button className="btn btn-primary" onClick={run}>{mode === "run" ? "Pause" : done ? "Run again" : t > 0 ? "Resume" : "Run"}</button>
            <button className="btn" title="Advance one step" onClick={step}>Step</button>
            <button className="btn" title="Playback speed" onClick={() => setSpeed(s => (s === 1 ? 2 : s === 2 ? 4 : s === 4 ? 0.5 : 1))}>{speed}×</button>
            <button className="btn btn-quiet" title="Back to the start" onClick={replay}>⟲ Replay</button>
            <span className="ml-auto font-mono text-[0.82rem] text-ink-3">{done ? "finished" : t > 0 ? `step ${Math.floor(t)} of ${res.T}` : "ready: press Run, or Step through it"}</span>
          </div>
          <div className="mt-2.5 grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-2">
            {pz.metrics.map(x => { const body = <><div className="font-sans text-[0.75rem] text-ink-3">{x.l}{x.term ? " ⓘ" : ""}</div><div className="font-mono text-[1.05rem]">{done || t > 0 ? x.f(res.m[x.k]) : "—"}</div></>;
              const cls = `min-h-11 rounded-lg border bg-card px-2.5 py-2 text-left ${badKeys.has(x.k) ? "border-pile" : "border-rule-2"}`;
              return x.term ? <MetricButton key={x.k} term={x.term} className={cls}>{body}</MetricButton> : <div key={x.k} className={cls}>{body}</div>; })}
          </div>
          {failed && !why && <button className="btn mt-2.5" onClick={explainFailure}>Why didn't that work?</button>}
          {failed && why && <div className="mt-2.5 rounded-r-lg border-l-[3px] border-pile bg-pile-soft px-3 py-2.5 text-[0.95rem]">
            <b className="font-sans text-[0.8rem] tracking-wider">BOTTLENECK</b><br /><Md s={pz.why(res.m, params)} /></div>}
        </>}
      </div>
    </div>

    {revealed && state.solved[id] && <div ref={revealRef} className="mt-7 border-t-2 border-ink pt-3.5">
      <div className="kicker">Solved · what you just did has a name</div>
      <div className="mt-0.5 mb-1 text-[1.9rem]">{pz.reveal.name}</div>
      {pz.reveal.cite && <div className="font-sans text-[0.85rem] text-ink-3">{pz.reveal.cite}</div>}
      <div className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-[18px] md:grid-cols-2">
        <div><p><Md s={pz.reveal.body} /></p><div className="simpl"><b>Simplified:</b> <Md s={pz.reveal.simpl} /></div></div>
        <div><div className="kicker">The formula, with your numbers</div><div className="formula mt-1">{pz.reveal.formula(state.solved[id].params, state.solved[id].m)}</div>
          <p className="mt-2 font-sans text-[0.85rem] text-ink-3">Your solution: {pz.mine(state.solved[id].params, state.solved[id].m)}. Saved to your <button className="term" onClick={() => openDrawer("notebook")}>field notebook</button>.</p></div>
      </div>
      <Reflect q={pz.reflect} pick={state.predictions["r_" + id]} onPick={i => setState(s => ({ ...s, predictions: { ...s.predictions, ["r_" + id]: i } }))} />
      {pz.chart && (showChart ? <DistChart pz={pz} mine={state.solved[id].m} /> : <button className="btn btn-quiet" onClick={() => setShowChart(true)}>Show where my solution sits among others (optional)</button>)}
      <div className="mt-3.5 flex flex-wrap gap-2">
        <button className="btn btn-primary" onClick={() => isLast ? go({ name: "chapterEnd", id: ch.id }) : go({ name: "puzzle", id: nextP.id })}>{isLast ? "Finish chapter" : "Next puzzle"}</button>
        <button className="btn btn-quiet" onClick={() => openDrawer("map")}>See it on the stack map</button>
      </div>
    </div>}
  </section>;
}

function MetricButton({ term, className, children }: { term: string; className: string; children: ReactNode }) {
  const { openTerm } = useGame();
  return <button className={`${className} cursor-help`} title="Explain this" data-term={term} onClick={() => openTerm(term)}>{children}</button>;
}

/* ---- predict and reflect panels (multiple choice, no penalty) ---- */
function Choices({ q, pick, onPick }: { q: MCQ; pick?: number; onPick: (i: number) => void }) {
  return <div className="mt-2.5 grid gap-2">{q.o.map((o, i) =>
    <button key={i} className={`choice ${pick === i ? "border-ink" : ""} ${pick != null && i === q.a ? "!border-ok" : ""}`} onClick={() => onPick(i)}><Md s={o} /></button>)}</div>;
}
function Predict({ q, pick, onPick, onStart, canChange }: { q: MCQ; pick?: number; onPick: (i: number) => void; onStart?: () => void; canChange: boolean }) {
  return <div className={`card my-3.5 p-[18px] ${!canChange ? "opacity-75" : ""}`}>
    <div className="kicker">Before you touch anything · predict</div><p className="mt-1.5"><Md s={q.q} /></p>
    <Choices q={q} pick={pick} onPick={i => canChange && onPick(i)} />
    {pick != null ? <p className="mt-2.5 text-[0.95rem] text-ink-2">{pick === q.a ? "That's right. " : "Not quite, and that's fine: predictions are just for thinking. "}<Md s={q.why} /></p>
      : <p className="mt-2.5 font-sans text-[0.85rem] text-ink-3">No penalty either way.</p>}
    {pick != null && onStart && <button className="btn btn-primary mt-3" onClick={onStart}>Start experimenting</button>}
  </div>;
}
function Reflect({ q, pick, onPick }: { q: MCQ; pick?: number; onPick: (i: number) => void }) {
  return <div className="card my-3.5 p-[18px]" id="reflect">
    <div className="kicker">Reflect · one question</div><p className="mt-1.5"><Md s={q.q} /></p>
    <Choices q={q} pick={pick} onPick={onPick} />
    {pick != null && <p className="mt-2.5 text-[0.95rem] text-ink-2">{pick === q.a ? "Yes. " : "Not quite. "}<Md s={q.why} /></p>}
  </div>;
}

/* ---- drag (pointer) or tap-to-select then tap-to-place ---- */
function AssignField({ c, value, onChange }: { c: AssignControl; value: Placement; onChange: (v: Placement) => void }) {
  const [sel, setSel] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const place = (item: string, bin: string) => {
    const b = c.bins.find(x => x.id === bin);
    if (b?.slots && Object.entries(value).filter(([k, v]) => v === bin && k !== item).length >= b.slots) { flash(`${b.label} is full (${b.slots} slots).`); return; }
    setSel(null); onChange({ ...value, [item]: bin || null });
  };
  const startDrag = (e: RPointerEvent<HTMLSpanElement>, id: string) => {
    e.preventDefault(); const chip = e.currentTarget, sx = e.clientX, sy = e.clientY; let ghost: HTMLElement | null = null;
    const binAt = (x: number, y: number) => { const el = document.elementFromPoint(x, y)?.closest("[data-bin]") as HTMLElement | null; return el && root.current?.contains(el) ? el.dataset.bin! : null; };
    const move = (ev: PointerEvent) => {
      if (!ghost && Math.hypot(ev.clientX - sx, ev.clientY - sy) > 6) { ghost = chip.cloneNode(true) as HTMLElement; ghost.style.cssText = "position:fixed;pointer-events:none;z-index:100;opacity:.9"; document.body.appendChild(ghost); chip.style.opacity = ".4"; }
      if (ghost) { ghost.style.left = ev.clientX - 20 + "px"; ghost.style.top = ev.clientY - 20 + "px"; setOver(binAt(ev.clientX, ev.clientY)); }
    };
    const up = (ev: PointerEvent) => {
      window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); setOver(null);
      if (ghost) { ghost.remove(); chip.style.opacity = ""; const b = binAt(ev.clientX, ev.clientY); if (b != null) place(id, b); }
      else setSel(s => (s === id ? null : id));
    };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up);
  };
  const Chip = ({ id, label }: { id: string; label: string }) =>
    <span data-item={id} tabIndex={0} role="button" aria-label={label} onPointerDown={e => startDrag(e, id)}
      onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSel(s => (s === id ? null : id)); } }}
      className={`inline-flex min-h-11 cursor-grab touch-none select-none items-center rounded-[7px] border border-ink-3 px-2.5 py-1 font-mono text-[0.8rem] ${sel === id ? "bg-flow-soft outline-2 outline-flow" : "bg-card"}`}>{label}</span>;
  const binProps = (bin: string) => ({ "data-bin": bin, role: "button", tabIndex: 0,
    onClick: (e: MouseEvent) => { if (!(e.target as HTMLElement).closest("[data-item]") && sel) place(sel, bin); },
    onKeyDown: (e: KeyboardEvent) => { if ((e.key === "Enter" || e.key === " ") && sel) { e.preventDefault(); place(sel, bin); } } });
  const box = "flex min-h-14 flex-wrap content-start gap-1.5 rounded-lg border p-2";
  return <div className="my-3">
    <div className="mb-1.5 font-sans text-[0.9rem]"><Md s={c.label} /></div>
    <div ref={root} className="grid gap-2">
      <div {...binProps("")} aria-label="tray" className={`${box} border-dashed border-rule bg-paper ${over === "" ? "outline-2 outline-flow" : ""}`}>
        <div className="flex w-full justify-between font-sans text-[0.8rem] text-ink-2"><span>Tray</span><span>unplaced</span></div>
        {c.items.filter(i => !value[i.id]).map(i => <Chip key={i.id} id={i.id} label={i.label} />)}
      </div>
      {c.bins.map(b => { const its = c.items.filter(i => value[i.id] === b.id), used = its.reduce((a, i) => a + (i.size ?? 0), 0), overCap = b.cap != null && used > b.cap;
        const info = b.cap != null ? `${c.hideSize ? "" : +used.toFixed(2) + " / "}${b.cap} ${c.unit ?? ""}` : `${its.length} / ${b.slots}`;
        return <div key={b.id} {...binProps(b.id)} aria-label={b.label} className={`${box} cursor-pointer ${overCap ? "border-pile bg-pile-soft" : "border-rule bg-paper"} ${over === b.id ? "outline-2 outline-flow" : ""}`}>
          <div className="flex w-full justify-between font-sans text-[0.8rem] text-ink-2"><span>{b.label}</span><span className="font-mono">{info}</span></div>
          {its.map(i => <Chip key={i.id} id={i.id} label={i.label} />)}
        </div>; })}
    </div>
  </div>;
}
