import { levelInfo, rankForLevel, resolveDifficulty, MODES, WEAPONS, WEAPON_CLASSES, isFixedLoadout, weaponForMode } from '../game/config';
import { formatKey } from '../game/keybinds';
import type { Profile } from '../game/types';
import { Icon, LogoMark } from './icons';
import { sfx } from './shared';

export type MenuScreen = 'menu' | 'modes' | 'loadout' | 'difficulty' | 'stats' | 'settings';

const NAV: { id: MenuScreen; label: string; icon: string }[] = [
  { id: 'menu', label: 'Play', icon: 'play' },
  { id: 'modes', label: 'Training Modes', icon: 'grid' },
  { id: 'loadout', label: 'Weapon Loadout', icon: 'target' },
  { id: 'difficulty', label: 'Difficulty', icon: 'flame' },
  { id: 'stats', label: 'Statistics', icon: 'chart' },
  { id: 'settings', label: 'Settings', icon: 'sliders' },
];

export function Sidebar({ profile, screen, onNavigate, touch = false }: { profile: Profile; screen: MenuScreen; onNavigate: (s: MenuScreen) => void; touch?: boolean }) {
  const li = levelInfo(profile.xp);
  const pct = Math.min(100, (li.into / li.need) * 100);
  return (
    <aside className="sidebar">
      <div className="brand">
        <LogoMark size={34} />
        <div>
          <div className="brand-name">VECTOR</div>
          <div className="brand-tag">REFLEX TRAINING</div>
        </div>
      </div>

      <nav className="nav" aria-label="Main menu">
        {NAV.map((item, i) => (
          <button
            key={item.id}
            className={`nav-item ${screen === item.id ? 'active' : ''} ${item.id === 'menu' ? 'nav-primary' : ''}`}
            onMouseEnter={() => sfx.hover()}
            onClick={() => {
              if (screen === item.id) return;
              if (item.id === 'menu') sfx.back();
              else sfx.click();
              onNavigate(item.id);
            }}
          >
            <span className="nav-idx">0{i + 1}</span>
            <span className="nav-icon">
              <Icon name={item.icon} size={17} />
            </span>
            <span className="nav-label">{item.label}</span>
            <span className="nav-arrow">
              <Icon name="arrowRight" size={15} />
            </span>
          </button>
        ))}
      </nav>

      <button
        className="player-card"
        onMouseEnter={() => sfx.hover()}
        onClick={() => {
          sfx.click();
          onNavigate('stats');
        }}
        title="Open statistics"
      >
        <div className="player-lv">
          <span className="player-lv-num">{li.level}</span>
          <span className="player-lv-cap">LEVEL</span>
        </div>
        <div className="player-info">
          <div className="player-rank">{rankForLevel(li.level)}</div>
          <div className="player-xpbar">
            <div className="player-xpfill" style={{ width: `${pct}%` }} />
          </div>
          <div className="player-xptext">
            {li.into.toLocaleString('en-US')} / {li.need.toLocaleString('en-US')} XP
          </div>
        </div>
      </button>
    </aside>
  );
}

export function HomeOverlay({ profile, onStart, touch = false }: { profile: Profile; onStart: () => void; touch?: boolean }) {
  const mode = MODES[profile.selected.mode];
  const fixed = isFixedLoadout(profile.selected.mode);
  const weapon = WEAPONS[weaponForMode(profile.selected.mode, profile.selected.weapon)];
  const diff = resolveDifficulty(profile.selected.difficulty, profile.selected.custom, profile.selected.mode);
  const best = profile.records.modes[profile.selected.mode];
  const kb = profile.settings.keybinds;
  return (
    <div className="home-overlay">
      <div className="home-top">
        <span className="home-chip">
          <span className="status-dot" /> SYSTEM READY
        </span>
        {best && (
          <span className="home-chip home-best">
            <Icon name="trophy" size={14} /> BEST {mode.name.toUpperCase()} · {best.score.toLocaleString('en-US')}
          </span>
        )}
      </div>

      <div className="deploy-card">
        <div className="deploy-head">
          <span className="eyebrow">DEPLOYMENT READY</span>
          <span className="deploy-dur">{diff.duration}s</span>
        </div>
        <div className="deploy-mode">
          <span className="deploy-mode-icon" style={{ color: mode.accent }}>
            <Icon name={mode.id === 'volley' ? 'grid' : mode.id === 'precision' ? 'precision' : mode.id === 'tracking' ? 'tracking' : mode.id === 'reaction' ? 'reaction' : mode.id === 'flick' ? 'flick' : 'bot'} size={26} />
          </span>
          <div>
            <h2>{mode.name}</h2>
            <p>{mode.tagline}</p>
          </div>
        </div>
        <div className="deploy-meta">
          <div>
            <span>{fixed ? 'LOADOUT' : 'WEAPON'}</span>
            <strong>{weapon.name}</strong>
            <em>{fixed ? 'Unlimited ammo' : `${WEAPON_CLASSES[weapon.class].short} · ${weapon.role}`}</em>
          </div>
          <div>
            <span>DIFFICULTY</span>
            <strong>{diff.name}</strong>
            <em>Score ×{diff.scoreMult.toFixed(2)}</em>
          </div>
          <div>
            <span>PERSONAL BEST</span>
            <strong>{best ? best.score.toLocaleString('en-US') : '—'}</strong>
            <em>{best ? `${(best.accuracy * 100).toFixed(1)}% accuracy` : 'No record yet'}</em>
          </div>
        </div>
        <button className="btn btn-primary btn-lg deploy-btn" onClick={onStart} onMouseEnter={() => sfx.hover()}>
          <Icon name="play" size={18} />
          <span>START SESSION</span>
          <span className="deploy-btn-key">{touch ? 'TAP TO START' : 'ENTER ARENA'}</span>
        </button>
        {touch ? (
          <div className="deploy-hint">
            <span>
              <kbd>Stick</kbd> move
            </span>
            <span className="dot-sep">·</span>
            <span>
              <kbd>Drag</kbd> to aim
            </span>
            <span className="dot-sep">·</span>
            <span>
              <kbd>Buttons</kbd> fire, aim, jump, crouch, slide
            </span>
          </div>
        ) : (
          <div className="deploy-hint">
            <span>
              <kbd>Click</kbd> captures the mouse
            </span>
            <span className="dot-sep">·</span>
            <span>
              <kbd>ESC</kbd> pauses
            </span>
            <span className="dot-sep">·</span>
            <span>
              <kbd>
                {formatKey(kb.slot1)}–{formatKey(kb.slot4)}
              </kbd>{' '}
              class guns
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
