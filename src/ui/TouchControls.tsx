import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import type { HudState, Settings } from '../game/types';
import type { GameEngine } from '../game/engine';
import { Icon } from './icons';

/**
 * On-screen touch controls: virtual joystick, drag-to-look surface,
 * fire / ADS / jump / reload / weapon-switch / pause buttons and a live Auto-Shoot toggle.
 * Left-handed mode mirrors the joystick and the button cluster.
 */
export function TouchControls({
  engine,
  settings,
  hud,
  onToggleAutoShoot,
}: {
  engine: GameEngine;
  settings: Settings;
  hud: HudState | null;
  onToggleAutoShoot: () => void;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const baseRef = useRef<HTMLDivElement>(null);
  const knobRef = useRef<HTMLDivElement>(null);
  const joyId = useRef<number | null>(null);
  const lookId = useRef<number | null>(null);
  const lookLast = useRef({ x: 0, y: 0 });
  const fireId = useRef<number | null>(null);
  const autoRef = useRef(settings.autoShoot);
  autoRef.current = settings.autoShoot;
  const [vp, setVp] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }));

  /* Keep the joystick and the button cluster from colliding on narrow screens or at large sizes. */
  useEffect(() => {
    const onResize = () => setVp({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);

  const infinite = !!hud?.infiniteAmmo;
  const reloading = !!hud?.reloading;
  const adsOn = !!hud?.ads;

  /* Block browser scroll, pinch zoom, double-tap zoom and selection while touch play is active. */
  useEffect(() => {
    const stop = (e: Event) => e.preventDefault();
    const opts: AddEventListenerOptions = { passive: false };
    document.addEventListener('touchmove', stop, opts);
    document.addEventListener('gesturestart', stop, opts);
    document.addEventListener('gesturechange', stop, opts);
    document.addEventListener('gestureend', stop, opts);
    document.addEventListener('dblclick', stop, opts);
    document.addEventListener('selectstart', stop, opts);
    return () => {
      document.removeEventListener('touchmove', stop);
      document.removeEventListener('gesturestart', stop);
      document.removeEventListener('gesturechange', stop);
      document.removeEventListener('gestureend', stop);
      document.removeEventListener('dblclick', stop);
      document.removeEventListener('selectstart', stop);
      engine.setTouchMove(0, 0);
      engine.setTouchLookActive(false);
      engine.touchSetFire(false);
    };
  }, [engine]);

  const capture = (el: Element, id: number) => {
    try {
      (el as HTMLElement).setPointerCapture(id);
    } catch {
      /* synthetic pointers (tests) have no capture target */
    }
  };

  /* ---------------- Joystick ---------------- */
  const setKnob = (nx: number, ny: number) => {
    const knob = knobRef.current;
    const base = baseRef.current;
    if (!knob || !base) return;
    const travel = base.clientWidth * 0.27;
    knob.style.transform = `translate(calc(-50% + ${nx * travel}px), calc(-50% + ${ny * travel}px))`;
  };

  const updateJoy = (clientX: number, clientY: number) => {
    const base = baseRef.current;
    if (!base) return;
    const r = base.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const radius = Math.max(1, r.width / 2);
    let nx = (clientX - cx) / radius;
    let ny = (clientY - cy) / radius;
    const len = Math.hypot(nx, ny);
    if (len > 1) {
      nx /= len;
      ny /= len;
    }
    setKnob(nx, ny);
    const dead = 0.12;
    const dz = (v: number) => (Math.abs(v) < dead ? 0 : (v - Math.sign(v) * dead) / (1 - dead));
    // screen up is forward
    engine.setTouchMove(dz(nx), -dz(ny));
  };

  const joyDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (joyId.current !== null) return;
    joyId.current = e.pointerId;
    capture(e.currentTarget, e.pointerId);
    baseRef.current?.classList.add('active');
    updateJoy(e.clientX, e.clientY);
  };
  const joyMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (joyId.current !== e.pointerId) return;
    e.preventDefault();
    updateJoy(e.clientX, e.clientY);
  };
  const joyEnd = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (joyId.current !== e.pointerId) return;
    joyId.current = null;
    baseRef.current?.classList.remove('active');
    setKnob(0, 0);
    engine.setTouchMove(0, 0);
  };

  /* ---------------- Look area ---------------- */
  const lookDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (lookId.current !== null) return;
    lookId.current = e.pointerId;
    lookLast.current = { x: e.clientX, y: e.clientY };
    capture(e.currentTarget, e.pointerId);
    engine.setTouchLookActive(true);
  };
  const lookMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (lookId.current !== e.pointerId) return;
    e.preventDefault();
    const dx = e.clientX - lookLast.current.x;
    const dy = e.clientY - lookLast.current.y;
    lookLast.current = { x: e.clientX, y: e.clientY };
    if (dx !== 0 || dy !== 0) engine.touchLook(dx, dy);
  };
  const lookEnd = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (lookId.current !== e.pointerId) return;
    lookId.current = null;
    engine.setTouchLookActive(false);
  };

  /* ---------------- Buttons ---------------- */
  const press = (fn: () => void) => (e: ReactPointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    capture(e.currentTarget, e.pointerId);
    e.currentTarget.classList.add('pressed');
    fn();
  };
  const release = (fn?: () => void) => (e: ReactPointerEvent<HTMLButtonElement>) => {
    e.currentTarget.classList.remove('pressed');
    fn?.();
  };

  const fireDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    fireId.current = e.pointerId;
    capture(e.currentTarget, e.pointerId);
    e.currentTarget.classList.add('pressed');
    engine.touchSetFire(true);
  };
  const fireUp = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (fireId.current !== null && fireId.current !== e.pointerId) return;
    fireId.current = null;
    e.currentTarget.classList.remove('pressed');
    engine.touchSetFire(false);
  };
  const fireCancel = () => {
    fireId.current = null;
    engine.touchSetFire(false);
  };

  /* Shared bottom band: joystick on one side, two button rows on the other. Fit both by width
   * (worst case: three buttons with the big FIRE button) and cap by height on short screens. */
  const rawBtn = 62 * settings.buttonSize;
  const rawJoy = 128 * settings.joystickSize;
  const cluster = Math.max(rawBtn * 3.32 + 20, rawBtn * 2 + 86);
  const fit = Math.min(1, (vp.w - 8) / (rawJoy + cluster + 48));
  const btnPx = Math.max(40, Math.min(Math.round(rawBtn * fit), Math.round(vp.h * 0.17)));
  const joyPx = Math.max(84, Math.min(Math.round(rawJoy * fit), Math.round(vp.h * 0.36)));

  const style = {
    '--tc-btn': `${btnPx}px`,
    '--tc-joy': `${joyPx}px`,
    '--tc-opacity': settings.buttonOpacity,
  } as CSSProperties;

  return (
    <div ref={rootRef} className={`tc-root ${settings.touchLayout === 'left' ? 'lefty' : ''}`} style={style}>
      <div
        className="tc-look"
        aria-label="Aim area"
        onPointerDown={lookDown}
        onPointerMove={lookMove}
        onPointerUp={lookEnd}
        onPointerCancel={lookEnd}
        onLostPointerCapture={lookEnd}
      />

      <div
        className="tc-joystick"
        ref={baseRef}
        aria-label="Move joystick"
        onPointerDown={joyDown}
        onPointerMove={joyMove}
        onPointerUp={joyEnd}
        onPointerCancel={joyEnd}
        onLostPointerCapture={joyEnd}
      >
        <div className="tc-joy-ring" />
        <div className="tc-joy-knob" ref={knobRef} />
      </div>

      <button
        type="button"
        className="tc-pause"
        aria-label="Pause"
        onPointerDown={press(() => engine.touchPause())}
        onPointerUp={release()}
        onPointerCancel={release()}
        onContextMenu={(e) => e.preventDefault()}
      >
        <Icon name="pause" size={18} />
      </button>

      <div className="tc-actions" role="group" aria-label="Combat controls">
        <div className="tc-row">
          <button
            type="button"
            className={`tc-btn tc-auto ${settings.autoShoot ? 'active' : ''} ${hud?.autoShooting ? 'firing' : ''}`}
            aria-label="Auto-shoot"
            aria-pressed={settings.autoShoot}
            onPointerDown={press(() => {
              if (autoRef.current) engine.touchSetFire(false);
              onToggleAutoShoot();
            })}
            onPointerUp={release()}
            onPointerCancel={release()}
            onContextMenu={(e) => e.preventDefault()}
          >
            <span className="tc-auto-dot" />
            <span className="tc-auto-text">AUTO</span>
          </button>
          <button
            type="button"
            className={`tc-btn tc-ads ${adsOn ? 'active' : ''}`}
            aria-label="Aim down sights"
            aria-pressed={adsOn}
            onPointerDown={press(() => engine.touchToggleAds())}
            onPointerUp={release()}
            onPointerCancel={release()}
            onContextMenu={(e) => e.preventDefault()}
          >
            <Icon name="ads" size={20} />
            <span>AIM</span>
          </button>
          <button
            type="button"
            className="tc-btn"
            aria-label="Jump"
            onPointerDown={press(() => engine.touchJump())}
            onPointerUp={release()}
            onPointerCancel={release()}
            onContextMenu={(e) => e.preventDefault()}
          >
            <Icon name="jump" size={20} />
            <span>JUMP</span>
          </button>
        </div>
        <div className="tc-row">
          {!infinite && (
            <button
              type="button"
              className={`tc-btn ${reloading ? 'active reloading' : ''}`}
              aria-label="Reload"
              onPointerDown={press(() => engine.touchReload())}
              onPointerUp={release()}
              onPointerCancel={release()}
              onContextMenu={(e) => e.preventDefault()}
            >
              <Icon name="reload" size={20} />
              <span>{reloading ? '…' : 'RELOAD'}</span>
            </button>
          )}
          {!infinite && (
            <button
              type="button"
              className="tc-btn"
              aria-label="Switch weapon"
              onPointerDown={press(() => engine.touchSwitchWeapon())}
              onPointerUp={release()}
              onPointerCancel={release()}
              onContextMenu={(e) => e.preventDefault()}
            >
              <Icon name="swap" size={20} />
              <span>SWAP</span>
            </button>
          )}
          <button
            type="button"
            className="tc-btn tc-fire"
            aria-label="Fire"
            onPointerDown={fireDown}
            onPointerUp={fireUp}
            onPointerCancel={fireCancel}
            onLostPointerCapture={fireCancel}
            onContextMenu={(e) => e.preventDefault()}
          >
            <Icon name="fire" size={26} />
            <span>FIRE</span>
          </button>
        </div>
      </div>
    </div>
  );
}
