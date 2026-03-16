import { db, investorsTable } from "@workspace/db";
import { count } from "drizzle-orm";
import seedData from "../data/seed-investors.json" with { type: "json" };

export async function seedInvestorsIfEmpty() {
  try {
    const [result] = await db.select({ total: count() }).from(investorsTable);
    if (result.total >= 10) {
      console.log(`[seed] Database already has ${result.total} investors, skipping seed.`);
      return;
    }

    console.log(`[seed] Database has ${result.total} investors. Seeding ${seedData.length} investors...`);

    let inserted = 0;
    for (const inv of seedData as any[]) {
      try {
        await db.insert(investorsTable).values({
          firmName: inv.firm_name,
          firmType: inv.firm_type || "vc",
          firmTier: inv.firm_tier || 2,
          partnerName: inv.partner_name,
          partnerTitle: inv.partner_title || null,
          partnerEmail: inv.partner_email || null,
          partnerLinkedin: inv.partner_linkedin || null,
          partnerTwitter: inv.partner_twitter || null,
          investmentThesis: inv.investment_thesis || null,
          recentPosts: typeof inv.recent_posts === "object" ? JSON.stringify(inv.recent_posts) : inv.recent_posts || null,
          portfolioCompanies: typeof inv.portfolio_companies === "object" ? JSON.stringify(inv.portfolio_companies) : inv.portfolio_companies || null,
          focusAreas: typeof inv.focus_areas === "object" ? JSON.stringify(inv.focus_areas) : inv.focus_areas || null,
          geography: inv.geography || null,
          checkSizeMin: inv.check_size_min || null,
          checkSizeMax: inv.check_size_max || null,
          stageFocus: inv.stage_focus || null,
          fundSize: inv.fund_size || null,
          hasAiInfraBet: inv.has_ai_infra_bet || null,
          whiteSpaceForLyzr: inv.white_space_for_lyzr || null,
          primaryOutreachChannel: inv.primary_outreach_channel || null,
          warmIntroPath: inv.warm_intro_path || null,
          teamOwner: inv.team_owner || null,
          notes: inv.notes || null,
          source: inv.source || "seed",
          enrichmentStatus: inv.enrichment_status || "pending",
          lyzrFitScore: inv.lyzr_fit_score || null,
          fitRationale: inv.fit_rationale || null,
          researchStatus: inv.research_status || "pending",
          outreachStatus: inv.outreach_status || "not_started",
        });
        inserted++;
      } catch (e: any) {
        console.warn(`[seed] Skipped ${inv.firm_name}: ${e.message?.substring(0, 80)}`);
      }
    }

    console.log(`[seed] Seeded ${inserted}/${seedData.length} investors successfully.`);
  } catch (e) {
    console.error("[seed] Seeding failed:", e);
  }
}
