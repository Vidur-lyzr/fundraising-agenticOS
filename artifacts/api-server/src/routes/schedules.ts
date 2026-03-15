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
  const { enabled } = req.body;

  if (typeof enabled !== "boolean") {
    res.status(400).json({ error: "enabled must be a boolean" });
    return;
  }

  try {
    await updateScheduleStatus(id, enabled);
    const schedules = await getSchedules();
    const updated = schedules.find(s => s.id === id);
    res.json(updated || { id, enabled });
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
