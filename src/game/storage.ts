import { DEFAULT_CUSTOM, DEFAULT_SETTINGS, DIFFICULTIES, MODES, WEAPONS, defaultProfile, getSkin, isSkinUnlocked, levelInfo } from './config';
import type { DifficultyId, ModeId, ModeRecord, Profile, WeaponId, WeaponRecord } from './types';

const STORAGE_KEY = 'vector.profile.v1';

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

export function sanitizeProfile(raw: unknown): Profile {
  const base = defaultProfile();
  if (!isObj(raw)) return base;

  const num = (v: unknown, fallback: number, min: number, max: number) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : fallback;
  const oneOf = <T extends string>(v: unknown, allowed: readonly T[], fallback: T): T =>
    typeof v === 'string' && (allowed as readonly string[]).includes(v) ? (v as T) : fallback;

  if (typeof raw.xp === 'number' && Number.isFinite(raw.xp)) base.xp = Math.max(0, Math.floor(raw.xp));

  // settings
  if (isObj(raw.settings)) {
    const s = raw.settings;
    base.settings.sensitivity = num(s.sensitivity, base.settings.sensitivity, 0.1, 4);
    base.settings.adsSensitivity = num(s.adsSensitivity, base.settings.adsSensitivity, 0.2, 1.8);
    base.settings.fov = num(s.fov, base.settings.fov, 60, 110);
    base.settings.hitSounds = typeof s.hitSounds === 'boolean' ? s.hitSounds : base.settings.hitSounds;
    base.settings.screenShake = typeof s.screenShake === 'boolean' ? s.screenShake : base.settings.screenShake;
    base.settings.damageNumbers = typeof s.damageNumbers === 'boolean' ? s.damageNumbers : base.settings.damageNumbers;
    base.settings.volMaster = num(s.volMaster, base.settings.volMaster, 0, 1);
    base.settings.volWeapons = num(s.volWeapons, base.settings.volWeapons, 0, 1);
    base.settings.volUi = num(s.volUi, base.settings.volUi, 0, 1);
    base.settings.volAmbient = num(s.volAmbient, base.settings.volAmbient, 0, 1);
    base.settings.controlScheme = oneOf(s.controlScheme, ['auto', 'touch', 'desktop'] as const, base.settings.controlScheme);
    base.settings.aimAssist = oneOf(s.aimAssist, ['off', 'low', 'medium', 'high'] as const, base.settings.aimAssist);
    base.settings.autoShoot = typeof s.autoShoot === 'boolean' ? s.autoShoot : base.settings.autoShoot;
    base.settings.touchSensitivity = num(s.touchSensitivity, base.settings.touchSensitivity, 0.3, 2.5);
    base.settings.joystickSize = num(s.joystickSize, base.settings.joystickSize, 0.7, 1.5);
    base.settings.buttonSize = num(s.buttonSize, base.settings.buttonSize, 0.7, 1.5);
    base.settings.buttonOpacity = num(s.buttonOpacity, base.settings.buttonOpacity, 0.25, 1);
    base.settings.touchLayout = oneOf(s.touchLayout, ['right', 'left'] as const, base.settings.touchLayout);
    base.settings.hudLayout = oneOf(s.hudLayout, ['standard', 'compact'] as const, base.settings.hudLayout);
    base.settings.graphicsQuality = oneOf(s.graphicsQuality, ['auto', 'low', 'medium', 'high'] as const, base.settings.graphicsQuality);
    if (isObj(s.crosshair)) {
      const c = s.crosshair;
      base.settings.crosshair.color = typeof c.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(c.color) ? c.color : base.settings.crosshair.color;
      base.settings.crosshair.length = num(c.length, base.settings.crosshair.length, 2, 18);
      base.settings.crosshair.thickness = num(c.thickness, base.settings.crosshair.thickness, 1, 5);
      base.settings.crosshair.gap = num(c.gap, base.settings.crosshair.gap, 0, 16);
      base.settings.crosshair.dot = typeof c.dot === 'boolean' ? c.dot : base.settings.crosshair.dot;
    }
  }

  // selected
  if (isObj(raw.selected)) {
    const sel = raw.selected;
    if (sel.mode === 'volley' || sel.mode === 'precision' || sel.mode === 'tracking' || sel.mode === 'reaction' || sel.mode === 'flick' || sel.mode === 'arena') {
      base.selected.mode = sel.mode;
    }
    if (sel.weapon === 'lumen' || sel.weapon === 'tempo' || sel.weapon === 'ember' || sel.weapon === 'drift' || sel.weapon === 'zenith') {
      base.selected.weapon = sel.weapon;
    }
    if (sel.difficulty === 'beginner' || sel.difficulty === 'normal' || sel.difficulty === 'hard' || sel.difficulty === 'insane' || sel.difficulty === 'demon' || sel.difficulty === 'custom') {
      base.selected.difficulty = sel.difficulty;
    }
    if (isObj(sel.custom)) {
      const c = sel.custom;
      base.selected.custom = {
        size: num(c.size, DEFAULT_CUSTOM.size, 0.5, 1.6),
        speed: num(c.speed, DEFAULT_CUSTOM.speed, 0.4, 2.2),
        spawnRate: num(c.spawnRate, DEFAULT_CUSTOM.spawnRate, 0.5, 2.0),
        count: Math.round(num(c.count, DEFAULT_CUSTOM.count, 2,8)),
        duration: Math.round(num(c.duration, DEFAULT_CUSTOM.duration, 15, 180)),
        botDifficulty: num(c.botDifficulty, DEFAULT_CUSTOM.botDifficulty, 0.4, 2.6),
      };
    }
  }

  // skins
  if (isObj(raw.skins)) {
    const level = levelInfo(base.xp).level;
    const skinsRaw = raw.skins;
    (Object.keys(base.skins) as (keyof typeof base.skins)[]).forEach((wid) => {
      const v = skinsRaw[wid];
      if (typeof v === 'string') {
        const skin = getSkin(wid, v);
        if (isSkinUnlocked(skin.unlockLevel, level)) base.skins[wid] = skin.id;
      }
    });
  }

  // stats
  if (isObj(raw.stats)) {
    const st = raw.stats;
    base.stats.totalKills = Math.max(0, Math.floor(num(st.totalKills, 0, 0, 1e12)));
    base.stats.totalShots = Math.max(0, Math.floor(num(st.totalShots, 0, 0, 1e12)));
    base.stats.totalHits = Math.max(0, Math.floor(num(st.totalHits, 0, 0, 1e12)));
    base.stats.totalHeadshots = Math.max(0, Math.floor(num(st.totalHeadshots, 0, 0, 1e12)));
    base.stats.bestReactionMs = typeof st.bestReactionMs === 'number' && Number.isFinite(st.bestReactionMs) && st.bestReactionMs > 0 ? st.bestReactionMs : null;
    base.stats.highestScore = Math.max(0, Math.floor(num(st.highestScore, 0, 0, 1e12)));
    base.stats.bestCombo = Math.max(0, Math.floor(num(st.bestCombo, 0, 0, 100000)));
    base.stats.totalTimeSec = Math.max(0, num(st.totalTimeSec, 0, 0, 1e12));
    base.stats.sessions = Math.max(0, Math.floor(num(st.sessions, 0, 0, 1e9)));
    base.stats.completedSessions = Math.max(0, Math.floor(num(st.completedSessions, 0, 0, 1e9)));
  }

  // records + history: every field is validated or replaced with a safe default
  const validWeapon = (v: unknown): v is WeaponId => typeof v === 'string' && v in WEAPONS;
  const validDifficulty = (v: unknown): v is DifficultyId => typeof v === 'string' && (v === 'custom' || v in DIFFICULTIES);

  if (isObj(raw.records)) {
    if (isObj(raw.records.modes)) {
      for (const [k, v] of Object.entries(raw.records.modes)) {
        if (!(k in base.records.modes) || !isObj(v)) continue;
        if (typeof v.score !== 'number' || !Number.isFinite(v.score) || v.score <= 0) continue;
        const fallback = base.records.modes[k as ModeId];
        const rec: ModeRecord = {
          score: Math.round(v.score),
          accuracy: num(v.accuracy, 0, 0, 1),
          headshotPct: num(v.headshotPct, 0, 0, 1),
          kills: Math.round(num(v.kills, 0, 0, 1e9)),
          weapon: validWeapon(v.weapon) ? v.weapon : fallback?.weapon ?? base.selected.weapon,
          difficulty: validDifficulty(v.difficulty) ? v.difficulty : fallback?.difficulty ?? 'normal',
          date: num(v.date, Date.now(), 0, 8.64e15),
        };
        base.records.modes[k as ModeId] = rec;
      }
    }
    if (isObj(raw.records.weapons)) {
      for (const [k, v] of Object.entries(raw.records.weapons)) {
        if (!(k in base.records.weapons) || !isObj(v)) continue;
        if (typeof v.score !== 'number' || !Number.isFinite(v.score) || v.score <= 0) continue;
        const rec: WeaponRecord = {
          score: Math.round(v.score),
          kills: Math.round(num(v.kills, 0, 0, 1e9)),
          accuracy: num(v.accuracy, 0, 0, 1),
          date: num(v.date, Date.now(), 0, 8.64e15),
        };
        base.records.weapons[k as WeaponId] = rec;
      }
    }
  }
  if (Array.isArray(raw.history)) {
    base.history = raw.history
      .filter((h): h is Record<string, unknown> => isObj(h) && typeof h.mode === 'string' && h.mode in MODES)
      .map((h) => ({
        mode: h.mode as ModeId,
        weapon: validWeapon(h.weapon) ? h.weapon : base.selected.weapon,
        difficulty: validDifficulty(h.difficulty) ? h.difficulty : ('normal' as DifficultyId),
        score: Math.round(num(h.score, 0, 0, 1e12)),
        accuracy: num(h.accuracy, 0, 0, 1),
        headshotPct: num(h.headshotPct, 0, 0, 1),
        kills: Math.round(num(h.kills, 0, 0, 1e9)),
        timePlayed: num(h.timePlayed, 0, 0, 1e6),
        completed: typeof h.completed === 'boolean' ? h.completed : false,
        date: num(h.date, 0, 0, 8.64e15),
      }))
      .slice(-60);
  }

  return base;
}

export function loadProfile(): Profile {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultProfile();
    return sanitizeProfile(JSON.parse(raw));
  } catch {
    return defaultProfile();
  }
}

export function saveProfile(profile: Profile): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    /* storage may be unavailable in private mode — game still works in memory */
  }
}

export function clearProfile(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

export { DEFAULT_SETTINGS };
