# CUBIA — 3D Playground

Browser-based 3D cube playground.

**Engine v3** — procedural worlds, power-ups, enemies, high scores, textured graphics.

## Play

**https://krytoichel98.github.io/cubia-3d-playground/**

(Enable GitHub Pages: Settings → Pages → branch `main` → root)

Local:

```bash
npx serve .
```

## Goal

Collect all **gold cubes**. Avoid red enemies (they knock you back and steal a cube). Grab power-ups.

## Controls

| Input | Action |
|-------|--------|
| WASD / Arrows | Move |
| Shift | Sprint |
| Space | Jump / Double jump |
| Mouse | Look |
| E (menu) | Generate new world |
| Touch | Joystick + jump |

## Power-ups

| Color | Effect |
|-------|--------|
| Cyan octahedron | Speed boost |
| Blue octahedron | Super jump |
| Pink octahedron | Magnet (pulls gold) |

## Features (v3)

- Procedural world each run (blocks, platforms, towers, bridges)
- Canvas-generated textures (grass, plastic blocks, brick walls, gold)
- Gradient sky shader
- Enemies that patrol in circles
- Power-ups with timed effects
- High score in `localStorage`
- AABB physics, coyote time, jump buffer, double jump
- Third-person camera, particles, Web Audio SFX
- Mobile controls

## Tech

Three.js r160 · vanilla ES modules · no build step

Made for the CUBIA universe.
