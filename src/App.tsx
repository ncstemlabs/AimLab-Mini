import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  MODES,
  MODE_ORDER,
  WEAPONS,
  WEAPON_ORDER,
  clamp,
  weaponForMode,
  levelInfo,
  rankForLevel,
  resolveDifficulty,
  unlockedForLevels,
} from './game/config';
import { detectDeviceKind, resolveControlScheme } from './game/device';
import type {
  EnginePhase,
  HistoryEntry,
  HudState,
  ModeId,
  Profile,
  ResultBreakdown,
  ResultView,
  SessionConfig,
  SessionResult,
} from './game/types';
import { GameEngine } from './game/engine';
import { audio } from './game/audio';
import { clearProfile, loadProfile, saveProfile } from './game/storage';
import { defaultProfile } from './game/config';
import { Sidebar, HomeOverlay, type MenuScreen } from './ui/Sidebar';
import { ModeSelect } from './ui/ModeSelect';
import { Loadout } from './ui/Loadout';
import { DifficultyScreen } from './ui/DifficultyScreen';
import { StatsScreen } from './ui/StatsScreen';
import { SettingsScreen } from './ui/SettingsScreen';
import { Hud } from './ui/Hud';
import { TouchControls } from './ui/TouchControls';
import { PauseMenu } from './ui/PauseMenu';
import { Results } from './ui/Results';
import { Icon } from './ui/icons';
import { sfx } from './ui/shared';

type Screen = MenuScreen | 'game';

function computeBreakdown(raw: SessionResult): ResultBreakdown {
  const kpm = raw.timePlayed > 0 ? raw.kills / (raw.timePlayed / 60) : 0;
  const speed = clamp((kpm / MODES[raw.mode].expectedKpm) * 100, 0, 100);
  const accuracy = clamp(raw.accuracy * 100, 0, 100);
  const precision = clamp(raw.accuracy * 100 * 0.45 + raw.headshotPct * 100 * 0.55, 0, 100);
  const consistency = clamp((raw.bestCombo / MODES[raw.mode].expectedCombo) * 100, 0, 100);
  const overall = accuracy * 0.25 + speed * 0.25 + precision * 0.25 + consistency * 0.25;
  const grade = overall >= 92 ? 'S+' : overall >= 84 ? 'S' : overall >= 74 ? 'A' : overall >= 62 ? 'B' : overall >= 48 ? 'C' : 'D';
  return { accuracy, speed, precision, consistency, overall, grade };
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fxRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [profile, setProfile] = useState<Profile>(() => loadProfile());
  const profileRef = useRef(profile);

  const [screen, setScreen] = useState<Screen>('menu');
  const [phase, setPhase] = useState<EnginePhase>('menu');
  const [hud, setHud] = useState<HudState | null>(null);
  const [result, setResult] = useState<ResultView | null>(null);
  const [lockMsg, setLockMsg] = useState<string | null>(null);
  const deviceKind = useMemo(() => detectDeviceKind(), []);
  const touchMode = resolveControlScheme(profile.settings.controlScheme, deviceKind) === 'touch';

  const updateProfile = useCallback((fn: (p: Profile) => Profile) => {
    const next = fn(profileRef.current);
    profileRef.current = next;
    saveProfile(next);
    setProfile(next);
  }, []);

  /* ---------------- Session end: progression + records ---------------- */
  const handleSessionEnd = useCallback(
    (raw: SessionResult) => {
      const p = profileRef.current;
      const prevInfo = levelInfo(p.xp);
      const prevRec = p.records.modes[raw.mode] ?? null;
      const prevBest = prevRec ? prevRec.score : null;
      const completed = raw.completed;

      const xpBase = Math.round(raw.score * 0.05);
      const xpAccuracy = Math.round(raw.accuracy * 180);
      const xpHeadshot = Math.round(raw.headshotPct * 120);
      const xpKills = Math.round(raw.kills * 3);
      const xpCompletion = completed ? 60 : 0;
      const completionFactor = completed ? 1 : clamp(raw.timePlayed / Math.max(1, raw.durationSec), 0.15, 1);
      const xpGained = Math.max(0, Math.round((xpBase + xpAccuracy + xpHeadshot + xpKills + xpCompletion) * raw.xpMult * completionFactor));
      const newXp = p.xp + xpGained;
      const nextInfo = levelInfo(newXp);
      const newUnlocks = unlockedForLevels(prevInfo.level, nextInfo.level);

      const isPB = completed && raw.score > 0 && (prevBest === null || raw.score > prevBest);
      const pbDelta = prevBest === null ? 0 : raw.score - prevBest;

      const now = Date.now();
      const modesRec = { ...p.records.modes };
      if (completed && raw.score > 0 && (!prevRec || raw.score > prevRec.score)) {
        modesRec[raw.mode] = {
          score: raw.score,
          accuracy: raw.accuracy,
          headshotPct: raw.headshotPct,
          kills: raw.kills,
          weapon: raw.primaryWeapon,
          difficulty: raw.difficultyId,
          date: now,
        };
      }
      const weaponsRec = { ...p.records.weapons };
      if (completed) {
        for (const wid of WEAPON_ORDER) {
          const ws = raw.weaponScores[wid] ?? 0;
          if (ws > 0 && (!weaponsRec[wid] || ws > weaponsRec[wid].score)) {
            const wShots = raw.weaponShots?.[wid] ?? 0;
            const wHits = raw.weaponHits?.[wid] ?? 0;
            weaponsRec[wid] = {
              score: ws,
              kills: raw.weaponKills[wid] ?? 0,
              accuracy: wShots > 0 ? wHits / wShots : raw.accuracy,
              date: now,
            };
          }
        }
      }

      const entry: HistoryEntry = {
        mode: raw.mode,
        weapon: raw.primaryWeapon,
        difficulty: raw.difficultyId,
        score: raw.score,
        accuracy: raw.accuracy,
        headshotPct: raw.headshotPct,
        kills: raw.kills,
        timePlayed: raw.timePlayed,
        completed,
        date: now,
      };
      const history = [...p.history, entry].slice(-60);

      const updated: Profile = {
        ...p,
        xp: newXp,
        stats: {
          totalKills: p.stats.totalKills + raw.kills,
          totalShots: p.stats.totalShots + raw.shots,
          totalHits: p.stats.totalHits + raw.hits,
          totalHeadshots: p.stats.totalHeadshots + raw.headshots,
          bestReactionMs:
            raw.bestReactionMs !== null
              ? p.stats.bestReactionMs === null
                ? Math.round(raw.bestReactionMs)
                : Math.min(p.stats.bestReactionMs, Math.round(raw.bestReactionMs))
              : p.stats.bestReactionMs,
          highestScore: Math.max(p.stats.highestScore, raw.score),
          bestCombo: Math.max(p.stats.bestCombo, raw.bestCombo),
          totalTimeSec: p.stats.totalTimeSec + raw.timePlayed,
          sessions: p.stats.sessions + 1,
          completedSessions: p.stats.completedSessions + (completed ? 1 : 0),
        },
        records: { modes: modesRec, weapons: weaponsRec },
        history,
      };
      updateProfile(() => updated);

      // chart data: last completed sessions of this mode (plus current if partial)
      const modeHistory = updated.history.filter((h) => h.mode === raw.mode && h.completed).slice(-8);
      const historyScores = modeHistory.map((h, i) => ({ score: h.score, current: completed && i === modeHistory.length - 1 }));
      if (!completed) historyScores.push({ score: raw.score, current: true });
      if (historyScores.length === 0) historyScores.push({ score: raw.score, current: true });

      const breakdown = computeBreakdown(raw);
      const xpAnimFrom = prevInfo.level === nextInfo.level ? prevInfo.into / prevInfo.need : 0;
      const xpAnimTo = nextInfo.into / nextInfo.need;

      setResult({
        ...raw,
        xpGained,
        xpBase,
        xpAccuracy,
        xpHeadshot,
        xpKills,
        xpCompletion,
        prevBest,
        isPB,
        pbDelta,
        prevLevel: prevInfo.level,
        newLevel: nextInfo.level,
        leveledUp: nextInfo.level > prevInfo.level,
        levelInto: nextInfo.into,
        levelNeed: nextInfo.need,
        xpAnimFrom,
        xpAnimTo,
        newUnlocks,
        breakdown,
        historyScores,
      });
    },
    [updateProfile],
  );

  /* ---------------- Engine lifecycle ---------------- */
  useEffect(() => {
    if (!canvasRef.current || !fxRef.current) return;
    const p = profileRef.current;
    const engine = new GameEngine(canvasRef.current, fxRef.current, p.skins, p.settings);
    engineRef.current = engine;
    engine.setCallbacks({
      onPhase: (ph) => {
        setPhase(ph);
        if (ph === 'countdown' || ph === 'playing' || ph === 'paused') setLockMsg(null);
      },
      onHud: (h) => setHud(h),
      onEnd: (res) => handleSessionEnd(res),
      onLockError: (msg) => setLockMsg(msg),
    });
    // expose for smoke tests only
    (window as unknown as { __vector?: unknown }).__vector = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [handleSessionEnd]);

  /* ---------------- Audio ---------------- */
  useEffect(() => {
    const handler = () => {
      audio.init();
      const s = profileRef.current.settings;
      audio.applyVolumes({ master: s.volMaster, weapons: s.volWeapons, ui: s.volUi, ambient: s.volAmbient });
      audio.startAmbient();
    };
    window.addEventListener('pointerdown', handler, true);
    window.addEventListener('keydown', handler, true);
    return () => {
      window.removeEventListener('pointerdown', handler, true);
      window.removeEventListener('keydown', handler, true);
    };
  }, []);

  useEffect(() => {
    const s = profile.settings;
    audio.applyVolumes({ master: s.volMaster, weapons: s.volWeapons, ui: s.volUi, ambient: s.volAmbient });
  }, [profile.settings.volMaster, profile.settings.volWeapons, profile.settings.volUi, profile.settings.volAmbient]);

  /* ---------------- Push settings + skins to the engine ---------------- */
  useEffect(() => {
    engineRef.current?.updateSettings(profile.settings);
  }, [profile.settings]);

  useEffect(() => {
    engineRef.current?.updateSkins(profile.skins);
  }, [profile.skins]);

  /* ---------------- Navigation + session control ---------------- */
  const navigate = useCallback((target: MenuScreen) => {
    const engine = engineRef.current;
    if (engine && engine.phase !== 'menu') engine.abortToMenu();
    setResult(null);
    setHud(null);
    setLockMsg(null);
    setScreen(target);
  }, []);

  const startSession = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const p = profileRef.current;
    const mode = p.selected.mode;
    const difficulty = resolveDifficulty(p.selected.difficulty, p.selected.custom, mode);
    const config: SessionConfig = {
      mode,
      difficulty,
      weapon: weaponForMode(mode, p.selected.weapon),
      skins: { ...p.skins },
      settings: p.settings,
      duration: difficulty.duration,
      touch: resolveControlScheme(p.settings.controlScheme, detectDeviceKind()) === 'touch',
    };
    audio.init();
    audio.uiDeploy();
    setResult(null);
    setLockMsg(null);
    setHud(null);
    setScreen('game');
    engine.startSession(config);
  }, []);

  const resetAll = useCallback(() => {
    clearProfile();
    const fresh = defaultProfile();
    profileRef.current = fresh;
    saveProfile(fresh);
    setProfile(fresh);
    setResult(null);
    engineRef.current?.updateSettings(fresh.settings);
    engineRef.current?.updateSkins(fresh.skins);
  }, []);

  // Enter starts a session from the home screen
  useEffect(() => {
    if (screen !== 'menu') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Enter' && !e.repeat) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'BUTTON' || tag === 'TEXTAREA') return;
        startSession();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screen, startSession]);

  const selectMode = useCallback(
    (m: ModeId) => {
      updateProfile((p) => ({ ...p, selected: { ...p.selected, mode: m } }));
    },
    [updateProfile],
  );

  const retryLock = () => {
    setLockMsg(null);
    engineRef.current?.resume();
  };

  const cancelLock = () => {
    sfx.back();
    navigate('modes');
  };

  const curMode = MODES[profile.selected.mode];
  const curDiff = resolveDifficulty(profile.selected.difficulty, profile.selected.custom, profile.selected.mode);

  return (
    <div className="app" data-touch={touchMode ? 'true' : 'false'} data-device={deviceKind}>
      <canvas ref={canvasRef} className="game-canvas" />
      <div ref={fxRef} className="fx-root" />

      {screen !== 'game' && (
        <div className="menu-shell">
          <Sidebar profile={profile} screen={screen} onNavigate={navigate} touch={touchMode} />
          <main className={`page page-${screen}`}>
            {screen === 'menu' && <HomeOverlay profile={profile} onStart={startSession} touch={touchMode} />}
            {screen === 'modes' && <ModeSelect profile={profile} onSelectMode={selectMode} onStart={startSession} />}
            {screen === 'loadout' && <Loadout profile={profile} updateProfile={updateProfile} />}
            {screen === 'difficulty' && <DifficultyScreen profile={profile} updateProfile={updateProfile} />}
            {screen === 'stats' && <StatsScreen profile={profile} />}
            {screen === 'settings' && <SettingsScreen profile={profile} updateProfile={updateProfile} onReset={resetAll} device={deviceKind} />}
          </main>
        </div>
      )}

      {screen === 'game' && (
        <>
          {(phase === 'playing' || phase === 'countdown' || phase === 'paused') && <Hud hud={hud} touch={touchMode} layout={profile.settings.hudLayout} />}

          {touchMode && engineRef.current && (phase === 'playing' || phase === 'countdown') && (
            <TouchControls
              engine={engineRef.current}
              settings={profile.settings}
              hud={hud}
              onToggleAutoShoot={() => updateProfile((p) => ({ ...p, settings: { ...p.settings, autoShoot: !p.settings.autoShoot } }))}
            />
          )}

          {phase === 'awaiting' && (
            <div className="overlay lock-overlay" onClick={retryLock}>
              <div className="lock-panel" onClick={(e) => e.stopPropagation()}>
                <div className="lock-icon">
                  <Icon name="mouse" size={30} />
                </div>
                <div className="eyebrow">MOUSE CAPTURE</div>
                <h2>Click to enter the arena</h2>
                <p>
                  Your cursor will be locked for precise aiming. Press <kbd>ESC</kbd> at any time to pause and release the mouse.
                </p>
                {lockMsg && (
                  <div className="lock-msg">
                    <Icon name="info" size={15} /> {lockMsg}
                  </div>
                )}
                <div className="lock-actions">
                  <button className="btn btn-primary btn-lg" onClick={retryLock}>
                    <Icon name="play" size={18} />
                    <span>CAPTURE MOUSE</span>
                  </button>
                  <button className="btn btn-ghost btn-md" onClick={cancelLock}>
                    <span>CANCEL</span>
                  </button>
                </div>
                <div className="lock-config">
                  {curMode.name} · {curDiff.name} · {WEAPONS[weaponForMode(profile.selected.mode, profile.selected.weapon)].name.toUpperCase()} · {curDiff.duration}s
                </div>
              </div>
            </div>
          )}

          {phase === 'paused' && (
            <PauseMenu
              hud={hud}
              lockMsg={lockMsg}
              onResume={retryLock}
              onRestart={startSession}
              onEnd={() => engineRef.current?.endEarly()}
              onQuit={() => navigate('menu')}
              touch={touchMode}
              sensitivity={touchMode ? profile.settings.touchSensitivity : profile.settings.sensitivity}
              onSensitivity={(v) =>
                updateProfile((p) => ({
                  ...p,
                  settings: touchMode ? { ...p.settings, touchSensitivity: v } : { ...p.settings, sensitivity: v },
                }))
              }
            />
          )}

          {phase === 'ended' && result && (
            <Results result={result} onRetry={startSession} onChangeMode={() => navigate('modes')} onMainMenu={() => navigate('menu')} />
          )}
        </>
      )}
    </div>
  );
}
