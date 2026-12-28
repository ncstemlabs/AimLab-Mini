import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import { createPortal } from 'react-dom';
import type { Settings, TouchButtonId, TouchButtonPositions, TouchButtonPreset } from '../game/types';
import {
  TOUCH_BUTTON_IDS,
  TOUCH_BUTTON_LABELS,
  resolveTouchLayout,
  touchButtonPx,
  touchFirePx,
  touchPausePx,
} from '../game/touchLayout';
import { Icon } from './icons';
import { sfx } from './shared';

const BUTTON_ICONS: Partial<Record<TouchButtonId, string>> = {
  fire: 'fire',
  ads: 'ads',
  jump: 'jump',
  reload: 'reload',
  swap: 'swap',
  crouch: 'crouch',
  slide: 'slide',
  pause: 'pause',
};

const PRESET_CHOICES: { id: Exclude<TouchButtonPreset, 'custom'>; label: string }[] = [
  { id: 'default', label: 'STANDARD' },
  { id: 'compact', label: 'COMPACT' },
  { id: 'claw', label: 'CLAW' },
];

/**
 * Drag any touch button to a new spot. The stage mirrors the device aspect ratio.
 * Saving switches the layout to CUSTOM; presets stay one tap away.
 */
export function TouchLayoutEditor({
  settings,
  update,
  onClose,
}: {
  settings: Settings;
  update: (patch: Partial<Settings>) => void;
  onClose: () => void;
}) {
  const [vp, setVp] = useState({ w: window.innerWidth, h: window.innerHeight });
  useEffect(() => {
    const on = () => setVp({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', on);
    window.addEventListener('orientationchange', on);
    return () => {
      window.removeEventListener('resize', on);
      window.removeEventListener('orientationchange', on);
    };
  }, []);

  const [draft, setDraft] = useState<Record<TouchButtonId, { x: number; y: number }> | null>(null);
  const draftRef = useRef(draft);
  draftRef.current = draft;
  const drag = useRef<{ id: TouchButtonId; px: number; py: number; ox: number; oy: number } | null>(null);
  const [activeId, setActiveId] = useState<TouchButtonId | null>(null);

  const lefty = settings.touchLayout === 'left';

  // Stage keeps the device aspect ratio and fits the modal.
  const maxW = Math.min(520, Math.max(240, vp.w - 44));
  const maxH = Math.max(240, Math.min(vp.h * 0.58, 560));
  const aspect = vp.w / Math.max(1, vp.h);
  let stageW = maxW;
  let stageH = stageW / aspect;
  if (stageH > maxH) {
    stageH = maxH;
    stageW = stageH * aspect;
  }
  const stage = { w: Math.max(160, Math.round(stageW)), h: Math.max(160, Math.round(stageH)) };

  const effective = draft ?? resolveTouchLayout(stage, lefty, settings.touchButtonPreset, settings.touchButtonPos);
  // Buttons scale with the stage so the preview matches the real phone proportions (and overlap checks stay honest).
  const realBtn = touchButtonPx(vp, settings.buttonSize);
  const scale = Math.min(stage.w / Math.max(1, vp.w), stage.h / Math.max(1, vp.h));
  const btn = Math.max(16, Math.round(realBtn * scale));
  const fire = Math.max(18, Math.round(touchFirePx(realBtn) * scale));
  const pause = Math.max(16, Math.round(touchPausePx(realBtn) * scale));
  const activePreset: TouchButtonPreset = draft ? 'custom' : settings.touchButtonPreset;

  const startDrag = (id: TouchButtonId) => (e: ReactPointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const base = draftRef.current ?? resolveTouchLayout(stage, lefty, settings.touchButtonPreset, settings.touchButtonPos);
    if (!draftRef.current) {
      draftRef.current = { ...base };
      setDraft({ ...base });
    }
    const p = base[id];
    drag.current = { id, px: e.clientX, py: e.clientY, ox: p.x, oy: p.y };
    setActiveId(id);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* synthetic pointers have no capture target */
    }
    sfx.click();
  };

  const moveDrag = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d) return;
    e.preventDefault();
    const nx = Math.max(0.04, Math.min(0.96, d.ox + (e.clientX - d.px) / stage.w));
    const ny = Math.max(0.06, Math.min(0.95, d.oy + (e.clientY - d.py) / stage.h));
    setDraft((prev) => ({ ...(prev ?? ({} as Record<TouchButtonId, { x: number; y: number }>)), [d.id]: { x: nx, y: ny } }));
  };

  const endDrag = () => {
    if (!drag.current) return;
    drag.current = null;
    setActiveId(null);
    const final = draftRef.current;
    if (final) update({ touchButtonPreset: 'custom', touchButtonPos: { ...final } as TouchButtonPositions });
  };

  const pickPreset = (id: Exclude<TouchButtonPreset, 'custom'> | 'custom') => {
    sfx.click();
    setDraft(null);
    if (id === 'custom') {
      update({ touchButtonPreset: 'custom', touchButtonPos: settings.touchButtonPos });
    } else {
      update({ touchButtonPreset: id, touchButtonPos: {} });
    }
  };

  const sizeFor = (id: TouchButtonId) => (id === 'fire' ? fire : id === 'pause' ? pause : btn);

  // Warn when two button circles overlap, because the top button takes the tap.
  const overlaps: string[] = [];
  for (let i = 0; i < TOUCH_BUTTON_IDS.length; i++) {
    for (let k = i + 1; k < TOUCH_BUTTON_IDS.length; k++) {
      const a = TOUCH_BUTTON_IDS[i];
      const b = TOUCH_BUTTON_IDS[k];
      const sa = sizeFor(a);
      const sb = sizeFor(b);
      const ax = Math.max(sa / 2 + 2, Math.min(stage.w - sa / 2 - 2, effective[a].x * stage.w));
      const ay = Math.max(sa / 2 + 2, Math.min(stage.h - sa / 2 - 2, effective[a].y * stage.h));
      const bx = Math.max(sb / 2 + 2, Math.min(stage.w - sb / 2 - 2, effective[b].x * stage.w));
      const by = Math.max(sb / 2 + 2, Math.min(stage.h - sb / 2 - 2, effective[b].y * stage.h));
      if (Math.hypot(ax - bx, ay - by) < sa / 2 + sb / 2 - 2) overlaps.push(`${TOUCH_BUTTON_LABELS[a]} + ${TOUCH_BUTTON_LABELS[b]}`);
    }
  }

  // Portal to <body>: the settings page is animated and would otherwise trap a fixed overlay inside it.
  return createPortal(
    <div className="overlay tle-overlay" role="dialog" aria-modal="true" aria-label="Touch layout editor">
      <div className="tle-panel">
        <div className="tle-head">
          <div>
            <div className="eyebrow">TOUCH LAYOUT</div>
            <h2>Move your buttons</h2>
          </div>
          <button type="button" className="tle-close" aria-label="Close layout editor" onClick={onClose}>
            <Icon name="close" size={18} />
          </button>
        </div>

        <div className="tle-presets" role="group" aria-label="Layout presets">
          {PRESET_CHOICES.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`seg-btn ${activePreset === p.id ? 'active' : ''}`}
              onClick={() => pickPreset(p.id)}
            >
              {p.label}
            </button>
          ))}
          <button
            type="button"
            className={`seg-btn ${activePreset === 'custom' ? 'active' : ''}`}
            onClick={() => pickPreset('custom')}
          >
            CUSTOM
          </button>
        </div>

        <div className="tle-stage-wrap">
          <div
            className={`tle-stage ${lefty ? 'lefty' : ''}`}
            style={{ width: `${stage.w}px`, height: `${stage.h}px` }}
          >
            <div className="tle-hud-ghost" aria-hidden="true">
              <span />
              <span />
              <span />
            </div>
            <div className="tle-zone" aria-hidden="true">
              <span>MOVE ZONE</span>
            </div>
            <div className="tle-joy-ghost" aria-hidden="true" />
            {TOUCH_BUTTON_IDS.map((id) => {
              const p = effective[id];
              const size = sizeFor(id);
              const x = Math.max(size / 2 + 2, Math.min(stage.w - size / 2 - 2, p.x * stage.w));
              const y = Math.max(size / 2 + 2, Math.min(stage.h - size / 2 - 2, p.y * stage.h));
              const style = {
                left: `${x}px`,
                top: `${y}px`,
                width: `${size}px`,
                height: `${size}px`,
                fontSize: `${Math.max(6, Math.min(10, size * 0.17))}px`,
              } as CSSProperties;
              return (
                <button
                  key={id}
                  type="button"
                  className={`tle-btn tle-${id} ${activeId === id ? 'dragging' : ''} ${id === 'fire' ? 'is-fire' : ''}`}
                  style={style}
                  aria-label={`Move ${TOUCH_BUTTON_LABELS[id]} button`}
                  onPointerDown={startDrag(id)}
                  onPointerMove={moveDrag}
                  onPointerUp={endDrag}
                  onPointerCancel={endDrag}
                  onLostPointerCapture={endDrag}
                >
                  {id === 'auto' ? <span className="tc-auto-dot" /> : <Icon name={BUTTON_ICONS[id] ?? 'target'} size={Math.max(9, Math.round(size * 0.36))} />}
                  {size >= 26 && <span>{TOUCH_BUTTON_LABELS[id]}</span>}
                </button>
              );
            })}
          </div>
        </div>

        {overlaps.length > 0 && (
          <p className="tle-warn">
            Overlapping buttons: {overlaps.join(', ')}. The top button takes the tap, so leave a small gap between them.
          </p>
        )}

        <p className="tle-note">
          Drag any button to a new spot. Changes save as soon as you let go and work in both portrait and landscape. The joystick floats to your thumb inside the
          move zone, so it is not part of the layout.
        </p>

        <div className="tle-actions">
          <button
            type="button"
            className="btn btn-secondary btn-md"
            onClick={() => {
              sfx.back();
              setDraft(null);
              update({ touchButtonPreset: 'default', touchButtonPos: {} });
            }}
          >
            <Icon name="refresh" size={15} />
            <span>RESET TO STANDARD</span>
          </button>
          <button
            type="button"
            className="btn btn-primary btn-lg"
            onClick={() => {
              sfx.click();
              onClose();
            }}
          >
            <Icon name="check" size={18} />
            <span>DONE</span>
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
