import { Router, type IRouter } from "express";
import { db, agentLogTable } from "@workspace/db";
import { desc, eq } from "drizzle-orm";
import { GetActivityQueryParams } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/activity", async (req, res): Promise<void> => {
  const query = GetActivityQueryParams.safeParse(req.query);
  const limit = query.success ? (query.data.limit || 50) : 50;

  let q = db.select().from(agentLogTable).orderBy(desc(agentLogTable.createdAt)).limit(limit);

  const logs = await q;
  res.json(logs);
});

export default router;
