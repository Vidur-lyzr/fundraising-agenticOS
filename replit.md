# Peter — Lyzr Series B Fundraising Agent System

## Overview

Two-agent fundraising intelligence system for Lyzr's Series B round. Features an Analyst agent that researches VCs/investors and a Peter agent that crafts personalized outreach emails.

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
- **AI**: Anthropic Claude Sonnet via @anthropic-ai/sdk
- **Frontend**: React + Vite, Tailwind CSS (dark theme)

## Structure

```text
workspace/
├── agents/                    # Git Agent definitions
│   ├── analyst/               # VC Research Analyst agent
│   │   ├── agent.yaml         # Agent manifest
│   │   ├── SOUL.md            # Agent identity/persona
│   │   ├── RULES.md           # Hard constraints
│   │   ├── DUTIES.md          # Responsibilities
│   │   ├── knowledge/         # Lyzr business model, customers, target firms
│   │   ├── skills/            # Research, scoring, database skills
│   │   ├── memory/            # Git-backed persistence
│   │   └── hooks/             # Lifecycle hooks
│   └── peter/                 # Peter Outreach agent
│       ├── agent.yaml
│       ├── SOUL.md            # board.ai persona
│       ├── RULES.md           # Compliance rules (never mention fundraising)
│       ├── DUTIES.md
│       ├── knowledge/         # Email templates, investment memo template
│       ├── skills/            # Email crafting, follow-ups, memos
│       ├── memory/
│       └── hooks/
├── artifacts/
│   ├── api-server/            # Express API server
│   │   └── src/
│   │       ├── routes/        # dashboard, investors, emails, agents, activity
│   │       └── lib/
│   │           └── agent-engine.ts  # Anthropic SDK integration with tool use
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

- `ANTHROPIC_API_KEY` — Powers both AI agents (Claude Sonnet)
- `INSTANTLY_API_KEY` — Email sending via Instantly.ai
- `FIRECRAWL_API_KEY` — Web scraping (LinkedIn, VC websites)
- `SERPER_API_KEY` — Google search (finding partner profiles)

## Agent Architecture

Both agents use Anthropic Claude Sonnet with tool use. Available tools:
- `search_google` — Serper API for Google search
- `scrape_webpage` — Firecrawl API for web scraping
- `query_database` — Read from PostgreSQL
- `write_database` — Insert/update PostgreSQL
- `send_email` — Instantly API for email sending

Agent system prompts are composed from SOUL.md + RULES.md + DUTIES.md + knowledge files.

## Key Commands

- `pnpm --filter @workspace/api-spec run codegen` — Regenerate API client/schemas
- `pnpm --filter @workspace/db run push` — Push DB schema changes
- `pnpm --filter @workspace/api-server run dev` — Start API server
- `pnpm --filter @workspace/peter run dev` — Start frontend dev server
