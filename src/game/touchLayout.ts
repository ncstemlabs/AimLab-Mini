import type { TouchButtonId, TouchButtonPositions, TouchButtonPreset } from './types';

export const TOUCH_BUTTON_IDS: TouchButtonId[] = ['fire', 'ads', 'auto', 'jump', 'reload', 'swap', 'crouch', 'slide', 'pause'];

export const TOUCH_BUTTON_LABELS: Record<TouchButtonId, string> = {
  fire: 'FIRE',
  ads: 'AIM',
  auto: 'AUTO',
  jump: 'JUMP',
  reload: 'RELOAD',
  swap: 'SWAP',
  crouch: 'CROUCH',
  slide: 'SLIDE',
  pause: 'PAUSE',
};

/** Right-handed layouts. x/y are button centers as fractions of the viewport. */
const PORTRAIT_DEFAULT: Record<TouchButtonId, { x: number; y: number }> = {
  pause: { x: 0.545, y: 0.665 },
  ads: { x: 0.685, y: 0.665 },
  jump: { x: 0.83, y: 0.665 },
  auto: { x: 0.545, y: 0.755 },
  swap: { x: 0.685, y: 0.755 },
  crouch: { x: 0.83, y: 0.755 },
  reload: { x: 0.565, y: 0.86 },
  slide: { x: 0.7, y: 0.87 },
  fire: { x: 0.86, y: 0.845 },
};

const LANDSCAPE_DEFAULT: Record<TouchButtonId, { x: number; y: number }> = {
  pause: { x: 0.6, y: 0.56 },
  ads: { x: 0.71, y: 0.56 },
  jump: { x: 0.82, y: 0.56 },
  auto: { x: 0.6, y: 0.71 },
  swap: { x: 0.71, y: 0.71 },
  crouch: { x: 0.82, y: 0.71 },
  reload: { x: 0.62, y: 0.86 },
  slide: { x: 0.73, y: 0.87 },
  fire: { x: 0.87, y: 0.85 },
};

/** Tighter cluster for small phones and short thumbs. Gaps keep every circle clear of its neighbors. */
const PORTRAIT_COMPACT: Record<TouchButtonId, { x: number; y: number }> = {
  pause: { x: 0.56, y: 0.64 },
  ads: { x: 0.7, y: 0.64 },
  jump: { x: 0.84, y: 0.64 },
  auto: { x: 0.56, y: 0.76 },
  swap: { x: 0.7, y: 0.76 },
  crouch: { x: 0.84, y: 0.76 },
  reload: { x: 0.57, y: 0.885 },
  slide: { x: 0.715, y: 0.885 },
  fire: { x: 0.885, y: 0.885 },
};

const LANDSCAPE_COMPACT: Record<TouchButtonId, { x: number; y: number }> = {
  pause: { x: 0.68, y: 0.55 },
  ads: { x: 0.755, y: 0.55 },
  jump: { x: 0.83, y: 0.55 },
  auto: { x: 0.68, y: 0.71 },
  swap: { x: 0.755, y: 0.71 },
  crouch: { x: 0.83, y: 0.71 },
  reload: { x: 0.7, y: 0.87 },
  slide: { x: 0.775, y: 0.87 },
  fire: { x: 0.86, y: 0.86 },
};

/** Claw style: upper buttons for index fingers, lower buttons for thumbs. */
const PORTRAIT_CLAW: Record<TouchButtonId, { x: number; y: number }> = {
  fire: { x: 0.86, y: 0.36 },
  ads: { x: 0.86, y: 0.48 },
  jump: { x: 0.86, y: 0.6 },
  crouch: { x: 0.14, y: 0.36 },
  slide: { x: 0.14, y: 0.48 },
  swap: { x: 0.86, y: 0.72 },
  auto: { x: 0.71, y: 0.885 },
  reload: { x: 0.86, y: 0.885 },
  pause: { x: 0.56, y: 0.885 },
};

const LANDSCAPE_CLAW: Record<TouchButtonId, { x: number; y: number }> = {
  fire: { x: 0.92, y: 0.4 },
  ads: { x: 0.92, y: 0.62 },
  jump: { x: 0.84, y: 0.5 },
  crouch: { x: 0.08, y: 0.4 },
  slide: { x: 0.08, y: 0.62 },
  swap: { x: 0.84, y: 0.72 },
  auto: { x: 0.62, y: 0.88 },
  reload: { x: 0.72, y: 0.88 },
  pause: { x: 0.52, y: 0.88 },
};

export interface Viewport {
  w: number;
  h: number;
}

/** Base action-button diameter in pixels for a viewport and size setting. */
export function touchButtonPx(vp: Viewport, buttonSize: number): number {
  return Math.max(38, Math.min(68, Math.round(Math.min(54 * buttonSize, vp.h * 0.125, vp.w * 0.13))));
}

export function touchFirePx(btn: number): number {
  return Math.round(btn * 1.32);
}

export function touchPausePx(btn: number): number {
  return Math.max(40, Math.round(btn * 0.84));
}

export function isPortraitViewport(vp: Viewport): boolean {
  return vp.h > vp.w;
}

/** The preset map for the current orientation, mirrored for left-handed play. */
export function presetMap(preset: Exclude<TouchButtonPreset, 'custom'>, vp: Viewport, lefty: boolean): Record<TouchButtonId, { x: number; y: number }> {
  const portrait = isPortraitViewport(vp);
  const base =
    preset === 'claw'
      ? portrait
        ? PORTRAIT_CLAW
        : LANDSCAPE_CLAW
      : preset === 'compact'
        ? portrait
          ? PORTRAIT_COMPACT
          : LANDSCAPE_COMPACT
        : portrait
          ? PORTRAIT_DEFAULT
          : LANDSCAPE_DEFAULT;
  const out = {} as Record<TouchButtonId, { x: number; y: number }>;
  for (const id of TOUCH_BUTTON_IDS) {
    const p = base[id];
    out[id] = lefty && (preset === 'default' || preset === 'compact') ? { x: 1 - p.x, y: p.y } : { x: p.x, y: p.y };
  }
  return out;
}

/** Final button centers for the live game (custom positions override the preset). */
export function resolveTouchLayout(
  vp: Viewport,
  lefty: boolean,
  preset: TouchButtonPreset,
  custom: TouchButtonPositions | null | undefined,
): Record<TouchButtonId, { x: number; y: number }> {
  const base = presetMap(preset === 'custom' ? 'default' : preset, vp, lefty);
  if (preset !== 'custom' || !custom) return base;
  const out = { ...base };
  for (const id of TOUCH_BUTTON_IDS) {
    const p = custom[id];
    if (p && Number.isFinite(p.x) && Number.isFinite(p.y)) {
      out[id] = { x: Math.max(0.04, Math.min(0.96, p.x)), y: Math.max(0.06, Math.min(0.95, p.y)) };
    }
  }
  return out;
}
