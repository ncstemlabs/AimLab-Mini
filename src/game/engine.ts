import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import {
  MODES,
  WEAPONS,
  clamp,
  easeInOutQuad,
  easeOutCubic,
  getSkin,
  classWeapons,
  lerp,
  modeHasInfiniteAmmo,
  rand,
  sessionWeapons,
  weaponForMode,
} from './config';
import { DEFAULT_KEYBINDS } from './keybinds';
import type {
  CrosshairSettings,
  EnginePhase,
  HudState,
  KeybindAction,
  ModeId,
  QualityLevel,
  SessionConfig,
  SessionResult,
  Settings,
  WeaponClass,
  WeaponId,
} from './types';
import { detectDeviceKind, resolveQuality } from './device';
import { ARENA, buildArena, type ArenaHandle } from './arena';
import { ADS_SCALE, applySkinToModel, animateReload, buildAllWeaponModels, type WeaponModel } from './weaponModels';
import { WorldFX } from './fx';
import {
  TARGET_COLORS,
  createBotVisual,
  createGroundShadow,
  createPickupVisual,
  createTargetVisual,
  type BotVariant,
  type PickupKind,
  type PickupVisual,
  type BotVisual,
  type TargetVisual,
  type TargetVisualKind,
} from './targets';
import { audio, type GunKind } from './audio';
import { HudFX } from './hudfx';
import { createEnvironmentMap } from './environment';

const EYE = 1.7;
/** Crouch / slide camera heights and slide tuning. */
const CROUCH_EYE = 1.06;
const SLIDE_EYE = 0.9;
const SLIDE_TIME = 0.62;
const SLIDE_SPEED_START = 10.2;
const SLIDE_SPEED_END = 4.2;
const SLIDE_COOLDOWN = 1.1;
/** Portrait touch screens widen the vertical FOV until the sideways view is at least this wide (capped below). */
const MIN_TOUCH_HFOV = 76;
const MAX_TOUCH_VFOV = 118;
const SPAWN_POINT = new THREE.Vector3(0, 0, 7.5);
const SPAWN_EYE = new THREE.Vector3(0, EYE, 7.5);
const BOUNDS = { xMin: -18, xMax: 18, zMin: -5.2, zMax: 11.5 };
const BASE_SENS = 0.0022;
/** Touch drag sensitivity in radians per CSS pixel at sensitivity 1.0. */
const BASE_TOUCH_SENS = 0.0052;
/**
 * Touch aim assist per level. cone = max angular gap from the crosshair to a target edge (degrees),
 * pull = approach rate (1/s), max = angular speed cap (rad/s), slow = touch slowdown while on target.
 */
const AIM_ASSIST = {
  low: { cone: 4.5, pull: 2.4, max: 0.55, slow: 0.1 },
  medium: { cone: 7, pull: 4.2, max: 1.05, slow: 0.18 },
  high: { cone: 9.5, pull: 6.8, max: 1.75, slow: 0.28 },
} as const;
/** Arena balance: all combat tuning lives here. */
const BOT_TUNING = {
  playerHp: 100,
  regenDelay: 2.4,
  regenBaseRate: 0.1,
  regenRatePerDifficulty: 0.04,
  telegraph: 0.55,
  downTime: 1.8,
  downPenalty: 125,
  redeployInvuln: 1.2,
  startInvuln: 1.5,
  firstShotDelay: [1.9, 3.4] as const,
  hitChanceAggressive: 0.5,
  hitChanceStrafer: 0.38,
  damageAggressive: 9,
  damageStrafer: 7,
  shotGapAggressive: [2.4, 4.0] as const,
  shotGapStrafer: [3.2, 5.2] as const,
};

/** Wave modes (Gauntlet + Duel): hunter stats, drops, spare mags and wave pacing. */
const WAVE_TUNING = {
  reserveStart: 6,
  reserveMax: 8,
  ammoPickupMags: 2,
  healthPickup: 35,
  pickupLife: 26,
  waveClearHeal: 12,
  breakTime: 3.0,
  firstBreak: 1.4,
  spawnStagger: 0.65,
  hunterHp: 130,
  wardenHp: 360,
  hunterDamage: 10,
  wardenDamage: 14,
  slowReloadMult: 1.8,
} as const;

/** Player can roam the whole combat lane in the wave modes so dropped items can be picked up. */
const WAVE_BOUNDS = { xMin: -14.6, xMax: 14.6, zMin: -29.2, zMax: 11.5 } as const;
const FIGHT_MODES: readonly ModeId[] = ['arena', 'gauntlet', 'duel'];

const TRACERS: Record<WeaponClass, { color: number; radius: number; life: number }> = {
  ar: { color: 0x9fd0ff, radius: 0.009, life: 0.055 },
  smg: { color: 0xa8e4ff, radius: 0.007, life: 0.045 },
  marksman: { color: 0xffd9a8, radius: 0.011, life: 0.07 },
  sniper: { color: 0xfff1d6, radius: 0.019, life: 0.11 },
  cannon: { color: 0xffb066, radius: 0.014, life: 0.08 },
};

function initialAmmo(): Record<WeaponId, number> {
  const out = {} as Record<WeaponId, number>;
  (Object.keys(WEAPONS) as WeaponId[]).forEach((id) => {
    out[id] = WEAPONS[id].magSize;
  });
  return out;
}

export interface EngineCallbacks {
  onPhase(phase: EnginePhase): void;
  onHud(hud: HudState): void;
  onEnd(result: SessionResult): void;
  onLockError(message: string): void;
}

interface TrackingMotion {
  pattern: 'horizontal' | 'vertical' | 'circle' | 'diagonal' | 'figure8' | 'evasive';
  phaseT: number;
  center: THREE.Vector3;
  ax: number;
  ay: number;
  az: number;
  freqBase: number;
  dirSign: number;
  nextFlipAt: number;
  flipChance: number;
  nextSwitchAt: number;
  vx: number;
  vy: number;
  tgtX: number;
  tgtY: number;
  nextRetarget: number;
}

interface SphereTarget {
  id: number;
  kind: TargetVisualKind;
  pos: THREE.Vector3;
  radius: number;
  coreRatio: number;
  visual: TargetVisual;
  /** Soft blob shadow on the floor under the target. */
  shadow: THREE.Mesh;
  alive: boolean;
  spawnTime: number;
  bornAt: number;
  hp: number;
  maxHp: number;
  hasExpiry: boolean;
  expireAt: number;
  lifetime: number;
  entryAngle: number;
  dir: THREE.Vector3 | null;
  motion: TrackingMotion | null;
  seed: number;
}

interface BotEntity {
  id: number;
  variant: BotVariant;
  accent: number;
  pos: THREE.Vector3;
  visual: BotVisual;
  /** Soft blob shadow on the floor under the bot (all tiers; real sun shadows add on top at high). */
  shadow: THREE.Mesh;
  hp: number;
  maxHp: number;
  headR: number;
  spawnTime: number;
  bornAt: number;
  yaw: number;
  strafeDir: number;
  speed: number;
  turnInterval: number;
  nextTurnAt: number;
  nextJumpAt: number;
  tgtX: number;
  tgtZ: number;
  vy: number;
  jumping: boolean;
  walkT: number;
  seed: number;
  hitFlash: number;
  lastHitAt: number;
  nextShotAt: number;
  telegraphUntil: number;
  chargeStart: number;
  dead: boolean;
  /** Visual + hitbox size multiplier (1 for training bots and hunters, bigger for the warden). */
  build: number;
  /** 0..1 low-profile blend: 1 while crouched, 0.72 mid-slide. Lowers hitboxes and the head. */
  crouch: number;
  crouchOn: boolean;
  nextCrouchAt: number;
  crouchUntil: number;
  /** Remaining slide time in seconds (0 = not sliding). */
  slideT: number;
  /** 0..1 eased slide pose blend for the visual lean. */
  slidePose: number;
  slideCdUntil: number;
  slideVx: number;
  slideVz: number;
  /** Burst shots still queued in the current burst (hunters fire 3+ round bursts). */
  burstLeft: number;
  /** Wind-up length of the current burst shot (seconds). */
  telegraphDur: number;
  /** Wave or stage this hunter spawned in; drives the difficulty ramp. */
  wave: number;
  boss: boolean;
}

interface PickupEntity {
  id: number;
  kind: PickupKind;
  pos: THREE.Vector3;
  visual: PickupVisual;
  bornAt: number;
  expireAt: number;
  seed: number;
}

interface AssistTarget {
  x: number;
  y: number;
  z: number;
  gap: number;
}

interface RayHit {
  kind: 'sphere' | 'bot' | 'world';
  target: SphereTarget | null;
  bot: BotEntity | null;
  part: 'head' | 'body';
  t: number;
  point: THREE.Vector3;
}

interface SessionStats {
  score: number;
  shots: number;
  hits: number;
  headHits: number;
  kills: number;
  combo: number;
  bestCombo: number;
  expired: number;
  premature: number;
  reactionSamples: number[];
  bestReaction: number | null;
  weaponScores: Partial<Record<WeaponId, number>>;
  weaponKills: Partial<Record<WeaponId, number>>;
  weaponShots: Partial<Record<WeaponId, number>>;
  weaponHits: Partial<Record<WeaponId, number>>;
}

function emptyStats(): SessionStats {
  return {
    score: 0,
    shots: 0,
    hits: 0,
    headHits: 0,
    kills: 0,
    combo: 0,
    bestCombo: 0,
    expired: 0,
    premature: 0,
    reactionSamples: [],
    bestReaction: null,
    weaponScores: {},
    weaponKills: {},
    weaponShots: {},
    weaponHits: {},
  };
}

function emptyRayHit(): RayHit {
  return { kind: 'world', target: null, bot: null, part: 'body', t: 0, point: new THREE.Vector3() };
}

export class GameEngine {
  readonly canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private arena: ArenaHandle;
  private fx: WorldFX;
  private hudFx: HudFX;
  private weaponRoot: THREE.Group;
  private models: Record<WeaponId, WeaponModel>;
  private fillLight!: THREE.PointLight;
  private rimLight!: THREE.PointLight;
  private composer: EffectComposer | null = null;
  private composerW = 0;
  private composerH = 0;
  private composerPr = 0;
  /** True when frames go through the HDR bloom chain (high tier only). */
  private usePost = false;
  /** True when the sun shadow map is active (high tier only). */
  private shadowsOn = false;
  private envTex: THREE.Texture | null = null;
  private quality: QualityLevel = 'high';
  /** Auto quality governor: extra steps down from the device base tier. */
  private autoStep = 0;
  /** Highest auto step that already failed in this session; the governor never climbs back above it. */
  private failedFromStep = -1;
  private autoBase: QualityLevel | null = null;
  private qualityScale = 1;
  private perfAvgMs = 16.7;
  private perfSlowT = 0;
  private perfFastT = 0;
  private lastMenuRender = 0;
  private backdropPaused = false;

  private callbacks: EngineCallbacks | null = null;

  private settings: Settings;
  private skins: Record<WeaponId, string>;

  // timing
  private raf = 0;
  private lastFrame = performance.now();
  private clock = 0; // gameplay clock — freezes while paused
  private time = 0; // ambient clock — always runs
  private disposed = false;

  // phases
  phase: EnginePhase = 'menu';
  private config: SessionConfig | null = null;
  private elapsed = 0;
  private countdownStep = 3;
  private countdownT = 0;
  private pausedFromCountdown = false;

  // player
  private player = {
    pos: SPAWN_POINT.clone(),
    vel: new THREE.Vector3(),
    yaw: 0,
    pitch: 0,
    onGround: true,
    bobT: 0,
    bobY: 0,
    bobX: 0,
    landKick: 0,
    strafeInput: 0,
  };
  private jumpQueued = false;
  private crouchHeld = false;
  private crouchToggled = false;
  private eyeH = EYE;
  private slideT = 0;
  private slideCooldownUntil = 0;
  private slideQueuedAt = -10;
  private slideDir = new THREE.Vector3(0, 0, -1);
  private combat = { hp: BOT_TUNING.playerHp, maxHp: BOT_TUNING.playerHp, downUntil: 0, invulnUntil: 0 };

  // weapon state
  private currentWeapon: WeaponId = 'lumen';
  private ammo: Record<WeaponId, number> = initialAmmo();
  private reloading = { active: false, weapon: 'lumen' as WeaponId, start: 0, duration: 0, consume: false };
  private nextFireAt = 0;
  private autoReloadAt = 0;
  private lastEmptyClick = -10;
  private adsT = 0;
  private raiseT = 1;
  private kick = 0;
  private recPitch = 0;
  private recYaw = 0;
  private bloom = 0;
  private shakeAmp = 0;
  private swayX = 0;
  private swayY = 0;
  private flashUntil = 0;
  private flashModel: WeaponModel | null = null;

  // input
  private keys = new Set<string>();
  private firing = false;
  private mouseRight = false;
  private locked = false;
  private lastUnlockAt = 0;
  private lastLockFailAt = 0;
  private lockInFlight = false;

  // touch controls + mobile assists
  private touchMode = false;
  private touchMove = { x: 0, y: 0 };
  private touchLookActive = false;
  private lastTouchLookAt = -10;
  private autoShooting = false;
  /** Radians of look drag collected since the last frame, and its smoothed rate. */
  private dragAccum = 0;
  private dragRate = 0;
  /** Latched when auto-shoot or touch aim assist is active in this session, so a late toggle-off cannot hide it. */
  private usedAuto = false;
  private usedAim = false;

  // world entities
  private targets: SphereTarget[] = [];
  private bots: BotEntity[] = [];
  private pendingBots: { at: number }[] = [];
  private nextId = 1;
  private stats: SessionStats = emptyStats();

  // mode state
  private reaction = { waiting: true, targetUp: false, nextAt: 0, adapt: 0, lastReaction: null as number | null, recent: [] as number[] };
  private flick = { prevDir: null as THREE.Vector3 | null, nextAt: 0 };
  private trackingNextAt = 0;
  private lastTrackingPattern: TrackingMotion['pattern'] | null = null;
  /** Wave state shared by Gauntlet and Duel. index = live or last cleared wave; upcoming wave is index + 1. */
  private wave = {
    index: 0,
    active: false,
    breakUntil: 0,
    total: 0,
    spawned: 0,
    pending: [] as { at: number; boss: boolean }[],
    cleared: 0,
  };
  /** Spare magazines in the wave modes. Each reload spends one; ammo boxes add two. */
  private reserve = { mags: 0, max: WAVE_TUNING.reserveMax };
  private pickups: PickupEntity[] = [];

  // hud
  private lastHudEmit = 0;
  private lastMissSound = -10;
  private fps = 60;

  // scratch
  private rayHit: RayHit = emptyRayHit();
  private tmpA = new THREE.Vector3();
  private tmpB = new THREE.Vector3();
  private tmpC = new THREE.Vector3();
  private tmpD = new THREE.Vector3();
  private tmpE = new THREE.Vector3();
  private tmpF = new THREE.Vector3();
  private tmpG = new THREE.Vector3();
  private tmpBurst = new THREE.Vector3();

  constructor(canvas: HTMLCanvasElement, fxContainer: HTMLElement, skins: Record<WeaponId, string>, settings: Settings) {
    this.canvas = canvas;
    this.skins = { ...skins };
    this.settings = settings;

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', alpha: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0a1220);
    // Light haze: far walls and fixtures lose a little contrast so the hall reads as deep, real space.
    this.scene.fog = new THREE.Fog(0x14243c, 30, 126);

    this.camera = new THREE.PerspectiveCamera(settings.fov, window.innerWidth / window.innerHeight, 0.02, 170);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);

    // Image-based lighting: procedural sky/arena reflections light metal, gloss and the viewmodel.
    this.envTex = createEnvironmentMap(this.renderer);
    if (this.envTex) {
      this.scene.environment = this.envTex;
      this.scene.environmentIntensity = 0.8;
    }

    // soft fill light rides with the camera so the viewmodel and close geometry stay readable
    this.fillLight = new THREE.PointLight(0xcfe2ff, 2.1, 2.6, 2);
    this.fillLight.position.set(0.36, 0.24, -0.3);
    this.camera.add(this.fillLight);
    // cool rim light from the upper left picks out the viewmodel's bevels and edges
    this.rimLight = new THREE.PointLight(0x9db8ff, 1.7, 2.4, 2);
    this.rimLight.position.set(-0.36, 0.16, -0.42);
    this.camera.add(this.rimLight);

    this.arena = buildArena(this.scene);
    this.fx = new WorldFX(this.scene);
    this.hudFx = new HudFX(fxContainer);
    this.hudFx.applySettings(settings);
    this.setupPost();
    this.applyQuality();

    this.weaponRoot = new THREE.Group();
    this.camera.add(this.weaponRoot);
    this.models = buildAllWeaponModels(this.skins);
    (Object.keys(this.models) as WeaponId[]).forEach((id) => {
      const m = this.models[id];
      m.group.visible = false;
      this.weaponRoot.add(m.group);
    });
    this.currentWeapon = 'lumen';
    // no viewmodel on the menu backdrop; resetSession shows it when a session starts
    this.applyWeaponVisibility(false);

    this.bindEvents();
    this.lastFrame = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  /* ================================================================ */
  /* Public API                                                        */
  /* ================================================================ */

  setCallbacks(cb: EngineCallbacks): void {
    this.callbacks = cb;
  }

  updateSettings(settings: Settings): void {
    this.settings = settings;
    this.hudFx.applySettings(settings);
    this.applyQuality();
  }

  /** Pause the menu backdrop render while the player is reading dense screens such as Settings. */
  setBackdropPaused(paused: boolean): void {
    this.backdropPaused = paused;
  }

  private static tierIndex(q: QualityLevel): number {
    return q === 'low' ? 0 : q === 'medium' ? 1 : 2;
  }

  /** HDR bloom chain (high tier): scene -> bloom -> tone map + sRGB output. */
  private setupPost(): void {
    try {
      // Half-float render targets need a colour-buffer extension; without it High renders directly instead.
      const ext = this.renderer.extensions;
      if (!ext.has('EXT_color_buffer_float') && !ext.has('EXT_color_buffer_half_float')) {
        this.composer = null;
        return;
      }
      const w = Math.max(1, window.innerWidth);
      const h = Math.max(1, window.innerHeight);
      const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 });
      const composer = new EffectComposer(this.renderer, rt);
      composer.addPass(new RenderPass(this.scene, this.camera));
      // Strength 0.22, radius 0.42, threshold 0.7: the HDR ceiling panels, white cores, tracers and
      // muzzle flashes glow; ordinary lit walls and the floor stay below the threshold.
      const bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.22, 0.42, 0.7);
      composer.addPass(bloom);
      composer.addPass(new OutputPass());
      this.composer = composer;
      this.composerW = 0;
      this.composerH = 0;
      this.composerPr = 0;
      this.syncComposerSize();
    } catch {
      // Very old GPUs without float render targets fall back to direct rendering.
      this.composer = null;
    }
  }

  /** Resize the bloom chain only when window size or render pixel ratio really changed. */
  private syncComposerSize(): void {
    if (!this.composer) return;
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    const pr = this.renderer.getPixelRatio();
    if (w === this.composerW && h === this.composerH && pr === this.composerPr) return;
    this.composerW = w;
    this.composerH = h;
    this.composerPr = pr;
    this.composer.setPixelRatio(pr);
    this.composer.setSize(w, h);
  }

  /** Draw the frame through the bloom chain when it is active, otherwise straight to the canvas. */
  private renderFrame(dt: number): void {
    if (this.usePost && this.composer) this.composer.render(dt);
    else this.renderer.render(this.scene, this.camera);
  }

  /** Apply the resolved graphics tier: render resolution cap, particle budget, extra lights, shadows and bloom. */
  private applyQuality(): void {
    const base = resolveQuality(this.settings.graphicsQuality, detectDeviceKind());
    const auto = this.settings.graphicsQuality === 'auto';
    if (!auto || this.autoBase !== base) {
      this.autoStep = 0;
      this.failedFromStep = -1;
      this.autoBase = base;
    }
    const baseIdx = GameEngine.tierIndex(base);
    const tierIdx = auto ? Math.max(0, Math.min(2, baseIdx - this.autoStep)) : baseIdx;
    const extra = auto ? Math.max(0, this.autoStep - baseIdx) : 0;
    this.qualityScale = Math.max(0.62, 1 - 0.16 * extra);
    const tier = (['low', 'medium', 'high'] as QualityLevel[])[tierIdx];
    this.quality = tier;
    const dpr = window.devicePixelRatio || 1;
    const baseCap = tier === 'low' ? 1 : tier === 'medium' ? 1.3 : 1.6;
    const pr = Math.max(0.6, Math.min(dpr, baseCap * this.qualityScale));
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.syncComposerSize();
    this.fx.setQuality(tier);
    // viewmodel lights: the warm fill stays off on the weakest phones, the rim light comes in from medium up
    this.fillLight.visible = tier !== 'low';
    this.rimLight.visible = tier !== 'low';
    // High tier only: soft sun shadow map and HDR bloom. The auto governor steps down when frames run slow.
    // three swaps shader programs by itself when the light set or tone-mapping path changes, so no manual recompile is needed.
    const wantShadows = tier === 'high';
    if (wantShadows !== this.shadowsOn) {
      this.shadowsOn = wantShadows;
      this.arena.setShadows(wantShadows);
    }
    // Glare sprites and lens-flare lights: centre row and screen on every tier; side columns, streaks and warm accents from medium up.
    this.arena.setGlare(tier);
    this.hudFx.setLensTier(tier);
    this.usePost = tier === 'high' && !!this.composer;
  }

  /** Frame-time guard for Auto quality: step down when frames stay slow, step back up when there is headroom. */
  private updatePerfGovernor(dt: number, frameMs: number): void {
    this.perfAvgMs += (Math.min(120, frameMs) - this.perfAvgMs) * 0.05;
    if (this.settings.graphicsQuality !== 'auto') return;
    if (this.perfAvgMs > 23.5) {
      this.perfSlowT += dt;
      this.perfFastT = 0;
    } else if (this.perfAvgMs < 17.3) {
      this.perfFastT += dt;
      this.perfSlowT = 0;
    } else {
      this.perfSlowT = Math.max(0, this.perfSlowT - dt * 0.5);
      this.perfFastT = Math.max(0, this.perfFastT - dt * 0.5);
    }
    if (this.perfSlowT > 2.2 && this.autoStep < 5) {
      // Remember that this tier was too slow, so the governor never loops back up into it.
      this.failedFromStep = Math.max(this.failedFromStep, this.autoStep);
      this.autoStep += 1;
      this.perfSlowT = 0;
      this.perfFastT = 0;
      this.applyQuality();
    } else if (this.perfFastT > 9 && this.autoStep > 0 && this.autoStep - 1 > this.failedFromStep) {
      this.autoStep -= 1;
      this.perfFastT = 0;
      this.perfSlowT = 0;
      this.applyQuality();
    }
  }

  /** Vertical FOV actually used by the aim camera. Portrait touch play gets a wider view so the arena fits. */
  private effectiveFov(): number {
    const base = this.settings.fov;
    if (!this.touchMode) return base;
    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    if (aspect >= 1) return base;
    const halfH = THREE.MathUtils.degToRad(MIN_TOUCH_HFOV / 2);
    const need = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(halfH) / aspect));
    return Math.min(MAX_TOUCH_VFOV, Math.max(base, need));
  }

  updateSkins(skins: Record<WeaponId, string>): void {
    this.skins = { ...skins };
    (Object.keys(this.models) as WeaponId[]).forEach((id) => applySkinToModel(this.models[id], id, this.skins[id] ?? 'standard'));
  }

  /** Begin a session; must be called from a user gesture so pointer lock is allowed. */
  startSession(config: SessionConfig): void {
    this.config = config;
    this.settings = config.settings;
    this.touchMode = config.touch;
    this.hudFx.applySettings(config.settings);
    this.skins = { ...config.skins };
    this.updateSkins(config.skins);
    this.applyQuality();
    this.clearWorld();
    this.resetSession();
    this.phase = 'awaiting';
    this.hudFx.setActive(false);
    this.emitPhase();
    this.emitHud(true);
    // Touch controls need no pointer capture: count down immediately (the tap on START is the gesture).
    if (this.touchMode || this.locked) this.beginCountdown();
    else this.requestLock();
  }

  /** Retry pointer lock (from Resume button / click-to-capture overlay), or resume touch play. */
  resume(): void {
    if (this.touchMode) {
      if (this.phase === 'awaiting') this.beginCountdown();
      else if (this.phase === 'paused') this.resumeFromPause();
      return;
    }
    if (this.phase === 'awaiting' || this.phase === 'paused') {
      this.requestLock();
    }
  }

  /* ---- Touch control API (on-screen joystick, look area and buttons) ---- */

  setTouchMove(x: number, y: number): void {
    if (!this.touchMode) return;
    this.touchMove.x = clamp(x, -1, 1);
    this.touchMove.y = clamp(y, -1, 1);
  }

  /** Drag-to-look: positive dx turns right, positive dy looks down (same as mouse movement). */
  touchLook(dxPx: number, dyPx: number): void {
    if (!this.touchMode) return;
    if (this.phase !== 'playing' && this.phase !== 'countdown') return;
    if (this.isPlayerDowned()) return;
    if (!Number.isFinite(dxPx) || !Number.isFinite(dyPx)) return;
    this.lastTouchLookAt = this.clock;
    const w = WEAPONS[this.currentWeapon];
    const mx = clamp(dxPx, -600, 600);
    const my = clamp(dyPx, -600, 600);
    const zoomFactor = lerp(1, w.adsZoom * this.settings.touchAdsSensitivity, easeInOutQuad(this.adsT));
    let sens = BASE_TOUCH_SENS * this.settings.touchSensitivity * zoomFactor;
    if (this.phase === 'playing') sens *= 1 - this.aimAssistSlow();
    this.player.yaw -= mx * sens;
    this.player.pitch -= my * sens;
    // Track how fast the player is dragging so aim assist can step back during fast flicks.
    this.dragAccum += Math.abs(mx * sens) + Math.abs(my * sens);
    const lim = Math.PI / 2 - 0.02;
    this.player.pitch = clamp(this.player.pitch, -lim, lim);
    // weapon sway (visual only)
    this.swayX = clamp(this.swayX - mx * 0.00024, -0.035, 0.035);
    this.swayY = clamp(this.swayY + my * 0.00024, -0.03, 0.03);
  }

  /** True while a finger is held on the look area. Aim assist only pulls while the finger is actually moving. */
  setTouchLookActive(active: boolean): void {
    if (!this.touchMode) return;
    this.touchLookActive = active;
  }

  /** Hold-to-fire. Semi-auto weapons fire once on press; full-auto keeps firing while held. */
  touchSetFire(down: boolean): void {
    if (!this.touchMode) return;
    if (down) {
      if (this.phase !== 'playing' || this.isPlayerDowned()) return;
      this.firing = true;
      const w = WEAPONS[this.currentWeapon];
      if (!w.auto) this.tryFire();
    } else {
      this.firing = false;
    }
  }

  touchJump(): void {
    if (!this.touchMode || this.phase !== 'playing' || this.isPlayerDowned()) return;
    this.jumpQueued = true;
    this.vibrate(6);
  }

  /** Slide: burst of speed with a lower camera. Queues for a moment when pressed in the air. */
  touchSlide(): void {
    if (!this.touchMode || this.phase !== 'playing' || this.isPlayerDowned()) return;
    this.requestSlide();
  }

  /** Crouch toggle for touch (tap on, tap off). Keyboard crouch is hold-to-crouch. */
  touchCrouchToggle(): void {
    if (!this.touchMode || this.phase !== 'playing' || this.isPlayerDowned()) return;
    this.crouchToggled = !this.crouchToggled;
    this.vibrate(6);
    this.emitHud(true);
  }

  touchReload(): void {
    if (this.touchMode) this.startReload();
  }

  /** Cycle to the next weapon in the current class; ignored in fixed-loadout modes (Tracking). */
  touchSwitchWeapon(): void {
    if (!this.touchMode) return;
    if (this.phase !== 'playing' && this.phase !== 'countdown') return;
    if (this.isInfiniteAmmo()) return;
    this.cycleWeapon(1);
  }

  /** Short touch vibration where the browser supports it (Android; iPhones do not). */
  private vibrate(pattern: number | number[]): void {
    if (!this.touchMode || !this.settings.vibration) return;
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') navigator.vibrate(pattern);
    } catch {
      /* vibration is optional */
    }
  }

  private requestSlide(): void {
    this.slideQueuedAt = this.clock;
  }

  /** Weapons you can switch between right now (the selected class, or the single fixed loadout weapon). */
  private weaponCycle(): WeaponId[] {
    if (this.config) return sessionWeapons(this.config.mode, this.config.weapon);
    return classWeapons(this.currentWeapon);
  }

  private cycleWeapon(dir: 1 | -1): void {
    const list = this.weaponCycle();
    if (list.length <= 1) return;
    const idx = list.indexOf(this.currentWeapon);
    const next = list[(idx + dir + list.length) % list.length];
    this.switchWeapon(next);
  }

  /** Toggle aim-down-sights on touch, since a held button would fight with the aiming thumb. */
  touchToggleAds(): void {
    if (!this.touchMode) return;
    if (this.phase !== 'playing' && this.phase !== 'countdown') return;
    if (this.isPlayerDowned()) {
      this.mouseRight = false;
      return;
    }
    this.mouseRight = !this.mouseRight;
  }

  touchPause(): void {
    if (this.touchMode) this.pauseGame();
  }

  /** End the current session early and show results. */
  endEarly(): void {
    if (this.phase === 'playing' || this.phase === 'countdown' || this.phase === 'paused' || this.phase === 'awaiting') {
      this.finishSession(false);
    }
  }

  /** Abandon the session and return to the cinematic menu background. */
  abortToMenu(): void {
    this.clearWorld();
    this.exitLock();
    this.phase = 'menu';
    this.hudFx.setActive(false);
    this.firing = false;
    this.mouseRight = false;
    this.touchMove.x = 0;
    this.touchMove.y = 0;
    this.touchLookActive = false;
    this.autoShooting = false;
    this.crouchHeld = false;
    this.crouchToggled = false;
    this.slideT = 0;
    this.slideQueuedAt = -10;
    this.keys.clear();
    this.applyWeaponVisibility(false);
    this.emitPhase();
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.unbindEvents();
    this.clearWorld();
    this.hudFx.destroy();
    this.composer?.dispose();
    this.envTex?.dispose();
    this.renderer.dispose();
  }

  /** Lightweight snapshot for automated smoke tests. */
  debugState() {
    return {
      phase: this.phase,
      mode: this.config?.mode ?? null,
      elapsed: this.elapsed,
      timeLeft: this.config ? Math.max(0, this.config.duration - this.elapsed) : 0,
      score: Math.round(this.stats.score),
      kills: this.stats.kills,
      shots: this.stats.shots,
      hits: this.stats.hits,
      targets: this.targets.length,
      bots: this.bots.length,
      ammo: this.ammo[this.currentWeapon],
      weapon: this.currentWeapon,
      reloading: this.reloading.active,
      combo: this.stats.combo,
      locked: this.locked,
      health: Math.round(this.combat.hp),
      downed: this.isPlayerDowned(),
      infiniteAmmo: this.isInfiniteAmmo(),
      touch: this.touchMode,
      touchLookActive: this.touchLookActive,
      autoShoot: this.settings.autoShoot,
      autoShooting: this.autoShooting,
      ads: this.adsT > 0.5,
      aimAssist: this.settings.aimAssist,
      quality: this.quality,
      autoStep: this.autoStep,
      postFx: this.usePost,
      shadows: this.shadowsOn,
      lens: +this.hudFx.lensStrength.toFixed(3),
      fov: this.camera.fov,
      crouching: this.crouchHeld || this.crouchToggled,
      sliding: this.slideT > 0,
      eyeH: this.eyeH,
      dragRate: this.dragRate,
      yaw: this.player.yaw,
      pitch: this.player.pitch,
      posX: this.player.pos.x,
      posZ: this.player.pos.z,
      onGround: this.player.onGround,
      velY: this.player.vel.y,
    };
  }

  /** Test hook: simulate a session ending now (used only by automated smoke tests). */
  debugForceEnd(completed = true): void {
    if (this.phase === 'playing' || this.phase === 'countdown' || this.phase === 'paused') this.finishSession(completed);
  }

  /* ================================================================ */
  /* Pointer lock + events                                             */
  /* ================================================================ */

  private bindEvents(): void {
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    document.addEventListener('mousemove', this.onMouseMove);
    document.addEventListener('mousedown', this.onMouseDown);
    document.addEventListener('mouseup', this.onMouseUp);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    document.addEventListener('pointerlockerror', this.onPointerLockError);
    window.addEventListener('wheel', this.onWheel, { passive: false });
    window.addEventListener('contextmenu', this.onContextMenu);
    document.addEventListener('visibilitychange', this.onVisibility);
  }

  private unbindEvents(): void {
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    document.removeEventListener('mousemove', this.onMouseMove);
    document.removeEventListener('mousedown', this.onMouseDown);
    document.removeEventListener('mouseup', this.onMouseUp);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    document.removeEventListener('pointerlockerror', this.onPointerLockError);
    window.removeEventListener('wheel', this.onWheel);
    window.removeEventListener('contextmenu', this.onContextMenu);
    document.removeEventListener('visibilitychange', this.onVisibility);
  }

  private requestLock(): void {
    if (this.touchMode) return;
    if (this.locked) return;
    if (this.lockInFlight) return;
    const el = this.canvas as HTMLCanvasElement & { requestPointerLock?: (opts?: { unadjustedMovement?: boolean }) => Promise<void> | void };
    if (typeof el.requestPointerLock !== 'function') {
      this.lockFailed('Pointer lock is not supported in this browser. Switch Control Scheme to Touch in Settings, or use a desktop browser.');
      return;
    }
    this.lockInFlight = true;
    const plain = () => {
      try {
        const r = el.requestPointerLock!();
        if (r && typeof (r as Promise<void>).then === 'function') {
          (r as Promise<void>)
            .then(() => {
              this.lockInFlight = false;
            })
            .catch(() => {
              this.lockInFlight = false;
              this.lockFailed('Mouse capture was blocked. Click again to capture the mouse.');
            });
        } else {
          this.lockInFlight = false;
        }
      } catch {
        this.lockInFlight = false;
        this.lockFailed('Mouse capture was blocked. Click again to capture the mouse.');
      }
    };
    try {
      // raw mouse input (no OS acceleration) when supported — better for aim training
      const r = el.requestPointerLock({ unadjustedMovement: true });
      if (r && typeof (r as Promise<void>).then === 'function') {
        (r as Promise<void>)
          .then(() => {
            this.lockInFlight = false;
          })
          .catch(() => {
            // retry without the raw-input request
            try {
              const r2 = el.requestPointerLock!();
              if (r2 && typeof (r2 as Promise<void>).then === 'function') {
                (r2 as Promise<void>)
                  .then(() => {
                    this.lockInFlight = false;
                  })
                  .catch(() => {
                    this.lockInFlight = false;
                    this.lockFailed('Mouse capture was blocked. Click again to capture the mouse.');
                  });
              } else {
                this.lockInFlight = false;
              }
            } catch {
              this.lockInFlight = false;
              this.lockFailed('Mouse capture was blocked. Click again to capture the mouse.');
            }
          });
      } else {
        // legacy API: success/failure arrives through pointerlockchange / pointerlockerror
        window.setTimeout(() => {
          this.lockInFlight = false;
        }, 400);
      }
    } catch {
      this.lockInFlight = false;
      plain();
    }
  }

  private lockFailed(message: string): void {
    const now = performance.now();
    if (now - this.lastLockFailAt < 250) return;
    this.lastLockFailAt = now;
    if (this.locked) return;
    if (this.phase === 'awaiting' || this.phase === 'paused') {
      this.callbacks?.onLockError(message);
    }
  }

  private exitLock(): void {
    try {
      if (document.pointerLockElement === this.canvas) document.exitPointerLock();
    } catch {
      /* ignore */
    }
    this.locked = false;
  }

  private onPointerLockChange = (): void => {
    const locked = document.pointerLockElement === this.canvas;
    // ignore duplicate events, e.g. a late unlock from the old session that lands after Retry re-locked
    if (locked === this.locked) return;
    this.locked = locked;
    if (locked) {
      if (this.phase === 'awaiting') {
        this.beginCountdown();
      } else if (this.phase === 'paused') {
        this.resumeFromPause();
      }
    } else {
      this.lastUnlockAt = performance.now();
      this.firing = false;
      this.mouseRight = false;
      if (this.phase === 'playing' || this.phase === 'countdown') {
        this.pauseGame();
      }
    }
  };

  private onPointerLockError = (): void => {
    this.lockInFlight = false;
    this.lockFailed('Mouse capture was blocked. Click again to capture the mouse.');
  };

  private onResize = (): void => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.syncComposerSize();
  };

  private onVisibility = (): void => {
    if (document.hidden && (this.phase === 'playing' || this.phase === 'countdown')) {
      // browser usually drops pointer lock; if it did not, pause manually
      this.exitLock();
      this.pauseGame();
    }
  };

  private onContextMenu = (e: MouseEvent): void => {
    if (this.phase === 'playing' || this.phase === 'countdown' || this.phase === 'paused' || this.phase === 'awaiting') {
      e.preventDefault();
    }
  };

  private onBlur = (): void => {
    this.keys.clear();
    this.firing = false;
    this.mouseRight = false;
    this.crouchHeld = false;
    this.slideQueuedAt = -10;
    this.touchMove.x = 0;
    this.touchMove.y = 0;
    this.touchLookActive = false;
  };

  private boundKey(action: KeybindAction): string {
    return this.settings.keybinds[action] || DEFAULT_KEYBINDS[action];
  }

  private actionForCode(code: string): KeybindAction | null {
    const kb = this.settings.keybinds;
    for (const action of Object.keys(kb) as KeybindAction[]) {
      if (kb[action] === code) return action;
    }
    return null;
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (this.phase !== 'playing' && this.phase !== 'countdown') return;
    if (e.code === 'Tab') e.preventDefault();
    if (e.repeat) return;
    const action = this.actionForCode(e.code);
    if (action && e.code !== 'F5' && e.code !== 'F11' && e.code !== 'F12') e.preventDefault();
    this.keys.add(e.code);
    if (!action) return;
    if (action === 'crouch') {
      this.crouchHeld = true;
      return;
    }
    if (action === 'nextWeapon' || action === 'prevWeapon' || action.startsWith('slot')) {
      this.handleWeaponAction(action);
      return;
    }
    if (this.phase !== 'playing') return;
    switch (action) {
      case 'jump':
        this.jumpQueued = true;
        break;
      case 'slide':
        this.requestSlide();
        break;
      case 'reload':
        this.startReload();
        break;
    }
  };

  private handleWeaponAction(action: KeybindAction): void {
    if (action === 'nextWeapon') this.cycleWeapon(1);
    else if (action === 'prevWeapon') this.cycleWeapon(-1);
    else if (action === 'slot1' || action === 'slot2' || action === 'slot3' || action === 'slot4') {
      this.switchWeaponBySlot(Number(action.slice(4)));
    }
  }

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
    if (e.code === this.boundKey('crouch')) this.crouchHeld = false;
  };

  private onMouseMove = (e: MouseEvent): void => {
    if (!this.locked) return;
    if (this.phase !== 'playing' && this.phase !== 'countdown') return;
    const w = WEAPONS[this.currentWeapon];
    const mx = clamp(e.movementX || 0, -700, 700);
    const my = clamp(e.movementY || 0, -700, 700);
    const zoomFactor = lerp(1, w.adsZoom * this.settings.adsSensitivity, easeInOutQuad(this.adsT));
    const sens = BASE_SENS * this.settings.sensitivity * zoomFactor;
    this.player.yaw -= mx * sens;
    this.player.pitch -= my * sens;
    const lim = Math.PI / 2 - 0.02;
    this.player.pitch = clamp(this.player.pitch, -lim, lim);
    // weapon sway (visual only)
    this.swayX = clamp(this.swayX - mx * 0.00024, -0.035, 0.035);
    this.swayY = clamp(this.swayY + my * 0.00024, -0.03, 0.03);
  };

  private onMouseDown = (e: MouseEvent): void => {
    if (!this.locked) return;
    if (this.phase !== 'playing' && this.phase !== 'countdown') return;
    if (e.button === 0) {
      if (this.phase === 'playing') {
        this.firing = true;
        const w = WEAPONS[this.currentWeapon];
        if (!w.auto) this.tryFire();
      }
    } else if (e.button === 2) {
      if (this.settings.adsToggle) {
        if (this.phase === 'playing') this.mouseRight = !this.mouseRight;
      } else {
        this.mouseRight = true;
      }
    }
  };

  private onMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) this.firing = false;
    if (e.button === 2 && !this.settings.adsToggle) this.mouseRight = false;
  };

  private onWheel = (e: WheelEvent): void => {
    if (!this.locked || this.phase !== 'playing') return;
    e.preventDefault();
    if (Math.abs(e.deltaY) < 1) return;
    this.cycleWeapon(e.deltaY > 0 ? 1 : -1);
  };

  /* ================================================================ */
  /* Phase transitions                                                 */
  /* ================================================================ */

  private emitPhase(): void {
    this.callbacks?.onPhase(this.phase);
  }

  private resetSession(): void {
    this.elapsed = 0;
    this.stats = emptyStats();
    this.player.pos.copy(SPAWN_POINT);
    this.player.vel.set(0, 0, 0);
    this.player.yaw = 0;
    this.player.pitch = 0;
    this.player.onGround = true;
    this.player.bobT = 0;
    this.player.bobY = 0;
    this.player.bobX = 0;
    this.player.landKick = 0;
    this.player.strafeInput = 0;
    this.jumpQueued = false;
    this.crouchHeld = false;
    this.crouchToggled = false;
    this.eyeH = EYE;
    this.slideT = 0;
    this.slideCooldownUntil = 0;
    this.slideQueuedAt = -10;
    this.dragAccum = 0;
    this.dragRate = 0;
    this.usedAuto = false;
    this.usedAim = false;
    this.perfSlowT = 0;
    this.perfFastT = 0;
    this.combat = { hp: BOT_TUNING.playerHp, maxHp: BOT_TUNING.playerHp, downUntil: 0, invulnUntil: 0 };

    this.currentWeapon = this.config ? weaponForMode(this.config.mode, this.config.weapon) : 'lumen';
    this.adsT = 0;
    this.raiseT = 1;
    this.kick = 0;
    this.recPitch = 0;
    this.recYaw = 0;
    this.bloom = 0;
    this.shakeAmp = 0;
    this.swayX = 0;
    this.swayY = 0;
    this.firing = false;
    this.mouseRight = false;
    this.touchMove.x = 0;
    this.touchMove.y = 0;
    this.touchLookActive = false;
    this.lastTouchLookAt = -10;
    this.autoShooting = false;
    this.nextFireAt = 0;
    this.autoReloadAt = 0;
    this.reloading = { active: false, weapon: this.currentWeapon, start: 0, duration: 0, consume: false };
    audio.stopReload();
    this.clearPickups();
    this.wave = { index: 0, active: false, breakUntil: 0, total: 0, spawned: 0, pending: [], cleared: 0 };
    this.reserve = { mags: this.usesReserve() ? WAVE_TUNING.reserveStart : 0, max: WAVE_TUNING.reserveMax };
    this.keys.clear();
    (Object.keys(WEAPONS) as WeaponId[]).forEach((id) => {
      this.ammo[id] = WEAPONS[id].magSize;
    });
    this.flashModel = null;
    this.flashUntil = 0;
    this.reaction = { waiting: true, targetUp: false, nextAt: 0, adapt: 0, lastReaction: null, recent: [] };
    this.flick = { prevDir: null, nextAt: 0 };
    this.trackingNextAt = 0;
    this.lastTrackingPattern = null;
    this.fx.reset();
    this.camera.fov = this.effectiveFov();
    this.camera.updateProjectionMatrix();
    this.applyWeaponVisibility();
    this.hudFx.showScope(false);
    this.updateWeaponPose(0);
  }

  private beginCountdown(): void {
    this.pausedFromCountdown = false;
    this.adsT = 0;
    this.firing = false;
    // Skip-countdown option: the start action drops straight into live play.
    if (this.settings.skipCountdown) {
      this.hudFx.setActive(true);
      this.startPlaying();
      return;
    }
    this.phase = 'countdown';
    this.countdownStep = 3;
    this.countdownT = 0.85;
    this.hudFx.setActive(true);
    this.hudFx.setCountdown('3', 'GET READY');
    audio.countdownTick(false);
    this.emitPhase();
    this.emitHud(true);
  }

  private pauseGame(): void {
    if (this.phase !== 'playing' && this.phase !== 'countdown') return;
    this.pausedFromCountdown = this.phase === 'countdown';
    this.phase = 'paused';
    this.firing = false;
    this.mouseRight = false;
    this.crouchHeld = false;
    this.slideQueuedAt = -10;
    this.touchMove.x = 0;
    this.touchMove.y = 0;
    this.touchLookActive = false;
    this.autoShooting = false;
    this.keys.clear();
    audio.stopReload();
    this.hudFx.setActive(false);
    this.hudFx.showScope(false);
    this.emitPhase();
    this.emitHud(true);
  }

  private resumeFromPause(): void {
    if (this.phase !== 'paused') return;
    if (this.pausedFromCountdown) {
      this.beginCountdown();
      return;
    }
    this.phase = 'playing';
    if (this.reloading.active) {
      // reload audio was cut on pause; replay the remaining foley at the remaining duration
      const remaining = Math.max(0.05, this.reloading.duration - (this.clock - this.reloading.start));
      audio.startReload(WEAPONS[this.reloading.weapon].class, remaining / this.reloading.duration);
    }
    this.hudFx.setActive(true);
    this.emitPhase();
    this.emitHud(true);
  }

  private startPlaying(): void {
    this.phase = 'playing';
    this.hudFx.setActive(true);
    this.elapsed = 0;
    this.combat.hp = this.combat.maxHp;
    this.combat.downUntil = 0;
    this.combat.invulnUntil = this.clock + BOT_TUNING.startInvuln;
    this.hudFx.setCountdown(null);
    this.initMode();
    this.emitPhase();
    this.emitHud(true);
  }

  private finishSession(completed: boolean): void {
    if (!this.config) return;
    const cfg = this.config;
    const wasShort = completed && this.elapsed < cfg.duration - 0.05;
    const full = completed && !wasShort;
    const timePlayed = full ? cfg.duration : Math.min(cfg.duration, this.elapsed);
    const stats = this.stats;
    const accuracy = stats.shots > 0 ? stats.hits / stats.shots : 0;
    const headshotPct = stats.hits > 0 ? stats.headHits / stats.hits : 0;
    const samples = stats.reactionSamples;
    const avgReactionMs = samples.length ? samples.reduce((a, b) => a + b, 0) / samples.length : null;
    const weaponScores: Partial<Record<WeaponId, number>> = {};
    let primaryWeapon: WeaponId = weaponForMode(cfg.mode, cfg.weapon);
    let bestW = -1;
    (Object.keys(stats.weaponScores) as WeaponId[]).forEach((wid) => {
      const v = stats.weaponScores[wid] ?? 0;
      if (v > 0) weaponScores[wid] = Math.round(v);
      if (v > bestW) {
        bestW = v;
        primaryWeapon = wid;
      }
    });
    const weaponKills: Partial<Record<WeaponId, number>> = {};
    (Object.keys(stats.weaponKills) as WeaponId[]).forEach((wid) => {
      const v = stats.weaponKills[wid] ?? 0;
      if (v > 0) weaponKills[wid] = v;
    });
    const weaponShots: Partial<Record<WeaponId, number>> = {};
    (Object.keys(stats.weaponShots) as WeaponId[]).forEach((wid) => {
      const v = stats.weaponShots[wid] ?? 0;
      if (v > 0) weaponShots[wid] = v;
    });
    const weaponHits: Partial<Record<WeaponId, number>> = {};
    (Object.keys(stats.weaponHits) as WeaponId[]).forEach((wid) => {
      const v = stats.weaponHits[wid] ?? 0;
      if (v > 0) weaponHits[wid] = v;
    });

    const result: SessionResult = {
      mode: cfg.mode,
      difficultyId: cfg.difficulty.id,
      difficultyName: cfg.difficulty.name,
      scoreMult: cfg.difficulty.scoreMult,
      xpMult: cfg.difficulty.xpMult,
      completed: full,
      durationSec: cfg.duration,
      timePlayed,
      score: Math.max(0, Math.round(stats.score)),
      kills: stats.kills,
      shots: stats.shots,
      hits: stats.hits,
      accuracy,
      headshots: stats.headHits,
      headshotPct,
      bestCombo: stats.bestCombo,
      avgReactionMs,
      bestReactionMs: stats.bestReaction,
      expired: stats.expired,
      premature: stats.premature,
      weaponScores,
      weaponKills,
      weaponShots,
      weaponHits,
      primaryWeapon,
      startWeapon: weaponForMode(cfg.mode, cfg.weapon),
      skinId: cfg.skins[primaryWeapon] ?? 'standard',
      // Report what the run actually used: AUTO can be switched off again before the finish line.
      assistLevel: this.usedAim ? this.settings.aimAssist : 'off',
      autoShoot: this.usedAuto,
      assisted: this.usedAuto || this.usedAim,
      touch: cfg.touch,
    };

    if (this.usesReserve()) result.wavesCleared = this.wave.cleared;

    this.clearWorld();
    audio.stopReload();
    this.firing = false;
    this.mouseRight = false;
    this.crouchHeld = false;
    this.crouchToggled = false;
    this.slideT = 0;
    this.slideQueuedAt = -10;
    this.touchMove.x = 0;
    this.touchMove.y = 0;
    this.touchLookActive = false;
    this.autoShooting = false;
    this.keys.clear();
    this.exitLock();
    this.phase = 'ended';
    this.hudFx.setActive(false);
    this.applyWeaponVisibility(false);
    this.emitPhase();
    this.callbacks?.onEnd(result);
  }

  private clearWorld(): void {
    for (const t of this.targets) {
      this.scene.remove(t.visual.group);
      this.scene.remove(t.shadow);
    }
    this.targets = [];
    for (const b of this.bots) {
      this.scene.remove(b.visual.group);
      this.scene.remove(b.visual.hpGroup);
      this.scene.remove(b.shadow);
    }
    this.bots = [];
    this.pendingBots = [];
    this.wave.pending = [];
    this.clearPickups();
    this.fx.reset();
  }

  /* ================================================================ */
  /* Main loop                                                         */
  /* ================================================================ */

  private frame = (now: number): void => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.frame);
    const rawDt = (now - this.lastFrame) / 1000;
    this.lastFrame = now;
    const frameMs = Math.min(120, rawDt * 1000);
    const dt = clamp(rawDt, 0, 0.05);
    this.fps += (1 / Math.max(rawDt, 0.0001) - this.fps) * 0.05;
    this.time += dt;

    const phase = this.phase;
    if (phase === 'playing' || phase === 'countdown') this.clock += dt;

    // Menus, pause and results only need 30 fps; Settings pauses the 3D backdrop completely.
    if (phase === 'menu' || phase === 'ended' || phase === 'awaiting' || phase === 'paused') {
      if (phase === 'menu' && this.backdropPaused) return;
      if (now - this.lastMenuRender < 33) return;
      this.lastMenuRender = now;
    }

    if (phase === 'menu' || phase === 'ended') {
      this.arena.update(dt, this.time);
      this.updateCinematic(dt);
      this.fx.update(dt, this.camera);
      this.renderFrame(dt);
      return;
    }

    if (phase === 'awaiting' || phase === 'paused') {
      this.arena.update(dt, this.time);
      this.applyStaticView();
      this.updateWeaponPose(0);
      this.renderFrame(dt);
      this.hudFx.updateLens(this.camera, dt, !this.scopeActive());
      return;
    }

    if (phase === 'countdown') {
      this.arena.update(dt, this.time);
      this.updateCountdown(dt);
      this.updatePlayer(dt, false);
      this.updateWeapon(dt, false);
      this.applyCamera(dt);
      this.updateWeaponPose(dt);
      this.updateHudCrosshair();
      this.fx.update(dt, this.camera);
      this.emitHud(false);
      this.renderFrame(dt);
      this.hudFx.updateLens(this.camera, dt, !this.scopeActive());
      return;
    }

    // playing
    this.updatePlayerCombat();
    const downed = this.isPlayerDowned();
    this.arena.update(dt, this.time);
    this.elapsed = Math.min(this.config!.duration, this.elapsed + dt);
    this.updatePlayer(dt, !downed);
    this.updateWeapon(dt, true);
    this.updateDragRate(dt);
    if (this.settings.autoShoot) this.usedAuto = true;
    if (this.touchMode && this.settings.aimAssist !== 'off') this.usedAim = true;
    this.applyAimAssist(dt);
    this.updatePerfGovernor(dt, frameMs);
    this.applyCamera(dt);
    this.updateWeaponPose(dt);
    this.updateMode(dt);
    if (this.firing && WEAPONS[this.currentWeapon].auto && !this.isPlayerDowned()) this.tryFire();
    this.updateAutoShoot();
    this.updateHudCrosshair();
    this.fx.update(dt, this.camera);
    this.emitHud(false);
    this.renderFrame(dt);
    // Lens flare reads fresh camera matrices after the render; hidden while scoped so the sight stays clean.
    this.hudFx.updateLens(this.camera, dt, !this.scopeActive());

    if (this.config && this.elapsed >= this.config.duration - 1e-4) {
      this.finishSession(true);
    }
  };

  private updateCinematic(_dt: number): void {
    const t = this.time;
    const x = Math.sin(t * 0.075) * 6.4;
    const z = 4.2 + Math.cos(t * 0.052) * 3.4;
    const y = 3.3 + Math.sin(t * 0.11) * 0.45;
    this.camera.position.set(x, y, z);
    this.camera.lookAt(0, 3.7, -18);
    if (Math.abs(this.camera.fov - 58) > 0.001) {
      this.camera.fov = 58;
      this.camera.updateProjectionMatrix();
    }
  }

  private applyStaticView(): void {
    this.camera.position.set(this.player.pos.x, this.player.pos.y + this.eyeH, this.player.pos.z);
    this.camera.rotation.set(this.player.pitch + this.recPitch, this.player.yaw + this.recYaw, 0, 'YXZ');
    const fov = this.effectiveFov();
    if (Math.abs(this.camera.fov - fov) > 0.001) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }
  }

  private updateCountdown(dt: number): void {
    this.countdownT -= dt;
    if (this.countdownT > 0) return;
    if (this.countdownStep > 1) {
      this.countdownStep -= 1;
      this.countdownT = 0.85;
      this.hudFx.setCountdown(String(this.countdownStep), 'GET READY');
      audio.countdownTick(false);
    } else if (this.countdownStep === 1) {
      this.countdownStep = 0;
      this.countdownT = 0.7;
      this.hudFx.setCountdown('GO', 'SESSION LIVE');
      audio.countdownTick(true);
    } else {
      this.startPlaying();
    }
  }

  /* ================================================================ */
  /* Player movement + camera                                          */
  /* ================================================================ */

  private startSlide(wx: number, wz: number, wl: number): void {
    if (this.phase !== 'playing') return;
    if (this.clock < this.slideCooldownUntil) return;
    const p = this.player;
    if (!p.onGround) return;
    let dx = p.vel.x;
    let dz = p.vel.z;
    let sp = Math.hypot(dx, dz);
    if (sp < 0.8) {
      if (wl > 0.01) {
        dx = wx;
        dz = wz;
        sp = wl;
      } else {
        dx = -Math.sin(p.yaw);
        dz = -Math.cos(p.yaw);
        sp = 1;
      }
    }
    if (sp < 0.001) return;
    this.slideDir.set(dx / sp, 0, dz / sp);
    this.slideT = SLIDE_TIME;
    this.vibrate(14);
    this.emitHud(true);
  }

  /** Is the player low (crouched or sliding)? Tightens spread a little and makes bots miss more. */
  private lowProfile(): boolean {
    return this.crouchHeld || this.crouchToggled || this.slideT > 0;
  }

  private updateDragRate(dt: number): void {
    const inst = this.dragAccum / Math.max(dt, 0.0001);
    this.dragRate += (inst - this.dragRate) * Math.min(1, dt * 16);
    this.dragAccum = 0;
  }

  private updatePlayer(dt: number, allowMove: boolean): void {
    const p = this.player;
    const w = WEAPONS[this.currentWeapon];
    const down = (a: KeybindAction) => (this.keys.has(this.boundKey(a)) ? 1 : 0);

    let fwdIn = 0;
    let strafeIn = 0;
    if (allowMove) {
      if (this.touchMode) {
        fwdIn = this.touchMove.y;
        strafeIn = this.touchMove.x;
      } else if (this.locked) {
        fwdIn = down('forward') - down('back');
        strafeIn = down('right') - down('left');
      }
    }
    p.strafeInput = strafeIn;

    const yaw = p.yaw;
    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);
    const rx = Math.cos(yaw);
    const rz = -Math.sin(yaw);
    let wx = fx * fwdIn + rx * strafeIn;
    let wz = fz * fwdIn + rz * strafeIn;
    const wl = Math.hypot(wx, wz);
    if (wl > 0.001) {
      wx /= wl;
      wz /= wl;
    }

    const crouchInput = allowMove && (this.crouchHeld || this.crouchToggled);

    // Slide timer + cooldown
    if (this.slideT > 0) {
      this.slideT = Math.max(0, this.slideT - dt);
      if (this.slideT <= 0) this.slideCooldownUntil = this.clock + SLIDE_COOLDOWN;
    }
    // Start a buffered slide on the ground (press in the air, slide on landing)
    if (allowMove && p.onGround && this.phase === 'playing' && this.clock - this.slideQueuedAt < 0.3) {
      this.slideQueuedAt = -10;
      this.startSlide(wx, wz, wl);
    }
    const slideNow = allowMove && this.slideT > 0;

    // Camera height: smooth crouch and slide transitions
    const eyeTarget = !allowMove ? EYE : slideNow ? SLIDE_EYE : crouchInput ? CROUCH_EYE : EYE;
    this.eyeH += (eyeTarget - this.eyeH) * Math.min(1, dt * 14);

    if (slideNow) {
      const t = 1 - this.slideT / SLIDE_TIME;
      const speed = lerp(SLIDE_SPEED_START, SLIDE_SPEED_END, clamp(t, 0, 1));
      const blendSlide = 1 - Math.exp(-16 * dt);
      p.vel.x += (this.slideDir.x * speed - p.vel.x) * blendSlide;
      p.vel.z += (this.slideDir.z * speed - p.vel.z) * blendSlide;
    } else {
      const adsMove = lerp(1, w.adsMoveMult, easeInOutQuad(this.adsT));
      const reloadSlow = this.reloading.active ? 0.94 : 1;
      const crouchSlow = crouchInput ? 0.56 : 1;
      const maxSpeed = 6.2 * w.moveMult * adsMove * reloadSlow * crouchSlow;

      const rate = p.onGround ? (wl > 0.001 ? 14 : 11.5) : 2.6;
      const blend = 1 - Math.exp(-rate * dt);
      p.vel.x += (wx * maxSpeed - p.vel.x) * blend;
      p.vel.z += (wz * maxSpeed - p.vel.z) * blend;
    }

    if (allowMove && this.jumpQueued) {
      this.jumpQueued = false;
      if (p.onGround) {
        p.vel.y = 6.7;
        p.onGround = false;
        if (this.slideT > 0) {
          this.slideT = 0;
          this.slideCooldownUntil = this.clock + SLIDE_COOLDOWN;
        }
      }
    } else if (!allowMove) {
      this.jumpQueued = false;
    }

    if (!p.onGround) {
      p.vel.y -= 19.5 * dt;
    } else {
      p.vel.y = 0;
    }

    p.pos.x += p.vel.x * dt;
    p.pos.z += p.vel.z * dt;
    p.pos.y += p.vel.y * dt;

    if (p.pos.y <= 0) {
      if (!p.onGround) {
        const impact = Math.min(1, Math.abs(p.vel.y) / 9);
        p.landKick = Math.max(p.landKick, 0.05 * impact);
      }
      p.pos.y = 0;
      p.vel.y = 0;
      p.onGround = true;
    }

    const bnd = this.usesReserve() ? WAVE_BOUNDS : BOUNDS;
    p.pos.x = clamp(p.pos.x, bnd.xMin, bnd.xMax);
    p.pos.z = clamp(p.pos.z, bnd.zMin, bnd.zMax);

    // head bob
    const speed = Math.hypot(p.vel.x, p.vel.z);
    const speedRatio = clamp(speed / 6.2, 0, 1.15);
    if (p.onGround && speedRatio > 0.05) {
      p.bobT += dt * (5.2 + speed * 1.15);
      const amp = (1 - easeInOutQuad(this.adsT) * 0.8) * speedRatio;
      p.bobY += (Math.sin(p.bobT * 2) * 0.026 * amp - p.bobY) * Math.min(1, dt * 16);
      p.bobX += (Math.cos(p.bobT) * 0.02 * amp - p.bobX) * Math.min(1, dt * 16);
    } else {
      p.bobY += (0 - p.bobY) * Math.min(1, dt * 10);
      p.bobX += (0 - p.bobX) * Math.min(1, dt * 10);
    }
    p.landKick += (0 - p.landKick) * Math.min(1, dt * 9);

    // recoil recovery (exponential, frame-rate independent)
    const rec = Math.exp(-w.recoilRecover * dt);
    this.recPitch *= rec;
    this.recYaw *= rec;
  }

  private applyCamera(dt: number): void {
    const p = this.player;
    const w = WEAPONS[this.currentWeapon];
    const rightX = Math.cos(p.yaw);
    const rightZ = -Math.sin(p.yaw);
    const bobAmp = 1 - this.adsT * 0.35;
    this.camera.position.set(
      p.pos.x + rightX * p.bobX * bobAmp,
      p.pos.y + this.eyeH + p.bobY * bobAmp - p.landKick,
      p.pos.z + rightZ * p.bobX * bobAmp,
    );

    let shakeP = 0;
    let shakeY = 0;
    let shakeR = 0;
    if (this.settings.screenShake && this.shakeAmp > 0.002) {
      shakeP = (Math.random() - 0.5) * 2 * this.shakeAmp * 0.011;
      shakeY = (Math.random() - 0.5) * 2 * this.shakeAmp * 0.011;
      shakeR = (Math.random() - 0.5) * 2 * this.shakeAmp * 0.009;
    }
    const speedRatio = clamp(Math.hypot(p.vel.x, p.vel.z) / 6.2, 0, 1.15);
    const tilt = -p.strafeInput * 0.011 * speedRatio * (1 - this.adsT * 0.65);

    this.camera.rotation.set(p.pitch + this.recPitch + shakeP, p.yaw + this.recYaw + shakeY, tilt + shakeR, 'YXZ');

    const targetFov = this.effectiveFov() * lerp(1, w.adsZoom, easeInOutQuad(this.adsT));
    const newFov = lerp(this.camera.fov, targetFov, 1 - Math.exp(-18 * dt));
    if (Math.abs(newFov - this.camera.fov) > 0.0005) {
      this.camera.fov = newFov;
      this.camera.updateProjectionMatrix();
    }
  }

  /* ================================================================ */
  /* Touch aim assist + auto-shoot                                     */
  /* ================================================================ */

  private assistParams() {
    const lvl = this.settings.aimAssist;
    return lvl === 'off' ? null : AIM_ASSIST[lvl];
  }

  /** Nearest valid target to the view direction, scored by angular gap from crosshair to target edge. */
  private findAssistTarget(coneDeg: number): AssistTarget | null {
    const yaw = this.player.yaw + this.recYaw;
    const lim = Math.PI / 2 - 0.02;
    const pitch = clamp(this.player.pitch + this.recPitch, -lim, lim);
    const cp = Math.cos(pitch);
    const fx = -Math.sin(yaw) * cp;
    const fy = Math.sin(pitch);
    const fz = -Math.cos(yaw) * cp;
    const ox = this.player.pos.x;
    const oy = this.player.pos.y + this.eyeH;
    const oz = this.player.pos.z;
    const cone = THREE.MathUtils.degToRad(coneDeg);
    let best: AssistTarget | null = null;
    const consider = (x: number, y: number, z: number, r: number) => {
      const dx = x - ox;
      const dy = y - oy;
      const dz = z - oz;
      const dist = Math.hypot(dx, dy, dz);
      if (dist < 0.6) return;
      const dot = (dx * fx + dy * fy + dz * fz) / dist;
      const ang = Math.acos(clamp(dot, -1, 1));
      const gap = Math.max(0, ang - Math.atan2(r, dist));
      if (gap > cone) return;
      if (!best || gap < best.gap) best = { x, y, z, gap };
    };
    for (const t of this.targets) {
      if (t.alive) consider(t.pos.x, t.pos.y, t.pos.z, t.radius);
    }
    for (const b of this.bots) {
      if (b.dead || this.clock - b.bornAt < 0) continue;
      const poseCr = b.crouch * (1 - b.slidePose);
      const th = -0.72 * b.slidePose;
      const ct = Math.cos(th);
      const st = Math.sin(th);
      const sy = Math.sin(b.yaw);
      const cyw = Math.cos(b.yaw);
      const put = (ly: number, r: number) => {
        // local point (0, ly, 0) -> slide lean around X -> yaw -> world
        const wy = b.pos.y + ly * ct * b.build;
        const wz = ly * st * b.build;
        consider(b.pos.x + wz * sy, wy, b.pos.z + wz * cyw, r);
      };
      put(1.05 - 0.42 * poseCr, 0.5 * b.build);
      put(1.86 - 0.58 * poseCr, b.headR * b.build);
    }
    return best;
  }

  /** Touch slowdown while the crosshair rests on a target. 0 when assist is off. */
  private aimAssistSlow(): number {
    if (!this.touchMode) return 0;
    const p = this.assistParams();
    if (!p) return 0;
    const window = 1.6;
    const t = this.findAssistTarget(window);
    if (!t) return 0;
    const prox = clamp(1 - t.gap / THREE.MathUtils.degToRad(window), 0, 1);
    // Fast flicks are not slowed down: the slowdown only helps fine adjustment.
    const flick = THREE.MathUtils.smoothstep(this.dragRate, 1.4, 3.6);
    return p.slow * prox * (1 - flick);
  }

  /** Gentle pull toward the nearest target while the player is actively aiming; never snaps or tracks alone. */
  private applyAimAssist(dt: number): void {
    if (!this.touchMode) return;
    if (this.phase !== 'playing' || this.isPlayerDowned()) return;
    const p = this.assistParams();
    if (!p) return;
    // Only while the finger is actually dragging: a resting thumb must not centre the view by itself.
    if (this.clock - this.lastTouchLookAt > 0.14) return;
    const t = this.findAssistTarget(p.cone);
    if (!t) return;
    const yaw = this.player.yaw + this.recYaw;
    const lim = Math.PI / 2 - 0.02;
    const pitch = clamp(this.player.pitch + this.recPitch, -lim, lim);
    const dx = t.x - this.player.pos.x;
    const dy = t.y - (this.player.pos.y + this.eyeH);
    const dz = t.z - this.player.pos.z;
    const dist = Math.hypot(dx, dy, dz) || 1;
    const wantYaw = Math.atan2(-dx, -dz);
    const wantPitch = Math.asin(clamp(dy / dist, -1, 1));
    let eYaw = wantYaw - yaw;
    while (eYaw > Math.PI) eYaw -= Math.PI * 2;
    while (eYaw < -Math.PI) eYaw += Math.PI * 2;
    const ePitch = wantPitch - pitch;
    const err = Math.hypot(eYaw, ePitch);
    if (err < 0.0008) return;
    // Fast flicks get much less pull so assist never fights a snap across a target.
    const flick = THREE.MathUtils.smoothstep(this.dragRate, 1.8, 4.4);
    const strength = 1 - 0.85 * flick;
    if (strength <= 0.02) return;
    const k = 1 - Math.exp(-p.pull * strength * dt);
    let dYaw = eYaw * k;
    let dPitch = ePitch * k;
    const step = Math.hypot(dYaw, dPitch);
    const maxStep = p.max * strength * dt;
    if (step > maxStep) {
      const s = maxStep / step;
      dYaw *= s;
      dPitch *= s;
    }
    this.player.yaw += dYaw;
    this.player.pitch = clamp(this.player.pitch + dPitch, -lim, lim);
  }

  /** Is the crosshair ray (recoil included, weapon spread excluded) on a live target? */
  private crosshairOnValidTarget(): boolean {
    const lim = Math.PI / 2 - 0.02;
    const yaw = this.player.yaw + this.recYaw;
    const pitch = clamp(this.player.pitch + this.recPitch, -lim, lim);
    const cp = Math.cos(pitch);
    const dir = this.tmpG.set(-Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp);
    const origin = this.tmpF.set(this.camera.position.x, this.camera.position.y, this.camera.position.z);
    const hit = this.castRay(origin, dir);
    return hit.kind === 'sphere' || hit.kind === 'bot';
  }

  /** Auto-shoot: fire only while the crosshair is on a valid target. tryFire enforces rate, ammo and reloads. */
  private updateAutoShoot(): void {
    const on = this.settings.autoShoot && this.phase === 'playing' && !this.isPlayerDowned();
    if (!on) {
      this.autoShooting = false;
      return;
    }
    if (this.crosshairOnValidTarget()) {
      this.autoShooting = true;
      this.tryFire();
    } else {
      this.autoShooting = false;
    }
  }

  /* ================================================================ */
  /* Weapon state + viewmodel                                          */
  /* ================================================================ */

  /** Modes with a fixed loadout hand out a weapon with bottomless magazines. */
  private isInfiniteAmmo(): boolean {
    return this.config ? modeHasInfiniteAmmo(this.config.mode) : false;
  }

  /** Gauntlet and Duel: the only modes that use spare mags, pickups and wave logic. */
  private usesReserve(): boolean {
    const m = this.config?.mode;
    return m === 'gauntlet' || m === 'duel';
  }

  /** Modes with combat health: Arena, Gauntlet and Duel. */
  private isFightMode(): boolean {
    return !!this.config && FIGHT_MODES.includes(this.config.mode);
  }

  private isPlayerDowned(): boolean {
    return this.isFightMode() && this.phase === 'playing' && this.clock < this.combat.downUntil;
  }

  private scopeActive(): boolean {
    if (!this.config) return false;
    const w = WEAPONS[this.currentWeapon];
    if (!w.scoped) return false;
    if (this.reloading.active && this.reloading.weapon === this.currentWeapon) return false;
    return this.adsT > 0.6;
  }

  private applyWeaponVisibility(showCurrent = true): void {
    (Object.keys(this.models) as WeaponId[]).forEach((id) => {
      const m = this.models[id];
      let vis = showCurrent && id === this.currentWeapon;
      if (vis && WEAPONS[id].scoped && (this.phase === 'playing' || this.phase === 'countdown') && this.scopeActive()) vis = false;
      m.group.visible = vis;
    });
  }

  private currentSpreadDeg(): number {
    const w = WEAPONS[this.currentWeapon];
    // Through a scope the reticle IS the bullet path: no sway, no bloom, no movement penalty.
    // The shot leaves the barrel along the exact camera axis, which is the reticle center dot on screen.
    if (w.scoped && this.scopeActive()) return 0;
    const e = easeInOutQuad(this.adsT);
    const base = lerp(w.hipSpread, w.adsSpread, e);
    const speedRatio = clamp(Math.hypot(this.player.vel.x, this.player.vel.z) / 6.2, 0, 1.4);
    const movePen = speedRatio * lerp(0.36, 0.03, e);
    const low = this.lowProfile() ? 0.84 : 1;
    return Math.max(0.004, (base + this.bloom + movePen) * low);
  }

  private startReload(): void {
    if (this.phase !== 'playing') return;
    if (this.isInfiniteAmmo()) return;
    const w = WEAPONS[this.currentWeapon];
    if (this.reloading.active) return;
    if (this.ammo[this.currentWeapon] >= w.magSize) return;
    // Wave modes spend a spare mag. With no spares left the reload still works, but it is much slower,
    // so an empty reserve can never soft-lock the run.
    const reserveMode = this.usesReserve();
    const consume = reserveMode && this.reserve.mags > 0;
    const slow = reserveMode && !consume;
    const duration = w.reloadTime * (slow ? WAVE_TUNING.slowReloadMult : 1);
    this.reloading = { active: true, weapon: this.currentWeapon, start: this.clock, duration, consume };
    this.autoReloadAt = 0;
    audio.startReload(w.class, slow ? 1 / WAVE_TUNING.slowReloadMult : 1);
    this.vibrate(8);
    if (slow) this.hudFx.toast('NO SPARE MAGS · SLOW RELOAD', 'warn');
    this.emitHud(true);
  }

  private cancelReload(): void {
    if (this.reloading.active) {
      this.reloading.active = false;
      this.reloading.consume = false;
      audio.stopReload();
    }
  }

  /** Slot keys pick a weapon inside the current class (1-4). */
  private switchWeaponBySlot(slot: number): void {
    const list = this.weaponCycle();
    const id = list[slot - 1];
    if (id) this.switchWeapon(id);
  }

  private switchWeapon(id: WeaponId): void {
    if (id === this.currentWeapon) return;
    if (this.phase !== 'playing' && this.phase !== 'countdown') return;
    if (this.isInfiniteAmmo()) return;
    this.cancelReload();
    this.autoReloadAt = 0;
    this.currentWeapon = id;
    this.raiseT = 0;
    this.nextFireAt = Math.max(this.nextFireAt, this.clock + 0.12);
    this.bloom = 0;
    // keep recoil offsets decaying naturally but clear part of the kick
    this.kick *= 0.3;
    if (this.flashModel) {
      this.flashModel.flash.visible = false;
      this.flashModel = null;
    }
    audio.stopReload();
    audio.emptyClick();
    this.applyWeaponVisibility();
    this.hudFx.showScope(false);
    this.emitHud(true);
  }

  private updateWeapon(dt: number, simulate: boolean): void {
    const w = WEAPONS[this.currentWeapon];
    const reloadingThis = this.reloading.active && this.reloading.weapon === this.currentWeapon;

    const adsTarget = this.mouseRight && !reloadingThis && !this.isPlayerDowned() ? 1 : 0;
    const adsRate = adsTarget > this.adsT ? 15 : 13;
    this.adsT += (adsTarget - this.adsT) * (1 - Math.exp(-adsRate * dt));
    if (this.adsT < 0.001) this.adsT = 0;

    if (this.raiseT < 1) this.raiseT = Math.min(1, this.raiseT + dt / 0.16);

    // decay
    this.bloom = Math.max(0, this.bloom - w.bloomRecover * dt);
    this.kick *= Math.exp(-15 * dt);
    this.shakeAmp *= Math.exp(-9 * dt);
    this.swayX *= Math.exp(-8 * dt);
    this.swayY *= Math.exp(-8 * dt);

    if (this.flashModel && this.clock >= this.flashUntil) {
      this.flashModel.flash.visible = false;
      this.flashModel = null;
    }

    if (!simulate) return;

    if (this.reloading.active) {
      if (this.clock - this.reloading.start >= this.reloading.duration) {
        const rw = this.reloading.weapon;
        this.ammo[rw] = WEAPONS[rw].magSize;
        if (this.reloading.consume) this.reserve.mags = Math.max(0, this.reserve.mags - 1);
        this.reloading.active = false;
        this.reloading.consume = false;
        this.emitHud(true);
      }
    }

    if (this.autoReloadAt > 0 && this.clock >= this.autoReloadAt) {
      this.autoReloadAt = 0;
      if (this.ammo[this.currentWeapon] <= 0 && !this.reloading.active) this.startReload();
    }

    this.applyWeaponVisibility();
  }

  private updateWeaponPose(_dt: number): void {
    // NOTE: weapon root is a child of the camera, so its local space is camera space.
    const model = this.models[this.currentWeapon];
    const w = WEAPONS[this.currentWeapon];
    const e = easeInOutQuad(this.adsT);

    let px = lerp(model.hipPos.x, model.adsPos.x, e);
    let py = lerp(model.hipPos.y, model.adsPos.y, e);
    let pz = lerp(model.hipPos.z, model.adsPos.z, e);
    let rx = lerp(model.hipRot.x, model.adsRot.x, e);
    let ry = lerp(model.hipRot.y, model.adsRot.y, e);
    let rz = lerp(model.hipRot.z, model.adsRot.z, e);
    // shrink the viewmodel slightly while aiming so the sight picture stays clear
    model.group.scale.setScalar(lerp(1, ADS_SCALE, e));

    // bob + movement sway
    const speedRatio = clamp(Math.hypot(this.player.vel.x, this.player.vel.z) / 6.2, 0, 1.15);
    const moving = this.player.onGround ? speedRatio : 0;
    const bobScale = (1 - e * 0.88) * moving;
    px += Math.sin(this.player.bobT) * 0.011 * bobScale;
    py += -Math.abs(Math.cos(this.player.bobT)) * 0.009 * bobScale;
    rz += Math.sin(this.player.bobT) * 0.012 * bobScale;

    // look sway
    const swayScale = 1 - e * 0.65;
    px += this.swayX * 0.5 * swayScale;
    py += -this.swayY * 0.42 * swayScale;
    ry += this.swayX * 1.5 * swayScale;
    rx += this.swayY * 1.2 * swayScale;
    rz += -this.swayX * 0.9 * swayScale;

    // recoil kick
    px += this.kick * 0.06;
    py += this.kick * 0.14;
    pz += this.kick * 0.62;
    rx += this.kick * 2.5;
    rz += this.kick * 0.25 * (Math.random() * 2 - 1);

    // reload animation
    const reloadingThis = this.reloading.active && this.reloading.weapon === this.currentWeapon;
    if (reloadingThis) {
      const p = clamp((this.clock - this.reloading.start) / this.reloading.duration, 0, 1);
      const s = Math.sin(Math.PI * p);
      animateReload(model, p);
      const adsMul = 1 - e * 0.4;
      rz += model.reloadTiltZ * s * adsMul;
      rx += model.reloadTiltX * s * adsMul;
      py -= model.reloadDip * s * adsMul;
      px -= model.reloadDip * 0.5 * s * adsMul;
    } else if (this.adsT < 0.05) {
      animateReload(model, 0);
    } else {
      animateReload(model, 0);
    }

    // weapon switch raise
    if (this.raiseT < 1) {
      const k = 1 - easeOutCubic(this.raiseT);
      py -= k * 0.26;
      rx -= k * 0.55;
      rz += k * 0.12;
    }

    // landing dip
    py -= this.player.landKick * 0.35;

    // sprint-like bob for movement tilt
    ry += -this.player.strafeInput * 0.02 * moving * (1 - e * 0.7);

    this.weaponRoot.position.set(0, 0, 0);
    this.weaponRoot.rotation.set(0, 0, 0);
    model.group.position.set(px, py, pz);
    model.group.rotation.set(rx, ry, rz, 'YXZ');
    if (model.id !== this.currentWeapon) model.group.visible = false;

    // muzzle flash fade
    if (model.flash.visible) {
      const remain = clamp((this.flashUntil - this.clock) / Math.max(0.001, model.flashTime), 0, 1);
      model.flashMat.opacity = remain;
    }
    void w;
  }

  private updateHudCrosshair(): void {
    const w = WEAPONS[this.currentWeapon];
    const scoped = this.scopeActive();
    this.hudFx.showScope(scoped);
    if (scoped) return;
    const focal = window.innerHeight / 2 / Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2);
    const spreadRad = THREE.MathUtils.degToRad(this.currentSpreadDeg());
    const gap = this.settings.crosshair.gap + Math.tan(spreadRad) * focal;
    this.hudFx.setGap(gap);
    void w;
  }

  /* ================================================================ */
  /* Firing + hit detection                                            */
  /* ================================================================ */

  private tryFire(): void {
    if (this.phase !== 'playing') return;
    if (this.isPlayerDowned()) return;
    const w = WEAPONS[this.currentWeapon];
    if (this.reloading.active) return;
    if (this.clock < this.nextFireAt) return;
    const infinite = this.isInfiniteAmmo();

    if (!infinite && this.ammo[this.currentWeapon] <= 0) {
      if (this.clock - this.lastEmptyClick > 0.22) {
        this.lastEmptyClick = this.clock;
        audio.emptyClick();
        this.vibrate(22);
      }
      if (!this.reloading.active) this.startReload();
      return;
    }

    this.nextFireAt = this.clock + Math.max(w.fireInterval, w.cycleTime);
    if (!infinite) this.ammo[this.currentWeapon] -= 1;
    this.stats.shots += 1;
    this.stats.weaponShots[this.currentWeapon] = (this.stats.weaponShots[this.currentWeapon] ?? 0) + 1;

    const model = this.models[this.currentWeapon];
    model.flash.visible = true;
    model.flash.rotation.z = Math.random() * Math.PI * 2;
    model.flash.scale.setScalar(0.85 + Math.random() * 0.3);
    model.flashMat.opacity = 1;
    this.flashUntil = this.clock + model.flashTime;
    this.flashModel = model;

    // camera basis (quaternion is current; position synced in applyCamera)
    const origin = this.tmpA.copy(this.camera.position);
    const fwd = this.tmpB.set(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
    const right = this.tmpC.set(1, 0, 0).applyQuaternion(this.camera.quaternion);
    const up = this.tmpD.set(0, 1, 0).applyQuaternion(this.camera.quaternion);
    const spreadRad = THREE.MathUtils.degToRad(this.currentSpreadDeg());
    const r = Math.tan(spreadRad) * Math.sqrt(Math.random());
    const th = Math.random() * Math.PI * 2;
    const dir = this.tmpE.copy(fwd).addScaledVector(right, r * Math.cos(th)).addScaledVector(up, r * Math.sin(th)).normalize();

    // muzzle world position
    this.weaponRoot.updateMatrixWorld(true);
    const muzzlePos = this.tmpF;
    model.muzzle.getWorldPosition(muzzlePos);
    this.fx.flashLight(muzzlePos, model.flashColor, model.flashLight, model.flashTime * 1.1);
    audio.gunshot(w.class);
    // Semi-auto shots give one short pulse. Full-auto weapons rely on hit pulses instead of a constant buzz.
    if (!w.auto) this.vibrate(w.class === 'sniper' || w.class === 'cannon' ? 14 : 9);

    // Eject a tumbling brass casing and a light powder puff from the muzzle.
    const casPos = this.tmpG.copy(muzzlePos).addScaledVector(fwd, -0.5).addScaledVector(right, 0.085).addScaledVector(up, 0.035);
    const casVel = new THREE.Vector3()
      .copy(right)
      .multiplyScalar(1.5 + Math.random() * 0.9)
      .addScaledVector(up, 0.95 + Math.random() * 0.65)
      .addScaledVector(fwd, 0.3 + Math.random() * 0.25)
      .addScaledVector(this.player.vel, 0.55);
    casVel.y += (Math.random() - 0.5) * 0.3;
    this.fx.spawnCasing(casPos, casVel);
    this.fx.spawnSmoke(muzzlePos, fwd, w.class === 'cannon' ? 1.5 : w.class === 'sniper' ? 1.3 : 0.8);

    // hitscan
    const hit = this.castRay(origin, dir);
    const tracer = TRACERS[w.class];
    const dist = Math.max(0.6, origin.distanceTo(hit.point));
    this.fx.spawnTracerDir(muzzlePos, dir, dist, tracer.color, tracer.radius, tracer.life, 0.8);

    // recoil
    this.recPitch += THREE.MathUtils.degToRad(w.recoilPitch);
    this.recYaw += THREE.MathUtils.degToRad(w.recoilYaw) * (Math.random() * 2 - 1);
    this.bloom = Math.min(w.maxBloom, this.bloom + w.bloomPerShot);
    this.kick = Math.min(0.4, this.kick + w.kickBack);
    this.shakeAmp = Math.min(3.5, this.shakeAmp + w.shake * 0.5);

    if (hit.kind === 'sphere' && hit.target) {
      this.applySphereHit(hit.target, hit.part === 'head', hit.point);
    } else if (hit.kind === 'bot' && hit.bot) {
      this.applyBotHit(hit.bot, hit.part === 'head', hit.point);
    } else {
      this.applyMiss(hit.point);
    }

    if (!infinite && this.ammo[this.currentWeapon] === 0) this.autoReloadAt = this.clock + 0.24;
    this.emitHud(true);
  }

  private rayBox(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, minX: number, minY: number, minZ: number, maxX: number, maxY: number, maxZ: number, maxT: number): number {
    let tmin = 0;
    let tmax = maxT;
    const o = [ox, oy, oz];
    const d = [dx, dy, dz];
    const mn = [minX, minY, minZ];
    const mx = [maxX, maxY, maxZ];
    for (let i = 0; i < 3; i++) {
      if (Math.abs(d[i]) < 1e-8) {
        if (o[i] < mn[i] || o[i] > mx[i]) return Infinity;
        continue;
      }
      let t1 = (mn[i] - o[i]) / d[i];
      let t2 = (mx[i] - o[i]) / d[i];
      if (t1 > t2) {
        const tt = t1;
        t1 = t2;
        t2 = tt;
      }
      if (t1 > tmin) tmin = t1;
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax) return Infinity;
    }
    return tmin;
  }

  private castRay(origin: THREE.Vector3, dir: THREE.Vector3): RayHit {
    const hit = this.rayHit;
    hit.kind = 'world';
    hit.target = null;
    hit.bot = null;
    hit.part = 'body';
    hit.t = 0;

    const ox = origin.x;
    const oy = origin.y;
    const oz = origin.z;
    const dx = dir.x;
    const dy = dir.y;
    const dz = dir.z;
    let bestT = Infinity;
    let bestTarget: SphereTarget | null = null;
    let bestBot: BotEntity | null = null;
    let bestPart: 'head' | 'body' = 'body';

    // sphere targets
    for (const t of this.targets) {
      if (!t.alive) continue;
      const cx = t.pos.x - ox;
      const cy = t.pos.y - oy;
      const cz = t.pos.z - oz;
      const proj = cx * dx + cy * dy + cz * dz;
      if (proj <= 0) continue;
      const d2 = cx * cx + cy * cy + cz * cz - proj * proj;
      const R = t.radius;
      if (d2 > R * R) continue;
      const th = proj - Math.sqrt(R * R - d2);
      if (th < bestT) {
        bestT = th;
        bestTarget = t;
        bestBot = null;
        const core = R * t.coreRatio;
        bestPart = d2 <= core * core ? 'head' : 'body';
      }
    }

    // bots: head sphere + body box. The ray is rotated into each bot's local frame so hitboxes follow
    // the visual pose exactly: crouch lowers them, a slide tilts them, the warden scales them up.
    for (const b of this.bots) {
      if (b.dead) continue;
      const build = b.build;
      const sp = b.slidePose;
      const poseCr = b.crouch * (1 - sp);
      // world -> bot local: undo yaw, then undo the slide lean (rotation.x = -0.72 * sp)
      const cy = Math.cos(b.yaw);
      const sy = Math.sin(b.yaw);
      let lox = (ox - b.pos.x) * cy - (oz - b.pos.z) * sy;
      let loz = (ox - b.pos.x) * sy + (oz - b.pos.z) * cy;
      let loy = oy - b.pos.y;
      let ldx = dx * cy - dz * sy;
      let ldz = dx * sy + dz * cy;
      let ldy = dy;
      if (sp > 0.001) {
        const th = -0.72 * sp;
        const ct = Math.cos(th);
        const st = Math.sin(th);
        const y2 = loy * ct + loz * st;
        const z2 = -loy * st + loz * ct;
        loy = y2;
        loz = z2;
        const dy2 = ldy * ct + ldz * st;
        const dz2 = -ldy * st + ldz * ct;
        ldy = dy2;
        ldz = dz2;
      }
      const hx = -lox;
      const hy = (1.86 - 0.58 * poseCr) * build - loy;
      const hz = -loz;
      const hp = hx * ldx + hy * ldy + hz * ldz;
      if (hp > 0) {
        const d2 = hx * hx + hy * hy + hz * hz - hp * hp;
        const R = b.headR * build;
        if (d2 <= R * R) {
          const th = hp - Math.sqrt(R * R - d2);
          if (th < bestT) {
            bestT = th;
            bestBot = b;
            bestTarget = null;
            bestPart = 'head';
          }
        }
      }
      const tb = this.rayBox(
        lox,
        loy,
        loz,
        ldx,
        ldy,
        ldz,
        -0.34 * build,
        0.2 * build,
        -0.24 * build,
        0.34 * build,
        (1.6 - 0.46 * poseCr) * build,
        0.24 * build,
        bestT,
      );
      if (tb < bestT) {
        bestT = tb;
        bestBot = b;
        bestTarget = null;
        bestPart = 'body';
      }
    }

    if (bestTarget || bestBot) {
      hit.kind = bestTarget ? 'sphere' : 'bot';
      hit.target = bestTarget;
      hit.bot = bestBot;
      hit.part = bestPart;
      hit.t = bestT;
      hit.point.set(ox + dx * bestT, oy + dy * bestT, oz + dz * bestT);
      return hit;
    }

    // arena planes
    let tW = 130;
    const test = (t: number) => {
      if (t > 0.01 && t < tW) tW = t;
    };
    if (dy < -1e-6) test((0 - oy) / dy);
    else if (dy > 1e-6) test((ARENA.height - oy) / dy);
    if (dx > 1e-6) test((ARENA.halfWidth - ox) / dx);
    else if (dx < -1e-6) test((-ARENA.halfWidth - ox) / dx);
    if (dz > 1e-6) test((ARENA.frontZ - oz) / dz);
    else if (dz < -1e-6) test((ARENA.backZ - oz) / dz);

    hit.t = tW;
    hit.point.set(ox + dx * tW, oy + dy * tW, oz + dz * tW);
    return hit;
  }

  /* ================================================================ */
  /* Scoring + hit callbacks                                           */
  /* ================================================================ */

  private comboMult(): number {
    return 1 + Math.min(this.stats.combo, 40) * 0.015;
  }

  private award(points: number): number {
    const gained = points * this.comboMult() * this.config!.difficulty.scoreMult;
    this.stats.score += gained;
    const w = this.currentWeapon;
    this.stats.weaponScores[w] = (this.stats.weaponScores[w] ?? 0) + gained;
    return gained;
  }

  private penalize(points: number): void {
    this.stats.score = Math.max(0, this.stats.score - points);
  }

  private bumpCombo(): void {
    this.stats.combo += 1;
    if (this.stats.combo > this.stats.bestCombo) this.stats.bestCombo = this.stats.combo;
  }

  private recordReaction(ms: number): void {
    this.stats.reactionSamples.push(ms);
    if (this.stats.bestReaction === null || ms < this.stats.bestReaction) this.stats.bestReaction = ms;
  }

  private ensureProjectionFresh(): void {
    this.camera.updateMatrixWorld();
    this.camera.matrixWorldInverse.copy(this.camera.matrixWorld).invert();
  }

  private applyMiss(point: THREE.Vector3): void {
    const mode = this.config!.mode;
    this.stats.combo = 0;

    this.ensureProjectionFresh();
    if (mode === 'reaction' && this.reaction.waiting) {
      this.stats.premature += 1;
      const penalty = 75;
      this.penalize(penalty);
      this.hudFx.toast(`PREMATURE  −${penalty}`, 'bad');
    } else if (mode === 'precision') {
      this.penalize(25);
      this.hudFx.popScreen('−25', 'miss');
    }

    this.fx.spawnBurst(point, 0x9fc4ff, 5, 2.4, 0.036, 0.3, { up: 0.15, grav: 7, jitter: 0.02 });
    this.fx.spawnRing(point, 0x7fb6ff, 0.12, 0.8, 0.22);
    this.spawnImpactDecal(point);
    this.hudFx.miss();
    if (this.settings.hitSounds && this.clock - this.lastMissSound > 0.08) {
      this.lastMissSound = this.clock;
      audio.miss();
    }
  }

  /** Scorch mark + dust puff where a missed shot meets a wall, the floor or the ceiling. */
  private spawnImpactDecal(point: THREE.Vector3): void {
    const near = 0.25;
    const n = this.tmpG;
    if (point.y < near) n.set(0, 1, 0);
    else if (point.y > ARENA.height - near) n.set(0, -1, 0);
    else if (point.z < ARENA.backZ + near) n.set(0, 0, 1);
    else if (point.z > ARENA.frontZ - near) n.set(0, 0, -1);
    else if (point.x > ARENA.halfWidth - near) n.set(-1, 0, 0);
    else if (point.x < -ARENA.halfWidth + near) n.set(1, 0, 0);
    else return;
    this.fx.spawnDecal(point, n, 0.34 + Math.random() * 0.18);
    this.fx.spawnSmoke(point, n, 0.7);
  }

  private applySphereHit(t: SphereTarget, head: boolean, point: THREE.Vector3): void {
    const mode = this.config!.mode;
    this.stats.hits += 1;
    if (head) this.stats.headHits += 1;
    this.stats.weaponHits[this.currentWeapon] = (this.stats.weaponHits[this.currentWeapon] ?? 0) + 1;

    if (mode === 'tracking') {
      const w = WEAPONS[this.currentWeapon];
      const dmg = w.damage * (head ? w.headMult : 1);
      const gained = this.award(dmg * 0.42);
      this.bumpCombo();
      this.ensureProjectionFresh();
      this.hudFx.hitmarker(head ? 'head' : 'body');
      this.vibrate(head ? 16 : 8);
      if (this.settings.hitSounds) audio.hitmarker(head, false);
      if (this.settings.damageNumbers) this.hudFx.popNumber(String(Math.round(dmg)), point, this.camera, head ? 'head' : 'dmg');
      this.fx.spawnBurst(point, head ? 0xffb057 : 0xff9a52, head ? 6 : 4, 2.8, 0.042, 0.3, { up: 0.2, grav: 2, jitter: 0.04 });
      t.hp -= dmg;
      if (t.hp <= 0) {
        this.stats.kills += 1;
        this.stats.weaponKills[this.currentWeapon] = (this.stats.weaponKills[this.currentWeapon] ?? 0) + 1;
        const bonus = this.award(260);
        this.bumpCombo();
        audio.destroy('target');
        this.hudFx.hitmarker(head ? 'headkill' : 'kill');
        this.vibrate(28);
        if (this.settings.hitSounds) audio.hitmarker(head, true);
        this.fx.spawnRing(t.pos, 0xffa25e, t.radius * 1.4, t.radius * 6.5, 0.36);
        this.fx.spawnBurst(t.pos, 0xff8a3d, 22, 6, 0.08, 0.6, { up: 0.4 });
        this.fx.spawnBurst(t.pos, 0xffffff, 8, 4.5, 0.05, 0.36, { up: 0.4 });
        if (this.settings.damageNumbers) this.hudFx.popNumber(`+${Math.round(bonus)}`, t.pos, this.camera, 'score');
        this.removeTarget(t);
        this.trackingNextAt = this.clock + 0.38;
      }
      void gained;
      return;
    }

    // one-hit modes: volley, precision, reaction, flick
    const held = Math.max(0, this.elapsed - t.spawnTime);
    let base = 0;
    if (mode === 'volley') {
      base = 140 + 110 * clamp(1 - held / 2.4, 0, 1) + (head ? 60 : 0);
    } else if (mode === 'precision') {
      const dist = Math.hypot(t.pos.x - this.player.pos.x, t.pos.z - this.player.pos.z);
      const weight = clamp((0.28 / t.radius) * (dist / 16), 0.25, 3.6);
      base = 120 + 140 * weight + 50 * clamp(1 - held / 3, 0, 1) + (head ? 80 : 0);
    } else if (mode === 'flick') {
      const remaining = t.hasExpiry ? clamp((t.expireAt - this.clock) / Math.max(0.01, t.lifetime), 0, 1) : 0;
      base = 110 + 90 * remaining + Math.min(t.entryAngle, 45) * 2.2 + (head ? 55 : 0);
    } else if (mode === 'reaction') {
      const rt = held * 1000;
      base = 100 + clamp(300 - rt, 0, 300) + (head ? 50 : 0);
    }

    const gained = this.award(base);
    this.bumpCombo();
    this.stats.kills += 1;
    this.stats.weaponKills[this.currentWeapon] = (this.stats.weaponKills[this.currentWeapon] ?? 0) + 1;

    // reaction time is only meaningful where a target appears and must be hit quickly
    if (mode === 'flick' || mode === 'reaction') {
      this.recordReaction(held * 1000);
    }

    const color = TARGET_COLORS[t.visual.kind].accent;
    this.ensureProjectionFresh();
    this.fx.spawnBurst(t.pos, color, 18, 5.6, 0.075, 0.55, { up: 0.4 });
    this.fx.spawnBurst(t.pos, 0xffffff, 7, 4.2, 0.05, 0.34, { up: 0.4 });
    this.fx.spawnRing(t.pos, head ? 0xffb057 : color, t.radius * 1.3, t.radius * 6, 0.34);
    audio.destroy(head ? 'core' : 'target');
    this.hudFx.hitmarker(head ? 'headkill' : 'kill');
    this.vibrate(28);
    if (this.settings.hitSounds) audio.hitmarker(head, true);
    if (this.settings.damageNumbers) this.hudFx.popNumber(`+${Math.round(gained)}`, point, this.camera, head ? 'core' : 'score');

    const entryDir = t.dir;
    const expireAt = t.expireAt;
    const lifetime = t.lifetime;
    const entryAngle = t.entryAngle;
    this.removeTarget(t);

    if (mode === 'reaction') {
      this.onReactionKilled(held * 1000);
    } else if (mode === 'flick') {
      void entryDir;
      void expireAt;
      void lifetime;
      void entryAngle;
      // next target spawns on the following update tick (immediate refill)
    }
  }

  private applyBotHit(b: BotEntity, head: boolean, point: THREE.Vector3): void {
    const w = WEAPONS[this.currentWeapon];
    this.stats.hits += 1;
    if (head) this.stats.headHits += 1;
    this.stats.weaponHits[this.currentWeapon] = (this.stats.weaponHits[this.currentWeapon] ?? 0) + 1;
    const dmg = w.damage * (head ? w.headMult : 1);
    b.hp -= dmg;
    b.hitFlash = 0.09;
    b.lastHitAt = this.clock;

    // Hunters juke when hit: a quick evasive slide breaks up easy follow-up shots.
    if ((b.variant === 'hunter' || b.variant === 'warden') && b.hp > 0 && b.slideT <= 0 && this.clock >= b.slideCdUntil) {
      if (Math.random() < (head ? 0.55 : 0.3)) this.startHunterSlide(b, true);
    }

    this.ensureProjectionFresh();
    this.hudFx.hitmarker(head ? 'head' : 'body');
    this.vibrate(head ? 16 : 8);
    if (this.settings.hitSounds) audio.hitmarker(head, false);
    if (this.settings.damageNumbers) this.hudFx.popNumber(String(Math.round(dmg)), point, this.camera, head ? 'head' : 'dmg');
    this.fx.spawnBurst(point, head ? 0xffb057 : 0xbfd8ff, head ? 8 : 5, 3.4, 0.045, 0.34, { up: 0.2, grav: 5, jitter: 0.05 });

    this.updateBotHpBar(b, false);

    if (b.hp <= 0) {
      this.stats.kills += 1;
      const base =
        (b.variant === 'stationary' ? 120 : b.variant === 'strafer' ? 175 : b.variant === 'aggressive' ? 230 : b.variant === 'hunter' ? 320 : 700) +
        (head ? 95 : 0);
      const gained = this.award(base);
      this.bumpCombo();
      this.stats.weaponKills[this.currentWeapon] = (this.stats.weaponKills[this.currentWeapon] ?? 0) + 1;
      audio.destroy('bot');
      this.hudFx.hitmarker(head ? 'headkill' : 'kill');
      this.vibrate(28);
      if (this.settings.hitSounds) audio.hitmarker(head, true);
      if (this.settings.damageNumbers) this.hudFx.popNumber(`+${Math.round(gained)}`, point, this.camera, 'score');
      const center = this.tmpBurst.set(b.pos.x, b.pos.y + 1.25, b.pos.z);
      this.fx.spawnRing(center, 0xff8a5a, 0.5, 5.4, 0.38);
      this.fx.spawnBurst(center, 0xff9a52, 22, 6.2, 0.085, 0.65, { up: 0.5, jitter: 0.5 });
      this.fx.spawnBurst(center, 0xcfe2ff, 9, 4.6, 0.055, 0.42, { up: 0.5, jitter: 0.4 });
      this.removeBot(b);
      if (this.usesReserve()) {
        // Wave modes: hunters drop supplies. The next wave is handled by the wave manager, not a respawn timer.
        this.dropPickups(b);
      } else {
        const delay = (0.55 + Math.random() * 0.25) / (0.55 + 0.45 * this.config!.difficulty.spawnRateMult);
        this.pendingBots.push({ at: this.clock + delay });
      }
    }
  }

  private updateBotHpBar(b: BotEntity, regenerating: boolean): void {
    const frac = clamp(b.hp / b.maxHp, 0, 1);
    b.visual.hpFill.scale.x = Math.max(0.001, frac);
    b.visual.hpMat.color.setHex(regenerating ? 0x6fe3a1 : frac < 0.35 ? 0xff7a45 : b.accent);
  }

  /* ---------------- Arena: player health ---------------- */

  private updatePlayerCombat(): void {
    if (!this.isFightMode()) return;
    const c = this.combat;
    if (c.hp <= 0 && this.clock >= c.downUntil) {
      c.hp = c.maxHp;
      c.invulnUntil = this.clock + BOT_TUNING.redeployInvuln;
      for (const b of this.bots) {
        b.telegraphUntil = 0;
        b.nextShotAt = Math.max(b.nextShotAt, this.clock + rand(1.0, 2.0));
      }
      this.hudFx.toast('REDEPLOYED', 'info');
      this.emitHud(true);
    }
  }

  private damagePlayer(amount: number, source?: THREE.Vector3): void {
    const c = this.combat;
    if (this.clock < c.downUntil) return;
    if (this.clock < c.invulnUntil) return;
    c.hp = Math.max(0, c.hp - amount);
    // Directional hit marker: rotate a red arc toward the shooter, measured from the camera yaw.
    if (source) {
      const dx = source.x - this.player.pos.x;
      const dz = source.z - this.player.pos.z;
      const fx = -Math.sin(this.player.yaw);
      const fz = -Math.cos(this.player.yaw);
      const rx = Math.cos(this.player.yaw);
      const rz = -Math.sin(this.player.yaw);
      this.hudFx.hurt(THREE.MathUtils.radToDeg(Math.atan2(dx * rx + dz * rz, dx * fx + dz * fz)));
    } else {
      this.hudFx.hurt();
    }
    this.hudFx.popScreen(`−${amount}`, 'miss');
    this.shakeAmp = Math.min(3.5, this.shakeAmp + 0.5);
    audio.playerHurt();
    if (c.hp <= 0) {
      c.downUntil = this.clock + BOT_TUNING.downTime;
      c.invulnUntil = c.downUntil + BOT_TUNING.redeployInvuln;
      this.stats.combo = 0;
      this.penalize(BOT_TUNING.downPenalty);
      this.firing = false;
      this.mouseRight = false;
      for (const b of this.bots) b.telegraphUntil = 0;
      this.hudFx.toast(`YOU WERE DOWNED  −${BOT_TUNING.downPenalty}`, 'bad');
      audio.playerDown();
    }
    this.emitHud(true);
  }

  /* ================================================================ */
  /* Target helpers                                                    */
  /* ================================================================ */

  private progress(): number {
    return clamp(this.elapsed / Math.max(1, this.config!.duration), 0, 1);
  }

  private removeTarget(t: SphereTarget): void {
    t.alive = false;
    this.scene.remove(t.visual.group);
    this.scene.remove(t.shadow);
    const i = this.targets.indexOf(t);
    if (i >= 0) this.targets.splice(i, 1);
  }

  private removeBot(b: BotEntity): void {
    b.dead = true;
    this.scene.remove(b.visual.group);
    this.scene.remove(b.visual.hpGroup);
    this.scene.remove(b.shadow);
    const i = this.bots.indexOf(b);
    if (i >= 0) this.bots.splice(i, 1);
  }

  private pickTargetPos(opts: {
    minSepDeg?: number;
    minAimDeg?: number;
    avoidDir?: THREE.Vector3 | null;
    minAvoidDeg?: number;
    xAbs?: number;
    yMin?: number;
    yMax?: number;
    zMin?: number;
    zMax?: number;
    sampler?: () => THREE.Vector3;
  }): THREE.Vector3 {
    const xAbs = opts.xAbs ?? 11.6;
    const yMin = opts.yMin ?? 1.35;
    const yMax = opts.yMax ?? 6.2;
    const zMin = opts.zMin ?? -30;
    const zMax = opts.zMax ?? -9;
    const sampler = opts.sampler ?? (() => new THREE.Vector3(rand(-xAbs, xAbs), rand(yMin, yMax), rand(zMin, zMax)));

    // forward from aim
    const cp = Math.cos(this.player.pitch);
    const aimF = this.tmpG.set(-Math.sin(this.player.yaw) * cp, Math.sin(this.player.pitch), -Math.cos(this.player.yaw) * cp);

    const attempt = (sepDeg: number, aimDeg: number, avoidDeg: number): THREE.Vector3 | null => {
      const cosAim = Math.cos(THREE.MathUtils.degToRad(aimDeg));
      const cosSep = Math.cos(THREE.MathUtils.degToRad(sepDeg));
      const cosAvoid = Math.cos(THREE.MathUtils.degToRad(avoidDeg));
      for (let i = 0; i < 28; i++) {
        const p = sampler();
        const dx = p.x - SPAWN_EYE.x;
        const dy = p.y - SPAWN_EYE.y;
        const dz = p.z - SPAWN_EYE.z;
        const len = Math.hypot(dx, dy, dz) || 1;
        const ux = dx / len;
        const uy = dy / len;
        const uz = dz / len;
        if (aimDeg > 0 && ux * aimF.x + uy * aimF.y + uz * aimF.z > cosAim) continue;
        if (opts.avoidDir && avoidDeg > 0) {
          if (ux * opts.avoidDir.x + uy * opts.avoidDir.y + uz * opts.avoidDir.z > cosAvoid) continue;
        }
        if (sepDeg > 0) {
          let ok = true;
          for (const t of this.targets) {
            if (!t.alive) continue;
            const tx = t.pos.x - SPAWN_EYE.x;
            const ty = t.pos.y - SPAWN_EYE.y;
            const tz = t.pos.z - SPAWN_EYE.z;
            const tl = Math.hypot(tx, ty, tz) || 1;
            if ((ux * tx + uy * ty + uz * tz) / tl > cosSep) {
              ok = false;
              break;
            }
          }
          if (!ok) continue;
        }
        return p;
      }
      return null;
    };

    const sep = opts.minSepDeg ?? 0;
    const aim = opts.minAimDeg ?? 0;
    const avoid = opts.minAvoidDeg ?? 0;
    return (
      attempt(sep, aim, avoid) ??
      attempt(sep * 0.5, aim * 0.5, avoid * 0.55) ??
      attempt(sep * 0.25, 0, avoid * 0.3) ??
      sampler()
    );
  }

  private createSphereTarget(kind: TargetVisualKind, pos: THREE.Vector3, radius: number, coreRatio: number, extra?: Partial<SphereTarget>): SphereTarget {
    const visual = createTargetVisual(kind, coreRatio);
    visual.group.position.copy(pos);
    visual.group.scale.setScalar(radius * 0.3);
    this.scene.add(visual.group);
    const shadow = createGroundShadow(clamp(0.62 - pos.y * 0.035, 0.18, 0.6));
    shadow.position.set(pos.x, 0.028, pos.z);
    const shadowSize = Math.max(radius * 1.1, 0.42);
    shadow.scale.set(shadowSize, shadowSize, 1);
    this.scene.add(shadow);
    const t: SphereTarget = {
      id: this.nextId++,
      kind,
      pos: pos.clone(),
      radius,
      coreRatio,
      visual,
      shadow,
      alive: true,
      spawnTime: this.elapsed,
      bornAt: this.clock,
      hp: 1,
      maxHp: 1,
      hasExpiry: false,
      expireAt: 0,
      lifetime: 0,
      entryAngle: 0,
      dir: null,
      motion: null,
      seed: Math.random() * Math.PI * 2,
      ...extra,
    };
    this.targets.push(t);
    return t;
  }

  /* ================================================================ */
  /* Modes                                                             */
  /* ================================================================ */

  private initMode(): void {
    const mode = this.config!.mode;
    const d = this.config!.difficulty;
    if (mode === 'volley') {
      const n = this.gridDesired();
      for (let i = 0; i < n; i++) this.spawnGridTarget();
    } else if (mode === 'precision') {
      const n = this.precisionDesired();
      for (let i = 0; i < n; i++) this.spawnPrecisionTarget();
    } else if (mode === 'tracking') {
      this.spawnTrackingTarget();
    } else if (mode === 'reaction') {
      this.reaction.waiting = true;
      this.reaction.targetUp = false;
      this.reaction.adapt = 0;
      this.reaction.lastReaction = null;
      this.reaction.recent = [];
      this.reaction.nextAt = this.clock + rand(0.85, 1.5) / d.spawnRateMult;
    } else if (mode === 'flick') {
      this.spawnFlickTarget();
    } else if (mode === 'arena') {
      const n = this.botsDesired();
      for (let i = 0; i < n; i++) this.spawnBot(0.09 * i);
    } else if (mode === 'gauntlet') {
      this.armWave(WAVE_TUNING.firstBreak);
    } else if (mode === 'duel') {
      this.armWave(WAVE_TUNING.firstBreak + 0.5);
    }
  }

  private updateMode(dt: number): void {
    const mode = this.config!.mode;
    const d = this.config!.difficulty;

    if (mode === 'volley') {
      const desired = this.gridDesired();
      while (this.targets.length < desired) this.spawnGridTarget();
    } else if (mode === 'precision') {
      const desired = this.precisionDesired();
      while (this.targets.length < desired) this.spawnPrecisionTarget();
    } else if (mode === 'tracking') {
      if (this.targets.length === 0 && this.clock >= this.trackingNextAt) {
        this.spawnTrackingTarget();
      }
      for (const t of this.targets) {
        if (t.motion) this.updateTrackingTarget(t, dt);
      }
    } else if (mode === 'reaction') {
      this.updateReaction();
    } else if (mode === 'flick') {
      if (this.targets.length === 0 && this.clock >= this.flick.nextAt) this.spawnFlickTarget();
    } else if (mode === 'arena') {
      this.updateBots(dt);
    } else if (mode === 'gauntlet' || mode === 'duel') {
      this.updateWaveMode();
      this.updateBots(dt);
      this.updatePickups(dt);
    }

    this.updateTargetVisuals(dt);
    void d;
  }

  /* ---------------- Wave modes: Gauntlet + Duel ---------------- */

  /** Enemies per Gauntlet wave: 1 for waves 1-3, 2 for 4-8, 3 for 9-12, 4 from wave 13. */
  private waveEnemyCount(wave: number): number {
    if (wave <= 3) return 1;
    if (wave <= 8) return 2;
    if (wave <= 12) return 3;
    return 4;
  }

  /** Starts the pre-wave break; the upcoming wave is index + 1. */
  private armWave(delay: number): void {
    const w = this.wave;
    w.index = 0;
    w.active = false;
    w.breakUntil = this.clock + delay;
    w.total = 0;
    w.spawned = 0;
    w.pending = [];
  }

  private startWave(n: number): void {
    const boss = this.config!.mode === 'duel';
    const count = boss ? 1 : this.waveEnemyCount(n);
    const w = this.wave;
    w.index = n;
    w.active = true;
    w.total = count;
    w.spawned = 0;
    w.pending = [];
    for (let i = 0; i < count; i++) w.pending.push({ at: this.clock + 0.05 + i * WAVE_TUNING.spawnStagger, boss });
    if (boss) {
      this.hudFx.showBanner(`STAGE ${n}`, n > 1 ? 'THE WARDEN RETURNS STRONGER' : 'WARDEN INBOUND', 'boss');
      audio.waveStart(true);
    } else {
      this.hudFx.showBanner(`WAVE ${n}`, count === 1 ? 'ONE HUNTER INBOUND' : `${count} HUNTERS INBOUND`, count >= 2 ? 'warn' : 'wave');
      audio.waveStart(count >= 3);
    }
    this.emitHud(true);
  }

  private updateWaveMode(): void {
    const w = this.wave;
    if (!w.active) {
      if (this.clock >= w.breakUntil) this.startWave(w.index + 1);
      return;
    }
    for (let i = w.pending.length - 1; i >= 0; i--) {
      if (this.clock >= w.pending[i].at) {
        const next = w.pending.splice(i, 1)[0];
        this.spawnHunter(next.boss, w.index);
        w.spawned += 1;
      }
    }
    // Wave clear: everything has spawned and the last hunter is down.
    if (w.spawned >= w.total && w.pending.length === 0 && this.bots.length === 0) this.onWaveCleared();
  }

  private onWaveCleared(): void {
    const w = this.wave;
    const boss = this.config!.mode === 'duel';
    w.active = false;
    w.cleared = w.index;
    const bonus = this.award(boss ? 240 + 90 * w.index : 150 + 70 * w.index);
    this.combat.hp = Math.min(this.combat.maxHp, this.combat.hp + WAVE_TUNING.waveClearHeal);
    w.breakUntil = this.clock + WAVE_TUNING.breakTime;
    this.hudFx.showBanner(boss ? `STAGE ${w.index} CLEARED` : `WAVE ${w.index} CLEARED`, `+${Math.round(bonus)} PTS · +${WAVE_TUNING.waveClearHeal} HEALTH`, 'clear');
    audio.waveClear();
    this.emitHud(true);
  }

  /* ---------------- Pickups ---------------- */

  private spawnPickup(kind: PickupKind, pos: THREE.Vector3): void {
    const visual = createPickupVisual(kind);
    const at = new THREE.Vector3(
      clamp(pos.x, WAVE_BOUNDS.xMin + 0.8, WAVE_BOUNDS.xMax - 0.8),
      0,
      clamp(pos.z, WAVE_BOUNDS.zMin + 0.8, WAVE_BOUNDS.zMax - 2),
    );
    visual.group.position.copy(at);
    this.scene.add(visual.group);
    this.pickups.push({
      id: this.nextId++,
      kind,
      pos: at,
      visual,
      bornAt: this.clock,
      expireAt: this.clock + WAVE_TUNING.pickupLife,
      seed: Math.random() * Math.PI * 2,
    });
    this.fx.spawnRing(new THREE.Vector3(at.x, 0.05, at.z), kind === 'health' ? 0x54ff9c : 0xffb545, 0.2, 1.9, 0.32);
  }

  private dropPickups(b: BotEntity): void {
    const at = new THREE.Vector3(b.pos.x, 0, b.pos.z);
    if (b.boss) {
      this.spawnPickup('health', new THREE.Vector3(at.x - 0.8, 0, at.z));
      this.spawnPickup('ammo', new THREE.Vector3(at.x + 0.8, 0, at.z));
      return;
    }
    // Lean toward whatever the player needs most, with some randomness so drops stay a surprise.
    const lowHp = this.combat.hp < this.combat.maxHp * 0.65;
    const lowAmmo = this.reserve.mags <= 2;
    let kind: PickupKind;
    if (lowHp && !lowAmmo) kind = Math.random() < 0.78 ? 'health' : 'ammo';
    else if (lowAmmo && !lowHp) kind = Math.random() < 0.72 ? 'ammo' : 'health';
    else kind = Math.random() < 0.52 ? 'health' : 'ammo';
    this.spawnPickup(kind, at);
  }

  private updatePickups(dt: number): void {
    const t = this.clock;
    const px = this.player.pos.x;
    const pz = this.player.pos.z;
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      const v = p.visual;
      const age = t - p.bornAt;
      const remain = p.expireAt - t;
      const dx = px - p.pos.x;
      const dz = pz - p.pos.z;
      const d = Math.hypot(dx, dz);
      // Light magnet: nearby drops drift to the player so collecting feels generous, never fiddly.
      if (d > 0.001 && d < 2.3) {
        const pull = (1 - d / 2.3) * 5.5 * dt + 0.3 * dt;
        p.pos.x += (dx / d) * Math.min(d, pull);
        p.pos.z += (dz / d) * Math.min(d, pull);
        p.pos.x = clamp(p.pos.x, WAVE_BOUNDS.xMin + 0.4, WAVE_BOUNDS.xMax - 0.4);
        p.pos.z = clamp(p.pos.z, WAVE_BOUNDS.zMin + 0.4, WAVE_BOUNDS.zMax - 0.4);
      }
      if (Math.hypot(px - p.pos.x, pz - p.pos.z) < 1.0) {
        this.collectPickup(p);
        continue;
      }
      if (remain <= 0) {
        this.removePickup(p);
        continue;
      }
      const blink = remain < 5 ? (Math.sin(t * 18 + p.seed) > -0.25 ? 1 : 0.35) : 1;
      const pop = easeOutCubic(clamp(age / 0.3, 0, 1));
      v.group.position.set(p.pos.x, 0, p.pos.z);
      v.body.position.y = 0.56 + Math.sin(t * 2.6 + p.seed) * 0.09;
      v.body.rotation.y = t * 1.5 + p.seed;
      v.body.scale.setScalar(Math.max(0.02, (0.35 + 0.65 * pop) * (0.6 + 0.4 * blink)));
      v.ring.scale.setScalar((0.55 + 0.45 * pop) * (1 + Math.sin(t * 4.2 + p.seed) * 0.09) * (0.6 + 0.4 * blink));
      (v.ring.material as THREE.MeshBasicMaterial).opacity = 0.85 * blink;
    }
  }

  private collectPickup(p: PickupEntity): void {
    const c = this.combat;
    const fxPos = this.tmpBurst.set(p.pos.x, 0.6, p.pos.z);
    if (p.kind === 'health') {
      const before = c.hp;
      c.hp = Math.min(c.maxHp, c.hp + WAVE_TUNING.healthPickup);
      const gained = Math.round(c.hp - before);
      this.hudFx.toast(gained > 0 ? `+${gained} HEALTH` : 'HEALTH FULL', gained > 0 ? 'good' : 'info');
      this.fx.spawnRing(fxPos, 0x54ff9c, 0.4, 3.8, 0.32);
      this.fx.spawnBurst(fxPos, 0x54ff9c, 12, 3.4, 0.055, 0.4, { up: 0.8, jitter: 0.25 });
      audio.pickup(true);
    } else {
      const before = this.reserve.mags;
      this.reserve.mags = Math.min(this.reserve.max, this.reserve.mags + WAVE_TUNING.ammoPickupMags);
      const w = WEAPONS[this.currentWeapon];
      const refilled = this.ammo[this.currentWeapon] < w.magSize;
      if (refilled) {
        this.ammo[this.currentWeapon] = w.magSize;
        if (this.reloading.active && this.reloading.weapon === this.currentWeapon) {
          this.reloading.active = false;
          this.reloading.consume = false;
          audio.stopReload();
        }
      }
      const gotMags = this.reserve.mags - before;
      if (gotMags > 0 || refilled) {
        const parts: string[] = [];
        if (gotMags > 0) parts.push(`+${gotMags} SPARE ${gotMags === 1 ? 'MAG' : 'MAGS'}`);
        if (refilled) parts.push('MAG REFILLED');
        this.hudFx.toast(parts.join(' · '), 'good');
      } else {
        // Everything full: convert the box into a small patch-up so it is never a dead pickup.
        const hpBefore = c.hp;
        c.hp = Math.min(c.maxHp, c.hp + 10);
        const gain = Math.round(c.hp - hpBefore);
        this.hudFx.toast(gain > 0 ? `+${gain} HEALTH` : 'AMMO FULL', gain > 0 ? 'good' : 'info');
      }
      this.fx.spawnRing(fxPos, 0xffb545, 0.4, 3.8, 0.32);
      this.fx.spawnBurst(fxPos, 0xffb545, 12, 3.4, 0.055, 0.4, { up: 0.8, jitter: 0.25 });
      audio.pickup(false);
    }
    this.vibrate(14);
    this.removePickup(p);
    this.emitHud(true);
  }

  private removePickup(p: PickupEntity): void {
    this.scene.remove(p.visual.group);
    const i = this.pickups.indexOf(p);
    if (i >= 0) this.pickups.splice(i, 1);
  }

  private clearPickups(): void {
    for (const p of this.pickups) this.scene.remove(p.visual.group);
    this.pickups = [];
  }

  /* ---------------- Volley ---------------- */

  private gridDesired(): number {
    const d = this.config!.difficulty;
    const p = this.progress();
    const add = p >= 0.66 ? 2 : p >= 0.33 ? 1 : 0;
    return Math.min(9, d.count + add);
  }

  private spawnGridTarget(): void {
    const d = this.config!.difficulty;
    const radius = 0.68 * d.sizeMult * (1 - 0.14 * this.progress()) * rand(0.93, 1.07);
    const pos = this.pickTargetPos({ minSepDeg: 5.0, minAimDeg: 3.4, zMax: -8.2 });
    this.createSphereTarget('grid', pos, radius, d.coreRatio);
  }

  /* ---------------- Precision ---------------- */

  private precisionDesired(): number {
    return Math.max(2, Math.round(this.config!.difficulty.count * 0.8));
  }

  private spawnPrecisionTarget(): void {
    const d = this.config!.difficulty;
    const radius = 0.4 * d.sizeMult * rand(0.65, 1.15) * (1 - 0.12 * this.progress());
    const sampler = () => new THREE.Vector3(rand(-11.2, 11.2), rand(1.35, 6.0), -(9 + Math.pow(Math.random(), 0.9) * 23));
    const pos = this.pickTargetPos({ minSepDeg: 4.2, minAimDeg: 2.6, sampler });
    this.createSphereTarget('precision', pos, radius, d.coreRatio);
  }

  /* ---------------- Tracking ---------------- */

  private trackingPatterns(): TrackingMotion['pattern'][] {
    const d = this.config!.difficulty;
    const pool: TrackingMotion['pattern'][] = ['horizontal', 'vertical', 'circle', 'diagonal', 'figure8'];
    const evasiveAllowed = d.speedMult >= 1.15 || d.spawnRateMult >= 1.12;
    if (evasiveAllowed) pool.push('evasive');
    return pool;
  }

  private spawnTrackingTarget(): void {
    const d = this.config!.difficulty;
    const radius = 1.02 * clamp(d.sizeMult, 0.72, 1.3);
    const hp = 600 + 300 * d.speedMult + 30 * d.count;
    const pos = new THREE.Vector3(rand(-4, 4), rand(3.6, 4.8), rand(-24, -13));
    const t = this.createSphereTarget('tracking', pos, radius, d.coreRatio, { hp, maxHp: hp });
    this.assignTrackingMotion(t);
  }

  private assignTrackingMotion(t: SphereTarget): void {
    const d = this.config!.difficulty;
    const pool = this.trackingPatterns().filter((p) => p !== this.lastTrackingPattern && p !== t.motion?.pattern);
    const list = pool.length ? pool : this.trackingPatterns();
    const pattern = list[Math.floor(Math.random() * list.length)];
    this.lastTrackingPattern = pattern;

    const v = 2.7 * d.speedMult * (1 + 0.35 * this.progress());
    const m: TrackingMotion = {
      pattern,
      phaseT: 0,
      center: new THREE.Vector3(),
      ax: 0,
      ay: 0,
      az: 0,
      freqBase: 0,
      dirSign: 1,
      nextFlipAt: this.clock + rand(0.7, 1.5) / d.spawnRateMult,
      flipChance: clamp(0.12 + 0.22 * (d.spawnRateMult - 1), 0.08, 0.6),
      nextSwitchAt: this.clock + clamp(4.2 / d.spawnRateMult, 1.9, 5.4) * rand(0.85, 1.15),
      vx: 0,
      vy: 0,
      tgtX: t.pos.x,
      tgtY: t.pos.y,
      nextRetarget: this.clock,
    };

    // offset at phase 0 so pattern switches are continuous
    let offX = 0;
    let offY = 0;
    let offZ = 0;
    if (pattern === 'horizontal') {
      m.ax = 7.5;
      m.freqBase = 1 / m.ax;
      offX = 0;
    } else if (pattern === 'vertical') {
      m.ay = 2.0;
      m.freqBase = 1 / m.ay;
      offX = 0.9 * Math.sin(1.2);
      offY = 0;
    } else if (pattern === 'diagonal') {
      m.ax = 5.2;
      m.ay = 1.85;
      m.freqBase = 1 / Math.sqrt((m.ax * m.ax + m.ay * m.ay) / 2);
      offY = m.ay * Math.sin(0.6);
    } else if (pattern === 'circle') {
      m.ax = 5.2;
      m.ay = 2.0;
      m.az = 0.7;
      m.freqBase = 1 / Math.sqrt((m.ax * m.ax + m.ay * m.ay) / 2);
      offX = m.ax;
    } else if (pattern === 'figure8') {
      m.ax = 5.2;
      m.ay = 0.95;
      m.az = 0.5;
      m.freqBase = 1 / Math.sqrt((m.ax * m.ax + 4 * m.ay * m.ay) / 2);
      offZ = m.az;
    }

    if (pattern === 'evasive') {
      m.center.set(clamp(t.pos.x, -10.5, 10.5), clamp(t.pos.y, 2.1, 5.8), clamp(t.pos.z, -25, -11));
      t.pos.copy(m.center);
      // initial steering direction
      const ang = Math.random() * Math.PI * 2;
      m.vx = Math.cos(ang) * v;
      m.vy = Math.sin(ang) * v;
      t.motion = m;
      t.motion.pattern = 'evasive';
      (t.motion as TrackingMotion).tgtX = clamp(t.pos.x + Math.cos(ang) * 5, -10.5, 10.5);
      (t.motion as TrackingMotion).tgtY = clamp(t.pos.y + Math.sin(ang) * 3, 2.1, 5.8);
      t.motion.nextRetarget = this.clock + rand(0.3, 0.7) / d.spawnRateMult;
      return;
    }

    // continuity: centre = current position - offset at phase 0, clamped into feasible bounds
    const minCx = -11.6 + m.ax;
    const maxCx = 11.6 - m.ax;
    const minCy = 1.8 + m.ay;
    const maxCy = 6.2 - m.ay;
    const cx = clamp(t.pos.x - offX, minCx, maxCx);
    const cy = clamp(t.pos.y - offY, minCy, maxCy);
    const cz = clamp(t.pos.z - offZ, -25.2, -10.8 - m.az);
    m.center.set(cx, cy, cz);
    t.motion = m;
    this.evalTracking(m, t.pos);
  }

  private evalTracking(m: TrackingMotion, out: THREE.Vector3): void {
    const ph = m.phaseT;
    const c = m.center;
    switch (m.pattern) {
      case 'horizontal':
        out.set(c.x + m.ax * Math.sin(ph), c.y, c.z);
        break;
      case 'vertical':
        out.set(c.x + 0.9 * Math.sin(ph * 0.5 + 1.2), c.y + m.ay * Math.sin(ph), c.z);
        break;
      case 'diagonal':
        out.set(c.x + m.ax * Math.sin(ph), c.y + m.ay * Math.sin(ph + 0.6), c.z);
        break;
      case 'circle':
        out.set(c.x + m.ax * Math.cos(ph), c.y + m.ay * Math.sin(ph), c.z + m.az * Math.sin(ph * 0.5));
        break;
      case 'figure8':
        out.set(c.x + m.ax * Math.sin(ph), c.y + m.ay * Math.sin(2 * ph), c.z + m.az * Math.cos(ph * 0.5));
        break;
      default:
        break;
    }
  }

  private updateTrackingTarget(t: SphereTarget, dt: number): void {
    const m = t.motion;
    if (!m) return;
    const d = this.config!.difficulty;
    const v = 2.7 * d.speedMult * (1 + 0.35 * this.progress());

    if (m.pattern === 'evasive') {
      if (this.clock >= m.nextRetarget) {
        m.tgtX = rand(-10.3, 10.3);
        m.tgtY = rand(2.1, 5.8);
        m.nextRetarget = this.clock + rand(0.32, 0.8) / d.spawnRateMult;
      }
      const dx = m.tgtX - t.pos.x;
      const dy = m.tgtY - t.pos.y;
      const dist = Math.hypot(dx, dy) || 1;
      const speed = v * 1.08;
      const desX = (dx / dist) * speed;
      const desY = (dy / dist) * speed;
      const k = 1 - Math.exp(-5.5 * dt);
      m.vx += (desX - m.vx) * k;
      m.vy += (desY - m.vy) * k;
      t.pos.x = clamp(t.pos.x + m.vx * dt, -11.8, 11.8);
      t.pos.y = clamp(t.pos.y + m.vy * dt, 1.75, 6.3);
      t.pos.z = m.center.z + Math.sin(this.clock * 0.7) * 1.1;
      m.phaseT += dt;
      return;
    }

    if (this.clock >= m.nextFlipAt) {
      m.nextFlipAt = this.clock + rand(1.0, 2.1) / d.spawnRateMult;
      if (Math.random() < m.flipChance) m.dirSign *= -1;
    }
    if (this.clock >= m.nextSwitchAt) {
      this.assignTrackingMotion(t);
      return;
    }
    m.phaseT += dt * m.freqBase * v * m.dirSign;
    this.evalTracking(m, t.pos);
  }

  /* ---------------- Reaction ---------------- */

  private updateReaction(): void {
    const r = this.reaction;
    const d = this.config!.difficulty;
    if (r.waiting && this.clock >= r.nextAt) {
      const timeout = clamp(1.75 / d.spawnRateMult, 0.85, 2.25) * (1 - 0.12 * r.adapt);
      const radius = 0.54 * d.sizeMult * (1 - 0.07 * r.adapt);
      const pos = this.pickTargetPos({ minAimDeg: 7, minSepDeg: 0 });
      const t = this.createSphereTarget('reaction', pos, radius, d.coreRatio, { hasExpiry: true, expireAt: this.clock + timeout, lifetime: timeout });
      r.waiting = false;
      r.targetUp = true;
      void t;
      audio.ping();
      this.emitHud(true);
    }
  }

  private onReactionKilled(rtMs: number): void {
    const r = this.reaction;
    const d = this.config!.difficulty;
    r.targetUp = false;
    r.lastReaction = rtMs;
    r.recent.push(rtMs);
    if (r.recent.length > 5) r.recent.shift();
    if (r.recent.length >= 3) {
      const avg = r.recent.reduce((a, b) => a + b, 0) / r.recent.length;
      if (avg < 390) r.adapt = Math.min(1, r.adapt + 0.22);
      else if (avg > 650) r.adapt = Math.max(0, r.adapt - 0.12);
    }
    r.waiting = true;
    r.nextAt = this.clock + (rand(0.48, 1.3) / d.spawnRateMult) * (1 - 0.2 * r.adapt);
    this.emitHud(true);
  }

  /* ---------------- Flick ---------------- */

  private spawnFlickTarget(): void {
    const d = this.config!.difficulty;
    const p = this.progress();
    const radius = 0.52 * d.sizeMult * (1 - 0.12 * p);
    const lifetime = clamp(1.6 / (0.72 + 0.28 * d.spawnRateMult), 1.0, 1.8) * (1 - 0.12 * p);
    const prev = this.flick.prevDir;
    const pos = this.pickTargetPos({ minAimDeg: 9, minSepDeg: 0, avoidDir: prev, minAvoidDeg: 16 });
    const dir = new THREE.Vector3().subVectors(pos, SPAWN_EYE).normalize();
    const entryAngle = prev ? THREE.MathUtils.radToDeg(Math.acos(clamp(prev.dot(dir), -1, 1))) : 0;
    this.createSphereTarget('flick', pos, radius, d.coreRatio, { hasExpiry: true, expireAt: this.clock + lifetime, lifetime, dir, entryAngle });
    this.flick.prevDir = dir;
  }

  /* ---------------- Arena ---------------- */

  private botsDesired(): number {
    const d = this.config!.difficulty;
    const base = clamp(Math.round(d.count * 0.75), 2, 6);
    return Math.min(6, base + (this.progress() >= 0.7 && base < 6 ? 1 : 0));
  }

  private rollBotVariant(): BotVariant {
    const p = this.progress();
    const d = this.config!.difficulty;
    let wStat: number;
    let wStrafe: number;
    let wAggr: number;
    if (p < 0.25) {
      wStat = 0.5;
      wStrafe = 0.5;
      wAggr = 0;
    } else if (p < 0.6) {
      wStat = 0.25;
      wStrafe = 0.5;
      wAggr = 0.25;
    } else {
      wStat = 0.1;
      wStrafe = 0.45;
      wAggr = 0.45;
    }
    if (d.botDifficulty < 0.8) {
      wAggr *= 0.3;
      wStat *= 1.25;
    } else if (d.botDifficulty >= 2.2) {
      wAggr *= 1.4;
    } else if (d.botDifficulty >= 1.2) {
      wAggr *= 1.15;
    }
    // avoid all-aggressive early chaos: if no aggressive available, weights stay 0
    const total = wStat + wStrafe + wAggr;
    const r = Math.random() * total;
    if (r < wStat) return 'stationary';
    if (r < wStat + wStrafe) return 'strafer';
    return 'aggressive';
  }

  private spawnBot(startDelay = 0): void {
    const d = this.config!.difficulty;
    const p = this.progress();
    let variant = this.rollBotVariant();
    // keep at least one shooter in the arena so the firefight never stalls
    if (variant === 'stationary' && this.bots.length > 0 && !this.bots.some((b) => b.variant !== 'stationary')) {
      variant = 'strafer';
    }

    let bx = 0;
    let bz = -15;
    for (let attempt = 0; attempt < 16; attempt++) {
      bx = rand(-12.6, 12.6);
      bz = rand(-27, -8);
      let ok = true;
      for (const o of this.bots) {
        if (Math.hypot(o.pos.x - bx, o.pos.z - bz) < 2.8) {
          ok = false;
          break;
        }
      }
      if (ok) break;
    }

    const hpMult = variant === 'aggressive' ? 1.12 : variant === 'stationary' ? 0.9 : 1.0;
    const hp = (85 + 25 * d.botDifficulty) * hpMult * (1 + 0.15 * p);
    const speed = (variant === 'strafer' ? 2.45 : variant === 'aggressive' ? 3.0 : 0) * d.speedMult * (1 + 0.3 * p);
    const turnInterval =
      variant === 'strafer'
        ? Math.max(0.28, (rand(0.7, 1.45) / d.spawnRateMult) * (1 - 0.25 * p))
        : variant === 'aggressive'
          ? Math.max(0.17, (rand(0.35, 0.9) / d.spawnRateMult) * (1 - 0.25 * p))
          : 1;
    const visual = createBotVisual(variant);
    const accent = visual.hpMat.color.getHex();
    this.scene.add(visual.group);
    this.scene.add(visual.hpGroup);
    const shadow = createGroundShadow(0.55);
    shadow.scale.set(1.45, 2.25, 1);
    shadow.position.set(0, 0.03, 0);
    shadow.visible = startDelay <= 0;
    this.scene.add(shadow);

    const pos = new THREE.Vector3(bx, 0, bz);
    const dx = this.player.pos.x - bx;
    const dz = this.player.pos.z - bz;
    const yaw = Math.atan2(dx, dz);

    visual.group.position.copy(pos);
    visual.group.rotation.y = yaw;
    visual.group.scale.setScalar(0.6);
    visual.group.visible = startDelay <= 0;
    visual.hpGroup.visible = false;
    visual.hpGroup.position.set(bx, 2.55, bz);
    visual.hpFill.scale.x = 1;
    shadow.position.set(bx, 0.03, bz);

    const b: BotEntity = {
      id: this.nextId++,
      variant,
      accent,
      pos,
      visual,
      shadow,
      hp,
      maxHp: hp,
      headR: 0.25 * (0.8 + 0.2 * d.sizeMult),
      spawnTime: this.elapsed,
      bornAt: this.clock + startDelay,
      yaw,
      strafeDir: Math.random() < 0.5 ? 1 : -1,
      speed,
      turnInterval,
      nextTurnAt: this.clock + rand(0.2, 0.8) / d.spawnRateMult + startDelay,
      nextJumpAt: this.clock + rand(1.6, 3.4) + startDelay,
      tgtX: bx,
      tgtZ: bz,
      vy: 0,
      jumping: false,
      walkT: Math.random() * 6,
      seed: Math.random() * Math.PI * 2,
      hitFlash: 0,
      lastHitAt: -999,
      nextShotAt:
        this.clock +
        startDelay +
        rand(BOT_TUNING.firstShotDelay[0], BOT_TUNING.firstShotDelay[1]) / clamp(0.7 + 0.35 * d.botDifficulty, 0.6, 1.8),
      telegraphUntil: 0,
      chargeStart: 0,
      dead: false,
      build: 1,
      crouch: 0,
      crouchOn: false,
      nextCrouchAt: 0,
      crouchUntil: 0,
      slideT: 0,
      slidePose: 0,
      slideCdUntil: 0,
      slideVx: 0,
      slideVz: 0,
      burstLeft: 0,
      telegraphDur: BOT_TUNING.telegraph,
      wave: 0,
      boss: false,
    };
    this.bots.push(b);
  }

  /** Stats for a hunter (Gauntlet) or the warden (Duel); every wave scales health, speed, accuracy and damage. */
  private hunterScale(wave: number, boss: boolean) {
    const w = Math.max(1, wave);
    const d = this.config!.difficulty;
    return {
      hp: (boss ? WAVE_TUNING.wardenHp : WAVE_TUNING.hunterHp) * (0.72 + 0.42 * d.botDifficulty) * (boss ? 1 + 0.24 * (w - 1) : 1 + 0.13 * (w - 1)),
      speed: (boss ? 3.7 : 3.35) * (0.85 + 0.2 * d.botDifficulty) * Math.sqrt(clamp(d.speedMult, 0.5, 2.2)) * (1 + 0.026 * (w - 1)),
      dmg: (boss ? WAVE_TUNING.wardenDamage : WAVE_TUNING.hunterDamage) * (0.78 + 0.26 * d.botDifficulty) * (1 + 0.04 * (w - 1)),
      acc: clamp((boss ? 0.44 : 0.4) * (0.72 + 0.34 * d.botDifficulty) * (1 + 0.014 * (w - 1)), 0.12, 0.68),
      rate: clamp((0.74 + 0.32 * d.botDifficulty) * Math.sqrt(clamp(d.spawnRateMult, 0.5, 1.8)) * (1 + 0.02 * (w - 1)), 0.6, 1.9),
    };
  }

  /** Spawns one hunter (Gauntlet) or the warden (Duel) for a wave. */
  private spawnHunter(boss: boolean, wave: number): void {
    const d = this.config!.difficulty;
    const variant: BotVariant = boss ? 'warden' : 'hunter';
    const scale = this.hunterScale(wave, boss);
    const build = boss ? 1.16 : 1;

    // Spawn spot: inside the combat lane, clear of the player and other hunters, biased to mid range.
    let bx = clamp(this.player.pos.x > 0 ? -10 : 10, -12.6, 12.6);
    let bz = clamp(this.player.pos.z - 10, -27.5, -6.2);
    let bestScore = -1;
    for (let attempt = 0; attempt < 28; attempt++) {
      const cx = rand(-12.6, 12.6);
      const cz = rand(-27.5, -6.2);
      const pd = Math.hypot(cx - this.player.pos.x, cz - this.player.pos.z);
      if (pd < 6.0) continue;
      let clear = true;
      for (const o of this.bots) {
        if (Math.hypot(o.pos.x - cx, o.pos.z - cz) < 3.0) {
          clear = false;
          break;
        }
      }
      if (!clear) continue;
      const score = 1 - Math.abs(pd - 12) / 24;
      if (score > bestScore) {
        bestScore = score;
        bx = cx;
        bz = cz;
      }
    }

    const visual = createBotVisual(variant);
    const accent = visual.hpMat.color.getHex();
    this.scene.add(visual.group);
    this.scene.add(visual.hpGroup);
    const shadow = createGroundShadow(0.55);
    shadow.scale.set(1.45 * build, 2.25 * build, 1);
    shadow.position.set(bx, 0.03, bz);
    shadow.visible = false;
    this.scene.add(shadow);

    const pos = new THREE.Vector3(bx, 0, bz);
    const yaw = Math.atan2(this.player.pos.x - bx, this.player.pos.z - bz);
    visual.group.position.copy(pos);
    visual.group.rotation.set(0, yaw, 0, 'YXZ');
    visual.group.scale.setScalar(0.01);
    visual.group.visible = false;
    visual.hpGroup.visible = false;
    visual.hpGroup.position.set(bx, 2.55 * build, bz);
    visual.hpFill.scale.x = 1;

    const b: BotEntity = {
      id: this.nextId++,
      variant,
      accent,
      pos,
      visual,
      shadow,
      hp: scale.hp,
      maxHp: scale.hp,
      headR: 0.25 * (0.8 + 0.2 * d.sizeMult),
      build,
      spawnTime: this.elapsed,
      bornAt: this.clock,
      yaw,
      strafeDir: Math.random() < 0.5 ? 1 : -1,
      speed: clamp(scale.speed, 1.2, 6.2),
      turnInterval: rand(0.9, 1.6),
      nextTurnAt: this.clock + rand(0.9, 1.6),
      nextJumpAt: this.clock + rand(3.0, 5.2),
      tgtX: bx,
      tgtZ: bz,
      vy: 0,
      jumping: false,
      walkT: Math.random() * 6,
      seed: Math.random() * Math.PI * 2,
      hitFlash: 0,
      lastHitAt: -999,
      nextShotAt: this.clock + rand(2.1, 2.9),
      telegraphUntil: 0,
      chargeStart: 0,
      dead: false,
      crouch: 0,
      crouchOn: false,
      nextCrouchAt: this.clock + rand(1.4, 2.4),
      crouchUntil: 0,
      slideT: 0,
      slidePose: 0,
      slideCdUntil: this.clock + rand(2.2, 3.2),
      slideVx: 0,
      slideVz: 0,
      burstLeft: 0,
      telegraphDur: BOT_TUNING.telegraph,
      wave: Math.max(1, wave),
      boss,
    };
    this.bots.push(b);
    // arrival ring so a wave spawn never feels like a pop-in
    const ringColor = boss ? 0xc28bff : 0xff5a4a;
    this.fx.spawnRing(new THREE.Vector3(bx, 0.06, bz), ringColor, 0.4, 3.2, 0.45);
    this.fx.spawnBurst(new THREE.Vector3(bx, 1.1, bz), ringColor, 12, 3.0, 0.06, 0.45, { up: 0.5, jitter: 0.3 });
  }

  /** Starts a hunter slide. evasive = juke after taking a hit, toward = dive at a far player, otherwise a sideways slide. */
  private startHunterSlide(b: BotEntity, evasive: boolean, toward = false): void {
    if (b.jumping || b.slideT > 0) return;
    const dx = this.player.pos.x - b.pos.x;
    const dz = this.player.pos.z - b.pos.z;
    const dist = Math.hypot(dx, dz) || 1;
    const nx = dx / dist;
    const nz = dz / dist;
    let sx = -nz * b.strafeDir;
    let sz = nx * b.strafeDir;
    if (toward) {
      sx = nx * 0.85 - nz * 0.3 * b.strafeDir;
      sz = nz * 0.85 + nx * 0.3 * b.strafeDir;
    } else if (evasive) {
      // juke sideways and a little away from the player's line of fire
      sx = sx * 0.95 - nx * 0.2;
      sz = sz * 0.95 - nz * 0.2;
    }
    // never slide out of the lane
    if (b.pos.x > 12.4 && sx > 0) sx = -Math.abs(sx);
    if (b.pos.x < -12.4 && sx < 0) sx = Math.abs(sx);
    if (b.pos.z > -6.6 && sz > 0) sz = -Math.abs(sz);
    if (b.pos.z < -27.4 && sz < 0) sz = Math.abs(sz);
    const len = Math.hypot(sx, sz) || 1;
    const slideSpeed = b.speed * (b.boss ? 2.45 : 2.25);
    b.slideVx = (sx / len) * slideSpeed;
    b.slideVz = (sz / len) * slideSpeed;
    b.slideT = b.boss ? 0.56 : 0.48;
    const d = this.config!.difficulty;
    const rate = clamp((0.74 + 0.32 * d.botDifficulty) * Math.sqrt(clamp(d.spawnRateMult, 0.5, 1.8)), 0.6, 1.9);
    b.slideCdUntil = this.clock + (evasive ? rand(2.2, 3.2) : rand(2.0, 3.2)) / rate;
    // a slide cancels a wind-up, so sliding is also how a hunter dodges your shot
    b.telegraphUntil = 0;
    b.burstLeft = 0;
    b.nextShotAt = Math.max(b.nextShotAt, this.clock + 0.5);
    b.nextCrouchAt = Math.max(b.nextCrouchAt, this.clock + 0.7);
    this.fx.spawnRing(this.tmpBurst.set(b.pos.x, 0.05, b.pos.z), 0xbcc8dc, 0.3, 2.1, 0.3);
  }

  /** Hunter AI: orbit at mid range, crouch for steady bursts, slide to reposition and dodge, fire 3-5 round bursts. */
  private updateHunterBot(b: BotEntity, dt: number): void {
    const scale = this.hunterScale(b.wave, b.boss);
    const px = this.player.pos.x;
    const pz = this.player.pos.z;
    const dx = px - b.pos.x;
    const dz = pz - b.pos.z;
    const dist = Math.hypot(dx, dz) || 1;
    const dirx = dx / dist;
    const dirz = dz / dist;
    const playerDown = this.isPlayerDowned();
    const age = this.clock - b.bornAt;
    const active = age >= 0;
    const t = this.clock;

    let moving = false;
    let charging = false;
    let crouchTarget = 0;

    if (active && b.hp > 0) {
      // face the player quickly
      let dy = Math.atan2(dx, dz) - b.yaw;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      b.yaw += dy * (1 - Math.exp(-12 * dt));

      if (b.slideT > 0) {
        // --- sliding: fast low dash, cannot shoot ---
        b.slideT = Math.max(0, b.slideT - dt);
        const k = clamp(b.slideT / 0.5, 0, 1);
        b.pos.x += b.slideVx * (0.45 + 0.55 * k) * dt;
        b.pos.z += b.slideVz * (0.45 + 0.55 * k) * dt;
        crouchTarget = 0.72;
        if (b.slideT === 0) b.nextShotAt = Math.max(b.nextShotAt, t + 0.4);
      } else if (b.jumping) {
        crouchTarget = 0;
        moving = true;
      } else {
        // --- crouch cycle: drop low for a steadier burst, then pop up and run ---
        if (t >= b.nextCrouchAt) {
          b.crouchOn = !b.crouchOn;
          if (b.crouchOn) b.crouchUntil = t + rand(1.2, 2.1);
          else b.nextCrouchAt = t + rand(1.0, 2.0);
        }
        if (b.crouchOn && t >= b.crouchUntil) {
          b.crouchOn = false;
          b.nextCrouchAt = t + rand(1.5, 2.8);
        }

        // --- orbit the player at mid range ---
        if (t >= b.nextTurnAt) {
          b.nextTurnAt = t + rand(0.9, 1.9);
          if (Math.random() < 0.7) b.strafeDir *= -1;
        }
        const near = b.boss ? 5.2 : 5.6;
        const far = b.boss ? 10.0 : 11.0;
        let mx = -dirz * b.strafeDir;
        let mz = dirx * b.strafeDir;
        if (dist > far) {
          mx += dirx * 1.15;
          mz += dirz * 1.15;
        } else if (dist < near) {
          mx -= dirx * 1.25;
          mz -= dirz * 1.25;
        } else {
          mx += dirx * 0.14;
          mz += dirz * 0.14;
        }
        // keep inside the combat lane
        if (b.pos.x > 12.4) mx -= 0.9;
        if (b.pos.x < -12.4) mx += 0.9;
        if (b.pos.z > -6.4) mz -= 0.9;
        if (b.pos.z < -27.4) mz += 0.9;
        const ml = Math.hypot(mx, mz) || 1;
        const speed = clamp(scale.speed, 1.2, 6.2) * (b.crouchOn ? 0.28 : 1) * (1 - 0.5 * clamp(b.crouch, 0, 1));
        b.pos.x += (mx / ml) * speed * dt;
        b.pos.z += (mz / ml) * speed * dt;
        moving = speed > 0.3;
        crouchTarget = b.crouchOn ? 1 : 0;

        // --- slide: regular sideways slide, or a dive toward a far player ---
        if (t >= b.slideCdUntil && t >= b.bornAt + 0.9) this.startHunterSlide(b, false, dist > 13.5);

        // --- quick hop while strafing ---
        if (t >= b.nextJumpAt) {
          b.jumping = true;
          b.vy = b.boss ? 6.3 : 5.8;
          b.nextJumpAt = t + rand(3.0, 5.4);
        }
      }

      // --- burst fire ---
      if (b.telegraphUntil > 0) {
        if (playerDown || this.combat.hp <= 0) {
          b.telegraphUntil = 0;
          b.burstLeft = 0;
          b.nextShotAt = Math.max(b.nextShotAt, t + 1.0);
        } else if (t >= b.telegraphUntil) {
          this.fireBotShot(b);
          charging = b.telegraphUntil > t;
        } else {
          charging = true;
        }
      } else if (!playerDown && this.combat.hp > 0 && b.slideT <= 0 && t >= b.nextShotAt) {
        b.burstLeft = b.boss ? (b.wave >= 3 ? 5 : 4) : b.wave >= 10 ? 4 : 3;
        b.telegraphDur = BOT_TUNING.telegraph * (b.crouchOn ? 1.1 : 0.88) * (b.boss ? 0.9 : 1);
        b.telegraphUntil = t + b.telegraphDur;
        b.chargeStart = t;
        charging = true;
        audio.botCharge();
      }
    }

    // clamp inside the combat lane
    if (active) {
      b.pos.x = clamp(b.pos.x, -13.4, 13.4);
      b.pos.z = clamp(b.pos.z, -28.2, -5.8);
    }

    // jump physics
    if (b.jumping) {
      b.vy -= 19 * dt;
      b.pos.y += b.vy * dt;
      if (b.pos.y <= 0) {
        b.pos.y = 0;
        b.vy = 0;
        b.jumping = false;
      }
    }

    // crouch + slide pose blends so visuals and hitboxes stay in sync
    if (!active || b.hp <= 0) crouchTarget = 0;
    b.crouch += (crouchTarget - b.crouch) * (1 - Math.exp(-16 * dt));
    if (b.crouch < 0.002) b.crouch = 0;
    b.slidePose += ((b.slideT > 0 ? 1 : 0) - b.slidePose) * (1 - Math.exp(-20 * dt));
    if (b.slidePose < 0.002) b.slidePose = 0;

    // ---------- visual sync ----------
    const v = b.visual;
    const cr = clamp(b.crouch, 0, 1);
    const sp = clamp(b.slidePose, 0, 1);
    // crouch pose offsets only when not sliding (the slide leans the whole body instead)
    const poseCr = cr * (1 - sp);
    v.group.visible = active;
    v.group.position.copy(b.pos);
    v.group.rotation.set(-0.72 * sp, b.yaw, 0, 'YXZ');
    b.hitFlash = Math.max(0, b.hitFlash - dt);
    const k = clamp(age / 0.24, 0, 1);
    v.group.scale.setScalar((0.6 + 0.4 * easeOutCubic(k) + b.hitFlash * 0.9) * b.build);

    if (moving && !b.jumping) b.walkT += dt * (6.4 + b.speed * 1.9);
    const sw = moving && !b.jumping ? Math.sin(b.walkT) : 0;
    let legL = sw * 0.62;
    let legR = -sw * 0.62;
    let armL = -sw * 0.42;
    let armR = sw * 0.42;
    if (b.jumping) {
      legL = -0.55;
      legR = 0.35;
      armL = -0.9;
      armR = -0.9;
    } else if (sp > 0.05) {
      // feet-first slide: both legs kick forward
      legL = lerp(legL, -1.25, sp);
      legR = lerp(legR, -0.85, sp);
      armL = lerp(armL, -0.5, sp);
      armR = lerp(armR, -0.4, sp);
    } else if (poseCr > 0.05) {
      // crouch: front leg bent forward, back leg braced
      legL = legL * (1 - poseCr) - 0.95 * poseCr;
      legR = legR * (1 - poseCr) + 0.5 * poseCr;
    }
    if (charging) armR = -1.5;
    const kk = Math.min(1, dt * 14);
    v.legL.rotation.x += (legL - v.legL.rotation.x) * kk;
    v.legR.rotation.x += (legR - v.legR.rotation.x) * kk;
    v.armL.rotation.x += (armL - v.armL.rotation.x) * kk;
    v.armR.rotation.x += (armR - v.armR.rotation.x) * kk;
    const bob = moving && !b.jumping ? Math.abs(Math.cos(b.walkT)) * 0.03 : Math.sin(this.clock * 1.8 + b.seed) * 0.012 * (1 - cr);
    v.torso.position.y = 1.0 - 0.42 * poseCr + bob;
    v.torso.rotation.x = 0.24 * poseCr;
    v.torso.rotation.z = moving && !b.jumping ? Math.sin(b.walkT) * 0.03 : v.torso.rotation.z * (1 - kk);
    v.head.position.y = 1.62 - 0.58 * poseCr;
    v.armL.position.y = 1.44 - 0.5 * poseCr;
    v.armR.position.y = 1.44 - 0.5 * poseCr;

    // charge glow on the blaster muzzle
    v.charge.visible = charging;
    if (charging) {
      const cp = clamp((this.clock - b.chargeStart) / Math.max(0.05, b.telegraphDur), 0, 1);
      const cs = 0.4 + cp * 0.9;
      v.charge.scale.set(cs, cs, 1);
      v.chargeMat.opacity = 0.55 + cp * 0.45;
    }

    // health bar billboard
    v.hpGroup.visible = active;
    v.hpGroup.position.set(b.pos.x, b.pos.y + (2.55 - 0.55 * cr) * b.build, b.pos.z);
    v.hpGroup.quaternion.copy(this.camera.quaternion);
    // contact shadow stays on the floor and fades as the bot jumps or slides low
    b.shadow.visible = active;
    b.shadow.position.set(b.pos.x, 0.03, b.pos.z);
    const jumpK = clamp(b.pos.y * 0.25, 0, 0.6);
    const lowK = 1 + 0.16 * sp;
    b.shadow.scale.set((1.45 - jumpK * 0.5) * b.build * lowK, (2.25 - jumpK * 0.7) * b.build * lowK, 1);
    (b.shadow.material as THREE.MeshBasicMaterial).opacity = clamp(0.55 - b.pos.y * 0.18, 0.16, 0.55);
    this.updateBotHpBar(b, false);
  }

  private updateBots(dt: number): void {
    if (this.config?.mode === 'arena') {
      // pending respawns
      for (let i = this.pendingBots.length - 1; i >= 0; i--) {
        if (this.clock >= this.pendingBots[i].at) {
          this.pendingBots.splice(i, 1);
          this.spawnBot();
        }
      }
      const desired = this.botsDesired();
      let guard = 0;
      while (this.bots.length + this.pendingBots.length < desired && guard++ < 8) {
        this.spawnBot();
      }
    }
    for (const b of this.bots) this.updateBot(b, dt);
  }

  private updateBot(b: BotEntity, dt: number): void {
    if (b.variant === 'hunter' || b.variant === 'warden') {
      this.updateHunterBot(b, dt);
      return;
    }
    const d = this.config!.difficulty;
    const px = this.player.pos.x;
    const pz = this.player.pos.z;
    const dx = px - b.pos.x;
    const dz = pz - b.pos.z;
    const dist = Math.hypot(dx, dz) || 1;
    const dirx = dx / dist;
    const dirz = dz / dist;
    const yawTarget = Math.atan2(dx, dz);

    let moving = false;
    const age = this.clock - b.bornAt;
    const active = age >= 0;

    // bots slowly regenerate health once they have been left alone for a while
    let regenerating = false;
    if (active && b.hp > 0 && b.hp < b.maxHp && this.clock - b.lastHitAt > BOT_TUNING.regenDelay) {
      const rate = BOT_TUNING.regenBaseRate + BOT_TUNING.regenRatePerDifficulty * d.botDifficulty;
      b.hp = Math.min(b.maxHp, b.hp + b.maxHp * rate * dt);
      regenerating = true;
    }

    // weapon charge-up then fire window
    let charging = false;
    const playerDown = this.isPlayerDowned();
    if (active && b.telegraphUntil > 0) {
      if (playerDown || this.combat.hp <= 0) {
        b.telegraphUntil = 0;
      } else if (this.clock >= b.telegraphUntil) {
        this.fireBotShot(b);
      } else {
        charging = true;
      }
    }
    if (
      active &&
      !charging &&
      b.telegraphUntil === 0 &&
      b.hp > 0 &&
      !playerDown &&
      this.combat.hp > 0 &&
      this.clock >= b.nextShotAt
    ) {
      if (b.variant === 'stationary') {
        b.nextShotAt = this.clock + 999;
      } else {
        b.telegraphUntil = this.clock + BOT_TUNING.telegraph;
        b.chargeStart = this.clock;
        charging = true;
        audio.botCharge();
      }
    }

    if (b.variant === 'strafer' || b.variant === 'aggressive') {
      // smooth face-player yaw
      let dy = yawTarget - b.yaw;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      b.yaw += dy * (1 - Math.exp(-10 * dt));

      if (active) {
        if (b.variant === 'strafer') {
          if (this.clock >= b.nextTurnAt) {
            b.nextTurnAt = this.clock + b.turnInterval * rand(0.7, 1.3);
            if (Math.random() < 0.62) b.strafeDir *= -1;
          }
          const perpX = -dirz * b.strafeDir;
          const perpZ = dirx * b.strafeDir;
          b.pos.x += perpX * b.speed * dt;
          b.pos.z += (perpZ - 0.06) * b.speed * dt;
          moving = true;
        } else {
          if (this.clock >= b.nextTurnAt || Math.hypot(b.tgtX - b.pos.x, b.tgtZ - b.pos.z) < 0.45) {
            b.nextTurnAt = this.clock + b.turnInterval * rand(0.65, 1.25);
            const ang = Math.atan2(b.pos.z - pz, b.pos.x - px) + rand(-0.95, 0.95);
            const rad = rand(9.0, 16.0);
            b.tgtX = clamp(px + Math.cos(ang) * rad, -13.2, 13.2);
            b.tgtZ = clamp(pz + Math.sin(ang) * rad, -28.0, -6.2);
          }
          const tx = b.tgtX - b.pos.x;
          const tz = b.tgtZ - b.pos.z;
          const td = Math.hypot(tx, tz) || 1;
          b.pos.x += (tx / td) * b.speed * dt;
          b.pos.z += (tz / td) * b.speed * dt;
          moving = true;
        }

        // bounds
        if (b.pos.x < -13.8) {
          b.pos.x = -13.8;
          if (b.strafeDir < 0) b.strafeDir = 1;
          if (b.variant === 'aggressive') b.nextTurnAt = Math.min(b.nextTurnAt, this.clock);
        }
        if (b.pos.x > 13.8) {
          b.pos.x = 13.8;
          if (b.strafeDir > 0) b.strafeDir = -1;
          if (b.variant === 'aggressive') b.nextTurnAt = Math.min(b.nextTurnAt, this.clock);
        }
        b.pos.z = clamp(b.pos.z, -28.5, -6.0);

        // jumping
        if (!b.jumping && this.clock >= b.nextJumpAt) {
          b.jumping = true;
          b.vy = b.variant === 'aggressive' ? 6.1 : 5.5;
          b.nextJumpAt =
            this.clock + (b.variant === 'aggressive' ? rand(1.6, 3.2) : rand(2.2, 4.2)) / Math.sqrt(Math.max(0.4, d.spawnRateMult));
        }
      }
    } else {
      // stationary: slowly track the player
      let dy = yawTarget - b.yaw;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      b.yaw += dy * (1 - Math.exp(-3.5 * dt));
    }

    if (b.jumping) {
      b.vy -= 19 * dt;
      b.pos.y += b.vy * dt;
      if (b.pos.y <= 0) {
        b.pos.y = 0;
        b.vy = 0;
        b.jumping = false;
      }
    }

    // visual sync
    const v = b.visual;
    v.group.visible = active;
    v.group.position.copy(b.pos);
    v.group.rotation.y = b.variant === 'stationary' && active ? b.yaw + Math.sin(this.clock * 0.9 + b.seed) * 0.1 : b.yaw;

    b.hitFlash = Math.max(0, b.hitFlash - dt);
    const k = clamp(age / 0.24, 0, 1);
    v.group.scale.setScalar(0.6 + 0.4 * easeOutCubic(k) + b.hitFlash * 0.9);

    if (moving && !b.jumping) {
      b.walkT += dt * (6.4 + b.speed * 1.9);
      const sw = Math.sin(b.walkT);
      v.legL.rotation.x = sw * 0.62;
      v.legR.rotation.x = -sw * 0.62;
      v.armL.rotation.x = -sw * 0.42;
      v.armR.rotation.x = charging ? v.armR.rotation.x + (-1.5 - v.armR.rotation.x) * Math.min(1, dt * 16) : sw * 0.42;
      v.torso.position.y = 1.0 + Math.abs(Math.cos(b.walkT)) * 0.03;
      v.torso.rotation.z = Math.sin(b.walkT) * 0.03;
    } else if (b.jumping) {
      const kk = Math.min(1, dt * 12);
      v.legL.rotation.x += (-0.55 - v.legL.rotation.x) * kk;
      v.legR.rotation.x += (0.35 - v.legR.rotation.x) * kk;
      v.armL.rotation.x += (-0.9 - v.armL.rotation.x) * kk;
      v.armR.rotation.x += ((charging ? -1.5 : -0.9) - v.armR.rotation.x) * kk;
      v.torso.position.y = 1.0;
      v.torso.rotation.z *= 1 - kk;
    } else {
      const kk = Math.min(1, dt * 8);
      v.legL.rotation.x += (0 - v.legL.rotation.x) * kk;
      v.legR.rotation.x += (0 - v.legR.rotation.x) * kk;
      v.armL.rotation.x += (Math.sin(this.clock * 1.3 + b.seed) * 0.05 - v.armL.rotation.x) * kk;
      v.armR.rotation.x += ((charging ? -1.5 : Math.sin(this.clock * 1.3 + b.seed + 1.4) * 0.05) - v.armR.rotation.x) * kk;
      v.torso.position.y = 1.0 + Math.sin(this.clock * 1.8 + b.seed) * 0.012;
      v.torso.rotation.z *= 1 - kk;
    }

    // charge glow on the blaster muzzle
    v.charge.visible = charging;
    if (charging) {
      const cp = clamp((this.clock - b.chargeStart) / BOT_TUNING.telegraph, 0, 1);
      const cs = 0.4 + cp * 0.9;
      v.charge.scale.set(cs, cs, 1);
      v.chargeMat.opacity = 0.55 + cp * 0.45;
    }

    // health bar billboard
    v.hpGroup.visible = active;
    v.hpGroup.position.set(b.pos.x, b.pos.y + 2.55, b.pos.z);
    v.hpGroup.quaternion.copy(this.camera.quaternion);
    // contact shadow stays on the floor and fades as the bot jumps
    b.shadow.visible = active;
    b.shadow.position.set(b.pos.x, 0.03, b.pos.z);
    const jumpK = clamp(b.pos.y * 0.25, 0, 0.6);
    b.shadow.scale.set(1.45 - jumpK * 0.5, 2.25 - jumpK * 0.7, 1);
    (b.shadow.material as THREE.MeshBasicMaterial).opacity = clamp(0.55 - b.pos.y * 0.18, 0.16, 0.55);
    this.updateBotHpBar(b, regenerating);
  }

  /** Fire one bot shot: telegraphed, dodgeable, and hitscan like the player's weapons. */
  private fireBotShot(b: BotEntity): void {
    const d = this.config!.difficulty;
    const v = b.visual;
    v.muzzle.getWorldPosition(this.tmpG);
    const muzzle = this.tmpF.copy(this.tmpG);
    const aim = this.tmpA.set(this.player.pos.x, this.player.pos.y + 1.25, this.player.pos.z);
    const toPlayer = this.tmpB.subVectors(aim, muzzle);
    const dist = Math.max(0.5, toPlayer.length());
    const dir = toPlayer.multiplyScalar(1 / dist);

    const diff = d.botDifficulty;
    const hunter = b.variant === 'hunter' || b.variant === 'warden';
    const scale = hunter ? this.hunterScale(b.wave, b.boss) : null;
    const distFactor = clamp(1.25 - dist / 30, 0.4, 1);
    const playerSpeed = Math.hypot(this.player.vel.x, this.player.vel.z);
    const moveFactor = clamp(1 - playerSpeed * 0.09, 0.45, 1);
    const airFactor = this.player.onGround ? 1 : 0.65;
    let chance: number;
    if (hunter && scale) {
      chance = clamp(scale.acc * distFactor * moveFactor * airFactor * (this.lowProfile() ? 0.8 : 1) * (b.slideT > 0 ? 0.8 : 1), 0.05, 0.7);
    } else {
      const baseChance = b.variant === 'aggressive' ? BOT_TUNING.hitChanceAggressive : BOT_TUNING.hitChanceStrafer;
      chance = clamp(baseChance * (0.7 + 0.36 * diff) * distFactor * moveFactor * airFactor * (this.lowProfile() ? 0.82 : 1), 0.04, 0.72);
    }
    const hit = Math.random() < chance;

    let end: THREE.Vector3;
    if (hit) {
      end = this.tmpC.copy(aim);
    } else {
      // near miss: slide the impact point sideways and up so the tracer visibly whiffs
      const side = this.tmpD.set(-dir.z, 0, dir.x).normalize();
      const off = rand(0.5, 1.7) * (Math.random() < 0.5 ? -1 : 1);
      end = this.tmpC.copy(aim).addScaledVector(side, off);
      end.y += rand(-0.4, 1.0);
    }
    const shotDir = this.tmpE.subVectors(end, muzzle).normalize();
    const tracerColor = b.variant === 'warden' ? 0xc28bff : hunter ? 0xff6a4a : 0xffa25e;
    this.fx.spawnTracerDir(muzzle, shotDir, muzzle.distanceTo(end), tracerColor, hunter ? 0.019 : 0.016, 0.11, 0.9);
    this.fx.flashLight(muzzle, tracerColor, 22, 0.1);
    audio.botShot();

    if (hit) {
      const baseDamage = hunter && scale ? scale.dmg : b.variant === 'aggressive' ? BOT_TUNING.damageAggressive : BOT_TUNING.damageStrafer;
      const damage = Math.max(1, Math.round(hunter ? baseDamage : baseDamage * (0.8 + 0.25 * diff)));
      this.fx.spawnBurst(end, 0xff7a52, 6, 2.6, 0.035, 0.25, { up: 0.1, grav: 4 });
      this.damagePlayer(damage, new THREE.Vector3(b.pos.x, b.pos.y + 1.2, b.pos.z));
    }

    if (hunter) {
      // Burst chaining: quick follow-up shots inside the burst, then a pause before the next burst.
      if (b.burstLeft > 1) {
        b.burstLeft -= 1;
        const gapInBurst = (b.boss ? 0.12 : 0.15) + rand(0, 0.025);
        b.telegraphDur = gapInBurst;
        b.telegraphUntil = this.clock + gapInBurst;
        b.chargeStart = this.clock - 0.1;
      } else {
        b.burstLeft = 0;
        b.telegraphUntil = 0;
        const gap = b.boss ? rand(1.9, 2.9) : rand(2.2, 3.3);
        b.nextShotAt = this.clock + Math.max(1.0, gap / (scale ? scale.rate : 1));
      }
      return;
    }

    const gap = b.variant === 'aggressive' ? BOT_TUNING.shotGapAggressive : BOT_TUNING.shotGapStrafer;
    const baseGap = rand(gap[0], gap[1]);
    const rate = clamp(0.72 + 0.36 * diff, 0.55, 1.9) * Math.sqrt(clamp(d.spawnRateMult, 0.5, 1.8));
    b.nextShotAt = this.clock + Math.max(1.1, baseGap / rate);
    b.telegraphUntil = 0;
  }

  /* ---------------- Shared target visuals + expiry ---------------- */

  private updateTargetVisuals(dt: number): void {
    for (let i = this.targets.length - 1; i >= 0; i--) {
      const t = this.targets[i];
      if (!t.alive) continue;

      if (t.hasExpiry && this.clock >= t.expireAt) {
        this.onTargetExpire(t);
        continue;
      }

      const v = t.visual;
      const age = this.clock - t.bornAt;
      const k = clamp(age / 0.16, 0, 1);
      const pulse = 1 + Math.sin(this.clock * 5.2 + t.seed) * 0.045;
      v.group.position.copy(t.pos);
      v.group.scale.setScalar(t.radius * (0.35 + 0.65 * easeOutCubic(k)));
      // grounded contact shadow: grows and darkens as the target drops toward the floor
      const th = Math.max(0, t.pos.y);
      const shSize = Math.max(t.radius * (1.05 + th * 0.045), 0.4) * (0.4 + 0.6 * easeOutCubic(k));
      t.shadow.position.set(t.pos.x, 0.028, t.pos.z);
      t.shadow.scale.set(shSize, shSize, 1);
      (t.shadow.material as THREE.MeshBasicMaterial).opacity = clamp(0.62 - th * 0.04, 0.14, 0.6) * easeOutCubic(k);

      if (t.kind === 'grid') {
        if (v.ringA) v.ringA.rotation.z += dt * 0.55;
        if (v.ringB) v.ringB.rotation.z -= dt * 0.8;
        v.core.scale.setScalar(t.coreRatio * pulse);
      } else if (t.kind === 'precision') {
        if (v.outer) {
          v.outer.rotation.y += dt * 1.25;
          v.outer.rotation.x = Math.sin(this.clock * 0.8 + t.seed) * 0.32;
        }
        if (v.ringA) v.ringA.rotation.z -= dt * 0.4;
        v.core.scale.setScalar(t.coreRatio * (1 + Math.sin(this.clock * 6 + t.seed) * 0.07));
      } else if (t.kind === 'tracking') {
        if (v.ringA) v.ringA.rotation.z += dt * 0.5;
        if (v.ringB) {
          v.ringB.rotation.z += dt * 1.7;
          v.ringB.rotation.x = 1.12 + Math.sin(this.clock * 0.9 + t.seed) * 0.28;
        }
        v.core.scale.setScalar(t.coreRatio * (1 + Math.sin(this.clock * 7 + t.seed) * 0.1));
      } else if (t.kind === 'reaction') {
        if (v.ringA) {
          v.ringA.rotation.z += dt * 1.4;
          v.ringA.scale.setScalar(1.2 + Math.sin(this.clock * 9 + t.seed) * 0.06);
        }
        v.core.scale.setScalar(t.coreRatio * (1 + Math.sin(this.clock * 8 + t.seed) * 0.09));
      } else if (t.kind === 'flick') {
        if (v.ringA) v.ringA.rotation.z += dt * 0.7;
        if (v.timerRing) {
          const p = clamp((this.clock - t.bornAt) / Math.max(0.01, t.lifetime), 0, 1);
          v.timerRing.scale.setScalar(lerp(2.15, 1.06, p));
          v.timerRing.rotation.z += dt * 1.2;
        }
        v.core.scale.setScalar(t.coreRatio * pulse);
      }
    }
  }

  private onTargetExpire(t: SphereTarget): void {
    const mode = this.config!.mode;
    if (mode === 'reaction') {
      this.removeTarget(t);
      const r = this.reaction;
      r.targetUp = false;
      r.waiting = true;
      this.stats.expired += 1;
      this.stats.combo = 0;
      r.adapt = Math.max(0, r.adapt - 0.08);
      r.nextAt = this.clock + (rand(0.5, 1.15) / this.config!.difficulty.spawnRateMult) * (1 - 0.12 * r.adapt);
      this.hudFx.toast('TOO SLOW', 'warn');
      if (this.settings.hitSounds) audio.miss();
      this.emitHud(true);
    } else if (mode === 'flick') {
      this.removeTarget(t);
      this.stats.expired += 1;
      this.stats.combo = 0;
      this.flick.nextAt = this.clock + 0.16;
      this.hudFx.toast('EXPIRED', 'warn');
      if (this.settings.hitSounds) audio.miss();
      this.emitHud(true);
    }
  }

  /* ================================================================ */
  /* HUD                                                               */
  /* ================================================================ */

  private emitHud(force = false): void {
    const now = performance.now();
    if (!force && now - this.lastHudEmit < 80) return;
    this.lastHudEmit = now;
    if (!this.callbacks || !this.config) return;
    const cfg = this.config;
    const w = WEAPONS[this.currentWeapon];
    const skin = getSkin(this.currentWeapon, this.skins[this.currentWeapon] ?? 'standard');
    const samples = this.stats.reactionSamples;
    const avg = samples.length ? samples.reduce((a, b) => a + b, 0) / samples.length : null;
    const reloading = this.reloading.active && this.reloading.weapon === this.currentWeapon;
    const reloadProgress = reloading ? clamp((this.clock - this.reloading.start) / this.reloading.duration, 0, 1) : 0;
    const hud: HudState = {
      phase: this.phase,
      mode: cfg.mode,
      difficultyName: cfg.difficulty.name,
      custom: cfg.difficulty.custom,
      duration: cfg.duration,
      timeLeft: Math.max(0, cfg.duration - this.elapsed),
      elapsed: this.elapsed,
      score: Math.round(this.stats.score),
      combo: this.stats.combo,
      comboMult: this.comboMult(),
      kills: this.stats.kills,
      shots: this.stats.shots,
      accuracy: this.stats.shots > 0 ? this.stats.hits / this.stats.shots : 0,
      ammo: this.ammo[this.currentWeapon],
      magSize: w.magSize,
      infiniteAmmo: this.isInfiniteAmmo(),
      health: Math.max(0, Math.round(this.combat.hp)),
      maxHealth: this.combat.maxHp,
      downSeconds: this.isPlayerDowned() ? Math.max(0, this.combat.downUntil - this.clock) : 0,
      reloading,
      reloadProgress,
      weapon: this.currentWeapon,
      weaponName: w.name,
      weaponSkin: skin.name,
      reactionLast: this.reaction.lastReaction,
      reactionAvg: avg,
      scoped: this.scopeActive(),
      adaptive: this.reaction.adapt,
      fps: this.fps,
      ads: this.adsT > 0.5,
      autoShoot: this.settings.autoShoot,
      autoShooting: this.autoShooting,
      crouching: this.crouchHeld || this.crouchToggled,
      sliding: this.slideT > 0,
      assisted: this.usedAuto || this.usedAim || this.settings.autoShoot || (this.config.touch && this.settings.aimAssist !== 'off'),
      quality: this.quality,
    };
    if (this.usesReserve()) {
      const wv = this.wave;
      const upcoming = Math.max(1, wv.index + 1);
      hud.wave = wv.active ? wv.index : upcoming;
      hud.waveTotal = wv.active ? wv.total : cfg.mode === 'duel' ? 1 : this.waveEnemyCount(upcoming);
      hud.waveEnemies = wv.active ? this.bots.length + wv.pending.length : hud.waveTotal;
      hud.waveBreak = wv.active ? 0 : Math.max(0, wv.breakUntil - this.clock);
      hud.reserve = this.reserve.mags;
      hud.reserveMax = this.reserve.max;
    }
    this.callbacks.onHud(hud);
  }

  /** Public getters used by HUD for quick lookups. */
  get mode(): ModeId | null {
    return this.config?.mode ?? null;
  }

  /** Expose combat context for the pause / debug overlay. */
  getStatsSnapshot() {
    return {
      score: Math.round(this.stats.score),
      kills: this.stats.kills,
      shots: this.stats.shots,
      accuracy: this.stats.shots ? this.stats.hits / this.stats.shots : 0,
      timeLeft: this.config ? Math.max(0, this.config.duration - this.elapsed) : 0,
      wave: this.wave.index,
      waveActive: this.wave.active,
      pickups: this.pickups.length,
      reserve: this.reserve.mags,
    };
  }
}

export type { CrosshairSettings };
