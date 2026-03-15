---
name: research-vc-firm
description: Research a VC/PE firm and identify the best partner match for Lyzr
---

# Research VC Firm

When researching a firm, follow this methodology:

## Step 1: Find the Firm's Partners
- Use `search-google` to search for "FIRM_NAME partners team page"
- Use `scrape-webpage` to scrape the firm's team page
- Identify all partners/managing directors/general partners

## Step 2: Identify the RIGHT Partner
For each partner, evaluate:
- Do they focus on AI, SaaS, enterprise software, developer tools, or infrastructure?
- Have they invested in companies similar to Lyzr?
- Are they actively posting about AI agents, LLMs, or enterprise AI?

Pick the partner with the strongest alignment.

## Step 3: Deep Research the Partner
- Search for their investment thesis, talks, blog posts
- Look for LinkedIn profile and recent activity
- Search Twitter/X for their posts about AI
- Extract: investment thesis, recent posts/topics, portfolio companies, focus areas

## Step 4: Score the Fit
- Compare the partner's thesis with Lyzr's model (see knowledge/lyzr-business-model.md)
- Score 0-100 based on: thesis alignment, portfolio adjacency, recent interest signals, stage fit
- Write specific rationale

## Step 5: Save to Database
- Use `write-database` to INSERT the investor record
- Use `write-database` to log the research action to agent_log
