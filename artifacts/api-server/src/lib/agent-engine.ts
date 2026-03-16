import { query } from "gitclaw";
import type { GCMessage, GCToolDefinition } from "gitclaw";
import { db, agentLogTable } from "@workspace/db";
import path from "path";
import { fileURLToPath } from "url";

const gcPath = path.dirname(fileURLToPath(import.meta.resolve("gitclaw")));

const { ComposioAdapter } = await import(path.join(gcPath, "composio", "adapter.js"));
const { ComposioClient } = await import(path.join(gcPath, "composio", "client.js"));

let composioAdapter: InstanceType<typeof ComposioAdapter> | null = null;
let composioClient: InstanceType<typeof ComposioClient> | null = null;

function getComposioAdapter() {
  if (!composioAdapter && process.env.COMPOSIO_API_KEY) {
    composioAdapter = new ComposioAdapter({
      apiKey: process.env.COMPOSIO_API_KEY,
      userId: "peter-agent",
    });
  }
  return composioAdapter;
}

function getComposioClient() {
  if (!composioClient && process.env.COMPOSIO_API_KEY) {
    composioClient = new ComposioClient(process.env.COMPOSIO_API_KEY);
  }
  return composioClient;
}

export { getComposioAdapter, getComposioClient };

const { startScheduler: _startScheduler, reloadSchedules: _reloadSchedules } =
  await import(path.join(gcPath, "schedule-runner.js"));
const { discoverSchedules: _discoverSchedules, updateScheduleMeta: _updateScheduleMeta } =
  await import(path.join(gcPath, "schedules.js"));
const {
  discoverWorkflows: _discoverWorkflows,
  loadFlowDefinition: _loadFlowDefinition,
  saveFlowDefinition: _saveFlowDefinition,
  deleteFlowDefinition: _deleteFlowDefinition,
} = await import(path.join(gcPath, "workflows.js"));
const {
  discoverSkills: _discoverSkills,
} = await import(path.join(gcPath, "skills.js"));
const {
  saveSchedule: _saveSchedule,
  deleteSchedule: _deleteSchedule,
} = await import(path.join(gcPath, "schedules.js"));

type ScheduleDefinition = {
  id: string;
  prompt: string;
  cron: string;
  mode: "repeat" | "once";
  runAt?: string;
  enabled: boolean;
  createdAt: string;
  lastRunAt?: string;
  lastResult?: string;
};

function getAgentDir(agentName: string): string {
  const workspaceRoot = path.resolve(process.cwd(), "..", "..");
  return path.resolve(workspaceRoot, "agents", agentName);
}

export async function* streamAgentChat(
  agentName: "analyst" | "peter",
  message: string,
  _sessionId?: string,
): AsyncGenerator<Record<string, unknown>> {
  const agentDir = getAgentDir(agentName);

  await db.insert(agentLogTable).values({
    agent: agentName,
    action: "chat_started",
    details: message.substring(0, 200),
  });

  let fullResponse = "";
  let lastToolName = "";
  let stepCount = 0;

  const TOOL_LABELS: Record<string, { action: string; category: string }> = {
    "query-database": { action: "Querying investor database", category: "database" },
    "write-database": { action: "Writing to investor database", category: "database" },
    "read-database": { action: "Reading investor database", category: "database" },
    "populate-database": { action: "Writing to investor database", category: "database" },
    "search-google": { action: "Searching Google", category: "research" },
    "scrape-webpage": { action: "Scraping webpage", category: "research" },
    "research-vc-firm": { action: "Researching VC firm", category: "research" },
    "score-fit": { action: "Scoring investor fit", category: "analysis" },
    "build-investment-memo": { action: "Building investment memo", category: "analysis" },
    "craft-opening-email": { action: "Drafting opening email", category: "writing" },
    "craft-followup": { action: "Drafting follow-up email", category: "writing" },
    "send-email": { action: "Sending email", category: "action" },
    "web-search": { action: "Searching the web", category: "research" },
    "scrape-url": { action: "Reading webpage content", category: "research" },
    "firecrawl-search": { action: "Deep web search", category: "research" },
    "firecrawl-scrape": { action: "Scraping webpage data", category: "research" },
  };

  yield { type: "thinking", step: ++stepCount, action: "Analyzing your request", category: "thinking" };

  let composioTools: GCToolDefinition[] = [];
  const adapter = getComposioAdapter();
  if (adapter) {
    try {
      composioTools = await adapter.getToolsForQuery(message, 15);
      if (composioTools.length > 0) {
        yield {
          type: "thinking",
          step: ++stepCount,
          action: `Loaded ${composioTools.length} Composio tools`,
          category: "action",
        };
      }
    } catch (err) {
      console.error("[composio] Failed to load tools:", err);
    }
  }

  try {
    for await (const msg of query({
      prompt: message,
      dir: agentDir,
      model: "anthropic:claude-sonnet-4-20250514",
      replaceBuiltinTools: true,
      tools: composioTools.length > 0 ? composioTools : undefined,
      constraints: {
        maxTokens: 4096,
        temperature: agentName === "analyst" ? 0.3 : 0.5,
      },
    }) as AsyncIterable<GCMessage>) {
      switch (msg.type) {
        case "delta": {
          const content = (msg as any).content || "";
          fullResponse += content;
          yield { type: "delta", delta: content };
          break;
        }
        case "tool_use": {
          lastToolName = (msg as any).toolName || "";
          let toolLabel = TOOL_LABELS[lastToolName];
          if (!toolLabel && lastToolName.startsWith("composio_")) {
            const parts = lastToolName.replace("composio_", "").split("_");
            const toolkit = parts[0] || "composio";
            const toolkitLabels: Record<string, string> = {
              twitter: "Twitter", linkedin: "LinkedIn", hackernews: "Hacker News",
              reddit: "Reddit", serpapi: "Google Search", tavily: "Web search",
              exa: "Exa search", firecrawl: "Firecrawl", perplexityai: "Perplexity AI",
              news_api: "News API", gmail: "Gmail",
            };
            const label = toolkitLabels[toolkit] || toolkit;
            toolLabel = { action: `Using ${label}`, category: "research" };
          }
          if (!toolLabel) toolLabel = { action: `Using ${lastToolName.replace(/-/g, " ")}`, category: "action" };
          const toolArgs = (msg as any).args || {};

          let detail = "";
          if (toolArgs.query) detail = `"${toolArgs.query}"`;
          else if (toolArgs.url) detail = toolArgs.url;
          else if (toolArgs.sql) detail = toolArgs.sql.substring(0, 120);
          else if (toolArgs.firm_name || toolArgs.firmName) detail = toolArgs.firm_name || toolArgs.firmName;
          else if (toolArgs.partner_name || toolArgs.partnerName) detail = toolArgs.partner_name || toolArgs.partnerName;
          else if (toolArgs.to) detail = `to: ${toolArgs.to}`;

          yield {
            type: "thinking",
            step: ++stepCount,
            action: toolLabel.action,
            category: toolLabel.category,
            detail: detail || undefined,
            tool: lastToolName,
          };
          yield { type: "tool_use", name: lastToolName, input: toolArgs };
          break;
        }
        case "tool_result": {
          const toolContent = typeof (msg as any).content === "string"
            ? (msg as any).content
            : JSON.stringify((msg as any).content);

          await db.insert(agentLogTable).values({
            agent: agentName,
            action: `tool_${lastToolName || "unknown"}`,
            details: toolContent.substring(0, 500),
          });

          yield {
            type: "thinking",
            step: ++stepCount,
            action: `Completed: ${(TOOL_LABELS[lastToolName]?.action || lastToolName).toLowerCase()}`,
            category: "done",
          };
          yield { type: "tool_result", name: lastToolName, result: toolContent.substring(0, 4000) };
          break;
        }
        case "assistant": {
          break;
        }
        case "system": {
          const subtype = (msg as any).subtype;
          if (subtype === "error") {
            yield { type: "error", message: (msg as any).content };
          }
          break;
        }
      }
    }
  } catch (err: unknown) {
    const errMsg = err instanceof Error ? err.message : String(err);
    yield { type: "error", message: errMsg };
  }

  yield { type: "thinking", step: ++stepCount, action: "Composing response", category: "done" };

  await db.insert(agentLogTable).values({
    agent: agentName,
    action: "chat_completed",
    details: fullResponse.substring(0, 200),
  });

  yield { type: "done" };
}

async function runAgentPrompt(prompt: string): Promise<string> {
  let result = "";
  for await (const msg of streamAgentChat("analyst", prompt)) {
    if (msg.type === "delta" && typeof msg.delta === "string") {
      result += msg.delta;
    }
  }
  return result;
}

let schedulerRunning = false;

export async function initScheduler(): Promise<void> {
  if (schedulerRunning) return;
  const agentDir = getAgentDir("analyst");
  try {
    await _startScheduler({
      agentDir,
      runPrompt: runAgentPrompt,
      broadcastToBrowsers: (msg: any) => {
        console.log(`[scheduler-broadcast] ${JSON.stringify(msg)}`);
      },
      appendToHistory: (msg: any) => {
        db.insert(agentLogTable).values({
          agent: "analyst",
          action: `schedule_${msg.type || "event"}`,
          details: JSON.stringify(msg).substring(0, 500),
        }).catch(() => {});
      },
    });
    schedulerRunning = true;
    console.log("[peter] Scheduler initialized for analyst agent");
  } catch (err) {
    console.error("[peter] Failed to start scheduler:", err);
  }
}

export async function reloadAgentSchedules(): Promise<void> {
  const agentDir = getAgentDir("analyst");
  await _reloadSchedules({
    agentDir,
    runPrompt: runAgentPrompt,
    broadcastToBrowsers: (msg: any) => {
      console.log(`[scheduler-broadcast] ${JSON.stringify(msg)}`);
    },
    appendToHistory: (msg: any) => {
      db.insert(agentLogTable).values({
        agent: "analyst",
        action: `schedule_${msg.type || "event"}`,
        details: JSON.stringify(msg).substring(0, 500),
      }).catch(() => {});
    },
  });
}

export async function getSchedules(): Promise<ScheduleDefinition[]> {
  const agentDir = getAgentDir("analyst");
  return _discoverSchedules(agentDir);
}

export async function updateScheduleStatus(id: string, updates: { enabled?: boolean; cron?: string }): Promise<void> {
  const agentDir = getAgentDir("analyst");
  await _updateScheduleMeta(agentDir, id, updates);
  await reloadAgentSchedules();
}

export async function getWorkflows(agentName: string): Promise<any[]> {
  const agentDir = getAgentDir(agentName);
  return _discoverWorkflows(agentDir);
}

export async function loadFlow(agentName: string, flowName: string): Promise<any> {
  const agentDir = getAgentDir(agentName);
  const filePath = path.join(agentDir, "workflows", `${flowName}.yaml`);
  return _loadFlowDefinition(filePath);
}

export async function saveFlow(agentName: string, flow: { name: string; description: string; steps: { skill: string; prompt: string; channel?: string }[] }): Promise<string> {
  const agentDir = getAgentDir(agentName);
  return _saveFlowDefinition(agentDir, flow);
}

export async function deleteFlow(agentName: string, flowName: string): Promise<void> {
  const agentDir = getAgentDir(agentName);
  return _deleteFlowDefinition(agentDir, flowName);
}

export async function getSkills(agentName: string): Promise<any[]> {
  const agentDir = getAgentDir(agentName);
  return _discoverSkills(agentDir);
}

export async function createSchedule(schedule: ScheduleDefinition): Promise<string> {
  const agentDir = getAgentDir("analyst");
  const filePath = await _saveSchedule(agentDir, schedule);
  await reloadAgentSchedules();
  return filePath;
}

export async function removeSchedule(id: string): Promise<void> {
  const agentDir = getAgentDir("analyst");
  await _deleteSchedule(agentDir, id);
  await reloadAgentSchedules();
}

export { getAgentDir };
