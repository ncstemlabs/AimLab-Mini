import type { ControlScheme, GraphicsQuality, QualityLevel } from './types';

/** Device classes the game adapts to. */
export type DeviceKind = 'desktop' | 'mobile' | 'tablet';
/** What the player is actually holding right now. */
export type ActiveScheme = 'touch' | 'desktop';

/**
 * Heuristic device detection: user agent first, then touch + viewport hints.
 * iPadOS reports a desktop Macintosh user agent, so touch points are checked too.
 */
export function detectDeviceKind(): DeviceKind {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return 'desktop';
  const ua = navigator.userAgent || '';
  const touchPoints = typeof navigator.maxTouchPoints === 'number' ? navigator.maxTouchPoints : 0;
  const coarse = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  const touch = touchPoints > 0 || 'ontouchstart' in window;
  const minDim = Math.min(window.innerWidth || 0, window.innerHeight || 0);

  if (/iPad|Tablet|PlayBook|Silk|Kindle/i.test(ua)) return 'tablet';
  if (/Macintosh/i.test(ua) && touchPoints > 1) return 'tablet';
  if (/Android|iPhone|iPod|Windows Phone|IEMobile|Opera Mini|Mobile/i.test(ua)) {
    return minDim >= 600 && /Android|Tablet/i.test(ua) && !/Mobile/i.test(ua) ? 'tablet' : 'mobile';
  }
  if (touch && coarse) return minDim >= 600 ? 'tablet' : 'mobile';
  return 'desktop';
}

export function deviceLabel(device: DeviceKind): string {
  return device === 'mobile' ? 'Phone' : device === 'tablet' ? 'Tablet' : 'Desktop';
}

/** Auto picks touch controls on phones and tablets, keyboard + mouse on desktop. */
export function resolveControlScheme(setting: ControlScheme, device: DeviceKind = detectDeviceKind()): ActiveScheme {
  if (setting === 'touch') return 'touch';
  if (setting === 'desktop') return 'desktop';
  return device === 'desktop' ? 'desktop' : 'touch';
}

/** Auto picks a safe quality tier for the detected device. */
export function resolveQuality(setting: GraphicsQuality, device: DeviceKind = detectDeviceKind()): QualityLevel {
  if (setting !== 'auto') return setting;
  return device === 'mobile' ? 'low' : device === 'tablet' ? 'medium' : 'high';
}
