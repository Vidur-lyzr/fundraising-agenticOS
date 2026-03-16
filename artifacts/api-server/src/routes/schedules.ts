import { Router, type IRouter } from "express";
import {
  getSchedules, updateScheduleStatus, reloadAgentSchedules, getWorkflows,
  loadFlow, saveFlow, deleteFlow, getSkills, createSchedule, removeSchedule,
} from "../lib/agent-engine";

const router: IRouter = Router();
const KEBAB_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

router.get("/schedules", async (_req, res): Promise<void> => {
  try {
    const schedules = await getSchedules();
    res.json(schedules);
  } catch (err) {
    res.status(500).json({ error: "Failed to load schedules" });
  }
});

router.post("/schedules", async (req, res): Promise<void> => {
  const { id, prompt, cron, mode, runAt, enabled } = req.body;
  if (!id || !prompt || (!cron && !runAt)) {
    res.status(400).json({ error: "Provide id, prompt, and cron or runAt" });
    return;
  }
  try {
    const filePath = await createSchedule({
      id,
      prompt,
      cron: cron || "",
      mode: mode || "repeat",
      ...(runAt ? { runAt } : {}),
      enabled: enabled !== false,
      createdAt: new Date().toISOString(),
    });
    res.json({ created: true, id, filePath });
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Failed to create schedule" });
  }
});

router.put("/schedules/:id", async (req, res): Promise<void> => {
  const { id } = req.params;
  const { enabled, cron } = req.body;

  const updates: { enabled?: boolean; cron?: string } = {};
  if (typeof enabled === "boolean") updates.enabled = enabled;
  if (typeof cron === "string" && cron.trim()) updates.cron = cron.trim();

  if (Object.keys(updates).length === 0) {
    res.status(400).json({ error: "Provide 'enabled' (boolean) and/or 'cron' (string)" });
    return;
  }

  try {
    await updateScheduleStatus(id, updates);
    const schedules = await getSchedules();
    const updated = schedules.find(s => s.id === id);
    res.json(updated || { id, ...updates });
  } catch (err) {
    res.status(500).json({ error: "Failed to update schedule" });
  }
});

router.delete("/schedules/:id", async (req, res): Promise<void> => {
  if (!KEBAB_RE.test(req.params.id)) {
    res.status(400).json({ error: "Schedule ID must be kebab-case" });
    return;
  }
  try {
    await removeSchedule(req.params.id);
    res.json({ deleted: true, id: req.params.id });
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Failed to delete schedule" });
  }
});

router.post("/schedules/reload", async (_req, res): Promise<void> => {
  try {
    await reloadAgentSchedules();
    const schedules = await getSchedules();
    res.json({ reloaded: true, count: schedules.length });
  } catch (err) {
    res.status(500).json({ error: "Failed to reload schedules" });
  }
});

router.get("/workflows/:agent", async (req, res): Promise<void> => {
  const agentName = req.params.agent;
  if (agentName !== "analyst" && agentName !== "peter") {
    res.status(400).json({ error: "Agent must be 'analyst' or 'peter'" });
    return;
  }
  try {
    const workflows = await getWorkflows(agentName);
    res.json(workflows);
  } catch (err) {
    res.status(500).json({ error: "Failed to load workflows" });
  }
});

router.get("/workflows/:agent/:name", async (req, res): Promise<void> => {
  const { agent, name } = req.params;
  if (agent !== "analyst" && agent !== "peter") {
    res.status(400).json({ error: "Agent must be 'analyst' or 'peter'" });
    return;
  }
  if (!KEBAB_RE.test(name)) {
    res.status(400).json({ error: "Flow name must be kebab-case" });
    return;
  }
  try {
    const flow = await loadFlow(agent, name);
    res.json(flow);
  } catch (err: any) {
    res.status(404).json({ error: err.message || "Flow not found" });
  }
});

router.post("/workflows/:agent", async (req, res): Promise<void> => {
  const { agent } = req.params;
  if (agent !== "analyst" && agent !== "peter") {
    res.status(400).json({ error: "Agent must be 'analyst' or 'peter'" });
    return;
  }
  const { name, description, steps } = req.body;
  if (!name || !KEBAB_RE.test(name)) {
    res.status(400).json({ error: "Name must be kebab-case" });
    return;
  }
  if (!steps || !Array.isArray(steps) || steps.length === 0) {
    res.status(400).json({ error: "Provide steps array" });
    return;
  }
  try {
    const filePath = await saveFlow(agent, { name, description: description || "", steps });
    res.json({ saved: true, name, filePath });
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Failed to save flow" });
  }
});

router.delete("/workflows/:agent/:name", async (req, res): Promise<void> => {
  const { agent, name } = req.params;
  if (agent !== "analyst" && agent !== "peter") {
    res.status(400).json({ error: "Agent must be 'analyst' or 'peter'" });
    return;
  }
  if (!KEBAB_RE.test(name)) {
    res.status(400).json({ error: "Flow name must be kebab-case" });
    return;
  }
  try {
    await deleteFlow(agent, name);
    res.json({ deleted: true, name });
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Failed to delete flow" });
  }
});

router.get("/skills/:agent", async (req, res): Promise<void> => {
  const { agent } = req.params;
  if (agent !== "analyst" && agent !== "peter") {
    res.status(400).json({ error: "Agent must be 'analyst' or 'peter'" });
    return;
  }
  try {
    const skills = await getSkills(agent);
    res.json(skills);
  } catch (err) {
    res.status(500).json({ error: "Failed to load skills" });
  }
});

export default router;
