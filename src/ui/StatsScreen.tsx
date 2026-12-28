import { useState } from 'react';
import {
  DIFFICULTIES,
  MODES,
  MODE_ORDER,
  TOTAL_SKINS,
  UNLOCK_SCHEDULE,
  WEAPONS,
  WEAPON_CLASSES,
  WEAPON_ORDER,
  isSkinUnlocked,
  levelInfo,
  rankForLevel,
} from '../game/config';
import type { DifficultyId, Profile } from '../game/types';
import { Icon, ModeIcon } from './icons';
import { EmptyState, fmtDate, fmtInt, fmtMs, fmtTime, sfx } from './shared';

type Tab = 'overview' | 'records' | 'progression';

const diffName = (id: DifficultyId) => (id === 'custom' ? 'Custom' : DIFFICULTIES[id]?.name ?? 'Custom');

function Tile({ label, value, sub, icon, accent }: { label: string; value: string; sub?: string; icon?: string; accent?: boolean }) {
  return (
    <div className={`stat-tile ${accent ? 'accent' : ''}`}>
      <div className="stat-tile-top">
        <span>{label}</span>
        {icon && <Icon name={icon} size={15} />}
      </div>
      <div className="stat-tile-value">{value}</div>
      {sub && <div className="stat-tile-sub">{sub}</div>}
    </div>
  );
}

export function StatsScreen({ profile }: { profile: Profile }) {
  const [tab, setTab] = useState<Tab>('overview');
  const li = levelInfo(profile.xp);
  const st = profile.stats;
  const overallAcc = st.totalShots > 0 ? st.totalHits / st.totalShots : 0;
  const headPct = st.totalHits > 0 ? st.totalHeadshots / st.totalHits : 0;
  const skinsUnlocked = WEAPON_ORDER.reduce(
    (n, id) => n + WEAPONS[id].skins.filter((s) => isSkinUnlocked(s.unlockLevel, li.level)).length,
    0,
  );
  const xpPct = Math.min(100, (li.into / li.need) * 100);
  const history = profile.history.slice(-12);
  const maxHist = Math.max(1, ...history.map((h) => h.score));
  const recent = [...profile.history].slice(-6).reverse();
  const nextUnlock = UNLOCK_SCHEDULE.find((u) => u.level > li.level);
  const hasData = st.sessions > 0;

  return (
    <div className="page-inner stats-page">
      <header className="screen-header">
        <div>
          <div className="eyebrow">STATISTICS</div>
          <h1 className="screen-title">Performance archive</h1>
          <p className="screen-sub">Every session, record and unlock is stored locally on this device.</p>
        </div>
        <div className="tabs" role="tablist">
          {(
            [
              { id: 'overview', label: 'Overview' },
              { id: 'records', label: 'Personal Records' },
              { id: 'progression', label: 'Progression' },
            ] as { id: Tab; label: string }[]
          ).map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              className={`tab ${tab === t.id ? 'active' : ''}`}
              onMouseEnter={() => sfx.hover()}
              onClick={() => {
                sfx.click();
                setTab(t.id);
              }}
            >
              {t.label}
            </button>
          ))}
        </div>
      </header>

      {tab === 'overview' && (
        <div className="stats-body">
          <div className="stats-hero">
            <div className="stat-hero-card level-hero">
              <div className="level-hero-num">
                <span>{li.level}</span>
                <small>LEVEL</small>
              </div>
              <div className="level-hero-info">
                <div className="level-hero-rank">{rankForLevel(li.level)}</div>
                <div className="xp-bar big">
                  <div className="xp-fill" style={{ width: `${xpPct}%` }} />
                </div>
                <div className="level-hero-xp">
                  {li.into.toLocaleString('en-US')} / {li.need.toLocaleString('en-US')} XP to level {li.level + 1}
                </div>
              </div>
            </div>
            <div className="stat-hero-card">
              <span className="shc-label">OVERALL ACCURACY</span>
              <span className="shc-value">{(overallAcc * 100).toFixed(1)}%</span>
              <span className="shc-sub">
                {fmtInt(st.totalHits)} hits from {fmtInt(st.totalShots)} shots
              </span>
            </div>
            <div className="stat-hero-card">
              <span className="shc-label">HIGHEST SCORE</span>
              <span className="shc-value">{fmtInt(st.highestScore)}</span>
              <span className="shc-sub">Best single session</span>
            </div>
            <div className="stat-hero-card">
              <span className="shc-label">TRAINING TIME</span>
              <span className="shc-value">{fmtTime(st.totalTimeSec)}</span>
              <span className="shc-sub">
                {st.sessions} session{st.sessions === 1 ? '' : 's'} · {st.completedSessions} completed
              </span>
            </div>
          </div>

          <div className="stat-tiles">
            <Tile label="TARGETS DESTROYED" value={fmtInt(st.totalKills)} icon="target" accent />
            <Tile label="SHOTS FIRED" value={fmtInt(st.totalShots)} icon="mouse" />
            <Tile label="HEADSHOTS" value={fmtInt(st.totalHeadshots)} sub={`${(headPct * 100).toFixed(1)}% of hits`} icon="crosshair" />
            <Tile label="BEST REACTION" value={fmtMs(st.bestReactionMs)} sub="Fastest target hit" icon="reaction" />
            <Tile label="BEST COMBO" value={fmtInt(st.bestCombo)} sub="Longest chain" icon="flame" />
            <Tile label="SESSIONS PLAYED" value={fmtInt(st.sessions)} sub={`${st.completedSessions} completed`} icon="clock" />
            <Tile label="SKINS UNLOCKED" value={`${skinsUnlocked} / ${TOTAL_SKINS}`} sub={`Level ${li.level} · ${rankForLevel(li.level)}`} icon="star" />
            <Tile label="NEXT UNLOCK" value={nextUnlock ? `LV ${nextUnlock.level}` : 'MAX'} sub={nextUnlock ? `${nextUnlock.weaponName} · ${nextUnlock.skinName}` : 'Every skin unlocked'} icon="lock" />
          </div>

          <div className="stats-two-col">
            <section className="panel-card">
              <div className="panel-card-head">
                <h3>Recent form</h3>
                <span>Last {history.length || 0} session{history.length === 1 ? '' : 's'}</span>
              </div>
              {history.length === 0 ? (
                <EmptyState icon="chart" text="No sessions yet. Deploy to log your first score." />
              ) : (
                <>
                  <div className="hist-chart">
                    {history.map((h, i) => (
                      <div key={i} className="hist-bar-wrap" title={`${MODES[h.mode].name} · ${fmtInt(h.score)} · ${(h.accuracy * 100).toFixed(0)}%`}>
                        <div className="hist-bar-value">{h.score >= 1000 ? `${(h.score / 1000).toFixed(1)}k` : h.score}</div>
                        <div className="hist-bar-track">
                          <div
                            className="hist-bar"
                            style={{
                              height: `${Math.max(5, (h.score / maxHist) * 100)}%`,
                              background: `linear-gradient(180deg, ${MODES[h.mode].accent}, ${MODES[h.mode].accent}55)`,
                              opacity: h.completed ? 1 : 0.45,
                            }}
                          />
                        </div>
                        <div className="hist-bar-icon">
                          <ModeIcon mode={h.mode} size={13} />
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="hist-legend">
                    {MODE_ORDER.map((m) => (
                      <span key={m} className="legend-item">
                        <i style={{ background: MODES[m].accent }} /> {MODES[m].name}
                      </span>
                    ))}
                  </div>
                </>
              )}
            </section>

            <section className="panel-card">
              <div className="panel-card-head">
                <h3>Recent sessions</h3>
                <span>Latest first</span>
              </div>
              {recent.length === 0 ? (
                <EmptyState icon="clock" text="Your session history will appear here." />
              ) : (
                <div className="session-list">
                  {recent.map((h, i) => (
                    <div key={i} className={`session-row ${h.completed ? '' : 'incomplete'}`}>
                      <span className="session-mode" style={{ color: MODES[h.mode].accent }}>
                        <ModeIcon mode={h.mode} size={16} />
                      </span>
                      <span className="session-main">
                        <strong>
                          {MODES[h.mode].name}
                          {h.assisted && <span className="assisted-tag mini">ASSISTED</span>}
                        </strong>
                        <em>
                          {diffName(h.difficulty)} · {WEAPONS[h.weapon].name}
                          {h.assisted ? ` · ${h.autoShoot ? 'auto-shoot' : ''}${h.autoShoot && h.assist && h.assist !== 'off' ? ' + ' : ''}${h.assist && h.assist !== 'off' ? `${h.assist} aim assist` : ''}${!h.autoShoot && (!h.assist || h.assist === 'off') ? 'assisted' : ''}` : ''}
                          {!h.completed ? ' · ended early' : ''}
                        </em>
                      </span>
                      <span className="session-acc">{(h.accuracy * 100).toFixed(0)}%</span>
                      <span className="session-score">{fmtInt(h.score)}</span>
                      <span className="session-date">{fmtDate(h.date)}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
          {!hasData && (
            <div className="stats-footnote">
              <Icon name="info" size={14} /> Stats begin recording as soon as you finish your first session. Early exits grant partial XP but do not set records.
            </div>
          )}
        </div>
      )}

      {tab === 'records' && (
        <div className="stats-body">
          <div className="records-note">
            <Icon name="info" size={14} />
            <span>
              <strong>Clean records</strong> need touch aim assist off and auto-shoot off. An <span className="assisted-tag mini">ASSISTED</span> run (aim assist or auto-shoot on during touch play) never
              replaces a clean record — it keeps its own assisted best, listed at the bottom of each card.
            </span>
          </div>
          <div className="records-section">
            <div className="records-head">
              <h3>Mode records</h3>
              <span>Best completed clean session per mode</span>
            </div>
            <div className="record-grid modes">
              {MODE_ORDER.map((id) => {
                const rec = profile.records.modes[id];
                const aided = profile.records.assistedModes[id];
                const m = MODES[id];
                return (
                  <div key={id} className={`record-card ${rec ? '' : 'empty'}`} style={{ ['--mode-accent' as string]: m.accent }}>
                    <div className="record-head">
                      <span className="record-icon">
                        <ModeIcon mode={id} size={18} />
                      </span>
                      <span className="record-name">{m.name}</span>
                      {rec && <span className="record-crown"><Icon name="trophy" size={14} /></span>}
                    </div>
                    {rec ? (
                      <>
                        <div className="record-score">{fmtInt(rec.score)}</div>
                        <div className="record-meta">
                          <span>{(rec.accuracy * 100).toFixed(1)}% ACC</span>
                          <span>{(rec.headshotPct * 100).toFixed(0)}% HS</span>
                          <span>{fmtInt(rec.kills)} KILLS</span>
                        </div>
                        <div className="record-foot">
                          {diffName(rec.difficulty)} · {WEAPONS[rec.weapon].name} · {fmtDate(rec.date)}
                        </div>
                      </>
                    ) : (
                      <div className="record-empty">
                        <Icon name="target" size={16} /> No clean record yet
                      </div>
                    )}
                    {aided && (
                      <div className="record-assisted">
                        <span className="assisted-tag mini">ASSISTED</span>
                        <b>{fmtInt(aided.score)}</b>
                        <span>
                          {(aided.accuracy * 100).toFixed(0)}% · {fmtInt(aided.kills)} kills
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="records-section">
            <div className="records-head">
              <h3>Weapon records</h3>
              <span>Best attributed clean score per weapon · {WEAPON_ORDER.length} weapons</span>
            </div>
            <div className="record-grid weapons">
              {WEAPON_ORDER.map((id) => {
                const rec = profile.records.weapons[id];
                const aided = profile.records.assistedWeapons[id];
                const w = WEAPONS[id];
                return (
                  <div key={id} className={`record-card weapon ${rec ? '' : 'empty'}`} title={WEAPON_CLASSES[w.class].name}>
                    <div className="record-head">
                      <span className="record-slot">
                        {WEAPON_CLASSES[w.class].short} {w.slot}
                      </span>
                      <span className="record-name">{w.name}</span>
                      <span className="record-role">{w.role}</span>
                    </div>
                    {rec ? (
                      <>
                        <div className="record-score">{fmtInt(rec.score)}</div>
                        <div className="record-meta">
                          <span>{fmtInt(rec.kills)} KILLS</span>
                          <span>{(rec.accuracy * 100).toFixed(0)}% ACC</span>
                          <span>{fmtDate(rec.date)}</span>
                        </div>
                      </>
                    ) : (
                      <div className="record-empty">
                        <Icon name="target" size={16} /> No clean record yet
                      </div>
                    )}
                    {aided && (
                      <div className="record-assisted">
                        <span className="assisted-tag mini">ASSISTED</span>
                        <b>{fmtInt(aided.score)}</b>
                        <span>{fmtInt(aided.kills)} kills</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="records-highlights">
            <div className="highlight-card">
              <Icon name="trophy" size={18} />
              <span>HIGHEST SCORE</span>
              <strong>{fmtInt(st.highestScore)}</strong>
            </div>
            <div className="highlight-card">
              <Icon name="reaction" size={18} />
              <span>BEST REACTION</span>
              <strong>{fmtMs(st.bestReactionMs)}</strong>
            </div>
            <div className="highlight-card">
              <Icon name="flame" size={18} />
              <span>BEST COMBO</span>
              <strong>{fmtInt(st.bestCombo)}</strong>
            </div>
            <div className="highlight-card">
              <Icon name="check" size={18} />
              <span>COMPLETED SESSIONS</span>
              <strong>{fmtInt(st.completedSessions)}</strong>
            </div>
          </div>
        </div>
      )}

      {tab === 'progression' && (
        <div className="stats-body">
          <div className="prog-hero">
            <div className="prog-level">
              <div className="prog-level-num">{li.level}</div>
              <div>
                <div className="eyebrow">CURRENT LEVEL</div>
                <h3>{rankForLevel(li.level)}</h3>
                <div className="xp-bar big">
                  <div className="xp-fill" style={{ width: `${xpPct}%` }} />
                </div>
                <div className="level-hero-xp">
                  {li.into.toLocaleString('en-US')} / {li.need.toLocaleString('en-US')} XP · {li.need - li.into} XP to level {li.level + 1}
                </div>
              </div>
            </div>
            <div className="prog-next">
              <div className="eyebrow">NEXT REWARD</div>
              {nextUnlock ? (
                <>
                  <h3>
                    {nextUnlock.weaponName} — {nextUnlock.skinName}
                  </h3>
                  <p>Reach level {nextUnlock.level} to unlock this weapon skin.</p>
                </>
              ) : (
                <>
                  <h3>All skins unlocked</h3>
                  <p>Every weapon skin has been earned. Keep pushing your records.</p>
                </>
              )}
            </div>
          </div>

          <div className="records-head">
            <h3>Unlock track</h3>
            <span>Earn XP by completing sessions. Skins unlock automatically at each level.</span>
          </div>
          <div className="unlock-grid">
            {UNLOCK_SCHEDULE.map((u) => {
              const unlocked = isSkinUnlocked(u.level, li.level);
              return (
                <div key={`${u.weapon}-${u.skinId}`} className={`unlock-row ${unlocked ? 'unlocked' : ''}`}>
                  <span className="unlock-lv">LV {u.level}</span>
                  <span className="unlock-main">
                    <strong>{u.weaponName}</strong>
                    <em>{u.skinName}</em>
                  </span>
                  <span className="unlock-state">{unlocked ? <Icon name="check" size={16} /> : <Icon name="lock" size={15} />}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
