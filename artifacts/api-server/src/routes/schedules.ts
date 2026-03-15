import { Router, type IRouter } from "express";
import { getSchedules, updateScheduleStatus, reloadAgentSchedules, getWorkflows } from "../lib/agent-engine";

const router: IRouter = Router();

router.get("/schedules", async (_req, res): Promise<void> => {
  try {
    const schedules = await getSchedules();
    res.json(schedules);
  } catch (err) {
    res.status(500).json({ error: "Failed to load schedules" });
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

export default router;
