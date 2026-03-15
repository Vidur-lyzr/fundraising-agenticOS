---
name: monitor-social
description: Monitor social media and news for investor activity signals relevant to Lyzr
---

# Monitor Social Media & News

Systematic monitoring of investor social activity to detect engagement signals, thesis shifts, and outreach timing opportunities.

## Trigger Conditions
This skill should run:
- Daily via the `daily-social-monitoring` schedule
- On-demand when asked to check signals for a specific investor
- Before crafting outreach (to include fresh signals in emails)

## Phase 1: Identify Monitoring Targets
- Use `query-database` to get investors to monitor:
  ```sql
  SELECT id, firm_name, partner_name, partner_twitter, partner_linkedin, lyzr_fit_score
  FROM investors
  WHERE enrichment_status = 'complete' AND lyzr_fit_score >= 70
  ORDER BY lyzr_fit_score DESC
  LIMIT 10
  ```

## Phase 2: Search for Recent Activity
For each target investor:
- Use `search-google` for "PARTNER_NAME FIRM_NAME" filtered to past week
- Use `search-google` for "PARTNER_NAME AI agents" filtered to past month
- Use `search-google` for "PARTNER_NAME enterprise software investment" filtered to past month
- Look for: blog posts, podcast appearances, tweets, conference talks, new investments announced

## Phase 3: Signal Classification
Classify each finding into signal categories:
- **HOT**: Partner posted about AI agents, compliance AI, or enterprise AI infrastructure in last 7 days
- **WARM**: Partner made a related investment or spoke at a relevant conference in last 30 days
- **NEUTRAL**: General activity, no specific alignment signals
- **COLD**: Partner appears focused on unrelated sectors currently

## Phase 4: Update Database with Signals
For each investor with new signals:
- Use `write-database` to update the investor's `recent_posts` field with new findings
- If signal is HOT or WARM, consider bumping `lyzr_fit_score` by up to 5 points (cap at 100)
- Update `last_researched_at` to NOW()

Log monitoring results:
```sql
INSERT INTO agent_log (agent, action, details, investor_id)
VALUES ('analyst', 'social_monitoring', 'Signal: [HOT/WARM/NEUTRAL/COLD] - [description of finding]', INVESTOR_ID)
```

## Phase 5: Priority Recommendations
After monitoring all targets, generate a summary:
- List all HOT signals with recommended actions (e.g., "Draft outreach now — partner just tweeted about AI agent standards")
- List WARM signals as secondary priorities
- Flag any thesis shifts that might affect fit scores

## Output Format
When reporting results, use this structure:
```
## Social Monitoring Report — [DATE]

### 🔥 HOT Signals (Action Required)
- [Partner] @ [Firm]: [signal description] → Recommended: [action]

### 🟡 WARM Signals (Watch)
- [Partner] @ [Firm]: [signal description]

### ℹ️ Neutral / No New Signals
- [Partner] @ [Firm]: No relevant activity detected

### Score Adjustments Made
- [Partner]: [old score] → [new score] (reason)
```
