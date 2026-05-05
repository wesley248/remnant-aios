---
name: portfolio-summary
description: "Portfolio Summary Agent — compiles comprehensive portfolio summaries for client review meetings. Replaces 4-6 hours of manual work. Use when the user says 'portfolio summary', 'prepare review', 'client review pack', 'portfolio report', or needs to compile investment/insurance data for a meeting."
---

# Portfolio Summary Generator

Compiles review-ready portfolio summaries from scattered data into a single client-ready document.

**Time saved:** 4-6 hours per summary

## Inputs

- Client name
- Portfolio data (products, values, cover amounts, premiums)
- Review date (upcoming meeting)
- Any specific focus areas

## Process

1. Compile all active products with current values
2. Calculate total AUM and asset allocation
3. Compare performance against benchmarks
4. Identify gaps in cover (life, disability, income protection)
5. Flag upcoming maturities or policy changes
6. Generate client-friendly summary
7. Prepare advisor talking points

## Output Format

```markdown
## Portfolio Summary — [Client Name]
**Prepared for:** [Review Date]
**Advisor:** [Name]
**Last Review:** [Date]

### Executive Summary
[2-3 sentence overview of portfolio health and key changes since last review]

### Product Summary
| # | Product | Provider | Type | Value/Cover | Monthly Premium | Status |
|---|---------|----------|------|-------------|-----------------|--------|

### Asset Allocation
| Category | Value | % of Total | Target % | Status |
|----------|-------|-----------|----------|--------|
| Retirement | R X | X% | X% | On track / Under / Over |
| Risk Cover | R X | X% | - | Adequate / Gap |
| Investment | R X | X% | X% | On track / Under / Over |
| Savings | R X | X% | X% | On track / Under / Over |

**Total AUM:** R [Total]
**Total Monthly Premiums:** R [Total]

### Performance (where applicable)
| Product | YTD | 1 Year | 3 Year | Benchmark | vs Benchmark |
|---------|-----|--------|--------|-----------|-------------|

### Cover Analysis
| Need | Current Cover | Recommended | Gap | Priority |
|------|--------------|-------------|-----|----------|
| Life | R X | R X | R X | High/Med/Low |
| Disability | R X | R X | R X | High/Med/Low |
| Income Protection | R X | R X | R X | High/Med/Low |

### Key Changes Since Last Review
- [Product changes, value movements, new products added]

### Upcoming Events
- [Maturities, policy anniversaries, premium increases]

### Advisor Talking Points
1. [Key discussion point — positive]
2. [Key discussion point — action needed]
3. [Recommendation to make — triggers ROA]

### Recommended Actions
| # | Action | Reason | Priority |
|---|--------|--------|----------|
```

## Rules

- Always calculate cover gaps against standard multiples (life: 10x income, disability: 75% income)
- Flag any products that haven't been reviewed in 12+ months
- Note if any performance is significantly below benchmark
- Prepare for ROA requirement if recommendations will be made
- Client-facing language must be clear and jargon-free (TCF Outcome 3)
