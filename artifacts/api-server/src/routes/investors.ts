import { Router, type IRouter } from "express";
import { db, investorsTable } from "@workspace/db";
import { eq, desc, sql, ilike, and, gte, lte, or } from "drizzle-orm";
import Anthropic from "@anthropic-ai/sdk";
import multer from "multer";

const router: IRouter = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

router.get("/investors/stats/summary", async (_req, res): Promise<void> => {
  const [totals] = await db.select({
    total: sql<number>`count(*)`,
    enriched: sql<number>`count(*) filter (where enrichment_status = 'complete')`,
    partial: sql<number>`count(*) filter (where enrichment_status = 'partial')`,
    pending: sql<number>`count(*) filter (where enrichment_status = 'pending')`,
    avgScore: sql<number>`coalesce(avg(lyzr_fit_score), 0)`,
    highFit: sql<number>`count(*) filter (where lyzr_fit_score >= 80)`,
    withGeography: sql<number>`count(*) filter (where geography is not null and geography != '')`,
  }).from(investorsTable);

  const byGeography = await db.select({
    geography: investorsTable.geography,
    count: sql<number>`count(*)`,
  }).from(investorsTable)
    .where(sql`geography is not null and geography != ''`)
    .groupBy(investorsTable.geography)
    .orderBy(sql`count(*) desc`)
    .limit(10);

  const byStage = await db.select({
    stage: investorsTable.stageFocus,
    count: sql<number>`count(*)`,
  }).from(investorsTable)
    .where(sql`stage_focus is not null and stage_focus != ''`)
    .groupBy(investorsTable.stageFocus)
    .orderBy(sql`count(*) desc`);

  const byTier = await db.select({
    tier: investorsTable.firmTier,
    count: sql<number>`count(*)`,
  }).from(investorsTable)
    .groupBy(investorsTable.firmTier)
    .orderBy(investorsTable.firmTier);

  res.json({
    total: totals.total,
    enrichment: {
      complete: totals.enriched,
      partial: totals.partial,
      pending: totals.pending,
    },
    avgFitScore: Math.round(Number(totals.avgScore)),
    highFitCount: totals.highFit,
    withGeography: totals.withGeography,
    byGeography,
    byStage,
    byTier,
  });
});

function parseCSV(text: string): Record<string, string>[] {
  const lines = text.split(/\r?\n/).filter(l => l.trim());
  if (lines.length < 2) return [];

  const parseRow = (line: string): string[] => {
    const fields: string[] = [];
    let current = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        fields.push(current.trim());
        current = "";
      } else {
        current += ch;
      }
    }
    fields.push(current.trim());
    return fields;
  };

  let headerIdx = 0;
  for (let i = 0; i < lines.length; i++) {
    const cols = parseRow(lines[i]);
    const nonEmpty = cols.filter(c => c.trim()).length;
    if (nonEmpty >= 3) {
      headerIdx = i;
      break;
    }
  }

  const headers = parseRow(lines[headerIdx]).map(h =>
    h.replace(/^["']|["']$/g, "").trim().toLowerCase().replace(/\s+/g, "_")
  );

  return lines.slice(headerIdx + 1).map(line => {
    const values = parseRow(line);
    const row: Record<string, string> = {};
    headers.forEach((h, i) => {
      row[h] = values[i] || "";
    });
    return row;
  });
}

const CSV_FIELD_MAP: Record<string, string> = {
  firm_name: "firmName",
  firm: "firmName",
  company: "firmName",
  vc_firm: "firmName",
  "vc_/_fund_name": "firmName",
  firm_type: "firmType",
  type: "firmType",
  category: "firmType",
  firm_tier: "firmTier",
  tier: "firmTier",
  priority_tier: "firmTier",
  partner_name: "partnerName",
  partner: "partnerName",
  contact: "partnerName",
  name: "partnerName",
  "key_partner(s)": "partnerName",
  partner_title: "partnerTitle",
  title: "partnerTitle",
  role: "partnerTitle",
  partner_email: "partnerEmail",
  email: "partnerEmail",
  partner_linkedin: "partnerLinkedin",
  linkedin: "partnerLinkedin",
  linkedin_url: "partnerLinkedin",
  partner_twitter: "partnerTwitter",
  twitter: "partnerTwitter",
  social_handles: "partnerTwitter",
  investment_thesis: "investmentThesis",
  thesis: "investmentThesis",
  "ai/enterprise_thesis": "investmentThesis",
  focus_areas: "focusAreas",
  focus: "focusAreas",
  sectors: "focusAreas",
  geography: "geography",
  location: "geography",
  region: "geography",
  stage_focus: "stageFocus",
  stage: "stageFocus",
  check_size_min: "checkSizeMin",
  min_check: "checkSizeMin",
  check_size_max: "checkSizeMax",
  max_check: "checkSizeMax",
  typical_check: "checkSize",
  "typical_check_(series_b)": "checkSize",
  fund_size: "fundSize",
  "aum_/_fund_size": "fundSize",
  portfolio_companies: "portfolioCompanies",
  portfolio: "portfolioCompanies",
  notable_ai_portfolio: "portfolioCompanies",
  lyzr_fit_score: "lyzrFitScore",
  "lyzr_fit_score_(1-10)": "lyzrFitScore",
  fit_score: "lyzrFitScore",
  lyzr_pitch_angle: "fitRationale",
  fit_rationale: "fitRationale",
  "has_ai_infra_bet?": "hasAiInfraBet",
  has_ai_infra_bet: "hasAiInfraBet",
  "white_space_for_lyzr?": "whiteSpaceForLyzr",
  white_space_for_lyzr: "whiteSpaceForLyzr",
  primary_outreach_channel: "primaryOutreachChannel",
  outreach_channel: "primaryOutreachChannel",
  warm_intro_path: "warmIntroPath",
  intro_path: "warmIntroPath",
  team_owner: "teamOwner",
  owner: "teamOwner",
  "notes_/_next_step": "notes",
  notes: "notes",
  next_step: "notes",
};

router.post("/investors/bulk-upload", upload.single("file"), async (req, res): Promise<void> => {
  try {
    if (!req.file) {
      res.status(400).json({ error: "No file uploaded" });
      return;
    }

    const text = req.file.buffer.toString("utf-8");
    const rows = parseCSV(text);

    if (rows.length === 0) {
      res.status(400).json({ error: "CSV file is empty or has no data rows" });
      return;
    }

    const results = { created: 0, skipped: 0, errors: [] as string[] };

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const mapped: Record<string, any> = {};

      for (const [csvCol, value] of Object.entries(row)) {
        const dbField = CSV_FIELD_MAP[csvCol];
        if (dbField && value) {
          mapped[dbField] = value;
        }
      }

      if (!mapped.firmName || !mapped.partnerName) {
        results.errors.push(`Row ${i + 2}: Missing required field (firm_name or partner_name)`);
        results.skipped++;
        continue;
      }

      if (mapped.firmTier) {
        const tierStr = String(mapped.firmTier).toLowerCase();
        if (tierStr.includes("high") || tierStr.includes("🔴")) mapped.firmTier = 1;
        else if (tierStr.includes("medium") || tierStr.includes("🟡")) mapped.firmTier = 2;
        else if (tierStr.includes("low") || tierStr.includes("🟢")) mapped.firmTier = 3;
        else mapped.firmTier = parseInt(mapped.firmTier) || 2;
      }

      if (mapped.lyzrFitScore) {
        let score = parseFloat(mapped.lyzrFitScore) || 0;
        if (score <= 10) score = score * 10;
        mapped.lyzrFitScore = Math.round(score);
      }

      if (mapped.checkSize && !mapped.checkSizeMin) {
        const checkMatch = String(mapped.checkSize).match(/\$?([\d.]+)[–\-−]+([\d.]+)/);
        if (checkMatch) {
          mapped.checkSizeMin = parseFloat(checkMatch[1]);
          mapped.checkSizeMax = parseFloat(checkMatch[2]);
        }
        delete mapped.checkSize;
      }

      if (mapped.checkSizeMin) mapped.checkSizeMin = parseFloat(mapped.checkSizeMin) || null;
      if (mapped.checkSizeMax) mapped.checkSizeMax = parseFloat(mapped.checkSizeMax) || null;

      if (mapped.firmType) {
        const ft = String(mapped.firmType).toLowerCase();
        if (ft.includes("cvc") || ft.includes("corporate")) mapped.firmType = "cvc";
        else if (ft.includes("growth")) mapped.firmType = "growth";
        else mapped.firmType = "vc";
      }
      if (!mapped.firmType) mapped.firmType = "vc";

      try {
        await db.insert(investorsTable).values({
          firmName: mapped.firmName,
          firmType: mapped.firmType || "vc",
          firmTier: mapped.firmTier || 2,
          partnerName: mapped.partnerName,
          partnerTitle: mapped.partnerTitle || null,
          partnerEmail: mapped.partnerEmail || null,
          partnerLinkedin: mapped.partnerLinkedin || null,
          partnerTwitter: mapped.partnerTwitter || null,
          investmentThesis: mapped.investmentThesis || null,
          focusAreas: mapped.focusAreas || null,
          geography: mapped.geography || null,
          stageFocus: mapped.stageFocus || null,
          checkSizeMin: mapped.checkSizeMin || null,
          checkSizeMax: mapped.checkSizeMax || null,
          fundSize: mapped.fundSize || null,
          portfolioCompanies: mapped.portfolioCompanies || null,
          lyzrFitScore: mapped.lyzrFitScore || null,
          fitRationale: mapped.fitRationale || null,
          hasAiInfraBet: mapped.hasAiInfraBet || null,
          whiteSpaceForLyzr: mapped.whiteSpaceForLyzr || null,
          primaryOutreachChannel: mapped.primaryOutreachChannel || null,
          warmIntroPath: mapped.warmIntroPath || null,
          teamOwner: mapped.teamOwner || null,
          notes: mapped.notes || null,
          source: "csv_upload",
          enrichmentStatus: "pending",
          researchStatus: "pending",
          outreachStatus: "not_started",
        });
        results.created++;
      } catch (err: any) {
        results.errors.push(`Row ${i + 2}: ${err.message?.slice(0, 100)}`);
        results.skipped++;
      }
    }

    res.json({
      totalRows: rows.length,
      created: results.created,
      skipped: results.skipped,
      errors: results.errors.slice(0, 20),
      detectedColumns: Object.keys(rows[0] || {}),
      mappedColumns: Object.keys(rows[0] || {}).filter(k => CSV_FIELD_MAP[k]),
    });
  } catch (err: any) {
    console.error("[CSV upload error]", err);
    res.status(500).json({ error: "Failed to process CSV", details: err.message });
  }
});

interface FilterCondition {
  field: string;
  operator: "eq" | "neq" | "gte" | "lte" | "like" | "in";
  value: string | number | string[];
}

interface ParsedFilters {
  conditions: FilterCondition[];
  logic: "and" | "or";
  description: string;
}

const ALLOWED_FIELDS: Record<string, any> = {
  firm_name: investorsTable.firmName,
  firm_type: investorsTable.firmType,
  firm_tier: investorsTable.firmTier as any,
  partner_name: investorsTable.partnerName,
  partner_title: investorsTable.partnerTitle as any,
  investment_thesis: investorsTable.investmentThesis as any,
  focus_areas: investorsTable.focusAreas as any,
  geography: investorsTable.geography as any,
  stage_focus: investorsTable.stageFocus as any,
  check_size_min: investorsTable.checkSizeMin as any,
  check_size_max: investorsTable.checkSizeMax as any,
  fund_size: investorsTable.fundSize as any,
  lyzr_fit_score: investorsTable.lyzrFitScore as any,
  enrichment_status: investorsTable.enrichmentStatus as any,
  research_status: investorsTable.researchStatus as any,
  outreach_status: investorsTable.outreachStatus as any,
  portfolio_companies: investorsTable.portfolioCompanies as any,
};

function buildDrizzleCondition(cond: FilterCondition) {
  const col = ALLOWED_FIELDS[cond.field];
  if (!col) return null;

  switch (cond.operator) {
    case "eq": return eq(col, cond.value as any);
    case "gte": return gte(col, cond.value as any);
    case "lte": return lte(col, cond.value as any);
    case "like": return ilike(col, `%${String(cond.value)}%`);
    default: return null;
  }
}

const anthropic = new Anthropic();

router.post("/investors/search", async (req, res): Promise<void> => {
  const { query: searchQuery } = req.body;

  if (!searchQuery || typeof searchQuery !== "string") {
    res.status(400).json({ error: "query is required" });
    return;
  }

  try {
    const response = await anthropic.messages.create({
      model: "claude-sonnet-4-20250514",
      max_tokens: 500,
      messages: [{
        role: "user",
        content: `Convert this natural language search into structured filters for an "investors" table.

Available fields and their types:
- firm_name (text), firm_type (text: vc/pe/cvc/angel), firm_tier (integer: 1-3)
- partner_name (text), partner_title (text), investment_thesis (text)
- focus_areas (text), geography (text), stage_focus (text: seed/series-a/series-b/growth)
- check_size_min (number, in millions), check_size_max (number, in millions), fund_size (text)
- lyzr_fit_score (number: 0-100), enrichment_status (text: pending/partial/complete)
- research_status (text: pending/in_progress/complete), outreach_status (text: not_started/draft/sent/replied)
- portfolio_companies (text)

User query: "${searchQuery}"

Respond with ONLY a JSON object:
{
  "conditions": [
    {"field": "field_name", "operator": "eq|gte|lte|like", "value": "value"}
  ],
  "logic": "and" or "or",
  "description": "what this filter does"
}

Use "like" for text matching, "eq" for exact matches, "gte"/"lte" for numeric comparisons.
Only use fields from the list above. Never include SQL syntax.`
      }],
    });

    const content = (response.content[0] as any).text;
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      res.status(400).json({ error: "Could not parse search query" });
      return;
    }

    const parsed: ParsedFilters = JSON.parse(jsonMatch[0]);

    if (!Array.isArray(parsed.conditions) || parsed.conditions.length === 0) {
      res.status(400).json({ error: "No valid filters extracted from query" });
      return;
    }

    const drizzleConditions = parsed.conditions
      .filter(c => ALLOWED_FIELDS[c.field])
      .map(buildDrizzleCondition)
      .filter(Boolean);

    if (drizzleConditions.length === 0) {
      res.status(400).json({ error: "No valid filters could be constructed" });
      return;
    }

    const whereClause = parsed.logic === "or"
      ? or(...(drizzleConditions as any[]))
      : and(...(drizzleConditions as any[]));

    const results = await db
      .select()
      .from(investorsTable)
      .where(whereClause)
      .orderBy(desc(investorsTable.lyzrFitScore))
      .limit(100);

    res.json({
      query: searchQuery,
      description: parsed.description,
      filters: parsed.conditions,
      results,
      count: results.length,
    });
  } catch (err: any) {
    console.error("[NL search error]", err);
    res.status(500).json({ error: "Search failed", details: err.message });
  }
});

router.get("/investors", async (req, res): Promise<void> => {
  const { geography, stageFocus, tier, enrichmentStatus, minScore } = req.query;

  const conditions = [];
  if (geography && typeof geography === "string") {
    conditions.push(ilike(investorsTable.geography, `%${geography}%`));
  }
  if (stageFocus && typeof stageFocus === "string") {
    conditions.push(ilike(investorsTable.stageFocus, `%${stageFocus}%`));
  }
  if (tier && typeof tier === "string") {
    conditions.push(eq(investorsTable.firmTier, parseInt(tier)));
  }
  if (enrichmentStatus && typeof enrichmentStatus === "string") {
    conditions.push(eq(investorsTable.enrichmentStatus, enrichmentStatus));
  }
  if (minScore && typeof minScore === "string") {
    conditions.push(gte(investorsTable.lyzrFitScore, parseFloat(minScore)));
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const investors = await db
    .select()
    .from(investorsTable)
    .where(whereClause)
    .orderBy(desc(investorsTable.lyzrFitScore));

  res.json(investors);
});

router.get("/investors/:id", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid investor ID" });
    return;
  }

  const [investor] = await db.select().from(investorsTable).where(eq(investorsTable.id, id));
  if (!investor) {
    res.status(404).json({ error: "Investor not found" });
    return;
  }

  res.json(investor);
});

const UPDATABLE_FIELDS = new Set([
  "firmName", "firmType", "firmTier", "partnerName", "partnerTitle",
  "partnerEmail", "partnerLinkedin", "partnerTwitter", "investmentThesis",
  "recentPosts", "portfolioCompanies", "focusAreas", "geography",
  "checkSizeMin", "checkSizeMax", "stageFocus", "fundSize",
  "enrichmentStatus", "lyzrFitScore", "fitRationale",
  "researchStatus", "outreachStatus",
]);

router.put("/investors/:id", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid investor ID" });
    return;
  }

  const safeBody: Record<string, any> = {};
  for (const [key, value] of Object.entries(req.body)) {
    if (UPDATABLE_FIELDS.has(key)) {
      safeBody[key] = value;
    }
  }

  if (Object.keys(safeBody).length === 0) {
    res.status(400).json({ error: "No valid fields to update" });
    return;
  }

  const [investor] = await db.update(investorsTable)
    .set(safeBody)
    .where(eq(investorsTable.id, id))
    .returning();

  if (!investor) {
    res.status(404).json({ error: "Investor not found" });
    return;
  }

  res.json(investor);
});

export default router;
