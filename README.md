# Remnant Advisory — Agentic Operating System (AIOS)

An MCP (Model Context Protocol) server powering AI agents for Remnant Advisory, a South African financial advisory practice. Built on Cloudflare Workers.

## What This Does

Replaces manual advisory workflows with 6 AI agents that save **80-120 hours/month** and compress new business pipelines from 4-6 weeks to 5-8 days.

## Agents

| # | Agent | What It Does | Status |
|---|-------|-------------|--------|
| 01 | **Meeting Intelligence** | Fathom transcripts → action items, compliance flags, downstream triggers | Live |
| 02 | **New Business Pipeline** | Track quote-to-policy, compress cycle time | Live |
| 03 | **FICA & Onboarding** | Compliance document checklists, client emails, expiry tracking | Live |
| 04 | **Application Forms** | Pre-populate insurer forms from client data | Live |
| 05 | **Portfolio Summary** | Compile review-ready portfolio summaries | Live |
| 06 | **Client Communications** | Lifecycle comms — welcome, follow-up, reminders | Live |

Plus the existing AIOS framework: assessment, session prep, build guide, review, and handover prompts.

## MCP Tools

| Tool | Purpose |
|------|---------|
| `process_meeting` | Store structured meeting intelligence with downstream triggers |
| `check_fica_status` | Query client FICA compliance status |
| `update_fica_status` | Record document receipt/verification/expiry |
| `get_pipeline_status` | View active new business pipeline |
| `save_assessment_results` | Store Six Gears readiness assessment |
| `get_team_results` | Retrieve team assessment scores |

## SA Regulatory Compliance

All agents enforce:
- **FAIS** — Record of Advice for every recommendation
- **FICA** — Client identity verification and document tracking
- **POPIA** — Data consent in all client communications
- **TCF** — Treating Customers Fairly across all interactions

## Setup

### Prerequisites
- Node.js 18+
- Cloudflare account with Workers enabled
- Wrangler CLI (`npm install -g wrangler`)

### Install
```bash
npm install
```

### Configure
```bash
# Create KV namespace
npx wrangler kv namespace create ASSESSMENT_RESULTS

# Set secrets
npx wrangler secret put BEARER_TOKEN
npx wrangler secret put TOKEN_COEN
npx wrangler secret put TOKEN_DYLAN
```

### Deploy
```bash
npm run deploy
```

### Connect to Claude Desktop
Add to your Claude Desktop MCP config:
```json
{
  "mcpServers": {
    "remnant-aios": {
      "url": "https://remnant-mcp.<your-subdomain>.workers.dev/mcp",
      "headers": {
        "Authorization": "Bearer YOUR_TOKEN"
      }
    }
  }
}
```

## Architecture

```
Claude Desktop / Claude Code
        ↓ MCP Protocol
┌─────────────────────────────────────┐
│  Remnant AIOS MCP Server            │
│  (Cloudflare Worker)                │
├─────────────────────────────────────┤
│  11 Prompts (6 agents + 5 AIOS)    │
│  6 Tools (meeting, FICA, pipeline)  │
├─────────────────────────────────────┤
│  Cloudflare KV (persistence)        │
└─────────────────────────────────────┘
```

## Wireframe

Interactive wireframe showing all screens: https://remnant-wireframe.vercel.app

## Team

- **Dylan Mattison** — Senior Advisor, email audit author
- **Coenraad Pretorius** — Advisor
- **Rufus Vermaak** — Advisor
- **Wesley Longueira** — AIOS Architect & Facilitator
