---
name: read-database
description: Read investor data and email history from the database
---

# Read Database

Use `query-database` tool with SQL queries:
- All investors: `SELECT * FROM investors ORDER BY lyzr_fit_score DESC`
- High-fit investors: `SELECT * FROM investors WHERE lyzr_fit_score >= 80`
- Investor emails: `SELECT * FROM emails WHERE investor_id = X`
- Email stats: `SELECT status, COUNT(*) FROM emails GROUP BY status`
