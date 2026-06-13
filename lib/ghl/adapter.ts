import type { MoveDirection, MoveResult, PipelineView, Prospect, ProspectInput, ProspectPatch } from "./types";
import { isGhlConfigured } from "./config";
import { MockGhlAdapter } from "./mock-adapter";
import { GhlAdapter as RealGhlAdapter } from "./ghl-adapter";

// The single contract that BOTH the web UI (via API routes) and the MCP server
// depend on. Swap the implementation without touching either surface.
export interface PipelineAdapter {
  /** Full board: pipeline + prospects ordered newest-first per stage. */
  getPipeline(): Promise<PipelineView>;
  getProspect(id: string): Promise<Prospect | null>;
  /** Create a new lead. Lands in `input.stageId` or the first stage by default. */
  createProspect(input: ProspectInput): Promise<Prospect>;
  /** Update data fields on an existing prospect. Stage is unchanged (use moveProspect). */
  updateProspect(id: string, patch: ProspectPatch): Promise<Prospect>;
  /** Move one stage in `direction`. Moving "next" out of the final stage archives (Q9). */
  moveProspect(id: string, direction: MoveDirection): Promise<MoveResult>;
}

let cached: PipelineAdapter | null = null;

/**
 * Returns the live GHL adapter when credentials + ids are configured,
 * otherwise the in-memory mock so the app runs end-to-end with zero setup.
 */
export function getAdapter(): PipelineAdapter {
  if (cached) return cached;
  cached = isGhlConfigured() ? new RealGhlAdapter() : new MockGhlAdapter();
  return cached;
}

/** Test/HMR helper. */
export function __resetAdapter() {
  cached = null;
}
