# Remnant AIOS — Agentic Practice Management Wireframe

**Version:** 1.0 — 2026-04-29
**Status:** Draft for Board Review
**Purpose:** Replace AdviceTech's monolithic practice management with an agentic system built around AI workflows, preserving all compliance requirements.

---

## 1. Architecture Overview

```
+-------------------------------------------------------------------+
|                     REMNANT AIOS PLATFORM                          |
|                                                                    |
|  +-----------+   +------------+   +-----------+   +-------------+ |
|  |  Advisor  |   |   Client   |   |   Admin   |   | Compliance  | |
|  |  Portal   |   |   Portal   |   |  Console  |   |  Dashboard  | |
|  +-----------+   +------------+   +-----------+   +-------------+ |
|        |               |               |                |          |
|  +-------------------------------------------------------------+  |
|  |              ORCHESTRATION LAYER (MCP Router)                |  |
|  |  Routes requests to agents, manages context, enforces auth   |  |
|  +-------------------------------------------------------------+  |
|        |          |          |          |          |                |
|  +--------+ +--------+ +--------+ +--------+ +--------+           |
|  | Client | | FNA    | | Comply | | Comms  | | Dash   |           |
|  | Agent  | | Agent  | | Agent  | | Agent  | | Agent  |           |
|  +--------+ +--------+ +--------+ +--------+ +--------+           |
|        |          |          |          |          |                |
|  +-------------------------------------------------------------+  |
|  |                    BRAIN LAYER                               |  |
|  |  Vector DB (Supabase pgvector) + Graph (relationships)       |  |
|  +-------------------------------------------------------------+  |
|        |                                                           |
|  +-------------------------------------------------------------+  |
|  |                    MEMORY LAYER                              |  |
|  |  KV Store (Cloudflare) — client records, session state,      |  |
|  |  assessment results, document cache                          |  |
|  +-------------------------------------------------------------+  |
|        |                                                           |
|  +-------------------------------------------------------------+  |
|  |                 HANDS LAYER (MCP Tools)                      |  |
|  |  Supabase queries, doc generation, email dispatch,           |  |
|  |  calendar ops, PDF export, notification triggers             |  |
|  +-------------------------------------------------------------+  |
+-------------------------------------------------------------------+
```

**Architecture Principle:** Hands | Brain | Memory — never mix layers.

---

## 2. Agent Inventory

Each agent maps to one or more AdviceTech modules, reimagined as agentic workflows.

### Agent 1: Client Intelligence Agent
**Replaces:** AdviceTech CRM + Client Categorisation + Client Portal

| Capability | AdviceTech Equivalent | Agentic Workflow |
|---|---|---|
| Client onboarding | Manual CRM entry | Agent-guided intake interview → auto-populates profile |
| Client segmentation | Customisable Client Categorisation | Auto-categorises based on AUM, risk profile, life stage |
| Relationship timeline | CRM activity log | Agent maintains narrative context per client |
| Client portal | Comprehensive Client Portal | Chat-first portal — client asks questions, agent responds |
| Review scheduling | Scheduled Client Review | Agent triggers review prep 2 weeks before anniversary |

**MCP Tools:**
- `create_client` — onboard new client from intake data
- `get_client` — retrieve client profile + context
- `search_clients` — find clients by segment, advisor, status
- `update_client` — update profile fields
- `schedule_review` — create review appointment + prep workflow
- `get_client_timeline` — full interaction history

**Data Model (Supabase):**
```sql
clients (
  id uuid PK,
  advisor_id uuid FK,
  full_name text,
  email text,
  phone text,
  id_number text,  -- SA ID for FICA
  segment text,    -- e.g. 'high-net-worth', 'accumulation', 'retirement'
  risk_profile text,
  life_stage text,
  aum_total numeric,
  next_review_date date,
  fica_status text DEFAULT 'pending',  -- pending | verified | expired
  fica_verified_at timestamptz,
  popia_consent boolean DEFAULT false,
  popia_consent_date timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
)

client_interactions (
  id uuid PK,
  client_id uuid FK,
  advisor_id uuid FK,
  type text,  -- meeting | call | email | review | document
  summary text,
  detail jsonb,
  created_at timestamptz DEFAULT now()
)
```

---

### Agent 2: Financial Needs Analysis (FNA) Agent
**Replaces:** AdviceTech FNA + Cash Flow & Calculations + Budget & Tax Assessment

| Capability | AdviceTech Equivalent | Agentic Workflow |
|---|---|---|
| Needs analysis | Financial Needs Analysis | Conversational FNA — agent walks client through questions |
| Cash flow modelling | Cash Flow & Calculation Views | Agent generates projections from input data |
| Budget assessment | Budget & Tax Assessment | Agent analyses income/expense, flags gaps |
| Scenario comparison | Manual spreadsheet | Agent produces side-by-side scenario views |

**MCP Tools:**
- `run_fna` — start financial needs analysis for a client
- `get_fna_report` — retrieve completed FNA
- `calculate_cashflow` — project cash flows given assumptions
- `calculate_tax` — estimate tax liability for scenario
- `compare_scenarios` — side-by-side comparison of planning options

**Data Model:**
```sql
fna_reports (
  id uuid PK,
  client_id uuid FK,
  advisor_id uuid FK,
  status text DEFAULT 'draft',  -- draft | complete | signed
  income jsonb,
  expenses jsonb,
  assets jsonb,
  liabilities jsonb,
  insurance_needs jsonb,
  investment_needs jsonb,
  retirement_needs jsonb,
  recommendations jsonb,
  created_at timestamptz DEFAULT now(),
  completed_at timestamptz
)

cashflow_scenarios (
  id uuid PK,
  fna_id uuid FK,
  name text,
  assumptions jsonb,
  projections jsonb,
  created_at timestamptz DEFAULT now()
)
```

---

### Agent 3: Tax & Estate Planning Agent
**Replaces:** AdviceTech Tax & Estate Planning Tools

| Capability | AdviceTech Equivalent | Agentic Workflow |
|---|---|---|
| Estate duty calc | Estate Duty calculation | Agent calculates estate duty from asset register |
| CGT analysis | CGT calculation | Agent models CGT on disposal scenarios |
| Liquidity analysis | Liquidity Analysis | Agent flags liquidity shortfalls in estate |
| Will review prompt | Manual | Agent prompts will review when estate changes |

**MCP Tools:**
- `calculate_estate_duty` — compute estate duty from asset data
- `calculate_cgt` — capital gains tax on disposal
- `analyse_liquidity` — check estate can cover liabilities
- `generate_estate_plan` — full estate planning report

---

### Agent 4: Compliance Agent
**Replaces:** AdviceTech Compliance Management (+ SA regulatory: FAIS, FICA, POPIA, TCF)

This is the most critical agent. South African financial advisors must comply with:
- **FAIS** (Financial Advisory and Intermediary Services Act) — advisor licensing, fit & proper, record of advice
- **FICA** (Financial Intelligence Centre Act) — client identity verification, source of funds
- **POPIA** (Protection of Personal Information Act) — data consent, right to access/delete
- **TCF** (Treating Customers Fairly) — outcome-based compliance framework

| Capability | Regulatory Requirement | Agentic Workflow |
|---|---|---|
| FICA verification tracking | FICA | Agent tracks ID verification status, flags expired/missing |
| POPIA consent management | POPIA | Agent manages consent records, processes data requests |
| Record of Advice (ROA) | FAIS | Agent generates ROA from meeting notes + FNA data |
| Fit & Proper tracking | FAIS | Agent monitors CPD hours, qualifications |
| TCF outcome monitoring | TCF | Agent scores interactions against 6 TCF outcomes |
| Compliance calendar | All | Agent maintains regulatory deadlines, filing dates |
| Audit trail | All | Every agent action is logged with timestamp + user |

**MCP Tools:**
- `check_fica_status` — verify client FICA compliance
- `update_fica` — record FICA verification
- `manage_popia_consent` — record/revoke consent
- `generate_roa` — create Record of Advice from meeting data
- `check_compliance_status` — dashboard of all compliance items
- `get_audit_trail` — retrieve audit log for client/advisor
- `track_cpd` — log continuing professional development hours
- `tcf_score` — evaluate interaction against TCF outcomes

**Data Model:**
```sql
compliance_records (
  id uuid PK,
  client_id uuid FK,
  advisor_id uuid FK,
  type text,  -- fica | popia | roa | tcf | cpd
  status text,
  detail jsonb,
  due_date date,
  completed_at timestamptz,
  created_at timestamptz DEFAULT now()
)

audit_log (
  id uuid PK,
  actor_id uuid,
  actor_type text,  -- advisor | agent | system
  action text,
  entity_type text,
  entity_id uuid,
  detail jsonb,
  ip_address inet,
  created_at timestamptz DEFAULT now()
)

records_of_advice (
  id uuid PK,
  client_id uuid FK,
  advisor_id uuid FK,
  meeting_date date,
  client_needs text,
  recommendations text,
  products_discussed jsonb,
  risk_disclosed text,
  fees_disclosed text,
  replacement_policy boolean DEFAULT false,
  replacement_justification text,
  client_signed boolean DEFAULT false,
  signed_at timestamptz,
  created_at timestamptz DEFAULT now()
)
```

---

### Agent 5: Communications Agent
**Replaces:** AdviceTech Document Automation + Document Management + Newsletter + Video Conferencing

| Capability | AdviceTech Equivalent | Agentic Workflow |
|---|---|---|
| Meeting prep | Manual | Agent generates agenda from client context + last interaction |
| Meeting notes → actions | Manual | Agent transcribes meeting, extracts action items |
| ROA drafting | Document Automation | Agent drafts ROA from meeting transcript (hands to Compliance Agent) |
| Client letters | Automated Document Creation | Agent generates letters from templates + client data |
| Review summaries | Manual | Agent produces portfolio review summary |
| Newsletter creation | Newsletter Creation & Distribution | Agent drafts newsletter from practice activity + market data |
| Document management | Customisable Document Management | Agent tags, stores, retrieves documents |

**MCP Tools:**
- `generate_meeting_agenda` — prep agenda from client context
- `process_meeting_transcript` — extract notes, actions, ROA data
- `generate_document` — create document from template + data
- `send_communication` — dispatch email/letter to client
- `create_newsletter` — draft newsletter from inputs
- `store_document` — save document with metadata tags
- `search_documents` — find documents by client, type, date

---

### Agent 6: Dashboard & Analytics Agent
**Replaces:** AdviceTech Client Dashboards + AUM Reporting + Commission Reporting + Practice Dashboards

| Capability | AdviceTech Equivalent | Agentic Workflow |
|---|---|---|
| Practice overview | Dynamic Practice Dashboards | Agent queries all data sources, produces live dashboard |
| AUM tracking | Integrated AUM Reporting | Agent aggregates AUM across clients, tracks growth |
| Commission tracking | Integrated Commission Reporting | Agent calculates commission from product data |
| Client dashboard | Client Dashboards | Agent generates personalised client portfolio view |
| Maturity tracking | Maturity and Renewals Management | Agent flags upcoming maturities, triggers renewal workflow |
| Advisor performance | Manual | Agent scores advisor activity, compliance, client satisfaction |

**MCP Tools:**
- `get_practice_dashboard` — full practice overview metrics
- `get_aum_report` — AUM by advisor, segment, product
- `get_commission_report` — commission earned/projected
- `get_client_dashboard` — individual client portfolio view
- `get_maturity_alerts` — upcoming maturities and renewals
- `get_advisor_scorecard` — individual advisor performance

---

### Agent 7: Notification & Scheduling Agent
**Replaces:** AdviceTech Notification System + Review Scheduling + Maturity Tracking

| Capability | AdviceTech Equivalent | Agentic Workflow |
|---|---|---|
| Client reminders | Client Reminders | Agent sends contextual reminders (not generic) |
| Advisor alerts | Advisor Reminders | Agent prioritises alerts by urgency + compliance impact |
| Review scheduling | Scheduled Client Review | Agent auto-schedules based on review cycle + availability |
| Maturity alerts | Maturity & Renewals | Agent triggers renewal workflow 60/30/7 days before |
| Compliance deadlines | Manual tracking | Agent monitors all regulatory deadlines |

**MCP Tools:**
- `send_notification` — dispatch notification to advisor/client
- `schedule_appointment` — book meeting with calendar integration
- `get_upcoming_deadlines` — all deadlines next N days
- `configure_alert_rules` — set notification preferences

---

## 3. Screen Wireframes

### 3.1 Advisor Portal — Main Dashboard

```
+------------------------------------------------------------------+
| REMNANT AIOS                          [Coen v] [Notifications 3]  |
+------------------------------------------------------------------+
| [Dashboard] [Clients] [FNA] [Compliance] [Documents] [Settings]  |
+------------------------------------------------------------------+
|                                                                    |
| Good morning, Coen. Here's your practice snapshot.                |
|                                                                    |
| +------------------+ +------------------+ +--------------------+  |
| | CLIENTS     247  | | AUM     R 342M   | | REVIEWS DUE    12  |  |
| | +3 this month    | | +2.1% this month  | | 4 overdue          |  |
| +------------------+ +------------------+ +--------------------+  |
|                                                                    |
| +------------------+ +------------------+ +--------------------+  |
| | COMPLIANCE  94%  | | FICA PENDING   3 | | COMMISSIONS  R47K  |  |
| | 2 items overdue  | | Action required   | | This month         |  |
| +------------------+ +------------------+ +--------------------+  |
|                                                                    |
| +-------------------------------+ +------------------------------+ |
| | TODAY'S AGENDA                | | AIOS ASSISTANT               | |
| | 09:00 Van der Merwe Review    | | "You have 3 FICA verifica-  | |
| | 10:30 New Client: Naidoo      | |  tions expiring this week.   | |
| | 14:00 Estate Planning: Botha  | |  I've prepared renewal       | |
| | 15:30 Team Standup            | |  notices — shall I send?"    | |
| |                               | |                              | |
| | [View Full Calendar]          | | [Yes, Send] [Review First]   | |
| +-------------------------------+ +------------------------------+ |
|                                                                    |
| RECENT ACTIVITY                                                    |
| +-----------------------------------------------------------------+|
| | Apr 28 — ROA generated for J. van der Merwe (auto from meeting) ||
| | Apr 28 — FICA renewal sent to P. Naidoo (auto-triggered)       ||
| | Apr 27 — Newsletter draft ready for review                      ||
| | Apr 25 — Monthly compliance report filed                        ||
| +-----------------------------------------------------------------+|
+------------------------------------------------------------------+
```

### 3.2 Client Profile — Agent-Enriched View

```
+------------------------------------------------------------------+
| REMNANT AIOS  >  Clients  >  Johan van der Merwe                  |
+------------------------------------------------------------------+
| +------------------+  Johan van der Merwe                          |
| |                  |  Segment: High Net Worth | Risk: Moderate     |
| |    [Avatar]      |  Advisor: Coen de Villiers                   |
| |                  |  Client since: 2019-03-15                    |
| +------------------+  Next Review: 2026-05-15 (16 days)           |
|                                                                    |
| [Overview] [FNA] [Estate] [Documents] [Compliance] [Timeline]    |
+------------------------------------------------------------------+
|                                                                    |
| PORTFOLIO SUMMARY                      COMPLIANCE STATUS           |
| +----------------------------+  +----------------------------+     |
| | Total AUM:    R 4,250,000  |  | FICA:    Verified (exp     |     |
| | Growth (YTD): +8.2%        |  |          2026-09-01)       |     |
| | Risk Score:   Moderate     |  | POPIA:   Consent active    |     |
| | Products:     6 active     |  | Last ROA: 2026-01-15       |     |
| +----------------------------+  | TCF Score: 92/100          |     |
|                                  +----------------------------+     |
|                                                                    |
| AIOS INSIGHTS                                                      |
| +----------------------------------------------------------------+ |
| | "Johan's retirement projection shows a R 200K shortfall at     | |
| |  current contribution rates. Consider discussing increased     | |
| |  RA contributions at the May review. His estate also has a     | |
| |  liquidity gap — executor fees exceed liquid assets by R 85K." | |
| |                                                                | |
| | [Prepare Review Pack] [Generate Updated FNA] [Estate Report]  | |
| +----------------------------------------------------------------+ |
|                                                                    |
| INTERACTION TIMELINE                                               |
| +----------------------------------------------------------------+ |
| | 2026-04-28  Meeting — Annual Review                            | |
| |   Notes: Discussed portfolio performance, happy with returns.  | |
| |   Action: Increase RA by R 2,000/mo. ROA generated.           | |
| | 2026-03-15  Email — Tax Certificate sent                       | |
| | 2026-01-15  Meeting — Mid-year Review                          | |
| |   ROA: Filed. Products: Liberty RA adjustment.                 | |
| +----------------------------------------------------------------+ |
+------------------------------------------------------------------+
```

### 3.3 Compliance Dashboard

```
+------------------------------------------------------------------+
| REMNANT AIOS  >  Compliance                                       |
+------------------------------------------------------------------+
| PRACTICE COMPLIANCE SCORE: 94%                [Export] [Audit Log] |
+------------------------------------------------------------------+
|                                                                    |
| +----------------+ +----------------+ +----------------+           |
| | FICA           | | ROA            | | POPIA          |           |
| | 244/247 valid  | | 98% up to date | | 100% consent   |           |
| | 3 action req'd | | 5 pending sign | | 0 requests     |           |
| +----------------+ +----------------+ +----------------+           |
|                                                                    |
| +----------------+ +----------------+ +----------------+           |
| | TCF OUTCOMES   | | CPD HOURS      | | REGULATORY     |           |
| | Avg: 91/100    | | Coen: 12/18    | | Next filing:   |           |
| | 2 below target | | Dylan: 15/18   | | 2026-06-30     |           |
| +----------------+ +----------------+ +----------------+           |
|                                                                    |
| ACTION ITEMS (sorted by urgency)                                   |
| +----------------------------------------------------------------+ |
| | ! OVERDUE  FICA expired — S. Maharaj (2026-04-15)              | |
| |   [Agent: Renewal notice sent 2026-04-08, no response]         | |
| |   [Send Follow-Up] [Mark Verified] [Flag Risk]                 | |
| |                                                                | |
| | ! DUE 3D   FICA expiring — T. Botha (2026-05-02)              | |
| |   [Agent: Renewal notice queued for 2026-04-29]                | |
| |   [Send Now] [Reschedule]                                      | |
| |                                                                | |
| | ! DUE 7D   ROA unsigned — J. van der Merwe (2026-04-21 mtg)   | |
| |   [Agent: ROA generated, awaiting client signature]            | |
| |   [Send Signing Link] [Regenerate ROA]                         | |
| +----------------------------------------------------------------+ |
+------------------------------------------------------------------+
```

### 3.4 FNA Workflow — Conversational Interface

```
+------------------------------------------------------------------+
| REMNANT AIOS  >  FNA  >  New Analysis: P. Naidoo                  |
+------------------------------------------------------------------+
|                                                                    |
| +-------------------------------+ +------------------------------+ |
| | FNA PROGRESS          67%     | | AIOS FNA AGENT               | |
| |                               | |                              | |
| | [x] Personal Details          | | "Thanks, Priya. Based on    | |
| | [x] Income & Expenses         | |  your income of R 85,000/mo | |
| | [x] Assets & Liabilities      | |  and expenses of R 52,000,  | |
| | [ ] Insurance Needs  <--      | |  you have R 33,000 surplus. | |
| | [ ] Investment Goals          | |                              | |
| | [ ] Retirement Planning       | |  Let's look at insurance.   | |
| | [ ] Risk Assessment           | |  Do you have life cover?    | |
| | [ ] Recommendations           | |  If so, what's the current  | |
| |                               | |  sum assured?"              | |
| |                               | |                              | |
| |                               | | [Client answers here...]    | |
| +-------------------------------+ +------------------------------+ |
|                                                                    |
| LIVE CALCULATIONS                                                  |
| +----------------------------------------------------------------+ |
| | Monthly Surplus:     R 33,000                                  | |
| | Life Cover Need:     Calculating...                            | |
| | Disability Need:     Pending                                   | |
| | Retirement Shortfall: Pending                                  | |
| +----------------------------------------------------------------+ |
|                                                                    |
| [Save Draft] [Generate Report] [Back to Client]                   |
+------------------------------------------------------------------+
```

### 3.5 Client Portal — Chat-First Interface

```
+------------------------------------------------------------------+
| REMNANT ADVISORY — Your Financial Wellness Portal                  |
+------------------------------------------------------------------+
| Welcome, Johan                                   [Profile] [Docs] |
+------------------------------------------------------------------+
|                                                                    |
| +----------------------------------------------------------------+ |
| |                    YOUR PORTFOLIO                               | |
| |  Total Value: R 4,250,000  |  Growth YTD: +8.2%               | |
| |  +---------+---------+---------+---------+                     | |
| |  |  Ret    |  Risk   |  Tax    |  Saving |                     | |
| |  |  R2.1M  |  R1.2M  |  R650K  |  R300K  |                     | |
| |  +---------+---------+---------+---------+                     | |
| +----------------------------------------------------------------+ |
|                                                                    |
| +----------------------------------------------------------------+ |
| | REMNANT ASSISTANT                                              | |
| |                                                                | |
| | "Hi Johan, your annual review is coming up on May 15.         | |
| |  I've prepared a summary of your portfolio changes.           | |
| |  Would you like to see it, or is there anything               | |
| |  specific you'd like to discuss with Coen?"                   | |
| |                                                                | |
| | [View Review Summary] [Ask a Question] [Book Appointment]     | |
| +----------------------------------------------------------------+ |
|                                                                    |
| DOCUMENTS                                                          |
| +----------------------------------------------------------------+ |
| | Tax Certificate 2025/26 ...................... [Download PDF]  | |
| | ROA — Jan 2026 Review ....................... [View] [Sign]    | |
| | Investment Statement Q1 2026 ................ [Download PDF]  | |
| +----------------------------------------------------------------+ |
+------------------------------------------------------------------+
```

---

## 4. Agentic Workflow Examples

### 4.1 Annual Review Workflow (fully automated)

```
Day -14:  Scheduling Agent triggers "Review Prep" workflow
          → Client Intelligence Agent pulls client context
          → Dashboard Agent generates portfolio summary
          → Compliance Agent checks FICA/ROA status
          
Day -7:   Communications Agent sends client pre-meeting questionnaire
          → FNA Agent flags any changes needed
          
Day -1:   Communications Agent generates meeting agenda
          → All data packaged into "Review Pack" for advisor
          
Day 0:    Meeting happens (video or in-person)
          → Communications Agent processes transcript
          → Extracts action items, product changes, client concerns
          
Day +1:   Compliance Agent generates ROA from meeting data
          → Communications Agent sends follow-up email with summary
          → Client Intelligence Agent updates relationship timeline
          
Day +3:   Compliance Agent sends ROA for client signature
          → Notification Agent tracks signing status
```

### 4.2 New Client Onboarding (agent-guided)

```
Step 1:   Client Intelligence Agent runs intake interview
          → Collects personal details, goals, risk tolerance
          
Step 2:   Compliance Agent runs FICA verification
          → ID document, proof of address, source of funds
          → POPIA consent recorded
          
Step 3:   FNA Agent runs conversational financial needs analysis
          → Income, expenses, assets, liabilities, goals
          
Step 4:   Tax & Estate Agent flags estate planning needs
          
Step 5:   Communications Agent generates welcome pack
          → Client portal access created
          → First review scheduled
          
Step 6:   Dashboard Agent adds client to practice metrics
```

---

## 5. MCP Tool Summary (Complete Inventory)

| # | Tool Name | Agent | Description |
|---|-----------|-------|-------------|
| 1 | `create_client` | Client Intelligence | Onboard new client |
| 2 | `get_client` | Client Intelligence | Retrieve client profile |
| 3 | `search_clients` | Client Intelligence | Search/filter clients |
| 4 | `update_client` | Client Intelligence | Update client data |
| 5 | `schedule_review` | Client Intelligence | Schedule review + prep |
| 6 | `get_client_timeline` | Client Intelligence | Full interaction history |
| 7 | `run_fna` | FNA | Start financial needs analysis |
| 8 | `get_fna_report` | FNA | Retrieve completed FNA |
| 9 | `calculate_cashflow` | FNA | Cash flow projections |
| 10 | `calculate_tax` | FNA | Tax liability estimate |
| 11 | `compare_scenarios` | FNA | Side-by-side planning options |
| 12 | `calculate_estate_duty` | Tax & Estate | Estate duty calculation |
| 13 | `calculate_cgt` | Tax & Estate | Capital gains tax |
| 14 | `analyse_liquidity` | Tax & Estate | Estate liquidity check |
| 15 | `generate_estate_plan` | Tax & Estate | Full estate report |
| 16 | `check_fica_status` | Compliance | FICA verification status |
| 17 | `update_fica` | Compliance | Record FICA verification |
| 18 | `manage_popia_consent` | Compliance | Consent management |
| 19 | `generate_roa` | Compliance | Record of Advice from meeting |
| 20 | `check_compliance_status` | Compliance | Full compliance dashboard |
| 21 | `get_audit_trail` | Compliance | Audit log retrieval |
| 22 | `track_cpd` | Compliance | CPD hours logging |
| 23 | `tcf_score` | Compliance | TCF outcome scoring |
| 24 | `generate_meeting_agenda` | Communications | Meeting prep |
| 25 | `process_meeting_transcript` | Communications | Transcript → actions + ROA |
| 26 | `generate_document` | Communications | Template-based doc creation |
| 27 | `send_communication` | Communications | Email/letter dispatch |
| 28 | `create_newsletter` | Communications | Newsletter drafting |
| 29 | `store_document` | Communications | Document storage |
| 30 | `search_documents` | Communications | Document retrieval |
| 31 | `get_practice_dashboard` | Dashboard | Practice overview |
| 32 | `get_aum_report` | Dashboard | AUM tracking |
| 33 | `get_commission_report` | Dashboard | Commission analytics |
| 34 | `get_client_dashboard` | Dashboard | Client portfolio view |
| 35 | `get_maturity_alerts` | Dashboard | Maturity/renewal alerts |
| 36 | `get_advisor_scorecard` | Dashboard | Advisor performance |
| 37 | `send_notification` | Notification | Alert dispatch |
| 38 | `schedule_appointment` | Notification | Calendar booking |
| 39 | `get_upcoming_deadlines` | Notification | Deadline overview |
| 40 | `configure_alert_rules` | Notification | Notification preferences |

**Plus existing tools (retained):**
- `save_assessment_results` — AIOS readiness assessment
- `get_team_results` — team assessment dashboard

**Total: 42 MCP tools across 7 agents + 2 existing**

---

## 6. Tech Stack

| Layer | Technology | Purpose |
|---|---|---|
| MCP Server | Cloudflare Workers | Agent hosting, tool execution |
| Database | Supabase (PostgreSQL + pgvector) | Client data, FNA, compliance records |
| KV Store | Cloudflare KV | Session state, cache, assessment results |
| Auth | Supabase Auth + per-user bearer tokens | Multi-tenant advisor access |
| Frontend (Advisor) | Next.js on Vercel | Advisor portal + admin console |
| Frontend (Client) | Next.js on Vercel | Client-facing portal |
| Document Generation | Server-side markdown → PDF | ROAs, reports, letters |
| Email | Resend or SendGrid | Client communications |
| Calendar | Google Calendar API | Scheduling integration |
| Video | Daily.co or embedded Zoom | Client meetings |
| Vector Search | Supabase pgvector | Semantic search across client data |
| White-labelling | CSS variables + tenant config | Per-practice branding |

---

## 7. Build Phases

### Phase 1 — Foundation (Weeks 1–4)
- [ ] Supabase schema: clients, compliance_records, audit_log
- [ ] Client Intelligence Agent: create/get/search/update client
- [ ] Compliance Agent: FICA status, POPIA consent
- [ ] Advisor Portal: dashboard + client list views
- [ ] Auth: per-advisor tokens, role-based access

### Phase 2 — Financial Planning (Weeks 5–8)
- [ ] FNA Agent: conversational FNA workflow
- [ ] Tax & Estate Agent: estate duty, CGT, liquidity
- [ ] FNA data model + scenario comparison
- [ ] Client profile enrichment with FNA data

### Phase 3 — Communications & Documents (Weeks 9–12)
- [ ] Communications Agent: meeting prep, transcript processing, ROA drafting
- [ ] Document generation pipeline (markdown → PDF)
- [ ] Email dispatch integration
- [ ] Newsletter system

### Phase 4 — Dashboard & Analytics (Weeks 13–16)
- [ ] Dashboard Agent: practice dashboard, AUM, commissions
- [ ] Maturity/renewal tracking
- [ ] Advisor scorecard
- [ ] Client portal (chat-first interface)

### Phase 5 — Automation & Polish (Weeks 17–20)
- [ ] Notification Agent: automated workflows (review prep, FICA renewal)
- [ ] End-to-end workflow orchestration
- [ ] White-labelling system
- [ ] Client portal self-service features
- [ ] Security audit + POPIA compliance review

---

## 8. AdviceTech → Remnant AIOS Feature Mapping (Complete)

| AdviceTech Feature | Remnant Agent | Status |
|---|---|---|
| Client Relationship Management (CRM) | Client Intelligence Agent | Phase 1 |
| Financial Needs Analysis (FNA) | FNA Agent | Phase 2 |
| Tax & Estate Planning Tools | Tax & Estate Agent | Phase 2 |
| Cash Flow & Calculations | FNA Agent | Phase 2 |
| Budget & Tax Assessment | FNA Agent | Phase 2 |
| Scheduled Client Review | Notification Agent | Phase 5 |
| Client and Advisor Reminders | Notification Agent | Phase 5 |
| Maturity and Renewals Management | Dashboard Agent | Phase 4 |
| Client Portal | Client Portal (Next.js) | Phase 4 |
| Video Conferencing | Third-party integration | Phase 4 |
| Client Dashboards | Dashboard Agent | Phase 4 |
| AUM Reporting | Dashboard Agent | Phase 4 |
| Commission Reporting | Dashboard Agent | Phase 4 |
| Practice Dashboards | Dashboard Agent | Phase 4 |
| Compliance Management | Compliance Agent | Phase 1 |
| Automated Document Creation | Communications Agent | Phase 3 |
| Document Management | Communications Agent | Phase 3 |
| Document Sharing | Communications Agent + Client Portal | Phase 3–4 |
| White Labelling | Tenant config system | Phase 5 |
| Client Categorisation | Client Intelligence Agent | Phase 1 |
| Newsletter Distribution | Communications Agent | Phase 3 |
| Hosting Security | Cloudflare + Supabase | Phase 1 |
| Support Services | Intercom integration | Phase 5 |

**Every AdviceTech feature is accounted for. Zero gaps.**

---

## 9. What Makes This Better Than AdviceTech

| Dimension | AdviceTech (Traditional) | Remnant AIOS (Agentic) |
|---|---|---|
| Data entry | Manual forms | Conversational agent intake |
| Compliance | Checklist-driven | Proactive agent monitoring |
| Meeting follow-up | Advisor writes notes manually | Agent transcribes → actions → ROA |
| Client communication | Template selection + manual edit | Agent drafts contextually from client data |
| Dashboard | Static reports, manual refresh | Live agent-powered metrics |
| Review scheduling | Manual calendar management | Agent auto-schedules from review cycles |
| Onboarding | Multi-page form filling | Guided conversation, progressive disclosure |
| Knowledge | Siloed in individual advisor heads | Shared vector store, any agent can access |

---

*This wireframe is designed to go directly into Claude Code implementation. Each agent, tool, and data model is specified at the level needed to start building Phase 1.*
