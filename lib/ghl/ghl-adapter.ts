import type { PipelineAdapter } from "./adapter";
import type { MoveDirection, MoveResult, Pipeline, PipelineView, Prospect, ProspectInput, ProspectPatch, Stage } from "./types";
import { STAGE_DEFS, ghlConfig } from "./config";
import { formatBudget } from "./format";

// ===========================================================================
// LIVE GHL ADAPTER  (Milestone 1 integration layer)
//
// This is the only file that knows GHL's HTTP shape. It is intentionally a
// thin, well-marked skeleton. To bring it online you need (from the client):
//   - GHL_PRIVATE_TOKEN        (rotate the one shared in chat first)
//   - GHL_LOCATION_ID          (= sub-account; the Location ID you were given)
//   - GHL_PIPELINE_ID          (the "Marketing Pipeline")
//   - GHL_STAGE_IDS            (six stage ids, fetched once the pipeline exists)
//   - GHL_FIELD_PROPERTY_TYPE / GHL_FIELD_BUDGET  (likely CUSTOM field ids)
//
// All calls go server-side only; the token never reaches the browser.
// Endpoints below target the LeadConnector v2 API. Confirm exact paths/params
// against current GHL docs at integration time — they version frequently.
// ===========================================================================

const STAGE_BY_GHL_ID: Record<string, (typeof STAGE_DEFS)[number]> = Object.fromEntries(
  STAGE_DEFS.map((d) => [ghlConfig.stageIdMap[d.key] ?? d.key, d])
);

function stagesFromConfig(): Stage[] {
  return STAGE_DEFS.map((d, i) => ({ id: ghlConfig.stageIdMap[d.key] ?? d.key, name: d.name, order: i, accent: d.accent }));
}

export class GhlAdapter implements PipelineAdapter {
  private headers() {
    return {
      Authorization: `Bearer ${ghlConfig.token}`,
      Version: ghlConfig.apiVersion,
      "Content-Type": "application/json",
      Accept: "application/json",
    };
  }

  private async req(path: string, init?: RequestInit) {
    const res = await fetch(`${ghlConfig.baseUrl}${path}`, { ...init, headers: this.headers(), cache: "no-store" });
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new Error(`GHL ${init?.method ?? "GET"} ${path} -> ${res.status} ${body.slice(0, 300)}`);
    }
    return res.json();
  }

  async getPipeline(): Promise<PipelineView> {
    const stages = stagesFromConfig();
    const pipeline: Pipeline = { id: ghlConfig.pipelineId, name: "Marketing Pipeline", stages };

    // TODO(M1): GET opportunities for this pipeline/location. Paginate.
    //   GET /opportunities/search?location_id=...&pipeline_id=...&limit=100
    const data = await this.req(
      `/opportunities/search?location_id=${ghlConfig.locationId}&pipeline_id=${ghlConfig.pipelineId}&limit=100`
    );
    const opportunities: any[] = data.opportunities ?? [];

    const prospectsByStage: Record<string, Prospect[]> = {};
    for (const s of stages) prospectsByStage[s.id] = [];
    for (const o of opportunities) {
      const p = this.mapOpportunity(o);
      (prospectsByStage[p.stageId] ??= []).push(p);
    }
    for (const id of Object.keys(prospectsByStage)) {
      prospectsByStage[id].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt)); // Q8
    }
    return { pipeline, prospectsByStage };
  }

  async getProspect(id: string): Promise<Prospect | null> {
    try {
      const data = await this.req(`/opportunities/${id}`);
      return data.opportunity ? this.mapOpportunity(data.opportunity) : null;
    } catch {
      return null;
    }
  }

  async createProspect(input: ProspectInput): Promise<Prospect> {
    const stages = stagesFromConfig();
    const stageId =
      input.stageId && stages.some((s) => s.id === input.stageId)
        ? input.stageId
        : stages[0].id;

    // GHL stores an opportunity against a contact. Upsert the contact first
    // (name/email/phone live there), then create the opportunity referencing it.
    const contactId = await this.upsertContact(input.name, input.email, input.phone);

    // Property type -> "Home Type" custom field (opportunity.home_type).
    // Budget -> opportunity monetaryValue. Opportunity name is the person's name.
    const body: Record<string, any> = {
      pipelineId: ghlConfig.pipelineId,
      locationId: ghlConfig.locationId,
      pipelineStageId: stageId,
      name: input.name,
      status: "open",
      contactId,
    };
    if (input.budget != null) body.monetaryValue = input.budget;
    const cf = this.homeTypeField(input.propertyType);
    if (cf) body.customFields = [cf];

    const data = await this.req(`/opportunities/`, { method: "POST", body: JSON.stringify(body) });
    const opp = data.opportunity ?? data;
    const ts = opp.createdAt ?? new Date().toISOString();
    return {
      id: opp.id,
      name: input.name,
      propertyType: input.propertyType,
      budget: input.budget,
      budgetLabel: input.budget != null ? formatBudget(input.budget) : "",
      email: input.email,
      phone: input.phone,
      stageId,
      createdAt: ts,
      updatedAt: opp.updatedAt ?? ts,
    };
  }

  async updateProspect(id: string, patch: ProspectPatch): Promise<Prospect> {
    // Need the raw opportunity to recover contactId and merge unchanged fields.
    const raw = await this.req(`/opportunities/${id}`).then((d) => d.opportunity ?? d).catch(() => null);
    if (!raw) throw new Error(`Opportunity ${id} not found`);
    const current = this.mapOpportunity(raw);

    const name = patch.name ?? current.name;
    const propertyType = patch.propertyType ?? current.propertyType;
    const budget = patch.budget !== undefined ? patch.budget : current.budget;
    const email = patch.email ?? current.email;
    const phone = patch.phone ?? current.phone;

    // Contact-level fields (name/email/phone) update the contact record.
    const contactId = raw.contactId ?? raw.contact?.id;
    if (contactId && (patch.name !== undefined || patch.email !== undefined || patch.phone !== undefined)) {
      const cbody: Record<string, any> = {};
      if (patch.name !== undefined) cbody.name = name;
      if (patch.email !== undefined) cbody.email = email;
      if (patch.phone !== undefined) cbody.phone = phone;
      await this.req(`/contacts/${contactId}`, { method: "PUT", body: JSON.stringify(cbody) });
    }

    // Opportunity-level fields: name (person), monetaryValue (budget),
    // home_type custom field (property type).
    const obody: Record<string, any> = {};
    if (patch.name !== undefined) obody.name = name;
    if (patch.budget !== undefined) obody.monetaryValue = budget ?? 0;
    if (patch.propertyType !== undefined) {
      const cf = this.homeTypeField(propertyType);
      if (cf) obody.customFields = [cf];
    }
    if (Object.keys(obody).length) {
      await this.req(`/opportunities/${id}`, { method: "PUT", body: JSON.stringify(obody) });
    }

    return {
      ...current,
      name,
      propertyType,
      budget,
      budgetLabel: budget != null ? formatBudget(budget) : "",
      email,
      phone,
      updatedAt: new Date().toISOString(),
    };
  }

  /** customFields entry for the "Home Type" field (fieldKey: opportunity.home_type). */
  private homeTypeField(propertyType: string): Record<string, string> | null {
    if (!propertyType) return null;
    if (ghlConfig.propertyTypeFieldId) {
      return { id: ghlConfig.propertyTypeFieldId, field_value: propertyType };
    }
    return { key: "opportunity.home_type", field_value: propertyType };
  }

  /** Upsert a contact by email/phone; returns its id. */
  private async upsertContact(name: string, email: string, phone: string): Promise<string> {
    const body: Record<string, any> = { locationId: ghlConfig.locationId, name };
    if (email) body.email = email;
    if (phone) body.phone = phone;
    const data = await this.req(`/contacts/upsert`, { method: "POST", body: JSON.stringify(body) });
    const id = data.contact?.id ?? data.id;
    if (!id) throw new Error("Contact upsert returned no id");
    return id;
  }

  async moveProspect(id: string, direction: MoveDirection): Promise<MoveResult> {
    const stages = stagesFromConfig();
    const current = await this.getProspect(id);
    if (!current) throw new Error(`Opportunity ${id} not found`);
    const cur = stages.find((s) => s.id === current.stageId);
    if (!cur) throw new Error(`Unknown stage for opportunity ${id}`);

    if (direction === "back") {
      if (cur.order === 0) throw new Error("Already in the first stage"); // Q10
      const target = stages[cur.order - 1].id;
      await this.updateStage(id, target);
      await this.writeAuditNote(id, current.stageId, target); // Q24
      return { prospect: { ...current, stageId: target }, archived: false };
    }

    if (cur.order === stages.length - 1) {
      // Q9: archive on "next" from the final stage.
      // TODO(M1): confirm archive mechanism — GHL status="abandoned"/"won" vs delete vs custom flag.
      await this.req(`/opportunities/${id}`, { method: "PUT", body: JSON.stringify({ status: "won" }) });
      await this.writeAuditNote(id, current.stageId, "archived");
      return { prospect: current, archived: true };
    }

    const target = stages[cur.order + 1].id;
    await this.updateStage(id, target);
    await this.writeAuditNote(id, current.stageId, target);
    return { prospect: { ...current, stageId: target }, archived: false };
  }

  private async updateStage(id: string, ghlStageId: string) {
    // TODO(M1): confirm field name — pipelineStageId vs stageId on the update payload.
    await this.req(`/opportunities/${id}`, {
      method: "PUT",
      body: JSON.stringify({ pipelineStageId: ghlStageId }),
    });
  }

  /** Q24: log every move as a note on the opportunity. Keep it short + consistent. */
  private async writeAuditNote(opportunityId: string, from: string, to: string) {
    const fromName = STAGE_BY_GHL_ID[from]?.name ?? from;
    const toName = to === "archived" ? "Archived" : (STAGE_BY_GHL_ID[to]?.name ?? to);
    const body = `Funnel move: ${fromName} -> ${toName} @ ${new Date().toISOString()}`;
    // TODO(M1): confirm notes endpoint shape (contactId vs opportunityId scoping).
    try {
      await this.req(`/opportunities/${opportunityId}/notes`, { method: "POST", body: JSON.stringify({ body }) });
    } catch (e) {
      // Audit note failure should not fail the move; surface in logs.
      console.error("audit note failed", e);
    }
  }

  /**
   * Map a raw GHL opportunity to our Prospect.
   * Verified against live data (Jun 2026):
   *   - budget        = opportunity.monetaryValue
   *   - person name   = contact.name
   *   - property type = "Home Type" custom field (opportunity.home_type)
   * Legacy fallback: older records encoded the type in the opportunity name as
   * "<name> - <type>"; used only when the custom field is empty.
   */
  private mapOpportunity(o: any): Prospect {
    const contact = o.contact ?? {};
    const legacy = splitOpportunityName(o.name ?? "");
    const name = contact.name ?? legacy.name ?? o.name ?? "Unknown";

    const custom: Record<string, any> = {};
    for (const f of o.customFields ?? []) {
      if (f.id) custom[f.id] = f.fieldValue ?? f.value ?? f.field_value;
      if (f.key) custom[f.key] = f.fieldValue ?? f.value ?? f.field_value;
    }
    const propertyType =
      custom["opportunity.home_type"] ||
      (ghlConfig.propertyTypeFieldId && custom[ghlConfig.propertyTypeFieldId]) ||
      legacy.propertyType;

    const budgetRaw = o.monetaryValue;
    const budget = typeof budgetRaw === "number" ? budgetRaw : Number(budgetRaw) || null;

    return {
      id: o.id,
      name,
      propertyType: propertyType ?? "",
      budget,
      budgetLabel: budget != null ? formatBudget(budget) : "",
      email: contact.email ?? "",
      phone: contact.phone ?? "",
      stageId: o.pipelineStageId ?? o.stageId ?? "",
      createdAt: o.createdAt ?? o.dateAdded ?? new Date().toISOString(),
      updatedAt: o.updatedAt ?? o.dateUpdated ?? new Date().toISOString(),
    };
  }
}

/** Legacy name parse: "<name> - <type>" -> parts. No separator -> all name. */
function splitOpportunityName(full: string): { name: string; propertyType: string } {
  const idx = full.indexOf(" - ");
  if (idx === -1) return { name: full, propertyType: "" };
  return { name: full.slice(0, idx), propertyType: full.slice(idx + 3) };
}
