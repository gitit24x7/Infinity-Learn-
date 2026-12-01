/* Optional mastery: the player's solution among sampled configurations.
   Axes span the 3rd–97th percentile (plus the player's point) so a few extreme
   configurations don't squash the rest; extreme points are pinned to the edges. */
import { useMemo } from "react";
import { clamp } from "../data/physics";
import { passes, sampleSpace } from "../engine/sample";
import type { Metrics, Puzzle } from "../types";

export function DistChart({ pz, mine }: { pz: Puzzle; mine: Metrics }) {
  const ch = pz.chart!;
  const pts = useMemo(() => sampleSpace(pz).map(p => { const m = pz.sim(p).m; return { x: m[ch.x], y: m[ch.y], ok: passes(pz, m) }; }).filter(p => isFinite(p.x) && isFinite(p.y)), [pz, ch]);
  const q = (a: number[], t: number) => { const s = a.slice().sort((u, v) => u - v); return s[clamp(Math.round(t * (s.length - 1)), 0, s.length - 1)]; };
  const xs = pts.map(p => p.x), ys = pts.map(p => p.y);
  const xmin = Math.min(q(xs, .03), mine[ch.x]), xmax = Math.max(q(xs, .97), mine[ch.x]), ymin = Math.min(q(ys, .03), mine[ch.y]), ymax = Math.max(q(ys, .97), mine[ch.y]);
  const x0 = 56, x1 = 620, y0 = 230, y1 = 16;
  const sx = (v: number) => x0 + (xmax === xmin ? 0.5 : clamp((v - xmin) / (xmax - xmin), 0, 1)) * (x1 - x0);
  const sy = (v: number) => y0 - (ymax === ymin ? 0.5 : clamp((v - ymin) / (ymax - ymin), 0, 1)) * (y0 - y1);
  const f2 = (v: number) => Math.abs(v) >= 100 ? Math.round(v).toLocaleString("en-US") : String(+v.toPrecision(3));
  const ok = pts.filter(p => p.ok).length;
  return <div>
    <h3 className="mt-5 mb-1 text-lg">Where your solution sits</h3>
    <p className="font-sans text-sm text-ink-3">Every dot is one sampled configuration ({pts.length} in all); teal ones meet every goal ({ok}). Extreme values are pinned to the chart's edges. Optional: is there a more elegant one?</p>
    <div className="card viz p-2">
      <svg viewBox="0 0 640 268" role="img" aria-label="distribution of possible solutions">
        <line x1={x0} y1={y0} x2={x1} y2={y0} className="s-ink" /><line x1={x0} y1={y0} x2={x0} y2={y1} className="s-ink" />
        <text x={x0} y={y0 + 14} fontSize={10} className="mono">{f2(xmin)}</text><text x={x1 - 40} y={y0 + 14} fontSize={10} className="mono">{f2(xmax)}</text>
        <text x={4} y={y0} fontSize={10} className="mono">{f2(ymin)}</text><text x={4} y={y1 + 8} fontSize={10} className="mono">{f2(ymax)}</text>
        <text x={(x0 + x1) / 2 - 50} y={y0 + 30} fontSize={12} className="t-muted">{ch.xl}</text><text x={x0 + 6} y={y1 + 4} fontSize={12} className="t-muted">{ch.yl}</text>
        {pts.map((p, i) => <circle key={i} cx={sx(p.x)} cy={sy(p.y)} r={p.ok ? 4 : 2.5} className={p.ok ? "f-flow" : "f-soft"} opacity={p.ok ? 0.8 : 0.6} />)}
        <circle cx={sx(mine[ch.x])} cy={sy(mine[ch.y])} r={9} fill="none" className="s-pile" strokeWidth={2.5} />
        <text x={sx(mine[ch.x]) + 12} y={sy(mine[ch.y]) - 8} fontSize={12} className="t-pile">you</text>
      </svg>
    </div>
  </div>;
}
