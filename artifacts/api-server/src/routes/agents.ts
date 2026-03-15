import { Router, type IRouter } from "express";
import { streamAgentChat } from "../lib/agent-engine";
import {
  ChatWithAnalystBody,
  ChatWithPeterBody,
  GetAgentFilesParams,
} from "@workspace/api-zod";
import fs from "fs";
import path from "path";

const router: IRouter = Router();

function buildFileTree(dirPath: string, basePath: string = ""): Array<{ name: string; path: string; type: string; content: string | null; children: unknown[] }> {
  if (!fs.existsSync(dirPath)) return [];

  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  const result: Array<{ name: string; path: string; type: string; content: string | null; children: unknown[] }> = [];

  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name);
    const relPath = basePath ? `${basePath}/${entry.name}` : entry.name;

    if (entry.name === "node_modules" || entry.name === ".git") continue;

    if (entry.isDirectory()) {
      result.push({
        name: entry.name,
        path: relPath,
        type: "directory",
        content: null,
        children: buildFileTree(fullPath, relPath),
      });
    } else {
      let content: string | null = null;
      try {
        const stat = fs.statSync(fullPath);
        if (stat.size < 50000) {
          content = fs.readFileSync(fullPath, "utf-8");
        }
      } catch { /* empty */ }

      result.push({
        name: entry.name,
        path: relPath,
        type: "file",
        content,
        children: [],
      });
    }
  }

  return result;
}

router.post("/agent/analyst/chat", async (req, res): Promise<void> => {
  const body = ChatWithAnalystBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache, no-transform",
    "Connection": "keep-alive",
    "X-Accel-Buffering": "no",
  });
  res.flushHeaders();

  let clientDisconnected = false;
  res.on("close", () => { clientDisconnected = true; });

  try {
    for await (const event of streamAgentChat("analyst", body.data.message, body.data.sessionId)) {
      if (clientDisconnected) break;
      res.write(`data: ${JSON.stringify(event)}\n\n`);
      if (typeof (res as any).flush === "function") (res as any).flush();
    }
  } catch (err: unknown) {
    if (!clientDisconnected) {
      const message = err instanceof Error ? err.message : String(err);
      try { res.write(`data: ${JSON.stringify({ type: "error", message })}\n\n`); } catch {}
    }
  }

  if (!clientDisconnected) res.end();
});

router.post("/agent/peter/chat", async (req, res): Promise<void> => {
  const body = ChatWithPeterBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache, no-transform",
    "Connection": "keep-alive",
    "X-Accel-Buffering": "no",
  });
  res.flushHeaders();

  let clientDisconnected = false;
  res.on("close", () => { clientDisconnected = true; });

  try {
    for await (const event of streamAgentChat("peter", body.data.message, body.data.sessionId)) {
      if (clientDisconnected) break;
      res.write(`data: ${JSON.stringify(event)}\n\n`);
      if (typeof (res as any).flush === "function") (res as any).flush();
    }
  } catch (err: unknown) {
    if (!clientDisconnected) {
      const message = err instanceof Error ? err.message : String(err);
      try { res.write(`data: ${JSON.stringify({ type: "error", message })}\n\n`); } catch {}
    }
  }

  if (!clientDisconnected) res.end();
});

router.get("/agent/:agentName/files", async (req, res): Promise<void> => {
  const params = GetAgentFilesParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const workspaceRoot = path.resolve(process.cwd(), "..", "..");
  const agentDir = path.resolve(workspaceRoot, "agents", params.data.agentName);
  if (!fs.existsSync(agentDir)) {
    res.status(404).json({ error: "Agent directory not found" });
    return;
  }

  res.json({
    name: params.data.agentName,
    files: buildFileTree(agentDir),
  });
});

export default router;
