import type {
  CustomDifficulty,
  DifficultyId,
  ModeDef,
  ModeId,
  Profile,
  ResolvedDifficulty,
  Settings,
  SkinDef,
  UnlockInfo,
  WeaponDef,
  WeaponId,
} from './types';
import { detectDeviceKind, type DeviceKind } from './device';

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

export const MODE_ORDER: ModeId[] = ['volley', 'precision', 'tracking', 'reaction', 'flick', 'arena'];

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
};

interface SkinBase {
  body: number;
  secondary: number;
  accent: number;
  metalness: number;
  roughness: number;
}

interface SkinExtra {
  id: string;
  name: string;
  unlockLevel: number;
  body: number;
  secondary: number;
  accent: number;
  metalness?: number;
  roughness?: number;
}

function makeSkins(standardName: string, base: SkinBase, extra: SkinExtra[]): SkinDef[] {
  return [
    { id: 'standard', name: standardName, unlockLevel: 1, ...base },
    ...extra.map((s) => ({
      id: s.id,
      name: s.name,
      unlockLevel: s.unlockLevel,
      body: s.body,
      secondary: s.secondary,
      accent: s.accent,
      metalness: s.metalness ?? base.metalness,
      roughness: s.roughness ?? base.roughness,
    })),
  ];
}

export const WEAPON_ORDER: WeaponId[] = ['lumen', 'tempo', 'ember', 'drift', 'zenith'];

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

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  lumen: {
    id: 'lumen',
    slot: 1,
    name: 'Lumen',
    role: 'Assault Rifle',
    description:
      'The balanced workhorse. Full-auto with moderate climb, reliable accuracy and a 30-round magazine. Forgiving enough to learn on, strong enough to main.',
    auto: true,
    rpm: 630,
    fireInterval: 60 / 630,
    cycleTime: 0,
    damage: 26,
    headMult: 2.0,
    magSize: 30,
    reloadTime: 2.05,
    hipSpread: 0.42,
    adsSpread: 0.1,
    bloomPerShot: 0.16,
    maxBloom: 1.6,
    bloomRecover: 5.5,
    recoilPitch: 0.62,
    recoilYaw: 0.24,
    recoilRecover: 9.5,
    adsZoom: 0.7,
    moveMult: 1.0,
    adsMoveMult: 0.62,
    kickBack: 0.055,
    shake: 0.35,
    scoped: false,
    stats: { damage: 55, fireRate: 68, accuracy: 76, control: 72, mobility: 74 },
    bestFor: ['volley', 'arena'],
    skins: makeSkins(
      'Obsidian',
      { body: 0x232830, secondary: 0x0d0f13, accent: 0x4da3ff, metalness: 0.75, roughness: 0.36 },
      [
        { id: 'cobalt', name: 'Cobalt', unlockLevel: 2, body: 0x1c3c70, secondary: 0x0c182c, accent: 0x8fd4ff, metalness: 0.7, roughness: 0.32 },
        { id: 'ivory', name: 'Ivory', unlockLevel: 7, body: 0xd8d5ca, secondary: 0x25282e, accent: 0xff8a3d, metalness: 0.35, roughness: 0.45 },
        { id: 'crimson', name: 'Crimson', unlockLevel: 13, body: 0x5c1822, secondary: 0x180b0e, accent: 0xff6a52, metalness: 0.6, roughness: 0.34 },
      ],
    ),
  },
  tempo: {
    id: 'tempo',
    slot: 2,
    name: 'Tempo',
    role: 'Precision Rifle',
    description:
      'Semi-automatic precision rifle. Two body hits or one clean headshot on most targets. Each shot kicks hard, so let the rifle settle between clicks.',
    auto: false,
    rpm: 310,
    fireInterval: 60 / 310,
    cycleTime: 0,
    damage: 72,
    headMult: 1.75,
    magSize: 10,
    reloadTime: 2.5,
    hipSpread: 0.95,
    adsSpread: 0.02,
    bloomPerShot: 0.5,
    maxBloom: 2.4,
    bloomRecover: 6,
    recoilPitch: 2.2,
    recoilYaw: 0.45,
    recoilRecover: 7.5,
    adsZoom: 0.52,
    moveMult: 0.95,
    adsMoveMult: 0.55,
    kickBack: 0.09,
    shake: 0.75,
    scoped: false,
    stats: { damage: 82, fireRate: 36, accuracy: 86, control: 48, mobility: 62 },
    bestFor: ['precision', 'arena'],
    skins: makeSkins(
      'Stealth',
      { body: 0x1d2229, secondary: 0x0c0e12, accent: 0x6aa9ff, metalness: 0.78, roughness: 0.38 },
      [
        { id: 'cobalt', name: 'Cobalt', unlockLevel: 5, body: 0x16335f, secondary: 0x0b1a30, accent: 0x7fd4ff },
        { id: 'ivory', name: 'Ivory', unlockLevel: 11, body: 0xdedbd2, secondary: 0x202329, accent: 0xffb03d, metalness: 0.35, roughness: 0.45 },
        { id: 'gilded', name: 'Gilded', unlockLevel: 15, body: 0x4d3b17, secondary: 0x1a1408, accent: 0xffcf66, metalness: 0.9, roughness: 0.24 },
      ],
    ),
  },
  ember: {
    id: 'ember',
    slot: 3,
    name: 'Ember',
    role: 'Hand Cannon',
    description:
      'Six rounds of pure stopping power. Semi-automatic, slow to fire and brutal on recoil. Rewards headshots and clean first-shot flicks.',
    auto: false,
    rpm: 200,
    fireInterval: 60 / 200,
    cycleTime: 0,
    damage: 112,
    headMult: 1.85,
    magSize: 6,
    reloadTime: 2.35,
    hipSpread: 0.75,
    adsSpread: 0.03,
    bloomPerShot: 0.9,
    maxBloom: 3,
    bloomRecover: 7,
    recoilPitch: 4.0,
    recoilYaw: 0.85,
    recoilRecover: 8.5,
    adsZoom: 0.72,
    moveMult: 1.03,
    adsMoveMult: 0.7,
    kickBack: 0.14,
    shake: 1.0,
    scoped: false,
    stats: { damage: 92, fireRate: 24, accuracy: 80, control: 34, mobility: 78 },
    bestFor: ['flick', 'reaction'],
    skins: makeSkins(
      'Gunmetal',
      { body: 0x1f242c, secondary: 0x0d0f13, accent: 0xff8a3d, metalness: 0.8, roughness: 0.34 },
      [
        { id: 'gilded', name: 'Gilded', unlockLevel: 4, body: 0x74571d, secondary: 0x241a08, accent: 0xffd36b, metalness: 0.92, roughness: 0.22 },
        { id: 'chrome', name: 'Chrome', unlockLevel: 10, body: 0xbac1ca, secondary: 0x2b3038, accent: 0x7fd0ff, metalness: 0.95, roughness: 0.16 },
        { id: 'royal', name: 'Royal', unlockLevel: 14, body: 0x2f2360, secondary: 0x120e25, accent: 0xb69cff, metalness: 0.7, roughness: 0.3 },
      ],
    ),
  },
  drift: {
    id: 'drift',
    slot: 4,
    name: 'Drift',
    role: 'Submachine Gun',
    description:
      'Extremely fast fire rate with high spread and a light feel. Made for close range and sticky tracking. Hold the trigger and ride the spray.',
    auto: true,
    rpm: 1080,
    fireInterval: 60 / 1080,
    cycleTime: 0,
    damage: 15,
    headMult: 1.6,
    magSize: 32,
    reloadTime: 1.65,
    hipSpread: 1.25,
    adsSpread: 0.42,
    bloomPerShot: 0.2,
    maxBloom: 2.8,
    bloomRecover: 8,
    recoilPitch: 0.3,
    recoilYaw: 0.34,
    recoilRecover: 13,
    adsZoom: 0.8,
    moveMult: 1.08,
    adsMoveMult: 0.72,
    kickBack: 0.035,
    shake: 0.22,
    scoped: false,
    stats: { damage: 38, fireRate: 98, accuracy: 44, control: 62, mobility: 96 },
    bestFor: ['tracking', 'volley'],
    skins: makeSkins(
      'Graphite',
      { body: 0x1c2026, secondary: 0x0b0d10, accent: 0x4da3ff, metalness: 0.7, roughness: 0.4 },
      [
        { id: 'cobalt', name: 'Cobalt', unlockLevel: 3, body: 0x183a6d, secondary: 0x0b1930, accent: 0x8fd4ff, metalness: 0.7, roughness: 0.34 },
        { id: 'volt', name: 'Volt', unlockLevel: 8, body: 0x1b2c14, secondary: 0x0a1207, accent: 0xb9ff5c, metalness: 0.55, roughness: 0.4 },
        { id: 'crimson', name: 'Crimson', unlockLevel: 12, body: 0x601722, secondary: 0x1a0a0d, accent: 0xff5a4d, metalness: 0.65, roughness: 0.36 },
      ],
    ),
  },
  zenith: {
    id: 'zenith',
    slot: 5,
    name: 'Zenith',
    role: 'Sniper',
    description:
      'One shot, one kill. Aiming down sights raises a 4x scope for pinpoint precision. Bolt cycle and reload are slow, so make every round count.',
    auto: false,
    rpm: 52,
    fireInterval: 1.15,
    cycleTime: 1.15,
    damage: 220,
    headMult: 2.0,
    magSize: 5,
    reloadTime: 3.1,
    hipSpread: 2.2,
    adsSpread: 0.015,
    bloomPerShot: 2.0,
    maxBloom: 4,
    bloomRecover: 4,
    recoilPitch: 5.5,
    recoilYaw: 0.35,
    recoilRecover: 6,
    adsZoom: 0.27,
    moveMult: 0.9,
    adsMoveMult: 0.45,
    kickBack: 0.18,
    shake: 1.6,
    scoped: true,
    stats: { damage: 100, fireRate: 8, accuracy: 98, control: 26, mobility: 46 },
    bestFor: ['precision', 'reaction'],
    skins: makeSkins(
      'Midnight',
      { body: 0x1a1f27, secondary: 0x0a0c10, accent: 0x5ab4ff, metalness: 0.82, roughness: 0.34 },
      [
        { id: 'frost', name: 'Frost', unlockLevel: 6, body: 0x9fb6c9, secondary: 0x1c2732, accent: 0xd8f1ff, metalness: 0.75, roughness: 0.28 },
        { id: 'solar', name: 'Solar', unlockLevel: 9, body: 0x5a3a12, secondary: 0x1c1106, accent: 0xffb23d, metalness: 0.85, roughness: 0.3 },
        { id: 'aurora', name: 'Aurora', unlockLevel: 16, body: 0x0f4a44, secondary: 0x08201e, accent: 0x5cffd0, metalness: 0.7, roughness: 0.3 },
      ],
    ),
  },
};

export const UNLOCK_SCHEDULE: UnlockInfo[] = WEAPON_ORDER.flatMap((wid) =>
  WEAPONS[wid].skins
    .filter((s) => s.unlockLevel > 1)
    .map((s) => ({ level: s.unlockLevel, weapon: wid, skinId: s.id, weaponName: WEAPONS[wid].name, skinName: s.name })),
).sort((a, b) => a.level - b.level);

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

export function unlockedForLevels(fromLevelExclusive: number, toLevelInclusive: number): UnlockInfo[] {
  return UNLOCK_SCHEDULE.filter((u) => u.level > fromLevelExclusive && u.level <= toLevelInclusive);
}

/* ---------------- Defaults ---------------- */

export const DEFAULT_SETTINGS: Settings = {
  sensitivity: 1.0,
  adsSensitivity: 1.0,
  fov: 80,
  crosshair: { color: '#e9f2ff', length: 10, thickness: 2, gap: 5, dot: true },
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
  joystickSize: 1.0,
  buttonSize: 1.0,
  buttonOpacity: 0.72,
  touchLayout: 'right',
  hudLayout: 'standard',
  graphicsQuality: 'auto',
};

/** Device-aware defaults: touch devices start with light aim assist and auto-shoot still off. */
export function defaultSettings(device: DeviceKind = detectDeviceKind()): Settings {
  return {
    ...DEFAULT_SETTINGS,
    crosshair: { ...DEFAULT_SETTINGS.crosshair },
    aimAssist: device === 'desktop' ? 'off' : 'low',
  };
}

export const CROSSHAIR_COLORS = ['#e9f2ff', '#4da3ff', '#ff8a3d', '#5dffa8', '#ff5a6a', '#ffe14d'];

export function defaultProfile(): Profile {
  return {
    version: 2,
    xp: 0,
    settings: defaultSettings(),
    selected: {
      mode: 'volley',
      weapon: 'lumen',
      difficulty: 'normal',
      custom: { ...DEFAULT_CUSTOM },
    },
    skins: { lumen: 'standard', tempo: 'standard', ember: 'standard', drift: 'standard', zenith: 'standard' },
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
    records: { modes: {}, weapons: {} },
    history: [],
  };
}
