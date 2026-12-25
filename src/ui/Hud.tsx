import { MODES, WEAPONS, WEAPON_ORDER } from '../game/config';
import type { HudState } from '../game/types';
import { fmtInt, fmtMs } from './shared';

export function Hud({ hud }: { hud: HudState | null }) {
  if (!hud) return null;
  const mode = MODES[hud.mode];
  const weapon = WEAPONS[hud.weapon];
  const timeLeft = Math.max(0, hud.timeLeft);
  const timePct = hud.duration > 0 ? (timeLeft / hud.duration) * 100 : 0;
  const lowTime = hud.phase === 'playing' && timeLeft <= 10.5;
  const lowAmmo = hud.ammo <= Math.max(1, Math.ceil(hud.magSize * 0.2));
  const showCombo = hud.combo >= 2;

  return (
    <div className={`hud ${lowTime ? 'hud-lowtime' : ''}`}>
      {lowTime && <div className="hud-vignette" />}

      <div className="hud-top">
        <div className="hud-mode">
          <span className="hud-mode-dot" style={{ background: mode.accent, boxShadow: `0 0 12px ${mode.accent}` }} />
          <div>
            <div className="hud-mode-name">{mode.name}</div>
            <div className="hud-diff">
              {hud.difficultyName}
              {hud.custom && hud.difficultyName !== 'Custom' ? ' · CUSTOM' : ''}
            </div>
          </div>
        </div>

        <div className="hud-timer">
          <div className="hud-time">{Math.ceil(timeLeft)}</div>
          <div className="hud-timebar">
            <div className="hud-timebar-fill" style={{ width: `${timePct}%` }} />
          </div>
        </div>

        <div className="hud-score">
          <div className="hud-score-val">{fmtInt(hud.score)}</div>
          <div className="hud-score-label">SCORE</div>
          {showCombo && (
            <div className="hud-combo" key={hud.combo}>
              <span>COMBO</span>
              <b>×{hud.combo}</b>
              <em>{hud.comboMult.toFixed(2)}×</em>
            </div>
          )}
        </div>
      </div>

      {hud.mode === 'reaction' && (
        <div className="hud-reactive">
          <div className="hud-reactive-item">
            <span>LAST</span>
            <b>{fmtMs(hud.reactionLast)}</b>
          </div>
          <div className="hud-reactive-item">
            <span>AVG</span>
            <b>{fmtMs(hud.reactionAvg)}</b>
          </div>
          {hud.adaptive > 0.15 && (
            <div className="hud-reactive-item adaptive">
              <span>ADAPTIVE</span>
              <b>+{Math.round(hud.adaptive * 100)}%</b>
            </div>
          )}
        </div>
      )}

      <div className="hud-bottom">
        <div className={`hud-hint ${hud.elapsed > 14 ? 'faded' : ''}`}>
          <span><kbd>WASD</kbd> Move</span>
          <span><kbd>SPACE</kbd> Jump</span>
          <span><kbd>R</kbd> Reload</span>
          <span><kbd>RMB</kbd> Aim</span>
          <span><kbd>1–5</kbd> Weapons</span>
          <span><kbd>ESC</kbd> Pause</span>
        </div>

        <div className="hud-weapon">
          <div className="hud-slots">
            {WEAPON_ORDER.map((id) => (
              <div key={id} className={`hud-slot ${id === hud.weapon ? 'active' : ''}`}>
                <i>{WEAPONS[id].slot}</i>
                <span>{WEAPONS[id].name.slice(0, 3).toUpperCase()}</span>
              </div>
            ))}
          </div>

          <div className="hud-ammo-row">
            <div className="hud-ammo">
              <span className={`ammo-mag ${lowAmmo ? 'low' : ''}`}>{hud.ammo}</span>
              <span className="ammo-res">/ {hud.magSize}</span>
            </div>
            <div className="hud-weapon-info">
              <div className="hud-wname" key={hud.weapon}>
                {hud.weaponName}
              </div>
              <div className="hud-wskin">
                {hud.weaponSkin} · {weapon.role}
              </div>
            </div>
          </div>

          {hud.reloading && (
            <div className="hud-reload">
              <div className="hud-reload-bar">
                <div style={{ width: `${Math.round(hud.reloadProgress * 100)}%` }} />
              </div>
              <span>RELOADING</span>
            </div>
          )}
          {!hud.reloading && hud.ammo === 0 && <div className="hud-reload empty">EMPTY · PRESS R</div>}
        </div>
      </div>
    </div>
  );
}
