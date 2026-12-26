import { useEffect, useRef, useState, type ReactNode } from 'react';
import { audio } from '../game/audio';
import { clamp } from '../game/config';
import { Icon } from './icons';

export const fmtInt = (n: number) => Math.round(n).toLocaleString('en-US');

export function fmtTime(totalSec: number): string {
  const s = Math.max(0, Math.round(totalSec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${String(sec).padStart(2, '0')}s`;
  return `${sec}s`;
}

export function fmtMs(ms: number | null | undefined): string {
  if (ms === null || ms === undefined) return '—';
  return `${Math.round(ms)} ms`;
}

export function hexColor(n: number): string {
  return `#${n.toString(16).padStart(6, '0')}`;
}

export function fmtDate(ts: number): string {
  try {
    return new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  } catch {
    return '—';
  }
}

export function useCountUp(target: number, duration = 1100, delay = 120): number {
  const [val, setVal] = useState(0);
  useEffect(() => {
    let raf = 0;
    const start = performance.now() + delay;
    const tick = (now: number) => {
      const t = clamp((now - start) / duration, 0, 1);
      const e = 1 - Math.pow(1 - t, 3);
      setVal(target * e);
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration, delay]);
  return val;
}

/** Smoothly animates a CSS value toward target once mounted. */
export function useMounted(delay = 60): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => setOn(true), delay);
    return () => window.clearTimeout(id);
  }, [delay]);
  return on;
}

export const sfx = {
  hover: () => audio.uiHover(),
  click: () => audio.uiClick(),
  back: () => audio.uiBack(),
  toggle: (on: boolean) => audio.uiToggle(on),
};

/* ------------------------- Buttons ------------------------- */

interface BtnProps {
  children: ReactNode;
  onClick?: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  icon?: string;
  iconRight?: string;
  disabled?: boolean;
  className?: string;
  title?: string;
  silent?: boolean;
  type?: 'button';
}

export function Btn({ children, onClick, variant = 'secondary', size = 'md', icon, iconRight, disabled, className = '', title, silent, type = 'button' }: BtnProps) {
  return (
    <button
      type={type}
      title={title}
      disabled={disabled}
      className={`btn btn-${variant} btn-${size} ${className}`}
      onMouseEnter={() => !disabled && !silent && sfx.hover()}
      onClick={() => {
        if (disabled) return;
        if (!silent) sfx.click();
        onClick?.();
      }}
    >
      {icon && <Icon name={icon} size={size === 'lg' ? 19 : 16} />}
      <span>{children}</span>
      {iconRight && <Icon name={iconRight} size={size === 'lg' ? 19 : 16} />}
    </button>
  );
}

/* ------------------------- Form controls ------------------------- */

export function Slider({
  label,
  value,
  min,
  max,
  step,
  onChange,
  format,
  hint,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  format?: (v: number) => string;
  hint?: string;
}) {
  const pct = clamp(((value - min) / (max - min)) * 100, 0, 100);
  return (
    <label className="ctl">
      <div className="ctl-head">
        <span className="ctl-label">{label}</span>
        <span className="ctl-value">{format ? format(value) : value}</span>
      </div>
      <input
        className="range"
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        style={{ ['--pct' as string]: `${pct}%` }}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      {hint && <span className="ctl-hint">{hint}</span>}
    </label>
  );
}

export function Toggle({ label, description, checked, onChange }: { label: string; description?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="ctl toggle-row">
      <div className="toggle-text">
        <span className="ctl-label">{label}</span>
        {description && <span className="ctl-hint">{description}</span>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        className={`switch ${checked ? 'on' : ''}`}
        onClick={() => {
          sfx.toggle(!checked);
          onChange(!checked);
        }}
      >
        <span className="switch-knob" />
      </button>
    </div>
  );
}

export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  hint,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  hint?: string;
}) {
  return (
    <div className="ctl">
      <div className="ctl-head">
        <span className="ctl-label">{label}</span>
      </div>
      <div className="seg" role="group" aria-label={label}>
        {options.map((o) => {
          const on = o.value === value;
          return (
            <button
              key={o.value}
              type="button"
              className={`seg-btn ${on ? 'active' : ''}`}
              aria-pressed={on}
              onClick={() => {
                if (on) return;
                sfx.click();
                onChange(o.value);
              }}
            >
              {o.label}
            </button>
          );
        })}
      </div>
      {hint && <span className="ctl-hint">{hint}</span>}
    </div>
  );
}

export function ScreenHeader({ eyebrow, title, sub, right }: { eyebrow: string; title: string; sub?: string; right?: ReactNode }) {
  return (
    <header className="screen-header">
      <div>
        <div className="eyebrow">{eyebrow}</div>
        <h1 className="screen-title">{title}</h1>
        {sub && <p className="screen-sub">{sub}</p>}
      </div>
      {right && <div className="screen-header-right">{right}</div>}
    </header>
  );
}

export function Bar({ value, color, className = '' }: { value: number; color?: string; className?: string }) {
  const on = useMounted(80);
  return (
    <div className={`bar ${className}`}>
      <div className="bar-fill" style={{ width: `${on ? clamp(value, 0, 100) : 0}%`, background: color }} />
    </div>
  );
}

export function EmptyState({ icon = 'info', text }: { icon?: string; text: string }) {
  return (
    <div className="empty-state">
      <Icon name={icon} size={18} />
      <span>{text}</span>
    </div>
  );
}

/** Hook: callback ref stable + returns latest value ref helper */
export function useLatest<T>(value: T) {
  const ref = useRef(value);
  ref.current = value;
  return ref;
}
