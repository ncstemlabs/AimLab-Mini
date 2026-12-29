export type ModeId = 'volley' | 'precision' | 'tracking' | 'reaction' | 'flick' | 'arena' | 'gauntlet' | 'duel';
export type WeaponClass = 'ar' | 'smg' | 'marksman' | 'sniper' | 'cannon';
export type WeaponId =
  | 'lumen'
  | 'torque'
  | 'cascade'
  | 'relay'
  | 'drift'
  | 'pulse'
  | 'tether'
  | 'glint'
  | 'tempo'
  | 'cadence'
  | 'stanza'
  | 'quill'
  | 'zenith'
  | 'meridian'
  | 'parallax'
  | 'solstice'
  | 'ember'
  | 'flint'
  | 'sable'
  | 'quartz';
export type DifficultyId = 'beginner' | 'normal' | 'hard' | 'insane' | 'demon' | 'custom';
export type ControlScheme = 'auto' | 'touch' | 'desktop';
export type AimAssistLevel = 'off' | 'low' | 'medium' | 'high';
export type TouchLayout = 'right' | 'left';
export type HudLayout = 'standard' | 'compact';
export type GraphicsQuality = 'auto' | 'low' | 'medium' | 'high';
export type QualityLevel = 'low' | 'medium' | 'high';

/** Keyboard actions the player can rebind. */
export type KeybindAction =
  | 'forward'
  | 'back'
  | 'left'
  | 'right'
  | 'jump'
  | 'crouch'
  | 'slide'
  | 'reload'
  | 'nextWeapon'
  | 'prevWeapon'
  | 'slot1'
  | 'slot2'
  | 'slot3'
  | 'slot4';
export type Keybinds = Record<KeybindAction, string>;

/** Touch buttons that can be moved in the layout editor. */
export type TouchButtonId = 'fire' | 'ads' | 'auto' | 'jump' | 'reload' | 'swap' | 'crouch' | 'slide' | 'pause';
export interface TouchPoint {
  /** Fraction of viewport width (0..1) at the button center. */
  x: number;
  /** Fraction of viewport height (0..1) at the button center. */
  y: number;
}
export type TouchButtonPositions = Partial<Record<TouchButtonId, TouchPoint>>;
export type TouchButtonPreset = 'default' | 'compact' | 'claw' | 'custom';

export interface CustomDifficulty {
  size: number;
  speed: number;
  spawnRate: number;
  count: number;
  duration: number;
  botDifficulty: number;
}

export interface ResolvedDifficulty {
  id: DifficultyId;
  name: string;
  sizeMult: number;
  speedMult: number;
  spawnRateMult: number;
  count: number;
  botDifficulty: number;
  coreRatio: number;
  scoreMult: number;
  xpMult: number;
  duration: number;
  custom: boolean;
}

export interface CrosshairSettings {
  color: string;
  length: number;
  thickness: number;
  gap: number;
  dot: boolean;
  /** Dark outline behind the crosshair so it stays readable on bright walls. */
  outline: boolean;
}

export interface Settings {
  sensitivity: number;
  adsSensitivity: number;
  fov: number;
  crosshair: CrosshairSettings;
  hitSounds: boolean;
  screenShake: boolean;
  damageNumbers: boolean;
  volMaster: number;
  volWeapons: number;
  volUi: number;
  volAmbient: number;
  // controls + mobile
  controlScheme: ControlScheme;
  aimAssist: AimAssistLevel;
  autoShoot: boolean;
  touchSensitivity: number;
  touchAdsSensitivity: number;
  joystickSize: number;
  buttonSize: number;
  buttonOpacity: number;
  touchLayout: TouchLayout;
  touchButtonPreset: TouchButtonPreset;
  touchButtonPos: TouchButtonPositions;
  hudLayout: HudLayout;
  graphicsQuality: GraphicsQuality;
  vibration: boolean;
  showFps: boolean;
  /** Go straight from the start action to live play with no 3-2-1 countdown. */
  skipCountdown: boolean;
  /** Right-click toggles aim down sights instead of holding it. */
  adsToggle: boolean;
  keybinds: Keybinds;
}

export interface SkinDef {
  id: string;
  name: string;
  unlockLevel: number;
  body: number;
  secondary: number;
  accent: number;
  metalness: number;
  roughness: number;
}

export interface WeaponDef {
  id: WeaponId;
  class: WeaponClass;
  /** Slot inside the weapon class (1-4). */
  slot: number;
  name: string;
  role: string;
  description: string;
  auto: boolean;
  rpm: number;
  fireInterval: number;
  cycleTime: number;
  damage: number;
  headMult: number;
  magSize: number;
  reloadTime: number;
  hipSpread: number;
  adsSpread: number;
  bloomPerShot: number;
  maxBloom: number;
  bloomRecover: number;
  recoilPitch: number;
  recoilYaw: number;
  recoilRecover: number;
  adsZoom: number;
  moveMult: number;
  adsMoveMult: number;
  kickBack: number;
  shake: number;
  scoped: boolean;
  stats: { damage: number; fireRate: number; accuracy: number; control: number; mobility: number };
  bestFor: ModeId[];
  skins: SkinDef[];
}

export interface ModeDef {
  id: ModeId;
  name: string;
  tagline: string;
  description: string;
  duration: number;
  accent: string;
  tips: string[];
  expectedKpm: number;
  expectedCombo: number;
}

export interface SessionConfig {
  mode: ModeId;
  difficulty: ResolvedDifficulty;
  weapon: WeaponId;
  skins: Record<WeaponId, string>;
  settings: Settings;
  duration: number;
  /** True when the session runs on the touch control scheme (no pointer lock). */
  touch: boolean;
}

export type EnginePhase = 'menu' | 'awaiting' | 'countdown' | 'playing' | 'paused' | 'ended';

export interface HudState {
  phase: EnginePhase;
  mode: ModeId;
  difficultyName: string;
  custom: boolean;
  duration: number;
  timeLeft: number;
  elapsed: number;
  score: number;
  combo: number;
  comboMult: number;
  kills: number;
  shots: number;
  accuracy: number;
  ammo: number;
  magSize: number;
  infiniteAmmo: boolean;
  health: number;
  maxHealth: number;
  downSeconds: number;
  reloading: boolean;
  reloadProgress: number;
  weapon: WeaponId;
  weaponName: string;
  weaponSkin: string;
  reactionLast: number | null;
  reactionAvg: number | null;
  scoped: boolean;
  adaptive: number;
  fps: number;
  /** Aim-down-sights blend is past halfway. */
  ads: boolean;
  /** Auto-shoot setting is on. */
  autoShoot: boolean;
  /** Auto-shoot fired on the last frame. */
  autoShooting: boolean;
  /** Player is crouched (held or toggled). */
  crouching: boolean;
  /** Player is sliding. */
  sliding: boolean;
  /** This session counts as assisted (touch aim assist or auto-shoot). */
  assisted: boolean;
  /** Graphics tier the engine is running right now. */
  quality: QualityLevel;
  /** Current wave (Gauntlet) or stage (Duel). */
  wave?: number;
  /** Enemies left in the current wave, including ones still arriving. */
  waveEnemies?: number;
  /** Total enemies in the current wave. */
  waveTotal?: number;
  /** Seconds until the next wave starts (0 while a wave is live). */
  waveBreak?: number;
  /** Spare magazines left (wave modes only). */
  reserve?: number;
  /** Spare magazine capacity (wave modes only). */
  reserveMax?: number;
}

export interface SessionResult {
  mode: ModeId;
  difficultyId: DifficultyId;
  difficultyName: string;
  scoreMult: number;
  xpMult: number;
  completed: boolean;
  durationSec: number;
  timePlayed: number;
  score: number;
  kills: number;
  shots: number;
  hits: number;
  accuracy: number;
  headshots: number;
  headshotPct: number;
  bestCombo: number;
  avgReactionMs: number | null;
  bestReactionMs: number | null;
  expired: number;
  premature: number;
  weaponScores: Partial<Record<WeaponId, number>>;
  weaponKills: Partial<Record<WeaponId, number>>;
  weaponShots: Partial<Record<WeaponId, number>>;
  weaponHits: Partial<Record<WeaponId, number>>;
  primaryWeapon: WeaponId;
  startWeapon: WeaponId;
  skinId: string;
  /** Aim assist level used for this run. */
  assistLevel: AimAssistLevel;
  /** Auto-shoot was on for this run. */
  autoShoot: boolean;
  /** True when aim assist (on touch) or auto-shoot was active. */
  assisted: boolean;
  touch: boolean;
  /** Waves or stages fully cleared in wave modes. */
  wavesCleared?: number;
}

export interface ModeRecord {
  score: number;
  accuracy: number;
  headshotPct: number;
  kills: number;
  weapon: WeaponId;
  difficulty: DifficultyId;
  date: number;
}

export interface WeaponRecord {
  score: number;
  kills: number;
  accuracy: number;
  date: number;
}

export interface HistoryEntry {
  mode: ModeId;
  weapon: WeaponId;
  difficulty: DifficultyId;
  score: number;
  accuracy: number;
  headshotPct: number;
  kills: number;
  timePlayed: number;
  completed: boolean;
  date: number;
  assist?: AimAssistLevel;
  autoShoot?: boolean;
  assisted?: boolean;
}

export interface ProfileFlags {
  touchGuideSeen: boolean;
  portraitOk: boolean;
}

export interface Profile {
  version: number;
  xp: number;
  settings: Settings;
  flags: ProfileFlags;
  selected: {
    mode: ModeId;
    weapon: WeaponId;
    difficulty: DifficultyId;
    custom: CustomDifficulty;
  };
  skins: Record<WeaponId, string>;
  stats: {
    totalKills: number;
    totalShots: number;
    totalHits: number;
    totalHeadshots: number;
    bestReactionMs: number | null;
    highestScore: number;
    bestCombo: number;
    totalTimeSec: number;
    sessions: number;
    completedSessions: number;
  };
  records: {
    modes: Partial<Record<ModeId, ModeRecord>>;
    weapons: Partial<Record<WeaponId, WeaponRecord>>;
    /** Best runs that used aim assist or auto-shoot, kept apart from clean records. */
    assistedModes: Partial<Record<ModeId, ModeRecord>>;
    assistedWeapons: Partial<Record<WeaponId, WeaponRecord>>;
  };
  history: HistoryEntry[];
}

export interface UnlockInfo {
  level: number;
  weapon: WeaponId;
  skinId: string;
  weaponName: string;
  skinName: string;
}

export interface ResultBreakdown {
  accuracy: number;
  speed: number;
  precision: number;
  consistency: number;
  overall: number;
  grade: string;
}

export interface ResultView extends SessionResult {
  xpGained: number;
  xpBase: number;
  xpAccuracy: number;
  xpHeadshot: number;
  xpKills: number;
  xpCompletion: number;
  prevBest: number | null;
  isPB: boolean;
  pbDelta: number;
  prevLevel: number;
  newLevel: number;
  leveledUp: boolean;
  levelInto: number;
  levelNeed: number;
  xpAnimFrom: number; // fraction of level bar before session
  xpAnimTo: number; // fraction after session
  newUnlocks: UnlockInfo[];
  breakdown: ResultBreakdown;
  historyScores: { score: number; current: boolean }[];
  modeRecord?: ModeRecord;
  weaponRecord?: WeaponRecord;
}
