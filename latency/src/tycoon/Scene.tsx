/* The shop floor: the line at the door, the GPU room with its seats and
   memory bar, and the exit. Customers are keyed so CSS moves them smoothly
   from zone to zone. */
import { useRef } from "react";
import type { Req, Sim } from "./sim";
import { emote, look, type EmoteName } from "./sprites";

const W = 1000, H = 440;
const ROOM = { x: 262, y: 18, w: 476, h: 404 };
const SEATS = { x: ROOM.x + 16, y: ROOM.y + 58, w: ROOM.w - 32, h: 250 };
const gb = (b: number) => (b / 1e9 < 10 ? (b / 1e9).toFixed(1) : (b / 1e9).toFixed(0)) + " GB";

function seatGrid(n: number) {
  const cols = n <= 4 ? n : n <= 8 ? 4 : n <= 16 ? 4 : n <= 32 ? 8 : 8;
  const rows = Math.ceil(n / cols);
  return { cols, rows, cw: SEATS.w / cols, ch: SEATS.h / rows };
}

type Pos = { x: number; y: number; s: number; tag?: EmoteName; prog?: number; fade?: boolean; phase?: string };

export function Scene({ sim, seed }: { sim: Sim; seed: number }) {
  // stable seat numbers: a customer keeps their seat until they leave
  const seatOf = useRef(new Map<number, number>());
  const simRef = useRef<Sim | null>(null);
  if (simRef.current !== sim) { simRef.current = sim; seatOf.current = new Map(); }
  const map = seatOf.current, cap = Math.min(sim.cfg.batch, 64);
  const activeIds = new Set(sim.active.map(r => r.c.id));
  for (const id of [...map.keys()]) if (!activeIds.has(id)) map.delete(id);
  const used = new Set(map.values());
  for (const r of sim.active) if (!map.has(r.c.id)) { let i = 0; while (used.has(i)) i++; map.set(r.c.id, i); used.add(i); }
  const g = seatGrid(cap);

  const pos = new Map<number, { r: Req; p: Pos }>();
  // the line: up to 24 visible, snaking in rows of 4
  const LINE_MAX = 24;
  sim.queue.slice(0, LINE_MAX).forEach((r, i) => {
    const row = Math.floor(i / 4), col = row % 2 ? 3 - (i % 4) : i % 4;
    const waited = (sim.t - r.c.at) / sim.rules.patience;
    pos.set(r.c.id, { r, p: { x: 34 + col * 54, y: 112 + row * 50, s: 46, tag: isNaN(r.tFirst) ? (waited > 0.8 ? "faceAngry" : waited > 0.5 ? "exclamation" : undefined) : "sleeps" } });
  });
  for (const r of sim.active) {
    const i = map.get(r.c.id)!, cx = SEATS.x + (i % g.cols) * g.cw, cy = SEATS.y + Math.floor(i / g.cols) * g.ch;
    const s = Math.min(54, g.ch * 0.82, g.cw * 0.5);
    pos.set(r.c.id, { r, p: { x: cx + 4, y: cy + (g.ch - s) / 2, s, prog: r.gen / r.out, phase: r.phase, tag: r.phase === "prefill" ? "dots3" : undefined } });
  }
  const recent = sim.finished.slice(-10);
  recent.forEach((r, k) => {
    const i = recent.length - 1 - k, col = i % 2, row = Math.floor(i / 2);
    pos.set(r.c.id, { r, p: { x: 790 + col * 92, y: 104 + row * 58, s: 46, tag: r.happy ? (r.reason?.startsWith("Fast") ? "cash" : "faceHappy") : r.waitedOut ? "faceSad" : "faceAngry", fade: i >= 8 } });
  });

  // memory bar
  const total = sim.card.mem * 1e9 * sim.cfg.gpus, wB = Math.min(sim.W, total);
  const used2 = sim.kvActual, reservedEmpty = Math.max(0, sim.kvUsed - sim.kvActual);
  const bx = ROOM.x + 16, bw = ROOM.w - 32, by = ROOM.y + 330;
  const px = (b: number) => (b / total) * bw;
  const happyN = sim.finished.filter(r => r.happy).length, sadN = sim.finished.length - happyN;

  return <svg className="i-scene" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Shop floor: ${sim.queue.length} waiting, ${sim.active.length} being served, ${happyN} happy and ${sadN} unhappy customers so far`}>
    <defs>
      <pattern id="hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="#ffcf4a33" /><rect width="3" height="7" fill="#ffcf4a" /></pattern>
    </defs>
    {/* the line */}
    <rect x="12" y="18" width="236" height="404" rx="12" fill="#2f2550" stroke="#54468a" strokeWidth="2" />
    <rect x="28" y="30" width="62" height="40" rx="6" fill="#1b1430" stroke="#54468a" strokeWidth="2" />
    <text x="59" y="56" textAnchor="middle" fontSize="15" fill="#bfb2e0">DOOR</text>
    <text x="236" y="46" textAnchor="end" fontSize="20" fill="#fff4e0">Line {sim.queue.length}</text>
    <text x="236" y="66" textAnchor="end" fontSize="14" fill="#bfb2e0">leave after {sim.rules.patience} s</text>
    {sim.queue.length > LINE_MAX && <text x="130" y="414" textAnchor="middle" fontSize="15" fill="#ffcf4a">+{sim.queue.length - LINE_MAX} more outside</text>}

    {/* the GPU room */}
    <rect x={ROOM.x} y={ROOM.y} width={ROOM.w} height={ROOM.h} rx="12" fill="#1e1735" stroke={sim.fits ? "#54468a" : "#ff6f61"} strokeWidth="2" />
    <text x={ROOM.x + 16} y={ROOM.y + 28} fontSize="20" fill="#fff4e0">{sim.cfg.gpus > 1 ? `${sim.cfg.gpus} GPUs` : "GPU"} · {sim.cfg.model} model · {sim.cfg.bits}-bit</text>
    <text x={ROOM.x + 16} y={ROOM.y + 47} fontSize="14" fill="#bfb2e0">{sim.active.length} of {sim.cfg.batch} seats used · {sim.last.kind === "idle" ? "idle" : `${sim.last.kind === "prefill" ? "reading prompts" : "writing"}: ${(sim.last.time * 1000).toFixed(1)} ms per pass`}</text>
    {Array.from({ length: cap }, (_, i) => {
      const cx = SEATS.x + (i % g.cols) * g.cw, cy = SEATS.y + Math.floor(i / g.cols) * g.ch;
      return <rect key={i} x={cx + 2} y={cy + 2} width={g.cw - 4} height={g.ch - 4} rx="6" fill="#2f2550" stroke="#3b2f66" strokeWidth="1.5" strokeDasharray={map.size > i ? undefined : "4 3"} />;
    })}
    {!sim.fits && <g><rect x={ROOM.x + 40} y={ROOM.y + 140} width={ROOM.w - 80} height="70" rx="10" fill="#ff6f61" />
      <text x={ROOM.x + ROOM.w / 2} y={ROOM.y + 172} textAnchor="middle" fontSize="22" fill="#241b3a">MODEL DOESN'T FIT</text>
      <text x={ROOM.x + ROOM.w / 2} y={ROOM.y + 195} textAnchor="middle" fontSize="15" fill="#241b3a">needs {gb(sim.W)} · GPU memory {gb(total)}</text></g>}

    {/* memory bar */}
    <text x={bx} y={by - 8} fontSize="14" fill="#fff4e0">GPU memory {gb(total)}</text>
    <rect x={bx} y={by} width={bw} height="26" rx="4" fill="#3b2f66" />
    <rect x={bx} y={by} width={px(wB)} height="26" rx="4" fill={sim.fits ? "#c4a7ff" : "#ff6f61"} data-inspect={`Model weights: ${gb(sim.W)}`} />
    {sim.fits && <>
      <rect x={bx + px(wB)} y={by} width={px(used2)} height="26" fill="#6ee7b7" data-inspect={`Notes in use (KV cache): ${gb(used2)}`} />
      <rect x={bx + px(wB) + px(used2)} y={by} width={px(reservedEmpty)} height="26" fill="url(#hatch)" data-inspect={`Reserved but empty: ${gb(reservedEmpty)}`} />
    </>}
    <g fontSize="14" fill="#bfb2e0">
      <rect x={bx} y={by + 36} width="10" height="10" fill="#c4a7ff" /><text x={bx + 14} y={by + 45}>model {gb(sim.W)}</text>
      <rect x={bx + 125} y={by + 36} width="10" height="10" fill="#6ee7b7" /><text x={bx + 139} y={by + 45}>notes {gb(used2)}</text>
      <rect x={bx + 250} y={by + 36} width="10" height="10" fill="url(#hatch)" /><text x={bx + 264} y={by + 45}>reserved, empty {gb(reservedEmpty)}</text>
    </g>

    {/* the exit */}
    <rect x="752" y="18" width="236" height="404" rx="12" fill="#2f2550" stroke="#54468a" strokeWidth="2" />
    <image href={emote("faceHappy")} x="768" y="30" width="26" height="31" />
    <text x="800" y="54" fontSize="22" fill="#6ee7b7">{happyN}</text>
    <image href={emote("faceAngry")} x="860" y="30" width="26" height="31" />
    <text x="892" y="54" fontSize="22" fill="#ff6f61">{sadN}</text>
    <text x="976" y="84" textAnchor="end" fontSize="14" fill="#bfb2e0">served {sim.finished.length}</text>

    {/* customers (keyed, so they glide between zones) */}
    {[...pos.values()].map(({ r, p }) => <g key={r.c.id} className="i-cust" style={{ transform: `translate(${p.x}px, ${p.y}px)`, opacity: p.fade ? 0 : 1 }}>
      <image href={look(r.c.id, seed)} width={p.s} height={p.s} />
      {p.tag && <image href={emote(p.tag)} x={p.s * 0.55} y={-p.s * 0.35} width={p.s * 0.5} height={p.s * 0.6} />}
      {p.prog !== undefined && <g transform={`translate(${p.s + 4}, ${p.s * 0.5 - 5})`}>
        <rect width={Math.max(20, (g.cw - p.s - 16))} height="10" rx="3" fill="#3b2f66" />
        <rect width={Math.max(20, (g.cw - p.s - 16)) * Math.min(1, p.prog)} height="10" rx="3" fill={p.phase === "prefill" ? "#7cc8ff" : "#6ee7b7"} />
      </g>}
    </g>)}
  </svg>;
}
