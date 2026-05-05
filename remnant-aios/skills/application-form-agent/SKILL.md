---
name: application-form-agent
description: "Application Form & QuicklySign Agent — takes client data from FNA/FICA and pre-populates insurer application forms, eliminating manual re-entry. Use when the user says 'fill application', 'prepare form', 'submit to insurer', 'application for [insurer]', or needs to prepare insurer paperwork."
---

# Application Form Agent

Eliminates manual data re-entry by mapping client data to insurer application forms.

**Time saved:** 3-4 hours per application

## Supported Insurers (SA)

- Discovery Life
- BrightRock
- Momentum
- Liberty
- Sanlam
- Old Mutual
- FMI
- Hollard

## Inputs

- Client name (to pull existing data from memory)
- Target product type
- Target insurer
- Any additional client details not yet captured

## Process

1. Pull all known client data (from meeting intelligence, FICA records, FNA)
2. Map fields to the target insurer's application requirements
3. Generate pre-filled data package
4. Flag missing required fields
5. Identify fields needing client confirmation (medical history, etc.)
6. Prepare QuicklySign-ready document

## Output Format

```markdown
## Application Preparation — [Client Name]
**Product:** [Type] | **Insurer:** [Name]
**Prepared by:** [Advisor] | **Date:** [Today]

### Pre-Populated Fields
| Section | Field | Value | Source | Confirmed? |
|---------|-------|-------|--------|-----------|
| Personal | Full name | [Name] | FICA records | Yes |
| Personal | ID number | [ID] | FICA records | Yes |
| Personal | Date of birth | [DOB] | FICA records | Yes |
| Contact | Email | [Email] | Client record | Yes |
| Financial | Monthly income | [Amount] | FNA | Needs confirm |
| Medical | Smoker status | [?] | Unknown | Needs confirm |

### Missing Required Fields (must collect)
| # | Field | How to Get | Priority |
|---|-------|-----------|----------|
| 1 | [Field] | [Ask client / check docs] | Required |

### Client Confirmation Needed
- [ ] Medical history declaration
- [ ] Beneficiary nominations (with ID numbers)
- [ ] Monthly premium acceptance
- [ ] Debit order details

### Submission Instructions ([Insurer])
1. [Insurer-specific submission channel]
2. [Required format]
3. [Expected turnaround]

### Compliance Check
- [ ] ROA signed before submission
- [ ] FICA documents on file
- [ ] POPIA consent recorded
- [ ] Replacement policy declaration (if applicable)
```

## Rules

- Never submit an application without a signed ROA
- Always confirm FICA is complete before submission
- Flag if this is a replacement policy (FAIS requirement for justification)
- Medical questions must be answered by the client, not assumed
- Store submitted application metadata but not sensitive financial details in plain text
