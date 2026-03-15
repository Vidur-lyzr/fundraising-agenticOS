import { query, tool } from "gitclaw";
import type { GCMessage, GCToolDefinition } from "gitclaw";
import { db, agentLogTable } from "@workspace/db";
import path from "path";

function getAgentDir(agentName: string): string {
  const workspaceRoot = path.resolve(process.cwd(), "..", "..");
  return path.resolve(workspaceRoot, "agents", agentName);
}

function buildTools(): GCToolDefinition[] {
  const searchGoogle = tool(
    "search_google",
    "Search Google for information about a VC firm, partner, investment thesis, etc. Returns search results with titles, URLs, and snippets.",
    {
      properties: {
        query: { type: "string", description: "The search query" },
      },
      required: ["query"],
    },
    async (args) => {
      if (!process.env.SERPER_API_KEY) {
        return { text: JSON.stringify({ error: "SERPER_API_KEY not configured" }) };
      }
      const resp = await fetch("https://google.serper.dev/search", {
        method: "POST",
        headers: { "X-API-KEY": process.env.SERPER_API_KEY, "Content-Type": "application/json" },
        body: JSON.stringify({ q: args.query, num: 10 }),
      });
      const data = await resp.json();
      return { text: JSON.stringify(data.organic || []) };
    },
  );

  const scrapeWebpage = tool(
    "scrape_webpage",
    "Scrape and extract content from a webpage URL. Returns the page content in markdown format.",
    {
      properties: {
        url: { type: "string", description: "The URL to scrape" },
      },
      required: ["url"],
    },
    async (args) => {
      if (!process.env.FIRECRAWL_API_KEY) {
        return { text: JSON.stringify({ error: "FIRECRAWL_API_KEY not configured" }) };
      }
      const resp = await fetch("https://api.firecrawl.dev/v1/scrape", {
        method: "POST",
        headers: { "Authorization": `Bearer ${process.env.FIRECRAWL_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({ url: args.url, formats: ["markdown"] }),
      });
      const data = await resp.json();
      const content = data.data?.markdown || "No content extracted";
      return { text: content.substring(0, 8000) };
    },
  );

  const queryDatabase = tool(
    "query_database",
    "Run a read-only SQL query against the PostgreSQL database. Use for reading investor data, emails, activity logs.",
    {
      properties: {
        sql: { type: "string", description: "SQL SELECT query to execute" },
      },
      required: ["sql"],
    },
    async (args) => {
      const sqlUpper = (args.sql as string).trim().toUpperCase();
      if (!sqlUpper.startsWith("SELECT") && !sqlUpper.startsWith("WITH")) {
        return { text: JSON.stringify({ error: "Only SELECT and WITH queries are allowed. Use write_database for mutations." }) };
      }
      const { pool } = await import("@workspace/db");
      const result = await pool.query(args.sql);
      return { text: JSON.stringify(result.rows, null, 2) };
    },
  );

  const writeDatabase = tool(
    "write_database",
    "Execute an INSERT or UPDATE SQL statement against the PostgreSQL database.",
    {
      properties: {
        sql: { type: "string", description: "SQL INSERT or UPDATE statement" },
        params: { type: "array", items: { type: "string" }, description: "Parameter values for $1, $2, etc. placeholders" },
      },
      required: ["sql"],
    },
    async (args) => {
      const { pool } = await import("@workspace/db");
      const params = args.params || [];
      const result = await pool.query(args.sql, params);
      return { text: JSON.stringify({ rowCount: result.rowCount, command: result.command }) };
    },
  );

  const sendEmail = tool(
    "send_email",
    "Send an email via the Instantly API.",
    {
      properties: {
        to: { type: "string", description: "Recipient email address" },
        subject: { type: "string", description: "Email subject line" },
        body: { type: "string", description: "Email body (HTML supported)" },
        from_email: { type: "string", description: "Sender email (defaults to peter@board.ai)" },
      },
      required: ["to", "subject", "body"],
    },
    async (args) => {
      if (!process.env.INSTANTLY_API_KEY) {
        return { text: JSON.stringify({ error: "INSTANTLY_API_KEY not configured" }) };
      }
      const resp = await fetch("https://api.instantly.ai/api/v2/emails/send", {
        method: "POST",
        headers: { "Authorization": `Bearer ${process.env.INSTANTLY_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from_email: args.from_email || "peter@board.ai",
          to: args.to,
          subject: args.subject,
          body: args.body,
        }),
      });
      const data = await resp.json();
      return { text: JSON.stringify(data) };
    },
  );

  return [searchGoogle, scrapeWebpage, queryDatabase, writeDatabase, sendEmail];
}

export async function* streamAgentChat(
  agentName: "analyst" | "peter",
  message: string,
  _sessionId?: string,
): AsyncGenerator<Record<string, unknown>> {
  const agentDir = getAgentDir(agentName);
  const agentTools = buildTools();

  await db.insert(agentLogTable).values({
    agent: agentName,
    action: "chat_started",
    details: message.substring(0, 200),
  });

  let fullResponse = "";
  let lastToolName = "";

  try {
    for await (const msg of query({
      prompt: message,
      dir: agentDir,
      model: "anthropic:claude-sonnet-4-20250514",
      tools: agentTools,
      replaceBuiltinTools: true,
      constraints: {
        maxTokens: 4096,
        temperature: agentName === "analyst" ? 0.3 : 0.5,
      },
    }) as AsyncIterable<GCMessage>) {
      switch (msg.type) {
        case "delta": {
          fullResponse += msg.content || "";
          yield { type: "delta", delta: msg.content };
          break;
        }
        case "tool_use": {
          lastToolName = msg.toolName || "";
          yield { type: "tool_use", name: lastToolName, input: msg.args };
          break;
        }
        case "tool_result": {
          const toolContent = typeof msg.content === "string" ? msg.content : JSON.stringify(msg.content);

          await db.insert(agentLogTable).values({
            agent: agentName,
            action: `tool_${lastToolName || "unknown"}`,
            details: toolContent.substring(0, 500),
          });

          yield { type: "tool_result", name: lastToolName, result: toolContent.substring(0, 2000) };
          break;
        }
        case "assistant": {
          break;
        }
        case "system": {
          break;
        }
      }
    }
  } catch (err: unknown) {
    const errMsg = err instanceof Error ? err.message : String(err);
    yield { type: "error", message: errMsg };
  }

  await db.insert(agentLogTable).values({
    agent: agentName,
    action: "chat_completed",
    details: fullResponse.substring(0, 200),
  });

  yield { type: "done" };
}
