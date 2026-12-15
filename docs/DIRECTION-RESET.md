# DIRECTION RESET (overrides the visual sections of BRIEF.md and STORYBOARD.md)

The first build looked like a generic dark developer dashboard. That is not what the owner wants. This file replaces the visual direction. Keep everything else (stack, hosting, honest project facts, playables, agent, accessibility, performance rules).

## What the owner wants, in their words
- NO text hero. Do not show "GTM Engineer / Revenue Operations / CRM Automation" as a big headline at the top. It looks bad.
- In the CENTER of the first screen: something PLAYABLE, a shiny, tactile object the visitor can press, drag or tilt (like the playable hero in deckerj.com).
- BEHIND it: things drifting and moving around (like the floating canvas of plays on clay.com): lead cards, company names, emails, CRM records, Slack alerts, JSON snippets, tool chips, all slowly moving with depth and parallax.
- When the visitor SCROLLS, the object SHOOTS A SIGNAL. The signal travels down the page. At every point it passes, something happens and is shown (a chapter). Projects come LAST, after the journey, not first.
- Animated scrolling from top to bottom, like the reference sites (sankar.work, deckerj.com).
- Colours: gradients and SHINE. Glow, gloss, light bloom, glassy highlights. The earlier "no gradients, no glow, flat" rule is CANCELLED.

## Concept: The Signal Core
The hero is a glossy glowing core (NODE 00) in the middle of the screen.
- Idle: slowly breathes, reflects light, tilts toward the pointer (or device tilt on mobile).
- Press and hold (or tap and hold): it charges (rings tighten, brightness rises, particles pull in). Release: it fires a bright signal downward. Keyboard: Space/Enter does the same.
- Scrolling also fires and drives the signal (scroll = progress along the path).
- Background layer: 20 to 30 floating items (lead cards, emails, CRM records, Slack bubbles, JSON, tool chips) at different depths, drifting slowly, parallax with pointer. They get pulled slightly toward the core when it charges.
- No big headline. Only: small name in the nav, a small Ask button, and a tiny hint ("press and hold"). A short plain-language line may appear after the first scroll.

## The scroll journey (chapters, in order, before any project)
1. FIRE: the signal leaves the core and falls. Background items blur and recede.
2. SOURCE: raw leads (company cards) rain into the signal's path.
3. ENRICH: cards pick up data chips (size, stage, tools) as the signal touches them.
4. SCORE: a gauge/scoreboard lights up; cards get verdicts (Matched, Needs review, Not a fit).
5. ROUTE: the signal forks into two lanes: NEW customers and EXISTING customers.
6. AUTOMATE: CRM record, Slack alert, human review queue fire along the lanes.
7. OUTPUT: lanes reconverge. Then the projects arrive as the "outputs" of the system: Qualifier, Adoption Engine, Outbound (in progress).
8. After projects: playables (Run a Lead, Find the Leak), System Map, Production work, Lab, contact.
Each chapter has one short visitor-facing line, plain language, no jargon dumps, no developer notes. Keep total scroll about 6 to 8 viewport heights before the projects, pinned on desktop only; on phones use simpler non-pinned reveals.

## Look and feel
- Dark base (about #07070D) with rich gradients. Proposed signal gradient: electric violet (#7C5CFF) to cyan (#22D3EE) with a warm amber (#FFB020) hot core and highlights. Offer two alternative palettes in screenshots and let the owner pick.
- Shine: soft bloom around the signal, glossy specular highlights on the core, subtle glass cards with blur and a light edge, grain optional.
- Typography: expressive, large when used, one display face plus one text face. Mono only for real data.
- Do not copy any text, images, fonts, code or layouts from the reference sites. Borrow only the ideas (playable hero, drifting background, scroll-fired signal, chapters).
- No visible development text: no "placeholder", "Step 3", "READY", "SYS.00", "TODO".

## Technical approach
- Start with a 2D build: SVG + canvas + CSS gradients/blur + GSAP (ScrollTrigger, Draggable). This gets most of the shine cheaply and loads fast.
- If the core needs real 3D shine, allow ONE small react-three-fiber scene for the core only, lazy-loaded, with a static image fallback for mobile, low-power devices and prefers-reduced-motion. Report the added bundle size.
- Floating background items: DOM or canvas, transform and opacity only, pause when off screen, cap the count on mobile.
- Reduced motion: static composition, signal pre-drawn, chapters as normal sections.
- Accessibility: all chapter text in the DOM; skip-to-projects link; keyboard alternative for press and hold.
- Performance: test on a mid-range phone; if frames drop, reduce item count before reducing quality of the core.

## Process change
Stop writing long plans. Build the hero prototype first, run it, and show the owner. Iterate on the hero until it is right, then build chapters one at a time. After each, report what to look at and stop.
