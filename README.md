# CUBIA — 3D Playground

Browser-based 3D voxel playground with chunky cube characters.

**Engine v2** — custom lightweight physics, third-person camera, double jump, particles & sound.

## Play

After enabling GitHub Pages:

**https://krytoichel98.github.io/cubia-3d-playground/**

Or clone and serve locally (needed because of ES modules):

```bash
npx serve .
```

## Controls

| Input | Action |
|-------|--------|
| WASD / Arrows | Move |
| Shift | Sprint |
| Space | Jump / Double jump |
| Mouse | Look around |
| Touch | Virtual joystick + jump button |

## Features (Engine v2)

- **AABB physics** with proper collision resolution (walls, floors, ceilings)
- **Coyote time** + **jump buffer** for responsive platforming feel
- **Double jump**
- **Third-person orbit camera** with smooth follow
- **Sprint**, air control, friction-based movement
- **Particle bursts** on collect
- **Web Audio** SFX (jump, collect, land, win fanfare)
- **Mobile touch controls** (joystick + jump)
- Layered world: low blocks, mid platforms, towers, central plaza
- Character faces movement direction + squash/stretch feedback
- ACES tone mapping, soft shadows, hemisphere light

## Tech

- Three.js r160 (CDN)
- Vanilla JS, no build step
- Custom mini engine in `game.js`

## GitHub Pages

1. Repo **Settings → Pages**
2. Source: Deploy from a branch
3. Branch: `main` / root
4. Save

Made for the CUBIA universe.
