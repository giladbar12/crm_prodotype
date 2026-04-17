"use client";

import type { ReactNode } from "react";

/**
 * PageHeader — the drawing-set title block that sits at the top of every view.
 *
 * Layout: [ sheet plate | title area | meta strip | head action ]
 *   - sheet plate : A.01, A.02, … drawing number + "X of Y"
 *   - title area  : mono crumb + serif italic h1 (with optional accent)
 *   - meta strip  : small KV cells (Rev / Date / Scale by default)
 *   - head action : optional action slot (primary button, select, etc.)
 *
 * The meta strip and sheet plate use drafting conventions; the h1 uses
 * Instrument Serif italic, deliberately contrasting the industrial mono.
 */

export interface HeaderMeta {
  k: string;
  v: ReactNode;
  accent?: boolean;
}

interface PageHeaderProps {
  sheet: string;          // e.g. "A.01"
  sheetOf?: string;       // e.g. "01 OF 04" — display-only
  crumbs: ReactNode;      // e.g. <>SECTOR / <span className="amber">HOME</span></>
  title: ReactNode;       // plain text or with <span className="ink-accent"> for amber
  meta?: HeaderMeta[];    // optional; defaults to Rev A / today / 1:1
  action?: ReactNode;     // optional right-side action slot
}

function defaultMeta(): HeaderMeta[] {
  const today = new Date();
  const d = `${String(today.getDate()).padStart(2, "0")}·${today
    .toLocaleString("en-US", { month: "short" })
    .toUpperCase()}·${String(today.getFullYear()).slice(-2)}`;
  return [
    { k: "Rev", v: "A", accent: true },
    { k: "Date", v: d },
    { k: "Scale", v: "1:1" },
  ];
}

export default function PageHeader({
  sheet,
  sheetOf,
  crumbs,
  title,
  meta,
  action,
}: PageHeaderProps) {
  const metaRows = meta ?? defaultMeta();

  return (
    <div className="page-head">
      <div className="sheet-plate">
        <span className="plate-top">Sheet</span>
        <span className="plate-num">{sheet}</span>
        {sheetOf && <span className="plate-of">{sheetOf}</span>}
      </div>

      <div className="title-area">
        <span className="crumb">
          <span className="crosshair" style={{ color: "var(--amber)" }} />
          {crumbs}
        </span>
        <h1>{title}</h1>
      </div>

      <div className="meta-strip">
        {metaRows.map((m, i) => (
          <div key={i}>
            <span className="m-k">{m.k}</span>
            <span className={`m-v ${m.accent ? "amber" : ""}`}>{m.v}</span>
          </div>
        ))}
      </div>

      {action && <div className="head-action">{action}</div>}
    </div>
  );
}
