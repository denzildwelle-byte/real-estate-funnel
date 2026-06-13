// Domain model for the funnel. These types are GHL-agnostic on purpose:
// the UI and MCP server depend only on these, never on GHL's raw response shape.
// The adapter layer is responsible for mapping GHL -> these types.

export interface Prospect {
  /** GHL Opportunity id. */
  id: string;
  name: string;
  propertyType: string;
  /** Raw budget value as stored (number preferred). `budgetLabel` is the display string. */
  budget: number | null;
  budgetLabel: string;
  email: string;
  phone: string;
  /** Id of the stage this prospect is currently in. */
  stageId: string;
  /** Used for "newest first" ordering within a stage (Q8). */
  createdAt: string; // ISO
  updatedAt: string; // ISO
}

export interface Stage {
  id: string;
  name: string;
  /** 0-based position in the funnel, left -> right. */
  order: number;
  /** Tailwind accent token key, see lib/ghl/config.ts */
  accent: StageAccent;
}

export type StageAccent =
  | "slate" | "blue" | "purple" | "amber" | "orange" | "emerald";

export interface Pipeline {
  id: string;
  name: string;
  stages: Stage[];
}

export interface PipelineView {
  pipeline: Pipeline;
  /** prospects already ordered newest-first within each stage. */
  prospectsByStage: Record<string, Prospect[]>;
}

/** Fields a user can supply when creating a lead. `budgetLabel`/timestamps are derived. */
export interface ProspectInput {
  name: string;
  propertyType: string;
  budget: number | null;
  email: string;
  phone: string;
  /** Target stage; defaults to the first stage when omitted. */
  stageId?: string;
}

/** Partial edit to an existing prospect's data. Stage moves go through moveProspect. */
export type ProspectPatch = Partial<Omit<ProspectInput, "stageId">>;

export type MoveDirection = "next" | "back";

export interface MoveResult {
  prospect: Prospect;
  /** When the prospect leaves the final stage via "next", it is archived (Q9). */
  archived: boolean;
}
