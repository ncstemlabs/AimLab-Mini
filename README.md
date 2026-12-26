# VECTOR — Reflex Training

A browser-based FPS aim trainer built with **React**, **TypeScript** and **Three.js**. Six training modes, five distinct weapons, five difficulty presets plus a custom builder, local progression, unlockable weapon skins, a synthesised Web Audio soundscape, and a full touch control layer for phones and tablets — no backend, no accounts, no installs.

## Play

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # type-check + production bundle in dist/
npm run preview  # serve the production build on http://localhost:4173
```

## Controls

### Keyboard + mouse (desktop)

| Input | Action |
| --- | --- |
| Mouse | Aim (pointer lock, raw input when supported) |
| Left click | Fire |
| Right click | Aim down sights (Zenith raises a 4× scope) |
| `W A S D` | Move |
| `Space` | Jump |
| `R` | Reload (not needed in Tracking: unlimited ammo) |
| `1`–`5` / mouse wheel | Switch weapon instantly (Tracking has a fixed Drift loadout) |
| `Esc` | Pause and release the mouse |
| `Enter` | Start a session from the main menu |

### Touch (phones and tablets)

- **Left joystick** — move.
- **Aim area** — drag anywhere off the controls to look.
- **FIRE** — hold for full-auto, tap for semi-auto.
- **AIM** — toggle aim down sights.
- **JUMP**, **RELOAD**, **SWAP** — jump, reload and cycle weapons.
- **AUTO** — switch Auto-shoot on or off during play.
- **Pause button** (top centre) — pause, restart or end the session.

Touch play starts the countdown straight from the START button (no pointer lock). Controls can be mirrored for left-handed play, and joystick size, button size, button opacity, touch sensitivity and HUD layout are adjustable in Settings.

## Device-aware setup

VECTOR detects whether it is running on a **desktop**, **phone** or **tablet** and picks an appropriate setup automatically:

- Desktop → keyboard + mouse, high graphics.
- Phone → touch controls, low graphics, light aim assist.
- Tablet → touch controls, medium graphics, light aim assist.

The **Control scheme** setting (Auto / Touch / Keyboard + Mouse) and **Graphics quality** setting (Auto / Low / Medium / High) can override the automatic choice at any time.

## Training modes

- **Volley** — static targets, instant respawn, speed-weighted scoring; density ramps up over the session.
- **Precision** — small diamond targets at mixed ranges; misses cost points.
- **Tracking** — one moving orb that cycles through horizontal, vertical, diagonal, circular, figure-8 and (on higher difficulties) evasive patterns. You always deploy with the Drift and unlimited ammo, so you never stop to reload or switch weapons.
- **Reaction** — targets appear after random delays; reaction time is measured in milliseconds and premature shots are penalised.
- **Flick** — a single target appears at a wide angle, expires quickly, and rewards fast, accurate flicks.
- **Arena** — training bots with stationary, strafing and aggressive behaviours. Bots regenerate health after a short damage-free window, and strafing/aggressive bots charge up and shoot back. You have 100 health; at zero you are downed for a moment, lose your combo and 125 points, then redeploy.

## Weapons

| Slot | Weapon | Character |
| --- | --- | --- |
| 1 | **Lumen** — Assault Rifle | Full-auto all-rounder, 30 rounds, moderate climb |
| 2 | **Tempo** — Precision Rifle | Semi-auto, heavy hits, strong recoil, 10 rounds |
| 3 | **Ember** — Hand Cannon | Semi-auto, huge single shots, 6-round cylinder |
| 4 | **Drift** — SMG | 32 rounds, very fast fire rate, wide spread |
| 5 | **Zenith** — Sniper | Scoped, pinpoint accurate, slow bolt cycle and reload |

Each weapon has its own fire rate, recoil curve, spread and bloom, reload time, muzzle flash, procedural gunshot, 3D model and viewmodel pose. Four skins per weapon unlock through play at level milestones.

## Mobile assists

- **Aim assist** (Off / Low / Medium / High) — only runs during touch play. While you are actively dragging to aim, it gently pulls the crosshair toward the nearest target in a small cone and adds a light slowdown when the crosshair rests on a target. It never snaps, never takes over, and does not move the view on its own.
- **Auto-shoot** (off by default) — fires automatically while the crosshair is on a valid target and stops as soon as it leaves. Every weapon uses the normal fire-rate gate, so ammo is consumed, reloads trigger, and empty magazines reload just as they do with manual fire. Toggle it in Settings or with the AUTO button during touch play.

## Performance

**Graphics quality** (Auto / Low / Medium / High) controls render resolution, particle counts, the muzzle point light and the camera fill light:

- **Low** — caps the render pixel ratio at 1, cuts particles to 40%, disables the extra point lights. Default on phones.
- **Medium** — pixel ratio up to 1.35 and 72% particles. Default on tablets.
- **High** — pixel ratio up to 1.75 and full effects. Default on desktop.

No shadow maps are rendered at any quality level. Rendering pauses automatically when the tab is hidden and the session pauses when focus is lost.

## Progression

- XP after every session (score, accuracy, headshots, targets, completion, difficulty multiplier). Early exits grant scaled XP but never set records.
- Level-ups raise your rank from Initiate to Paragon and unlock 15 skins at milestones (four finishes per weapon, including the standard one).
- Personal records per mode and per weapon, session history, overall accuracy, best reaction time, best combo and training time.
- Everything is stored locally in `localStorage` under `vector.profile.v1`. Resetting progress is available in Settings.

## Settings

Mouse sensitivity, ADS sensitivity, FOV, control scheme, aim assist, auto-shoot, touch sensitivity, joystick size, button size, button opacity, control layout (right- or left-handed), HUD layout (standard or compact), graphics quality, crosshair colour / length / thickness / gap / centre dot, hit sounds, screen shake, damage numbers, and four independent volume channels (master, weapons & feedback, UI, ambient).

## Architecture

```
src/
  App.tsx            screen state, progression, results plumbing, control scheme
  game/
    engine.ts        GameEngine: loop, input, pointer lock, touch input, weapons, modes, scoring, assists
    device.ts        device detection, control-scheme and quality resolution
    arena.ts         procedural training facility
    targets.ts       target + bot visuals
    weaponModels.ts  per-weapon 3D models, skins, reload animation
    textures.ts      canvas-generated textures
    fx.ts            pooled particles, rings, tracers, muzzle light
    hudfx.ts         DOM feedback layer (crosshair, hitmarkers, scope, toasts)
    audio.ts         Web Audio synthesis (no sample assets)
    config.ts        weapons, modes, difficulties, XP curve, skins, defaults
    storage.ts       LocalStorage load / sanitise / save
    types.ts         shared types
  ui/
    TouchControls.tsx  joystick, aim area, fire / ADS / jump / reload / swap / auto / pause buttons
    Hud.tsx, PauseMenu.tsx, SettingsScreen.tsx, ...  menu pages, HUD, pause, results
  styles/            modular CSS (mobile.css holds touch controls, touch HUD and responsive menus)
```

All sounds and textures are generated at runtime — the bundle ships with no binary assets.
