import { useEffect, useState } from 'react';
import { MODES } from '../game/config';
import type { HudState } from '../game/types';
import { Icon } from './icons';
import { Slider, fmtInt, sfx } from './shared';

export function PauseMenu({
  hud,
  lockMsg,
  onResume,
  onRestart,
  onEnd,
  onQuit,
  sensitivity,
  onSensitivity,
  fov,
  onFov,
  volume,
  onVolume,
  touch = false,
}: {
  hud: HudState | null;
  lockMsg: string | null;
  onResume: () => void;
  onRestart: () => void;
  onEnd: () => void;
  onQuit: () => void;
  sensitivity: number;
  onSensitivity: (v: number) => void;
  fov: number;
  onFov: (v: number) => void;
  volume: number;
  onVolume: (v: number) => void;
  touch?: boolean;
}) {
  // Browsers briefly block pointer re-lock right after ESC. Hold Resume for a beat (touch needs no lock).
  const [canResume, setCanResume] = useState(touch);
  useEffect(() => {
    if (touch) {
      setCanResume(true);
      return;
    }
    const id = window.setTimeout(() => setCanResume(true), 1000);
    return () => window.clearTimeout(id);
  }, [touch]);

  const modeName = hud ? MODES[hud.mode].name : 'Session';
  const score = hud ? hud.score : 0;
  const accuracy = hud ? hud.accuracy : 0;
  const timeLeft = hud ? Math.max(0, hud.timeLeft) : 0;

  return (
    <div className="overlay pause-overlay">
      <div className="pause-panel">
        <div className="pause-head">
          <div className="eyebrow">
            <span className="pause-pill">PAUSED</span> SESSION FROZEN
          </div>
          <h2>
            {modeName}
            {hud && <span> · {hud.difficultyName}</span>}
          </h2>
          <p>{touch ? 'Touch play is paused. The timer, targets and bots are frozen.' : 'Your cursor is released. The timer, targets and bots are frozen.'}</p>
        </div>

        <div className="pause-stats">
          <div>
            <span>SCORE</span>
            <strong>{fmtInt(score)}</strong>
          </div>
          <div>
            <span>ACCURACY</span>
            <strong>{(accuracy * 100).toFixed(1)}%</strong>
          </div>
          <div>
            <span>TIME LEFT</span>
            <strong>{Math.ceil(timeLeft)}s</strong>
          </div>
        </div>

        {hud && (
          <div className="pause-perf">
            {Math.round(hud.fps)} FPS · {hud.quality.toUpperCase()} quality
            {hud.assisted ? ' · ASSISTED RUN' : ''}
          </div>
        )}

        <div className="pause-quick">
          <Slider
            label={touch ? 'Touch sensitivity' : 'Mouse sensitivity'}
            value={sensitivity}
            min={touch ? 0.3 : 0.1}
            max={touch ? 2.5 : 3}
            step={touch ? 0.05 : 0.01}
            onChange={onSensitivity}
            format={(v) => v.toFixed(2)}
            hint="Adjust live, then jump straight back in."
          />
          <Slider
            label="Field of view"
            value={fov}
            min={60}
            max={110}
            step={1}
            onChange={(v) => onFov(Math.round(v))}
            format={(v) => `${Math.round(v)}°`}
          />
          <Slider
            label="Master volume"
            value={volume}
            min={0}
            max={1}
            step={0.01}
            onChange={onVolume}
            format={(v) => `${Math.round(v * 100)}%`}
          />
        </div>

        {lockMsg && (
          <div className="lock-msg pause-msg">
            <Icon name="info" size={15} /> {lockMsg}
          </div>
        )}

        <div className="pause-actions">
          <button
            className={`btn btn-primary btn-lg pause-resume ${!canResume ? 'is-waiting' : ''}`}
            disabled={!canResume}
            onClick={() => {
              sfx.click();
              onResume();
            }}
            onMouseEnter={() => sfx.hover()}
          >
            <Icon name="play" size={18} />
            <span>{touch ? 'RESUME SESSION' : canResume ? 'RESUME SESSION' : 'PREPARING MOUSE CAPTURE…'}</span>
          </button>
          <div className="pause-sub-actions">
            <button className="btn btn-secondary btn-md" onMouseEnter={() => sfx.hover()} onClick={() => { sfx.click(); onRestart(); }}>
              <Icon name="refresh" size={15} />
              <span>RESTART</span>
            </button>
            <button className="btn btn-secondary btn-md" onMouseEnter={() => sfx.hover()} onClick={() => { sfx.click(); onEnd(); }}>
              <Icon name="check" size={15} />
              <span>END &amp; VIEW RESULTS</span>
            </button>
            <button className="btn btn-ghost btn-md" onMouseEnter={() => sfx.hover()} onClick={() => { sfx.back(); onQuit(); }}>
              <Icon name="home" size={15} />
              <span>QUIT TO MENU</span>
            </button>
          </div>
        </div>

        <div className="pause-foot">
          <Icon name="info" size={14} /> Ending early grants partial XP scaled by time played. Best scores need a completed session. Quitting discards progress. Crouch and slide lower your profile and tighten spread.
        </div>
      </div>
    </div>
  );
}
