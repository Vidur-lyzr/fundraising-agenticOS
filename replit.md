# Agent Peter — Lyzr Fundraising AgenticOS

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
- **Social intelligence**: Composio via gitclaw's built-in ComposioAdapter (Twitter, LinkedIn, HackerNews, Reddit, Exa, Tavily, etc.)
- **LLM**: Anthropic Claude Sonnet via gitclaw multi-provider support
- **Frontend**: React + Vite, Tailwind CSS v4 (warm earthy theme)
- **Fonts**: Playfair Display (headings/serif), DM Sans (body/sans), JetBrains Mono (monospace)

## Design System — Warm Earthy Theme

The UI uses a light, warm palette:
- **Background**: hsl(36, 33%, 94%) — warm cream
- **Primary**: hsl(25, 62%, 25%) — deep brown
- **Cards**: hsl(36, 30%, 96%) — slightly lighter cream
- **Text**: hsl(25, 35%, 18%) — dark brown
- **Muted**: hsl(25, 20%, 45%) — medium brown
- **Border**: hsl(30, 15%, 85%) — soft tan
- **Body**: Faint grid texture overlay (rgba(103, 57, 27, 0.03))
- **Headings**: Playfair Display serif font
- **Body text**: DM Sans sans-serif font
- **Code**: JetBrains Mono monospace font

Custom utilities: `.glass` (card with border), `.glass-panel` (elevated panel), `.text-gradient` (brown gradient text), `.warm-glow` (subtle brown shadow), `.terminal-text` (mono brown text)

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
│   │   ├── knowledge/         # Lyzr business model, customers, target firms
│   │   ├── skills/            # Research, scoring, database, monitoring skills
│   │   │   ├── research-vc-firm/    # Basic VC research methodology
│   │   │   ├── deep-research-workflow/  # 6-phase comprehensive research pipeline
│   │   │   ├── score-fit/           # 0-100 scoring rubric
│   │   │   ├── populate-database/   # Database write patterns
│   │   │   └── monitor-social/      # Social media signal monitoring
│   │   ├── schedules/         # gitclaw cron schedule YAML files
│   │   │   ├── daily-vc-discovery.yaml      # 9AM — find 5 new VCs
│   │   │   ├── daily-enrichment.yaml        # 11AM — enrich pending records
│   │   │   ├── daily-social-monitoring.yaml # 2PM — monitor social signals
│   │   │   └── weekly-refresh.yaml          # Mon 8AM — refresh stale data
│   │   ├── memory/            # Git-backed persistence (MEMORY.md)
│   │   ├── hooks/             # Lifecycle hooks (hooks.yaml + scripts/)
│   │   └── .gitagent/         # Runtime state (gitignored)
│   └── peter/                 # Peter Outreach agent (same structure)
├── artifacts/
│   ├── api-server/            # Express API server
│   │   └── src/
│   │       ├── routes/        # dashboard, investors, emails, agents, activity, schedules
│   │       └── lib/
│   │           └── agent-engine.ts  # Thin gitclaw query() wrapper
│   └── peter/                 # React frontend (Vite)
│       └── src/
│           ├── pages/         # Home, Investors, Skillflows, Agent Console (unified Analyst+Peter), Campaigns, Integrations, Architecture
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
- **investors**: VC/PE firm records with 33 columns including partner info, thesis, fit scores, research/outreach status. Key fields: geography, checkSizeMin/Max (REAL, in millions), stageFocus, fundSize, source, enrichmentStatus, lastResearchedAt, hasAiInfraBet, whiteSpaceForLyzr, primaryOutreachChannel, warmIntroPath, teamOwner, notes. lyzr_fit_score is REAL type (0-100). CSV bulk upload via POST /investors/bulk-upload supports flexible column mapping. Investor table has a column chooser (stored in localStorage) with 19 toggleable columns.
- **emails**: Email drafts and tracking (type, subject, body, status, timestamps). Drafts editable via PUT /emails/:emailId. All sends guardrailed to vidur@lyzr.ai during demo phase.
- **agent_log**: Agent activity log for both agents

## Skill Flows (gitclaw workflows)

Skill flows are deterministic multi-step pipelines defined as YAML in `agents/*/workflows/`. Each step references a skill and has a specific prompt. Steps run sequentially — the deterministic structure ensures consistent execution while individual steps leverage agent skills for intelligence.

### Analyst Skill Flows (`agents/analyst/workflows/`)
- **@deep-research** — 7-phase pipeline: deduplication → firm intel → partner ID → social media intelligence → deep research → competitive analysis + scoring → persistence
- **@enrich-pending** — 4-phase pipeline: find unenriched → research → score → persist
- **@social-monitoring** — 5-phase pipeline: identify targets → search activity → classify signals → update DB → generate report
- **@weekly-refresh** — 4-phase pipeline: find stale → re-research → re-score → persist

### Peter Skill Flows (`agents/peter/workflows/`)
- **@outreach-campaign** — 4-phase pipeline: load investor data → build memo → craft email → plan follow-ups

Flows are triggered via `@flow-name` in agent chat. Full CRUD via gitclaw APIs:
- `discoverWorkflows(agentDir)` — list all flows
- `loadFlowDefinition(filePath)` — load full flow with steps
- `saveFlowDefinition(agentDir, flow)` — create/update flow YAML
- `deleteFlowDefinition(agentDir, name)` — remove flow YAML

## Scheduler (gitclaw 1.1.0)

The system uses gitclaw's native cron-based scheduler (`startScheduler()` from `schedule-runner.js`). Schedules are YAML files in `agents/analyst/schedules/` and reference skill flows:
- **daily-vc-discovery** — 9:00 AM daily, triggers `@deep-research` flow for 5 new VCs
- **daily-enrichment** — 11:00 AM daily, triggers `@enrich-pending` flow
- **daily-social-monitoring** — 2:00 PM daily, triggers `@social-monitoring` flow
- **deep-research** — 10:00 AM daily, triggers `@deep-research` flow for comprehensive due diligence
- **weekly-refresh** — 8:00 AM Mondays, triggers `@weekly-refresh` flow

Full CRUD via gitclaw APIs:
- `discoverSchedules(agentDir)` — list all schedules
- `saveSchedule(agentDir, schedule)` — create schedule YAML
- `deleteSchedule(agentDir, id)` — remove schedule YAML
- `updateScheduleMeta(agentDir, id, updates)` — toggle enabled/disabled, update cron, record lastRunAt
- `startScheduler(opts)` / `reloadSchedules(opts)` — start/reload cron runner

Scheduler starts on server boot. API: `GET/POST/PUT/DELETE /api/schedules`, `POST /api/schedules/reload`, `GET/POST/DELETE /api/workflows/:agent[/:name]`, `GET /api/skills/:agent`.

## Skills (gitclaw discoverSkills)

Skills are building blocks used in skill flows. Discovered via gitclaw's `discoverSkills(agentDir)` from `agents/*/skills/*/SKILL.md`. Each skill has YAML frontmatter with name and description.

## Agent Skills

### Analyst Skills
- **research-vc-firm**: Basic 5-step VC research methodology
- **deep-research-workflow**: Comprehensive 6-phase pipeline (discovery, firm intel, partner ID, deep research, competitive analysis, scoring)
- **score-fit**: 0-100 scoring rubric (thesis 30pts, portfolio 25pts, signals 25pts, stage 20pts)
- **populate-database**: Database write patterns and logging
- **monitor-social**: Social signal monitoring with HOT/WARM/NEUTRAL/COLD classification

### Peter Skills
- **craft-opening-email**: Personalized outreach based on research
- **craft-followup**: Value-add follow-up strategy (max 3)
- **build-investment-memo**: Custom memo generation
- **read-database**: Standardized investor/email queries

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
5. **Composio tools** are loaded via gitclaw's `ComposioAdapter.getToolsForQuery()` and injected via `options.tools`
6. Composio tools are prefixed `composio_{toolkit}_{action}` and execute through Composio's REST API
7. Tool results stream back through `query()` as `GCMessage` events

### Hook Event Names (gitclaw runtime)

gitclaw uses: `on_session_start`, `pre_tool_use`, `post_response`, `on_error`

### SSE Message Contract

Backend maps gitclaw `GCMessage` types to SSE events:
- `delta` → `{type:"delta", delta: content}`
- `tool_use` → `{type:"tool_use", name, input}`
- `tool_result` → `{type:"tool_result", name, result}`
- `thinking` → `{type:"thinking", step, category, detail, total}` — structured step-by-step activity (categories: thinking/research/database/analysis/writing/action/done)
- `system` (error subtype) → `{type:"error", message}`

Frontend SSE parsing uses a line buffer to handle partial chunks split across reads. The `useSseChat` hook in `hooks/use-sse-chat.ts` tracks tool calls, tool results, and thinking steps in parallel with streamed content.

### Email Guardrail (Demo Mode)

All email sends are hardcoded to route to `vidur@lyzr.ai` with a `[DEMO]` subject prefix. This guardrail is enforced server-side in `routes/emails.ts` — the frontend also displays a warning banner. The guardrail constant `GUARDRAIL_RECIPIENT` must be changed when ready for production.

## Key Commands

- `pnpm --filter @workspace/api-spec run codegen` — Regenerate API client/schemas
- `pnpm --filter @workspace/db run push` — Push DB schema changes
- `pnpm --filter @workspace/api-server run dev` — Start API server
- `pnpm --filter @workspace/peter run dev` — Start frontend dev server
- `gitagent validate` — Validate agent spec compliance (run from agent directory)
