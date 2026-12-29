# VECTOR — Reflex Training

A browser-based FPS aim trainer built with **React**, **TypeScript** and **Three.js**. Eight modes, 20 weapons across five classes, five difficulty presets plus a custom builder, local progression, unlockable weapon skins, a synthesised Web Audio soundscape, and a full touch control layer for phones and tablets — no backend, no accounts, no installs.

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
| Right click | Aim down sights (marksman rifles and snipers raise a scope; optional Toggle ADS setting) |
| `W A S D` | Move |
| `Space` | Jump |
| `R` | Reload (not needed in Tracking: unlimited ammo) |
| `1`–`4` / `Q` `E` / mouse wheel | Switch weapon inside the current class (Tracking has a fixed Drift loadout) |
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
- **Gauntlet** (150 s) — wave survival against hunter bots that strafe at mid range, crouch for steadier bursts, slide to reposition and juke when hit, and fire 3–4 round bursts after a glowing wind-up. Waves 1–3 send one hunter, waves 4–8 send two, waves 9–12 send three and wave 13 onward sends four. Every wave adds hunter health, speed, accuracy and damage. Fallen hunters drop health packs (+35 health) and ammo boxes (+2 spare mags and an instant mag refill); walk over a drop to collect it. Clearing a wave awards bonus score and a small patch-up. You deploy with 6 spare mags (max 8); each reload spends one, and with an empty reserve reloads still work but take 1.8× longer. You can roam the whole combat lane to grab drops.
- **Duel** (90 s) — one elite warden per stage. It has more health, a larger frame and 4–5 round bursts, and every stage adds health, speed, damage and accuracy. Each defeated warden drops a health pack and an ammo box. Spare mags work the same as in Gauntlet.

### Scopes

Marksman rifles (Tempo, Cadence, Stanza, Quill) and snipers (Zenith, Meridian, Parallax, Solstice) raise a real scope: the viewmodel and HUD crosshair hide, and a clear glass lens opens in the center of the screen with a duplex reticle, mil ticks and a red center dot. The scene inside the lens is never blocked or tinted — you see exactly what you are aiming at. While scoped there is no spread, bloom or sway: the bullet lands on the red dot at the center of the reticle, which is the same point the HUD crosshair would sit on. Hit markers and the kill ring stay visible in the scope.

### Combat feedback

- A red arc around the center points toward the bot that hit you.
- Wave and stage announcements appear above the center of the screen.
- The wave HUD shows the current wave or stage, hunters left and the countdown to the next wave, plus the spare mag count beside the ammo counter.

## Weapons

20 weapons in five classes, four slots per class:

- **Assault rifles** — Lumen, Torque, Cascade, Relay. Full-auto all-rounders.
- **SMGs** — Drift, Pulse, Tether, Glint. Fast fire rate, wide spread, quick reloads.
- **Marksman rifles** — Tempo, Cadence, Stanza, Quill. Semi-auto with heavy hits and 1.7–2.0× scopes.
- **Snipers** — Zenith, Meridian, Parallax, Solstice. 2.9–5.0× scopes, pinpoint accurate, slow bolt cycles.
- **Hand cannons** — Ember, Flint, Sable, Quartz. Huge single shots from a revolving cylinder.

Each weapon has its own fire rate, recoil curve, spread and bloom, reload time, muzzle flash, procedural gunshot, 3D model and viewmodel pose. Four skins per weapon unlock through play at level milestones.

## Mobile assists

- **Aim assist** (Off / Low / Medium / High) — only runs during touch play. While you are actively dragging to aim, it gently pulls the crosshair toward the nearest target in a small cone and adds a light slowdown when the crosshair rests on a target. It never snaps, never takes over, and does not move the view on its own.
- **Auto-shoot** (off by default) — fires automatically while the crosshair is on a valid target and stops as soon as it leaves. Every weapon uses the normal fire-rate gate, so ammo is consumed, reloads trigger, and empty magazines reload just as they do with manual fire. Toggle it in Settings or with the AUTO button during touch play.

## Performance

**Graphics quality** (Auto / Low / Medium / High) controls render resolution, particle counts, the muzzle point light, the camera fill light, real-time shadows and HDR bloom:

- **Low** — caps the render pixel ratio at 1, cuts particles to 40%, disables the extra point lights and skips shot smoke. Default on phones. Light halos on the centre ceiling row and the rear screen stay on.
- **Medium** — pixel ratio up to 1.3, 72% particles, powder smoke after shots, and the full set of light halos, side-column glare, anamorphic streaks and the warm rear accent. Default on tablets.
- **High** — pixel ratio up to 1.6, full effects, a soft sun shadow map (PCF soft shadows) and an HDR bloom pass that makes the ceiling panels, target cores, tracers and muzzle flashes glow. Default on desktop.

Every tier gets procedural environment-map reflections (image-based lighting on metal and the polished floor), a height-based floor normal map (plate seams, rivets and brushed grain catch the lights), light atmospheric haze, a camera lens flare (soft core, anamorphic streak, halo ring and mirrored ghosts that follow the bright ceiling panels and rear screen, and fade out while scoped), baked contact shadows under pillars, crates and consoles, volumetric light shafts under the ceiling panels, soft contact shadows under targets and bots, ejected brass casings that bounce on the floor and scorch decals where missed shots hit walls or the floor. Rendering pauses automatically when the tab is hidden, the session pauses when focus is lost, and the auto quality governor steps down (high → medium → low) if frames stay slow.

## Progression

- XP after every session (score, accuracy, headshots, targets, completion, difficulty multiplier). Early exits grant scaled XP but never set records.
- Level-ups raise your rank from Initiate to Paragon and unlock new weapon skins at milestones (four finishes per weapon, including the standard one).
- Personal records per mode and per weapon, session history, overall accuracy, best reaction time, best combo and training time.
- Everything is stored locally in `localStorage` under `vector.profile.v1`. Resetting progress is available in Settings.

## Settings

Mouse sensitivity, ADS sensitivity, FOV, control scheme, aim assist, auto-shoot, Toggle ADS, skip countdown, touch sensitivity, joystick size, button size, button opacity, control layout (right- or left-handed), HUD layout (standard or compact), graphics quality, crosshair colour / length / thickness / gap / centre dot / outline plus three quick presets, hit sounds, screen shake, damage numbers, and four independent volume channels (master, weapons & feedback, UI, ambient).

Quality-of-life extras: live sensitivity, FOV and master volume sliders in the pause menu; export and import of the whole profile as a JSON backup (Local data card); a Copy summary button and Enter-to-retry on the results screen; the last-used weapon class loadout and keybinds are saved with the profile.

## Architecture

```
src/
  App.tsx            screen state, progression, results plumbing, control scheme
  game/
    engine.ts        GameEngine: loop, input, pointer lock, touch input, weapons, modes, scoring, assists
    device.ts        device detection, control-scheme and quality resolution
    arena.ts         procedural training facility, light shafts, crates, shadow toggles
    environment.ts   procedural sky + PMREM environment map for reflections
    targets.ts       target + bot visuals and contact shadows
    weaponModels.ts  weapon factory, viewmodel poses, skins, reload animation
    weaponKit.ts     shared beveled geometry helpers, merged PartSet, weapon + glove materials
    weaponParts.ts   rails, sights, scopes, muzzle devices, trigger parts, gloved hands
    weaponAR.ts / weaponSMG.ts / weaponMarksman.ts / weaponSniper.ts / weaponRevolver.ts
                     per-class weapon builders (stock, long barrel, extended mag, suppressor variants)
    textures.ts      canvas-generated textures (floor + roughness, screen, shafts, scorch, crate, blobs, polymer, lens)
    fx.ts            pooled particles, rings, tracers, casings, smoke, decals, muzzle light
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
