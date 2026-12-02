/* One day of Latency Inc.: brief → run the shift → change one thing → discover. */
import { useEffect, useMemo, useRef, useState } from "react";
import { FRANCE as FRANCE_WORDS, STORY as STORY_WORDS } from "../data/physics";
import { SFX, reduceMotion } from "../engine/audio";
import { GLOSSARY } from "../data/glossary";
import { useGame } from "../store";
import { diagnose } from "./diagnose";
import { CONTROLS, DAYS, type CtlDef, type Day, type Goal } from "./levels";
import { Scene } from "./Scene";
import { makeCrowd, Sim, type Cfg } from "./sim";
import { BOSS, emote } from "./sprites";

type Result = { ok: boolean; stars: number; happyPct: number; profit: number; ttft: number; speed: number; top?: string };
const SPEEDS = [1, 3, 10, 30];
const money = (v: number) => (v < 0 ? "−$" : "$") + Math.abs(v).toFixed(0);

function goalValue(g: Goal, st: ReturnType<Sim["stats"]>) { return (st as Record<string, number>)[g.k]; }
function goalMet(g: Goal, v: number) { return g.op === ">=" ? v >= g.v : v <= g.v; }
function starsFor(st: ReturnType<Sim["stats"]>) { return st.happyPct >= 0.999 && st.ttft <= 0.5 ? 3 : st.happyPct >= 0.97 ? 2 : 1; }

export function Play({ id }: { id: string }) {
  const { go, state, setState, openTerm } = useGame();
  const day = DAYS.find(d => d.id === id)!;
  const next = DAYS[DAYS.indexOf(day) + 1];
  const [cfg, setCfgState] = useState<Cfg>(day.cfg);
  const cfgRef = useRef(cfg);
  const setCfg = (c: Cfg) => { cfgRef.current = c; setCfgState(c); };
  const fresh = (c: Cfg) => new Sim(c, makeCrowd(day.crowd), day.rules, !!day.sampling);
  const simRef = useRef<Sim>(null as unknown as Sim);
  if (!simRef.current) simRef.current = fresh(cfg);
  const [, setTick] = useState(0);
  const [started, setStarted] = useState(false);
  const [running, setRunning] = useState(false);
  const [speed, setSpeed] = useState(reduceMotion ? 10 : 3);
  const [result, setResult] = useState<Result | null>(null);
  const [showLearn, setShowLearn] = useState(false);
  const [hint, setHint] = useState(0);
  const [toast, setToast] = useState("");
  const seed = useMemo(() => day.n * 3, [day.n]);
  const sim = simRef.current;

  const restart = (c: Cfg, msg = "") => {
    simRef.current = fresh(c); setResult(null); setShowLearn(false); setTick(t => t + 1);
    if (msg) { setToast(msg); setTimeout(() => setToast(""), 1800); }
  };
  const change = (k: keyof Cfg, v: Cfg[keyof Cfg]) => {
    const c = { ...cfgRef.current, [k]: v } as Cfg; setCfg(c); restart(c, "New setting: shift restarted"); if (!started) { setStarted(true); } setRunning(true);
  };

  const finish = () => {
    const s = simRef.current, st = s.stats();
    const ok = day.goals.every(g => goalMet(g, goalValue(g, st)));
    const counts: Record<string, number> = {};
    for (const r of s.finished) if (!r.happy) { const k = r.cat ?? r.reason!; counts[k] = (counts[k] ?? 0) + 1; }
    const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0];
    const stars = ok ? starsFor(st) : 0;
    setResult({ ok, stars, happyPct: st.happyPct, profit: st.profit, ttft: st.ttft, speed: st.speed, top });
    setRunning(false);
    if (ok) {
      setState(p => ({ ...p, days: { ...p.days, [day.id]: Math.max(p.days[day.id] ?? 0, stars) } }));
      SFX.solve(); setTimeout(() => setShowLearn(true), reduceMotion ? 0 : 700);
    } else SFX.tone(196, 0.4, 0.04, "triangle");
  };

  // the game loop
  useEffect(() => {
    if (!running) return;
    let raf = 0, last = performance.now(), seen = simRef.current.finished.length;
    const loop = (now: number) => {
      const s = simRef.current, dt = Math.min(0.1, (now - last) / 1000); last = now;
      s.advance(s.t + dt * speed);
      if (s.finished.length > seen) {
        const r = s.finished[s.finished.length - 1]; seen = s.finished.length;
        if (r.happy) SFX.tone(1318, 0.06, 0.025, "square"); else SFX.tone(150, 0.12, 0.03, "sawtooth");
      }
      setTick(t => t + 1);
      if (s.done) { finish(); return; }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, speed, cfg]);

  useEffect(() => { (window as unknown as Record<string, unknown>).__tycoon = { sim: () => simRef.current, change, skip }; });
  const skip = () => { simRef.current.runToEnd(); setTick(t => t + 1); finish(); };

  const st = sim.stats();
  const why = diagnose(sim, !!day.sampling);
  const feed = sim.finished.slice(-4).reverse();

  return <div className="mx-auto max-w-[1240px] px-4 pt-3 pb-16">
    {/* top bar */}
    <div className="flex flex-wrap items-center gap-2">
      <button className="i-btn" onClick={() => go({ name: "map" })} aria-label="Back to the map">◀ Map</button>
      <h1 className="px mr-auto text-[1.5rem] leading-tight">Day {day.n}: {day.title}</h1>
      <div className="flex items-center gap-1" role="group" aria-label="Simulation speed">
        {SPEEDS.map(v => <button key={v} className="i-seg min-w-11 !py-1" aria-pressed={speed === v} onClick={() => setSpeed(v)}>{v}×</button>)}
      </div>
      <button className="i-btn" onClick={() => { if (!started) setStarted(true); setRunning(r => !r); }} disabled={!!result}>{running ? "Pause" : "Play"}</button>
      <button className="i-btn" onClick={() => { restart(cfg); setStarted(true); setRunning(true); }}>Restart</button>
      <button className="i-btn" onClick={() => { setStarted(true); skip(); }} disabled={!!result}>Skip to end</button>
      <button className="i-btn" aria-pressed={state.sound} onClick={() => { const on = !state.sound; SFX.enabled = on; if (on) { SFX.ensure()?.resume?.(); SFX.tone(660, 0.2, 0.04); } setState(p => ({ ...p, sound: on })); }}>Sound {state.sound ? "on" : "off"}</button>
    </div>

    <div className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-[minmax(0,1fr)_330px]">
      {/* stage */}
      <div className="min-w-0">
        <p className="i-panel mt-0 mb-3 lg:hidden"><b className="px font-medium text-mist">The boss says: </b>{day.boss}</p>
        <div className="i-panel relative !p-2">
          <div className="i-scenewrap"><Scene sim={sim} seed={seed} /></div>
          {!started && <Brief day={day} onStart={() => { setStarted(true); setRunning(true); }} />}
          {result && !showLearn && <ResultCard day={day} r={result} onRetry={() => { restart(cfg); setRunning(true); }} onLearn={() => setShowLearn(true)} />}
          {toast && <div role="status" className="px absolute top-3 left-1/2 -translate-x-1/2 rounded-md bg-amber px-3 py-1 text-night">{toast}</div>}
        </div>
        {/* why line */}
        <div className={`mt-3 flex items-start gap-3 rounded-xl border-2 px-4 py-3 ${why.bad ? "border-coral/70 bg-coral/10" : "border-edge bg-deck"}`} aria-live="polite">
          <span className="text-2xl leading-none" aria-hidden>{why.icon}</span>
          <p className="m-0"><b className="px font-medium text-mist">What's slowing us down? </b>{why.text}</p>
        </div>
        {/* controls */}
        <div className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-3">
          {day.controls.map(k => <Control key={k} def={CONTROLS[k]} isNew={day.isNew.includes(k)} value={cfg[CONTROLS[k].key]} onChange={v => change(CONTROLS[k].key, v)} />)}
        </div>
        {day.sampling && <SamplingView sim={sim} />}
      </div>

      {/* side panel */}
      <aside className="flex min-w-0 flex-col gap-3">
        <div className="i-panel flex gap-3 max-lg:hidden">
          <img src={BOSS} alt="" width={56} height={56} className="shrink-0 [image-rendering:pixelated]" />
          <div><div className="px text-mist">The boss says</div><p className="m-0">{day.boss}</p></div>
        </div>
        <div className="i-panel">
          <div className="px mb-2 text-[1.1rem]">Today's goals</div>
          <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
            {day.goals.map(g => { const v = goalValue(g, st), met = st.served > 0 && goalMet(g, v);
              return <li key={g.k} className="flex items-center gap-2">
                <span className={`grid h-6 w-6 place-items-center rounded-md border-2 text-sm ${met ? "border-neon bg-neon text-night" : "border-edge"}`} aria-hidden>{met ? "✓" : ""}</span>
                <span className="mr-auto">{g.label}</span>
                <span className="px text-mist">{st.served === 0 ? "—" : g.k === "happyPct" ? `${Math.round(v * 100)}%` : g.k === "profit" ? money(v) : v.toFixed(1)}</span>
              </li>; })}
          </ul>
          <div className="mt-3 grid grid-cols-2 gap-2 text-center">
            <Stat label="Money" v={money(st.profit)} tone={st.profit < 0 ? "text-coral" : "text-amber"} />
            <Stat label="Happy" v={st.served ? `${Math.round(st.happyPct * 100)}%` : "—"} tone="text-neon" />
            <Stat label="Wait for 1st word" v={isNaN(st.ttft) ? "—" : `${st.ttft.toFixed(2)} s`} />
            <Stat label="Writing speed" v={isNaN(st.speed) ? "—" : `${st.speed.toFixed(0)} words/s`} />
          </div>
          <p className="mt-2 mb-0 text-[0.85rem] text-mist">Customers want the first word within {day.rules.ttftMax} s and at least {day.rules.speedMin} words per second.</p>
        </div>
        <div className="i-panel">
          <div className="flex items-center"><span className="px mr-auto text-[1.1rem]">Stuck?</span>
            <button className="i-btn !min-h-9 !py-1" onClick={() => setHint(h => Math.min(3, h + 1))} disabled={hint >= 3}>{hint === 0 ? "Show a hint" : hint < 3 ? "Next hint" : "All hints shown"}</button></div>
          {hint > 0 && <ol className="mt-2 mb-0 flex flex-col gap-1.5 pl-5">{day.hints.slice(0, hint).map((h, i) => <li key={i}>{h}</li>)}</ol>}
        </div>
        <div className="i-panel">
          <div className="px mb-2 text-[1.1rem]">Customers say</div>
          {feed.length === 0 ? <p className="m-0 text-mist">Nobody has left yet.</p> :
            <ul className="m-0 flex list-none flex-col gap-1.5 p-0">{feed.map(r => <li key={r.c.id} className="flex items-center gap-2">
              <img src={emote(r.happy ? "faceHappy" : "faceAngry")} alt={r.happy ? "happy" : "unhappy"} width={20} height={24} />
              <span className={r.happy ? "" : "text-coral"}>{r.reason}</span></li>)}</ul>}
        </div>
      </aside>
    </div>
    {showLearn && result && <Discovery day={day} r={result} next={next} onClose={() => setShowLearn(false)}
      onNext={() => go(next ? { name: "day", id: next.id } : { name: "map" })} onDeep={() => go({ name: "puzzle", id: day.learn.deep })} onTerm={k => openTerm(k)} />}
  </div>;
}

function Stat({ label, v, tone = "" }: { label: string; v: string; tone?: string }) {
  return <div className="rounded-lg border-2 border-edge bg-deck-2 px-2 py-1.5"><div className={`px text-[1.25rem] leading-tight ${tone}`}>{v}</div><div className="text-[0.78rem] text-mist">{label}</div></div>;
}

function Control({ def, value, onChange, isNew }: { def: CtlDef; value: unknown; onChange: (v: never) => void; isNew: boolean }) {
  return <div className={`i-panel ${isNew ? "i-new" : ""}`}>
    <div className="flex items-center gap-2"><span className="font-bold">{def.label}</span>{isNew && <span className="px rounded bg-neon px-1.5 text-[0.8rem] text-night">NEW</span>}</div>
    <p className="mt-0.5 mb-2 text-[0.88rem] text-mist">{def.help}</p>
    {def.kind === "seg" && <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${def.opts.length}, minmax(0,1fr))` }}>
      {def.opts.map(([v, l, sub]) => <button key={String(v)} className="i-seg" aria-pressed={value === v} onClick={() => onChange(v as never)}>
        <span>{l}</span>{sub && <span className="text-[0.72rem] font-normal opacity-80">{sub}</span>}</button>)}
    </div>}
    {def.kind === "toggle" && <div className="grid grid-cols-2 gap-1.5">
      <button className="i-seg" aria-pressed={value === false} onClick={() => onChange(false as never)}>Off</button>
      <button className="i-seg" aria-pressed={value === true} onClick={() => onChange(true as never)}>On</button></div>}
    {def.kind === "range" && <RangeCtl def={def} value={value as number} onChange={v => onChange(v as never)} />}
  </div>;
}
/* ranges restart the shift only when the thumb is released, so dragging stays smooth */
function RangeCtl({ def, value, onChange }: { def: Extract<CtlDef, { kind: "range" }>; value: number; onChange: (v: number) => void }) {
  const [v, setV] = useState(value);
  useEffect(() => setV(value), [value]);
  const commit = () => { if (v !== value) onChange(v); };
  return <div className="flex items-center gap-3">
    <input type="range" className="h-11 w-full" min={def.min} max={def.max} step={def.step} value={v} aria-label={def.label}
      onChange={e => setV(Number(e.target.value))} onPointerUp={commit} onKeyUp={commit} onBlur={commit} />
    <span className="px w-12 text-right text-[1.2rem]">{def.step < 1 ? v.toFixed(def.step < 0.1 ? 2 : 1) : v}</span>
  </div>;
}

function Brief({ day, onStart }: { day: Day; onStart: () => void }) {
  return <div className="absolute inset-0 grid place-items-center rounded-xl bg-night/80 p-4 backdrop-blur-[2px]">
    <div className="i-panel max-w-[480px] text-center">
      <div className="text-5xl" aria-hidden>{day.emoji}</div>
      <h2 className="px mt-2 mb-1 text-[1.8rem] leading-tight">Day {day.n}: {day.title}</h2>
      <p className="mt-0 mb-4">{day.boss}</p>
      <button className="i-btn i-btn-go px text-[1.15rem]" onClick={onStart} autoFocus>Open the shop</button>
      <p className="mt-3 mb-0 text-[0.85rem] text-mist">Watch what goes wrong, then change the setting marked NEW.</p>
    </div>
  </div>;
}

function ResultCard({ day, r, onRetry, onLearn }: { day: Day; r: Result; onRetry: () => void; onLearn: () => void }) {
  return <div className="absolute inset-0 grid place-items-center rounded-xl bg-night/75 p-4">
    <div className="i-panel max-w-[460px] text-center">
      {r.ok ? <>
        <div className="px text-[2rem] text-amber" aria-label={`${r.stars} of 3 stars`}>{"★".repeat(r.stars)}<span className="text-edge">{"★".repeat(3 - r.stars)}</span></div>
        <h2 className="px mt-1 mb-2 text-[1.6rem]">Shift complete!</h2>
        <button className="i-btn i-btn-go" onClick={onLearn}>See what you discovered</button>
      </> : <>
        <img src={emote("faceSad")} alt="" width={40} height={48} className="mx-auto" />
        <h2 className="px mt-2 mb-1 text-[1.6rem]">Not quite</h2>
        <p className="mt-0">{Math.round(r.happyPct * 100)}% happy{day.goals.some(g => g.k === "profit") ? `, profit ${money(r.profit)}` : ""}. Goal: {day.goals.map(g => g.label.toLowerCase()).join(", ")}.</p>
        {r.top && <p className="mt-0 text-coral">Top complaint: “{r.top}”</p>}
        <button className="i-btn i-btn-go" onClick={onRetry}>Try again</button>
      </>}
    </div>
  </div>;
}

function Discovery({ day, r, next, onClose, onNext, onDeep, onTerm }: { day: Day; r: Result; next?: Day; onClose: () => void; onNext: () => void; onDeep: () => void; onTerm: (k: string) => void }) {
  const L = day.learn;
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); }; addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, [onClose]);
  return <div className="fixed inset-0 z-30 grid place-items-center overflow-y-auto bg-night/85 p-4" role="dialog" aria-modal="true" aria-labelledby="disc-title">
    <div className="i-panel w-full max-w-[600px] !p-6">
      <div className="flex items-center gap-3">
        <span className="text-5xl" aria-hidden>{day.emoji}</span>
        <div><div className="text-mist">You discovered</div><h2 id="disc-title" className="px m-0 text-[2rem] leading-tight text-neon">{L.name}</h2></div>
        <span className="px ml-auto text-[1.6rem] text-amber" aria-label={`${r.stars} of 3 stars`}>{"★".repeat(r.stars)}<span className="text-edge">{"★".repeat(3 - r.stars)}</span></span>
      </div>
      <p className="mt-4 text-[1.1rem]">{L.plain}</p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <div className="rounded-lg border-2 border-edge bg-deck-2 p-3"><div className="px text-amber">Think of it like</div>{L.analogy}</div>
        <div className="rounded-lg border-2 border-edge bg-deck-2 p-3"><div className="px text-sky">The numbers</div>{L.fact}</div>
      </div>
      <p className="mt-3 mb-1 text-[0.85rem] text-mist">Source: {L.cite} Game numbers are simplified.</p>
      <div className="mt-3 flex flex-wrap items-center gap-1.5"><span className="text-mist">Explain a word:</span>
        {L.terms.filter(t => GLOSSARY[t]).map(t => <button key={t} className="i-chip cursor-pointer hover:border-mist" onClick={() => onTerm(t)}>{GLOSSARY[t].t}</button>)}</div>
      <div className="mt-5 flex flex-wrap gap-2">
        <button className="i-btn i-btn-go px text-[1.1rem]" onClick={onNext} autoFocus>{next ? `Next: Day ${next.n}` : "Back to the map"}</button>
        <button className="i-btn" onClick={onClose}>Keep experimenting</button>
        <button className="i-btn" onClick={onDeep}>Open the deep-dive puzzle</button>
      </div>
    </div>
  </div>;
}

/* Day 14: the next-word odds for a fact question and a story */
function SamplingView({ sim }: { sim: Sim }) {
  const v = sim.sampling;
  const block = (title: string, dist: typeof v.fact, words: { w: string; bad: boolean }[]) => {
    const order = dist.raw.map((p, i) => i).sort((a, b) => dist.raw[b] - dist.raw[a]).slice(0, 9);
    return <div className="i-panel">
      <div className="mb-2 font-bold">{title}</div>
      {order.map(i => <div key={i} className="mb-1 flex items-center gap-2 text-[0.9rem]">
        <span className={`w-24 shrink-0 text-right ${words[i].bad ? "text-coral" : ""} ${dist.keep[i] ? "" : "line-through opacity-50"}`}>{words[i].w}</span>
        <span className="h-3.5 flex-1 rounded bg-deck-2"><span className={`block h-full rounded ${words[i].bad ? "bg-coral" : "bg-neon"}`} style={{ width: `${Math.max(1, dist.fin[i] * 100)}%` }} /></span>
        <span className="px w-12 text-right">{(dist.fin[i] * 100).toFixed(0)}%</span>
      </div>)}
    </div>;
  };
  return <div className="mt-3 grid gap-3 md:grid-cols-2">
    {block("Fact: “The capital of France is …”", v.fact, FRANCE_WORDS)}
    {block("Story: “Once upon a time, …”", v.story, STORY_WORDS)}
  </div>;
}
