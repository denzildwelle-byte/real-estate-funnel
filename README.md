# Real Estate Sales Funnel

Internal Kanban sales tool for Economy AI. A cleaner UI on top of GoHighLevel
(GHL): cards are **leads/buyers**, the six columns are **pipeline stages**. GHL
stays the single source of truth — there is no separate database.

> Status: foundation + funnel UI built and running on **mock data** that mirrors
> the Figma concept. Drop in GHL credentials/ids to go live. Auth and the live
> GHL/MCP paths are scaffolded with clearly marked `TODO(M1)` points.

## Quick start

```bash
npm install
cp .env.example .env.local   # optional — runs on mock data with nothing set
npm run dev                  # http://localhost:3000
```

With no env set you get the demo board (New Leads has 2 cards, Closed is empty —
exactly like the Figma). A banner reminds you it's demo data.

## How it's wired

```
app/page.tsx ──> lib/ghl/adapter.getAdapter() ──> Mock or Real GHL adapter
components/FunnelBoard (client) ──> /api/pipeline, /api/prospects/[id]/move
mcp/server.ts ───────────────────> same getAdapter()  (UI and AI share one path)
```

`getAdapter()` returns the **mock** adapter until GHL is configured, then the
**real** one — no UI or MCP changes needed to switch.

## Going live with GHL (Milestone 1)

Set these in `.env.local` (and on Render). The app flips to the real adapter
automatically once token + location + pipeline are present.

| Variable | What | Source |
|---|---|---|
| `GHL_PRIVATE_TOKEN` | Private Integration token | client — **rotate the one shared in chat first** |
| `GHL_LOCATION_ID` | sub-account id | the Location ID provided (`owL1…UW0`) |
| `GHL_PIPELINE_ID` | "Marketing Pipeline" | provided (`vTv6…omr1`) |
| `GHL_STAGE_IDS` | six stage ids → internal keys | fetch via API once the pipeline exists |
| `GHL_FIELD_PROPERTY_TYPE`, `GHL_FIELD_BUDGET` | custom field ids | verify standard vs custom in the sub-account |

The only file that knows GHL's HTTP shape is `lib/ghl/ghl-adapter.ts`. Each
endpoint/field path is marked `TODO(M1)` — confirm against current GHL docs at
integration time and fill the mapping in `mapOpportunity()`.

## Behavior (from the requirements questionnaire)

- Cards ordered **newest-first** within a stage (Q8).
- Stage move is **instant with an Undo toast** — no confirm prompt (Q11).
- **Closed + Next → Archive** (Q9); **New Leads** shows no Back (Q10).
- **Count badges** per stage, pluralized correctly (Q12).
- API failure mid-move → **auto-revert + error toast** (Q14).
- Items older than **45 days are filtered out** (Q6).
- Mobile: stages **stacked, collapsed by default**, tap-based, **sticky headers**,
  works to 375px (Q16–Q20). Resize the window below `md` to see it.

## Auth (magic link) — `lib/auth/auth.ts`

Scaffolded behind `AUTH_ENABLED` (default `false`) so the board runs now. To
enable: pick an email provider (recommend **Resend**), `npm i next-auth`, drop in
the NextAuth sketch in that file, add `middleware.ts`, set `AUTH_ENABLED=true`.
Strict allowlist (Q2) is enforced in the `signIn` callback; 7-day sessions (Q3).

## MCP server (Milestone 4) — `mcp/server.ts`

```bash
npm run mcp        # stdio transport
```

Tools: `read_pipeline`, `get_prospect`, `move_prospect` (full write access, Q23),
all through the same adapter as the UI. Audit notes on each move are written in
the real adapter (Q24). Transport is stdio for now; if the consumer needs
HTTP/SSE (Q21 — confirm with William), swap the transport and gate it with a
bearer token (Q22). Extra tools (Q25) are deferred until named.

To use from Claude Desktop, add to its MCP config:

```json
{ "mcpServers": { "funnel": { "command": "npm", "args": ["run", "mcp"], "cwd": "/path/to/real-estate-funnel" } } }
```

## Deploy to Render (Docker)

The repo includes a `Dockerfile` (Next.js `output: "standalone"`). On Render:
create a **Web Service** from the repo, environment **Docker**, add the env vars
above as secrets, and set the magic-link callback URL to the Render/custom domain
(`funnel.economyai.com`). `EXPOSE 3000`.

## Not yet done / needs you

See the kickoff brief for the full list. Top items: confirm the GHL pipeline
exists with the six stages matching the Figma 1:1; verify property type/budget
field types; choose the email provider; rotate the GHL token.
