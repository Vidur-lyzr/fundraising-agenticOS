# Peter — Lyzr Series B Fundraising Agent System

## Overview

Two-agent fundraising intelligence system for Lyzr's Series B round. Features an Analyst agent that researches VCs/investors and a Peter agent that crafts personalized outreach emails. Built on the **gitagent** open standard and powered by the **gitclaw** SDK runtime.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)
- **Agent runtime**: gitclaw SDK (`query()`) — git-native agent framework
- **Agent spec**: gitagent v0.1.0 — framework-agnostic agent standard
- **LLM**: Anthropic Claude Sonnet via gitclaw multi-provider support
- **Frontend**: React + Vite, Tailwind CSS (dark theme)

## Structure

```text
workspace/
├── agents/                    # gitagent-spec agent definitions (git-native)
│   ├── analyst/               # VC Research Analyst agent
│   │   ├── agent.yaml         # Agent manifest (spec_version 0.1.0)
│   │   ├── SOUL.md            # Agent identity/persona
│   │   ├── RULES.md           # Hard constraints
│   │   ├── DUTIES.md          # Segregation of duties / responsibilities
│   │   ├── tools/             # Declarative YAML tool definitions + scripts
│   │   │   ├── search-google.yaml
│   │   │   ├── scrape-webpage.yaml
│   │   │   ├── query-database.yaml
│   │   │   ├── write-database.yaml
│   │   │   ├── send-email.yaml
│   │   │   └── scripts/       # Bash scripts executed by gitclaw tool-loader
│   │   │       ├── search-google.sh   # Serper API via curl
│   │   │       ├── scrape-webpage.sh  # Firecrawl API via curl
│   │   │       ├── query-database.sh  # psql read-only queries
│   │   │       ├── write-database.sh  # psql INSERT/UPDATE
│   │   │       └── send-email.sh      # Instantly API via curl
│   │   ├── knowledge/         # Lyzr business model, customers, target firms
│   │   ├── skills/            # Research, scoring, database skills (SKILL.md + frontmatter)
│   │   ├── memory/            # Git-backed persistence (MEMORY.md)
│   │   ├── hooks/             # Lifecycle hooks (hooks.yaml + scripts/)
│   │   │   ├── hooks.yaml     # pre_tool_use, post_response events
│   │   │   └── scripts/       # Hook scripts (log-action.sh, save-memory.sh)
│   │   └── .gitagent/         # Runtime state (gitignored)
│   └── peter/                 # Peter Outreach agent (same structure)
├── artifacts/
│   ├── api-server/            # Express API server
│   │   └── src/
│   │       ├── routes/        # dashboard, investors, emails, agents, activity
│   │       └── lib/
│   │           └── agent-engine.ts  # Thin gitclaw query() wrapper (no tool() calls)
│   └── peter/                 # React frontend (Vite)
│       └── src/
│           ├── pages/         # Dashboard, Investors, Analyst, Peter, Campaigns, Architecture
│           ├── components/    # Layout, chat interface, UI components
│           └── hooks/         # SSE chat hook
├── lib/
│   ├── api-spec/              # OpenAPI spec + Orval codegen config
│   ├── api-client-react/      # Generated React Query hooks
│   ├── api-zod/               # Generated Zod schemas
│   └── db/                    # Drizzle ORM schema (investors, emails, agent_log)
└── scripts/                   # Utility scripts
```

## Database Schema

Three tables:
- **investors**: VC/PE firm records with partner info, thesis, fit scores, research/outreach status. Enhanced with: geography, checkSizeMin/Max (in millions), stageFocus, fundSize, source, enrichmentStatus (pending/partial/complete), lastResearchedAt
- **emails**: Email drafts and tracking (type, subject, body, status, timestamps)
- **agent_log**: Agent activity log for both agents

## Scheduler (gitclaw 1.1.0)

The system uses gitclaw's native cron-based scheduler (`startScheduler()` from `schedule-runner.js`). Schedules are YAML files in `agents/analyst/schedules/`:
- **daily-vc-discovery** — 9:00 AM daily, finds 10 new VCs and adds to database
- **daily-enrichment** — 11:00 AM daily, enriches pending/partial records with deep research
- **weekly-refresh** — 8:00 AM Mondays, re-researches stale records (>7 days old)

Scheduler starts on server boot and is controllable via API.

## Natural Language Search

POST `/api/investors/search` accepts `{ query: string }` and uses Anthropic to convert NL into structured filters (field/operator/value JSON). Filters are validated against an allowlist of fields and compiled into Drizzle ORM predicates — no raw SQL interpolation.

## External API Keys (Replit Secrets)

- `ANTHROPIC_API_KEY` — Powers both AI agents via gitclaw's multi-provider LLM support
- `INSTANTLY_API_KEY` — Email sending via Instantly.ai
- `FIRECRAWL_API_KEY` — Web scraping (LinkedIn, VC websites)
- `SERPER_API_KEY` — Google search (finding partner profiles)

## Agent Architecture (gitagent + gitclaw)

Agents follow the **gitagent spec v0.1.0** — each agent is a git-native directory with:
- `agent.yaml` — manifest (name, version, model, tools, skills, compliance)
- `SOUL.md` — identity/personality
- `RULES.md` — hard behavioral constraints
- `DUTIES.md` — segregation of duties / responsibilities
- `tools/*.yaml` — declarative tool definitions with `implementation.script`/`implementation.runtime`
- `tools/scripts/*.sh` — real bash scripts executed by gitclaw's tool-loader (receive JSON on stdin, output on stdout)
- `skills/*/SKILL.md` — composable skill modules with YAML frontmatter
- `knowledge/` — reference documents with index.yaml
- `memory/MEMORY.md` — git-committed persistent memory
- `hooks/hooks.yaml` — lifecycle event handlers (pre_tool_use, post_response)

### How Tools Work (gitclaw native pipeline)

The agent-engine.ts is a **thin wrapper** around gitclaw's `query()` SDK. It does NOT define tools manually. Instead:

1. `query()` is called with `replaceBuiltinTools: true` (removes cli/read/write/memory built-ins)
2. gitclaw's internal `loadDeclarativeTools()` reads `tools/*.yaml` from the agent directory
3. For each tool YAML with `implementation.script`, gitclaw spawns the bash script
4. Scripts receive tool args as JSON on stdin and return results on stdout
5. Tool results stream back through `query()` as `GCMessage` events

This is the gitclaw-native way — tools are defined as YAML+scripts in the git repo, not as inline code.

### Hook Event Names (gitclaw runtime)

gitclaw uses: `on_session_start`, `pre_tool_use`, `post_response`, `on_error`

### SSE Message Contract

Backend maps gitclaw `GCMessage` types to SSE events:
- `delta` → `{type:"delta", delta: content}`
- `tool_use` → `{type:"tool_use", name, input}`
- `tool_result` → `{type:"tool_result", name, result}`
- `system` (error subtype) → `{type:"error", message}`

## Key Commands

- `pnpm --filter @workspace/api-spec run codegen` — Regenerate API client/schemas
- `pnpm --filter @workspace/db run push` — Push DB schema changes
- `pnpm --filter @workspace/api-server run dev` — Start API server
- `pnpm --filter @workspace/peter run dev` — Start frontend dev server
- `gitagent validate` — Validate agent spec compliance (run from agent directory)
