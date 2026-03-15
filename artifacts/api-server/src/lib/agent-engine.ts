import { query } from "gitclaw";
import type { GCMessage } from "gitclaw";
import { db, agentLogTable } from "@workspace/db";
import path from "path";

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

  try {
    for await (const msg of query({
      prompt: message,
      dir: agentDir,
      model: "anthropic:claude-sonnet-4-20250514",
      replaceBuiltinTools: true,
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
          yield { type: "tool_use", name: lastToolName, input: (msg as any).args };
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

          yield { type: "tool_result", name: lastToolName, result: toolContent.substring(0, 2000) };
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

  await db.insert(agentLogTable).values({
    agent: agentName,
    action: "chat_completed",
    details: fullResponse.substring(0, 200),
  });

  yield { type: "done" };
}
