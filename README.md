# CUBIA — 3D Playground v6

Browser-based 3D cube playground with biomes, abilities, quests and progression.

**Play:** https://krytoichel98.github.io/cubia-3d-playground/

## What's new in v6

- **5 biomes**: Луга, Пустыня, Лёд, Лава, Ночь (unlock with progress points)
- **Archetypes**: Обычный / Быстрый / Танк / Прыгун
- **Abilities**: dash (Q / Shift), glide (hold jump in air), size-up, magnet, shield, speed, super-jump
- **Quests** each run (collect fast, no damage, boss kill, secret, combo)
- **Secrets**: hidden rooms + teleporters
- **Progression**: points unlock biomes & archetypes (localStorage)
- **Settings**: volume, sensitivity, postfx, quality
- Boss can be damaged by dashing into them
- Weather particles (snow / embers)

## Controls

| Input | Action |
|-------|--------|
| WASD / Arrows | Move |
| Shift / Q | Dash (also sprint) |
| Space | Jump / Double jump / Glide (hold in air) |
| Mouse | Look |
| Touch | Joystick + swipe look + jump / dash buttons |

## Unlock costs (progress points)

| Unlock | Points |
|--------|--------|
| Desert | 50 |
| Fast archetype | 80 |
| Ice | 120 |
| Tank | 150 |
| Lava | 200 |
| Jumper | 220 |
| Night | 300 |

## Tech

Three.js r160 · vanilla ES modules · EffectComposer postfx · no build step
