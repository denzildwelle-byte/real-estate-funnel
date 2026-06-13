"use client";

import { useState } from "react";
import type { MoveDirection, Prospect, Stage } from "@/lib/ghl/types";
import { ACCENT_CLASSES, RULES } from "@/lib/ghl/config";
import ProspectCard from "./ProspectCard";

export default function StageColumn({
  stage, prospects, isFirst, isLast, busyIds, onMove, onEdit,
}: {
  stage: Stage;
  prospects: Prospect[];
  isFirst: boolean;
  isLast: boolean;
  busyIds: Set<string>;
  onMove: (p: Prospect, dir: MoveDirection) => void;
  onEdit: (p: Prospect) => void;
}) {
  // Q16: mobile stages start collapsed. On md+ the column is always expanded.
  const [openOnMobile, setOpenOnMobile] = useState(!RULES.mobileCollapsedByDefault);
  const accent = ACCENT_CLASSES[stage.accent];
  const count = prospects.length;
  const countLabel = `${count} ${count === 1 ? "prospect" : "prospects"}`; // fixes "1 prospects"

  return (
    <section className="w-full shrink-0 md:w-[300px]">
      {/* Sticky header (Q19). Tap toggles collapse on mobile only. */}
      <div
        className={`sticky top-0 z-10 rounded-lg border border-slate-200 border-t-4 ${accent.topBorder} bg-white px-4 py-3 shadow-sm`}
      >
        <button
          type="button"
          onClick={() => setOpenOnMobile((v) => !v)}
          className="flex w-full items-center justify-between md:cursor-default"
          aria-expanded={openOnMobile}
        >
          <span className="flex items-center gap-2">
            <span className={`h-2.5 w-2.5 rounded-full ${accent.dot}`} aria-hidden />
            <span className="font-semibold text-slate-900">{stage.name}</span>
          </span>
          <span className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-500">{countLabel}</span>
            <svg
              className={`h-4 w-4 text-slate-400 transition-transform md:hidden ${openOnMobile ? "rotate-180" : ""}`}
              viewBox="0 0 20 20" fill="currentColor" aria-hidden
            >
              <path fillRule="evenodd" d="M5.23 7.21a.75.75 0 011.06.02L10 10.94l3.71-3.71a.75.75 0 111.06 1.06l-4.24 4.25a.75.75 0 01-1.06 0L5.21 8.29a.75.75 0 01.02-1.08z" clipRule="evenodd" />
            </svg>
          </span>
        </button>
      </div>

      {/* Body: hidden when collapsed on mobile, always shown on md+. */}
      <div className={`mt-3 space-y-3 ${openOnMobile ? "block" : "hidden"} md:block`}>
        {count === 0 ? (
          // Q13: empty-state pattern taken from the Figma (dashed placeholder).
          <div className="flex h-28 items-center justify-center rounded-lg border-2 border-dashed border-slate-200 text-sm text-slate-400">
            No prospects
          </div>
        ) : (
          prospects.map((p) => (
            <ProspectCard
              key={p.id}
              prospect={p}
              isFirst={isFirst}
              isLast={isLast}
              busy={busyIds.has(p.id)}
              onNext={() => onMove(p, "next")}
              onBack={() => onMove(p, "back")}
              onEdit={() => onEdit(p)}
            />
          ))
        )}
      </div>
    </section>
  );
}
