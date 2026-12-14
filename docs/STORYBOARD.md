# Signal Flow Storyboard (`docs/STORYBOARD.md`)

Status: Updated with Interaction Plan (`docs/INTERACTION-PLAN.md`) and approved build rules. No app code written for Step 3 yet.
Grounded in [docs/BRIEF.md](file:///c:/Dev/portfolio/docs/BRIEF.md) and [docs/INTERACTION-PLAN.md](file:///c:/Dev/portfolio/docs/INTERACTION-PLAN.md), built around the `animate`, `choreograph`, and `gestures` motion rules.

---

## 1. Core Concept & Visual Thesis

The **signal** is the protagonist, not a margin ornament.

From the final node of the Blueprint opening (`NODE 00`), a single `#FFB020` amber signal packet enters a continuous 2D SVG spine driven by scroll (`ScrollTrigger` with `scrub` + `MotionPathPlugin` + `stroke-dashoffset` line draw). Immediately below `NODE 00`, the spine forks into two parallel revenue lanes:

- **ACQUIRE** (left lane): finding, qualifying, and routing new companies into CRM.
- **RETAIN** (right lane): scoring customer usage, validating AI second opinions, and catching churn/expansion signals.

Scrolling down `#signal-flow` executes a **4-stage pipeline trace** across both lanes simultaneously within a **total scroll budget of about 5 to 6 viewports**, pinning **one scene per stage on desktop only**:

1. **Stage 01 — Source**
2. **Stage 02 — Enrich and Score**
3. **Stage 03 — Route and Automate**
4. **Stage 04 — Output**

Every stage keeps the signal path center-stage, includes a visible **Skip to projects** link, renders visual pipeline proof from the real projects (**GTM Lead Qualifier**, **Outbound Engine [hidden/gated if unfinished in production]**, and **Adoption and Expansion Engine**), updates the mono corner **Run-Trace HUD**, and preserves a visible **Launch live app** button (new tab) on each live/prototype project.

**Playable layer boundary (`docs/INTERACTION-PLAN.md`):** Visitors do not just watch the signal; they can operate the pipeline. Interactive playables (**Run a Lead** and **Find the Leak**) live inside the **expandable project modules** (and `/dashboard` for **System Map**, plus `/` for **You Be the RevOps**), **not** inside scroll-scrubbed pinned scenes where drag and scroll-scrub conflict. Unfinished playables and raw `TODO` text are never rendered visibly in production.

---

## 2. Proposal: Full-Width Blueprint Opening Flowing Into Signal Flow

Currently in Step 2 ([src/components/BlueprintOpening.tsx](file:///c:/Dev/portfolio/src/components/BlueprintOpening.tsx)), the MorphSVG funnel sits inside a `lg:col-span-5` bordered box to the right of the headline. That isolates the funnel as a side illustration instead of the source of the spine.

### Proposed Upgrade (Desktop `1440px` & Mobile `390px`)

1. **Remove the inner box (`border border-hairline`) around the Blueprint SVG.** Let the MorphSVG dots and funnel sit directly on the shared `#0A0A0B` + `24px` dot-grid canvas so there is no card boundary between the opening and the pipeline.
2. **Full-width two-band hero composition:**
   - **Upper band (0–340px):** Top `BLUEPRINT TRACE` bar with `Skip` button, followed by the full-measure `SplitText` headline (`GTM Engineer. Revenue Operations. CRM Automation.`), 1-line role summary, and primary CTAs (`Inspect Signal Flow`, `Command Summary`) left-aligned on the top grid.
   - **Lower hero field (full `1160px` width on desktop, full `358px` inner width on `390px`):** A wide, low-profile MorphSVG canvas (`viewBox="0 0 1160 220"` desktop / dedicated mobile aspect ratio) where **12 scattered dots across the entire width** pull inward and morph into a wide symmetrical funnel converging straight onto `(580, 204)` — dead center at the bottom edge of the hero.
3. **Seamless `NODE 00` handoff:**
   - `NODE 00` sits directly on the bottom hairline seam between `<BlueprintOpening />` and `#signal-flow` at exact `x = 50%`.
   - When the Blueprint timeline finishes (~1.7s, or immediately on `Skip`), the funnel locks and pulses `NODE 00` once. The first scroll pixel pushes the amber packet out of `NODE 00` straight down the spine into Stage 00/01.

```text
+-------------------------------------------------------------------+
| BLUEPRINT TRACE                                            [Skip] |
+-------------------------------------------------------------------+
| GTM Engineer.                                                     |
| Revenue Operations.                                               |
| CRM Automation.                                                   |
| [Inspect Signal Flow]  [Command Summary]                          |
|                                                                   |
|   •         •             •       •            •         •        |
|       \____________   3-TIER FULL-WIDTH FUNNEL   ____________/    |
|                    \____________________________/                 |
|                                  |                                |
+---------------------------------(O) NODE 00 ----------------------+
                                   |   <- Scroll starts here
                                  / \
                      ACQUIRE    /   \    RETAIN
```

**First-screen budget check:**
- **1440×900:** Header (`~53px`) + headline & CTAs (`~310px`) + full-width funnel (`~220px`) = `~583px`, leaving `~300px` of the Signal Flow fork visible above the fold.
- **390×844:** Header (`~84px`) + headline (`32px`) & CTAs (`~290px`) + compact full-width funnel (`~170px`) = `~544px`. Role, primary CTA, and `NODE 00` all appear on the first screen with zero horizontal overflow.

---

## 3. Global Spine, Scroll Architecture & HUD Rules

### Pinning Model: One Pinned Scene Per Stage (Desktop Only, 5–6 Viewports Total)
- Instead of pinning one giant 500vh wrapper (which breaks deep-linking and makes mobile touch scrolling fragile), `#signal-flow` is divided into **4 stage scenes** (`Stage 01`..`Stage 04`), preceded by a short unpinned **Lane Split header** (`0%–10%`) and a visible **Skip to projects** link at the top of `#signal-flow` (jumping directly to `#projects-output` / `#production-work`).
- **Desktop only (`>= 1024px`):** Each stage scene wraps a `100svh` (desktop `min-h-[680px]`) viewport frame pinned by its own `ScrollTrigger`:
  - `pin: true`, `scrub: 0.6`, `anticipatePin: 1`, `invalidateOnRefresh: true`.
  - Scroll distance per stage stays compact (`start: 'top top'`, `end: '+=110%'` to `'+=125%'`), keeping the **entire Signal Flow scroll budget to about 5 to 6 viewports** (`~0.4` fork + `~1.15` Stage 01 + `~1.25` Stage 02 + `~1.15` Stage 03 + `~1.15` Stage 04 ≈ `5.1` viewports).
- **Mobile (`390px` / `< 1024px`):** **No pinning (`pin: false`).** Scenes flow naturally in vertical document order with unpinned scrubbed rail progress so touch scrolling never sticks or traps the visitor.
- Inside each stage, a shared **dual-lane SVG backbone** runs vertically down the left (`ACQUIRE`, `x = 28%`) and right (`RETAIN`, `x = 72%`) rails—or center spine splitting outward in the Split intro—so the signal visibly advances continuously from one stage's exit port (`y = 100%`) into the next stage's entry port (`y = 0%`).
- **Playable separation & bundle budget:** Interactive drag/toggle playables (**Run a Lead**, **Find the Leak**) open inside the **expandable project modules** (paused/outside the scroll pin) so pointer drags never fight `ScrollTrigger` scrubbing. Playables below the fold lazy-load (`React.lazy`), target `~30 KB` extra JS each, and have their real gzip sizes reported from `vite build`.

### Dual-Signal Continuity
- Entering `#signal-flow` at `NODE 00`, the single amber packet reaches the **Y-fork** (`0%–10%`) and **bifurcates into two synchronized amber packets**:
  - **Packet A** travels down the **ACQUIRE** lane rail.
  - **Packet R** travels down the **RETAIN** lane rail.
- Both packets share the exact same `ScrollTrigger` progress inside each stage (using `MotionPathPlugin` along each lane's `<path>` + `stroke-dashoffset` drawing the `#FFB020` active trace behind each packet over the `#232329` muted base rail).
- **No decorative glow:** Only the active signal path stroke (`stroke="#FFB020"`) and the traveling signal packet (`r=4.5` core + subtle `opacity: 0.28` `r=10` halo ring, no CSS `blur`/`box-shadow` filters) carry color.

### Corner Run-Trace HUD
- Fixed/sticky in the bottom-right on desktop (`right-6 bottom-6`) and docked compactly below the top header on `390px` mobile (`pointer-events-none` except an optional stage-jump chip if desired, never blocking content).
- Mono `JetBrains Mono Variable`, `tabular-nums`, `1px` `#232329` hairline frame on `#111114`.
- Format follows [docs/BRIEF.md](file:///c:/Dev/portfolio/docs/BRIEF.md) §4.3:
  `RUN 00:07, STAGE 02` + concise stage readout (`SOURCE` / `ENRICH & SCORE` / `ROUTE & AUTOMATE` / `OUTPUT`).
- Updated via DOM `textContent` / stepped stage state only on stage/second boundaries (zero React re-renders per scroll frame).

---

## 4. Frame-by-Frame Storyboard (Desktop `1440px` & Mobile `390px`)

### Entry Transition: `NODE 00` → Lane Fork (`0% – 10%` of Signal Flow)

- **Pinning:** Unpinned lead-in bridge (`~280px` tall on desktop, `~180px` on mobile) directly below `NODE 00`, scrubbing into Stage 01.
- **What moves:**
  - Single amber packet exits `NODE 00` vertically along the stem (`y: 0 -> 72`), then splits cleanly at the Y-junction into `Packet A` (angling left to `ACQUIRE` rail) and `Packet R` (angling right to `RETAIN` rail).
  - `stroke-dashoffset` reveals the `#FFB020` fork lines from `0%` to `100%` behind both packets.
- **What lights up:**
  - `01 ACQUIRE` and `02 RETAIN` lane header pills transition from `#232329` border to `#FFB020` border/text (`opacity` + `border-color`, `180ms`).
- **HUD readout:** `RUN 00:01, STAGE 00` — `FORK ACQUIRE / RETAIN`
- **390px Mobile:** Y-fork collapses to a tight left-aligned spine (`x = 20px`) splitting into two tagged lane rails (`ACQ` / `RET`) or stacked lane selector pills, keeping zero horizontal overflow.

---

### Stage 01 — `SOURCE` (`10% – 32%`)

**Purpose:** Show how raw external inputs enter both lanes with strict upstream hygiene before any enrichment or LLM call runs.

- **Pin:** `Stage 01` scene pinned at `top top` for `+=110%` scroll travel.
- **Scroll Sub-Beats:**
  - **10% – 18% (Arrival & Gate Check):**
    - `Packet A` and `Packet R` travel down the Stage 01 SVG rails (`MotionPathPlugin`, `stroke-dashoffset` drawing behind them).
    - Intake gate nodes pulse once (`scale: 0.94 -> 1`, `opacity: 0 -> 1`).
  - **18% – 27% (Project Appearances & Micro-Animations):**
    - **ACQUIRE Lane — `GTM Lead Qualifier` (Input Hygiene Card):**
      - Appears on the left lane (`opacity: 0 -> 1`, `y: 12 -> 0`, `ease: power3.out`).
      - **Visible `Launch live app` button** (`https://qualifier.arsalansheikh.com`, `target="_blank"`).
      - **Sample Batch Animation:** A compact 3-row sample intake batch (explicitly labelled `Sample data: real names, AI-estimated numbers`) steps past an upstream filter gate:
        - Row 1 (`ops@gmail.com` — free email): hits the `FREE EMAIL BLOCK` gate and shifts horizontally (`translateX`) into a `BLOCKED` badge (`opacity: 0.45`).
        - Row 2 (`revops@acme-saas.example` — corporate domain, batch `~100` Clay input): passes the gate with a crisp `#FFB020` `ACCEPTED` tick and feeds `Packet A`.
    - **ACQUIRE Lane — `Outbound Engine` (Gated Placeholder Node):**
      - Compact hairline node marked `In progress` (no invented metrics, no fabricated live link, and **no visible `TODO` text in production** — details remain gated until public scope is confirmed).
    - **RETAIN Lane — `Adoption and Expansion Engine` (Usage Telemetry Card):**
      - Appears on the right lane (`opacity: 0 -> 1`, `y: 12 -> 0`).
      - **Visible `Launch live app` button** (`https://adoption.arsalansheikh.com`, `target="_blank"`) + `Unofficial prototype · Synthetic data` label.
      - **Telemetry Stream Animation:** 3 synthetic usage metrics (`DAU/MAU`, `Feature depth`, `Seat utilization`) slide in (`translateX`, `opacity`) as structured SQLite/Streamlit input rows feeding `Packet R`.
  - **27% – 32% (Stage Exit):**
    - Verified payload markers lock onto `Packet A` and `Packet R` as both packets reach Stage 01's bottom exit ports (`y = 100%`).
- **What lights up:** `01 SOURCE` stage marker on the spine, `FREE EMAIL BLOCK` gate badge (ACQUIRE), and `SYNTHETIC TELEMETRY` badge (RETAIN).
- **HUD readout:**
  - `10%–20%`: `RUN 00:02, STAGE 01` — `SOURCE INGEST`
  - `20%–32%`: `RUN 00:03, STAGE 01` — `HYGIENE PASS`
- **390px Mobile:**
  - Left-gutter vertical rail (`20px` wide) tracks scroll progress down Stage 01 (unpinned on mobile).
  - Cards stack cleanly (`GTM Lead Qualifier` intake card above `Adoption and Expansion Engine` telemetry card; `Outbound Engine` shown as a compact `In progress` strip with no visible `TODO` text in production).
  - Unpinned scrub on `390px` keeps all content flowing smoothly with zero horizontal overflow and keeps `Launch live app` buttons thumb-reachable.

---

### Stage 02 — `ENRICH AND SCORE` (`32% – 60%`)

**Purpose:** Highlight deterministic scoring + strict AI guardrails inside the scrubbed trace, and anchor the triggers that open each project's expandable playable (**Run a Lead** and **Find the Leak**) outside the pin.

- **Pin:** `Stage 02` scene pinned on desktop only at `top top` for `+=125%` scroll travel (`unpinned` on `390px` mobile).
- **Scroll Sub-Beats:**
  - **32% – 40% (Signal Entry into Scoring Engines):**
    - `Packet A` enters the **14-Node Qualifier** decision diamond on the ACQUIRE rail; `Packet R` enters the **Rule Engine + AI Validator** branch on the RETAIN rail (`MotionPathPlugin` + `stroke-dashoffset`).
  - **40% – 54% (Scrubbed Project Scoring Animations + Expandable Playable Modules):**
    - **ACQUIRE Lane — `GTM Lead Qualifier` (3-Criteria Trace + Expandable Playable 1: `Run a Lead`):**
      - **Visible `Launch live app` button** (`https://qualifier.arsalansheikh.com`).
      - **Scrubbed Scoring Animation (inside Stage 02):** A sample company card (`Sample · AI-estimated`) evaluates sequentially against the **3 service-line criteria** (**Outbound**, **ABM**, **RevOps**):
        - Each criterion meter bar fills via `scaleX` (`transform-origin: left`, composite-only — NEVER animating `width`!).
        - Criteria results resolve cleanly: **2/2 fit** lights up `#FFB020` `Matched -> CRM`; `1/2` fades to `Not a fit`; a value **exactly on a threshold** routes onto a side spur labelled `Needs human review`; missing inputs route to `Needs more info`.
        - A compact guardrail badge confirms: `AI summary never changes the score`.
      - **Expandable Module Playable 1 — `Run a Lead` (lazy-loaded, operates outside the pinned scrub):**
        - Visitor picks a company from the sample list or drags a lead card onto the intake node (`touch-action` safe + keyboard step buttons).
        - Runs the card live through the real documented Qualifier rules in the browser (no network calls): free emails blocked; only `2/2` counts as a fit; a value **exactly on a threshold** goes to human review; missing fields give `"Needs more info"`; AI summary never changes the score; marked `Imported` only if the CRM accepted it (no HTTP-code claims).
        - A draggable threshold slider (with keyboard `<input type="range">` equivalent) flips leads live between `Matched`, `Needs human review`, `Needs more info`, and `Not a fit`.
        - Numeric thresholds come from `docs/QUALIFIER-RULES.md` (to be added); until it exists, clearly named constants live in one config file (`src/data/qualifierRules.ts`).
        - Displays required caption: `"Illustrative scoring on estimated sample data, not an assessment."`
    - **RETAIN Lane — `Adoption and Expansion Engine` (Rules → AI Check → Review Queue + Expandable Playable 2: `Find the Leak`):**
      - **Visible `Launch live app` button** (`https://adoption.arsalansheikh.com`).
      - **Scrubbed Pipeline Animation (inside Stage 02):** A synthetic customer account card (`acct_syn_014`) moves horizontally across 3 SVG-linked stations (`translateX` + node highlight):
        1. **Rule Engine:** Scores deterministic health (`Healthy` / `Watch` / `At Risk`).
        2. **AI Second Opinion + Validator:** Groq output passes 3 schema checks (`Valid JSON`, `Known action`, `Only numbers present in data`, `<= 2 retries`).
        3. **Disagreement Router:** When Rule Engine (`Watch`) and AI Second Opinion (`Expansion Ready`) disagree, the account packet branches visibly into the `#FFB020` **Human Review Queue** node.
      - **Expandable Module Playable 2 — `Find the Leak` (lazy-loaded, operates outside the pinned scrub):**
        - Renders a 5-stage customer lifecycle strip (`onboard`, `activate`, `engage`, `expand`, `renew`) where one synthetic account's usage line drops; visitor taps or selects with keyboard where it leaks.
        - Shows Rule Engine verdict, AI second opinion, strict validator trace, and a **Rules vs. AI** toggle highlighting disagreements sent to a human.
        - Synthetic data only; `Unofficial prototype` label; omits unfinished Eval-tab numbers cleanly in production (no visible `TODO` text).
  - **54% – 60% (Stage Exit):**
    - Scored verdicts lock onto `Packet A` (`2/2 Fit`) and `Packet R` (`Validated Action`), traveling to the Stage 02 exit ports.
- **What lights up:** `02 ENRICH & SCORE` spine node, the active `2/2` criterion indicator, the JSON validator checkmarks, and the `Needs human review` / `Human Review Queue` branch on boundary values or disagreements.
- **HUD readout:**
  - `32%–45%`: `RUN 00:05, STAGE 02` — `SCORING 3 CRITERIA`
  - `45%–60%`: `RUN 00:07, STAGE 02` — `VALIDATOR & THRESHOLD`
- **390px Mobile:**
  - Unpinned stacked lane cards anchored to the `20px` left rail.
  - Opening `Run a Lead` or `Find the Leak` expands inline cleanly; sliders and drag targets use `44px` touch targets, keyboard `<input type="range">` / buttons, and `touch-action: pan-y` so horizontal drags never fight vertical page scroll.

---

### Stage 03 — `ROUTE AND AUTOMATE` (`60% – 82%`)

**Purpose:** Prove production reliability: idempotency, error handling, retry caps, and human-in-the-loop routing.

- **Pin:** `Stage 03` scene pinned on desktop only at `top top` for `+=115%` scroll travel (`unpinned` on `390px` mobile).
- **Scroll Sub-Beats:**
  - **60% – 68% (Routing Branch Draw):**
    - `Packet A` and `Packet R` follow forked sub-paths (`MotionPathPlugin`) inside Stage 03 representing orchestration across `n8n` (Docker on Oracle VM behind Cloudflare Tunnel).
  - **68% – 77% (Safeguard & Error-Handling Animations):**
    - **ACQUIRE Lane — `GTM Lead Qualifier` (HubSpot + Slack Commit Gate):**
      - **Visible `Launch live app` button** (`https://qualifier.arsalansheikh.com`).
      - **Idempotency Animation:** Packet attempts CRM write -> `CRM Accepted` confirmation chip illuminates (`opacity` + `scale(0.95 -> 1)`) -> ONLY after HubSpot accepts does the Google Sheet status tag flip from `PENDING` to `IMPORTED` and trigger the Slack alert node (no HTTP status code claims).
      - Honest gap footnote remains transparent (`Known gaps: open demo webhook, Clay duplicate write fix queued`).
    - **RETAIN Lane — `Adoption and Expansion Engine` (Retry Cap & Queue Routing):**
      - **Visible `Launch live app` button** (`https://adoption.arsalansheikh.com`).
      - **Retry Gate Animation:** Shows the bounded retry loop (`Attempt 1 -> Attempt 2 -> Max 2 retries`) beside the `Disagreement -> Person` escalation path, proving no runaway AI loops or unvalidated writes reach operators.
  - **77% – 82% (Stage Exit):**
    - Downstream action chips settle (`HubSpot + Slack` / `Next Best Action + Review`) and packets reach Stage 03 exit ports.
- **What lights up:** `03 ROUTE & AUTOMATE` marker, `IMPORTED` commit gate (`#FFB020`), and `RETRY <= 2` / `HUMAN QUEUE` indicators.
- **HUD readout:**
  - `60%–72%`: `RUN 00:08, STAGE 03` — `HUBSPOT COMMIT GATE`
  - `72%–82%`: `RUN 00:09, STAGE 03` — `SAFEGUARDS VERIFIED`
- **390px Mobile:**
  - Compact vertical step-list inside each lane card (`API Write` -> `Accepted` -> `Marked Imported` / `Retry <= 2` -> `Person Review`) synced to the left-rail packet, keeping all text legible at `13px–14px` with zero horizontal clipping.

---

### Stage 04 — `OUTPUT` (`82% – 100%`)

**Purpose:** Resolve the dual-lane run into verified, honest system outputs and transition cleanly into **Production Work**, **Lab**, and **Command Summary**.

- **Pin:** `Stage 04` scene pinned on desktop only at `top top` for `+=115%` scroll travel (`unpinned` on `390px` mobile).
- **Scroll Sub-Beats:**
  - **82% – 90% (Convergence & Summary Lock):**
    - `Packet A` (ACQUIRE) and `Packet R` (RETAIN) travel down the final converging rails back toward a shared terminal node (`NODE 04 / PIPELINE COMPLETE`) at `x = 50%`.
    - `stroke-dashoffset` finishes drawing both lane lines into the terminal node.
  - **90% – 100% (Verified Output Readout & Next Actions):**
    - **ACQUIRE Output Card (`GTM Lead Qualifier`):** Displays honest, verified metrics (`14-node qualifier`, `3 workflows`, `9 test cases`, `~100 companies Clay batch` — never claiming time saved), media fallback when available, and visible **Launch live app** button.
    - **ACQUIRE Placeholder (`Outbound Engine`):** Marked `In progress` (unfinished items hidden/omitted cleanly without visible `TODO` text in production).
    - **RETAIN Output Card (`Adoption and Expansion Engine`):** Displays `Simulated / Synthetic data` badge, `Unofficial prototype` disclaimer, verified metrics when supplied (no visible `TODO` text in production), and visible **Launch live app** button.
    - **Downstream Handoff (`#projects-output`):** Quiet hairline stem exits `NODE 04` into **You Be the RevOps** (3 decision scenarios, lazy-loaded), **Production Work**, and **Lab** directly below on `/` (plus quick link to `/dashboard`).
- **What lights up:** `04 OUTPUT` node, terminal `NODE 04` ring (`#FFB020`), and final verified telemetry chips.
- **HUD readout:** `RUN 00:10, STAGE 04` — `TRACE COMPLETE`
- **390px Mobile:**
  - Left-gutter rail terminates cleanly at `NODE 04`.
  - Output cards stack vertically with full-width **Launch live app** buttons and zero visible `TODO` text in production.

---

## 5. Choreography Matrix (`choreograph` Summary)

| Element | Role | Starts | Duration / Driver | Motion | Relationship |
|---|---|---|---|---|---|
| Signal Packets (`A` & `R`) | **Lead** | `0%`–`100%` | `ScrollTrigger` `scrub: 0.6` | `MotionPathPlugin` (`x`/`y` transforms) | Drives entire sequence |
| Active `#FFB020` Spine & Lane Paths | **Lead** | `0%`–`100%` | Synced to packet progress | `stroke-dashoffset` draw | Together with packets |
| Stage Scene Cards (Qualifier, Adoption) | **Support** | Stage entry (`+18%`–`25%`) | `360ms`, `power3.out` | `opacity: 0 -> 1`, `y: 12 -> 0` | Sequence just after packet lands on stage |
| Interactive Scoring Bars / Account Chips | **Support** | Mid-stage (`+25%`–`45%`) | Scrubbed or `180ms` toggle | `scaleX` (`transform-origin: left`), `translateX` | Synced to scoring beat |
| Status Pills / Gate Ticks (`2/2 FIT`, `IMPORTED`) | **Decoration** | Gate pass | `180ms`, `power3.out` | `opacity` + `border-color` only | Together with gate arrival |
| Stage Container, Dot-Grid Canvas, Hairlines | **Static** | — | — | None | Anchors spatial reference |

**What does NOT move, and why:**
1. **Stage headings and `Launch live app` buttons inside an arriving card:** One entrance per card (`choreograph` rule 1) — the card enters once and carries its buttons/headings so interactions are never delayed.
2. **Project card hover elevation/glow:** Omitted (`docs/BRIEF.md` §4 & `animate`) — only subtle border-color shift on fine pointers (`@media (hover: hover) and (pointer: fine)`).
3. **Corner HUD container:** Anchored static in the corner; only its text string swaps at stage boundaries so the HUD never jitters while reading.
4. **Interactive widget outputs on user click/drag:** Update instantaneously or with a `160ms` `transform`/`opacity` transition (`--ease-out`) so dragging the Qualifier threshold or toggling Rules vs. AI feels immediate.
5. **Dot-grid background:** Static `#0A0A0B` canvas throughout; no parallax background drift.

---

## 6. Performance, Mobile & Reduced-Motion Engineering Rules

1. **Animate only `transform`, `opacity`, and SVG path properties:**
   - Signal packets move via `MotionPathPlugin` (GPU `transform` matrix on SVG `<g>`/`<circle>`).
   - Line drawing uses `stroke-dashoffset` on pre-measured `<path>` lengths (`getTotalLength()` cached on resize/`refresh`).
   - Scoring bars use `transform: scaleX(...)` with `transform-origin: left` — never `width` or `height`.
   - Zero `width`, `height`, `margin`, `padding`, `top`, `left`, `box-shadow`, or `filter: blur()` animations.
2. **Mid-range phone budget (8ms–16.7ms/frame) & Lazy-Loaded Playables:**
   - No `setState` inside `onUpdate` scroll callbacks. HUD counters and node indicators update via direct refs or only when `activeStageIndex` changes (`0..4`).
   - No Lenis smooth scroll in Step 3 (`docs/BRIEF.md` §3: native scrolling first).
   - **Pin on desktop only (`>= 1024px`):** `gsap.matchMedia()` pins one scene per stage on desktop (total scroll budget ~5 to 6 viewports) and uses unpinned `scrub` reveals on `390px` / mobile so touch scroll never feels stuck.
   - **Playables outside pinned scenes & bundle cap:** `Run a Lead`, `Find the Leak`, `System Map` (`/dashboard`), and `You Be the RevOps` live outside scroll pins, lazy-load via `React.lazy`, pause off-screen work, target `~30 KB` extra JS each, and have their real gzip size reported from `vite build`.
   - `ScrollTrigger.refresh()` runs once after fonts/layout settle (`document.fonts.ready`) and cleans up inside `gsap.context()` on route changes.
3. **`prefers-reduced-motion: reduce` (Simplified Static Version):**
   - Controlled via `gsap.matchMedia('(prefers-reduced-motion: reduce)')`:
     - Zero `ScrollTrigger` pinning (`pin: false`) and zero `MotionPathPlugin` scrubbing.
     - Spine, fork, and both `ACQUIRE` / `RETAIN` lane paths render fully drawn (`stroke-dashoffset: 0`) in `#232329` with subtle `#FFB020` static stage nodes.
     - All 4 stages and project modules render at `opacity: 1` in clean vertical document flow with static `RUN` stage labels (`STAGE 01`..`STAGE 04`).
     - Both expandable playables (`Run a Lead` and `Find the Leak`) and all `Launch live app` buttons remain 100% functional with instant (no-motion) step-through state updates and keyboard equivalents.
4. **Honest Data, No HTTP-Code Claims & Production `TODO` Hiding:**
   - Qualifier sample companies remain explicitly labelled as AI-estimated sample numbers with the caption `"Illustrative scoring on estimated sample data, not an assessment."` and zero HTTP status-code claims (`CRM accepted` only).
   - Numeric Qualifier thresholds read from `docs/QUALIFIER-RULES.md` (stored in one named config file until that file is added).
   - Adoption Engine remains explicitly labelled `Unofficial prototype` and `Simulated / Synthetic data`.
   - **No visible `TODO` text in production:** unfinished playables, missing Eval-tab numbers, and missing screenshot/clip fallbacks stay cleanly hidden/omitted in production builds until verified assets exist.
