import { Router, type IRouter } from "express";
import { db, emailsTable, investorsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import {
  ListEmailsQueryParams,
  GetEmailsByInvestorParams,
  SendEmailParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/emails", async (req, res): Promise<void> => {
  const query = ListEmailsQueryParams.safeParse(req.query);

  const emails = await db.select({
    id: emailsTable.id,
    investorId: emailsTable.investorId,
    emailType: emailsTable.emailType,
    subject: emailsTable.subject,
    body: emailsTable.body,
    sentAt: emailsTable.sentAt,
    openedAt: emailsTable.openedAt,
    repliedAt: emailsTable.repliedAt,
    instantlyCampaignId: emailsTable.instantlyCampaignId,
    status: emailsTable.status,
    investorName: investorsTable.partnerName,
    firmName: investorsTable.firmName,
  })
    .from(emailsTable)
    .leftJoin(investorsTable, eq(emailsTable.investorId, investorsTable.id));

  res.json(emails);
});

router.get("/emails/:investorId", async (req, res): Promise<void> => {
  const params = GetEmailsByInvestorParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const emails = await db.select({
    id: emailsTable.id,
    investorId: emailsTable.investorId,
    emailType: emailsTable.emailType,
    subject: emailsTable.subject,
    body: emailsTable.body,
    sentAt: emailsTable.sentAt,
    openedAt: emailsTable.openedAt,
    repliedAt: emailsTable.repliedAt,
    instantlyCampaignId: emailsTable.instantlyCampaignId,
    status: emailsTable.status,
    investorName: investorsTable.partnerName,
    firmName: investorsTable.firmName,
  })
    .from(emailsTable)
    .leftJoin(investorsTable, eq(emailsTable.investorId, investorsTable.id))
    .where(eq(emailsTable.investorId, params.data.investorId));

  res.json(emails);
});

router.post("/emails/:emailId/send", async (req, res): Promise<void> => {
  const params = SendEmailParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [email] = await db.select().from(emailsTable).where(eq(emailsTable.id, params.data.emailId));
  if (!email) {
    res.status(404).json({ error: "Email not found" });
    return;
  }

  if (email.status !== "draft") {
    res.status(400).json({ error: "Can only send draft emails" });
    return;
  }

  const [investor] = await db.select().from(investorsTable).where(eq(investorsTable.id, email.investorId));
  if (!investor?.partnerEmail) {
    res.status(400).json({ error: "Investor has no email address" });
    return;
  }

  let sendResult = { success: true, message: "Email queued" };
  if (process.env.INSTANTLY_API_KEY) {
    try {
      const resp = await fetch("https://api.instantly.ai/api/v2/emails/send", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${process.env.INSTANTLY_API_KEY}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          from_email: "peter@board.ai",
          to: investor.partnerEmail,
          subject: email.subject,
          body: email.body,
        })
      });
      sendResult = await resp.json();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      sendResult = { success: false, message };
    }
  }

  const [updated] = await db.update(emailsTable)
    .set({ status: "sent", sentAt: new Date() })
    .where(eq(emailsTable.id, params.data.emailId))
    .returning();

  await db.update(investorsTable)
    .set({ outreachStatus: "email_sent" })
    .where(eq(investorsTable.id, email.investorId));

  res.json(updated);
});

export default router;
