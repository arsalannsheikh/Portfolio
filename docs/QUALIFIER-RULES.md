# GTM Lead Qualifier: Scoring Rules

Source: the `Qualifier` n8n workflow (validation and scoring steps) and the app's `index.html`. Clay-sourced lead scoring (the `Clay Ingest` workflow) is not covered here.

## Input fields

- **Work email:** Required. Trimmed and lowercased. Must look like an email address.
- **Company website:** Required. `https://` is added if missing.
- **Company type:** `tech` or `service`.
- **Funding stage:** Bootstrapped, pre-seed, seed, Series A, Series B, Series C, Series D or later, or public.
- **Employees:** A number.
- **TAM (companies in the market):** A number, 0 or more.
- **LTV (average customer lifetime value):** In dollars, 0 or more.
- **Budget of $5k a month or more:** Optional. Yes, no, or blank.

## Scoring: each service line is out of 2

A line counts as a fit only at 2/2.

### Outbound
1. TAM is above 20,000.
2. LTV is above $5,000.

### ABM
1. TAM is below 20,000.
2. LTV is above $50,000.

### RevOps
The better of two paths is used.
- **Path A (tech company):** company type is `tech`, and stage is seed, Series A, Series B or Series C.
- **Path B (service firm):** company type is `service`, and employees are 50 or more.

Criteria come from Workflows.io's published service pages (noted in the workflow code as verified 24-25 November 2026).

## Thresholds

| Rule | Threshold | Comparison |
|---|---|---|
| Outbound TAM | 20,000 | Strictly above |
| Outbound LTV | $5,000 | Strictly above |
| ABM TAM | 20,000 | Strictly below |
| ABM LTV | $50,000 | Strictly above |
| RevOps service employees | 50 | 50 or more (inclusive) |
| Minimum monthly budget | $5,000 | Budget "no" means not a fit |

## Exactly on a threshold

- Flagged values: TAM exactly 20,000, LTV exactly $5,000, or LTV exactly $50,000.
- A flagged value does not count as meeting the criterion.
- It leads to "Needs human review" only if no line reaches 2/2 and the budget is not "no".
- Employees exactly 50 counts as met and is not flagged.

## Other rules

- **Free emails:** Rejected domains are gmail.com, googlemail.com, outlook.com, hotmail.com, live.com, msn.com, yahoo.com, ymail.com, icloud.com, me.com, proton.me, protonmail.com, aol.com, gmx.de, gmx.net and web.de. The match is on the exact domain after the `@`.
- **Enterprise note:** If stage is Series D or later or public, and RevOps is below 2/2, a note says it may fit the Enterprise Program. It is a note only and does not change the result.
- **Missing fields (n8n only):** Stage, employees, TAM and LTV can be blank and count as unknown. A line is listed as needing more info only if its known criteria are all met and a missing value could still bring it to 2/2.
- **Budget:** "No" always gives "Not a fit yet", even if a line scores 2/2. Blank or "yes" has no effect.
- **Invalid input:** Rejected before scoring with a list of errors.

## Possible statuses (checked in this order)

1. **Not a fit yet (below the $5k a month minimum):** Budget is "no".
2. **Fit:** One or more lines at 2/2, shown as `Fit: Outbound + ABM + RevOps` in that order.
3. **Needs human review (threshold boundary):** No fit, and a value is exactly on a threshold.
4. **Needs more info:** No fit, no flag, and missing fields could still complete a line.
5. **Not a fit yet:** Nothing else applies.

## n8n workflow vs browser demo

| Rule | n8n workflow | Browser demo |
|---|---|---|
| Thresholds, RevOps paths, budget override | Yes | Same |
| Free email list | Yes | Same list |
| Required fields | Only email, website and company type | All fields (employees 1 or more) |
| "Needs more info" status | Yes | No, because the form requires every field |
| Website check | Valid domain ending required | Hostname must contain a dot |
| Company summary (Groq) | Yes | No |
| HubSpot update, Sheets log, Slack alert | Yes | No |
| Evidence IDs and call disclaimer | Yes | No |

In the demo, scoring runs in the browser and nothing is sent to n8n.
