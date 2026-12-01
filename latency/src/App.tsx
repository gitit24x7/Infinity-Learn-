import { useEffect } from "react";
import { ChapterEnd } from "./components/ChapterEnd";
import { Drawer } from "./components/Drawer";
import { Header } from "./components/Header";
import { Home } from "./components/Home";
import { Prologue } from "./components/Prologue";
import { PuzzleScreen } from "./components/Puzzle";
import { Flash, Tip } from "./components/Tip";
import { ALL, controlValues, passes, sampleSpace } from "./engine/sample";
import { useGame } from "./store";

export function App() {
  const game = useGame(), { screen } = game;
  // test hook for automated checks (harmless for players)
  useEffect(() => { (window as unknown as Record<string, unknown>).__latency = { ALL, passes, sampleSpace, controlValues, game }; });
  return <>
    <Header />
    <main className="mx-auto max-w-[1180px] px-4 pt-[18px] pb-20" aria-live="polite">
      {screen.name === "home" && <Home />}
      {screen.name === "prologue" && <Prologue />}
      {/* key resets all transient puzzle state when moving between puzzles */}
      {screen.name === "puzzle" && <PuzzleScreen key={screen.id} id={screen.id} />}
      {screen.name === "chapterEnd" && <ChapterEnd id={screen.id} />}
    </main>
    <Drawer /><Tip /><Flash />
  </>;
}
