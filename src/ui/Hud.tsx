import { MODES, WEAPONS, sessionWeapons } from '../game/config';
import { formatKey } from '../game/keybinds';
import type { HudLayout, HudState, Settings } from '../game/types';
import { fmtInt, fmtMs } from './shared';

export function Hud({
  hud,
  touch = false,
  layout = 'standard',
  settings,
}: {
  hud: HudState | null;
  touch?: boolean;
  layout?: HudLayout;
  settings?: Settings;
}) {
  if (!hud) return null;
  const mode = MODES[hud.mode];
  const weapon = WEAPONS[hud.weapon];
  const timeLeft = Math.max(0, hud.timeLeft);
  const timePct = hud.duration > 0 ? (timeLeft / hud.duration) * 100 : 0;
  const lowTime = hud.phase === 'playing' && timeLeft <= 10.5;
  const infinite = hud.infiniteAmmo;
  const lowAmmo = !infinite && hud.ammo <= Math.max(1, Math.ceil(hud.magSize * 0.2));
  const showCombo = hud.combo >= 2;
  const waveMode = hud.mode === 'gauntlet' || hud.mode === 'duel';
  const showVitals = hud.mode === 'arena' || waveMode;
  const downed = showVitals && hud.downSeconds > 0;
  const duel = hud.mode === 'duel';
  const wavePre = hud.phase === 'awaiting' || hud.phase === 'countdown';
  // Stays live while paused mid-wave so the chip keeps showing hunters left instead of a pre-wave label.
  const waveLive = waveMode && !wavePre && hud.wave !== undefined && (hud.waveBreak ?? 0) <= 0;
  const vitalsNote =
    hud.mode === 'gauntlet'
      ? 'Hunters slide, crouch and drop health and ammo. Walk over drops to collect them.'
      : duel
        ? 'The warden grows stronger each stage and drops health and ammo. Walk over drops to collect them.'
        : 'Bots regen HP if left alive. A glowing muzzle means a shot is coming.';
  const lowReserve = waveMode && (hud.reserve ?? 0) <= 1;
  const healthPct = hud.maxHealth > 0 ? Math.max(0, Math.min(100, (hud.health / hud.maxHealth) * 100)) : 0;
  const lowHealth = showVitals && !downed && hud.health <= hud.maxHealth * 0.35;
  // Slots show the weapons you can switch between right now: the four in your class (or the fixed loadout).
  const slots = sessionWeapons(hud.mode, hud.weapon);
  const kb = settings?.keybinds;

  return (
    <div className={`hud ${lowTime ? 'hud-lowtime' : ''} ${touch ? 'hud-touch' : ''} ${layout === 'compact' ? 'hud-compact' : ''}`}>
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

      {waveMode && hud.wave !== undefined && (
        <div className={`hud-wave ${waveLive ? '' : 'break'} ${duel ? 'boss' : ''}`}>
          <div className="hud-wave-title">
            {duel ? 'STAGE' : 'WAVE'} {hud.wave}
          </div>
          <div className="hud-wave-sub">
            {wavePre
              ? 'GET READY'
              : waveLive
                ? duel
                  ? `WARDEN ACTIVE · ${hud.waveEnemies ?? 0} LEFT`
                  : `HUNTERS LEFT ${hud.waveEnemies ?? 0} / ${hud.waveTotal ?? 1}`
                : `${duel ? 'NEXT STAGE' : 'NEXT WAVE'} IN ${Math.max(0, hud.waveBreak ?? 0).toFixed(1)}s`}
          </div>
        </div>
      )}

      {settings?.showFps && (
        <div className="hud-perf">
          {Math.round(hud.fps)} FPS · {hud.quality.toUpperCase()}
        </div>
      )}

      {showVitals && (
        <div className={`hud-vitals ${lowHealth ? 'low' : ''} ${downed ? 'down' : ''}`}>
          <div className="hud-vitals-head">
            <span>HEALTH</span>
            <b>
              {downed ? 'DOWN' : Math.ceil(Math.max(0, hud.health))}
              <em> / {hud.maxHealth}</em>
            </b>
          </div>
          <div className="hud-vitals-bar">
            <div style={{ width: `${downed ? 0 : healthPct}%` }} />
          </div>
          <div className="hud-vitals-note">{vitalsNote}</div>
        </div>
      )}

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

      {downed && (
        <div className="hud-down">
          <div className="hud-down-title">DOWNED</div>
          <div className="hud-down-sub">REDEPLOYING IN {Math.max(0, hud.downSeconds).toFixed(1)}s</div>
        </div>
      )}

      <div className="hud-bottom">
        {!touch && (
          <div className={`hud-hint ${hud.elapsed > 14 ? 'faded' : ''}`}>
            {kb ? (
              <>
                <span>
                  <kbd>
                    {formatKey(kb.forward)} {formatKey(kb.left)} {formatKey(kb.back)} {formatKey(kb.right)}
                  </kbd>{' '}
                  Move
                </span>
                <span>
                  <kbd>{formatKey(kb.jump)}</kbd> Jump
                </span>
                <span>
                  <kbd>{formatKey(kb.crouch)}</kbd> Crouch
                </span>
                <span>
                  <kbd>{formatKey(kb.slide)}</kbd> Slide
                </span>
                {!infinite && (
                  <span>
                    <kbd>{formatKey(kb.reload)}</kbd> Reload
                  </span>
                )}
                <span>
                  <kbd>RMB</kbd> Aim
                </span>
                {!infinite && (
                  <span>
                    <kbd>
                      {formatKey(kb.slot1)}–{formatKey(kb.slot4)}
                    </kbd>{' '}
                    Class guns
                  </span>
                )}
                {infinite && <span className="hud-hint-flag">∞ Unlimited ammo</span>}
                <span>
                  <kbd>ESC</kbd> Pause
                </span>
              </>
            ) : (
              <>
                <span>
                  <kbd>WASD</kbd> Move
                </span>
                <span>
                  <kbd>SPACE</kbd> Jump
                </span>
                <span>
                  <kbd>C</kbd> Crouch
                </span>
                <span>
                  <kbd>SHIFT</kbd> Slide
                </span>
                <span>
                  <kbd>RMB</kbd> Aim
                </span>
                <span>
                  <kbd>1–4</kbd> Class guns
                </span>
                <span>
                  <kbd>ESC</kbd> Pause
                </span>
              </>
            )}
          </div>
        )}

        <div className="hud-weapon">
          {hud.autoShoot && (
            <div className={`hud-auto-flag ${hud.autoShooting ? 'live' : ''}`}>
              <i /> AUTO-SHOOT {hud.autoShooting ? 'ACTIVE' : 'READY'}
            </div>
          )}
          <div className="hud-slots">
            {infinite && <span className="hud-loadout-tag">FIXED LOADOUT</span>}
            {slots.map((id, i) => (
              <div key={id} className={`hud-slot ${id === hud.weapon ? 'active' : ''}`}>
                <i>{i + 1}</i>
                <span>{WEAPONS[id].name.slice(0, 3).toUpperCase()}</span>
              </div>
            ))}
          </div>

          <div className="hud-ammo-row">
            <div className="hud-ammo">
              <span className={`ammo-mag ${lowAmmo ? 'low' : ''} ${infinite ? 'infinite' : ''}`}>{infinite ? '∞' : hud.ammo}</span>
              <span className="ammo-res">{infinite ? 'AMMO' : `/ ${hud.magSize}`}</span>
            </div>
            {waveMode && hud.reserve !== undefined && (
              <div className={`hud-reserve ${lowReserve ? 'low' : ''}`}>
                <span>SPARE MAGS</span>
                <b>{hud.reserve}</b>
              </div>
            )}
            <div className="hud-weapon-info">
              <div className="hud-wname" key={hud.weapon}>
                {hud.weaponName}
              </div>
              <div className="hud-wskin">
                {hud.weaponSkin} · {weapon.role}
              </div>
            </div>
          </div>

          {!infinite && hud.reloading && (
            <div className="hud-reload">
              <div className="hud-reload-bar">
                <div style={{ width: `${Math.round(hud.reloadProgress * 100)}%` }} />
              </div>
              <span>{waveMode && (hud.reserve ?? 0) === 0 ? 'SLOW RELOAD · NO SPARE MAGS' : 'RELOADING'}</span>
            </div>
          )}
          {!infinite && !hud.reloading && hud.ammo === 0 && (
            <div className="hud-reload empty">{touch ? 'EMPTY · TAP RELOAD' : `EMPTY · PRESS ${settings ? formatKey(settings.keybinds.reload) : 'R'}`}</div>
          )}
        </div>
      </div>
    </div>
  );
}
