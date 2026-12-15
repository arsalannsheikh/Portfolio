# SCROLL SCENES (the core mechanic). Supersedes the scroll sections of STORYBOARD.md.

## The mechanic (this is what was missing)
The landing experience is ONE full-screen stage that stays pinned while the visitor scrolls. It is not a normal page with sections.
- Scrolling does not move the page; it advances a master timeline. Each "scene" fills the whole screen, then smoothly transforms into the next scene (cross-fade, morph, camera push) while the same signal keeps travelling through all of them.
- After each scroll "notch" something clearly changes on screen. Nothing sits still for long.
- Total pinned length: about 8 screens of scroll (one per scene). After scene 7 the stage unpins and the page continues normally with the projects.
- Technique: one GSAP ScrollTrigger with pin: true on the stage, scrub about 0.8, one master timeline with a label per scene, and soft snapping to scene labels so scrolling settles on a scene. Use 100svh (not 100vh) for mobile browsers. Elements animate with transform, opacity and SVG only.
- Build the ENGINE FIRST with plain placeholder scenes (full-screen coloured panels with a title) to prove the transitions feel smooth. Then fill in scenes one by one.
- Mobile: same pinned stage with svh units; if frames drop on a mid-range phone, fall back to stacked scenes with one-time reveals.
- Reduced motion: scenes stack as normal sections, signal pre-drawn.
- All scene text stays in the DOM; Skip-to-projects link visible.

## Look
Dark base, rich gradients (violet to cyan signal, warm amber hot core), bloom and glossy highlights. The background is not space or planets: it is a field of drifting GTM objects (lead cards, emails, company chips, CRM records, Slack bubbles, JSON snippets, tool chips). No developer text. Each scene has one short plain-language line, big and readable.

## Scenes
0. CORE (first screen). Playable glowing core in the centre, GTM cards drifting at depth behind it, parallax with pointer. Press and hold charges it. Scroll notch 1: it fires; a shock ring expands, background cards streak toward the beam, the core shrinks into a point at the top of the screen and the beam becomes a vertical line.
1. SOURCE. Lead cards stream in from both sides into the beam. Line: "Leads come from everywhere." A counter ticks up.
2. CLEAN. The beam passes a gate. Cards with free-email addresses or missing fields bounce off and dissolve; valid cards pass through. Line: "Bad data gets stopped at the door."
3. ENRICH. Surviving cards flip and fill with data chips (industry, size, stage, tools) as the beam touches them. Line: "Every lead gets context."
4. SCORE. Cards line up; three meters (Outbound, ABM, RevOps) fill; verdict badges appear: Matched, Needs review, Not a fit. Tap a card to see its score (tap, not drag).
5. ROUTE. The beam forks into two lanes: new customers (to the CRM) and existing customers (retention). Line: "New business and existing customers, one system."
6. AUTOMATE. Left lane: a CRM record is created and a Slack alert pops. Right lane: a usage line dips, an AI second opinion appears, a validator ticks, and disagreements drop into a human review queue.
7. OUTPUT. The lanes merge, the view pulls back, and the projects appear as glowing cards the signal ends in: GTM Lead Qualifier, Adoption and Expansion Engine, Outbound Engine (in progress). Then the stage unpins.
After the stage: project details and playables, System Map, Production work, Lab, contact. Drag-based playables live here, not inside the pinned stage.

## Rules
- Honest content only; labels as in BRIEF.md (synthetic, estimated, unofficial prototype).
- Do not copy anything from reference sites; borrow only the ideas.
- Build in this order: engine with placeholder scenes, scene 0, scene 1, scene 2, and so on. After each, run it, give the owner the exact command and stop.
