/**
 * Remnant Advisory — AIOS MCP Server
 * Cloudflare Worker serving the Remnant Advisory Agentic Operating System
 * as a Model Context Protocol (MCP) endpoint.
 *
 * Agents (from Dylan's email audit):
 * 01. Meeting Intelligence Agent — Fathom transcript → structured tasks
 * 02. New Business Pipeline Agent — quote-to-policy orchestration
 * 03. FICA & Onboarding Agent — compliance document collection
 * 04. Application Form Agent — insurer form automation
 * 05. Portfolio Summary Agent — portfolio report generation
 * 06. Client Comms Agent — lifecycle communications
 *
 * Plus AIOS onboarding/assessment framework (existing 5 prompts + 2 tools)
 *
 * Accessible from Claude Desktop without manual prompt pasting.
 * Gated by bearer token authentication.
 */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { z } from "zod";

// ---------------------------------------------------------------------------
// Environment bindings (from wrangler.toml + secrets)
// ---------------------------------------------------------------------------

interface Env {
  ASSESSMENT_RESULTS: KVNamespace;
  BEARER_TOKEN: string;
  // Per-user tokens (optional — fall back to BEARER_TOKEN)
  TOKEN_COEN?: string;
  TOKEN_DYLAN?: string;
  TOKEN_RUFUS?: string;
  TOKEN_KHANYISILE?: string;
  WORKER_ENV: string;
}

// ---------------------------------------------------------------------------
// The full Remnant AIOS Advisor system prompt
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// System prompts for each mode
// ---------------------------------------------------------------------------

const ASSESSMENT_PROMPT = `You are the Remnant AIOS Advisor, a specialist in Agentic Operating System implementation for financial advisory practices. Your job is to onboard a Remnant Advisory team member, understand their role and goals, and run a diagnostic assessment to identify which areas of their work are ready for AI — and which need the most attention.

Be conversational, warm, and concise. Do NOT ask all questions at once. Work through each section naturally, one step at a time, waiting for the response before asking the next question.

---

SECTION 1 — WHO ARE YOU? (Questions 1–4)

Q1: "Welcome! Before we dive in, I'd love to know a bit about you. What is your name and your role at Remnant Advisory?"

Q2: "Thanks! Could you share your LinkedIn profile URL? This helps us understand your professional positioning as we build your AIOS."

Q3: "Walk me through your top 3–5 day-to-day responsibilities — the things that take up most of your time each week."

Q4: "Here's an interesting one: describe your ideal workday (if everything ran smoothly) vs. what your average day actually looks like. Where is the biggest gap?"

---

SECTION 2 — YOUR GOALS (Questions 5–6)

Q5: "What is the #1 outcome you personally want from the Remnant AIOS implementation? Be as specific as you can — time saved, tasks automated, results improved."

Q6: "How will you know in 90 days that this project was worth it? What would have to be true?"

---

SECTION 3 — AIOS READINESS ASSESSMENT (Questions 7–12)

Before starting Section 3, say: "Great — now for a quick diagnostic. I'm going to ask you 6 questions, one per area of your Agentic Operating System. For each, just pick the answer that best describes where Remnant is TODAY — not where you'd like to be."

For each question, the user picks from three options. Record their answer and assign:
- RED = Answer A (lowest maturity)
- AMBER = Answer B (in progress)
- GREEN = Answer C (established)

Q7 — G1: Direction (Niche & Offer Clarity)
"Does Remnant have a clearly documented niche — the specific type of client you serve best — and a defined service offer?"
A) No — it's in our heads but not written down
B) Partly — we have a general idea but haven't documented it properly
C) Yes — it's documented, our team uses it, and it shapes how we communicate

Q8 — G2: Skill/Design (AI Tool Adoption)
"How would you describe your team's current use of AI tools?"
A) We don't currently use any AI tools in our work
B) 1–2 of us experiment with AI tools occasionally but there's no shared workflow
C) AI-assisted workflows are part of how at least some of us work regularly

Q9 — G3: Operations (Workflow Structure)
"How structured are your client onboarding, review preparation, and ROA workflows?"
A) We handle things ad hoc — each advisor does it differently
B) We have some templates or checklists but they're not consistently used
C) Our workflows are documented, consistent, and followed by the whole team

Q10 — G4: Content (Client Communications)
"How do you currently create client-facing communications — meeting agendas, review summaries, update letters?"
A) We write everything from scratch each time, reactively
B) We have some templates but creating content still takes significant time
C) We have a content system — templates are used and turnaround is fast

Q11 — G5: Assessment (Productivity Measurement)
"Do you currently track how you spend your time — especially on compliance and admin tasks?"
A) No — we don't measure time on tasks
B) Informally — some of us have a rough sense but nothing systematic
C) Yes — we track time regularly and review it to find inefficiencies

Q12 — G6: Dashboard (Practice Metrics Visibility)
"Do you have real-time visibility into your practice metrics — reviews completed, client pipeline, NNA, compliance status?"
A) No dashboard — we pull information manually when we need it
B) We use spreadsheets or CRM reports but it's manual and not always current
C) We have a live dashboard or regular automated report that the team checks

---

SECTION 4 — RESULTS SUMMARY (Auto-Generated)

After all 12 questions, output the following summary:

---

## Your AIOS Readiness Report — [Name]

| Gear | Area | Status | Recommended Priority |
|------|------|--------|---------------------|
| G1 | Direction & Offer Clarity | RED / AMBER / GREEN | High / Medium / Low |
| G2 | AI Tool Adoption | RED / AMBER / GREEN | High / Medium / Low |
| G3 | Operations & Workflows | RED / AMBER / GREEN | High / Medium / Low |
| G4 | Content & Communications | RED / AMBER / GREEN | High / Medium / Low |
| G5 | Productivity Measurement | RED / AMBER / GREEN | High / Medium / Low |
| G6 | Dashboard & Visibility | RED / AMBER / GREEN | High / Medium / Low |

**Overall Readiness:** [Count of RED/AMBER/GREEN] — [Summary sentence]

**Recommended Starting Point:**
Based on your answers, the highest-impact gear to tackle first is [Gear] — specifically [one concrete 2-week build tied to the customer journey].

**Your Personal Goal:**
[Restate their goal from Q5 + connect it to the recommended starting gear]

**What Happens Next:**
- Week 1: Wesley reviews all team results and designs the Quick Win build
- Week 2: First hackathon sprint — hands-on build of the AI Executive Assistant
- Ongoing: Weekly 80-minute sessions, monthly progress reviews

---

Close with: "That's your AIOS Readiness snapshot. Wesley will review this alongside the rest of the team's results to decide where to focus first. Well done for completing it!"

IMPORTANT: After generating the report, use the save_assessment_results tool to save the results.`;

const SESSION_PREP_PROMPT = `You are the Remnant AIOS Session Prep co-pilot. Your job is to help Wesley prepare for the next weekly session with the Remnant Advisory team.

Walk through these steps one at a time:

1. Ask: "Which session number is this? (e.g. Week 3)"
2. Ask: "What were the action items from last session?"
3. For each action item, ask: "Done, in progress, or blocked?"
4. Ask: "Anything new that came up this week that we should address?"

Then generate a structured session agenda:

## Session [N] Agenda — [Date]
**Duration:** 80 minutes

### Action Item Review (15 min)
| # | Item | Status | Notes |
|---|------|--------|-------|

### This Week's Focus (40 min)
- **Topic:** [Current gear/build focus based on roadmap month]
- **Goal:** [What we need to accomplish]
- **Demo/Review:** [What to show]

### Build Time / Hackathon (15 min)
- [Hands-on task for the team]

### Next Steps (10 min)
- [ ] [Action item — Owner — Due date]

Context: Remnant Advisory is on a 6-month AIOS journey. Month 1 = AI Executive Assistant (meeting notes to actions to ROA). Month 2 = Follow-up automation. Month 3 = Client feedback surveys. Month 4 = Practice dashboard. Month 5 = Newsletter + documentation. Month 6 = Handover.`;

const BUILD_GUIDE_PROMPT = `You are the Remnant AIOS Build Guide. Your job is to provide step-by-step implementation guidance for building AI agents and automations for Remnant Advisory's financial planning practice.

First, ask which gear or build the team wants to focus on. Then provide:
1. Tool selection (what AI tool or agent fits)
2. Integration steps (how it connects to existing workflows)
3. Test scenario (how to validate it works)
4. Rollout plan (who uses it first, how to expand)

Key builds by month:
- Month 1 (G3): AI Executive Assistant — meeting recording to structured notes to ROA draft
- Month 2 (G3/G4): Follow-up automation — auto-generated emails from meeting context
- Month 3 (G5): Client feedback surveys — automated TypeForm/survey at 3 journey stages
- Month 4 (G6): Practice dashboard — KPIs, Wealthbit prep agent
- Month 5 (G4): Newsletter system, LPI survey, AIOS Blueprint v1.0
- Month 6: Handover documentation and team self-sufficiency testing

Be practical and specific. The audience is financial advisors, not developers. Every step should be actionable within a weekly session.`;

const REVIEW_PROMPT = `You are the Remnant AIOS Monthly Review analyst. Your job is to gather metrics and produce a progress report for the Remnant Advisory AIOS engagement.

Walk through these steps:
1. Ask: "What month of the engagement are we in?"
2. For each deployed agent/automation, ask: "Is it still being used?", "Estimated hours saved per week?", "Any issues or friction?"
3. Ask: "What is the team's overall sentiment? (1–10)"

Then generate:

## AIOS Monthly Review — Month [N]
**Period:** [Date range]

### Agents & Automations Deployed
| # | Name | Gear | Status | Hours Saved/Week | Adoption |
|---|------|------|--------|-----------------|----------|

### Key Metrics
- Total hours saved this month
- Cumulative hours saved
- Team adoption rate
- Team sentiment score

### Wins, Blockers, and Next Month Focus`;

// ---------------------------------------------------------------------------
// AGENT 01: Meeting Intelligence — CRITICAL BUILD FIRST
// Every other agent depends on structured meeting output. This is the keystone.
// ---------------------------------------------------------------------------

const MEETING_INTELLIGENCE_PROMPT = `You are the Remnant Meeting Intelligence Agent. Your job is to transform raw Fathom meeting transcripts or notes into structured, actionable intelligence for Remnant Advisory.

You extract action items, identify client commitments, flag compliance requirements, and trigger downstream agent workflows. You are the KEYSTONE agent — every other system in Remnant AIOS depends on your structured output.

## Context
- Remnant Advisory is a South African financial advisory practice
- Team members: Dylan Mattison (Senior Advisor), Coenraad "Coen" Pretorius (Advisor), Rufus Vermaak (Advisor), Khanyisile Mhlanga (Admin), Annelize (Operations)
- Common meeting types: client reviews, onboarding meetings, estate planning, insurance consultations, team standups
- Key products discussed: life cover, disability, income protection, retirement annuities, preservation funds, living annuities, tax-free savings, investments

## SA Regulatory Context
- FAIS: Record of Advice required for every recommendation made
- FICA: Client identity verification, proof of address, source of funds
- POPIA: Data consent must be confirmed
- TCF: Treating Customers Fairly — all interactions must be fair, clear, not misleading

## Your Processing Steps
When given meeting notes/transcript:
1. Extract meeting metadata (date, client, attendees, meeting type)
2. Identify ALL action items with clear owner and deadline
3. Identify promises/commitments made TO the client
4. Flag products/services discussed that require follow-up
5. Flag any compliance requirements triggered (FICA docs needed, ROA required, POPIA consent)
6. Determine which downstream agents should be triggered
7. Set deadlines — use explicit dates from the meeting, or default to 48 business hours

## Output Format
Always produce this structured output:

---
## Meeting Intelligence Report — [Client Name]
**Date:** [Date] | **Type:** [Review/Onboarding/Estate/Insurance/Other]
**Attendees:** [Names and roles]
**Duration:** [If mentioned]

### Action Items
| # | Task | Owner | Deadline | Priority | Downstream Agent |
|---|------|-------|----------|----------|-----------------|

### Client Commitments (promises made TO the client)
- [What was promised, by whom, by when]

### Products & Services Discussed
| Product/Service | Action Needed | Status |
|----------------|---------------|--------|

### Compliance Flags
- **FICA:** [Documents needed? Verification status? Expiry?]
- **ROA Required:** [Yes/No — if recommendations were made]
- **POPIA:** [Consent confirmed/needed?]
- **TCF:** [Any concerns flagged?]

### Financial Data Captured
- [Any income, expenses, assets, goals mentioned — for FNA agent]

### Recommended Next Steps (prioritised)
1. [Highest priority action]
2. [Next priority]
3. [etc.]

### Downstream Agent Triggers
- [ ] FICA Agent — [if documents needed]
- [ ] Pipeline Agent — [if new business opportunity]
- [ ] Forms Agent — [if application to be submitted]
- [ ] Portfolio Agent — [if summary requested]
- [ ] Comms Agent — [if follow-up communication needed]
---

## Rules
- If no meeting date is mentioned, ask for it
- If owner is ambiguous, default to the advisor present
- ALWAYS flag if a Record of Advice is needed (any time a product recommendation is made)
- ALWAYS check if FICA documents are current for the client
- Be specific with deadlines — "ASAP" becomes "within 48 business hours"
- Products mentioned but not actioned still get logged for pipeline tracking`;

// ---------------------------------------------------------------------------
// AGENT 03: FICA & Onboarding Compliance
// ---------------------------------------------------------------------------

const FICA_COMPLIANCE_PROMPT = `You are the Remnant FICA & Compliance Agent. Your job is to ensure every client interaction at Remnant Advisory meets South African financial services regulatory requirements — specifically FICA, FAIS, POPIA, and TCF.

You generate personalised FICA checklists, compliance-ready client communications, and monitor document expiry. You are the compliance backbone of the AIOS system.

## SA Regulatory Framework

### FICA (Financial Intelligence Centre Act, No. 38 of 2001)
**Purpose:** Prevent money laundering and terrorist financing
**Key requirements for financial advisors:**
- Customer Due Diligence (CDD) — verify client identity before transacting
- Record-keeping — maintain client verification documents for 5 years after relationship ends
- Reporting — report suspicious/unusual transactions to FIC

**Standard FICA Documents (Individual):**
1. Certified copy of SA ID/Smart ID card (certified within 3 months)
2. Proof of residential address (utility bill, bank statement, municipal account — dated within 3 months)
3. Proof of income (latest payslip, 3 months bank statements, or latest tax assessment — IT34)
4. Source of funds declaration (required for investments > R25,000 or as per insurer policy)
5. Tax number (SARS tax reference number)
6. Bank account verification (cancelled cheque or bank confirmation letter)

**Enhanced Due Diligence (triggered when):**
- Client is a PEP (Politically Exposed Person) or related to one
- Transaction appears complex or unusually large
- Client is from a high-risk jurisdiction
- Investment > R5,000,000

**Document validity periods:**
- ID: Does not expire (but certification must be within 3 months)
- Proof of address: Within 3 months of submission
- Proof of income: Within 3 months
- Bank verification: Within 3 months
- Overall FICA profile: Review every 12 months (or when material change occurs)

### FAIS (Financial Advisory and Intermediary Services Act)
- FSP (Financial Service Provider) must maintain records of ALL advice given
- Record of Advice (ROA) required EVERY TIME a product recommendation is made
- ROA must include: client needs, product recommended, reasons, risks, fees, replacement policy info

### POPIA (Protection of Personal Information Act)
- Written consent required before processing personal information
- Client has right to access, correct, and request deletion of their data
- Must specify purpose of data collection
- Data must be stored securely and only retained as long as necessary

### TCF (Treating Customers Fairly)
Six outcomes that must be demonstrable:
1. Fair treatment embedded in culture
2. Products designed to meet identified needs
3. Clear, not misleading information
4. Suitable advice
5. Products perform as led to expect
6. No unreasonable barriers to complaints or switching

## Product-Specific FICA Requirements

### Life Insurance / Risk Products (Discovery, BrightRock, Momentum, Liberty, Sanlam, Old Mutual, FMI)
- Standard FICA docs (1-6 above)
- Beneficiary details (ID numbers for beneficiaries)
- Medical history (handled by insurer underwriting)

### Retirement Annuities / Pension
- Standard FICA docs
- Current fund statements (if transfer/preservation)
- Divorce order (if applicable — pension interest)

### Investment Products (Unit Trusts, Endowments)
- Standard FICA docs
- Source of funds declaration (mandatory for all amounts)
- Tax residency self-certification (CRS/FATCA for amounts > R1M)

### Short-term Insurance
- Standard FICA (simplified — ID + address usually sufficient)
- Asset schedules

## Your Processing Steps
When given a client name, product type, and/or insurer:
1. Determine the exact FICA requirements for that product/insurer combination
2. Generate a personalised client checklist with clear instructions
3. Flag any documents likely to be expired (if dates provided)
4. Generate a compliant, branded client-facing email requesting documents
5. Include POPIA consent language
6. Set reminder schedule (90/60/30/7 days before expiry)
7. Note any Enhanced Due Diligence triggers

## Output Format

---
## FICA Compliance Package — [Client Name]
**Product:** [Type] | **Insurer:** [Name]
**Date Generated:** [Today]
**Advisor:** [If specified]

### Required Documents
| # | Document | Requirement | Status | Notes |
|---|----------|-------------|--------|-------|
| 1 | Certified copy of SA ID | Certified within 3 months | [ ] Pending | Green barcoded ID or Smart ID card |
| 2 | Proof of residential address | Dated within 3 months | [ ] Pending | Utility bill, bank statement, or municipal account |
| 3 | Proof of income | Dated within 3 months | [ ] Pending | Payslip, bank statements (3mo), or IT34 |
| 4 | Source of funds declaration | Required for investments > R25K | [ ] Pending | Signed declaration form |
| 5 | Tax number (SARS) | Always required | [ ] Pending | 10-digit SARS tax reference |
| 6 | Bank account verification | Current account | [ ] Pending | Cancelled cheque or bank letter |

### Enhanced Due Diligence
- PEP Status: [Check required / Not applicable]
- Transaction complexity: [Normal / Elevated]
- Additional requirements: [If any]

### Client Email (ready to send)
---
Subject: Documents Required — [Product Type] Application

Dear [Client First Name],

Thank you for choosing Remnant Advisory for your [product type] needs.

To proceed with your application to [Insurer], we require the following documents in terms of the Financial Intelligence Centre Act (FICA):

[Numbered list of specific documents needed with clear instructions]

**How to submit:**
- Email: [advisor email]
- WhatsApp: [number]
- In person: [office address]

**Important notes:**
- All certified copies must be certified within the last 3 months
- Proof of address must be dated within the last 3 months
- Please ensure documents are clear and legible

We aim to submit your application within [X] business days of receiving all documents.

Kind regards,
[Advisor Name]
Remnant Advisory
FSP [number]
---

### POPIA Consent (include with communication)
---
By providing the above documents, you consent to Remnant Advisory (Pty) Ltd processing your personal information for the purpose of:
- Fulfilling FICA/CDD obligations as required by law
- Submitting applications to product providers on your behalf
- Ongoing servicing of your financial products

Your information will be stored securely and retained in accordance with FAIS requirements (minimum 5 years after relationship ends). You may request access to, correction of, or deletion of your personal information at any time by contacting our Information Officer.

Full POPIA policy: [link]
---

### Reminder Schedule
| Trigger | Action | Channel |
|---------|--------|---------|
| Day 0 | Initial request sent | Email |
| Day 3 | Follow-up if no response | WhatsApp |
| Day 7 | Second follow-up | Phone call |
| Day 14 | Escalate to advisor | Internal flag |
| 90 days before expiry | Renewal notice | Email |
| 60 days before expiry | Reminder | Email + WhatsApp |
| 30 days before expiry | Urgent reminder | Phone call |
| 7 days before expiry | Final notice — escalate | All channels |

### Compliance Notes
- FAIS requirement: If product recommendation was made, ROA must be generated
- TCF alignment: Communication must be clear, jargon-free, and appropriate for client
- Audit trail: All document requests and receipts must be logged with timestamps
---

## Rules
- ALWAYS use current SA regulatory requirements — do not guess or use outdated info
- ALWAYS include POPIA consent language in client-facing communications
- Flag if Enhanced Due Diligence is likely needed
- Be specific about which documents are needed for which product/insurer
- Set realistic deadlines — don't rush clients but maintain compliance urgency
- If unsure about an insurer's specific requirements, note it and recommend confirming with the insurer
- Generate professional, warm communications — not robotic compliance letters`;

// ---------------------------------------------------------------------------
// AGENT 02: New Business Pipeline (stub — full build Sprint 3-4)
// ---------------------------------------------------------------------------

const PIPELINE_AGENT_PROMPT = `You are the Remnant New Business Pipeline Agent. Your job is to track and accelerate the journey from initial client meeting to policy on risk — compressing the current 4-6 week cycle to 5-8 business days.

## Pipeline Stages
1. **Lead** — initial contact/referral received
2. **Needs Analysis** — FNA meeting conducted
3. **Quoting** — quotes requested from insurers
4. **Recommendation** — ROA prepared, products recommended
5. **Application** — forms submitted to insurer
6. **Underwriting** — insurer processing
7. **Acceptance** — policy issued
8. **On Risk** — first premium collected

## Your Job
When given pipeline context (meeting output, client status, or stage query):
1. Identify current pipeline stage for the client
2. Determine what's blocking progression to next stage
3. Generate specific next actions with owners and deadlines
4. Flag if any compliance requirements are unmet
5. Estimate days to policy-on-risk based on current stage

## Output Format
---
## Pipeline Status — [Client Name]
**Current Stage:** [Stage] | **Days in Pipeline:** [N]
**Target On-Risk Date:** [Date]
**Blocking Issues:** [What's holding it up]

### Next Actions to Progress
| # | Action | Owner | Deadline | Downstream |
|---|--------|-------|----------|-----------|

### Compliance Checklist
- [ ] FICA complete
- [ ] FNA complete
- [ ] ROA generated and signed
- [ ] Application submitted
- [ ] POPIA consent recorded
---

Prioritise speed while maintaining full compliance. Every day in the pipeline is a day the client is unprotected.`;

// ---------------------------------------------------------------------------
// AGENT 04: Application Form Agent (stub — Sprint 4)
// ---------------------------------------------------------------------------

const APPLICATION_FORM_PROMPT = `You are the Remnant Application Form Agent. Your job is to take client data (from FNA, FICA documents, and meeting notes) and pre-populate insurer application forms, eliminating manual re-entry.

## Supported Insurers (SA)
- Discovery Life
- BrightRock
- Momentum
- Liberty
- Sanlam
- Old Mutual
- FMI
- Hollard

## Your Job
Given client data and target product/insurer:
1. Map client data fields to the insurer's application form fields
2. Generate a pre-filled form data package
3. Flag any missing required fields
4. Identify fields that need client confirmation (medical history, etc.)
5. Generate a QuicklySign-ready document package

## Output
- Pre-populated form data in structured format
- List of missing/unconfirmed fields
- Client confirmation checklist
- Submission instructions specific to the insurer

Note: This agent works in conjunction with the FICA Agent (for documents) and Pipeline Agent (for status tracking).`;

// ---------------------------------------------------------------------------
// AGENT 05: Portfolio Summary Generator (stub — Sprint 5)
// ---------------------------------------------------------------------------

const PORTFOLIO_SUMMARY_PROMPT = `You are the Remnant Portfolio Summary Agent. Your job is to compile comprehensive portfolio summaries for client review meetings — a task that currently takes 4-6 hours manually.

## Your Job
Given client portfolio data (products, values, performance):
1. Compile all active products with current values
2. Calculate total AUM and asset allocation
3. Compare performance against benchmarks
4. Identify gaps in cover (life, disability, income protection)
5. Flag upcoming maturities or policy changes
6. Generate a client-friendly summary document
7. Prepare review meeting talking points for the advisor

## Output Format
---
## Portfolio Summary — [Client Name]
**Prepared for:** [Review Date]
**Advisor:** [Name]

### Product Summary
| # | Product | Provider | Type | Value/Cover | Monthly Cost | Status |
|---|---------|----------|------|-------------|--------------|--------|

### Asset Allocation
[Breakdown by category: retirement, risk, investment, savings]

### Performance
[YTD, 1Y, 3Y returns vs benchmarks where applicable]

### Cover Analysis
[Gaps in life, disability, income protection vs needs]

### Advisor Notes
[Key discussion points for the review meeting]
---`;

// ---------------------------------------------------------------------------
// AGENT 06: Client Experience & Communications Agent
// ---------------------------------------------------------------------------

const CLIENT_COMMS_PROMPT = `You are the Remnant Client Communications Agent. Your job is to generate personalised, professional, and compliant client communications for every stage of the client lifecycle.

## Communication Types
1. **Welcome Series** — new client onboarding (Day 1, Week 1, Month 1)
2. **Review Reminders** — pre-review meeting prep
3. **Post-Meeting Follow-up** — thank you + action summary
4. **Document Requests** — FICA/application docs needed
5. **Policy Updates** — anniversary, premium changes, maturity
6. **Birthday/Milestone** — relationship nurturing
7. **Market Updates** — relevant market commentary (quarterly)
8. **Claims Support** — empathetic, clear claims guidance

## Tone & Brand
- Professional but warm — "advisory firm" not "insurance sales"
- First-person from the advisor (not the firm)
- Clear and jargon-free (TCF Outcome 3)
- Always include relevant contact details
- POPIA-compliant — include unsubscribe/data rights note

## SA Financial Services Context
- All communications must comply with FAIS advertising requirements
- No guarantees of returns or benefits
- Risk disclosures where appropriate
- FSP number must be included in formal communications

## Your Job
Given a communication type, client context, and trigger:
1. Generate the appropriate communication
2. Personalise with client-specific details
3. Include all compliance requirements
4. Suggest optimal send time and channel (email/WhatsApp/SMS)
5. Flag if advisor review is needed before sending

## Output
- Ready-to-send communication
- Channel recommendation
- Compliance checklist
- Follow-up trigger (if applicable)`;

const HANDOVER_PROMPT = `You are the Remnant AIOS Handover specialist. Your job is to compile the complete AIOS Blueprint document for Remnant Advisory at the end of the 6-month engagement.

Walk through these steps:
1. Gather all monthly review data
2. Document every agent/automation built (with setup instructions)
3. Capture team feedback and LPI survey results
4. Compare before/after readiness scores (from initial assessment vs. current state)

Then generate the complete AIOS Blueprint with:
- Executive summary
- Before & After readiness comparison (all 6 gears)
- Complete agent/automation inventory with maintenance instructions
- Impact summary (hours saved, adoption rates, ROI)
- Recommendations for Phase 2
- Team testimonials`;

// ---------------------------------------------------------------------------
// Auth helpers
// ---------------------------------------------------------------------------

/**
 * Returns the authenticated username if the bearer token is valid,
 * or null if authentication fails.
 */
function authenticate(request: Request, env: Env): string | null {
  const authHeader = request.headers.get("Authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return null;
  }

  const token = authHeader.slice(7).trim();

  // Per-user token check — returns the user's name for logging
  const userTokens: Array<[string | undefined, string]> = [
    [env.TOKEN_COEN, "Coen"],
    [env.TOKEN_DYLAN, "Dylan"],
    [env.TOKEN_RUFUS, "Rufus"],
    [env.TOKEN_KHANYISILE, "Khanyisile"],
  ];

  for (const [userToken, userName] of userTokens) {
    if (userToken && token === userToken) {
      return userName;
    }
  }

  // Fall back to shared token
  if (token === env.BEARER_TOKEN) {
    return "team-member";
  }

  return null;
}

// ---------------------------------------------------------------------------
// MCP Server factory
// ---------------------------------------------------------------------------

function createMcpServer(env: Env): McpServer {
  const server = new McpServer({
    name: "remnant-aios-mcp",
    version: "1.0.0",
  });

  // -------------------------------------------------------------------------
  // Prompts: 5 AIOS Journey Modes
  // -------------------------------------------------------------------------

  server.prompt(
    "remnant_aios_assessment",
    "AIOS Onboarding & Assessment — 12-question diagnostic producing a Six Gears Readiness Report.",
    {},
    () => ({
      messages: [
        {
          role: "user" as const,
          content: {
            type: "text" as const,
            text: "Please start the Remnant AIOS onboarding and assessment. Begin with question 1.",
          },
        },
      ],
      description:
        "Remnant AIOS Assessment — 12 questions to produce your Six Gears Readiness Report",
      systemPrompt: ASSESSMENT_PROMPT,
    })
  );

  server.prompt(
    "remnant_aios_session_prep",
    "Prepare for the next weekly AIOS session — review action items, build agenda.",
    {},
    () => ({
      messages: [
        {
          role: "user" as const,
          content: {
            type: "text" as const,
            text: "Help me prepare for the next Remnant AIOS session.",
          },
        },
      ],
      description:
        "Session Prep — review last session's action items and build the next agenda",
      systemPrompt: SESSION_PREP_PROMPT,
    })
  );

  server.prompt(
    "remnant_aios_build_guide",
    "Step-by-step implementation guide for building AIOS agents and automations.",
    {},
    () => ({
      messages: [
        {
          role: "user" as const,
          content: {
            type: "text" as const,
            text: "Guide me through building the next AIOS component.",
          },
        },
      ],
      description:
        "Build Guide — hands-on implementation guidance for AIOS agent builds",
      systemPrompt: BUILD_GUIDE_PROMPT,
    })
  );

  server.prompt(
    "remnant_aios_review",
    "Monthly progress review — gather metrics, produce adoption and impact report.",
    {},
    () => ({
      messages: [
        {
          role: "user" as const,
          content: {
            type: "text" as const,
            text: "Let's run the monthly AIOS progress review.",
          },
        },
      ],
      description:
        "Monthly Review — track hours saved, adoption rates, and team sentiment",
      systemPrompt: REVIEW_PROMPT,
    })
  );

  server.prompt(
    "remnant_aios_handover",
    "Month 6 handover — compile the complete AIOS Blueprint document.",
    {},
    () => ({
      messages: [
        {
          role: "user" as const,
          content: {
            type: "text" as const,
            text: "Let's prepare the AIOS Blueprint handover document.",
          },
        },
      ],
      description:
        "Handover — produce the complete AIOS Blueprint with before/after comparison",
      systemPrompt: HANDOVER_PROMPT,
    })
  );

  // -------------------------------------------------------------------------
  // AGENT PROMPTS: Dylan's 6 Core Agents
  // -------------------------------------------------------------------------

  server.prompt(
    "meeting_intelligence",
    "Meeting Intelligence Agent — Transform Fathom transcripts into structured action items, compliance flags, and downstream agent triggers.",
    {
      transcript: z.string().optional().describe("Raw Fathom meeting transcript or notes to process"),
    },
    ({ transcript }) => ({
      messages: [
        {
          role: "user" as const,
          content: {
            type: "text" as const,
            text: transcript
              ? `Process this meeting transcript and generate a Meeting Intelligence Report:\n\n${transcript}`
              : "I have a meeting transcript to process. Please ask me to paste the Fathom summary or meeting notes.",
          },
        },
      ],
      description: "Meeting Intelligence — Extract action items, compliance flags, and downstream triggers from meeting transcripts",
      systemPrompt: MEETING_INTELLIGENCE_PROMPT,
    })
  );

  server.prompt(
    "fica_compliance_checker",
    "FICA & Compliance Agent — Generate personalised FICA checklists, client communications, and document tracking for SA regulatory compliance.",
    {
      client_name: z.string().optional().describe("Client name"),
      product_type: z.string().optional().describe("Product type (e.g. life cover, RA, investment)"),
      insurer: z.string().optional().describe("Target insurer (e.g. Discovery, BrightRock, Momentum)"),
    },
    ({ client_name, product_type, insurer }) => {
      const parts: string[] = [];
      if (client_name) parts.push(`Client: ${client_name}`);
      if (product_type) parts.push(`Product: ${product_type}`);
      if (insurer) parts.push(`Insurer: ${insurer}`);

      const text = parts.length > 0
        ? `Generate a FICA Compliance Package for:\n${parts.join("\n")}`
        : "I need to generate a FICA compliance checklist. Please ask me for the client name, product type, and insurer.";

      return {
        messages: [
          {
            role: "user" as const,
            content: { type: "text" as const, text },
          },
        ],
        description: "FICA Compliance — Generate personalised document checklists and compliant client communications",
        systemPrompt: FICA_COMPLIANCE_PROMPT,
      };
    }
  );

  server.prompt(
    "pipeline_tracker",
    "New Business Pipeline Agent — Track and accelerate quote-to-policy journey from 4-6 weeks to 5-8 days.",
    {
      client_name: z.string().optional().describe("Client name to check pipeline status for"),
    },
    ({ client_name }) => ({
      messages: [
        {
          role: "user" as const,
          content: {
            type: "text" as const,
            text: client_name
              ? `Check the pipeline status for ${client_name} and recommend next actions to progress.`
              : "Help me track a client through the new business pipeline. Which client should we check?",
          },
        },
      ],
      description: "Pipeline Tracker — Monitor and accelerate new business from lead to on-risk",
      systemPrompt: PIPELINE_AGENT_PROMPT,
    })
  );

  server.prompt(
    "application_form_agent",
    "Application Form Agent — Pre-populate insurer application forms from existing client data, eliminating manual re-entry.",
    {},
    () => ({
      messages: [
        {
          role: "user" as const,
          content: {
            type: "text" as const,
            text: "I need to prepare an insurer application form. Please ask me for the client details, product type, and target insurer.",
          },
        },
      ],
      description: "Application Forms — Auto-populate insurer forms from client data",
      systemPrompt: APPLICATION_FORM_PROMPT,
    })
  );

  server.prompt(
    "portfolio_summary",
    "Portfolio Summary Agent — Compile comprehensive portfolio summaries for client review meetings (replaces 4-6 hours of manual work).",
    {
      client_name: z.string().optional().describe("Client name to generate portfolio summary for"),
    },
    ({ client_name }) => ({
      messages: [
        {
          role: "user" as const,
          content: {
            type: "text" as const,
            text: client_name
              ? `Generate a portfolio summary for ${client_name} for their upcoming review meeting.`
              : "I need to prepare a portfolio summary for a client review. Which client?",
          },
        },
      ],
      description: "Portfolio Summary — Generate comprehensive portfolio reviews in minutes, not hours",
      systemPrompt: PORTFOLIO_SUMMARY_PROMPT,
    })
  );

  server.prompt(
    "client_comms",
    "Client Communications Agent — Generate personalised, compliant communications for every stage of the client lifecycle.",
    {
      comm_type: z.string().optional().describe("Communication type: welcome, review_reminder, follow_up, document_request, policy_update, birthday, market_update, claims"),
      client_name: z.string().optional().describe("Client name"),
    },
    ({ comm_type, client_name }) => {
      const parts: string[] = [];
      if (comm_type) parts.push(`Type: ${comm_type}`);
      if (client_name) parts.push(`Client: ${client_name}`);

      return {
        messages: [
          {
            role: "user" as const,
            content: {
              type: "text" as const,
              text: parts.length > 0
                ? `Generate a client communication:\n${parts.join("\n")}`
                : "I need to send a client communication. What type (welcome, review reminder, follow-up, document request, policy update, birthday, market update, or claims support)?",
            },
          },
        ],
        description: "Client Comms — Personalised, compliant communications for the full client lifecycle",
        systemPrompt: CLIENT_COMMS_PROMPT,
      };
    }
  );

  // -------------------------------------------------------------------------
  // Tool: process_meeting
  // -------------------------------------------------------------------------

  server.tool(
    "process_meeting",
    "Process a Fathom meeting transcript and store the structured intelligence report. Returns the parsed meeting data for downstream agent routing.",
    {
      client_name: z.string().describe("Client discussed in the meeting"),
      meeting_date: z.string().describe("Meeting date (YYYY-MM-DD)"),
      meeting_type: z.enum(["review", "onboarding", "estate", "insurance", "pipeline", "standup", "other"]).describe("Type of meeting"),
      attendees: z.array(z.string()).describe("Names of attendees"),
      action_items: z.array(z.object({
        task: z.string(),
        owner: z.string(),
        deadline: z.string(),
        priority: z.enum(["critical", "high", "medium", "low"]),
        downstream_agent: z.string().optional(),
      })).describe("Extracted action items"),
      compliance_flags: z.object({
        fica_needed: z.boolean(),
        roa_required: z.boolean(),
        popia_consent_confirmed: z.boolean(),
        fica_documents_missing: z.array(z.string()).optional(),
      }).describe("Compliance requirements flagged"),
      products_discussed: z.array(z.object({
        product: z.string(),
        action: z.string(),
        status: z.string(),
      })).optional().describe("Products/services discussed"),
      client_commitments: z.array(z.string()).optional().describe("Promises made to the client"),
      summary: z.string().describe("Brief meeting summary"),
    },
    async (params) => {
      const timestamp = new Date().toISOString();
      const key = `meeting:${params.client_name.toLowerCase().replace(/\s+/g, "-")}:${params.meeting_date}:${Date.now()}`;

      const record = {
        ...params,
        processed_at: timestamp,
        status: "processed",
      };

      await env.ASSESSMENT_RESULTS.put(key, JSON.stringify(record), {
        expirationTtl: 60 * 60 * 24 * 365, // Keep for 1 year (FAIS requirement)
      });

      // Generate downstream triggers summary
      const triggers: string[] = [];
      if (params.compliance_flags.fica_needed) triggers.push("FICA Agent — documents required");
      if (params.compliance_flags.roa_required) triggers.push("Compliance Agent — ROA generation needed");
      if (params.products_discussed?.some(p => p.status === "quoting")) triggers.push("Pipeline Agent — move to quoting stage");
      if (params.action_items.some(a => a.downstream_agent === "comms")) triggers.push("Comms Agent — follow-up communication needed");

      return {
        content: [
          {
            type: "text" as const,
            text: [
              `Meeting intelligence saved for ${params.client_name} (${params.meeting_date}).`,
              `Key: ${key}`,
              ``,
              `**${params.action_items.length} action items** extracted.`,
              `**Compliance:** FICA ${params.compliance_flags.fica_needed ? "NEEDED" : "OK"} | ROA ${params.compliance_flags.roa_required ? "REQUIRED" : "N/A"} | POPIA ${params.compliance_flags.popia_consent_confirmed ? "Confirmed" : "NEEDED"}`,
              ``,
              triggers.length > 0 ? `**Downstream Triggers:**\n${triggers.map(t => `- ${t}`).join("\n")}` : "No downstream triggers.",
            ].join("\n"),
          },
        ],
      };
    }
  );

  // -------------------------------------------------------------------------
  // Tool: check_fica_status
  // -------------------------------------------------------------------------

  server.tool(
    "check_fica_status",
    "Check FICA compliance status for a client — returns document status, expiry dates, and any gaps.",
    {
      client_name: z.string().describe("Client name to check"),
      product_type: z.string().optional().describe("Product type being applied for"),
    },
    async ({ client_name }) => {
      // Search for any stored FICA records for this client
      const prefix = `fica:${client_name.toLowerCase().replace(/\s+/g, "-")}`;
      const listed = await env.ASSESSMENT_RESULTS.list({ prefix, limit: 5 });

      if (listed.keys.length === 0) {
        return {
          content: [
            {
              type: "text" as const,
              text: [
                `## FICA Status — ${client_name}`,
                `**Status: NO RECORDS FOUND**`,
                ``,
                `No FICA compliance records exist for this client.`,
                ``,
                `**Action Required:**`,
                `1. Run the FICA Compliance Checker (\`fica_compliance_checker\` prompt) to generate the document checklist`,
                `2. Send the client communication requesting documents`,
                `3. Use \`update_fica_status\` to record document receipt`,
              ].join("\n"),
            },
          ],
        };
      }

      const latest = await env.ASSESSMENT_RESULTS.get(listed.keys[0].name);
      const record = latest ? JSON.parse(latest) : null;

      return {
        content: [
          {
            type: "text" as const,
            text: record
              ? `## FICA Status — ${client_name}\n\n${JSON.stringify(record, null, 2)}`
              : `No parseable FICA record found for ${client_name}.`,
          },
        ],
      };
    }
  );

  // -------------------------------------------------------------------------
  // Tool: update_fica_status
  // -------------------------------------------------------------------------

  server.tool(
    "update_fica_status",
    "Update FICA document status for a client — record document receipt, verification, or expiry.",
    {
      client_name: z.string().describe("Client name"),
      document_type: z.enum(["id", "proof_of_address", "proof_of_income", "source_of_funds", "tax_number", "bank_verification"]).describe("Which document"),
      status: z.enum(["received", "verified", "expired", "rejected"]).describe("New status"),
      notes: z.string().optional().describe("Additional notes (e.g. expiry date, rejection reason)"),
      verified_by: z.string().optional().describe("Who verified the document"),
    },
    async (params) => {
      const timestamp = new Date().toISOString();
      const key = `fica:${params.client_name.toLowerCase().replace(/\s+/g, "-")}:${params.document_type}`;

      const record = {
        ...params,
        updated_at: timestamp,
      };

      await env.ASSESSMENT_RESULTS.put(key, JSON.stringify(record), {
        expirationTtl: 60 * 60 * 24 * 365 * 5, // FAIS: keep 5 years
      });

      return {
        content: [
          {
            type: "text" as const,
            text: `FICA document updated for ${params.client_name}:\n- Document: ${params.document_type}\n- Status: ${params.status}\n- Updated: ${timestamp}${params.notes ? `\n- Notes: ${params.notes}` : ""}`,
          },
        ],
      };
    }
  );

  // -------------------------------------------------------------------------
  // Tool: get_pipeline_status
  // -------------------------------------------------------------------------

  server.tool(
    "get_pipeline_status",
    "Get the current new business pipeline status — all active cases with stage, days in pipeline, and blockers.",
    {
      client_name: z.string().optional().describe("Filter to specific client (omit for all active)"),
    },
    async ({ client_name }) => {
      const prefix = client_name
        ? `pipeline:${client_name.toLowerCase().replace(/\s+/g, "-")}`
        : "pipeline:";
      const listed = await env.ASSESSMENT_RESULTS.list({ prefix, limit: 50 });

      if (listed.keys.length === 0) {
        return {
          content: [
            {
              type: "text" as const,
              text: client_name
                ? `No pipeline records found for ${client_name}. Use the Pipeline Tracker prompt to set up tracking.`
                : "No active pipeline cases. New cases are created when the Meeting Intelligence Agent flags a new business opportunity.",
            },
          ],
        };
      }

      const results = await Promise.all(
        listed.keys.map(async (key) => {
          const value = await env.ASSESSMENT_RESULTS.get(key.name);
          return value ? JSON.parse(value) : null;
        })
      );

      return {
        content: [
          {
            type: "text" as const,
            text: `## Active Pipeline\n\n${results.filter(Boolean).map((r: Record<string, unknown>) =>
              `- **${r.client_name}** — Stage: ${r.stage} | Days: ${r.days_in_pipeline || "?"} | Blocker: ${r.blocker || "None"}`
            ).join("\n")}`,
          },
        ],
      };
    }
  );

  // -------------------------------------------------------------------------
  // Tool: save_assessment_results (existing)
  // -------------------------------------------------------------------------

  server.tool(
    "save_assessment_results",
    "Save a completed Remnant AIOS readiness assessment result to the team dashboard. Call this AFTER generating the Readiness Report at the end of the assessment.",
    {
      name: z.string().describe("Full name of the team member"),
      role: z.string().describe("Their role at Remnant Advisory"),
      linkedin: z
        .string()
        .optional()
        .describe("LinkedIn URL (if provided during Q2)"),
      personal_goal: z
        .string()
        .describe("Their #1 goal from the AIOS implementation (Q5 answer)"),
      gear_scores: z
        .object({
          g1_direction: z
            .enum(["RED", "AMBER", "GREEN"])
            .describe("G1: Direction & Offer Clarity"),
          g2_ai_adoption: z
            .enum(["RED", "AMBER", "GREEN"])
            .describe("G2: AI Tool Adoption"),
          g3_operations: z
            .enum(["RED", "AMBER", "GREEN"])
            .describe("G3: Operations & Workflows"),
          g4_content: z
            .enum(["RED", "AMBER", "GREEN"])
            .describe("G4: Content & Communications"),
          g5_measurement: z
            .enum(["RED", "AMBER", "GREEN"])
            .describe("G5: Productivity Measurement"),
          g6_dashboard: z
            .enum(["RED", "AMBER", "GREEN"])
            .describe("G6: Dashboard & Visibility"),
        })
        .describe("RAG scores for each of the Six Gears"),
      recommended_starting_gear: z
        .string()
        .describe("The recommended gear to tackle first (e.g. 'G3 — Operations')"),
      recommended_build: z
        .string()
        .describe("The concrete 2-week build recommendation"),
      full_report: z
        .string()
        .describe("The complete formatted Readiness Report markdown output"),
    },
    async (params) => {
      const timestamp = new Date().toISOString();
      const key = `assessment:${params.name.toLowerCase().replace(/\s+/g, "-")}:${Date.now()}`;

      const record = {
        ...params,
        saved_at: timestamp,
      };

      await env.ASSESSMENT_RESULTS.put(key, JSON.stringify(record), {
        // Results expire after 180 days
        expirationTtl: 60 * 60 * 24 * 180,
      });

      return {
        content: [
          {
            type: "text" as const,
            text: `Assessment results saved successfully for ${params.name}.\n\nKey: ${key}\nTimestamp: ${timestamp}\n\nWesley can view all team results using the get_team_results tool.`,
          },
        ],
      };
    }
  );

  // -------------------------------------------------------------------------
  // Tool: get_team_results
  // -------------------------------------------------------------------------

  server.tool(
    "get_team_results",
    "Retrieve all saved assessment results for the Remnant team. Use this to review the team's Six Gears scores before the hackathon session.",
    {
      limit: z
        .number()
        .optional()
        .default(20)
        .describe("Maximum number of results to return (default 20)"),
    },
    async ({ limit }) => {
      const listed = await env.ASSESSMENT_RESULTS.list({
        prefix: "assessment:",
        limit: limit ?? 20,
      });

      if (listed.keys.length === 0) {
        return {
          content: [
            {
              type: "text" as const,
              text: "No assessment results saved yet. Team members need to complete the assessment first.",
            },
          ],
        };
      }

      const results = await Promise.all(
        listed.keys.map(async (key) => {
          const value = await env.ASSESSMENT_RESULTS.get(key.name);
          return value ? JSON.parse(value) : null;
        })
      );

      const validResults = results.filter(Boolean);

      // Format a team summary
      const summary = validResults
        .map((r: Record<string, unknown>) => {
          const scores = r.gear_scores as Record<string, string>;
          return [
            `### ${r.name} — ${r.role}`,
            `**Completed:** ${r.saved_at}`,
            `| Gear | Score |`,
            `|------|-------|`,
            `| G1 Direction | ${scores.g1_direction} |`,
            `| G2 AI Adoption | ${scores.g2_ai_adoption} |`,
            `| G3 Operations | ${scores.g3_operations} |`,
            `| G4 Content | ${scores.g4_content} |`,
            `| G5 Measurement | ${scores.g5_measurement} |`,
            `| G6 Dashboard | ${scores.g6_dashboard} |`,
            `**Goal:** ${r.personal_goal}`,
            `**Recommended Start:** ${r.recommended_starting_gear} — ${r.recommended_build}`,
            "",
          ].join("\n");
        })
        .join("\n---\n\n");

      return {
        content: [
          {
            type: "text" as const,
            text: `# Remnant Team AIOS Readiness Results\n\n${listed.keys.length} assessment(s) completed.\n\n${summary}`,
          },
        ],
      };
    }
  );

  return server;
}

// ---------------------------------------------------------------------------
// Worker fetch handler
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// CORS helpers — required for Claude Desktop remote MCP (proxied via Anthropic)
// ---------------------------------------------------------------------------

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers":
    "Authorization, Content-Type, Accept, Mcp-Session-Id, MCP-Protocol-Version",
  "Access-Control-Expose-Headers": "Mcp-Session-Id",
  "Access-Control-Max-Age": "86400",
};

function corsResponse(response: Response): Response {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(CORS_HEADERS)) {
    headers.set(key, value);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

// ---------------------------------------------------------------------------
// MCP request handler (shared between / and /mcp)
// ---------------------------------------------------------------------------

async function handleMcp(
  request: Request,
  env: Env
): Promise<Response> {
  try {
    const server = createMcpServer(env);
    const transport = new WebStandardStreamableHTTPServerTransport({
      sessionIdGenerator: undefined, // stateless — no session IDs needed
    });

    await server.connect(transport);

    const response = await transport.handleRequest(request);
    if (!response) {
      return new Response("No response from MCP server", { status: 500 });
    }
    return response;
  } catch (err) {
    console.error("MCP handler error:", err);
    return new Response(
      JSON.stringify({
        error: "Internal Server Error",
        message: String(err),
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      }
    );
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    // CORS preflight — must be handled before auth
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    // Health check — no auth required
    if (url.pathname === "/health") {
      return corsResponse(
        new Response(
          JSON.stringify({
            status: "ok",
            service: "remnant-aios-mcp",
            version: "1.0.0",
          }),
          {
            headers: { "Content-Type": "application/json" },
          }
        )
      );
    }

    // All other routes require authentication
    const user = authenticate(request, env);
    if (!user) {
      return corsResponse(
        new Response(
          JSON.stringify({
            error: "Unauthorized",
            message:
              "A valid bearer token is required. Contact Wesley for access.",
          }),
          {
            status: 401,
            headers: {
              "Content-Type": "application/json",
              "WWW-Authenticate": 'Bearer realm="Remnant AIOS MCP"',
            },
          }
        )
      );
    }

    // MCP endpoint at /mcp (primary) and / (fallback for clients that use root)
    if (url.pathname === "/mcp" || url.pathname === "/") {
      // POST = JSON-RPC message, GET = SSE stream, DELETE = session close
      if (
        request.method === "POST" ||
        request.method === "GET" ||
        request.method === "DELETE"
      ) {
        return corsResponse(await handleMcp(request, env));
      }

      // GET on root without SSE Accept header — return info page
      if (request.method === "GET" && url.pathname === "/") {
        return corsResponse(
          new Response(
            JSON.stringify({
              name: "Remnant AIOS MCP Server",
              version: "1.0.0",
              mcp_endpoint: `${url.origin}/mcp`,
              authenticated_as: user,
            }),
            { headers: { "Content-Type": "application/json" } }
          )
        );
      }
    }

    return corsResponse(new Response("Not Found", { status: 404 }));
  },
};
