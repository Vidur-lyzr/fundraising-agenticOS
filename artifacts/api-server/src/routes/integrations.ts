import { Router, type Request, type Response } from "express";

const router = Router();

const INTEGRATIONS = [
  {
    id: "serper",
    name: "Serper",
    description: "Google Search API for web research",
    category: "Research",
    envKey: "SERPER_API_KEY",
    usedBy: ["analyst"],
    tool: "search-google",
  },
  {
    id: "firecrawl",
    name: "Firecrawl",
    description: "Web scraping and page extraction",
    category: "Research",
    envKey: "FIRECRAWL_API_KEY",
    usedBy: ["analyst"],
    tool: "scrape-webpage",
  },
  {
    id: "instantly",
    name: "Instantly",
    description: "Email sending and campaign management",
    category: "Outreach",
    envKey: "INSTANTLY_API_KEY",
    usedBy: ["peter"],
    tool: "send-email",
  },
  {
    id: "anthropic",
    name: "Anthropic",
    description: "Claude LLM powering both agents",
    category: "AI",
    envKey: "ANTHROPIC_API_KEY",
    usedBy: ["analyst", "peter"],
    tool: "llm",
  },
  {
    id: "postgresql",
    name: "PostgreSQL",
    description: "Investor database and agent logs",
    category: "Database",
    envKey: "DATABASE_URL",
    usedBy: ["analyst", "peter"],
    tool: "query-database",
  },
];

router.get("/integrations", (_req: Request, res: Response) => {
  const result = INTEGRATIONS.map((integration) => ({
    ...integration,
    connected: !!process.env[integration.envKey],
  }));
  res.json(result);
});

export default router;
