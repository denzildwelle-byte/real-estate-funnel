import type { PipelineAdapter } from "./adapter";
import type { MoveDirection, MoveResult, Pipeline, PipelineView, Prospect, ProspectInput, ProspectPatch, Stage } from "./types";
import { STAGE_DEFS, RULES } from "./config";
import { budgetLabelFor } from "./format";

// In-memory adapter. Data mirrors the Figma concept exactly so the UI looks
// real out of the box. State is per-process and resets on restart.

const stages: Stage[] = STAGE_DEFS.map((d, i) => ({
  id: d.key, name: d.name, order: i, accent: d.accent,
}));

const now = Date.now();
function iso(minutesAgo: number) {
  return new Date(now - minutesAgo * 60_000).toISOString();
}

// Seeded to match the screenshot: New Leads has 2, Closed has 0.
let prospects: Prospect[] = [
  mk("p1", "Sarah Johnson",   "3BR Downtown Condo",  450_000, "$450K", "sarah.j@email.com",    "555-0101", "new_leads", 5),
  mk("p2", "Michael Chen",    "4BR Suburban House",  650_000, "$650K", "mchen@email.com",      "555-0102", "new_leads", 30),
  mk("p3", "Emily Rodriguez", "2BR Waterfront Apt",  380_000, "$380K", "emily.r@email.com",    "555-0103", "qualified", 90),
  mk("p4", "David Thompson",  "Luxury Villa",      1_200_000, "$1.2M", "dthompson@email.com",  "555-0104", "property_viewing", 180),
  mk("p5", "Lisa Wang",       "Townhouse",           520_000, "$520K", "lwang@email.com",      "555-0105", "offer_made", 300),
  mk("p6", "James Miller",    "Starter Home",        320_000, "$320K", "james.m@email.com",    "555-0106", "under_contract", 600),
];

// Monotonic id counter for newly created leads (seed data is p1..p6).
let seq = 6;

function mk(
  id: string, name: string, propertyType: string, budget: number, budgetLabel: string,
  email: string, phone: string, stageId: string, minutesAgo: number,
): Prospect {
  return { id, name, propertyType, budget, budgetLabel, email, phone, stageId,
    createdAt: iso(minutesAgo), updatedAt: iso(minutesAgo) };
}

export class MockGhlAdapter implements PipelineAdapter {
  async getPipeline(): Promise<PipelineView> {
    const pipeline: Pipeline = { id: "mock-pipeline", name: "Marketing Pipeline (mock)", stages };
    const cutoff = now - RULES.filterOlderThanDays * 86_400_000;
    const prospectsByStage: Record<string, Prospect[]> = {};
    for (const s of stages) prospectsByStage[s.id] = [];
    for (const p of prospects) {
      if (new Date(p.updatedAt).getTime() < cutoff) continue; // Q6 filter
      (prospectsByStage[p.stageId] ??= []).push(p);
    }
    // Q8: newest first.
    for (const id of Object.keys(prospectsByStage)) {
      prospectsByStage[id].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));
    }
    return { pipeline, prospectsByStage };
  }

  async getProspect(id: string): Promise<Prospect | null> {
    return prospects.find((p) => p.id === id) ?? null;
  }

  async createProspect(input: ProspectInput): Promise<Prospect> {
    const stageId = input.stageId && stages.some((s) => s.id === input.stageId)
      ? input.stageId
      : stages[0].id;
    const ts = new Date().toISOString();
    const prospect: Prospect = {
      id: `p${++seq}`,
      name: input.name,
      propertyType: input.propertyType,
      budget: input.budget,
      budgetLabel: budgetLabelFor(input.budget),
      email: input.email,
      phone: input.phone,
      stageId,
      createdAt: ts,
      updatedAt: ts,
    };
    prospects.push(prospect);
    return { ...prospect };
  }

  async updateProspect(id: string, patch: ProspectPatch): Promise<Prospect> {
    const p = prospects.find((x) => x.id === id);
    if (!p) throw new Error(`Prospect ${id} not found`);
    if (patch.name !== undefined) p.name = patch.name;
    if (patch.propertyType !== undefined) p.propertyType = patch.propertyType;
    if (patch.email !== undefined) p.email = patch.email;
    if (patch.phone !== undefined) p.phone = patch.phone;
    if (patch.budget !== undefined) {
      p.budget = patch.budget;
      p.budgetLabel = budgetLabelFor(patch.budget);
    }
    p.updatedAt = new Date().toISOString();
    return { ...p };
  }

  async moveProspect(id: string, direction: MoveDirection): Promise<MoveResult> {
    const p = prospects.find((x) => x.id === id);
    if (!p) throw new Error(`Prospect ${id} not found`);
    const cur = stages.find((s) => s.id === p.stageId)!;

    if (direction === "back") {
      if (cur.order === 0) throw new Error("Already in the first stage"); // Q10
      p.stageId = stages[cur.order - 1].id;
    } else {
      if (cur.order === stages.length - 1) {
        // Q9: "next" out of the final stage = archive (remove from board).
        prospects = prospects.filter((x) => x.id !== id);
        return { prospect: { ...p }, archived: true };
      }
      p.stageId = stages[cur.order + 1].id;
    }
    p.updatedAt = new Date().toISOString();
    return { prospect: { ...p }, archived: false };
  }
}
