import { useEffect } from "react";
import { CHAPTERS } from "../data/chapters";
import { SFX } from "../engine/audio";
import { useGame } from "../store";
import { Md } from "./Md";

export function ChapterEnd({ id }: { id: string }) {
  const { go, openDrawer } = useGame();
  const c = CHAPTERS.find(x => x.id === id)!, nextC = CHAPTERS[CHAPTERS.indexOf(c) + 1], list = c.summary.can;
  const last = list.length > 1 ? list.slice(0, -1).join(", ") + " and " + list[list.length - 1] : list[0];
  useEffect(() => { SFX.solve(); }, []);
  return <section className="max-w-[720px] pt-8">
    <div className="kicker">{c.id === "fin" ? "Finale" : `Chapter ${c.n}`} complete · {c.title}</div>
    <h2 className="mt-1 mb-3 text-[1.6rem] font-medium leading-tight">You can now explain {last} to someone else.</h2>
    <p className="font-sans text-sm text-ink-3">Here's an explanation you could actually use:</p>
    <blockquote className="card m-0 text-[1.05rem]"><Md s={c.summary.para} /></blockquote>
    <div className="mt-6 flex flex-wrap gap-2">
      {nextC ? <button className="btn btn-primary" onClick={() => go({ name: "puzzle", id: nextC.puzzles[0].id })}>Next: {nextC.title}</button>
        : <button className="btn btn-primary" onClick={() => go({ name: "home" })}>Back to all chapters</button>}
      <button className="btn" onClick={() => openDrawer("map")}>Stack map</button><button className="btn btn-quiet" onClick={() => openDrawer("notebook")}>Field notebook</button>
    </div>
    {!nextC && <p className="mt-8">That's every chapter. Everything you rediscovered rests on one idea from 2017, attention, and on one stubborn fact about hardware: moving data costs more than computing with it.</p>}
  </section>;
}
