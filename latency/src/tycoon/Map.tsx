/* The map: title, the cast walking in, and the path of days. */
import { useGame } from "../store";
import { DAYS } from "./levels";
import { PEOPLE } from "./sprites";

export function TycoonMap() {
  const { state, setState, go } = useGame();
  const all = !!state.days["*"];
  const open = (i: number) => all || i === 0 || (state.days[DAYS[i - 1].id] ?? 0) > 0;
  const next = DAYS.find((d, i) => open(i) && !state.days[d.id]) ?? DAYS[0];
  const total = DAYS.reduce((a, d) => a + (state.days[d.id] ?? 0), 0);
  const started = DAYS.some(d => state.days[d.id]);

  return <div className="mx-auto max-w-[1100px] px-4 pt-8 pb-16">
    <section className="grid items-end gap-6 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <div>
        <h1 className="px m-0 text-[clamp(2.8rem,9vw,5.2rem)] leading-[0.95]">Latency Inc.</h1>
        <p className="mt-4 mb-0 max-w-[46ch] text-[1.15rem]">You've just opened an AI shop. Customers type questions and your GPUs write the answers, one word piece at a time. Every day something breaks. Fix it, and you'll learn how real AI servers work.</p>
        <div className="mt-5 flex flex-wrap gap-2">
          <button className="i-btn i-btn-go px text-[1.2rem]" onClick={() => go({ name: "day", id: next.id })}>{started ? `Continue: Day ${next.n}` : "Start day 1"}</button>
          <button className="i-btn" onClick={() => go({ name: "prologue" })}>The 2017 idea behind it all (1 min)</button>
        </div>
      </div>
      {/* the queue at the door: a quiet, single entrance moment */}
      <div className="i-panel relative h-[150px] overflow-hidden !p-0" aria-hidden>
        <div className="absolute inset-x-0 bottom-0 h-10 bg-deck-2" />
        <div className="absolute right-4 bottom-10 h-[86px] w-[60px] rounded-t-md border-2 border-edge bg-night"><span className="px absolute -top-6 left-1/2 -translate-x-1/2 text-[0.8rem] text-amber">OPEN</span></div>
        <div className="absolute bottom-6 left-0 flex gap-0 [animation:walkin_2.4s_cubic-bezier(.2,.8,.3,1)_both]">
          {PEOPLE.slice(0, 9).map((p, i) => <img key={i} src={p} alt="" width={64} height={64} className="-ml-3 [image-rendering:pixelated]" />)}
        </div>
      </div>
    </section>

    <div className="mt-10 mb-3 flex flex-wrap items-baseline gap-3">
      <h2 className="px m-0 text-[1.6rem]">Your days</h2>
      <span className="text-mist">{total} of {DAYS.length * 3} stars</span>
      {!all && <button className="ml-auto cursor-pointer text-[0.9rem] text-mist underline underline-offset-4 hover:text-chalk" onClick={() => setState(s => ({ ...s, days: { ...s.days, "*": 1 } }))}>Unlock all days</button>}
    </div>
    <ol className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-3 p-0">
      {DAYS.map((d, i) => { const stars = state.days[d.id] ?? 0, isOpen = open(i);
        return <li key={d.id}>
          <button disabled={!isOpen} onClick={() => go({ name: "day", id: d.id })}
            className={`i-panel flex h-full min-h-[132px] w-full cursor-pointer flex-col items-start text-left hover:border-mist disabled:cursor-not-allowed disabled:opacity-45 ${d.id === next.id && isOpen ? "!border-neon" : ""}`}>
            <span className="flex w-full items-center"><span className="text-3xl" aria-hidden>{isOpen ? d.emoji : "🔒"}</span>
              <span className="px ml-auto text-[1.1rem] text-amber" aria-label={`${stars} of 3 stars`}>{"★".repeat(stars)}<span className="text-edge">{"★".repeat(3 - stars)}</span></span></span>
            <span className="px mt-2 text-mist">Day {d.n}</span>
            <span className="text-[1.08rem] font-bold leading-snug">{d.title}</span>
            <span className="mt-auto pt-1 text-[0.88rem] text-mist">{stars ? `Learned: ${d.concept}` : isOpen ? "Something to discover" : "Finish the day before"}</span>
          </button>
        </li>; })}
    </ol>

    <div className="mt-10 flex flex-wrap items-center gap-3 border-t-2 border-edge pt-4 text-[0.88rem] text-mist">
      <button className="i-btn" onClick={() => go({ name: "home" })}>Classic puzzle mode</button>
      <span>The classic mode has the same ideas as step-by-step puzzles, with formulas and a scratchpad.</span>
      <span className="w-full">Characters and emotes: Kenney (kenney.nl), CC0 public domain. Fonts: Pixelify Sans and Atkinson Hyperlegible, SIL Open Font License.</span>
    </div>
  </div>;
}
