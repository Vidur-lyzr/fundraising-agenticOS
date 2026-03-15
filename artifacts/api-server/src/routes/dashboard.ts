import { Router, type IRouter } from "express";
import { db, investorsTable, emailsTable } from "@workspace/db";
import { sql, avg, count, eq } from "drizzle-orm";

const router: IRouter = Router();

router.get("/dashboard/stats", async (_req, res): Promise<void> => {
  const [investorStats] = await db.select({
    total: count(),
    researched: count(sql`CASE WHEN ${investorsTable.researchStatus} = 'complete' THEN 1 END`),
    avgFitScore: avg(investorsTable.lyzrFitScore),
  }).from(investorsTable);

  const emailStats = await db.select({
    status: emailsTable.status,
    cnt: count(),
  }).from(emailsTable).groupBy(emailsTable.status);

  const emailCounts: Record<string, number> = {};
  for (const row of emailStats) {
    emailCounts[row.status] = row.cnt;
  }

  const outreachStats = await db.select({
    status: investorsTable.outreachStatus,
    cnt: count(),
  }).from(investorsTable).groupBy(investorsTable.outreachStatus);

  const pipelineStages = [
    { stage: "Researched", count: investorStats.researched },
    { stage: "Email Drafted", count: emailCounts["draft"] || 0 },
    { stage: "Sent", count: emailCounts["sent"] || 0 },
    { stage: "Opened", count: emailCounts["opened"] || 0 },
    { stage: "Replied", count: emailCounts["replied"] || 0 },
    { stage: "Meeting Scheduled", count: outreachStats.find(s => s.status === "meeting_scheduled")?.cnt || 0 },
  ];

  res.json({
    totalInvestors: investorStats.total,
    researchedCount: investorStats.researched,
    emailsSent: emailCounts["sent"] || 0,
    emailsOpened: emailCounts["opened"] || 0,
    emailsReplied: emailCounts["replied"] || 0,
    meetingsScheduled: outreachStats.find(s => s.status === "meeting_scheduled")?.cnt || 0,
    averageFitScore: Number(investorStats.avgFitScore) || 0,
    pipelineStages,
  });
});

export default router;
