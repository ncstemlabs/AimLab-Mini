import { useState } from 'react';
import { CROSSHAIR_COLORS, defaultSettings } from '../game/config';
import { deviceLabel, resolveControlScheme, resolveQuality, type DeviceKind } from '../game/device';
import type { CrosshairSettings, Profile, Settings } from '../game/types';
import { Icon } from './icons';
import { Segmented, Slider, Toggle, sfx } from './shared';

export function SettingsScreen({
  profile,
  updateProfile,
  onReset,
  device,
}: {
  profile: Profile;
  updateProfile: (fn: (p: Profile) => Profile) => void;
  onReset: () => void;
  device: DeviceKind;
}) {
  const s = profile.settings;
  const c = s.crosshair;
  const [confirmReset, setConfirmReset] = useState(false);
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
          <Slider label="Field of view" value={s.fov} min={60} max={110} step={1} onChange={(v) => setSettings({ fov: Math.round(v) })} format={(v) => `${Math.round(v)}°`} hint="Vertical FOV. Lower is more zoomed in." />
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
            hint="Gently guides your crosshair toward a nearby target while you aim with touch, with a light slowdown on target. It never snaps or aims for you, and only runs during touch play."
          />
          <Toggle
            label="Auto-shoot"
            description="Fires automatically while your crosshair is on a valid target and stops when it leaves. Works with every weapon and respects fire rate, ammo and reloads. Off by default."
            checked={s.autoShoot}
            onChange={(v) => setSettings({ autoShoot: v })}
          />
          <div className="settings-note">
            <Icon name="info" size={13} /> During touch play you can switch Auto-shoot on or off at any time with the AUTO button beside the fire button.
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
            hint="Right-handed puts the joystick on the left and buttons on the right. Left-handed mirrors both sides."
          />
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
            <span className="chp-line" style={{ width: c.thickness, height: len, background: c.color, left: `calc(50% - ${c.thickness / 2}px)`, top: `calc(50% - ${c.gap + len}px)` }} />
            <span className="chp-line" style={{ width: c.thickness, height: len, background: c.color, left: `calc(50% - ${c.thickness / 2}px)`, top: `calc(50% + ${c.gap}px)` }} />
            <span className="chp-line" style={{ height: c.thickness, width: len, background: c.color, top: `calc(50% - ${c.thickness / 2}px)`, left: `calc(50% - ${c.gap + len}px)` }} />
            <span className="chp-line" style={{ height: c.thickness, width: len, background: c.color, top: `calc(50% - ${c.thickness / 2}px)`, left: `calc(50% + ${c.gap}px)` }} />
            {c.dot && <span className="chp-dot" style={{ background: c.color, width: Math.max(2, c.thickness), height: Math.max(2, c.thickness) }} />}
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
        </section>

        <section className="panel-card settings-card">
          <div className="panel-card-head">
            <h3>
              <Icon name="spark" size={16} /> Feedback
            </h3>
            <span>Feel & readability</span>
          </div>
          <Toggle label="Hit sounds" description="Crisp confirmation ticks on hit markers. Headshots ring higher." checked={s.hitSounds} onChange={(v) => setSettings({ hitSounds: v })} />
          <Toggle label="Screen shake" description="Short camera kick on shots. Scaled by weapon power." checked={s.screenShake} onChange={(v) => setSettings({ screenShake: v })} />
          <Toggle label="Damage numbers" description="Floating damage and score popups at the hit point." checked={s.damageNumbers} onChange={(v) => setSettings({ damageNumbers: v })} />
          <div className="settings-note">
            <Icon name="info" size={14} /> The crosshair gap grows with real weapon spread, so it always shows your true accuracy cone.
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
            hint={`Auto picks ${quality.toUpperCase()} on this ${deviceLabel(device).toLowerCase()}. Low caps render resolution, cuts particles and turns off extra lights; medium sits in between; high is full quality.`}
          />
          <div className="settings-note">
            <Icon name="info" size={13} /> Lower quality reduces heat and battery use on phones and tablets. No shadow maps are rendered at any quality level.
          </div>
        </section>

        <section className="panel-card settings-card settings-data">
          <div className="panel-card-head">
            <h3>
              <Icon name="shield" size={16} /> Local data
            </h3>
            <span>Stored in this browser only</span>
          </div>
          <p className="settings-copy">
            Your profile — settings, XP, unlocks, records and history — lives in LocalStorage. There is no account, no cloud sync and no backend. Clearing browser data removes it.
          </p>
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
    </div>
  );
}
