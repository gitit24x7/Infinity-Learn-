import { CHAPTERS } from "../data/chapters";
import { ALL } from "../engine/sample";
import { useGame } from "../store";

export function Home() {
  const { state, go } = useGame();
  const next = ALL.find(p => !state.solved[p.id]);
  const firstOpen = (c: (typeof CHAPTERS)[number]) => (c.puzzles.find(p => !state.solved[p.id]) || c.puzzles[0]).id;
  return <>
    <section className="pt-10 pb-4">
      <div className="kicker">A puzzle game about how AI answers you</div>
      <h1 className="mt-1 mb-2.5 text-[clamp(2rem,6vw,3.2rem)] font-medium">Latency</h1>
      <p className="max-w-[62ch] text-[1.12rem] text-ink-2">When you ask an AI a question, a huge model has to produce the answer one small piece at a time, for millions of people at once, on chips with limited memory. Making that fast and affordable is a field called <b>inference engineering</b>. In each puzzle you'll face one of its real problems, experiment, and find a better approach yourself. Only then will you learn what engineers call it.</p>
      <div className="mt-5 flex flex-wrap gap-2">
        {!state.seenPrologue && <button className="btn btn-primary" onClick={() => go({ name: "prologue" })}>Begin with the prologue (under a minute)</button>}
        <button className={`btn ${state.seenPrologue ? "btn-primary" : ""}`} onClick={() => go({ name: "puzzle", id: next ? next.id : ALL[0].id })}>
          {next && next !== ALL[0] ? `Continue: ${next.chapter.title} · ${next.title}` : "Start chapter 1"}</button>
        {state.seenPrologue && <button className="btn btn-quiet" onClick={() => go({ name: "prologue" })}>Replay the prologue</button>}
      </div>
      <div className="simpl"><b>How it works.</b> Help is always one tap away: hints never count against you, every underlined word can be explained, and the scratchpad does the arithmetic with you. Nothing is timed.</div>
    </section>
    <div className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-3">
      {CHAPTERS.map(c => { const done = c.puzzles.every(p => state.solved[p.id]);
        return <button key={c.id} className="card flex min-h-11 w-full cursor-pointer flex-col text-left hover:border-ink-3" onClick={() => go({ name: "puzzle", id: firstOpen(c) })}>
          <span className="font-mono text-[0.8rem] text-ink-3">{c.id === "fin" ? "Finale" : `Chapter ${c.n}`}{done ? " · done" : ""}</span>
          <span className="my-0.5 text-[1.08rem]">{c.title}</span><span className="text-[0.9rem] text-ink-2">{c.blurb}</span>
          <span className="mt-2 flex gap-1">{c.puzzles.map(p => <span key={p.id} className={`h-1.5 w-[18px] rounded-sm ${state.solved[p.id] ? "bg-flow" : "bg-rule-2"}`} />)}</span>
        </button>; })}
    </div>
  </>;
}
