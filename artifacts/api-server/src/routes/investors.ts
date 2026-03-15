import { Router, type IRouter } from "express";
import { db, investorsTable } from "@workspace/db";
import { eq, desc, asc } from "drizzle-orm";
import {
  ListInvestorsQueryParams,
  GetInvestorParams,
  UpdateInvestorParams,
  UpdateInvestorBody,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/investors", async (req, res): Promise<void> => {
  const query = ListInvestorsQueryParams.safeParse(req.query);
  let q = db.select().from(investorsTable);

  const investors = await q.orderBy(desc(investorsTable.lyzrFitScore));
  res.json(investors);
});

router.get("/investors/:id", async (req, res): Promise<void> => {
  const params = GetInvestorParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [investor] = await db.select().from(investorsTable).where(eq(investorsTable.id, params.data.id));
  if (!investor) {
    res.status(404).json({ error: "Investor not found" });
    return;
  }

  res.json(investor);
});

router.put("/investors/:id", async (req, res): Promise<void> => {
  const params = UpdateInvestorParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const body = UpdateInvestorBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const [investor] = await db.update(investorsTable)
    .set(body.data)
    .where(eq(investorsTable.id, params.data.id))
    .returning();

  if (!investor) {
    res.status(404).json({ error: "Investor not found" });
    return;
  }

  res.json(investor);
});

export default router;
