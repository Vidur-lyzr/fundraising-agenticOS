import { pgTable, text, serial, timestamp, real, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const investorsTable = pgTable("investors", {
  id: serial("id").primaryKey(),
  firmName: text("firm_name").notNull(),
  firmType: text("firm_type").notNull().default("vc"),
  firmTier: integer("firm_tier").notNull().default(2),
  partnerName: text("partner_name").notNull(),
  partnerTitle: text("partner_title"),
  partnerEmail: text("partner_email"),
  partnerLinkedin: text("partner_linkedin"),
  partnerTwitter: text("partner_twitter"),
  investmentThesis: text("investment_thesis"),
  recentPosts: text("recent_posts"),
  portfolioCompanies: text("portfolio_companies"),
  focusAreas: text("focus_areas"),
  geography: text("geography"),
  checkSizeMin: real("check_size_min"),
  checkSizeMax: real("check_size_max"),
  stageFocus: text("stage_focus"),
  fundSize: text("fund_size"),
  hasAiInfraBet: text("has_ai_infra_bet"),
  whiteSpaceForLyzr: text("white_space_for_lyzr"),
  primaryOutreachChannel: text("primary_outreach_channel"),
  warmIntroPath: text("warm_intro_path"),
  teamOwner: text("team_owner"),
  notes: text("notes"),
  source: text("source").default("manual"),
  enrichmentStatus: text("enrichment_status").notNull().default("pending"),
  lastResearchedAt: timestamp("last_researched_at", { withTimezone: true }),
  lyzrFitScore: real("lyzr_fit_score"),
  fitRationale: text("fit_rationale"),
  researchStatus: text("research_status").notNull().default("pending"),
  outreachStatus: text("outreach_status").notNull().default("not_started"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertInvestorSchema = createInsertSchema(investorsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertInvestor = z.infer<typeof insertInvestorSchema>;
export type Investor = typeof investorsTable.$inferSelect;
