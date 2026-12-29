import { useEffect, useState } from 'react';
import { DIFFICULTIES, MODES, WEAPONS, rankForLevel } from '../game/config';
import type { DifficultyId, ResultView } from '../game/types';
import { audio } from '../game/audio';
import { Icon, ModeIcon } from './icons';
import { Bar, fmtInt, fmtMs, fmtTime, sfx, useCountUp, useMounted } from './shared';

const diffName = (id: DifficultyId) => (id === 'custom' ? 'Custom' : DIFFICULTIES[id]?.name ?? 'Custom');

const gradeColor = (grade: string) => {
  if (grade === 'S+' || grade === 'S') return '#ffb057';
  if (grade === 'A') return '#4da3ff';
  if (grade === 'B') return '#7fb8ff';
  if (grade === 'C') return '#9aa8bb';
  return '#ff7a5c';
};

export function Results({
  result,
  onRetry,
  onChangeMode,
  onMainMenu,
}: {
  result: ResultView;
  onRetry: () => void;
  onChangeMode: () => void;
  onMainMenu: () => void;
}) {
  const mode = MODES[result.mode];
  const weapon = WEAPONS[result.primaryWeapon];
  const scoreVal = useCountUp(result.score, 1300, 200);
  const xpVal = useCountUp(result.xpGained, 1100, 500);
  const mounted = useMounted(120);
  const xpBarOn = useMounted(700);
  const [copyLabel, setCopyLabel] = useState('COPY SUMMARY');

  useEffect(() => {
    const t = window.setTimeout(() => {
      if (result.leveledUp) audio.levelUp();
      else if (result.newUnlocks.length > 0 || result.isPB) audio.unlock();
    }, 420);
    return () => window.clearTimeout(t);
  }, [result]);

  // Enter retries the same setup, like the primary button.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Enter' || e.repeat) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'BUTTON' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      e.preventDefault();
      onRetry();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onRetry]);

  const copySummary = async () => {
    const waveTag = result.wavesCleared !== undefined ? ` · ${result.wavesCleared} ${result.mode === 'duel' ? 'stages' : 'waves'} cleared` : '';
    const lines = [
      `VECTOR · ${mode.name} · ${result.difficultyName} · ${weapon.name}${result.assisted ? ' · assisted' : ''}`,
      `Score ${fmtInt(result.score)} · ${(result.accuracy * 100).toFixed(1)}% accuracy · ${fmtInt(result.kills)} targets${waveTag} · grade ${result.breakdown.grade}${result.assisted ? '' : result.isPB ? ' · personal best' : ''}`,
      `Headshots ${(result.headshotPct * 100).toFixed(1)}% · best combo ${result.bestCombo} · +${fmtInt(result.xpGained)} XP`,
    ];
    const text = lines.join('\n');
    let ok = false;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        // Some browsers leave this promise pending without resolving; race it so the textarea fallback still runs.
        const write = navigator.clipboard.writeText(text);
        await Promise.race([
          write,
          new Promise<void>((_, reject) => {
            window.setTimeout(() => reject(new Error('copy timed out')), 800);
          }),
        ]);
        ok = true;
      }
    } catch {
      ok = false;
    }
    if (!ok) {
      try {
        // Fallback for browsers without the async Clipboard API (for example plain http on a phone).
        // A read-only, zero-opacity textarea with an explicit selection range also works on iOS Safari.
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.top = '0';
        ta.style.left = '0';
        ta.style.opacity = '0';
        ta.style.fontSize = '16px';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        ta.setSelectionRange(0, text.length);
        ok = document.execCommand('copy');
        ta.remove();
      } catch {
        ok = false;
      }
    }
    setCopyLabel(ok ? 'COPIED' : 'COPY FAILED');
    window.setTimeout(() => setCopyLabel('COPY SUMMARY'), 1600);
  };

  const R = 46;
  const C = 2 * Math.PI * R;
  const gColor = gradeColor(result.breakdown.grade);
  const overall = mounted ? result.breakdown.overall : 0;

  const bestWord = result.assisted ? 'assisted best' : 'personal best';
  const pbText = result.isPB
    ? result.prevBest !== null
      ? `${result.assisted ? 'Assisted best' : 'Personal best'} beaten by +${fmtInt(result.pbDelta)}`
      : result.assisted
        ? 'First completed assisted session — assisted baseline set'
        : 'First completed session — baseline set'
    : result.prevBest !== null
      ? `${fmtInt(Math.abs(result.pbDelta))} short of your ${bestWord} (${fmtInt(result.prevBest)})`
      : result.assisted
        ? 'Complete a full session to set an assisted best'
        : 'Complete a full session to set a personal best';
  // A run is assisted when touch play used aim assist or auto-shoot. Assisted bests are tracked apart from clean bests.
  const assistParts: string[] = [];
  if (result.autoShoot) assistParts.push('auto-shoot');
  if (result.assistLevel !== 'off') assistParts.push(`${result.assistLevel} aim assist`);
  const assistText = assistParts.join(' + ');

  const xpFrom = result.xpAnimFrom * 100;
  const xpTo = result.xpAnimTo * 100;

  return (
    <div className="overlay results-overlay">
      <div className="results">
        <header className="results-head">
          <div className="results-head-left">
            <div className="eyebrow">
              SESSION RESULT · {mode.name.toUpperCase()} · {result.difficultyName.toUpperCase()} · {weapon.name.toUpperCase()}
              {result.assisted ? ' · ASSISTED' : ''}
              {!result.completed ? ' · ENDED EARLY' : ''}
            </div>
            <h1>
              {result.isPB ? (
                <>
                  <Icon name="trophy" size={26} /> {result.assisted ? 'NEW ASSISTED BEST' : 'NEW PERSONAL BEST'}
                </>
              ) : result.completed ? (
                'SESSION COMPLETE'
              ) : (
                'SESSION ENDED EARLY'
              )}
            </h1>
          </div>
          <div className={`pb-badge ${result.isPB ? 'is-pb' : ''} ${result.assisted ? 'is-assisted' : ''}`}>
            <span className="pb-badge-label">{result.assisted ? 'ASSISTED BEST' : 'PERSONAL BEST'}</span>
            <span className="pb-badge-value">{result.isPB ? (result.prevBest !== null ? `+${fmtInt(result.pbDelta)}` : 'SET') : result.prevBest !== null ? fmtInt(result.prevBest) : '—'}</span>
          </div>
        </header>

        {result.assisted && (
          <div className="results-assisted">
            <span className="assisted-tag">ASSISTED</span>
            <span>
              This run used {assistText || 'touch assists'}. Its best scores are saved as assisted records, separate from clean records.
            </span>
          </div>
        )}

        {!result.completed && (
          <div className="results-warning">
            <Icon name="info" size={15} /> Session ended before the timer. XP was scaled to {fmtTime(result.timePlayed)} played. Best scores were not updated.
          </div>
        )}

        <section className="results-hero">
          <div className="hero-score">
            <span className="hero-label">FINAL SCORE</span>
            <span className="hero-score-num">{fmtInt(scoreVal)}</span>
            <span className={`hero-pb ${result.isPB ? 'good' : ''}`}>
              {result.isPB && <Icon name="trophy" size={14} />} {pbText}
            </span>
            <span className="hero-sub">
              Score multiplier ×{result.scoreMult.toFixed(2)} · {result.completed ? 'Full session' : 'Partial session'} · {fmtTime(result.timePlayed)}
              {result.assisted ? ` · Assisted: ${assistText}` : ''}
            </span>
          </div>

          <div className="hero-grade">
            <div className="grade-ring">
              <svg viewBox="0 0 120 120" aria-hidden="true">
                <circle cx="60" cy="60" r={R} className="grade-bg" />
                <circle
                  cx="60"
                  cy="60"
                  r={R}
                  className="grade-fg"
                  stroke={gColor}
                  strokeDasharray={C}
                  strokeDashoffset={C * (1 - overall / 100)}
                />
              </svg>
              <div className="grade-letter" style={{ color: gColor }}>
                {result.breakdown.grade}
              </div>
            </div>
            <div className="grade-caption">
              <strong>PERFORMANCE RATING</strong>
              <span>{Math.round(result.breakdown.overall)} / 100 composite</span>
            </div>
          </div>

          <div className="hero-xp">
            <div className="hero-xp-top">
              <span className="hero-label">XP EARNED</span>
              <span className="hero-xp-num">+{fmtInt(xpVal)}</span>
            </div>
            <div className="xp-bar big">
              <div className="xp-fill xp-anim" style={{ width: `${xpBarOn ? xpTo : xpFrom}%` }} />
            </div>
            <div className="hero-xp-meta">
              <span>
                LEVEL {result.newLevel} · {rankForLevel(result.newLevel)}
              </span>
              <span>
                {result.levelInto.toLocaleString('en-US')} / {result.levelNeed.toLocaleString('en-US')} XP
              </span>
            </div>
            {result.leveledUp && (
              <div className="levelup-banner">
                <Icon name="spark" size={16} />
                <span>
                  LEVEL UP! {result.prevLevel} → {result.newLevel}
                </span>
              </div>
            )}
            {result.newUnlocks.length > 0 && (
              <div className="unlock-banners">
                {result.newUnlocks.map((u) => (
                  <div key={`${u.weapon}-${u.skinId}`} className="unlock-banner">
                    <Icon name="unlock" size={14} />
                    <span>
                      NEW SKIN · {u.weaponName} — {u.skinName}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        <section className="results-body">
          <div className="results-col">
            <div className="panel-card">
              <div className="panel-card-head">
                <h3>Performance breakdown</h3>
                <span>Weighted composite</span>
              </div>
              <div className="breakdown-rows">
                {[
                  { label: 'Accuracy', value: result.breakdown.accuracy, color: '#4da3ff', hint: `${(result.accuracy * 100).toFixed(1)}% of shots hit` },
                  { label: 'Speed', value: result.breakdown.speed, color: '#7fd4ff', hint: `${(result.timePlayed > 0 ? result.kills / (result.timePlayed / 60) : 0).toFixed(1)} kills / min` },
                  { label: 'Precision', value: result.breakdown.precision, color: '#ffb057', hint: `${(result.headshotPct * 100).toFixed(1)}% headshot rate` },
                  { label: 'Consistency', value: result.breakdown.consistency, color: '#8ef0b8', hint: `${result.bestCombo} best combo` },
                ].map((row) => (
                  <div key={row.label} className="bd-row">
                    <div className="bd-head">
                      <span className="bd-label">{row.label}</span>
                      <span className="bd-hint">{row.hint}</span>
                      <span className="bd-val">{Math.round(row.value)}</span>
                    </div>
                    <Bar value={mounted ? row.value : 0} color={row.color} />
                  </div>
                ))}
              </div>
              <div className="xp-breakdown">
                <span>
                  SCORE <b>{fmtInt(result.xpBase)} XP</b>
                </span>
                <span>
                  ACCURACY <b>{fmtInt(result.xpAccuracy)} XP</b>
                </span>
                <span>
                  HEADSHOTS <b>{fmtInt(result.xpHeadshot)} XP</b>
                </span>
                <span>
                  TARGETS <b>{fmtInt(result.xpKills)} XP</b>
                </span>
                <span>
                  COMPLETION <b>{fmtInt(result.xpCompletion)} XP</b>
                </span>
                <span className="xp-breakdown-total">
                  TOTAL <b>+{fmtInt(result.xpGained)} XP</b>
                </span>
              </div>
            </div>

            <div className="panel-card history-panel">
              <div className="panel-card-head">
                <h3>Recent {mode.name} scores</h3>
                <span>{result.historyScores.length >= 2 ? 'Last sessions' : 'Play again to compare'}</span>
              </div>
              <div className="res-history">
                {result.historyScores.map((h, i) => {
                  const max = Math.max(1, ...result.historyScores.map((x) => x.score));
                  return (
                    <div key={i} className={`res-hist-col ${h.current ? 'current' : ''}`} title={`${fmtInt(h.score)}${h.current ? ' · this session' : ''}`}>
                      <span className="res-hist-val">{fmtInt(h.score)}</span>
                      <div className="res-hist-track">
                        <div className="res-hist-bar" style={{ height: mounted ? `${Math.max(6, (h.score / max) * 100)}%` : 0, background: h.current ? mode.accent : 'rgba(140,165,200,0.32)' }} />
                      </div>
                      <span className="res-hist-tag">{h.current ? 'NOW' : `-${result.historyScores.length - 1 - i}`}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="results-col">
            <div className="result-tiles">
              <div className="result-tile">
                <span>ACCURACY</span>
                <strong>{(result.accuracy * 100).toFixed(1)}%</strong>
                <em>
                  {fmtInt(result.hits)} hits / {fmtInt(result.shots)} shots
                </em>
              </div>
              <div className="result-tile">
                <span>TARGETS DESTROYED</span>
                <strong>{fmtInt(result.kills)}</strong>
                <em>
                  {result.expired > 0 ? `${result.expired} expired` : 'No targets lost'}
                  {result.premature > 0 ? ` · ${result.premature} premature` : ''}
                </em>
              </div>
              <div className="result-tile">
                <span>SHOTS FIRED</span>
                <strong>{fmtInt(result.shots)}</strong>
                <em>
                  {fmtInt(result.shots - result.hits)} missed · {weapon.name}
                </em>
              </div>
              {result.wavesCleared !== undefined ? (
                <div className="result-tile">
                  <span>{result.mode === 'duel' ? 'STAGES CLEARED' : 'WAVES CLEARED'}</span>
                  <strong>{fmtInt(result.wavesCleared)}</strong>
                  <em>
                    {result.mode === 'duel' ? 'Stage' : 'Wave'} {result.wavesCleared + 1} was next
                  </em>
                </div>
              ) : (
                <div className="result-tile">
                  <span>AVG REACTION TIME</span>
                  <strong>{fmtMs(result.avgReactionMs)}</strong>
                  <em>
                    {result.bestReactionMs !== null ? `Best ${fmtMs(result.bestReactionMs)}` : 'Not tracked in this mode'}
                  </em>
                </div>
              )}
              <div className="result-tile">
                <span>HEADSHOT RATE</span>
                <strong>{(result.headshotPct * 100).toFixed(1)}%</strong>
                <em>
                  {fmtInt(result.headshots)} of {fmtInt(result.hits)} hits
                </em>
              </div>
              <div className="result-tile">
                <span>BEST COMBO</span>
                <strong>×{fmtInt(result.bestCombo)}</strong>
                <em>Max multiplier ×{(1 + Math.min(40, result.bestCombo) * 0.015).toFixed(2)}</em>
              </div>
              <div className="result-tile">
                <span>TIME PLAYED</span>
                <strong>{fmtTime(result.timePlayed)}</strong>
                <em>{diffName(result.difficultyId)} difficulty</em>
              </div>
              <div className="result-tile">
                <span>SCORE MULTIPLIER</span>
                <strong>×{result.scoreMult.toFixed(2)}</strong>
                <em>XP multiplier ×{result.xpMult.toFixed(2)}</em>
              </div>
            </div>
            <div className="results-mode-line">
              <Bar value={mounted ? result.breakdown.overall : 0} color={gColor} />
              <span>
                <ModeIcon mode={result.mode} size={14} /> {mode.name} · {diffName(result.difficultyId)} · {fmtInt(result.score)} pts
              </span>
            </div>
          </div>
        </section>

        <footer className="results-actions">
          <button className="btn btn-primary btn-lg" onMouseEnter={() => sfx.hover()} onClick={() => { sfx.click(); onRetry(); }}>
            <Icon name="refresh" size={18} />
            <span>RETRY SESSION</span>
          </button>
          <button className="btn btn-secondary btn-lg" onMouseEnter={() => sfx.hover()} onClick={() => { sfx.click(); onChangeMode(); }}>
            <Icon name="grid" size={17} />
            <span>CHANGE MODE</span>
          </button>
          <button className="btn btn-ghost btn-lg" onMouseEnter={() => sfx.hover()} onClick={() => { sfx.click(); void copySummary(); }}>
            <Icon name={copyLabel === 'COPIED' ? 'check' : 'copy'} size={17} />
            <span>{copyLabel}</span>
          </button>
          <button className="btn btn-ghost btn-lg" onMouseEnter={() => sfx.hover()} onClick={() => { sfx.back(); onMainMenu(); }}>
            <Icon name="home" size={17} />
            <span>MAIN MENU</span>
          </button>
        </footer>
      </div>
    </div>
  );
}
