import type { CSSProperties } from 'react';

const PATHS: Record<string, JSX.Element> = {
  grid: (
    <>
      <rect x="4" y="4" width="6.2" height="6.2" rx="1.2" />
      <rect x="13.8" y="4" width="6.2" height="6.2" rx="1.2" />
      <rect x="4" y="13.8" width="6.2" height="6.2" rx="1.2" />
      <rect x="13.8" y="13.8" width="6.2" height="6.2" rx="1.2" />
    </>
  ),
  precision: (
    <>
      <circle cx="12" cy="12" r="7" />
      <circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" />
      <path d="M12 2.5V5M12 19v2.5M2.5 12H5M19 12h2.5" />
    </>
  ),
  tracking: (
    <>
      <circle cx="8" cy="16" r="3.2" />
      <path d="M3.5 18.5C5 11 10.5 6.5 19 6" />
      <path d="M15.5 3.5 19 6l-2.5 3.5" />
      <circle cx="17.5" cy="12.5" r="1" fill="currentColor" stroke="none" />
    </>
  ),
  reaction: <path d="M13 2.5 5 13.5h5.5L9.5 21.5 19 10h-5.6L13 2.5z" fill="none" />,
  flick: (
    <>
      <path d="M5.5 18.5 18.5 5.5" />
      <path d="M11.5 5.5h7v7" />
      <circle cx="5.5" cy="18.5" r="1.5" fill="currentColor" stroke="none" />
    </>
  ),
  bot: (
    <>
      <rect x="4.5" y="8.5" width="15" height="10.5" rx="3" />
      <path d="M12 4.5v4M10 3h4" />
      <circle cx="9.3" cy="13.5" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="14.7" cy="13.5" r="1.2" fill="currentColor" stroke="none" />
      <path d="M9.5 16.6h5M2.5 12.5v3M21.5 12.5v3" />
    </>
  ),
  play: <path d="M8 5.2 19 12 8 18.8V5.2z" fill="currentColor" stroke="none" />,
  arrowLeft: <path d="M19 12H5M11 6l-6 6 6 6" />,
  arrowRight: <path d="M5 12h14M13 6l6 6-6 6" />,
  lock: (
    <>
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </>
  ),
  unlock: (
    <>
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 7.5-2" />
    </>
  ),
  check: <path d="M5 12.6l4.4 4.4L19 7.4" />,
  trophy: (
    <>
      <path d="M7.5 4h9v5.2a4.5 4.5 0 0 1-9 0V4z" />
      <path d="M7.5 5.8H4.2v1.4a3 3 0 0 0 3.3 3M16.5 5.8h3.3v1.4a3 3 0 0 1-3.3 3" />
      <path d="M12 13.7V18M8 20.5h8" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 7.4V12l3.2 2" />
    </>
  ),
  sliders: (
    <>
      <path d="M4 7h8M17 7h3M4 17h3M12 17h8" />
      <circle cx="14.5" cy="7" r="2.2" />
      <circle cx="9.5" cy="17" r="2.2" />
    </>
  ),
  chart: (
    <>
      <path d="M4 20V10M10 20V4M16 20v-7M21 20H3" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4.5 20.5c0-4 3.6-6 7.5-6s7.5 2 7.5 6" />
    </>
  ),
  volume: (
    <>
      <path d="M4 10v4h3.6l4.9 3.8V6.2L7.6 10H4z" />
      <path d="M15.5 9a4.4 4.4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" />
    </>
  ),
  mouse: (
    <>
      <rect x="7.5" y="3" width="9" height="18" rx="4.5" />
      <path d="M12 7v3.5" />
    </>
  ),
  target: (
    <>
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="12" cy="12" r="1" fill="currentColor" stroke="none" />
    </>
  ),
  close: <path d="M6 6l12 12M18 6 6 18" />,
  refresh: (
    <>
      <path d="M4.5 12a7.5 7.5 0 0 1 12.8-5.3L19.5 8.5M19.5 4v4.5H15" />
      <path d="M19.5 12a7.5 7.5 0 0 1-12.8 5.3L4.5 15.5M4.5 20v-4.5H9" />
    </>
  ),
  home: <path d="M4 11.2 12 4l8 7.2M6.2 9.8V20h11.6V9.8" />,
  flame: <path d="M12 2.5c.8 3.8 4.8 5.2 4.8 9.8a4.8 4.8 0 0 1-9.6 0c0-1.9.9-3 2-3.9 0 1.8.9 2.8 1.9 2.8 0-2.8 0-5.6.9-8.7z" />,
  cpu: (
    <>
      <rect x="7" y="7" width="10" height="10" rx="2" />
      <rect x="10.2" y="10.2" width="3.6" height="3.6" rx="0.6" />
      <path d="M9.5 3.5V7M14.5 3.5V7M9.5 17v3.5M14.5 17v3.5M3.5 9.5H7M3.5 14.5H7M17 9.5h3.5M17 14.5h3.5" />
    </>
  ),
  star: <path d="m12 3.2 2.6 5.6 6 .7-4.5 4.1 1.2 6-5.3-3-5.3 3 1.2-6L3.4 9.5l6-.7L12 3.2z" />,
  info: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 11v5.5M12 7.6v.4" />
    </>
  ),
  spark: <path d="M12 2.8 14 10l7.2 2-7.2 2-2 7.2-2-7.2L2.8 12 10 10l2-7.2z" />,
  shield: <path d="M12 3 19 6v5.5c0 4.4-3 7.6-7 9.5-4-1.9-7-5.1-7-9.5V6l7-3z" />,
  crown: <path d="M4 17.5 3 7l5.2 4L12 4l3.8 7L21 7l-1 10.5H4z" />,
  pause: (
    <>
      <rect x="6.5" y="5" width="3.8" height="14" rx="1.1" fill="currentColor" stroke="none" />
      <rect x="13.7" y="5" width="3.8" height="14" rx="1.1" fill="currentColor" stroke="none" />
    </>
  ),
  ads: (
    <>
      <circle cx="12" cy="12" r="7" />
      <circle cx="12" cy="12" r="2" />
      <path d="M12 2.8v3.4M12 17.8v3.4M2.8 12h3.4M17.8 12h3.4" />
    </>
  ),
  jump: <path d="M6 14.5 12 8l6 6.5M12 8v11" />,
  reload: (
    <>
      <path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3" />
      <path d="M19.5 4v4.5H15" />
    </>
  ),
  swap: <path d="M4 8h14M15 4.5 18.5 8 15 11.5M20 16H6M9 12.5 5.5 16 9 19.5" />,
  fire: (
    <>
      <circle cx="12" cy="12" r="6.4" />
      <path d="M12 1.8v4M12 18.2v4M1.8 12h4M18.2 12h4" />
      <circle cx="12" cy="12" r="1.7" fill="currentColor" stroke="none" />
    </>
  ),
  touch: <path d="M9 11.5V5.8a1.8 1.8 0 0 1 3.6 0v4.9l4.6 1.2a2 2 0 0 1 1.4 2.3l-.8 4.2a2.6 2.6 0 0 1-2.5 2.1h-4.2a2.6 2.6 0 0 1-2-.9l-3.7-4.7a1.7 1.7 0 0 1 2.6-2.2L9 14.1" />,
  phone: (
    <>
      <rect x="7" y="2.5" width="10" height="19" rx="2.4" />
      <path d="M10.8 18.6h2.4" />
    </>
  ),
  tablet: (
    <>
      <rect x="4.5" y="3" width="15" height="18" rx="2.4" />
      <path d="M10.8 18h2.4" />
    </>
  ),
  monitor: (
    <>
      <rect x="3" y="4.5" width="18" height="12" rx="2" />
      <path d="M8.5 20h7M12 16.5V20" />
    </>
  ),
  crouch: <path d="M12 3.5v9.5M8 9.5l4 4 4-4M4.5 20h15" />,
  slide: (
    <>
      <path d="M3 7.5h9M2 12h10M4.5 16.5h8" />
      <path d="M14 12h6M17.8 8.6 20.8 12l-3 3.4" />
    </>
  ),
  rotate: (
    <>
      <rect x="9" y="8" width="6" height="10" rx="1.4" />
      <path d="M5.5 7.5A8 8 0 0 1 19 9.5M19.5 4.5v5h-5M18.5 16.5A8 8 0 0 1 5 14.5M4.5 19.5v-5h5" />
    </>
  ),
  install: <path d="M12 3.5v10M8 10l4 4 4-4M4.5 17v3.5h15V17" />,
  vibrate: (
    <>
      <rect x="8" y="4.5" width="8" height="15" rx="2" />
      <path d="M4.5 9v6M2 10.5v3M19.5 9v6M22 10.5v3" />
    </>
  ),
  layout: (
    <>
      <rect x="3.5" y="4" width="17" height="16" rx="2" />
      <circle cx="8" cy="15" r="2" />
      <circle cx="16" cy="9" r="2" />
      <circle cx="16" cy="15" r="1.2" />
    </>
  ),
  keyboard: (
    <>
      <rect x="2.5" y="6.5" width="19" height="11" rx="2" />
      <path d="M6 10h.5M9.5 10h.5M13 10h.5M16.5 10h.5M6 13.5h.5M9.5 13.5h.5M13 13.5h.5M16.5 13.5h.5M8 16h8" />
    </>
  ),
  download: <path d="M12 3.5v12M7.5 11l4.5 4.5 4.5-4.5M4.5 20h15" />,
  upload: <path d="M12 16V4M7.5 8.5 12 4l4.5 4.5M4.5 20h15" />,
  copy: (
    <>
      <rect x="8.5" y="8.5" width="11" height="12" rx="2" />
      <path d="M15.5 8.5V6a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h2" />
    </>
  ),
  hunter: (
    <>
      <path d="M6.5 11.2a5.5 5.5 0 0 1 11 0v3L15.7 16v3H8.3v-3l-1.8-1.8z" />
      <path d="M9.1 11.6h2M12.9 11.6h2" />
      <path d="M10.2 15.4h3.6M10.5 19v-1.9M13.5 19v-1.9" />
    </>
  ),
  duel: (
    <>
      <path d="M14.5 17.5 3 6V3h3l11.5 11.5" />
      <path d="M13 19l6-6M16 16l4 4M19 21l2-2M14.5 6.5 18 3h3v3l-3.5 3.5" />
      <path d="M5 14l4 4M7 17l-3 3M3 19l2 2" />
    </>
  ),
};

const FILLED: Record<string, boolean> = { play: true };

export function Icon({ name, size = 20, className, style, strokeWidth = 1.7 }: { name: keyof typeof PATHS | string; size?: number; className?: string; style?: CSSProperties; strokeWidth?: number }) {
  const p = PATHS[name] ?? PATHS.info;
  return (
    <svg
      className={className}
      style={style}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={FILLED[name] ? 'none' : 'currentColor'}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {p}
    </svg>
  );
}

export function ModeIcon({ mode, size = 22, className }: { mode: string; size?: number; className?: string }) {
  const map: Record<string, string> = { volley: 'grid', precision: 'precision', tracking: 'tracking', reaction: 'reaction', flick: 'flick', arena: 'bot', gauntlet: 'hunter', duel: 'duel' };
  return <Icon name={map[mode] ?? 'target'} size={size} className={className} />;
}

/** VECTOR mark: a two-tone geometric V with a signal accent. */
export function LogoMark({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <rect x="1" y="1" width="46" height="46" rx="13" fill="#0b1322" stroke="rgba(140, 180, 255, 0.22)" />
      <path d="M10 11h8.4L24 28.6V38h-2.9L10 11z" fill="#eef4ff" />
      <path d="M24 28.6 30.4 11h8.4L26.9 38H24V28.6z" fill="#4da3ff" />
      <rect x="35.8" y="5.6" width="4.4" height="4.4" rx="0.9" fill="#c8ff3a" />
    </svg>
  );
}
