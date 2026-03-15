---
name: craft-opening-email
description: Craft highly personalized opening emails to investors based on deep research data
---

# Craft Opening Email

## Step 1: Load Investor Data
Use `query-database` to get the investor record:
```sql
SELECT * FROM investors WHERE id = INVESTOR_ID
```

## Step 2: Craft the Email
Follow the email-templates.md knowledge file for structure.

## Step 3: Save as Draft
Use `write-database` to save:
```sql
INSERT INTO emails (investor_id, email_type, subject, body, status)
VALUES ($1, 'opening', $2, $3, 'draft')
```

## Step 4: Send When Approved
Only when explicitly told to send, use `send-email` tool.
Then update status:
```sql
UPDATE emails SET status = 'sent', sent_at = NOW() WHERE id = $1
```
