import { Router, type IRouter } from "express";
import { db, emailsTable, investorsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import {
  ListEmailsQueryParams,
  GetEmailsByInvestorParams,
  SendEmailParams,
  UpdateEmailParams,
  UpdateEmailBody,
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

router.put("/emails/:emailId", async (req, res): Promise<void> => {
  const params = UpdateEmailParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const body = UpdateEmailBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const [existing] = await db.select().from(emailsTable).where(eq(emailsTable.id, params.data.emailId));
  if (!existing) {
    res.status(404).json({ error: "Email not found" });
    return;
  }

  if (existing.status !== "draft") {
    res.status(400).json({ error: "Can only edit draft emails" });
    return;
  }

  const updateData: Record<string, string> = {};
  if (body.data.subject !== undefined) updateData.subject = body.data.subject;
  if (body.data.body !== undefined) updateData.body = body.data.body;

  const [updated] = await db.update(emailsTable)
    .set(updateData)
    .where(eq(emailsTable.id, params.data.emailId))
    .returning();

  const [withInvestor] = await db.select({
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
    .where(eq(emailsTable.id, updated.id));

  res.json(withInvestor);
});

const GUARDRAIL_RECIPIENT = "vidur@lyzr.ai";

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

  let sendSuccess = true;
  let sendMessage = `Email queued for ${GUARDRAIL_RECIPIENT} (demo guardrail active)`;

  if (process.env.INSTANTLY_API_KEY) {
    try {
      const resp = await fetch("https://api.instantly.ai/api/v2/emails/send", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${process.env.INSTANTLY_API_KEY}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          from_email: "peter@lyzr.ai",
          to: GUARDRAIL_RECIPIENT,
          subject: `[DEMO] ${email.subject || "No subject"}`,
          body: `--- DEMO MODE: Originally addressed to ${investor?.partnerName || "Unknown"} (${investor?.partnerEmail || "no email"}) at ${investor?.firmName || "Unknown Firm"} ---\n\n${email.body || ""}`,
        })
      });
      if (!resp.ok) {
        sendSuccess = false;
        sendMessage = `Instantly API returned ${resp.status}`;
      }
    } catch (err: unknown) {
      sendSuccess = false;
      sendMessage = err instanceof Error ? err.message : String(err);
    }
  }

  if (!sendSuccess) {
    res.status(502).json({ error: sendMessage });
    return;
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
