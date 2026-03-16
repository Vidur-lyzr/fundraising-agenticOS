import { Router, type Request, type Response } from "express";
import { getComposioAdapter } from "../lib/agent-engine.js";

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
  {
    id: "composio",
    name: "Composio",
    description: "Social media & content intelligence toolkits (Twitter, LinkedIn, HackerNews, etc.)",
    category: "Social Intelligence",
    envKey: "COMPOSIO_API_KEY",
    usedBy: ["analyst", "peter"],
    tool: "composio-toolkits",
  },
];

router.get("/integrations", (_req: Request, res: Response) => {
  const result = INTEGRATIONS.map((integration) => ({
    ...integration,
    connected: !!process.env[integration.envKey],
  }));
  res.json(result);
});

const FEATURED_TOOLKITS = [
  "twitter", "linkedin", "hackernews", "reddit",
  "serpapi", "tavily", "exa", "firecrawl", "perplexityai",
  "news_api", "gmail",
];

router.get("/composio/toolkits", async (_req: Request, res: Response) => {
  const adapter = getComposioAdapter();
  if (!adapter) {
    res.status(503).json({ error: "Composio API key not configured" });
    return;
  }
  try {
    const toolkits = await adapter.getToolkits();
    const featured = toolkits.filter((tk: any) => FEATURED_TOOLKITS.includes(tk.slug));
    const other = toolkits.filter((tk: any) => !FEATURED_TOOLKITS.includes(tk.slug));
    res.json({ featured, other, total: toolkits.length });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.get("/composio/connections", async (_req: Request, res: Response) => {
  const adapter = getComposioAdapter();
  if (!adapter) {
    res.status(503).json({ error: "Composio API key not configured" });
    return;
  }
  try {
    const connections = await adapter.getConnections();
    res.json(connections);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/composio/connect", async (req: Request, res: Response) => {
  const adapter = getComposioAdapter();
  if (!adapter) {
    res.status(503).json({ error: "Composio API key not configured" });
    return;
  }
  const { toolkit, redirectUrl } = req.body;
  if (!toolkit) {
    res.status(400).json({ error: "toolkit slug is required" });
    return;
  }
  try {
    const result = await adapter.connect(toolkit, redirectUrl);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.delete("/composio/connections/:id", async (req: Request, res: Response) => {
  const adapter = getComposioAdapter();
  if (!adapter) {
    res.status(503).json({ error: "Composio API key not configured" });
    return;
  }
  try {
    await adapter.disconnect(req.params.id);
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.get("/composio/tools/:toolkit", async (req: Request, res: Response) => {
  const adapter = getComposioAdapter();
  if (!adapter) {
    res.status(503).json({ error: "Composio API key not configured" });
    return;
  }
  try {
    const client = (adapter as any).client;
    const tools = await client.listTools(req.params.toolkit);
    res.json(tools);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
