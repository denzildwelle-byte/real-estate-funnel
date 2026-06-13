// Shared display helpers. Kept adapter-agnostic so both the mock and live
// adapters (and any future surface) format identically.

/** Render a numeric budget as a compact label, e.g. 1_200_000 -> "$1.2M". */
export function formatBudget(n: number): string {
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(n % 1_000_000 === 0 ? 0 : 1)}M`;
  if (n >= 1_000) return `$${Math.round(n / 1_000)}K`;
  return `$${n}`;
}

/** Label for a budget that may be null/blank. */
export function budgetLabelFor(budget: number | null, fallback = ""): string {
  return budget != null ? formatBudget(budget) : fallback;
}
