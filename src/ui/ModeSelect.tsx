import { MODES, MODE_ORDER, WEAPONS, isFixedLoadout, resolveDifficulty, weaponForMode } from '../game/config';
import type { ModeId, Profile } from '../game/types';
import { Icon, ModeIcon } from './icons';
import { sfx } from './shared';

export function ModeSelect({ profile, onSelectMode, onStart }: { profile: Profile; onSelectMode: (m: ModeId) => void; onStart: () => void }) {
  const selected = profile.selected.mode;
  const mode = MODES[selected];
  const fixed = isFixedLoadout(selected);
  const weapon = WEAPONS[weaponForMode(selected, profile.selected.weapon)];
  const diff = resolveDifficulty(profile.selected.difficulty, profile.selected.custom, selected);

  return (
    <div className="page-inner modes-page">
      <header className="screen-header">
        <div>
          <div className="eyebrow">TRAINING MODES</div>
          <h1 className="screen-title">Pick your drill</h1>
          <p className="screen-sub">Eight routines: pure aim drills, Arena combat, and two wave modes against hunting bots. Every run tracks accuracy, headshots, combo and speed.</p>
        </div>
        <div className="mode-summary-chip">
          <span>{fixed ? 'FIXED LOADOUT' : 'LOADOUT'}</span>
          <strong>
            {weapon.name} · {diff.name}
          </strong>
        </div>
      </header>

      <div className="mode-grid">
        {MODE_ORDER.map((id, i) => {
          const m = MODES[id];
          const rec = profile.records.modes[id];
          const isSel = id === selected;
          return (
            <button
              key={id}
              className={`mode-card ${isSel ? 'selected' : ''}`}
              style={{ ['--mode-accent' as string]: m.accent }}
              onMouseEnter={() => sfx.hover()}
              onClick={() => {
                sfx.click();
                onSelectMode(id);
              }}
              onDoubleClick={onStart}
            >
              <div className="mode-card-top">
                <span className="mode-card-idx">0{i + 1}</span>
                <span className="mode-card-dur">
                  <Icon name="clock" size={13} /> {m.duration}s
                </span>
              </div>
              <div className="mode-card-icon">
                <ModeIcon mode={id} size={26} />
              </div>
              <div className="mode-card-name">{m.name}</div>
              <div className="mode-card-tag">{m.tagline}</div>
              <div className="mode-card-foot">
                <span className="mode-card-best">
                  {rec ? (
                    <>
                      <Icon name="trophy" size={12} /> {rec.score.toLocaleString('en-US')}
                    </>
                  ) : (
                    'NO RECORD'
                  )}
                </span>
                <span className="mode-card-check">{isSel && <Icon name="check" size={15} />}</span>
              </div>
            </button>
          );
        })}
      </div>

      <div className="mode-detail">
        <div className="mode-detail-info">
          <div className="eyebrow" style={{ color: mode.accent }}>
            SELECTED · {mode.name.toUpperCase()}
          </div>
          <p className="mode-detail-desc">{mode.description}</p>
          <div className="mode-tips">
            {mode.tips.map((t) => (
              <span key={t} className="mode-tip">
                <Icon name="check" size={12} /> {t}
              </span>
            ))}
          </div>
        </div>
        <div className="mode-detail-action">
          <div className="mode-detail-config">
            <span>{diff.name}</span>
            <span className="sep">/</span>
            <span>{weapon.name}{fixed ? ' ∞' : ''}</span>
            <span className="sep">/</span>
            <span>{diff.duration}s</span>
          </div>
          <button className="btn btn-primary btn-lg" onMouseEnter={() => sfx.hover()} onClick={onStart}>
            <span>START SESSION</span>
            <Icon name="arrowRight" size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}
