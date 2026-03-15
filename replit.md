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
- **Agent runtime**: gitclaw SDK (`query()`, `tool()`) — git-native agent framework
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
│   │   ├── tools/             # Declarative YAML tool definitions
│   │   │   ├── search_google.yaml
│   │   │   ├── scrape_webpage.yaml
│   │   │   ├── query_database.yaml
│   │   │   ├── write_database.yaml
│   │   │   └── send_email.yaml
│   │   ├── knowledge/         # Lyzr business model, customers, target firms
│   │   ├── skills/            # Research, scoring, database skills (SKILL.md + frontmatter)
│   │   ├── memory/            # Git-backed persistence (MEMORY.md)
│   │   ├── hooks/             # Lifecycle hooks (hooks.yaml)
│   │   └── .gitagent/         # Runtime state (gitignored)
│   └── peter/                 # Peter Outreach agent
│       ├── agent.yaml
│       ├── SOUL.md            # board.ai persona
│       ├── RULES.md           # Compliance rules (never mention fundraising)
│       ├── DUTIES.md
│       ├── tools/             # Same tool set as analyst
│       ├── knowledge/         # Email templates, investment memo template
│       ├── skills/            # Email crafting, follow-ups, memos
│       ├── memory/
│       ├── hooks/
│       └── .gitagent/
├── artifacts/
│   ├── api-server/            # Express API server
│   │   └── src/
│   │       ├── routes/        # dashboard, investors, emails, agents, activity
│   │       └── lib/
│   │           └── agent-engine.ts  # gitclaw SDK integration (query + tool)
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
- **investors**: VC/PE firm records with partner info, thesis, fit scores, research/outreach status
- **emails**: Email drafts and tracking (type, subject, body, status, timestamps)
- **agent_log**: Agent activity log for both agents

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
- `tools/*.yaml` — declarative tool definitions
- `skills/*/SKILL.md` — composable skill modules with YAML frontmatter
- `knowledge/` — reference documents with index.yaml
- `memory/MEMORY.md` — git-committed persistent memory
- `hooks/hooks.yaml` — lifecycle event handlers

Runtime uses **gitclaw SDK** (`import { query, tool } from "gitclaw"`):
- `tool()` defines custom tools: search_google, scrape_webpage, query_database, write_database, send_email
- `query()` runs agents with streaming (`AsyncGenerator<GCMessage>`)
- Message types: `delta`, `tool_use`, `tool_result`, `assistant`, `system`
- `replaceBuiltinTools: true` replaces gitclaw's default tools (cli, read, write, memory) with our custom ones

## Key Commands

- `pnpm --filter @workspace/api-spec run codegen` — Regenerate API client/schemas
- `pnpm --filter @workspace/db run push` — Push DB schema changes
- `pnpm --filter @workspace/api-server run dev` — Start API server
- `pnpm --filter @workspace/peter run dev` — Start frontend dev server
