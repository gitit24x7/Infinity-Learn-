/* Renders the content markup: [[glossaryKey|shown text]] becomes an
   "Explain this" button, **text** becomes bold. Everything else is plain text. */
import { Fragment, type ReactNode } from "react";
import { GLOSSARY } from "../data/glossary";
import { useGame } from "../store";

const RE = /\[\[([\w-]+)(?:\|([^\]]+))?\]\]|\*\*(.+?)\*\*/g;

export function Term({ k, children }: { k: string; children?: ReactNode }) {
  const { openTerm, drawer } = useGame();
  return (
    <button type="button" className="term" onClick={e => { e.stopPropagation(); openTerm(k, !!(drawer && (e.currentTarget as HTMLElement).closest("aside"))); }}>
      {children ?? GLOSSARY[k]?.t ?? k}
    </button>
  );
}

export function Md({ s }: { s: string }) {
  const out: ReactNode[] = []; let last = 0, i = 0;
  for (const m of s.matchAll(RE)) {
    if (m.index! > last) out.push(<Fragment key={i++}>{s.slice(last, m.index)}</Fragment>);
    if (m[1]) out.push(<Term key={i++} k={m[1]}>{m[2]}</Term>);
    else out.push(<b key={i++}>{m[3]}</b>);
    last = m.index! + m[0].length;
  }
  if (last < s.length) out.push(<Fragment key={i++}>{s.slice(last)}</Fragment>);
  return <>{out}</>;
}
