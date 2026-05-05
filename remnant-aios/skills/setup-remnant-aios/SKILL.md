---
name: setup-remnant-aios
description: "Setup and onboarding for the Remnant AIOS plugin. Use when the user says 'setup remnant', 'install remnant aios', 'configure remnant', or first installs the plugin."
---

# Setup Remnant AIOS

Welcome to the Remnant Advisory Agentic Operating System. This plugin gives you 6 AI agents that replace manual advisory workflows.

## First Run

When this skill is triggered, walk the user through:

1. **Who are you?** — Which team member (Dylan, Coen, Rufus, Khanyisile, Annelize)?
2. **What do you need most today?** — Route to the right agent:
   - "I have a meeting transcript" → `/meeting-intelligence`
   - "I need FICA documents from a client" → `/fica-compliance-checker`
   - "Where is a case in the pipeline?" → `/pipeline-tracker`
   - "I need to prepare an application" → `/application-form-agent`
   - "I need a portfolio summary for a review" → `/portfolio-summary`
   - "I need to send a client communication" → `/client-comms`

## Available Skills

| Skill | Command | What It Does |
|-------|---------|-------------|
| Meeting Intelligence | `/meeting-intelligence` | Fathom transcript → action items + compliance flags |
| FICA Compliance | `/fica-compliance-checker` | Client document checklist + compliant emails |
| Pipeline Tracker | `/pipeline-tracker` | Track quote-to-policy progress |
| Application Forms | `/application-form-agent` | Pre-fill insurer application forms |
| Portfolio Summary | `/portfolio-summary` | Compile review-ready portfolio reports |
| Client Comms | `/client-comms` | Generate lifecycle communications |

## Quick Start

Most common workflow:
1. After a client meeting → `/meeting-intelligence` (paste Fathom transcript)
2. If documents needed → `/fica-compliance-checker` (generates checklist + email)
3. Track progress → `/pipeline-tracker` (see where the case is)
4. Before next review → `/portfolio-summary` (compile the review pack)

## MCP Server Connection

For enhanced functionality with persistent storage, connect to the Remnant MCP server:

**Server URL:** `https://remnant-mcp.wesley-894.workers.dev/mcp`

This enables:
- `process_meeting` tool — stores meeting intelligence permanently
- `check_fica_status` / `update_fica_status` — tracks document compliance
- `get_pipeline_status` — monitors active cases

## SA Regulatory Compliance

All skills enforce:
- **FAIS** — Record of Advice for every recommendation
- **FICA** — Client identity verification and document tracking
- **POPIA** — Data consent in all client communications
- **TCF** — Treating Customers Fairly in all interactions
