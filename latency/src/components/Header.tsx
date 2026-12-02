import { SFX } from "../engine/audio";
import { useGame } from "../store";

export function Header() {
  const { go, openDrawer, state, setState } = useGame();
  const toggleSound = () => {
    const on = !state.sound; SFX.enabled = on;
    if (on) { SFX.ensure()?.resume?.(); SFX.tone(660, 0.25, 0.04); }
    setState(s => ({ ...s, sound: on }));
  };
  const nav: [string, () => void][] = [["Back to Latency Inc.", () => go({ name: "map" })], ["Stack map", () => openDrawer("map")], ["Field notebook", () => openDrawer("notebook")], ["Scratchpad", () => openDrawer("calc")], ["Save code", () => openDrawer("save")]];
  return <header className="z-20 flex flex-wrap items-center gap-2 border-b border-rule-2 bg-paper/95 px-4 py-1.5 backdrop-blur md:sticky md:top-0">
    <button className="flex min-h-11 cursor-pointer items-center gap-2.5" onClick={() => go({ name: "home" })} aria-label="Back to chapters">
      <b className="text-[1.35rem] font-medium tracking-wide">Latency</b><span className="hidden text-sm text-ink-3 sm:inline">a puzzle game about how AI answers you</span>
    </button>
    <nav className="ml-auto flex flex-wrap gap-1" aria-label="Tools">
      {nav.map(([l, f]) => <button key={l} className="btn btn-quiet max-sm:px-2 max-sm:text-[0.85rem]" onClick={f}>{l}</button>)}
      <button className="btn btn-quiet max-sm:px-2 max-sm:text-[0.85rem]" aria-pressed={state.sound} title="Soft sound on or off" onClick={toggleSound}>Sound: {state.sound ? "on" : "off"}</button>
    </nav>
  </header>;
}
