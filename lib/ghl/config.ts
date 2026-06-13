import type { StageAccent } from "./types";

// ---------------------------------------------------------------------------
// Stage definition. The Figma concept defines six stages, left -> right.
//
// VERIFIED IN GHL (browser, Jun 3): the correct pipeline is "Real Estate Sales
// Funnel" (id ViHteZhL3lXsf9VStfCu) with these 6 stages in this exact order.
// GHL labels the first stage "New Lead" (singular); display name kept as-is.
// The onboarding doc's "Marketing Pipeline" (vTv6...) has 7 stages — do NOT use it.
//
// IMPORTANT (open item from onboarding): the real GHL "Marketing Pipeline"
// stage names + IDs must be confirmed 1:1 against this list. Until the client
// provides the six Stage IDs, the mock adapter uses the synthetic ids below.
// Once you have the real IDs, set them in env (see .env.example) and the real
// adapter will map by GHL stage id -> the `key` here.
// ---------------------------------------------------------------------------

export interface StageDef {
  key: string;        // stable internal key
  name: string;       // display name (must match GHL stage names or be mapped)
  accent: StageAccent;
}

export const STAGE_DEFS: StageDef[] = [
  { key: "new_leads", name: "New Leads", accent: "slate" },
  { key: "qualified", name: "Qualified", accent: "blue" },
  { key: "property_viewing", name: "Property Viewing", accent: "purple" },
  { key: "offer_made", name: "Offer Made", accent: "amber" },
  { key: "under_contract", name: "Under Contract", accent: "orange" },
  { key: "closed", name: "Closed", accent: "emerald" },
];

// Tailwind classes per accent. Kept here so the column component stays dumb.
export const ACCENT_CLASSES: Record<StageAccent, { topBorder: string; text: string; dot: string }> = {
  slate:   { topBorder: "border-t-slate-700",   text: "text-slate-700",   dot: "bg-slate-700" },
  blue:    { topBorder: "border-t-blue-500",    text: "text-blue-600",    dot: "bg-blue-500" },
  purple:  { topBorder: "border-t-purple-500",  text: "text-purple-600",  dot: "bg-purple-500" },
  amber:   { topBorder: "border-t-amber-400",   text: "text-amber-600",   dot: "bg-amber-400" },
  orange:  { topBorder: "border-t-orange-500",  text: "text-orange-600",  dot: "bg-orange-500" },
  emerald: { topBorder: "border-t-emerald-500", text: "text-emerald-600", dot: "bg-emerald-500" },
};

// Behavior knobs that came out of the requirements questionnaire.
export const RULES = {
  /** Q15: search/filter/sort deferred. */
  enableSearch: false,
  /** Q6: hide opportunities older than this many days. */
  filterOlderThanDays: 45,
  /** Q3: session length (used by auth scaffold). */
  sessionMaxAgeSeconds: 7 * 24 * 60 * 60,
  /** Q16: mobile stages start collapsed. */
  mobileCollapsedByDefault: true,
} as const;

// Which GHL pipeline + field ids to read from. Filled via env so no secrets or
// account-specific ids live in source. See .env.example.
export const ghlConfig = {
  baseUrl: process.env.GHL_API_BASE_URL ?? "https://services.leadconnectorhq.com",
  apiVersion: process.env.GHL_API_VERSION ?? "2021-07-28",
  token: process.env.GHL_PRIVATE_TOKEN ?? "",
  locationId: process.env.GHL_LOCATION_ID ?? "",
  pipelineId: process.env.GHL_PIPELINE_ID ?? "",
  // Map our stage keys -> real GHL stage ids. Populate once the pipeline exists.
  // e.g. GHL_STAGE_IDS="new_leads:abc,qualified:def,..."
  stageIdMap: parseStageIdMap(process.env.GHL_STAGE_IDS),
  // Custom field ids for property type + budget (likely custom, not standard).
  propertyTypeFieldId: process.env.GHL_FIELD_PROPERTY_TYPE ?? "",
  budgetFieldId: process.env.GHL_FIELD_BUDGET ?? "",
};

function parseStageIdMap(raw?: string): Record<string, string> {
  if (!raw) return {};
  return Object.fromEntries(
    raw.split(",").map((pair) => pair.split(":").map((s) => s.trim())).filter((p) => p.length === 2)
  );
}

/** True when we have enough config to talk to the real GHL API. */
export function isGhlConfigured(): boolean {
  return Boolean(ghlConfig.token && ghlConfig.locationId && ghlConfig.pipelineId);
}
