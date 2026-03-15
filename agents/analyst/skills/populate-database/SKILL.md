---
name: populate-database
description: Write investor research data to the database
---

# Populate Database

## Insert New Investor
Use `write-database` with SQL:
```sql
INSERT INTO investors (firm_name, firm_type, firm_tier, partner_name, partner_title, partner_email, partner_linkedin, partner_twitter, investment_thesis, recent_posts, portfolio_companies, focus_areas, lyzr_fit_score, fit_rationale, research_status)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, 'complete')
```

## Update Existing Investor
First check if investor exists, then update relevant fields.

## Always Log Actions
```sql
INSERT INTO agent_log (agent, action, details, investor_id)
VALUES ('analyst', 'research_complete', $1, $2)
```
