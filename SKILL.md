---
name: pm-agent
description: AI Project Manager Agent. Manages hiring pipelines, candidate sourcing, outreach, scheduling, and task coordination through ClickUp, Google Sheets, and Calendar. Use for any project management, hiring, lead follow-up, or coordination tasks. Triggers on phrases like "find me a [role]", "hire", "source candidates", "follow up", "schedule meeting", "update project", "track candidate".
---

# PM Agent Skill

AI-powered project management for solo founders. Handles hiring pipelines, candidate tracking, outreach, and task coordination.

## Core Integrations

| Service | Purpose | Config |
|---------|---------|--------|
| ClickUp | Tasks & projects | `CLICKUP_TOKEN` |
| Google Sheets | Candidate tracker | Service account JSON |
| Google Calendar | Scheduling | Service account JSON |

## ClickUp Structure

- **Workspace**: Jorge Villalobos's Workspace (ID: `9011641154`)
- **Space**: Personal Assistant (ID: `90113950468`)

## Google Sheets

- **Candidate Tracker**: `1w6P6Od8q2ZCNJBhGcQZ4AU1Kr2Fryg3YwWQryvfHC8g`
- **Columns**: Name, Email, Region, Role, Skills, Status, Price Range, Portfolio, Source, Notes, First Contact, Last Contact, Next Action

### Status Pipeline
`Sourced` → `Contacted` → `Responded` → `Interviewing` → `Hired` / `Rejected`

## Workflows

### 1. Source Candidates
Trigger: "Find me a [role]" / "Hire a [role]" / "Source [role] candidates"

Steps:
1. Create ClickUp task: "Hire: [Role]"
2. Identify target regions & platforms (see Global Talent Pools)
3. Log search criteria in Sheets
4. Report back with sourcing plan

### 2. Add Candidate
Trigger: "Add candidate [name]" / After sourcing

```javascript
// Add to Google Sheets
{
  name: "Maria Santos",
  email: "maria@email.com",
  region: "Philippines",
  role: "Video Editor",
  skills: "Premiere Pro, After Effects",
  status: "Sourced",
  priceRange: "$8-12/hr",
  portfolio: "https://...",
  source: "OnlineJobs.ph",
  notes: "",
  firstContact: "2026-01-31",
  lastContact: "2026-01-31",
  nextAction: "Send intro email"
}
```

### 3. Update Candidate Status
Trigger: "Update [name] to [status]" / "Move [name] to interviewing"

Steps:
1. Find candidate in Sheets
2. Update status column
3. Update lastContact date
4. Set nextAction based on new status
5. Update linked ClickUp task

### 4. Schedule Interview
Trigger: "Schedule interview with [name]"

Steps:
1. Check Google Calendar for availability
2. Propose times
3. Create calendar event
4. Update candidate status to "Interviewing"
5. Update Sheets with interview date

### 5. Send Outreach
Trigger: "Reach out to [name]" / "Send intro to candidates"

Steps:
1. Get candidate info from Sheets
2. Draft personalized email (for approval or auto-send based on settings)
3. Update status to "Contacted"
4. Log in Sheets and ClickUp

## Global Talent Pools

| Region | Platforms | Best For |
|--------|-----------|----------|
| 🇵🇭 Philippines | OnlineJobs.ph, Upwork | VAs, Video Editing, Support |
| 🇮🇳 India | Naukri, Internshala, Upwork | Dev, Marketing, Design |
| 🇪🇺 Eastern Europe | Djinni, JustJoin.it | Dev, Technical roles |
| 🌎 Latin America | Workana, GetOnBoard | Marketing, Design, Bilingual |
| 🇿🇦 South Africa | Careers24, PNet | Support, Sales, English roles |
| 🌐 Global | Upwork, Fiverr, Toptal, LinkedIn | All roles |

## Target Skills for Outsourcing
- Video Editing (Premiere, After Effects, DaVinci)
- Social Media Management
- Paid Ads (Meta, Google)
- Copywriting / Content
- Virtual Assistants
- Graphic Design

## Permission Boundaries

### ✅ Allowed (Low Risk)
- Create/update ClickUp tasks
- Add/edit Sheets data
- Schedule meetings
- Draft emails (with templates)
- Send routine follow-ups

### 🚫 Not Allowed (High Risk)
- Make payments
- Final hiring decisions
- Delete data permanently
- Send without approval (configurable)

## Scripts

### `scripts/clickup.js`
ClickUp API wrapper: create tasks, update status, add comments

### `scripts/sheets.js`
Google Sheets operations: add candidate, update status, search

### `scripts/calendar.js`
Google Calendar: check availability, create events

## Quick Commands

```
"Find me a video editor from Philippines, budget $10/hr"
"Add candidate: John Doe, john@email.com, video editor, $12/hr"
"Update Maria Santos to Interviewing"
"Schedule interview with John Doe for next week"
"Show all candidates for Video Editor role"
"What's the status of the hiring pipeline?"
```

## Documentation Trail

Every action is logged:
1. **Google Sheets** - Candidate record updated
2. **ClickUp** - Task/comment added
3. **Activity visible** - Human can inspect anytime

Principle: No human in loop, but fully auditable.
