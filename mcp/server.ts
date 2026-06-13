/**
 * MCP SERVER  (Milestone 4)
 *
 * Exposes the SAME pipeline operations as the web UI, via the SAME adapter
 * (lib/ghl/adapter). An AI agent calling these tools and a salesperson clicking
 * buttons go through identical server-side logic.
 *
 * Tools: read_pipeline, get_prospect, move_prospect  (Q23: full write access).
 * Extra tools (Q25 — add note / set field / send SMS) are intentionally left
 * out until the client names them, so the surface stays coherent.
 *
 * Transport: stdio (works with Claude Desktop and most local agents). If the
 * consumer turns out to need HTTP/SSE (Q21 — to confirm with William), swap the
 * transport here; the tool definitions don't change.
 *
 * Auth (Q22): stdio inherits the local process boundary. For an HTTP transport,
 * gate with a bearer token (env MCP_SHARED_SECRET) over HTTPS — see README.
 *
 * Run:  npm run mcp
 */
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { getAdapter } from "../lib/ghl/adapter";

const adapter = getAdapter();

const server = new Server(
  { name: "real-estate-funnel", version: "0.1.0" },
  { capabilities: { tools: {} } }
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: "read_pipeline",
      description: "Return the full funnel: stages and prospects (newest-first per stage).",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
    },
    {
      name: "get_prospect",
      description: "Fetch a single prospect by its opportunity id.",
      inputSchema: {
        type: "object",
        properties: { id: { type: "string", description: "Opportunity id" } },
        required: ["id"],
        additionalProperties: false,
      },
    },
    {
      name: "create_prospect",
      description:
        "Create a new lead. Lands in the given stage id, or the first stage when omitted.",
      inputSchema: {
        type: "object",
        properties: {
          name: { type: "string", description: "Lead name (required)" },
          propertyType: { type: "string" },
          budget: { type: ["number", "null"], description: "Budget in USD" },
          email: { type: "string" },
          phone: { type: "string" },
          stageId: { type: "string", description: "Target stage id (optional)" },
        },
        required: ["name"],
        additionalProperties: false,
      },
    },
    {
      name: "update_prospect",
      description:
        "Update data fields on an existing prospect. Stage moves go through move_prospect.",
      inputSchema: {
        type: "object",
        properties: {
          id: { type: "string", description: "Opportunity id" },
          name: { type: "string" },
          propertyType: { type: "string" },
          budget: { type: ["number", "null"], description: "Budget in USD" },
          email: { type: "string" },
          phone: { type: "string" },
        },
        required: ["id"],
        additionalProperties: false,
      },
    },
    {
      name: "move_prospect",
      description:
        "Move a prospect one stage 'next' or 'back'. Moving 'next' out of the final stage archives it.",
      inputSchema: {
        type: "object",
        properties: {
          id: { type: "string", description: "Opportunity id" },
          direction: { type: "string", enum: ["next", "back"] },
        },
        required: ["id", "direction"],
        additionalProperties: false,
      },
    },
  ],
}));

server.setRequestHandler(CallToolRequestSchema, async (req) => {
  const { name, arguments: args } = req.params;
  try {
    if (name === "read_pipeline") {
      return json(await adapter.getPipeline());
    }
    if (name === "get_prospect") {
      const p = await adapter.getProspect(String(args?.id));
      return p ? json(p) : text(`No prospect with id ${args?.id}`, true);
    }
    if (name === "create_prospect") {
      const a = args ?? {};
      const prospect = await adapter.createProspect({
        name: String(a.name),
        propertyType: a.propertyType != null ? String(a.propertyType) : "",
        budget: a.budget == null ? null : Number(a.budget),
        email: a.email != null ? String(a.email) : "",
        phone: a.phone != null ? String(a.phone) : "",
        stageId: a.stageId != null ? String(a.stageId) : undefined,
      });
      return json(prospect);
    }
    if (name === "update_prospect") {
      const a = args ?? {};
      const patch: Record<string, unknown> = {};
      if (a.name !== undefined) patch.name = String(a.name);
      if (a.propertyType !== undefined) patch.propertyType = String(a.propertyType);
      if (a.budget !== undefined) patch.budget = a.budget == null ? null : Number(a.budget);
      if (a.email !== undefined) patch.email = String(a.email);
      if (a.phone !== undefined) patch.phone = String(a.phone);
      const prospect = await adapter.updateProspect(String(a.id), patch as any);
      return json(prospect);
    }
    if (name === "move_prospect") {
      const result = await adapter.moveProspect(String(args?.id), args?.direction as any);
      return json(result);
    }
    return text(`Unknown tool: ${name}`, true);
  } catch (e: any) {
    return text(`Error: ${e?.message ?? String(e)}`, true);
  }
});

function json(data: unknown) {
  return { content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }] };
}
function text(t: string, isError = false) {
  return { content: [{ type: "text" as const, text: t }], isError };
}

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("real-estate-funnel MCP server running on stdio");
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
