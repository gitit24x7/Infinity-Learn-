/* =====================================================================
   RENDERERS — one SVG component per visualisation type, drawn for
   progress f ∈ [0,1]. Elements with data-inspect show their live
   numbers when hovered or tapped (see components/Tip.tsx).
   Amber elements carry the class "is-pile" so the "Why didn't that
   work?" replay can make the bottleneck pulse.
   ===================================================================== */
import type { ReactNode } from "react";
import { clamp, sum } from "../data/physics";
import type { Dist, Viz, WordItem } from "../types";

export const W = 640;
const Svg = ({ h, children }: { h: number; children: ReactNode }) => <svg viewBox={`0 0 ${W} ${h}`} role="img" aria-label="simulation view">{children}</svg>;
/** SVG text; `c` adds colour/mono classes */
const T = ({ x, y, c = "", fs = 12, children, ...rest }: { x: number; y: number; c?: string; fs?: number; children: ReactNode; textAnchor?: "start" | "middle" | "end"; transform?: string }) =>
  <text x={x} y={y} fontSize={fs} className={c} {...rest}>{children}</text>;
export const kindCls = (k: string) => ({ flow: "f-flow", pile: "f-pile is-pile", ink: "f-ink", soft: "f-soft", faint: "f-faint" } as Record<string, string>)[k] || "f-soft";
const r2 = (v: number) => +v.toFixed(2);

/* ---- token stream over time (Ch1) ---- */
function Stream({ v, f }: { v: Extract<Viz, { type: "stream" }>; f: number }) {
  const rowH = 64, h = 40 + v.lanes.length * rowH, x0 = 120, x1 = 620, sx = (t: number) => x0 + (t / v.tmax) * (x1 - x0), now = f * v.tmax;
  const step = v.tmax > 12 ? 2 : 1, ticks: number[] = []; for (let t = 0; t <= v.tmax + 1e-9; t += step) ticks.push(t);
  return <Svg h={h}>
    {ticks.map(t => <g key={t}><line x1={sx(t)} x2={sx(t)} y1={24} y2={h - 10} className="s-faint" strokeWidth={0.5} /><T x={sx(t) - 6} y={16} c="mono" fs={10}>{t}s</T></g>)}
    {v.lanes.map((L, i) => {
      const y = 34 + i * rowH, produced = clamp(Math.floor((now - L.ttft) / L.tpot), 0, L.n), group = Math.max(1, Math.ceil(L.n / 70)), cells = Math.ceil(produced / group);
      return <g key={i}>
        <T x={8} y={y + 22} c="t-ink">{L.label}</T><T x={8} y={y + 38} c="mono t-muted" fs={10}>{produced}/{L.n} tokens</T>
        <rect x={x0} y={y + 8} width={sx(Math.max(0, Math.min(now, L.ttft))) - x0} height={22} className="f-soft" data-inspect={`Waiting for the first token: ${L.ttft.toFixed(2)} s (reading the prompt)`} />
        {now < L.ttft && now > 0 && <T x={x0 + 4} y={y + 23} fs={10}>reading prompt…</T>}
        {Array.from({ length: cells }, (_, k) => { const t0 = L.ttft + k * group * L.tpot, t1 = Math.min(L.ttft + (k + 1) * group * L.tpot, L.ttft + L.n * L.tpot);
          return <rect key={k} x={sx(t0) + 0.4} y={y + 8} width={Math.max(0.8, sx(t1) - sx(t0) - 0.8)} height={22} rx={1.5} className="f-flow"
            data-inspect={`token${group > 1 ? "s " + (k * group + 1) + "–" + Math.min(L.n, (k + 1) * group) : " " + (k + 1)}, finished at ${t1.toFixed(2)} s`} />; })}
        {L.deadline != null && <><line x1={sx(L.deadline)} x2={sx(L.deadline)} y1={y + 2} y2={y + 36} className="s-pile" strokeWidth={2} strokeDasharray="4 3" /><T x={sx(L.deadline) + 3} y={y + 48} c="t-pile" fs={10}>limit {L.deadline} s</T></>}
        {group > 1 && <T x={x1 - 120} y={y + 48} c="t-muted" fs={10}>each block = {group} tokens</T>}
      </g>;
    })}
    {v.deadline != null && <><line x1={sx(v.deadline)} x2={sx(v.deadline)} y1={24} y2={h - 10} className="s-pile" strokeWidth={2} strokeDasharray="4 3" /><T x={sx(v.deadline) + 3} y={h - 12} c="t-pile" fs={10}>{v.deadline} s limit</T></>}
    <line x1={sx(now)} x2={sx(now)} y1={24} y2={h - 10} className="s-ink" />
  </Svg>;
}

/* ---- GPU memory columns (Ch2, Ch4, Ch7) ---- */
function Gpus({ v, f }: { v: Extract<Viz, { type: "gpus" }>; f: number }) {
  const maxCap = Math.max(...v.gpus.map(g => Math.max(g.cap, sum(g.parts.map(p => p.v))))), top = 30, sc = 200 / maxCap;
  const n = v.gpus.length, bw = Math.min(120, 440 / n), gap = (W - 60 - n * bw) / (n + 1);
  return <Svg h={270}>{v.gpus.map((g, i) => {
    const x = 40 + gap + i * (bw + gap), base = top + 200; let y = base, acc = 0; const used = sum(g.parts.map(p => p.v));
    return <g key={i}>
      <rect x={x} y={base - g.cap * sc} width={bw} height={g.cap * sc} className="f-card s-ink" strokeWidth={1.2} data-inspect={`${g.label}: capacity ${g.cap} GB`} />
      {g.parts.map((p, j) => { const hgt = p.v * sc * f, over = acc + p.v > g.cap; acc += p.v; y -= hgt;
        return <g key={j}><rect x={x + 4} y={y} width={bw - 8} height={Math.max(0, hgt - 1)} rx={2} className={over ? "f-pile is-pile" : kindCls(p.kind)} opacity={p.kind === "soft" ? 1 : 0.9}
          data-inspect={`${p.label}: ${p.v.toFixed(2)} GB${over ? " (over capacity)" : ""}`} />
          {hgt > 16 && <T x={x + 8} y={y + 13} c={p.kind === "soft" ? "t-ink" : "t-paper"} fs={10.5}>{p.label}</T>}</g>; })}
      <T x={x} y={base + 18} c="t-ink">{g.label}</T><T x={x} y={base + 32} c={`mono ${used > g.cap ? "t-pile" : "t-muted"}`} fs={10.5}>{used.toFixed(1)} / {g.cap} GB</T>
    </g>; })}</Svg>;
}

/* ---- horizontal stacked bars with limit lines (many chapters) ---- */
function Bars({ v, f }: { v: Extract<Viz, { type: "bars" }>; f: number }) {
  const x0 = 170, x1 = 610, rowH = 54, h = 20 + v.rows.length * rowH + (v.heads ? 110 : 0);
  return <Svg h={h}>
    {v.rows.map((r, i) => {
      const fr = (val: number) => r.scale ? val * r.scale : val / v.max, y = 16 + i * rowH; let x = x0; const total = sum(r.parts.map(p => p.v));
      return <g key={i}>
        <T x={8} y={y + 20} c="t-ink">{r.label}</T>
        <rect x={x0} y={y + 6} width={x1 - x0} height={22} className="f-faint" rx={2} />
        {r.parts.map((p, j) => { const w = Math.max(0, Math.min(x1 - x, fr(p.v) * (x1 - x0) * f)); const px = x; x += w;
          return <g key={j}><rect x={px} y={y + 6} width={w} height={22} rx={2} className={kindCls(p.kind)} data-inspect={`${p.label}: ${+p.v.toFixed(3)} ${v.unit}`} />
            {w > 60 && <T x={px + 5} y={y + 21} c={p.kind === "soft" ? "t-ink" : "t-paper"} fs={10.5}>{p.label}</T>}</g>; })}
        {r.limit != null && (() => { const lx = x0 + Math.min(1, fr(r.limit)) * (x1 - x0); return <><line x1={lx} x2={lx} y1={y} y2={y + 34} className="s-pile" strokeWidth={2} strokeDasharray="4 3" /><T x={lx > x1 - 70 ? lx - 70 : lx + 3} y={y + 44} c="t-pile" fs={10}>{r.limitLabel ?? String(r.limit)}</T></>; })()}
        <T x={8} y={y + 36} c="mono t-muted" fs={10}>{r2(total).toLocaleString("en-US")} {r.scale ? "" : v.unit}</T>
      </g>; })}
    {v.heads && (() => { // query heads (dots) grouped onto shared key/value heads (squares)
      const y = 20 + v.rows.length * rowH, per = v.heads.q / v.heads.kv, gw = (W - 40) / v.heads.kv;
      return <g><T x={8} y={y + 8} c="t-muted" fs={10.5}>{`64 query heads → ${v.heads.kv} key/value head${v.heads.kv > 1 ? "s" : ""} (${per} queries share each)`}</T>
        {Array.from({ length: v.heads.kv }, (_, g) => { const cx = 20 + g * gw + gw / 2; return <g key={g}>
          {Array.from({ length: per }, (_, q) => { const qx = 20 + g * gw + (q + 0.5) * gw / per; return <g key={q}><circle cx={qx} cy={y + 26} r={Math.min(3, gw / per / 2.4)} className="f-ink" /><line x1={qx} y1={y + 29} x2={cx} y2={y + 66} className="s-faint" strokeWidth={0.5} /></g>; })}
          <rect x={cx - Math.min(8, gw / 2.5)} y={y + 66} width={Math.min(16, gw / 1.25)} height={14} className="f-flow" data-inspect="one shared key/value head: stored in the KV cache" /></g>; })}</g>; })()}
  </Svg>;
}

/* ---- slots/stages over time (Ch5, Ch12) ---- */
function Gantt({ v, f }: { v: Extract<Viz, { type: "gantt" }>; f: number }) {
  const x0 = 80, x1 = 620, rowH = Math.max(14, Math.min(26, 300 / v.rows.length)), h = 30 + v.rows.length * rowH, sx = (t: number) => x0 + t / v.tmax * (x1 - x0), now = f * v.tmax;
  return <Svg h={h + 6}>
    {v.rows.map((r, i) => { const y = 18 + i * rowH; return <g key={i}>
      <T x={6} y={y + rowH * 0.65} fs={10.5}>{r.label}</T><rect x={x0} y={y + 1} width={x1 - x0} height={rowH - 3} className="f-faint" />
      {r.segs.filter(s => s.s < now).map((s, j) => { const e = Math.min(s.e, now), w = sx(e) - sx(s.s);
        return <g key={j}><rect x={sx(s.s)} y={y + 1} width={Math.max(0.5, w - 0.6)} height={rowH - 3} rx={1.5} className={kindCls(s.kind)} opacity={s.kind === "pile" ? 0.75 : 0.92}
          data-inspect={s.kind === "pile" ? `idle: steps ${s.s}–${s.e}` : `${s.label || "work"}: steps ${s.s}–${s.e}`} />
          {s.label && w > 22 && <T x={sx(s.s) + 3} y={y + rowH * 0.65} c="t-paper" fs={10}>{s.label}</T>}</g>; })}
    </g>; })}
    {v.mark != null && <><line x1={sx(v.mark)} x2={sx(v.mark)} y1={10} y2={h - 8} className="s-pile" strokeWidth={2} strokeDasharray="4 3" /><T x={sx(v.mark) > x1 - 60 ? sx(v.mark) - 58 : sx(v.mark) + 3} y={h - 2} c="t-pile" fs={10}>limit {v.mark}</T></>}
    <line x1={sx(now)} x2={sx(now)} y1={10} y2={h - 8} className="s-ink" /><T x={x0} y={12} c="mono t-muted" fs={10}>{v.unit === "slot" ? "time slot" : "step"} {Math.round(now)}</T>
  </Svg>;
}

/* ---- memory cells (Ch6) ---- */
function Grid({ v, f }: { v: Extract<Viz, { type: "grid" }>; f: number }) {
  const cols = v.cols, cw = 36, rows = Math.ceil(v.cells.length / cols), x0 = (W - cols * cw) / 2, h = rows * cw + 50, shown = Math.ceil(f * v.cells.length), ly = 10 + rows * cw + 18;
  const legend: [string, string][] = [["f-flow", "holding tokens"], ["f-pilesoft", "reserved, unused"], ["f-pile", "failed"], ["f-faint", "free"]];
  return <Svg h={h}>
    {v.cells.map((c, i) => { const x = x0 + (i % cols) * cw, y = 10 + Math.floor(i / cols) * cw, vis = i < shown;
      const cls = !vis || c.k === "free" ? "f-faint" : c.k === "used" ? "f-flow" : c.k === "fail" ? "f-pile is-pile" : "f-pilesoft is-pile";
      return <g key={i}><rect x={x + 1.5} y={y + 1.5} width={cw - 3} height={cw - 3} rx={3} className={cls} opacity={vis && c.k === "used" ? 0.45 + 0.55 * ((c.o % 4) / 3) : 1}
        data-inspect={c.o < 0 ? "free cell" : `request ${c.o + 1}: ${c.k === "used" ? "holding tokens" : c.k === "fail" ? "outgrew its region" : "reserved but unused"}`} />
        {vis && c.o >= 0 && <T x={x + 12} y={y + 22} c={c.k === "used" ? "t-paper" : "t-ink"} fs={11}>{c.o + 1}</T>}
        {v.blk && vis && c.o >= 0 && i % v.blk === 0 && <line x1={x + 1} x2={x + 1} y1={y + 3} y2={y + cw - 3} className="s-ink" strokeWidth={2.5} />}</g>; })}
    {legend.map(([cls, l], i) => <g key={i}><rect x={x0 + i * 120} y={ly - 10} width={12} height={12} className={cls} /><T x={x0 + i * 120 + 16} y={ly}>{l}</T></g>)}
    {v.blk && <T x={x0 + 480} y={ly} fs={11}>▍ = block start</T>}
  </Svg>;
}

/* ---- line chart (Ch3, Ch4, Ch11) ---- */
function Curve({ v, f }: { v: Extract<Viz, { type: "curve" }>; f: number }) {
  const x0 = 56, x1 = 620, y0 = 230, y1 = 20, sx = (x: number) => x0 + x / v.xmax * (x1 - x0), sy = (y: number) => y0 - Math.min(y, v.ymax) / v.ymax * (y0 - y1);
  const cls = (k: string) => k === "pile" ? "s-pile is-pile" : k === "flow" ? "s-flow" : "s-faint";
  return <Svg h={272}>
    <line x1={x0} y1={y0} x2={x1} y2={y0} className="s-ink" /><line x1={x0} y1={y0} x2={x0} y2={y1} className="s-ink" />
    {[0, 1, 2, 3, 4].map(i => { const yv = v.ymax * i / 4, xv = v.xmax * i / 4; return <g key={i}><T x={6} y={sy(yv) + 4} c="mono" fs={10}>{+yv.toFixed(1)}</T>
      <T x={sx(xv) - 8} y={y0 + 14} c="mono" fs={10}>{Math.round(xv).toLocaleString("en-US")}</T>{i > 0 && <line x1={x0} x2={x1} y1={sy(yv)} y2={sy(yv)} className="s-faint" strokeWidth={0.5} />}</g>; })}
    <T x={(x0 + x1) / 2 - 40} y={y0 + 30} c="t-muted">{v.xl}</T><T x={x0 + 4} y={y1 - 6} c="t-muted">{v.yl}</T>
    {v.series.map((s, si) => { const n = Math.max(2, Math.ceil(s.pts.length * f)), last = s.pts[Math.min(n, s.pts.length) - 1];
      return <g key={si}><polyline points={s.pts.slice(0, n).map(([x, y]) => `${sx(x).toFixed(1)},${sy(y).toFixed(1)}`).join(" ")} fill="none" className={cls(s.kind)} strokeWidth={s.kind === "faint" ? 1.5 : 2.5} strokeDasharray={s.kind === "faint" ? "5 4" : undefined} />
        {last && <circle cx={sx(last[0])} cy={sy(last[1])} r={9} fill="transparent" data-inspect={`${s.label}: ${last[1].toFixed(2)} at ${Math.round(last[0])}`} />}
        <rect x={x1 - 190} y={y1 + 4 + si * 16} width={12} height={3} className={s.kind === "pile" ? "f-pile" : s.kind === "flow" ? "f-flow" : "f-soft"} /><T x={x1 - 172} y={y1 + 9 + si * 16} fs={10.5}>{s.label}</T></g>; })}
    {v.marker && (() => { const mx = sx(v.marker.x); return <g><line x1={mx} x2={mx} y1={y1} y2={y0} className="s-ink" strokeDasharray="2 3" /><T x={mx + 4} y={y1 + 60} c="t-ink mono" fs={11}>{v.marker.label}</T>
      {v.series.filter(s => s.kind !== "faint").map((s, i) => { const pt = s.pts.reduce((a, p) => Math.abs(p[0] - v.marker!.x) < Math.abs(a[0] - v.marker!.x) ? p : a);
        return <circle key={i} cx={mx} cy={sy(pt[1])} r={4} className={s.kind === "pile" ? "f-pile" : "f-flow"} data-inspect={`${s.label} ≈ ${pt[1].toFixed(2)}`} />; })}</g>; })()}
  </Svg>;
}

/* ---- speculative decoding rounds (Ch10) ---- */
function Spec({ v, f }: { v: Extract<Viz, { type: "spec" }>; f: number }) {
  const shown = Math.ceil(f * v.rounds.length), bw = 11, pad = 14; let x = 10, y = 22, passes = 0, toks = 0;
  const groups = v.rounds.slice(0, shown).map((r, gi) => { const gw = (r.k + 1) * bw + pad; if (x + gw > W - 10) { x = 10; y += 28; } const gx = x, gy = y; x += gw; passes++; toks += r.acc + 1;
    return <g key={gi}>{Array.from({ length: r.k }, (_, i) => { const ok = i < r.acc, rej = i === r.acc;
      return <rect key={i} x={gx + i * bw} y={gy} width={bw - 2} height={16} rx={2} className={ok ? "f-flow" : rej ? "f-pile is-pile" : "f-faint"} data-inspect={ok ? "draft guess accepted" : rej ? "first rejected guess: replaced by the big model's own token" : "discarded (after a rejection)"} />; })}
      <rect x={gx + r.k * bw} y={gy} width={bw - 2} height={16} rx={2} className="f-ink" data-inspect="token chosen by the big model itself in the same pass" /></g>; });
  const ly = y + 40;
  return <Svg h={ly + 34}>
    <T x={10} y={12} c="t-muted" fs={10.5}>each group = one check by the big model</T>{groups}
    {([["f-flow", "accepted guess", 10], ["f-pile", "rejected", 130], ["f-faint", "discarded", 220], ["f-ink", "big model's own token", 320]] as [string, string, number][]).map(([c, l, lx]) =>
      <g key={l}><rect x={lx} y={ly - 10} width={12} height={12} className={c} /><T x={lx + 16} y={ly}>{l}</T></g>)}
    <T x={10} y={ly + 22} c="t-ink" fs={11.5}>{`${toks} tokens from ${passes} big-model passes (${passes ? (toks / passes).toFixed(2) : "0"} per pass); without drafts it would take ${toks} passes.`}</T>
  </Svg>;
}

/* ---- probability bars (Ch13) ---- */
function ProbBlock({ items, r, x0, y0, wdt, hgt, title, samples, f }: { items: WordItem[]; r: Dist; x0: number; y0: number; wdt: number; hgt: number; title?: string; samples?: string[]; f: number }) {
  const bw = wdt / items.length, mx = Math.max(...r.raw, ...r.fin);
  return <g>
    {title && <T x={x0} y={y0 - 6} c="t-ink">{title}</T>}
    {items.map((it, i) => { const x = x0 + i * bw, hr = r.raw[i] / mx * hgt, hf = r.fin[i] / mx * hgt * f;
      return <g key={i}><rect x={x + 3} y={y0 + hgt - hr} width={bw - 6} height={hr} fill="none" className="s-faint" strokeDasharray="2 2" />
        <rect x={x + 3} y={y0 + hgt - hf} width={bw - 6} height={hf} rx={1.5} className={r.keep[i] ? (it.bad ? "f-pile is-pile" : "f-flow") : "f-faint"}
          data-inspect={`“${it.w}”: before ${(r.raw[i] * 100).toFixed(2)}%, after ${(r.fin[i] * 100).toFixed(2)}%${it.bad ? " (nonsense here)" : ""}${r.keep[i] ? "" : " (cut)"}`} />
        <T x={x + bw / 2} y={y0 + hgt + 10} fs={10} transform={`rotate(40 ${x + bw / 2} ${y0 + hgt + 10})`} c={it.bad ? "t-pile" : r.keep[i] ? "t-ink" : "t-muted"}>{it.w}</T></g>; })}
    {samples && <T x={x0} y={y0 + hgt + 64} c="t-ink mono" fs={11}>{"sampled: " + samples.slice(0, Math.ceil(f * samples.length)).join(" · ")}</T>}
  </g>;
}

/* ---- attention tiles, SRAM and HBM traffic (Ch11) ---- */
function Tiles({ v, f }: { v: Extract<Viz, { type: "tiles" }>; f: number }) {
  const S = 230, x0 = 16, y0 = 24, bx = 290, mx = 140, lx = bx + 40 / mx * 320;
  let inner: ReactNode;
  if (!v.on) inner = <rect x={x0} y={y0} width={S} height={S * f} className="f-pile is-pile" opacity={0.65} data-inspect={`the full score table: ${(v.N * v.N).toLocaleString("en-US")} numbers, written and read back`} />;
  else { const nr = v.N / v.br, nc = v.N / v.bc, th = S / nr, tw = S / nc, done = Math.floor(f * nr * nc), cr = Math.floor(done / nc), cc = done % nc;
    inner = <g><rect x={x0} y={y0} width={S} height={cr * th} className="f-flowsoft" />
      {cr < nr && <><rect x={x0} y={y0 + cr * th} width={cc * tw} height={th} className="f-flowsoft" /><rect x={x0 + cc * tw} y={y0 + cr * th} width={Math.max(tw, 1.5)} height={th} className="f-flow" data-inspect={`current tile: ${v.br} query rows × ${v.bc} key rows`} /></>}
      {nr <= 64 && Array.from({ length: nr - 1 }, (_, i) => <line key={i} x1={x0} x2={x0 + S} y1={y0 + (i + 1) * th} y2={y0 + (i + 1) * th} className="s-faint" strokeWidth={0.4} />)}</g>; }
  const fr = v.sramUse / v.sramCap;
  return <Svg h={270}>
    <T x={x0} y={14} c="t-muted" fs={10.5}>{"score table N × N" + (v.on ? " (processed tile by tile)" : " (written to main memory)")}</T>
    <rect x={x0} y={y0} width={S} height={S} className="f-faint s-ink" />{inner}
    <T x={bx} y={40} c="t-ink">on-chip SRAM (100 KB)</T><rect x={bx} y={48} width={320} height={22} className="f-faint" rx={2} />
    {v.on ? <><rect x={bx} y={48} width={Math.min(1, fr) * 320} height={22} rx={2} className={fr > 1 ? "f-pile is-pile" : "f-flow"} data-inspect={`one tile needs ${(v.sramUse / 1024).toFixed(1)} KB`} />
      <T x={bx} y={86} c={`mono ${fr > 1 ? "t-pile" : "t-muted"}`} fs={10.5}>{`${(v.sramUse / 1024).toFixed(1)} KB per tile${fr > 1 ? " — does not fit" : ""}`}</T></>
      : <T x={bx} y={86} c="t-muted" fs={10.5}>not used as a workspace</T>}
    <T x={bx} y={126} c="t-ink">main-memory (HBM) traffic</T>
    {([["standard", v.std, "pile"], ["yours", v.traffic, v.traffic > 40 ? "pile" : "flow"]] as [string, number, string][]).map(([l, val, k], i) => { const y = 136 + i * 34;
      return <g key={l}><rect x={bx} y={y} width={Math.min(1, val / mx) * 320 * f} height={20} rx={2} className={kindCls(k)} data-inspect={`${l}: ${val.toFixed(1)} MiB`} /><T x={bx} y={y + 32} c="mono" fs={10.5}>{`${l}: ${val.toFixed(1)} MiB`}</T></g>; })}
    <line x1={lx} x2={lx} y1={132} y2={204} className="s-pile" strokeDasharray="4 3" strokeWidth={2} /><T x={lx + 3} y={214} c="t-pile" fs={10}>40 MiB</T>
  </Svg>;
}

/* ---- prompt token strips (Ch9) ---- */
function Strip({ v, f }: { v: Extract<Viz, { type: "strip" }>; f: number }) {
  const x0 = 100, sx = (n: number) => n / v.total * 520;
  return <Svg h={170}>
    <T x={x0} y={16} c="t-muted" fs={10}>shared instructions (teal tint) · unique question (grey) · filled = being computed</T>
    {v.reqs.map((r, i) => { const y = 24 + i * 46; let x = x0, cum = 0;
      return <g key={i}><T x={8} y={y + 15} c="t-ink">request {i + 1}</T>
        {r.segs.map((s, j) => { const w = sx(s.n), px = x; x += w; const prog = s.cached ? 1 : clamp((f * v.total - cum) / s.n, 0, 1); if (!s.cached) cum += s.n;
          return <g key={j}><rect x={px} y={y} width={w - 2} height={22} rx={2} className={s.kind === "shared" ? "f-flowsoft" : "f-faint"}
            data-inspect={`${s.n.toLocaleString("en-US")} ${s.kind === "shared" ? "shared instruction" : "unique question"} tokens${s.cached ? " — reused from cache" : " — computed"}`} />
            {s.cached ? <T x={px + 6} y={y + 15} c="t-flow" fs={10.5}>reused from cache: no computation</T>
              : <rect x={px} y={y} width={Math.max(0, (w - 2) * prog)} height={22} rx={2} className={s.kind === "shared" ? "f-pile is-pile" : "f-ink"} opacity={0.8} />}</g>; })}</g>; })}
  </Svg>;
}

/** pick the renderer for a visualisation payload */
export function VizView({ v, f }: { v: Viz; f: number }) {
  switch (v.type) {
    case "stream": return <Stream v={v} f={f} />;
    case "gpus": return <Gpus v={v} f={f} />;
    case "bars": return <Bars v={v} f={f} />;
    case "gantt": return <Gantt v={v} f={f} />;
    case "grid": return <Grid v={v} f={f} />;
    case "curve": return <Curve v={v} f={f} />;
    case "spec": return <Spec v={v} f={f} />;
    case "tiles": return <Tiles v={v} f={f} />;
    case "strip": return <Strip v={v} f={f} />;
    case "probs": return <Svg h={250}><T x={20} y={14} c="t-muted" fs={10}>dashed = model's original probability · filled = after your settings</T><ProbBlock items={v.items} r={v.r} x0={20} y0={20} wdt={600} hgt={140} samples={v.samples} f={f} /></Svg>;
    case "probs2": return <Svg h={400}>{v.sets.map((s, i) => <ProbBlock key={i} items={s.items} r={s.r} x0={20} y0={30 + i * 195} wdt={600} hgt={110} title={s.title} f={f} />)}</Svg>;
  }
}
