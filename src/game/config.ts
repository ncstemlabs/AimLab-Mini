import type {
  CustomDifficulty,
  DifficultyId,
  Keybinds,
  ModeDef,
  ModeId,
  Profile,
  ResolvedDifficulty,
  Settings,
  UnlockInfo,
  WeaponClass,
  WeaponId,
} from './types';
import { detectDeviceKind, type DeviceKind } from './device';
import { DEFAULT_KEYBINDS } from './keybinds';
import { WEAPONS, WEAPON_CLASSES, WEAPON_CLASS_ORDER, WEAPON_ORDER, classWeapons, weaponsInClass } from './weaponData';

export { WEAPONS, WEAPON_CLASSES, WEAPON_CLASS_ORDER, WEAPON_ORDER, classWeapons, weaponsInClass };

export const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
export const hexToCss = (n: number) => `#${n.toString(16).padStart(6, '0')}`;
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const easeOutCubic = (t: number) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
export const easeInOutQuad = (t: number) => {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
};
export const rand = (min: number, max: number) => min + Math.random() * (max - min);
export const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

export const MODE_ORDER: ModeId[] = ['volley', 'precision', 'tracking', 'reaction', 'flick', 'arena', 'gauntlet', 'duel'];

export const MODES: Record<ModeId, ModeDef> = {
  volley: {
    id: 'volley',
    name: 'Volley',
    tagline: 'Raw speed and click accuracy.',
    description:
      'Break static targets as fast as you can. Every target falls into a fresh spawn, and the grid tightens every twenty seconds.',
    duration: 60,
    accent: '#3f8cff',
    tips: ['Chain kills to raise your combo', 'Core hits count as headshots', 'Speed bonus rewards instant flicks'],
    expectedKpm: 52,
    expectedCombo: 18,
  },
  precision: {
    id: 'precision',
    name: 'Precision',
    tagline: 'Small targets. Zero slop.',
    description:
      'Micro targets at mixed distances. Far and tiny targets pay more. Every miss costs points and breaks your combo.',
    duration: 60,
    accent: '#dbe7f7',
    tips: ['Misses deduct points', 'Small far targets score the most', 'Aim for the bright core'],
    expectedKpm: 22,
    expectedCombo: 10,
  },
  tracking: {
    id: 'tracking',
    name: 'Tracking',
    tagline: 'Sticky aim under pressure.',
    description:
      'Keep your crosshair glued to a moving target. You get the Drift with unlimited ammo: no reloads and no weapon swaps. Motion shifts from clean lines to curves and evasive paths. Damage becomes score.',
    duration: 60,
    accent: '#ff8a3d',
    tips: ['Fixed loadout: Drift with unlimited ammo', 'Every connecting shot builds score and combo', 'Core hits deal bonus damage'],
    expectedKpm: 6,
    expectedCombo: 26,
  },
  reaction: {
    id: 'reaction',
    name: 'Reaction',
    tagline: 'Milliseconds decide.',
    description:
      'Targets appear at random intervals at random spots. Hit them the instant they appear. Shots fired too early are penalised.',
    duration: 60,
    accent: '#ffb057',
    tips: ['Do not shoot before the target appears', 'Fast hits score far more', 'Difficulty adapts to your speed'],
    expectedKpm: 46,
    expectedCombo: 12,
  },
  flick: {
    id: 'flick',
    name: 'Flick',
    tagline: 'Snap. Confirm. Reset.',
    description:
      'Targets flash at wide angles and expire in about a second. The next target always lands far from the last one. Snap onto it before the ring closes.',
    duration: 60,
    accent: '#5ab4ff',
    tips: ['Wider flicks pay more points', 'Fast kills earn a time bonus', 'Targets shrink as the session ramps'],
    expectedKpm: 42,
    expectedCombo: 14,
  },
  arena: {
    id: 'arena',
    name: 'Arena',
    tagline: 'Full combat simulation.',
    description:
      'Eliminate strafing, jumping and aggressive training bots with real weapon damage. Bots regenerate health and shoot back after a short charge-up. Stay moving and finish them quickly.',
    duration: 90,
    accent: '#ff6b4a',
    tips: ['Bots regenerate health when left alive', 'Bots telegraph shots: strafe or jump to dodge', 'Headshots deal bonus damage'],
    expectedKpm: 14,
    expectedCombo: 7,
  },
  gauntlet: {
    id: 'gauntlet',
    name: 'Gauntlet',
    tagline: 'Timed waves. Hunters that fight back.',
    description:
      'Survive escalating waves of hunter bots. They sprint, slide, crouch and fire in bursts. Waves 1 to 3 send one hunter, waves 4 to 8 send two, and later waves send even more. Fallen hunters drop health and spare ammo. Clear a wave to earn bonus score and a small patch-up.',
    duration: 150,
    accent: '#ff8a3d',
    tips: ['Walk over dropped health packs and ammo boxes to collect them', 'Hunters slide when shot: lead your aim low', 'Reloads use spare mags. Pick up ammo boxes to restock'],
    expectedKpm: 10,
    expectedCombo: 8,
  },
  duel: {
    id: 'duel',
    name: 'Duel',
    tagline: 'One warden. Every stage hits harder.',
    description:
      'Face a single elite warden one on one. Each stage it returns with more health, more speed and tighter bursts. Read its slides and crouches, and grab the health and ammo it drops between stages.',
    duration: 90,
    accent: '#b47bff',
    tips: ['The warden drops a health pack and an ammo box on every defeat', 'Each new stage adds health, speed and damage', 'Aim at the low head when it crouches or slides'],
    expectedKpm: 5,
    expectedCombo: 6,
  },
};

/** Modes with a fixed loadout ignore the selected starting weapon. */
export interface FixedLoadout {
  weapon: WeaponId;
  infiniteAmmo: boolean;
}
export const FIXED_MODE_LOADOUT: Partial<Record<ModeId, FixedLoadout>> = {
  tracking: { weapon: 'drift', infiniteAmmo: true },
};
export function isFixedLoadout(mode: ModeId): boolean {
  return !!FIXED_MODE_LOADOUT[mode];
}
export function weaponForMode(mode: ModeId, selected: WeaponId): WeaponId {
  return FIXED_MODE_LOADOUT[mode]?.weapon ?? selected;
}
export function modeHasInfiniteAmmo(mode: ModeId): boolean {
  return FIXED_MODE_LOADOUT[mode]?.infiniteAmmo === true;
}

/** Weapons you can switch between inside a session: the selected weapon's class (or the fixed loadout). */
export function sessionWeapons(mode: ModeId, selected: WeaponId): WeaponId[] {
  const fixed = FIXED_MODE_LOADOUT[mode];
  if (fixed) return [fixed.weapon];
  return classWeapons(selected);
}

export function getSkin(weapon: WeaponId, skinId: string) {
  const list = WEAPONS[weapon].skins;
  return list.find((s) => s.id === skinId) ?? list[0];
}

export interface DifficultyDef {
  id: Exclude<DifficultyId, 'custom'>;
  name: string;
  tagline: string;
  sizeMult: number;
  speedMult: number;
  spawnRateMult: number;
  count: number;
  botDifficulty: number;
  coreRatio: number;
  scoreMult: number;
  xpMult: number;
}

export const DIFFICULTY_ORDER: DifficultyDef['id'][] = ['beginner', 'normal', 'hard', 'insane', 'demon'];

export const DIFFICULTIES: Record<DifficultyDef['id'], DifficultyDef> = {
  beginner: {
    id: 'beginner',
    name: 'Beginner',
    tagline: 'Learn the ropes. Generous targets and slow patterns.',
    sizeMult: 1.3,
    speedMult: 0.65,
    spawnRateMult: 0.8,
    count: 3,
    botDifficulty: 0.6,
    coreRatio: 0.4,
    scoreMult: 0.7,
    xpMult: 0.7,
  },
  normal: {
    id: 'normal',
    name: 'Normal',
    tagline: 'The standard protocol. Balanced for steady progress.',
    sizeMult: 1.0,
    speedMult: 1.0,
    spawnRateMult: 1.0,
    count: 4,
    botDifficulty: 1.0,
    coreRatio: 0.34,
    scoreMult: 1.0,
    xpMult: 1.0,
  },
  hard: {
    id: 'hard',
    name: 'Hard',
    tagline: 'Smaller, faster, tighter. Combos start to matter.',
    sizeMult: 0.86,
    speedMult: 1.3,
    spawnRateMult: 1.2,
    count: 5,
    botDifficulty: 1.45,
    coreRatio: 0.315,
    scoreMult: 1.3,
    xpMult: 1.25,
  },
  insane: {
    id: 'insane',
    name: 'Insane',
    tagline: 'Twitch speed. Tiny cores. No wasted motion.',
    sizeMult: 0.73,
    speedMult: 1.65,
    spawnRateMult: 1.45,
    count: 6,
    botDifficulty: 1.9,
    coreRatio: 0.29,
    scoreMult: 1.65,
    xpMult: 1.55,
  },
  demon: {
    id: 'demon',
    name: 'Demon',
    tagline: 'Brutal targets, erratic movement, maximum multipliers.',
    sizeMult: 0.6,
    speedMult: 2.05,
    spawnRateMult: 1.75,
    count: 7,
    botDifficulty: 2.5,
    coreRatio: 0.26,
    scoreMult: 2.1,
    xpMult: 2.0,
  },
};

export const DEFAULT_CUSTOM: CustomDifficulty = {
  size: 1.0,
  speed: 1.0,
  spawnRate: 1.0,
  count: 4,
  duration: 60,
  botDifficulty: 1.0,
};

export const CUSTOM_LIMITS = {
  size: { min: 0.5, max: 1.6, step: 0.01 },
  speed: { min: 0.4, max: 2.2, step: 0.05 },
  spawnRate: { min: 0.5, max: 2.0, step: 0.05 },
  count: { min: 2, max: 8, step: 1 },
  duration: { min: 15, max: 180, step: 5 },
  botDifficulty: { min: 0.4, max: 2.6, step: 0.05 },
};

export function customRating(c: CustomDifficulty): number {
  return 0.3 * (1 / c.size) + 0.25 * c.speed + 0.2 * c.spawnRate + 0.25 * c.botDifficulty;
}

export function resolveDifficulty(id: DifficultyId, custom: CustomDifficulty, mode: ModeId): ResolvedDifficulty {
  if (id !== 'custom') {
    const d = DIFFICULTIES[id];
    return {
      id: d.id,
      name: d.name,
      sizeMult: d.sizeMult,
      speedMult: d.speedMult,
      spawnRateMult: d.spawnRateMult,
      count: d.count,
      botDifficulty: d.botDifficulty,
      coreRatio: d.coreRatio,
      scoreMult: d.scoreMult,
      xpMult: d.xpMult,
      duration: MODES[mode].duration,
      custom: false,
    };
  }
  const sizeMult = clamp(custom.size, CUSTOM_LIMITS.size.min, CUSTOM_LIMITS.size.max);
  const speedMult = clamp(custom.speed, CUSTOM_LIMITS.speed.min, CUSTOM_LIMITS.speed.max);
  const spawnRateMult = clamp(custom.spawnRate, CUSTOM_LIMITS.spawnRate.min, CUSTOM_LIMITS.spawnRate.max);
  const count = clamp(Math.round(custom.count), CUSTOM_LIMITS.count.min, CUSTOM_LIMITS.count.max);
  const botDifficulty = clamp(custom.botDifficulty, CUSTOM_LIMITS.botDifficulty.min, CUSTOM_LIMITS.botDifficulty.max);
  const duration = clamp(Math.round(custom.duration), CUSTOM_LIMITS.duration.min, CUSTOM_LIMITS.duration.max);
  const rating = 0.3 * (1 / sizeMult) + 0.25 * speedMult + 0.2 * spawnRateMult + 0.25 * botDifficulty;
  const scoreMult = Math.round(clamp(0.4 + 0.6 * rating, 0.55, 2.4) * 100) / 100;
  const xpMult = Math.round(clamp(0.35 + 0.65 * rating, 0.5, 2.2) * 100) / 100;
  const coreRatio = clamp(0.26 + 0.08 * sizeMult, 0.2, 0.42);
  return {
    id: 'custom',
    name: 'Custom',
    sizeMult,
    speedMult,
    spawnRateMult,
    count,
    botDifficulty,
    coreRatio,
    scoreMult,
    xpMult,
    duration,
    custom: true,
  };
}

/* ---------------- Progression ---------------- */

export function xpForNext(level: number): number {
  return 450 + (level - 1) * 260;
}

export function levelInfo(xp: number): { level: number; into: number; need: number } {
  let level = 1;
  let rem = Math.max(0, Math.floor(xp));
  while (rem >= xpForNext(level)) {
    rem -= xpForNext(level);
    level++;
    if (level > 500) break;
  }
  return { level, into: rem, need: xpForNext(level) };
}

const RANK_NAMES = [
  'Initiate',
  'Rookie',
  'Operative',
  'Marksman',
  'Sharpshooter',
  'Specialist',
  'Veteran',
  'Elite',
  'Master',
  'Grandmaster',
  'Ace',
  'Apex',
  'Legend',
  'Mythic',
  'Immortal',
  'Paragon',
];

export function rankForLevel(level: number): string {
  return RANK_NAMES[Math.min(Math.max(0, level - 1), RANK_NAMES.length - 1)];
}

export function isSkinUnlocked(unlockLevel: number, level: number): boolean {
  return level >= unlockLevel;
}

export const UNLOCK_SCHEDULE: UnlockInfo[] = WEAPON_ORDER.flatMap((wid) =>
  WEAPONS[wid].skins
    .filter((s) => s.unlockLevel > 1)
    .map((s) => ({ level: s.unlockLevel, weapon: wid, skinId: s.id, weaponName: WEAPONS[wid].name, skinName: s.name })),
).sort((a, b) => a.level - b.level || a.weaponName.localeCompare(b.weaponName));

export function unlockedForLevels(fromLevelExclusive: number, toLevelInclusive: number): UnlockInfo[] {
  return UNLOCK_SCHEDULE.filter((u) => u.level > fromLevelExclusive && u.level <= toLevelInclusive);
}

export const TOTAL_SKINS = WEAPON_ORDER.reduce((n, id) => n + WEAPONS[id].skins.length, 0);

/* ---------------- Defaults ---------------- */

export const DEFAULT_SETTINGS: Settings = {
  sensitivity: 1.0,
  adsSensitivity: 1.0,
  fov: 80,
  crosshair: { color: '#e9f2ff', length: 10, thickness: 2, gap: 5, dot: true, outline: true },
  hitSounds: true,
  screenShake: true,
  damageNumbers: true,
  volMaster: 0.8,
  volWeapons: 0.8,
  volUi: 0.65,
  volAmbient: 0.45,
  controlScheme: 'auto',
  aimAssist: 'off',
  autoShoot: false,
  touchSensitivity: 1.0,
  touchAdsSensitivity: 1.0,
  joystickSize: 1.0,
  buttonSize: 1.0,
  buttonOpacity: 0.72,
  touchLayout: 'right',
  touchButtonPreset: 'default',
  touchButtonPos: {},
  hudLayout: 'standard',
  graphicsQuality: 'auto',
  vibration: true,
  showFps: false,
  skipCountdown: false,
  adsToggle: false,
  keybinds: { ...DEFAULT_KEYBINDS } as Keybinds,
};

function defaultSkins(): Record<WeaponId, string> {
  const out = {} as Record<WeaponId, string>;
  for (const id of WEAPON_ORDER) out[id] = 'standard';
  return out;
}

export function defaultProfile(): Profile {
  return {
    version: 3,
    xp: 0,
    settings: defaultSettings(),
    flags: { touchGuideSeen: false, portraitOk: false },
    selected: {
      mode: 'volley',
      weapon: 'lumen',
      difficulty: 'normal',
      custom: { ...DEFAULT_CUSTOM },
    },
    skins: defaultSkins(),
    stats: {
      totalKills: 0,
      totalShots: 0,
      totalHits: 0,
      totalHeadshots: 0,
      bestReactionMs: null,
      highestScore: 0,
      bestCombo: 0,
      totalTimeSec: 0,
      sessions: 0,
      completedSessions: 0,
    },
    records: { modes: {}, weapons: {}, assistedModes: {}, assistedWeapons: {} },
    history: [],
  };
}

/** Device-aware defaults: touch devices start with light aim assist and auto-shoot still off. */
export function defaultSettings(device: DeviceKind = detectDeviceKind()): Settings {
  return {
    ...DEFAULT_SETTINGS,
    crosshair: { ...DEFAULT_SETTINGS.crosshair },
    touchButtonPos: {},
    keybinds: { ...DEFAULT_KEYBINDS },
    aimAssist: device === 'desktop' ? 'off' : 'low',
  };
}

export const CROSSHAIR_COLORS = ['#e9f2ff', '#4da3ff', '#ff8a3d', '#5dffa8', '#ff5a6a', '#ffe14d'];

export type { WeaponClass };
