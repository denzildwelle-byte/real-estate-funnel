"use client";

import { useCallback, useMemo, useState } from "react";
import type { MoveDirection, PipelineView, Prospect, Stage } from "@/lib/ghl/types";
import StageColumn from "./StageColumn";
import ProspectForm, { type ProspectFormValues } from "./ProspectForm";

type ModalState = { mode: "create" } | { mode: "edit"; prospect: Prospect } | null;

type ByStage = Record<string, Prospect[]>;

interface Toast {
  id: number;
  message: string;
  // present when the action is undoable
  undo?: () => void;
  tone: "info" | "error";
}

export default function FunnelBoard({ initialView }: { initialView: PipelineView }) {
  const stages = initialView.pipeline.stages;
  const [byStage, setByStage] = useState<ByStage>(initialView.prospectsByStage);
  const [busy, setBusy] = useState<Set<string>>(new Set());
  const [toast, setToast] = useState<Toast | null>(null);
  const [modal, setModal] = useState<ModalState>(null);

  const stageById = useMemo(() => Object.fromEntries(stages.map((s) => [s.id, s])), [stages]);

  const setBusyFor = (id: string, on: boolean) =>
    setBusy((prev) => {
      const n = new Set(prev);
      on ? n.add(id) : n.delete(id);
      return n;
    });

  const showToast = (t: Omit<Toast, "id">) => {
    const id = Date.now();
    setToast({ ...t, id });
    window.setTimeout(() => setToast((cur) => (cur?.id === id ? null : cur)), t.tone === "error" ? 5000 : 6000);
  };

  // Apply a move locally (optimistic). Returns a function that restores prior state.
  const applyLocalMove = useCallback(
    (prospect: Prospect, fromStageId: string, toStageId: string | null): (() => void) => {
      const prevByStage = byStage;
      setByStage((cur) => {
        const next: ByStage = { ...cur };
        next[fromStageId] = (cur[fromStageId] ?? []).filter((p) => p.id !== prospect.id);
        if (toStageId) {
          const moved = { ...prospect, stageId: toStageId };
          // newest-first: a freshly-moved card surfaces to the top of its new stage
          next[toStageId] = [moved, ...(cur[toStageId] ?? [])];
        }
        return next;
      });
      return () => setByStage(prevByStage);
    },
    [byStage]
  );

  const callMove = async (id: string, direction: MoveDirection) => {
    const res = await fetch(`/api/prospects/${id}/move`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ direction }),
    });
    if (!res.ok) {
      const { error } = await res.json().catch(() => ({ error: "Move failed" }));
      throw new Error(error || "Move failed");
    }
    return res.json() as Promise<{ archived: boolean }>;
  };

  const move = async (prospect: Prospect, direction: MoveDirection) => {
    if (busy.has(prospect.id)) return;
    const from = stageById[prospect.stageId];
    if (!from) return;

    const isLast = from.order === stages.length - 1;
    const isFirst = from.order === 0;
    if (direction === "back" && isFirst) return; // Q10 guard (button is disabled/hidden too)

    const willArchive = direction === "next" && isLast; // Q9
    const targetStageId = willArchive
      ? null
      : stages[from.order + (direction === "next" ? 1 : -1)].id;

    // Q11: move instantly (optimistic), no confirmation prompt.
    const revert = applyLocalMove(prospect, from.id, targetStageId);
    setBusyFor(prospect.id, true);

    try {
      await callMove(prospect.id, direction);
      if (willArchive) {
        showToast({ tone: "info", message: `${prospect.name} archived from Closed.` });
      } else {
        const toName = stageById[targetStageId!]?.name ?? "next stage";
        // Q11: undo affordance instead of a confirm dialog.
        showToast({
          tone: "info",
          message: `${prospect.name} moved to ${toName}.`,
          undo: async () => {
            setToast(null);
            await move({ ...prospect, stageId: targetStageId! }, direction === "next" ? "back" : "next");
          },
        });
      }
    } catch (e: any) {
      // Q14: auto-revert the card and surface the error.
      revert();
      showToast({ tone: "error", message: e?.message ? `Couldn’t move ${prospect.name}: ${e.message}` : `Couldn’t move ${prospect.name}.` });
    } finally {
      setBusyFor(prospect.id, false);
    }
  };

  // Create a lead: POST then insert at the top of its stage (newest-first, Q8).
  const createProspect = async (values: ProspectFormValues) => {
    const res = await fetch(`/api/prospects`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });
    if (!res.ok) {
      const { error } = await res.json().catch(() => ({ error: "Create failed" }));
      throw new Error(error || "Create failed");
    }
    const { prospect } = (await res.json()) as { prospect: Prospect };
    setByStage((cur) => ({
      ...cur,
      [prospect.stageId]: [prospect, ...(cur[prospect.stageId] ?? [])],
    }));
    setModal(null);
    showToast({ tone: "info", message: `${prospect.name} added to ${stageById[prospect.stageId]?.name ?? "the funnel"}.` });
  };

  // Update a lead's data fields: PATCH then replace it in place within its stage.
  const updateProspect = async (id: string, values: ProspectFormValues) => {
    const res = await fetch(`/api/prospects/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: values.name,
        propertyType: values.propertyType,
        budget: values.budget,
        email: values.email,
        phone: values.phone,
      }),
    });
    if (!res.ok) {
      const { error } = await res.json().catch(() => ({ error: "Update failed" }));
      throw new Error(error || "Update failed");
    }
    const { prospect } = (await res.json()) as { prospect: Prospect };
    setByStage((cur) => ({
      ...cur,
      [prospect.stageId]: (cur[prospect.stageId] ?? []).map((p) => (p.id === prospect.id ? prospect : p)),
    }));
    setModal(null);
    showToast({ tone: "info", message: `${prospect.name} updated.` });
  };

  return (
    <>
      <div className="mb-4 flex justify-end">
        <button
          onClick={() => setModal({ mode: "create" })}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700"
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden><path d="M12 5v14M5 12h14" /></svg>
          Add lead
        </button>
      </div>

      {/* Desktop: horizontal scroll of fixed columns. Mobile: vertical stack. */}
      <div className="board-scroll flex flex-col gap-4 md:flex-row md:gap-4 md:overflow-x-auto md:pb-4">
        {stages.map((stage: Stage) => (
          <StageColumn
            key={stage.id}
            stage={stage}
            isFirst={stage.order === 0}
            isLast={stage.order === stages.length - 1}
            prospects={byStage[stage.id] ?? []}
            busyIds={busy}
            onMove={move}
            onEdit={(p) => setModal({ mode: "edit", prospect: p })}
          />
        ))}
      </div>

      {toast && (
        <div
          role="status"
          className={`fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-lg px-4 py-2.5 text-sm shadow-lg ring-1 ${
            toast.tone === "error"
              ? "bg-red-600 text-white ring-red-700"
              : "bg-slate-900 text-white ring-slate-800"
          }`}
        >
          <span>{toast.message}</span>
          {toast.undo && (
            <button
              onClick={toast.undo}
              className="rounded bg-white/15 px-2 py-1 text-xs font-semibold hover:bg-white/25"
            >
              Undo
            </button>
          )}
        </div>
      )}

      {modal && (
        <ProspectForm
          stages={stages}
          defaultStageId={stages[0].id}
          prospect={modal.mode === "edit" ? modal.prospect : undefined}
          onClose={() => setModal(null)}
          onSubmit={(values) =>
            modal.mode === "edit"
              ? updateProspect(modal.prospect.id, values)
              : createProspect(values)
          }
        />
      )}
    </>
  );
}
