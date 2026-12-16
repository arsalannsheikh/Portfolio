# CINEMATIC SCROLL FILM: shot list and technical direction
Supersedes SCROLL-SCENES.md and the scroll parts of STORYBOARD.md. Keep: stack, hosting, honest project facts, accessibility, agent, playables (after the film).

## The idea
One continuous 3D camera shot. The visitor's scroll position (0 to 1) moves a cinematic camera along a path through a 3D world. HTML text (chapter number, title, one line) is a fixed overlay on top, changing per chapter. The world is a WebGL canvas fixed behind everything; a tall invisible spacer element provides the scroll distance.
Inspired by the way ysuriadesign.co is structured (fixed WebGL canvas, hidden scroll spacer, fixed overlay UI with a chapter counter, a loader, a custom cursor). Do NOT copy its code, text, images or layout.

## Technical approach
- three.js via @react-three/fiber and drei, lazy-loaded. Only the canvas and effects needed. Postprocessing: Bloom only (optionally a small vignette). 
- Scroll to progress: one GSAP ScrollTrigger on a tall spacer (about 1100vh), scrub 1, giving a smoothed progress value p in [0,1]. No React state per frame: read p inside useFrame and write to refs.
- Camera: position on a CatmullRomCurve3 through authored control points; lookAt target on a second curve; FOV animated for zoom; small handheld drift noise; easing between shots. Define keyframes as data (p ranges) so shots can be re-timed without rewriting code.
- Apache tears: one InstancedMesh of irregular, rounded, noise-displaced nuggets (not perfect spheres). Material: dark smoky translucent glass look using a cheap fresnel/rim shader and an environment map (avoid expensive transmission). About 250 instances on desktop, 80 on phones. Slow drift and rotation.
- Fireball: same obsidian material but with a blue emissive core, soft bloom, and a short particle or sprite trail. It travels along the path slightly ahead of the camera.
- Black hole: dark disc with a thin bright accretion ring and a fake gravitational swirl (shader or screen-space distortion). The obsidian from the first scene becomes this black hole.
- Performance: cap devicePixelRatio at 1.5, pause rendering when the tab is hidden, adaptive quality (reduce instance count and disable bloom if frame time exceeds budget), lazy-load the canvas, show a loader with progress. Test on a mid-range phone.
- Fallbacks: prefers-reduced-motion or low-power or no WebGL: show a static poster image per chapter, stacked as normal sections, with the same text. All text exists in the DOM. Skip-to-projects link.
- Overlay UI: small name mark top-left, chapter counter 00/05 top-center, scroll cue, a rail of chapter dots, short plain-language text per chapter. No developer text.

## Shot list (scroll progress p)
Opening (the obsidian in the middle already exists and is good; keep it as the starting frame).
- p 0.00 to 0.10, PAN RIGHT. Slow cinematic push-in and a slow pan to the right around the obsidian; light glints move across its surface.
- p 0.10 to 0.18, PAN LEFT. A faster sweep to the left, slight roll, FOV tightening.
- p 0.18 to 0.24, TILT UP. Camera rises and tilts up along the obsidian, then holds a beat.
- p 0.24 to 0.32, THE PULL. The camera dollies in toward the obsidian, which opens into a black hole: swirl distortion, stars and light stretch toward the centre, camera accelerates, screen swallows to black.
- p 0.32 to 0.36, NEW UNIVERSE. Hard cut from black to a quiet, wide, dark blue-black space. Apache tears drift everywhere (not crowded, not sparse). In the middle a small blue fireball made of the same glassy material appears.
- p 0.36 to 0.42, CHASE BEGINS. The camera accelerates toward the fireball and locks on behind it as a POV follow shot. From here the fireball is the signal.

Chapter 1: SOURCE (p 0.42 to 0.54). The fireball flies through a wide field of raw tears; each tear it touches faintly ignites. Camera swoops low around them. Line: "Leads come from everywhere."
Chapter 2: ENRICH AND SCORE (p 0.54 to 0.68). A tunnel of three rings (Outbound, ABM, RevOps). Tears passing through gain halos of data (small floating chips). Those passing 2 of 2 glow blue; borderline ones flicker amber (human review); the rest dim. Line: "Every lead gets context and a score."
Chapter 3: ROUTE (p 0.68 to 0.78). A giant glass prism splits the stream into two lanes: new customers and existing customers. Camera follows the fireball into the left lane first, then a quick whip to the right. Line: "New business and existing customers, one system."
Chapter 4: AUTOMATE AND VALIDATE (p 0.78 to 0.90). Left corridor: floating holographic panels (CRM record created, Slack alert). Right corridor: a validator gate; disagreements fall into a glowing review basin. Line: "Automation moves fast. People review what matters."
Chapter 5: OUTPUT (p 0.90 to 1.00). Both lanes converge into a bright opening; camera pulls back; large glassy monoliths rise: GTM Lead Qualifier, Adoption and Expansion Engine, Outbound Engine (in progress). Clicking a monolith opens its card with the Launch live app button. Then the canvas fades and the normal page continues: playables, System Map, Production work, Lab, contact.

## Build milestones (stop after each, owner reviews on desktop and phone)
M1 Engine: fixed canvas, scroll spacer, progress value, camera on a path through placeholder boxes, overlay counter, loader. Prove smoothness.
M2 Opening film: obsidian shots (pan right, pan left, tilt up) and the black hole pull.
M3 New universe: apache tears, blue fireball, chase camera.
M4 Chapters 1 and 2.
M5 Chapters 3 and 4.
M6 Chapter 5 and projects handoff.
M7 Performance pass, mobile tuning, reduced-motion fallback, poster images.

## Rules
- Honest content only. Labels as in BRIEF.md.
- Do not copy anything from reference sites.
- Report real bundle size and frame rate for each milestone. If frames drop, reduce instance count before reducing quality of the hero objects.
- Never run git commands; the owner commits.
