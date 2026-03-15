import Anthropic from "@anthropic-ai/sdk";
import { db, agentLogTable } from "@workspace/db";
import fs from "fs";
import path from "path";

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

function loadAgentFiles(agentDir: string): { soul: string; rules: string; duties: string; knowledge: Record<string, string> } {
  const workspaceRoot = path.resolve(process.cwd(), "..", "..");
  const base = path.resolve(workspaceRoot, "agents", agentDir);
  const soul = safeRead(path.join(base, "SOUL.md"));
  const rules = safeRead(path.join(base, "RULES.md"));
  const duties = safeRead(path.join(base, "DUTIES.md"));

  const knowledgeDir = path.join(base, "knowledge");
  const knowledge: Record<string, string> = {};
  if (fs.existsSync(knowledgeDir)) {
    for (const file of fs.readdirSync(knowledgeDir)) {
      if (file.endsWith(".md") || file.endsWith(".yaml")) {
        knowledge[file] = safeRead(path.join(knowledgeDir, file));
      }
    }
  }

  return { soul, rules, duties, knowledge };
}

function safeRead(filePath: string): string {
  try {
    return fs.readFileSync(filePath, "utf-8");
  } catch {
    return "";
  }
}

function buildSystemPrompt(agentDir: string): string {
  const { soul, rules, duties, knowledge } = loadAgentFiles(agentDir);

  let prompt = "";
  if (soul) prompt += `# SOUL\n\n${soul}\n\n`;
  if (rules) prompt += `# RULES\n\n${rules}\n\n`;
  if (duties) prompt += `# DUTIES\n\n${duties}\n\n`;

  for (const [name, content] of Object.entries(knowledge)) {
    if (content) prompt += `# KNOWLEDGE: ${name}\n\n${content}\n\n`;
  }

  return prompt;
}

const tools: Anthropic.Tool[] = [
  {
    name: "search_google",
    description: "Search Google for information about a VC firm, partner, investment thesis, etc. Returns search results with titles, URLs, and snippets.",
    input_schema: {
      type: "object" as const,
      properties: {
        query: { type: "string", description: "The search query" }
      },
      required: ["query"]
    }
  },
  {
    name: "scrape_webpage",
    description: "Scrape and extract content from a webpage URL. Returns the page content in markdown format.",
    input_schema: {
      type: "object" as const,
      properties: {
        url: { type: "string", description: "The URL to scrape" }
      },
      required: ["url"]
    }
  },
  {
    name: "query_database",
    description: "Run a read-only SQL query against the PostgreSQL database. Use for reading investor data, emails, activity logs.",
    input_schema: {
      type: "object" as const,
      properties: {
        sql: { type: "string", description: "SQL SELECT query to execute" }
      },
      required: ["sql"]
    }
  },
  {
    name: "write_database",
    description: "Execute an INSERT or UPDATE SQL statement against the PostgreSQL database.",
    input_schema: {
      type: "object" as const,
      properties: {
        sql: { type: "string", description: "SQL INSERT or UPDATE statement" },
        params: { type: "array", items: { type: "string" }, description: "Parameter values for $1, $2, etc. placeholders" }
      },
      required: ["sql"]
    }
  },
  {
    name: "send_email",
    description: "Send an email via the Instantly API.",
    input_schema: {
      type: "object" as const,
      properties: {
        to: { type: "string", description: "Recipient email address" },
        subject: { type: "string", description: "Email subject line" },
        body: { type: "string", description: "Email body (HTML supported)" },
        from_email: { type: "string", description: "Sender email (defaults to peter@board.ai)" }
      },
      required: ["to", "subject", "body"]
    }
  }
];

async function executeTool(name: string, input: Record<string, unknown>): Promise<string> {
  try {
    switch (name) {
      case "search_google": {
        if (!process.env.SERPER_API_KEY) return JSON.stringify({ error: "SERPER_API_KEY not configured" });
        const resp = await fetch("https://google.serper.dev/search", {
          method: "POST",
          headers: { "X-API-KEY": process.env.SERPER_API_KEY, "Content-Type": "application/json" },
          body: JSON.stringify({ q: input.query, num: 10 })
        });
        const data = await resp.json();
        return JSON.stringify(data.organic || []);
      }
      case "scrape_webpage": {
        if (!process.env.FIRECRAWL_API_KEY) return JSON.stringify({ error: "FIRECRAWL_API_KEY not configured" });
        const resp = await fetch("https://api.firecrawl.dev/v1/scrape", {
          method: "POST",
          headers: { "Authorization": `Bearer ${process.env.FIRECRAWL_API_KEY}`, "Content-Type": "application/json" },
          body: JSON.stringify({ url: input.url, formats: ["markdown"] })
        });
        const data = await resp.json();
        const content = data.data?.markdown || "No content extracted";
        return content.substring(0, 8000);
      }
      case "query_database": {
        const { pool } = await import("@workspace/db");
        const result = await pool.query(input.sql as string);
        return JSON.stringify(result.rows, null, 2);
      }
      case "write_database": {
        const { pool } = await import("@workspace/db");
        const params = (input.params as string[]) || [];
        const result = await pool.query(input.sql as string, params);
        return JSON.stringify({ rowCount: result.rowCount, command: result.command });
      }
      case "send_email": {
        if (!process.env.INSTANTLY_API_KEY) return JSON.stringify({ error: "INSTANTLY_API_KEY not configured" });
        const resp = await fetch("https://api.instantly.ai/api/v2/emails/send", {
          method: "POST",
          headers: { "Authorization": `Bearer ${process.env.INSTANTLY_API_KEY}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            from_email: (input.from_email as string) || "peter@board.ai",
            to: input.to,
            subject: input.subject,
            body: input.body,
          })
        });
        const data = await resp.json();
        return JSON.stringify(data);
      }
      default:
        return JSON.stringify({ error: `Unknown tool: ${name}` });
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    return JSON.stringify({ error: message });
  }
}

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

const sessions = new Map<string, ChatMessage[]>();

export async function* streamAgentChat(
  agentName: "analyst" | "peter",
  message: string,
  sessionId?: string
): AsyncGenerator<{ type: string; data: unknown }> {
  const sid = sessionId || `${agentName}-${Date.now()}`;
  const history = sessions.get(sid) || [];
  history.push({ role: "user", content: message });

  const systemPrompt = buildSystemPrompt(agentName);

  await db.insert(agentLogTable).values({
    agent: agentName,
    action: "chat_started",
    details: message.substring(0, 200),
  });

  let continueLoop = true;
  let fullResponse = "";

  while (continueLoop) {
    continueLoop = false;

    const stream = anthropic.messages.stream({
      model: "claude-sonnet-4-20250514",
      max_tokens: 4096,
      system: systemPrompt,
      messages: history,
      tools,
    });

    let currentToolUse: { id: string; name: string; input: string } | null = null;

    for await (const event of stream) {
      if (event.type === "content_block_start") {
        if (event.content_block.type === "text") {
          yield { type: "text_start", data: {} };
        } else if (event.content_block.type === "tool_use") {
          currentToolUse = { id: event.content_block.id, name: event.content_block.name, input: "" };
          yield { type: "tool_use", data: { name: event.content_block.name, id: event.content_block.id } };
        }
      } else if (event.type === "content_block_delta") {
        if (event.delta.type === "text_delta") {
          fullResponse += event.delta.text;
          yield { type: "delta", data: { text: event.delta.text } };
        } else if (event.delta.type === "input_json_delta" && currentToolUse) {
          currentToolUse.input += event.delta.partial_json;
        }
      } else if (event.type === "content_block_stop" && currentToolUse) {
        let toolInput: Record<string, unknown> = {};
        try {
          toolInput = JSON.parse(currentToolUse.input);
        } catch { /* empty */ }

        yield { type: "tool_input", data: { name: currentToolUse.name, input: toolInput } };

        const toolResult = await executeTool(currentToolUse.name, toolInput);

        await db.insert(agentLogTable).values({
          agent: agentName,
          action: `tool_${currentToolUse.name}`,
          details: JSON.stringify({ input: toolInput, output: toolResult.substring(0, 500) }),
        });

        yield { type: "tool_result", data: { name: currentToolUse.name, result: toolResult.substring(0, 2000) } };

        history.push({
          role: "assistant",
          content: JSON.stringify([
            ...(fullResponse ? [{ type: "text", text: fullResponse }] : []),
            { type: "tool_use", id: currentToolUse.id, name: currentToolUse.name, input: toolInput }
          ])
        });
        history.push({
          role: "user",
          content: JSON.stringify([{
            type: "tool_result",
            tool_use_id: currentToolUse.id,
            content: toolResult
          }])
        });

        fullResponse = "";
        currentToolUse = null;
        continueLoop = true;
      } else if (event.type === "message_stop") {
        // done
      }
    }

    const finalMessage = await stream.finalMessage();
    if (finalMessage.stop_reason === "tool_use") {
      continueLoop = true;
    }
  }

  if (fullResponse) {
    history.push({ role: "assistant", content: fullResponse });
  }
  sessions.set(sid, history.slice(-20));

  await db.insert(agentLogTable).values({
    agent: agentName,
    action: "chat_completed",
    details: fullResponse.substring(0, 200),
  });

  yield { type: "done", data: {} };
}
