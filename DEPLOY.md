# Remnant AIOS MCP Server — Deployment Guide

Cloudflare Worker MCP server for the Remnant Advisory AIOS assessment.
Deploy this on **your personal/TVE Cloudflare account** (not Industry Rockstar or AI District).

---

## Prerequisites

- Node.js 18+
- A Cloudflare account (wes@thevirtualedge.com.au or similar)
- Wrangler CLI (`npm install -g wrangler`)

---

## Step 1 — Log in to YOUR Cloudflare account

```bash
npx wrangler login
```

When the browser opens, log in with your personal/TVE Cloudflare account.
Verify you're on the right account:
```bash
npx wrangler whoami
```

---

## Step 2 — Install dependencies

```bash
cd remnant-mcp
npm install
```

---

## Step 3 — Create the KV namespace

```bash
npx wrangler kv namespace create ASSESSMENT_RESULTS
```

This outputs something like:
```
{ binding = "ASSESSMENT_RESULTS", id = "abc123..." }
```

**Copy the `id` value** and paste it into `wrangler.toml`:
```toml
[[kv_namespaces]]
binding = "ASSESSMENT_RESULTS"
id = "PASTE_ID_HERE"
```

For local dev, also create a preview namespace:
```bash
npx wrangler kv namespace create ASSESSMENT_RESULTS --preview
```
Paste that ID as `preview_id` in `wrangler.toml`.

---

## Step 4 — Set authentication secrets

Create a secure shared team token:
```bash
npx wrangler secret put BEARER_TOKEN
# Paste a strong random token when prompted, e.g.: remnant-aios-2026-abc123
```

Optionally, set per-user tokens (so you can revoke access individually):
```bash
npx wrangler secret put TOKEN_COEN
npx wrangler secret put TOKEN_DYLAN
npx wrangler secret put TOKEN_RUFUS
npx wrangler secret put TOKEN_KHANYISILE
```

---

## Step 5 — Deploy

```bash
npm run deploy
```

Wrangler will output a URL like:
```
https://remnant-mcp.YOUR-SUBDOMAIN.workers.dev
```

Test the deployment:
```bash
curl https://remnant-mcp.YOUR-SUBDOMAIN.workers.dev/health
# Should return: {"status":"ok","service":"remnant-aios-mcp","version":"1.0.0"}
```

Test authentication:
```bash
curl -H "Authorization: Bearer YOUR_TOKEN" \
  https://remnant-mcp.YOUR-SUBDOMAIN.workers.dev/
```

---

## Step 6 — Share with the Remnant team

Send each team member this Claude Desktop config snippet.
Add it to `~/.config/claude/claude_desktop_config.json` on their machine:

```json
{
  "mcpServers": {
    "remnant-aios": {
      "url": "https://remnant-mcp.YOUR-SUBDOMAIN.workers.dev/mcp",
      "headers": {
        "Authorization": "Bearer THEIR_TOKEN"
      }
    }
  }
}
```

After restarting Claude Desktop, they can:
1. Click the **+** (attach) button → select **Prompts**
2. Choose **remnant_aios_advisor**
3. The assessment starts immediately — no prompt pasting needed

---

## Step 7 — Review team results (Wesley only)

Once team members have completed their assessments, use Claude Desktop to review:

1. Open Claude Desktop with the MCP server connected
2. Ask: *"Use get_team_results to show me all Remnant assessment results"*
3. Claude will pull all saved reports from KV and format a team summary

---

## Custom Domain (Optional)

Instead of `remnant-mcp.YOUR-SUBDOMAIN.workers.dev`, you can use a custom domain:

1. In Cloudflare dashboard → Workers & Pages → remnant-mcp → Settings → Triggers
2. Add a custom domain like `mcp.remnantadvisory.com.au`
3. Update the URL you share with the team

---

## Endpoints

| Endpoint | Auth | Purpose |
|----------|------|---------|
| `GET /health` | None | Health check |
| `GET /` | Bearer | Info + Claude Desktop config snippet |
| `POST /mcp` | Bearer | MCP JSON-RPC endpoint (used by Claude Desktop) |

---

## Updating the Skill

To update the assessment questions or system prompt:
1. Edit `src/index.ts` — the `REMNANT_SYSTEM_PROMPT` constant
2. Run `npm run deploy` again

No restart required — Workers deploys are instant.
