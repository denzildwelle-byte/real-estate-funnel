"use client";

import type { Prospect } from "@/lib/ghl/types";

function Icon({ path }: { path: string }) {
  return (
    <svg className="h-4 w-4 shrink-0 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={path} />
    </svg>
  );
}
const HOME = "M3 9.5 12 3l9 6.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1V9.5Z";
const MAIL = "M4 5h16v14H4zM4 6l8 6 8-6";
const PHONE = "M4 4h4l2 5-2.5 1.5a11 11 0 0 0 6 6L15 14l5 2v4a1 1 0 0 1-1 1A16 16 0 0 1 3 5a1 1 0 0 1 1-1Z";

export default function ProspectCard({
  prospect, isFirst, isLast, busy, onNext, onBack, onEdit,
}: {
  prospect: Prospect;
  isFirst: boolean;
  isLast: boolean;
  busy: boolean;
  onNext: () => void;
  onBack: () => void;
  onEdit: () => void;
}) {
  const nextLabel = isLast ? "Archive" : "Next"; // Q9: final stage archives

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition-shadow hover:shadow-md">
      <div className="mb-3 flex items-center gap-2.5">
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-500 text-white">
          <svg className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
            <path d="M12 12a4 4 0 1 0-4-4 4 4 0 0 0 4 4Zm0 2c-3.3 0-8 1.7-8 5v1h16v-1c0-3.3-4.7-5-8-5Z" />
          </svg>
        </span>
        <h3 className="font-semibold text-slate-900">{prospect.name}</h3>
        <button
          onClick={onEdit}
          disabled={busy}
          className="ml-auto rounded-md p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50"
          aria-label={`Edit ${prospect.name}`}
          title="Edit"
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M12 20h9" />
            <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
          </svg>
        </button>
      </div>

      <dl className="space-y-2 text-sm text-slate-600">
        <div className="flex items-center gap-2"><Icon path={HOME} /><span>{prospect.propertyType}</span></div>
        <div className="flex items-center gap-2">
          <span className="w-4 text-center font-semibold text-slate-400">$</span>
          <span>{prospect.budgetLabel}</span>
        </div>
        <div className="flex items-center gap-2"><Icon path={MAIL} /><span className="truncate">{prospect.email}</span></div>
        <div className="flex items-center gap-2"><Icon path={PHONE} /><span>{prospect.phone}</span></div>
      </dl>

      <div className="mt-4 flex gap-2">
        {/* Q10: first stage has no Back (Figma hides it; client wrote "disable").
            Rendering a full-width Next matches the Figma. To instead show a
            disabled Back button, render it with `disabled` rather than omitting. */}
        {!isFirst && (
          <button
            onClick={onBack}
            disabled={busy}
            className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-slate-100 px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-200 disabled:opacity-50"
          >
            <span aria-hidden>‹</span> Back
          </button>
        )}
        <button
          onClick={onNext}
          disabled={busy}
          className={`flex items-center justify-center gap-1 rounded-lg px-3 py-2 text-sm font-semibold text-white transition-colors disabled:opacity-50 ${
            isFirst ? "w-full" : "flex-1"
          } bg-blue-600 hover:bg-blue-700`}
        >
          {nextLabel} <span aria-hidden>›</span>
        </button>
      </div>
    </article>
  );
}
