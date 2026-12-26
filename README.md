# DEADSHOT — Aim Training Protocol

A premium, browser-based FPS aim trainer built with **React**, **TypeScript** and **Three.js**. Six training modes, five genuinely different weapons, five difficulty presets plus a custom difficulty builder, local progression, unlockable weapon skins, and a synthesised Web Audio soundscape — no backend, no accounts, no installs.

## Play

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # type-check + production bundle in dist/
npm run preview  # serve the production build on http://localhost:4173
```

## Controls

| Input | Action |
| --- | --- |
| Mouse | Aim (pointer lock, raw input when supported) |
| Left click | Fire |
| Right click | Aim down sights (Marshal raises a 4× scope) |
| `W A S D` | Move |
| `Space` | Jump |
| `R` | Reload (not needed in Tracking: unlimited ammo) |
| `1`–`5` / mouse wheel | Switch weapon instantly (Tracking has a fixed Spectre loadout) |
| `Esc` | Pause and release the mouse |
| `Enter` | Start a session from the main menu |

## Training modes

- **Gridshot** — six targets, instant respawn, speed-weighted scoring, density ramps up over the session.
- **Precision** — small diamond targets at mixed ranges; body hits score less, misses cost points.
- **Tracking** — one moving orb that cycles through horizontal, vertical, diagonal, circular, figure-8 and (on higher difficulties) evasive patterns. You always deploy with the Spectre and unlimited ammo, so you never stop to reload or switch weapons.
- **Reaction** — targets appear after random delays; reaction time is measured in milliseconds and premature shots are penalised. Difficulty adapts as you improve.
- **Flick** — a single target appears at a random spot, expires quickly, and rewards fast, accurate flicks. Smaller and shorter-lived at higher difficulty.
- **Bot Arena** — training bots with stationary, strafing and aggressive behaviours. They move, strafe, jump and change direction. Bots regenerate health after a short damage-free window, and strafing/aggressive bots charge up and shoot back. You have 100 health; at zero you are downed for a moment, lose your combo and 125 points, then redeploy.

## Weapons

| Slot | Weapon | Character |
| --- | --- | --- |
| 1 | **Phantom** — Assault Rifle | Full-auto all-rounder, 30 rounds, moderate climb |
| 2 | **Vandal** — Precision Rifle | Semi-auto, heavy hits, strong recoil, 10 rounds |
| 3 | **Sheriff** — Hand Cannon | Semi-auto, huge single shots, 6-round revolver |
| 4 | **Spectre** — SMG | 32 rounds, very fast fire rate, wide spread |
| 5 | **Marshal** — Sniper | Scoped, pinpoint accurate, slow bolt-action reload |

Each weapon has its own fire rate, recoil curve, spread and bloom, reload time, reload animation, muzzle flash, procedural gunshot, 3D model and viewmodel pose. Four skins per weapon unlock through play at level milestones.

## Progression

- XP after every session (score, accuracy, headshots, targets, completion, difficulty multiplier). Early exits grant scaled XP but never set records.
- Level-ups raise your rank from Initiate to Deadshot and unlock 15 skins at milestones (four finishes per weapon, including the standard one).
- Personal records per mode and per weapon, session history, overall accuracy, best reaction time, best combo and training time.
- Everything is stored locally in `localStorage` under `deadshot.profile.v1`. Resetting progress is available in Settings.

## Settings

Mouse sensitivity, ADS sensitivity, FOV, crosshair colour / length / thickness / gap / centre dot, hit sounds, screen shake, damage numbers, and four independent volume channels (master, weapons & feedback, UI, ambient).

## Architecture

```
src/
  App.tsx            screen state, progression, results plumbing
  game/
    engine.ts        GameEngine: loop, input, pointer lock, weapons, modes, scoring
    arena.ts         procedural training facility
    targets.ts       target + bot visuals
    weaponModels.ts  per-weapon 3D models, skins, reload animation
    textures.ts      canvas-generated textures
    fx.ts            pooled particles, rings, tracers, muzzle light
    hudfx.ts         DOM feedback layer (crosshair, hitmarkers, scope, toasts)
    audio.ts         Web Audio synthesis (no sample assets)
    config.ts        weapons, modes, difficulties, XP curve, skins
    storage.ts       LocalStorage load / sanitise / save
    types.ts         shared types
  ui/                menu pages, HUD, pause, results
  styles/            modular CSS
```

All sounds and textures are generated at runtime — the bundle ships with no binary assets.
