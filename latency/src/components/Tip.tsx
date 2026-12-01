/* "Inspect anything": any element with data-inspect shows its live numbers
   on hover (mouse) or tap (touch). One delegated listener serves the whole app. */
import { useEffect, useRef, useState } from "react";
import { clamp } from "../data/physics";

export function Tip() {
  const [tip, setTip] = useState<{ text: string; x: number; y: number } | null>(null);
  const timer = useRef(0);
  useEffect(() => {
    const at = (t: EventTarget | null) => (t instanceof Element ? t.closest("[data-inspect]") : null);
    const over = (e: PointerEvent) => { const t = at(e.target); if (t && e.pointerType === "mouse") setTip({ text: t.getAttribute("data-inspect")!, x: e.clientX, y: e.clientY }); };
    const out = (e: PointerEvent) => { if (at(e.target) && e.pointerType === "mouse") setTip(null); };
    const click = (e: MouseEvent) => { const t = at(e.target); if (!t) return; setTip({ text: t.getAttribute("data-inspect")!, x: e.clientX, y: e.clientY }); clearTimeout(timer.current); timer.current = window.setTimeout(() => setTip(null), 2600); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setTip(null); };
    document.addEventListener("pointerover", over); document.addEventListener("pointerout", out); document.addEventListener("click", click); document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerover", over); document.removeEventListener("pointerout", out); document.removeEventListener("click", click); document.removeEventListener("keydown", key); };
  }, []);
  if (!tip) return null;
  const w = Math.min(280, window.innerWidth - 24);
  return <div role="status" className="pointer-events-none fixed z-[60] max-w-[280px] rounded-lg bg-ink px-3 py-2 font-sans text-[0.82rem] leading-snug text-paper"
    style={{ left: clamp(tip.x + 12, 8, window.innerWidth - w - 8), top: clamp(tip.y + 14, 8, window.innerHeight - 80) }}>{tip.text}</div>;
}

/** short message near the top of the screen (e.g. "Batch A is full") */
export function flash(text: string) { window.dispatchEvent(new CustomEvent("latency-flash", { detail: text })); }
export function Flash() {
  const [t, setT] = useState<string | null>(null); const timer = useRef(0);
  useEffect(() => { const h = (e: Event) => { setT((e as CustomEvent<string>).detail); clearTimeout(timer.current); timer.current = window.setTimeout(() => setT(null), 1800); };
    window.addEventListener("latency-flash", h); return () => window.removeEventListener("latency-flash", h); }, []);
  return t ? <div role="status" className="fixed left-1/2 top-20 z-[60] -translate-x-1/2 rounded-lg bg-ink px-3 py-2 font-sans text-sm text-paper">{t}</div> : null;
}
