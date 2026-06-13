"use client";

import { useEffect, useRef, useState } from "react";
import type { Prospect, Stage } from "@/lib/ghl/types";

export interface ProspectFormValues {
  name: string;
  propertyType: string;
  budget: number | null;
  email: string;
  phone: string;
  stageId: string;
}

/**
 * Modal form used for BOTH creating a lead and editing an existing one.
 * - Create: `prospect` is undefined; the stage selector is shown.
 * - Edit:   `prospect` is provided; stage is fixed (moves go through the board).
 */
export default function ProspectForm({
  stages,
  prospect,
  defaultStageId,
  onClose,
  onSubmit,
}: {
  stages: Stage[];
  prospect?: Prospect;
  defaultStageId: string;
  onClose: () => void;
  onSubmit: (values: ProspectFormValues) => Promise<void>;
}) {
  const isEdit = Boolean(prospect);
  const [name, setName] = useState(prospect?.name ?? "");
  const [propertyType, setPropertyType] = useState(prospect?.propertyType ?? "");
  const [budget, setBudget] = useState<string>(prospect?.budget != null ? String(prospect.budget) : "");
  const [email, setEmail] = useState(prospect?.email ?? "");
  const [phone, setPhone] = useState(prospect?.phone ?? "");
  const [stageId, setStageId] = useState(prospect?.stageId ?? defaultStageId);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const firstFieldRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    firstFieldRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (!name.trim()) {
      setError("Name is required.");
      return;
    }
    const trimmedBudget = budget.trim();
    const budgetNum = trimmedBudget === "" ? null : Number(trimmedBudget);
    if (budgetNum != null && (!Number.isFinite(budgetNum) || budgetNum < 0)) {
      setError("Budget must be a non-negative number.");
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await onSubmit({
        name: name.trim(),
        propertyType: propertyType.trim(),
        budget: budgetNum,
        email: email.trim(),
        phone: phone.trim(),
        stageId,
      });
    } catch (err: any) {
      setError(err?.message ?? "Something went wrong.");
      setSaving(false);
    }
  };

  const field = "w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";
  const label = "block text-xs font-medium text-slate-600 mb-1";

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-0 sm:items-center sm:p-4"
      onMouseDown={onClose}
    >
      <div
        className="w-full max-w-md rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl"
        onMouseDown={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={isEdit ? "Edit lead" : "Add lead"}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">{isEdit ? "Edit lead" : "Add lead"}</h2>
          <button onClick={onClose} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600" aria-label="Close">
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </div>

        <form onSubmit={submit} className="space-y-3">
          <div>
            <label className={label} htmlFor="pf-name">Name *</label>
            <input id="pf-name" ref={firstFieldRef} className={field} value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <label className={label} htmlFor="pf-type">Property type</label>
            <input id="pf-type" className={field} value={propertyType} onChange={(e) => setPropertyType(e.target.value)} placeholder="3BR Downtown Condo" />
          </div>
          <div>
            <label className={label} htmlFor="pf-budget">Budget (USD)</label>
            <input id="pf-budget" className={field} type="number" min="0" step="1000" value={budget} onChange={(e) => setBudget(e.target.value)} placeholder="450000" />
          </div>
          <div>
            <label className={label} htmlFor="pf-email">Email</label>
            <input id="pf-email" className={field} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@email.com" />
          </div>
          <div>
            <label className={label} htmlFor="pf-phone">Phone</label>
            <input id="pf-phone" className={field} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="555-0100" />
          </div>
          {!isEdit && (
            <div>
              <label className={label} htmlFor="pf-stage">Stage</label>
              <select id="pf-stage" className={field} value={stageId} onChange={(e) => setStageId(e.target.value)}>
                {stages.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
          )}

          {error && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 ring-1 ring-red-200">{error}</p>}

          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100">Cancel</button>
            <button type="submit" disabled={saving} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50">
              {saving ? "Saving…" : isEdit ? "Save changes" : "Add lead"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
