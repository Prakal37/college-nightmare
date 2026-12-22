---
name: threejs-game
description: Use when building, fixing or testing College Nightmare, the 3D browser game in this repository (Three.js, vanilla JavaScript)
---

# College Nightmare build rules (2 hour hackathon)

## Project
- Title: "College Nightmare - The College Chronicles". Never use "Deadline Disaster".
- Keep the existing repository and World 1 gameplay. No rewrite, no new framework.
- Three.js with ES modules. Procedural geometry only, no downloaded models.

## Architecture: build once, reuse everywhere
- One player controller, camera, HUD, timer, scoring and save system.
- Three level mechanics: COLLECT (find objects, press E), QUIZ (multiple choice), ORDER (arrange items).
- Every level in Worlds 2-4 is a data entry in `js/data.js` using those mechanics. The final boss runs QUIZ, ORDER, then timed QUIZ.
- One environment builder with per-world colors, fog, lights and props (forest, shadow castle, throne room).

## Rendering
- Resize renderer and camera with the window; pixel ratio max 2.
- Fog, one hemisphere light, one directional light, a few point lights.
- InstancedMesh for repeated props. No shadows or post-processing until everything plays.

## Rules
- Keep the game runnable after every step and check the browser console.
- Dark theme everywhere except the opening and graduation.
- Save progress in localStorage, wrapped in try/catch.
- Do not say a feature works unless it was tested.
