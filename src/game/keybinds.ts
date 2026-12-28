import type { KeybindAction, Keybinds } from './types';

export const DEFAULT_KEYBINDS: Keybinds = {
  forward: 'KeyW',
  back: 'KeyS',
  left: 'KeyA',
  right: 'KeyD',
  jump: 'Space',
  crouch: 'KeyC',
  slide: 'ShiftLeft',
  reload: 'KeyR',
  nextWeapon: 'KeyE',
  prevWeapon: 'KeyQ',
  slot1: 'Digit1',
  slot2: 'Digit2',
  slot3: 'Digit3',
  slot4: 'Digit4',
};

export interface KeybindDef {
  action: KeybindAction;
  label: string;
  hint: string;
  group: 'Movement' | 'Combat';
}

export const KEYBIND_ACTIONS: KeybindDef[] = [
  { action: 'forward', label: 'Move forward', hint: '', group: 'Movement' },
  { action: 'back', label: 'Move back', hint: '', group: 'Movement' },
  { action: 'left', label: 'Strafe left', hint: '', group: 'Movement' },
  { action: 'right', label: 'Strafe right', hint: '', group: 'Movement' },
  { action: 'jump', label: 'Jump', hint: '', group: 'Movement' },
  { action: 'crouch', label: 'Crouch', hint: 'Hold to stay low.', group: 'Movement' },
  { action: 'slide', label: 'Slide', hint: 'Works while you move on the ground.', group: 'Movement' },
  { action: 'reload', label: 'Reload', hint: '', group: 'Combat' },
  { action: 'nextWeapon', label: 'Next weapon', hint: 'Cycles inside your weapon class.', group: 'Combat' },
  { action: 'prevWeapon', label: 'Previous weapon', hint: '', group: 'Combat' },
  { action: 'slot1', label: 'Weapon slot 1', hint: 'First weapon in your class.', group: 'Combat' },
  { action: 'slot2', label: 'Weapon slot 2', hint: '', group: 'Combat' },
  { action: 'slot3', label: 'Weapon slot 3', hint: '', group: 'Combat' },
  { action: 'slot4', label: 'Weapon slot 4', hint: '', group: 'Combat' },
];

/** Human readable label for a KeyboardEvent.code. */
export function formatKey(code: string): string {
  if (!code) return '—';
  if (code === 'Space') return 'SPACE';
  if (code === 'ShiftLeft') return 'L-SHIFT';
  if (code === 'ShiftRight') return 'R-SHIFT';
  if (code === 'ControlLeft') return 'L-CTRL';
  if (code === 'ControlRight') return 'R-CTRL';
  if (code === 'AltLeft') return 'L-ALT';
  if (code === 'AltRight') return 'R-ALT';
  if (code === 'MetaLeft' || code === 'MetaRight') return 'META';
  if (code === 'Enter') return 'ENTER';
  if (code === 'Backspace') return 'BKSP';
  if (code === 'CapsLock') return 'CAPS';
  if (code === 'Tab') return 'TAB';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return `NUM ${code.slice(6)}`;
  if (code.startsWith('Arrow')) return code.slice(5).toUpperCase();
  return code.toUpperCase();
}

/** Keys that would break the page if the game takes them over. */
const BLOCKED = new Set(['F5', 'F11', 'F12', 'MetaLeft', 'MetaRight', 'ContextMenu']);
export function canBindKey(code: string): boolean {
  return !!code && !!code.trim() && !BLOCKED.has(code);
}
