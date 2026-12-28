import { useEffect, useRef, useState, type CSSProperties, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from 'react';
import type { HudState, Settings, TouchButtonId } from '../game/types';
import type { GameEngine } from '../game/engine';
import {
  resolveTouchLayout,
  touchButtonPx,
  touchFirePx,
  touchPausePx,
} from '../game/touchLayout';
import { Icon } from './icons';

/**
 * On-screen touch controls.
 * - Floating joystick: touch the move side and the stick appears under the thumb.
 * - Rest of the screen drags to aim. All finger samples between frames are used for sharper flicks.
 * - Action buttons sit at the preset or custom layout positions; FIRE is hold, semi-auto fires once.
 * - Left-handed mode mirrors the preset layouts.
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
  const lookRef = useRef<HTMLDivElement>(null);
  const baseRef = useRef<HTMLDivElement>(null);
  const knobRef = useRef<HTMLDivElement>(null);
  const joyId = useRef<number | null>(null);
  const joyOrigin = useRef({ x: 0, y: 0 });
  const lookId = useRef<number | null>(null);
  const lookLast = useRef({ x: 0, y: 0 });
  const fireId = useRef<number | null>(null);
  const autoRef = useRef(settings.autoShoot);
  autoRef.current = settings.autoShoot;
  const [vp, setVp] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }));
  const [joyPos, setJoyPos] = useState<{ x: number; y: number } | null>(null);
  const [pressed, setPressed] = useState<Partial<Record<TouchButtonId, boolean>>>({});

  /* Keep sizes in step with rotation and browser chrome changes. */
  useEffect(() => {
    const onResize = () => {
      setVp({ w: window.innerWidth, h: window.innerHeight });
      joyId.current = null;
      lookId.current = null;
      setJoyPos(null);
      engine.setTouchMove(0, 0);
      engine.setTouchLookActive(false);
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, [engine]);

  const infinite = !!hud?.infiniteAmmo;
  const reloading = !!hud?.reloading;
  const adsOn = !!hud?.ads;
  const lefty = settings.touchLayout === 'left';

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

  const capture = (el: Element | null, id: number) => {
    try {
      el?.setPointerCapture(id);
    } catch {
      /* synthetic pointers (tests) have no capture target */
    }
  };

  /* ---------------- Floating joystick ---------------- */
  const btnPx = touchButtonPx(vp, settings.buttonSize);
  const firePx = touchFirePx(btnPx);
  const pausePx = touchPausePx(btnPx);
  const joyPx = Math.max(84, Math.min(Math.round(128 * settings.joystickSize), Math.round(vp.h * 0.3), Math.round(vp.w * 0.36)));
  const layout = resolveTouchLayout(vp, lefty, settings.touchButtonPreset, settings.touchButtonPos);

  const inJoyZone = (x: number, y: number): boolean => {
    if (y < vp.h * 0.32) return false;
    return lefty ? x > vp.w * 0.54 : x < vp.w * 0.46;
  };

  const setKnob = (nx: number, ny: number) => {
    const knob = knobRef.current;
    const base = baseRef.current;
    if (!knob || !base) return;
    const travel = base.clientWidth * 0.27;
    knob.style.transform = `translate(calc(-50% + ${nx * travel}px), calc(-50% + ${ny * travel}px))`;
  };

  const updateJoy = (clientX: number, clientY: number) => {
    const radius = Math.max(1, joyPx / 2);
    let nx = (clientX - joyOrigin.current.x) / radius;
    let ny = (clientY - joyOrigin.current.y) / radius;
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

  const joyStart = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (joyId.current !== null) return;
    joyId.current = e.pointerId;
    const pad = joyPx / 2 + 4;
    const ox = Math.max(pad, Math.min(vp.w - pad, e.clientX));
    const oy = Math.max(pad, Math.min(vp.h - pad, e.clientY));
    joyOrigin.current = { x: ox, y: oy };
    setJoyPos({ x: ox, y: oy });
    capture(lookRef.current, e.pointerId);
    updateJoy(e.clientX, e.clientY);
  };

  const joyEnd = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (joyId.current !== e.pointerId) return;
    joyId.current = null;
    setJoyPos(null);
    setKnob(0, 0);
    engine.setTouchMove(0, 0);
  };

  /* ---------------- Look drag ---------------- */
  const lookDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (joyId.current === null && inJoyZone(e.clientX, e.clientY)) {
      joyStart(e);
      return;
    }
    if (lookId.current !== null) return;
    lookId.current = e.pointerId;
    lookLast.current = { x: e.clientX, y: e.clientY };
    capture(lookRef.current, e.pointerId);
    engine.setTouchLookActive(true);
  };

  const lookMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (lookId.current !== e.pointerId) return;
    const native = e.nativeEvent as PointerEvent & { getCoalescedEvents?: () => PointerEvent[] };
    let samples: { clientX: number; clientY: number }[] = [];
    try {
      const coalesced = native.getCoalescedEvents?.();
      if (coalesced && coalesced.length > 0) {
        for (const s of coalesced) {
          if (Number.isFinite(s.clientX) && Number.isFinite(s.clientY)) samples.push({ clientX: s.clientX, clientY: s.clientY });
        }
      }
    } catch {
      samples = [];
    }
    const last = samples[samples.length - 1];
    if (!last || last.clientX !== e.clientX || last.clientY !== e.clientY) {
      samples.push({ clientX: e.clientX, clientY: e.clientY });
    }
    let dx = 0;
    let dy = 0;
    for (const s of samples) {
      dx += s.clientX - lookLast.current.x;
      dy += s.clientY - lookLast.current.y;
      lookLast.current = { x: s.clientX, y: s.clientY };
    }
    if (dx !== 0 || dy !== 0) engine.touchLook(dx, dy);
  };

  const lookEnd = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (lookId.current !== e.pointerId) return;
    lookId.current = null;
    engine.setTouchLookActive(false);
  };

  /* ---------------- Unified pointer routing on the open screen ---------------- */
  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (joyId.current === e.pointerId) return;
    if (joyId.current === null && inJoyZone(e.clientX, e.clientY)) {
      joyStart(e);
      return;
    }
    lookDown(e);
  };
  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (joyId.current === e.pointerId) {
      e.preventDefault();
      updateJoy(e.clientX, e.clientY);
      return;
    }
    if (lookId.current === e.pointerId) {
      e.preventDefault();
      lookMove(e);
    }
  };
  const onUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (joyId.current === e.pointerId) joyEnd(e);
    if (lookId.current === e.pointerId) lookEnd(e);
  };

  /* ---------------- Action buttons ---------------- */
  const mark = (id: TouchButtonId, on: boolean) => setPressed((p) => (p[id] === on ? p : { ...p, [id]: on }));

  const tap = (id: TouchButtonId, fn: () => void) => (e: ReactPointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    capture(e.currentTarget, e.pointerId);
    mark(id, true);
    fn();
  };
  const untap = (id: TouchButtonId) => (e: ReactPointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    mark(id, false);
  };

  const fireDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    fireId.current = e.pointerId;
    capture(e.currentTarget, e.pointerId);
    mark('fire', true);
    engine.touchSetFire(true);
  };
  const fireUp = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (fireId.current !== null && fireId.current !== e.pointerId) return;
    fireId.current = null;
    mark('fire', false);
    engine.touchSetFire(false);
  };
  const fireCancel = () => {
    fireId.current = null;
    mark('fire', false);
    engine.touchSetFire(false);
  };

  const posStyle = (id: TouchButtonId): CSSProperties => {
    const p = layout[id];
    const size = id === 'fire' ? firePx : id === 'pause' ? pausePx : btnPx;
    const pad = 4;
    const x = Math.max(size / 2 + pad, Math.min(vp.w - size / 2 - pad, p.x * vp.w));
    const y = Math.max(size / 2 + pad, Math.min(vp.h - size / 2 - pad, p.y * vp.h));
    return { left: `${x}px`, top: `${y}px` };
  };

  const style = {
    '--tc-btn': `${btnPx}px`,
    '--tc-fire': `${firePx}px`,
    '--tc-pause': `${pausePx}px`,
    '--tc-joy': `${joyPx}px`,
    '--tc-opacity': settings.buttonOpacity,
  } as CSSProperties;

  const commonBtn = (id: TouchButtonId) => ({
    type: 'button' as const,
    className: `tc-btn tc-${id} ${pressed[id] ? 'pressed' : ''}`,
    style: posStyle(id),
    onPointerUp: untap(id),
    onPointerCancel: untap(id),
    onContextMenu: (e: ReactMouseEvent) => e.preventDefault(),
  });

  return (
    <div className={`tc-root ${lefty ? 'lefty' : ''}`} style={style}>
      <div
        ref={lookRef}
        className="tc-look"
        aria-label="Aim area and move zone"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onLostPointerCapture={onUp}
      />

      <div
        className={`tc-joystick ${joyPos ? 'active floating' : ''}`}
        ref={baseRef}
        aria-label="Move joystick"
        style={joyPos ? { left: `${joyPos.x}px`, top: `${joyPos.y}px` } : undefined}
      >
        <div className="tc-joy-ring" />
        <div className="tc-joy-knob" ref={knobRef} />
      </div>

      <button
        {...commonBtn('pause')}
        aria-label="Pause"
        onPointerDown={tap('pause', () => engine.touchPause())}
      >
        <Icon name="pause" size={17} />
      </button>

      <button
        {...commonBtn('ads')}
        aria-label="Aim down sights"
        aria-pressed={adsOn}
        className={`tc-btn tc-ads ${adsOn ? 'active' : ''} ${pressed.ads ? 'pressed' : ''}`}
        onPointerDown={tap('ads', () => engine.touchToggleAds())}
      >
        <Icon name="ads" size={20} />
        <span>AIM</span>
      </button>

      <button
        {...commonBtn('jump')}
        aria-label="Jump"
        onPointerDown={tap('jump', () => engine.touchJump())}
      >
        <Icon name="jump" size={20} />
        <span>JUMP</span>
      </button>

      <button
        {...commonBtn('auto')}
        aria-label="Auto-shoot"
        aria-pressed={settings.autoShoot}
        className={`tc-btn tc-auto ${settings.autoShoot ? 'active' : ''} ${hud?.autoShooting ? 'firing' : ''} ${pressed.auto ? 'pressed' : ''}`}
        onPointerDown={tap('auto', () => {
          if (autoRef.current) engine.touchSetFire(false);
          onToggleAutoShoot();
        })}
      >
        <span className="tc-auto-dot" />
        <span>AUTO</span>
      </button>

      <button
        {...commonBtn('swap')}
        aria-label="Switch weapon"
        onPointerDown={tap('swap', () => engine.touchSwitchWeapon())}
      >
        <Icon name="swap" size={20} />
        <span>SWAP</span>
      </button>

      <button
        {...commonBtn('crouch')}
        aria-label="Crouch"
        aria-pressed={!!hud?.crouching}
        className={`tc-btn tc-crouch ${hud?.crouching ? 'active' : ''} ${pressed.crouch ? 'pressed' : ''}`}
        onPointerDown={tap('crouch', () => engine.touchCrouchToggle())}
      >
        <Icon name="crouch" size={20} />
        <span>CROUCH</span>
      </button>

      {!infinite && (
        <button
          {...commonBtn('reload')}
          aria-label="Reload"
          className={`tc-btn tc-reload ${reloading ? 'active reloading' : ''} ${pressed.reload ? 'pressed' : ''}`}
          onPointerDown={tap('reload', () => engine.touchReload())}
        >
          <Icon name="reload" size={20} />
          <span>{reloading ? '…' : 'RELOAD'}</span>
        </button>
      )}

      <button
        {...commonBtn('slide')}
        aria-label="Slide"
        aria-pressed={!!hud?.sliding}
        className={`tc-btn tc-slide ${hud?.sliding ? 'active' : ''} ${pressed.slide ? 'pressed' : ''}`}
        onPointerDown={tap('slide', () => engine.touchSlide())}
      >
        <Icon name="slide" size={20} />
        <span>SLIDE</span>
      </button>

      <button
        {...commonBtn('fire')}
        aria-label="Fire"
        onPointerDown={fireDown}
        onPointerUp={fireUp}
        onPointerCancel={fireCancel}
        onLostPointerCapture={fireCancel}
        className={`tc-btn tc-fire ${pressed.fire ? 'pressed' : ''}`}
      >
        <Icon name="fire" size={26} />
        <span>FIRE</span>
      </button>
    </div>
  );
}
