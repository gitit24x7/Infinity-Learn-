/* =====================================================================
   STATE — kept in memory only; the Save drawer exports/imports a code.
   One React context holds game progress, the current screen and the
   side drawer (explain / notebook / map / scratchpad / save).
   ===================================================================== */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Metrics, Params } from "./types";
import { SFX } from "./engine/audio";

export type GameState = {
  seenPrologue: boolean;
  solved: Record<string, { params: Params; m: Metrics }>;
  notes: Record<string, { mine: string; formula: string }>;
  predictions: Record<string, number>;
  sound: boolean;
  /** Latency Inc.: best stars (1–3) earned per day */
  days: Record<string, number>;
};
export type Screen = { name: "map" } | { name: "day"; id: string } | { name: "home" } | { name: "prologue" } | { name: "puzzle"; id: string } | { name: "chapterEnd"; id: string };
export type DrawerKind = "term" | "notebook" | "map" | "calc" | "save";
export type DrawerState = { kind: DrawerKind; trail: string[] } | null;

type Ctx = {
  state: GameState; setState: (f: (s: GameState) => GameState) => void;
  screen: Screen; go: (s: Screen) => void;
  drawer: DrawerState; openDrawer: (k: Exclude<DrawerKind, "term">) => void;
  /** open a glossary term; `deeper` appends to the current trail instead of starting a new one */
  openTerm: (key: string, deeper?: boolean) => void; setTrail: (t: string[]) => void; closeDrawer: () => void;
};
const GameCtx = createContext<Ctx | null>(null);

export const initialState = (): GameState => ({ seenPrologue: false, solved: {}, notes: {}, predictions: {}, sound: false, days: {} });

/* progress is also kept in this browser for convenience; the save code still works everywhere */
const KEY = "latency-progress-v1";
function loadLocal(): GameState {
  try { const raw = localStorage.getItem(KEY); if (raw) return { ...initialState(), ...JSON.parse(raw) }; } catch { /* storage blocked */ }
  return initialState();
}

export function GameProvider({ children }: { children: ReactNode }) {
  const [state, setRaw] = useState<GameState>(loadLocal);
  const [screen, setScreen] = useState<Screen>({ name: "map" });
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage blocked */ } }, [state]);
  const [drawer, setDrawer] = useState<DrawerState>(null);
  const setState = useCallback((f: (s: GameState) => GameState) => setRaw(s => { const n = f(s); SFX.enabled = n.sound; return n; }), []);
  const go = useCallback((s: Screen) => { setScreen(s); window.scrollTo(0, 0); }, []);
  const openDrawer = useCallback((k: Exclude<DrawerKind, "term">) => setDrawer({ kind: k, trail: [] }), []);
  const openTerm = useCallback((key: string, deeper = false) => setDrawer(d => ({ kind: "term", trail: deeper && d?.kind === "term" ? [...d.trail, key] : [key] })), []);
  const setTrail = useCallback((t: string[]) => setDrawer({ kind: "term", trail: t }), []);
  const closeDrawer = useCallback(() => setDrawer(null), []);
  const value = useMemo(() => ({ state, setState, screen, go, drawer, openDrawer, openTerm, setTrail, closeDrawer }), [state, setState, screen, go, drawer, openDrawer, openTerm, setTrail, closeDrawer]);
  return <GameCtx.Provider value={value}>{children}</GameCtx.Provider>;
}
export function useGame(): Ctx { const c = useContext(GameCtx); if (!c) throw new Error("useGame outside GameProvider"); return c; }
