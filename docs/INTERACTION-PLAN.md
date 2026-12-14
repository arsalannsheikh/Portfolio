# Interaction Plan: the playable layer

Add to docs/ next to BRIEF.md and STORYBOARD.md. This file describes CONCEPTS inspired by two reference sites. Never copy their text, images, videos, fonts, code, colours or layouts.

## Principle
The portfolio is a pipeline you can operate. Visitors do not just watch the signal; they push things through it. Every playable runs in the browser on sample data, makes no network calls, and has a keyboard and reduced-motion alternative.

## Where it lives
Playables sit inside the expandable project modules and the /dashboard System Map, not inside scroll-scrubbed pinned scenes (drag and scrub conflict). Budget for v1: four playables.

## v1 playables

### 1. Run a Lead (ACQUIRE, GTM Lead Qualifier)
- Visitor picks a company from the sample list (or drags a lead card onto the intake node).
- The card travels the real path: validation, scoring across Outbound, ABM, RevOps, verdict, import to CRM, alert.
- A draggable threshold changes outcomes live; leads flip between Matched, Needs human review, Needs more info, Not a fit.
- Rules must mirror the real project: free emails blocked; only 2/2 counts as a fit; a value exactly on a threshold goes to human review; missing fields give "Needs more info"; AI summary never changes the score; marked Imported only if the CRM accepted it.
- Keyboard: range input for the threshold, buttons for each step.
- Data: the Qualifier's own sample data, labelled as estimates. TODO: copy the exact scoring rules from the project repo so the playable matches.

### 2. Find the Leak (RETAIN, Adoption and Expansion Engine)
- A customer lifecycle strip (onboard, activate, engage, expand, renew). One account's usage line drops; the visitor taps the point where it leaks.
- The engine then shows: rule engine verdict, AI second opinion, validator (valid JSON, known action, only numbers present in the data, up to two retries), disagreement sent to a human.
- A Rules vs AI toggle shows where they disagree.
- Synthetic data only; unofficial prototype label. TODO: real numbers from the app's Eval tab.

### 3. System Map (/dashboard, replaces the plain summary)
- Interactive node graph: tools (n8n, Clay, HubSpot, Slack, Groq, Streamlit, SQLite, Docker, Cloudflare), projects, and skills, with cross-links.
- Drag nodes, click a node for details, "Trace a path" from one node to another, optional guided tour. Hiring Manager / Engineer view toggle.
- About 25 nodes max, SVG with a small force layout. Pause the simulation when off screen. List view fallback for mobile and screen readers.
- The Cmd+K agent highlights the nodes it cites.

### 4. You Be the RevOps (three scenarios)
- Three short decision scenarios with an explanation after each, built from real safeguards: a lead exactly on the threshold, a free-email signup, an AI answer that disagrees with the rules.
- Shows judgment, not just tooling. No scores or leaderboards.

## v2 candidates (only if v1 ships and performs well)
- Messy to tidy: records scattered across a canvas; scrolling (or a button) auto-assigns them to accounts by rules. Ties to Account Assignment Automation and BoB Hub; use invented data.
- Before and after: a manual workflow versus the automated pipeline, play or drag to compare. Qualitative only; do not claim time saved.
- "Walkthrough on request" lock cards for sanitized company projects.

## The agent as a playable
Visible message counter ("5 questions left this session"), starter chips, a plain disclaimer that answers come from a public-only knowledge file and may be incomplete, and node highlighting when it cites a project.

## Rules for every playable
- No network calls; sample data only; labelled as simulated or estimated.
- Pointer and touch drag with a keyboard equivalent. Use touch-action so horizontal drags do not fight page scroll.
- Respect prefers-reduced-motion with a static or step-through version.
- Animate transform, opacity and SVG paths only; no setState per animation frame; pause off-screen work.
- Each playable under about 30 KB of extra JS where possible; lazy-load below the fold.
- Visual language stays as in BRIEF.md (dark canvas, one amber accent). Take the tactile feel (press states, springy drags), not the look of the references.
- No visible TODO text in production; hide unfinished playables.

## Things we are NOT doing
- Not copying either reference site, its copy, assets, videos or fonts.
- Not adding autoplay videos or a 30-section page. Keep the page short.
- Not claiming metrics we cannot back up.
