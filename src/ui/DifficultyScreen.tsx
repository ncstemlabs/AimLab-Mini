import {
  CUSTOM_LIMITS,
  DEFAULT_CUSTOM,
  DIFFICULTIES,
  DIFFICULTY_ORDER,
  MODES,
  resolveDifficulty,
} from '../game/config';
import type { CustomDifficulty, DifficultyId, Profile } from '../game/types';
import { Icon } from './icons';
import { Slider, sfx } from './shared';

export function DifficultyScreen({ profile, updateProfile }: { profile: Profile; updateProfile: (fn: (p: Profile) => Profile) => void }) {
  const selected = profile.selected.difficulty;
  const mode = profile.selected.mode;
  const custom = profile.selected.custom;
  const resolved = resolveDifficulty(selected, custom, mode);

  const select = (id: DifficultyId) => {
    sfx.click();
    updateProfile((p) => ({ ...p, selected: { ...p.selected, difficulty: id } }));
  };

  const setCustom = (patch: Partial<CustomDifficulty>) => {
    updateProfile((p) => ({ ...p, selected: { ...p.selected, custom: { ...p.selected.custom, ...patch } } }));
  };

  return (
    <div className="page-inner diff-page">
      <header className="screen-header">
        <div>
          <div className="eyebrow">DIFFICULTY</div>
          <h1 className="screen-title">Set the pressure</h1>
          <p className="screen-sub">Higher difficulty shrinks targets, speeds up movement, tightens spawns and sharpens bots. Score and XP multipliers rise with it.</p>
        </div>
        <div className="mode-summary-chip">
          <span>ACTIVE PROFILE</span>
          <strong>
            {resolved.name} · Score ×{resolved.scoreMult.toFixed(2)} · XP ×{resolved.xpMult.toFixed(2)}
          </strong>
        </div>
      </header>

      <div className="diff-grid">
        {DIFFICULTY_ORDER.map((id, i) => {
          const d = DIFFICULTIES[id];
          const sel = selected === id;
          return (
            <button
              key={id}
              className={`diff-card ${sel ? 'selected' : ''} ${id === 'demon' ? 'diff-demon' : ''}`}
              onMouseEnter={() => sfx.hover()}
              onClick={() => select(id)}
            >
              <div className="diff-card-top">
                <span className="diff-card-idx">0{i + 1}</span>
                {id === 'demon' && (
                  <span className="diff-demon-tag">
                    <Icon name="flame" size={12} /> BRUTAL
                  </span>
                )}
              </div>
              <div className="diff-card-name">{d.name}</div>
              <div className="diff-card-tag">{d.tagline}</div>
              <div className="diff-card-rows">
                <div>
                  <span>TARGET SIZE</span>
                  <strong>{Math.round(d.sizeMult * 100)}%</strong>
                </div>
                <div>
                  <span>SPEED</span>
                  <strong>×{d.speedMult.toFixed(2)}</strong>
                </div>
                <div>
                  <span>SPAWN RATE</span>
                  <strong>×{d.spawnRateMult.toFixed(2)}</strong>
                </div>
                <div>
                  <span>TARGETS</span>
                  <strong>{d.count}</strong>
                </div>
              </div>
              <div className="diff-card-foot">
                <span>
                  SCORE <b>×{d.scoreMult.toFixed(2)}</b>
                </span>
                <span>
                  XP <b>×{d.xpMult.toFixed(2)}</b>
                </span>
                {sel && (
                  <span className="diff-check">
                    <Icon name="check" size={14} />
                  </span>
                )}
              </div>
            </button>
          );
        })}

        <button className={`diff-card diff-custom ${selected === 'custom' ? 'selected' : ''}`} onMouseEnter={() => sfx.hover()} onClick={() => select('custom')}>
          <div className="diff-card-top">
            <span className="diff-card-idx">06</span>
            <span className="diff-demon-tag diff-custom-tag">
              <Icon name="sliders" size={12} /> YOUR RULES
            </span>
          </div>
          <div className="diff-card-name">Custom</div>
          <div className="diff-card-tag">Tune size, speed, spawn rate, target count, session length and bot skill.</div>
          <div className="diff-card-rows">
            <div>
              <span>TARGET SIZE</span>
              <strong>{Math.round(custom.size * 100)}%</strong>
            </div>
            <div>
              <span>SPEED</span>
              <strong>×{custom.speed.toFixed(2)}</strong>
            </div>
            <div>
              <span>SESSION</span>
              <strong>{custom.duration}s</strong>
            </div>
            <div>
              <span>TARGETS</span>
              <strong>{custom.count}</strong>
            </div>
          </div>
          <div className="diff-card-foot">
            <span>
              SCORE <b>×{resolveDifficulty('custom', custom, mode).scoreMult.toFixed(2)}</b>
            </span>
            <span>
              XP <b>×{resolveDifficulty('custom', custom, mode).xpMult.toFixed(2)}</b>
            </span>
            {selected === 'custom' && (
              <span className="diff-check">
                <Icon name="check" size={14} />
              </span>
            )}
          </div>
        </button>
      </div>

      {selected === 'custom' ? (
        <div className="diff-detail custom-panel">
          <div className="custom-head">
            <div>
              <div className="eyebrow">CUSTOM DIFFICULTY</div>
              <h3>Build your own protocol</h3>
            </div>
            <button
              className="btn btn-ghost btn-sm"
              onMouseEnter={() => sfx.hover()}
              onClick={() => {
                sfx.back();
                setCustom({ ...DEFAULT_CUSTOM });
              }}
            >
              <Icon name="refresh" size={14} /> <span>RESET TO DEFAULT</span>
            </button>
          </div>
          <div className="custom-grid">
            <Slider
              label="Target size"
              value={custom.size}
              min={CUSTOM_LIMITS.size.min}
              max={CUSTOM_LIMITS.size.max}
              step={CUSTOM_LIMITS.size.step}
              onChange={(v) => setCustom({ size: v })}
              format={(v) => `${Math.round(v * 100)}%`}
              hint="Scales every target orb, diamond and tracking sphere."
            />
            <Slider
              label="Target speed"
              value={custom.speed}
              min={CUSTOM_LIMITS.speed.min}
              max={CUSTOM_LIMITS.speed.max}
              step={CUSTOM_LIMITS.speed.step}
              onChange={(v) => setCustom({ speed: v })}
              format={(v) => `×${v.toFixed(2)}`}
              hint="Tracking movement speed and bot movement speed."
            />
            <Slider
              label="Spawn rate"
              value={custom.spawnRate}
              min={CUSTOM_LIMITS.spawnRate.min}
              max={CUSTOM_LIMITS.spawnRate.max}
              step={CUSTOM_LIMITS.spawnRate.step}
              onChange={(v) => setCustom({ spawnRate: v })}
              format={(v) => `×${v.toFixed(2)}`}
              hint="Reaction delays, target lifetimes and pattern switching."
            />
            <Slider
              label="Target count"
              value={custom.count}
              min={CUSTOM_LIMITS.count.min}
              max={CUSTOM_LIMITS.count.max}
              step={CUSTOM_LIMITS.count.step}
              onChange={(v) => setCustom({ count: Math.round(v) })}
              format={(v) => `${Math.round(v)}`}
              hint="Gridshot/Precision targets and Bot Arena headcount."
            />
            <Slider
              label="Session duration"
              value={custom.duration}
              min={CUSTOM_LIMITS.duration.min}
              max={CUSTOM_LIMITS.duration.max}
              step={CUSTOM_LIMITS.duration.step}
              onChange={(v) => setCustom({ duration: Math.round(v) })}
              format={(v) => `${Math.round(v)}s`}
              hint="Applies to every mode when Custom is active."
            />
            <Slider
              label="Bot combat difficulty"
              value={custom.botDifficulty}
              min={CUSTOM_LIMITS.botDifficulty.min}
              max={CUSTOM_LIMITS.botDifficulty.max}
              step={CUSTOM_LIMITS.botDifficulty.step}
              onChange={(v) => setCustom({ botDifficulty: v })}
              format={(v) => v.toFixed(2)}
              hint="Bot health, regeneration, movement, shot accuracy and fire rate."
            />
          </div>
          <div className="custom-summary">
            <span>
              TARGET SIZE <b>{Math.round(resolved.sizeMult * 100)}%</b>
            </span>
            <span>
              CORE HEAD ZONE <b>{Math.round(resolved.coreRatio * 100)}%</b>
            </span>
            <span>
              SPEED <b>×{resolved.speedMult.toFixed(2)}</b>
            </span>
            <span>
              SPAWN <b>×{resolved.spawnRateMult.toFixed(2)}</b>
            </span>
            <span>
              SCORE MULTIPLIER <b>×{resolved.scoreMult.toFixed(2)}</b>
            </span>
            <span>
              XP MULTIPLIER <b>×{resolved.xpMult.toFixed(2)}</b>
            </span>
          </div>
        </div>
      ) : (
        <div className="diff-detail">
          <div className="diff-detail-left">
            <div className="eyebrow">PRESET · {resolved.name.toUpperCase()}</div>
            <h3>{DIFFICULTIES[selected].tagline}</h3>
            <div className="diff-bars">
              {[
                { label: 'Target size', value: resolved.sizeMult, max: 1.3, display: `${Math.round(resolved.sizeMult * 100)}%` },
                { label: 'Target speed', value: resolved.speedMult, max: 2.05, display: `×${resolved.speedMult.toFixed(2)}` },
                { label: 'Spawn rate', value: resolved.spawnRateMult, max: 1.75, display: `×${resolved.spawnRateMult.toFixed(2)}` },
                { label: 'Bot difficulty', value: resolved.botDifficulty, max: 2.5, display: resolved.botDifficulty.toFixed(2) },
              ].map((row) => (
                <div key={row.label} className="diff-bar-row">
                  <span className="diff-bar-label">{row.label}</span>
                  <div className="diff-bar">
                    <div className="diff-bar-fill" style={{ width: `${(row.value / row.max) * 100}%` }} />
                  </div>
                  <span className="diff-bar-num">{row.display}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="diff-detail-right">
            <div className="diff-facts">
              <div>
                <span>TARGET COUNT</span>
                <strong>{resolved.count}</strong>
              </div>
              <div>
                <span>HEAD ZONE</span>
                <strong>{Math.round(resolved.coreRatio * 100)}%</strong>
              </div>
              <div>
                <span>SESSION</span>
                <strong>{resolved.duration}s</strong>
              </div>
              <div>
                <span>MODE</span>
                <strong>{MODES[mode].name}</strong>
              </div>
            </div>
            <div className="diff-mult-row">
              <div>
                <span>SCORE MULTIPLIER</span>
                <strong>×{resolved.scoreMult.toFixed(2)}</strong>
              </div>
              <div>
                <span>XP MULTIPLIER</span>
                <strong>×{resolved.xpMult.toFixed(2)}</strong>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
