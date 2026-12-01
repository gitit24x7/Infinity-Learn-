/* =====================================================================
   TYPES shared by chapter data, the simulation engine and the UI.
   ===================================================================== */

/** A control's current value. Assign controls hold { itemId: binId | null }. */
export type Scalar = number | string | boolean;
export type Placement = Record<string, string | null>;
export type Params = Record<string, any>;
export type Metrics = Record<string, number>;

export type RangeControl = { id: string; type: "range"; label: string; min: number; max: number; step: number; value: number; fmt?: (v: number) => string };
export type SegControl = { id: string; type: "seg"; label: string; options: [Scalar, string][]; value: Scalar };
export type AssignItem = { id: string; label: string; size?: number; tok?: number; share?: number };
export type AssignBin = { id: string; label: string; cap?: number; slots?: number };
export type AssignControl = { id: string; type: "assign"; label: string; items: AssignItem[]; bins: AssignBin[]; hideSize?: boolean; unit?: string };
export type Control = RangeControl | SegControl | AssignControl;

/* ---- visualisation payloads (one per renderer) ---- */
/** paint style; unknown values fall back to a neutral fill */
export type Kind = "flow" | "pile" | "ink" | "soft" | "faint" | (string & {});
export type StreamLane = { label: string; ttft: number; n: number; tpot: number; deadline?: number };
export type BarPart = { v: number; kind: Kind; label: string };
export type BarRow = { label: string; parts: BarPart[]; limit?: number; limitLabel?: string; scale?: number };
export type GanttSeg = { s: number; e: number; kind: Kind; label?: string };
export type GanttRow = { label: string; segs: GanttSeg[] };
export type GridCell = { o: number; k: "used" | "waste" | "free" | "fail" | (string & {}) };
export type WordItem = { w: string; l: number; bad: boolean };
export type Dist = { raw: number[]; fin: number[]; keep: boolean[]; eff: number; bad: number };

export type Viz =
  | { type: "stream"; tmax: number; deadline?: number; lanes: StreamLane[] }
  | { type: "gpus"; gpus: { label: string; cap: number; parts: BarPart[] }[] }
  | { type: "bars"; unit: string; max: number; rows: BarRow[]; heads?: { q: number; kv: number } }
  | { type: "gantt"; tmax: number; rows: GanttRow[]; mark?: number; unit?: string }
  | { type: "grid"; cols: number; cells: GridCell[]; blk?: number }
  | { type: "curve"; xl: string; yl: string; xmax: number; ymax: number; marker?: { x: number; label: string }; series: { label: string; kind: Kind; pts: number[][] }[] }
  | { type: "spec"; rounds: { k: number; acc: number }[]; c: number; k: number }
  | { type: "probs"; items: WordItem[]; r: Dist; samples: string[] }
  | { type: "probs2"; sets: { title: string; items: WordItem[]; r: Dist }[] }
  | { type: "tiles"; N: number; br: number; bc: number; on: boolean; sramUse: number; sramCap: number; traffic: number; std: number }
  | { type: "strip"; total: number; reqs: { segs: { n: number; kind: string; cached?: boolean }[] }[] };

export type SimResult = { m: Metrics; viz: Viz; T: number };

export type Goal = { k: string; op: "<=" | ">="; v: number; l: string; f: (v: number) => string };
export type MetricDef = { k: string; l: string; f: (v: number) => string; term?: string };
export type MCQ = { q: string; o: string[]; a: number; why: string };

export type Puzzle = {
  id: string; title: string; situation: string; predict: MCQ;
  controls: Control[];
  sim: (p: Params) => SimResult;
  metrics: MetricDef[]; goals: Goal[];
  why: (m: Metrics, p: Params) => string;
  hints: [string, string, string];
  reveal: { name: string; cite: string; body: string; formula: (p: Params, m: Metrics) => string; simpl: string };
  reflect: MCQ;
  chart: { x: string; y: string; xl: string; yl: string } | null;
  mine: (p: Params, m: Metrics) => string;
};

export type Chapter = {
  /** which part of the stack map it belongs to */
  part?: string;
  id: string; n: number; title: string; blurb: string;
  summary: { can: string[]; para: string };
  puzzles: Puzzle[];
};

export type GlossaryEntry = { t: string; d: string; x?: string; go: string[] };
