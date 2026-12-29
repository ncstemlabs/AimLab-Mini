import { useEffect, useRef, useState } from 'react';
import { CROSSHAIR_COLORS, defaultSettings } from '../game/config';
import { deviceLabel, resolveControlScheme, resolveQuality, type DeviceKind } from '../game/device';
import type { CrosshairSettings, Profile, Settings } from '../game/types';
import { Icon } from './icons';
import { Segmented, Slider, Toggle, sfx } from './shared';
import { KeybindEditor } from './KeybindEditor';
import { TouchLayoutEditor } from './TouchLayoutEditor';

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

// Browsers fire beforeinstallprompt once, often on the first page load long before Settings opens.
// Keep the event at module scope so the Install card can always use it.
let deferredInstall: InstallPromptEvent | null = null;
const installWatchers = new Set<(evt: InstallPromptEvent | null) => void>();
function setDeferredInstall(evt: InstallPromptEvent | null) {
  deferredInstall = evt;
  installWatchers.forEach((w) => w(evt));
}
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    setDeferredInstall(e as InstallPromptEvent);
  });
  window.addEventListener('appinstalled', () => setDeferredInstall(null));
}

function InstallCard() {
  const [evt, setEvt] = useState<InstallPromptEvent | null>(deferredInstall);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    installWatchers.add(setEvt);
    setEvt(deferredInstall);
    const onInstalled = () => {
      setInstalled(true);
      setEvt(null);
    };
    window.addEventListener('appinstalled', onInstalled);
    const standalone =
      (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
      (navigator as unknown as { standalone?: boolean }).standalone === true;
    if (standalone) setInstalled(true);
    return () => {
      installWatchers.delete(setEvt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const ua = navigator.userAgent;
  const ios = /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);

  return (
    <section className="panel-card settings-card settings-install">
      <div className="panel-card-head">
        <h3>
          <Icon name="install" size={16} /> Install app
        </h3>
        <span>Home screen & offline</span>
      </div>
      {installed ? (
        <p className="settings-copy">VECTOR is installed on this device. It opens full screen from its own icon and keeps working without a network connection.</p>
      ) : (
        <>
          <p className="settings-copy">
            Add VECTOR to your home screen. It opens full screen with its own icon, and after the first visit it loads without a network connection.
          </p>
          {evt ? (
            <button
              type="button"
              className="btn btn-primary btn-md"
              onClick={async () => {
                sfx.click();
                const prompt = evt;
                // A prompt event works once: consume it either way.
                setDeferredInstall(null);
                try {
                  await prompt.prompt();
                  const choice = await prompt.userChoice;
                  if (choice.outcome === 'accepted') setInstalled(true);
                } catch {
                  /* the browser can reject a stale prompt; the manual steps below still apply */
                }
                setEvt(null);
              }}
            >
              <Icon name="install" size={15} /> <span>INSTALL VECTOR</span>
            </button>
          ) : (
            <div className="settings-note">
              <Icon name="info" size={13} />{' '}
              {ios
                ? 'On iPhone and iPad: tap Share, then Add to Home Screen.'
                : 'Open the browser menu, then pick Install app or Add to Home screen.'}
            </div>
          )}
        </>
      )}
      <p className="settings-copy settings-copy-small">Progress, settings and records stay in this browser on this device.</p>
    </section>
  );
}

const CROSSHAIR_PRESETS: { id: string; label: string; values: Partial<CrosshairSettings> }[] = [
  { id: 'classic', label: 'CLASSIC', values: { length: 10, thickness: 2, gap: 5, dot: true } },
  { id: 'fine', label: 'FINE DOT', values: { length: 4, thickness: 1, gap: 8, dot: true } },
  { id: 'bold', label: 'BOLD', values: { length: 14, thickness: 3, gap: 6, dot: false } },
];

export function SettingsScreen({
  profile,
  updateProfile,
  onReset,
  onReplaceProfile,
  device,
}: {
  profile: Profile;
  updateProfile: (fn: (p: Profile) => Profile) => void;
  onReset: () => void;
  onReplaceProfile: (profile: Profile) => void;
  device: DeviceKind;
}) {
  const s = profile.settings;
  const c = s.crosshair;
  const [confirmReset, setConfirmReset] = useState(false);
  const [layoutOpen, setLayoutOpen] = useState(false);
  const [dataMsg, setDataMsg] = useState<string | null>(null);
  const [pendingImport, setPendingImport] = useState<Profile | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const exportData = () => {
    try {
      const blob = new Blob([JSON.stringify(profile, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const stamp = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = `vector-profile-${stamp}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      // Keep the blob URL alive long enough for slower mobile browsers to start the download.
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
      setPendingImport(null);
      setDataMsg('Download started. Look for the backup file in your Downloads folder.');
    } catch {
      setDataMsg('This browser could not start the backup download.');
    }
  };

  const importData = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed: unknown = JSON.parse(String(reader.result));
        // A real backup has a numeric profile version plus settings, stats and records objects.
        // Anything else is rejected before it can overwrite the current profile.
        const obj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
        const okShape =
          obj(parsed) && typeof parsed.version === 'number' && obj(parsed.settings) && obj(parsed.stats) && obj(parsed.records);
        if (!okShape) {
          setPendingImport(null);
          setDataMsg('That file is not a VECTOR backup. Nothing was changed.');
          return;
        }
        setPendingImport(parsed as unknown as Profile);
        setDataMsg(null);
      } catch {
        setPendingImport(null);
        setDataMsg('That file is not a VECTOR backup. Nothing was changed.');
      }
    };
    reader.onerror = () => setDataMsg('The browser could not read that file.');
    reader.readAsText(file);
  };
  const activeScheme = resolveControlScheme(s.controlScheme, device);
  const quality = resolveQuality(s.graphicsQuality, device);
  const deviceIcon = device === 'mobile' ? 'phone' : device === 'tablet' ? 'tablet' : 'monitor';

  const setSettings = (patch: Partial<Settings>) => updateProfile((p) => ({ ...p, settings: { ...p.settings, ...patch } }));
  const setCross = (patch: Partial<CrosshairSettings>) => updateProfile((p) => ({ ...p, settings: { ...p.settings, crosshair: { ...p.settings.crosshair, ...patch } } }));

  const pct = (v: number) => `${Math.round(v * 100)}%`;
  const len = c.length * 1.3;

  return (
    <div className="page-inner settings-page">
      <header className="screen-header">
        <div>
          <div className="eyebrow">SETTINGS</div>
          <h1 className="screen-title">Tune your setup</h1>
          <p className="screen-sub">Changes apply instantly and are saved on this device.</p>
        </div>
        <button
          className="btn btn-ghost btn-sm"
          onMouseEnter={() => sfx.hover()}
          onClick={() => {
            sfx.back();
            updateProfile((p) => ({ ...p, settings: defaultSettings(device) }));
          }}
        >
          <Icon name="refresh" size={14} /> <span>RESTORE DEFAULTS</span>
        </button>
      </header>

      <div className="settings-grid">
        <section className="panel-card settings-card">
          <div className="panel-card-head">
            <h3>
              <Icon name="mouse" size={16} /> Aim
            </h3>
            <span>Mouse & camera</span>
          </div>
          <Slider label="Mouse sensitivity" value={s.sensitivity} min={0.1} max={3} step={0.01} onChange={(v) => setSettings({ sensitivity: v })} format={(v) => v.toFixed(2)} hint="Raw mouse input. No smoothing or acceleration." />
          <Slider label="ADS sensitivity" value={s.adsSensitivity} min={0.2} max={1.8} step={0.05} onChange={(v) => setSettings({ adsSensitivity: v })} format={(v) => `×${v.toFixed(2)}`} hint="Extra multiplier while aiming down sights. Scales with zoom." />
          <Slider label="Field of view" value={s.fov} min={60} max={110} step={1} onChange={(v) => setSettings({ fov: Math.round(v) })} format={(v) => `${Math.round(v)}°`} hint="Vertical FOV in landscape. Lower is more zoomed in. When a phone is held upright, touch play widens the view so targets stay on screen." />
          <div className="settings-note">
            <Icon name="info" size={13} /> Turn a phone sideways before a session for the widest view. Portrait play gets a wider vertical view and remembers your choice.
          </div>
        </section>

        <section className="panel-card settings-card settings-controls">
          <div className="panel-card-head">
            <h3>
              <Icon name={deviceIcon} size={16} /> Controls
            </h3>
            <span>Device-aware setup</span>
          </div>
          <div className="device-row">
            <span className="device-badge">
              <Icon name={deviceIcon} size={15} /> {deviceLabel(device)} detected
            </span>
            <span className="device-active">Active: {activeScheme === 'touch' ? 'Touch controls' : 'Keyboard + mouse'}</span>
          </div>
          <Segmented
            label="Control scheme"
            value={s.controlScheme}
            onChange={(v) => setSettings({ controlScheme: v })}
            options={[
              { value: 'auto', label: 'AUTO' },
              { value: 'touch', label: 'TOUCH' },
              { value: 'desktop', label: 'KEYBOARD + MOUSE' },
            ]}
            hint={
              s.controlScheme === 'auto'
                ? `Auto uses ${device === 'desktop' ? 'keyboard + mouse' : 'touch controls'} on this device. Pick either scheme to override it.`
                : 'Manual override. Touch shows on-screen controls; keyboard + mouse captures the pointer.'
            }
          />
          <Segmented
            label="Aim assist"
            value={s.aimAssist}
            onChange={(v) => setSettings({ aimAssist: v })}
            options={[
              { value: 'off', label: 'OFF' },
              { value: 'low', label: 'LOW' },
              { value: 'medium', label: 'MEDIUM' },
              { value: 'high', label: 'HIGH' },
            ]}
            hint="Gently guides your crosshair toward a nearby target while you aim with touch, with a light slowdown on target. It never snaps or aims for you, backs off during fast flicks, and only runs during touch play."
          />
          <Toggle
            label="Auto-shoot"
            description="Fires automatically while your crosshair is on a valid target and stops when it leaves. Works with every weapon and respects fire rate, ammo and reloads. Off by default."
            checked={s.autoShoot}
            onChange={(v) => setSettings({ autoShoot: v })}
          />
          <Toggle
            label="Toggle ADS"
            description="Right-click raises your sights and keeps them up. Right-click again to lower them. Works for every weapon, including scopes. Off by default."
            checked={s.adsToggle}
            onChange={(v) => setSettings({ adsToggle: v })}
          />
          <Toggle
            label="Skip countdown"
            description="Start live play the moment the mouse is captured or the touch session begins. No 3-2-1 countdown. Useful for repeat runs."
            checked={s.skipCountdown}
            onChange={(v) => setSettings({ skipCountdown: v })}
          />
          <div className="settings-note">
            <Icon name="info" size={13} /> Assisted runs (touch play with aim assist or auto-shoot) never overwrite clean records. They keep their own best scores, shown in Stats. During touch play, AUTO is a button on screen.
          </div>
        </section>

        <section className="panel-card settings-card settings-touch">
          <div className="panel-card-head">
            <h3>
              <Icon name="touch" size={16} /> Touch controls
            </h3>
            <span>{activeScheme === 'touch' ? 'Active now' : 'Used with Touch scheme'}</span>
          </div>
          <Slider label="Touch sensitivity" value={s.touchSensitivity} min={0.3} max={2.5} step={0.05} onChange={(v) => setSettings({ touchSensitivity: v })} format={(v) => v.toFixed(2)} hint="Drag-to-look speed on the aim area." />
          <Slider label="Touch ADS sensitivity" value={s.touchAdsSensitivity} min={0.2} max={1.8} step={0.05} onChange={(v) => setSettings({ touchAdsSensitivity: v })} format={(v) => `×${v.toFixed(2)}`} hint="Extra drag multiplier while aiming down sights or using a scope. Scales with zoom." />
          <Slider label="Joystick size" value={s.joystickSize} min={0.7} max={1.5} step={0.05} onChange={(v) => setSettings({ joystickSize: v })} format={(v) => `×${v.toFixed(2)}`} />
          <Slider label="Button size" value={s.buttonSize} min={0.7} max={1.5} step={0.05} onChange={(v) => setSettings({ buttonSize: v })} format={(v) => `×${v.toFixed(2)}`} />
          <Slider label="Button opacity" value={s.buttonOpacity} min={0.25} max={1} step={0.01} onChange={(v) => setSettings({ buttonOpacity: v })} format={pct} hint="Translucent controls keep the arena visible. Buttons become solid while pressed." />
          <Segmented
            label="Control layout"
            value={s.touchLayout}
            onChange={(v) => setSettings({ touchLayout: v })}
            options={[
              { value: 'right', label: 'RIGHT-HANDED' },
              { value: 'left', label: 'LEFT-HANDED' },
            ]}
            hint="Right-handed puts the move zone and buttons on the left and right. Left-handed mirrors the sides. The joystick floats to your thumb inside the move zone."
          />
          <Segmented
            label="Button preset"
            value={s.touchButtonPreset}
            onChange={(v) => setSettings({ touchButtonPreset: v, touchButtonPos: v === 'custom' ? s.touchButtonPos : {} })}
            options={[
              { value: 'default', label: 'STANDARD' },
              { value: 'compact', label: 'COMPACT' },
              { value: 'claw', label: 'CLAW' },
              { value: 'custom', label: 'CUSTOM' },
            ]}
            hint="Standard is a balanced cluster. Compact pulls buttons in for small screens. Claw puts upper buttons under your index fingers. Custom uses positions you set yourself."
          />
          <div className="settings-action-row">
            <button
              type="button"
              className="btn btn-secondary btn-md"
              onClick={() => {
                sfx.click();
                setLayoutOpen(true);
              }}
            >
              <Icon name="layout" size={15} /> <span>MOVE BUTTONS</span>
            </button>
            <span className="settings-action-note">Drag every touch button — FIRE, AIM, AUTO, JUMP, RELOAD, SWAP, CROUCH, SLIDE and PAUSE — to the spot you like. Sizes stay the same.</span>
          </div>
          <Segmented
            label="HUD layout"
            value={s.hudLayout}
            onChange={(v) => setSettings({ hudLayout: v })}
            options={[
              { value: 'standard', label: 'STANDARD' },
              { value: 'compact', label: 'COMPACT' },
            ]}
            hint="Compact hides keyboard hints and weapon slots for a cleaner view. Touch play always uses the compact HUD."
          />
        </section>

        <section className="panel-card settings-card settings-keybinds">
          <div className="panel-card-head">
            <h3>
              <Icon name="keyboard" size={16} /> Keybinds
            </h3>
            <span>Keyboard</span>
          </div>
          <KeybindEditor keybinds={s.keybinds} onChange={(kb) => setSettings({ keybinds: kb })} />
          <div className="settings-note">
            <Icon name="info" size={13} /> Weapon slots 1–4 pick guns inside the current weapon class. Q and E cycle through that class too. Keybinds also work during touch play, for example on a tablet with a keyboard.
          </div>
        </section>

        <section className="panel-card settings-card">
          <div className="panel-card-head">
            <h3>
              <Icon name="precision" size={16} /> Crosshair
            </h3>
            <span>Live preview</span>
          </div>
          <div className="ch-preview" aria-hidden="true">
            <div className="chp-grid" />
            <div className="chp-ring" />
            {(() => {
              const outline = c.outline ? '0 0 0 1px rgba(0,0,0,0.7)' : 'none';
              return (
                <>
                  <span className="chp-line" style={{ width: c.thickness, height: len, background: c.color, left: `calc(50% - ${c.thickness / 2}px)`, top: `calc(50% - ${c.gap + len}px)`, boxShadow: outline }} />
                  <span className="chp-line" style={{ width: c.thickness, height: len, background: c.color, left: `calc(50% - ${c.thickness / 2}px)`, top: `calc(50% + ${c.gap}px)`, boxShadow: outline }} />
                  <span className="chp-line" style={{ height: c.thickness, width: len, background: c.color, top: `calc(50% - ${c.thickness / 2}px)`, left: `calc(50% - ${c.gap + len}px)`, boxShadow: outline }} />
                  <span className="chp-line" style={{ height: c.thickness, width: len, background: c.color, top: `calc(50% - ${c.thickness / 2}px)`, left: `calc(50% + ${c.gap}px)`, boxShadow: outline }} />
                  {c.dot && <span className="chp-dot" style={{ background: c.color, width: Math.max(2, c.thickness), height: Math.max(2, c.thickness), boxShadow: outline }} />}
                </>
              );
            })()}
          </div>
          <div className="preset-row">
            <span className="swatches-label">PRESETS</span>
            {CROSSHAIR_PRESETS.map((p) => {
              const active = p.values.length === c.length && p.values.thickness === c.thickness && p.values.gap === c.gap && p.values.dot === c.dot;
              return (
                <button
                  key={p.id}
                  type="button"
                  className={`btn btn-ghost btn-sm preset-btn ${active ? 'active' : ''}`}
                  aria-pressed={active}
                  onClick={() => {
                    sfx.click();
                    setCross({ ...p.values });
                  }}
                >
                  <span>{p.label}</span>
                </button>
              );
            })}
          </div>
          <div className="swatches">
            <span className="swatches-label">COLOR</span>
            {CROSSHAIR_COLORS.map((col) => (
              <button
                key={col}
                type="button"
                aria-label={`Crosshair color ${col}`}
                className={`swatch ${c.color.toLowerCase() === col.toLowerCase() ? 'active' : ''}`}
                style={{ background: col }}
                onClick={() => {
                  sfx.toggle(true);
                  setCross({ color: col });
                }}
              />
            ))}
            <label className="swatch swatch-custom" title="Custom color">
              <input type="color" value={c.color} onChange={(e) => setCross({ color: e.target.value })} aria-label="Custom crosshair color" />
              <span style={{ background: c.color }} />
            </label>
          </div>
          <div className="cross-sliders">
            <Slider label="Line length" value={c.length} min={2} max={18} step={1} onChange={(v) => setCross({ length: Math.round(v) })} format={(v) => `${Math.round(v)} px`} />
            <Slider label="Line thickness" value={c.thickness} min={1} max={5} step={1} onChange={(v) => setCross({ thickness: Math.round(v) })} format={(v) => `${Math.round(v)} px`} />
            <Slider label="Center gap" value={c.gap} min={0} max={16} step={1} onChange={(v) => setCross({ gap: Math.round(v) })} format={(v) => `${Math.round(v)} px`} />
          </div>
          <Toggle label="Center dot" description="Adds a precise dot at the exact aim point." checked={c.dot} onChange={(v) => setCross({ dot: v })} />
          <Toggle label="Outline" description="Adds a thin dark edge behind every crosshair line and dot. Keeps the crosshair readable on bright walls, flashes and smoke." checked={c.outline} onChange={(v) => setCross({ outline: v })} />
        </section>

        <section className="panel-card settings-card">
          <div className="panel-card-head">
            <h3>
              <Icon name="spark" size={16} /> Feedback
            </h3>
            <span>Feel & readability</span>
          </div>
          <Toggle label="Hit sounds" description="Crisp confirmation ticks on hit markers. Headshots ring higher." checked={s.hitSounds} onChange={(v) => setSettings({ hitSounds: v })} />
          <Toggle label="Vibration" description="Short haptic pulse on touch fire, hits, kills and jumps. Stronger on headshots and kills. Needs a phone or tablet that supports vibration." checked={s.vibration} onChange={(v) => setSettings({ vibration: v })} />
          <Toggle label="Screen shake" description="Short camera kick on shots. Scaled by weapon power." checked={s.screenShake} onChange={(v) => setSettings({ screenShake: v })} />
          <Toggle label="Damage numbers" description="Floating damage and score popups at the hit point." checked={s.damageNumbers} onChange={(v) => setSettings({ damageNumbers: v })} />
          <div className="settings-note">
            <Icon name="info" size={14} /> The crosshair gap grows with real weapon spread, so it always shows your true accuracy cone. Crouching and sliding tighten it.
          </div>
        </section>

        <section className="panel-card settings-card">
          <div className="panel-card-head">
            <h3>
              <Icon name="volume" size={16} /> Audio
            </h3>
            <span>Four independent channels</span>
          </div>
          <Slider label="Master volume" value={s.volMaster} min={0} max={1} step={0.01} onChange={(v) => setSettings({ volMaster: v })} format={pct} />
          <Slider label="Weapons & feedback" value={s.volWeapons} min={0} max={1} step={0.01} onChange={(v) => setSettings({ volWeapons: v })} format={pct} />
          <Slider label="UI sounds" value={s.volUi} min={0} max={1} step={0.01} onChange={(v) => setSettings({ volUi: v })} format={pct} />
          <Slider label="Ambient sound" value={s.volAmbient} min={0} max={1} step={0.01} onChange={(v) => setSettings({ volAmbient: v })} format={pct} />
        </section>

        <section className="panel-card settings-card settings-graphics">
          <div className="panel-card-head">
            <h3>
              <Icon name="cpu" size={16} /> Graphics
            </h3>
            <span>Performance</span>
          </div>
          <Segmented
            label="Graphics quality"
            value={s.graphicsQuality}
            onChange={(v) => setSettings({ graphicsQuality: v })}
            options={[
              { value: 'auto', label: 'AUTO' },
              { value: 'low', label: 'LOW' },
              { value: 'medium', label: 'MEDIUM' },
              { value: 'high', label: 'HIGH' },
            ]}
            hint={`Auto picks ${quality.toUpperCase()} on this ${deviceLabel(device).toLowerCase()}. Low caps render resolution, cuts particles, turns off extra lights and skips shot smoke; medium adds more particles, the camera light, powder smoke, side light glare and anamorphic streaks; high adds soft sun shadows and HDR bloom that makes ceiling panels and white cores really glow. Every tier gets environment reflections, a floor normal map, camera lens flare, haze, contact shadows, light shafts, brass casings and scorch decals.`}
          />
          <Toggle label="Show FPS" description="Shows frame rate and the current quality tier under the mode card during play and in the pause menu." checked={s.showFps} onChange={(v) => setSettings({ showFps: v })} />
          <div className="settings-note">
            <Icon name="info" size={13} /> Auto quality watches real frame time. If frames stay slow it steps down one tier at a time (high → medium → low) and it steps back up when there is headroom. Menus render at 30 FPS to save battery.
          </div>
        </section>

        <InstallCard />

        <section className="panel-card settings-card settings-data">
          <div className="panel-card-head">
            <h3>
              <Icon name="shield" size={16} /> Local data
            </h3>
            <span>Stored in this browser only</span>
          </div>
          <p className="settings-copy">
            Your profile — settings, XP, unlocks, records and history — lives in LocalStorage. There is no account, no cloud sync and no backend. Clearing browser data removes it. Save a backup file to move your profile to another device or browser.
          </p>
          <div className="settings-action-row">
            <button
              type="button"
              className="btn btn-secondary btn-md"
              onMouseEnter={() => sfx.hover()}
              onClick={() => {
                sfx.click();
                exportData();
              }}
            >
              <Icon name="download" size={15} /> <span>EXPORT BACKUP</span>
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-md"
              onMouseEnter={() => sfx.hover()}
              onClick={() => {
                sfx.click();
                fileRef.current?.click();
              }}
            >
              <Icon name="upload" size={15} /> <span>IMPORT BACKUP</span>
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".json,application/json"
              className="file-hidden"
              aria-label="Import VECTOR backup file"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (f) importData(f);
              }}
            />
          </div>
          {pendingImport && (
            <div className="confirm-box">
              <div className="confirm-text">
                <strong>Load this backup?</strong>
                <span>Your current XP, records, skins and settings will be replaced by the backup file. This cannot be undone.</span>
              </div>
              <div className="confirm-actions">
                <button
                  type="button"
                  className="btn btn-primary btn-md"
                  onClick={() => {
                    sfx.toggle(true);
                    onReplaceProfile(pendingImport);
                    setPendingImport(null);
                    setDataMsg('Backup loaded. Your progress and settings are restored.');
                  }}
                >
                  <span>YES, LOAD BACKUP</span>
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-md"
                  onClick={() => {
                    sfx.back();
                    setPendingImport(null);
                    setDataMsg('Import cancelled. Nothing was changed.');
                  }}
                >
                  <span>CANCEL</span>
                </button>
              </div>
            </div>
          )}
          {dataMsg && !pendingImport && (
            <div className="settings-note" role="status">
              <Icon name="info" size={13} /> {dataMsg}
            </div>
          )}
          {!confirmReset ? (
            <button
              className="btn btn-danger btn-md"
              onMouseEnter={() => sfx.hover()}
              onClick={() => {
                sfx.click();
                setConfirmReset(true);
              }}
            >
              <Icon name="refresh" size={15} /> <span>RESET ALL PROGRESS</span>
            </button>
          ) : (
            <div className="confirm-box">
              <div className="confirm-text">
                <strong>Erase everything?</strong>
                <span>All XP, levels, skins, records and settings will be deleted. This cannot be undone.</span>
              </div>
              <div className="confirm-actions">
                <button
                  className="btn btn-danger btn-md"
                  onClick={() => {
                    sfx.click();
                    onReset();
                    setConfirmReset(false);
                  }}
                >
                  <span>YES, RESET</span>
                </button>
                <button
                  className="btn btn-ghost btn-md"
                  onClick={() => {
                    sfx.back();
                    setConfirmReset(false);
                  }}
                >
                  <span>CANCEL</span>
                </button>
              </div>
            </div>
          )}
        </section>
      </div>

      {layoutOpen && (
        <TouchLayoutEditor settings={s} update={setSettings} onClose={() => setLayoutOpen(false)} />
      )}
    </div>
  );
}
