---
name: deep-research-workflow
description: Multi-step comprehensive research workflow for investor intelligence gathering
---

# Deep Research Workflow

A structured 6-phase research pipeline that combines web intelligence, thesis extraction, competitive mapping, and quantitative scoring into a complete investor profile.

## Phase 1: Discovery & Deduplication
Before researching any firm, verify it does not already exist in the database:
- Use `query-database` to check: `SELECT id, firm_name, enrichment_status FROM investors WHERE LOWER(firm_name) LIKE LOWER('%FIRM%')`
- If the firm exists and enrichment_status = 'complete', skip unless performing a refresh
- If the firm exists with 'pending' or 'partial', proceed to enrich

## Phase 2: Firm-Level Intelligence
Gather structural data about the firm:
- Use `search-google` for "FIRM_NAME venture capital AUM fund size"
- Use `scrape-webpage` on the firm's official website (About page, Portfolio page)
- Extract: total AUM, latest fund size, number of partners, office locations, founding year
- Extract: full portfolio list with categories (AI, SaaS, Fintech, etc.)

## Phase 3: Partner Identification & Matching
Find the best partner match for Lyzr:
- Use `search-google` for "FIRM_NAME team partners managing directors"
- Use `scrape-webpage` on the firm's team page
- For each partner, evaluate:
  1. Do they cover AI/ML, enterprise software, developer tools, or infrastructure?
  2. Have they led investments in adjacent companies?
  3. Do they have a public thesis about AI agents, LLMs, or compliance tech?
- Rank partners by alignment and select the top match

## Phase 4: Deep Partner Intelligence
For the selected partner, build a comprehensive profile:
- Use `search-google` for "PARTNER_NAME investment thesis blog"
- Use `search-google` for "PARTNER_NAME AI agents enterprise software"
- Use `scrape-webpage` on any thesis posts, interviews, or talks
- Look for their LinkedIn profile URL
- Look for their Twitter/X profile and recent posts about AI
- Extract: specific investment thesis quotes, recent focus topics, speaking engagements

## Phase 5: Competitive & Portfolio Analysis
Map the partner's portfolio to identify adjacency:
- List all companies in their portfolio related to: AI infrastructure, developer tools, enterprise SaaS, compliance/governance
- For each adjacent portfolio company, note: what it does, when invested, round size if public
- Identify potential synergies or conflicts with Lyzr
- Flag any direct competitors in portfolio (if found, note in fit_rationale)

## Phase 6: Quantitative Scoring & Database Update
Score the fit and persist everything:
- Apply the `score-fit` skill methodology:
  - Thesis Alignment (0-30): How well does their stated thesis match Lyzr's enterprise AI agent infrastructure positioning?
  - Portfolio Adjacency (0-25): How many adjacent investments exist? Any competitors?
  - Recent Interest Signals (0-25): Are they actively publishing about AI agents/LLMs/enterprise AI?
  - Stage Fit (0-20): Do they invest at Series B? Is check size in $10-30M range?
- Write total score and detailed rationale per dimension

Then use `write-database` to persist. First check if the investor already exists:
```sql
SELECT id FROM investors WHERE LOWER(firm_name) = LOWER('FIRM') AND LOWER(partner_name) = LOWER('PARTNER')
```

If exists, UPDATE with enriched data:
```sql
UPDATE investors SET
  investment_thesis = '...', recent_posts = '...', portfolio_companies = '...',
  focus_areas = '...', lyzr_fit_score = XX, fit_rationale = '...',
  research_status = 'complete', enrichment_status = 'complete',
  geography = '...', check_size_min = X, check_size_max = Y,
  stage_focus = '...', fund_size = '...', last_researched_at = NOW()
WHERE id = INVESTOR_ID
```

If not exists, INSERT:
```sql
INSERT INTO investors (
  firm_name, firm_type, firm_tier, partner_name, partner_title,
  partner_email, partner_linkedin, partner_twitter,
  investment_thesis, recent_posts, portfolio_companies, focus_areas,
  lyzr_fit_score, fit_rationale, research_status,
  geography, check_size_min, check_size_max, stage_focus, fund_size,
  source, enrichment_status, last_researched_at
) VALUES (...)
```

Log the action:
```sql
INSERT INTO agent_log (agent, action, details)
VALUES ('analyst', 'deep_research_complete', 'Completed 6-phase deep research on FIRM_NAME / PARTNER_NAME. Fit score: XX/100')
```

## Quality Gates
- Never save a record without at least: firm_name, partner_name, investment_thesis, lyzr_fit_score, fit_rationale
- Always set enrichment_status to 'complete' after full workflow
- Always set last_researched_at to NOW()
- If a phase fails (scraping blocked, no data found), set enrichment_status to 'partial' and note what's missing in fit_rationale
