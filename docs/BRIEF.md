# Portfolio Spec: Arsalan Sheikh, GTM Engineer

Status: planning complete, build not started. Put this file at `docs/BRIEF.md` in the portfolio repo and tell the agent to read it first.
Items marked DEFAULT are proposals to confirm. Items marked TODO need real content from Arsalan. Never invent facts.

---

## 1. What we are building

A custom, motion-led portfolio that proves Arsalan builds revenue systems. It is not a standard developer template.

**Core idea: Signal Flow.** One glowing signal travels down a vertical SVG spine as the visitor scrolls, and splits into two lanes:

- ACQUIRE (new business): finding and qualifying companies, then routing them into the CRM.
- RETAIN (existing business): spotting churn and expansion signals in current customers.

Each project is a module on its lane. Scrolling reads as a pipeline execution trace.

**Hero titles (DEFAULT):** GTM Engineer. Revenue Operations. CRM Automation.

### Pages and surfaces

| Surface | Route | Purpose |
|---|---|---|
| Opening + Signal Flow | `/` | Main story. Full-width Blueprint opening, then the two-lane pipeline with project modules and a Skip-to-projects link. |
| Command Summary / System Map | `/dashboard` | Interactive ~25-node SVG System Map (tools, projects, skills, trace-a-path, guided tour) with Hiring Manager / Engineer toggle. List view is default at 390px with a button to open the graph. |
| Production work | section on `/` | Sanitized case studies from company projects (template versions only; not a `/work` route for v1). |
| You Be the RevOps | section on `/` | Three short safeguard decision scenarios with explanations (no scores or leaderboards). |
| Lab | section on `/` | Resume automation project and other experiments. |
| Earlier work | `/archive` | Marketing and brand projects. Linked from About, not featured. |
| Ask agent | Cmd+K drawer in header | AI agent that answers questions about Arsalan, displays Worker-enforced remaining questions, and cites/lights up matching nodes. Built last. |

---

## 2. Visual language

One discipline across every surface. Do not mix styles.

- Canvas (DEFAULT): dark obsidian, about #0A0A0B, with a faint dot grid.
- Borders: 1px hairlines.
- Typography: one sans-serif plus one monospace, chosen deliberately (not default families). Monospace only for data, JSON and trace readouts.
- Accent (DEFAULT): one amber, about #FFB020, reserved for live signal movement and active states.
- No decorative gradients. No glow except on the signal line.
- Dark base, single bright accent and mono data labels are deliberate choices for this brief and override any "AI default" warnings in design skills.
- Numbered markers only where content is a true sequence (pipeline stages). No decorative eyebrow labels.

---

## 3. Tech stack (locked)

| Layer | Choice |
|---|---|
| Framework | Vite + React + TypeScript, scaffolded with `npm create cloudflare@latest -- portfolio --framework=react` |
| Styling | Tailwind CSS |
| Routing | React Router |
| Motion | GSAP with ScrollTrigger, SplitText, MorphSVG (all free) |
| Graphics | Custom 2D SVG. No Three.js. |
| Scroll | Native scrolling first. Lenis only as an optional last pass, disabled for reduced motion. |
| Small UI springs | Motion (Framer Motion) only if needed |
| Component packs | None by default. At most one or two React Bits pieces, restyled. |
| IDE | Google Antigravity IDE, with the `/browser` agent for visual checks |
| Source control | GitHub |
| Hosting | Cloudflare Workers Static Assets, deployed from GitHub |
| Domain | Custom domain bought at Cloudflare Registrar (arsalansheikh.com per project docs; confirm spelling and availability) |

Why not other options: Base44, Replit, Lovable and Bolt lock the design inside a prompt-to-app builder. Next.js adds server complexity this site does not need. Astro adds hydration friction for shared interactive state. Three.js adds weight and gimmick risk.

---

## 4. Animation and interaction plan

One memorable moment, everything else quiet.

1. **Blueprint opening (under 4 seconds, skippable).** SplitText headline, then MorphSVG turns scattered dots across a full-width canvas into an ordered funnel. Pure geometry, no glow, same canvas and grid as the rest of the site. The funnel ends as the first node of the spine. Static version for `prefers-reduced-motion`.
2. **Signal Flow spine.** ScrollTrigger draws the line (stroke-dashoffset) and moves the amber signal packet (MotionPathPlugin) as the user scrolls across 4 stages (Source, Enrich and Score, Route and Automate, Output), splitting into ACQUIRE and RETAIN lanes. Total scroll budget is about 5 to 6 viewports, **pinning one scene per stage on desktop only** (unpinned on mobile), with a visible **Skip to projects** link.
3. **Run trace readout (idea from reference research).** A small corner HUD counts the pipeline run, for example "RUN 00:07, STAGE 02", tied to scroll position. Mono type.
4. **Project modules.** Expand on click to a flow diagram showing inputs, scoring or rules, validation, outputs and error handling, plus a visible "Launch live app" button that opens in a new tab.
5. **Playable layer (`docs/INTERACTION-PLAN.md`, v1 budget: 4 playables).** Playables live inside expandable project modules and `/dashboard` (never inside scroll-scrubbed pinned scenes, because drag and scrub conflict), make no network calls, lazy-load below the fold (~30 KB extra JS target each, real gzip sizes reported from `vite build`), and provide keyboard and `prefers-reduced-motion` alternatives:
   - **Run a Lead (Qualifier expandable module):** Pick or drag a sample company card through documented rules (free emails blocked; only 2/2 counts as a fit; exact threshold value goes to human review; missing fields give `"Needs more info"`; AI summary never changes the score; marked `Imported` only if the CRM accepted it — no HTTP-code claims). Draggable threshold + range input flips outcomes live (`Matched`, `Needs human review`, `Needs more info`, `Not a fit`). Numeric thresholds come from `docs/QUALIFIER-RULES.md` (clearly named constants in one config file until it exists). Caption: `"Illustrative scoring on estimated sample data, not an assessment."`
   - **Find the Leak (Adoption Engine expandable module):** 5-step lifecycle strip (`onboard`, `activate`, `engage`, `expand`, `renew`) where visitor taps a usage drop + Rules vs. AI toggle showing rule verdict, AI second opinion, validator, and human disagreement queue (synthetic data, unofficial prototype).
   - **System Map (`/dashboard`):** Interactive ~25-node SVG force layout (tools, projects, skills) with drag, click details, "Trace a path", guided tour, and off-screen pause. **List view is the default at 390px with a button to open the graph.**
   - **You Be the RevOps (`/`):** Three short judgment scenarios (threshold tie, free-email signup, AI/rule disagreement) with explanations and no scores or leaderboards.
6. **Dashboard transitions.** Snappy GSAP Flip layout changes between Hiring Manager and Engineer views, drawer slide-overs under 250ms.
7. **Cmd+K agent drawer.** Slide-over that keeps the pipeline visible. When the agent cites a project, the matching node lights up on Signal Flow and `/dashboard` System Map.

**Motion rules:**
- Animate only transform and opacity. Never width, height or padding.
- Ease-out for entrances. UI transitions under about 300ms.
- No fade-and-slide-up on every section, no hover animations on every card.
- Respect `prefers-reduced-motion`. Test at 390px width and on a real phone.

---

## 5. Agent skills

Skills are folders containing a `SKILL.md`. Install into the project at `.agents/skills/<name>/` and read each file before trusting it. Keep only 2 to 3 active at a time.

| Skill | When | Notes |
|---|---|---|
| frontend-design (Anthropic) | Build | Art direction. Plan the design, review it against the brief, then code. |
| animate and review-animations (Emil Kowalski) | Build | Motion craft and animation review. |
| web-design-guidelines (Vercel) | Pre-ship audit | Accessibility, UX and performance checks. |
| impeccable | Polish phase only | Swap in after the first build for critique, audit, polish. Runs a launcher script; read it first. Do not run alongside frontend-design. |
| UI-UX-Pro-max | Optional reference | Palette and font pairing lookup only. Needs its scripts and data. |
| Brag-slim video | Later, optional | Could make project demo clips. Test outside the main repo first. |
| Landing-Page-Design | Do not use | Conversion-page rules (fixed fonts, no italics, flat backgrounds, FAQ, mandatory tagline) conflict with this creative direction. Copy its ship checklist instead (see section 9). |
| Figma-Designer | Do not use | Needs the Figma MCP; we are not designing in Figma. |
| productdesigner | Do not use | Usability-test scoring, not relevant. |

---

## 6. Content: projects

All results must be truthful and labelled. Never claim time saved. Numbers marked TODO come from the project owner.

### ACQUIRE lane

**GTM Lead Qualifier (live).** Scores companies against published criteria across Outbound, ABM and RevOps service lines; only 2/2 counts as a fit. Matches go to HubSpot with a Slack alert.
- Stack: n8n in Docker on an Oracle VM behind a Cloudflare Tunnel, Clay, Google Sheets, HubSpot, Slack, Groq, static HTML on Cloudflare.
- Safeguards: free emails blocked, values exactly on a threshold go to human review, missing fields give "Needs more info", LLM failures / AI summary never change the score, a row is marked Imported only if HubSpot accepted it (no HTTP-code claims).
- Rules & caption: numeric thresholds come from `docs/QUALIFIER-RULES.md` (clearly named constants in one config file until added). Playable displays: `"Illustrative scoring on estimated sample data, not an assessment."`
- Demo: https://qualifier.arsalansheikh.com (opens in a new tab). Demo mode scores in the browser and never calls n8n.
- Honest metrics: 14-node qualifier, 3 workflows, 9 test cases, Clay batch of about 100 companies.
- Known gaps (fix later): webhook open with no rate limit (accepted), CORS unconfirmed, sample data uses real company names with AI-estimated numbers (kept, labelled as estimates), duplicate Clay write issue.

**Outbound Engine (in progress).** Outbound system for a company. Placeholder module "In progress". TODO: one-line description and how much can be shown publicly.

### RETAIN lane

**Adoption and Expansion Engine (live).** Unofficial prototype that picks the next best action per customer account from usage data. A rule engine scores health, an AI second opinion is checked by a validator (valid JSON, known action, only numbers present in the data, up to two retries), and disagreements go to a person.
- Stack: Python, Streamlit, SQLite, n8n, Groq, Docker on an Oracle VM, Cloudflare Tunnel.
- Demo: https://adoption.arsalansheikh.com (public, read-only, synthetic data). Full version sits behind a login and is not shown to recruiters.
- Footer states it is an unofficial prototype. Results labelled simulated. TODO: take numbers from the app's Eval tab.

### Other sections

- **Lab:** Resume automation with a dashboard (finding and ranking jobs, then creating the CV). Same find, rank, generate logic applied to job search.
- **Production work (sanitized):** Account Assignment Automation, BoB Hub (centralized book-of-business and process architecture), Large-Scale Audit Automation. Template versions only: invented data, a flow diagram, what Arsalan owned. No employer names, numbers or screenshots. Check employer policy before publishing.
- **Earlier work (archive page):** Google NMI Program, IMIS Alumni Event, Branding and Design, Brand Audit.

---

## 7. AI agent (build last)

- Cmd+K slide-over drawer plus a visible "Ask" button in the header. Full-screen on mobile.
- Starter actions: paste a job description for a role-fit audit (cites which project proves each requirement); inspect a project's architecture; a 30-second brief with links to sections. Starter chips and a plain disclaimer that answers come from a public-only knowledge file and may be incomplete.
- Answers only from a public-only knowledge file (about 2,000 to 2,500 tokens of markdown or JSON). No vector database. Says "not covered" when the answer is not in the file.
- Architecture: React calls a Cloudflare Worker (`/api/agent`) that holds the model key as a secret. Never call a model from browser code.
- Guardrails: Cloudflare Turnstile, Worker-enforced per-visitor rate limit and remaining question count (browser only displays the count returned by the Worker, e.g., `"5 questions left this session"`), last 4 to 6 turns only, strict system prompt, cap job-description length (about 1,500 tokens), assume everything in context can be extracted.
- Node highlighting: cited projects highlight matching nodes on Signal Flow and the `/dashboard` System Map.
- Model: Workers AI first (free, 10,000 Neurons per day, fails rather than bills when exhausted). Swap-in options: Groq free tier or OpenRouter. Skip Grok (paid per token). Keep the provider behind one function so it is a config change. Show a friendly "daily limit reached" message.

---

## 8. Hosting and infrastructure

- **Portfolio:** GitHub repo, Cloudflare Workers Static Assets, custom domain, free. Add `www` as a redirect.
- **Projects:** separate subdomains, separate repos, never in the portfolio repo (`qualifier.`, `adoption.`, later `outbound.`).
- **Backend:** one Oracle Always Free VM running Docker, a single shared n8n instance, and Cloudflare Tunnel. Editor stays behind Cloudflare Access.
- **Risks to monitor:** Oracle may reclaim idle free VMs; cloudflared must start on boot; Groq and Clay free quotas. Add a free uptime monitor. Every project card keeps screenshots and a short video as a fallback if the live link is down.
- **Per-file limit:** 25 MB on Cloudflare static hosting. Compress video (WebM or MP4), use WebP or AVIF, GLB only if 3D is ever added. Larger media goes to external storage.
- **Cost:** hosting free. Domain about 10 to 11 euros per year.

---

## 9. Quality and ship checklist

- Loads fast on a mid-range phone; first screen states the role clearly in about 10 seconds.
- No horizontal overflow at 390px; primary action visible on the first screen.
- Keyboard focus visible, `prefers-reduced-motion` respected, contrast checked.
- Custom 404, favicon, title and meta description, social share image, alt text on meaningful images, semantic HTML, skip-to-content link, and Skip-to-projects link for Signal Flow.
- Real copy, no placeholder text, no invented metrics, no filler phrases, no HTTP-code claims, and no visible `TODO` text in production (hide unfinished playables).
- Total Signal Flow scroll budget ~5 to 6 viewports; pin one scene per stage on desktop only; list view default at 390px for System Map with button to open graph.
- Lazy-load playables below the fold (~30 KB extra JS target each) and report real gzip sizes from `vite build`.
- Each project button opens in a new tab; embedding only if the demo allows framing (check headers; add `www` to frame-ancestors if needed).
- Run Lighthouse and the Vercel audit skill before launch.

---

## 10. Build order

1. Install Antigravity IDE, Node.js LTS, Git. Create the GitHub repo.
2. Scaffold with the Cloudflare React template, push to GitHub.
3. Install skills into `.agents/skills/`, confirm the agent lists them.
4. Deploy an empty site to Cloudflare Workers, connect GitHub, attach the domain.
5. Prompt 1: agent reads this file and proposes a plan (no code).
6. Prompt 2: foundation (Tailwind, Router, GSAP, tokens, header, empty pages).
7. Prompt 3: Blueprint opening.
8. Prompt 4: Signal Flow spine and project modules.
9. `/dashboard`, then Production work, Lab and Archive.
10. Agent drawer and Worker, last.
11. Polish with impeccable, audit with web-design-guidelines, then launch.

One section per prompt. Commit and push after every good result.

---

## 11. Open items

- Confirm dark base and amber accent (or change).
- Confirm exact domain spelling and availability.
- Outbound Engine description and what is safe to show.
- Screenshots (3 per project) and a short clip under 25 MB for each live project.
- Adoption Engine results from the Eval tab.
- Second reference site (walaghazouani.com) was not analysed; share notes or screenshots.
- Verify: whether the IDE reads skills from `.agents/skills/`, Oracle idle-reclaim behaviour, current Cloudflare and Groq free limits.
