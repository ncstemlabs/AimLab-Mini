import { useState } from 'react';
import { CROSSHAIR_COLORS, DEFAULT_SETTINGS } from '../game/config';
import type { CrosshairSettings, Profile, Settings } from '../game/types';
import { Icon } from './icons';
import { Slider, Toggle, sfx } from './shared';

export function SettingsScreen({
  profile,
  updateProfile,
  onReset,
}: {
  profile: Profile;
  updateProfile: (fn: (p: Profile) => Profile) => void;
  onReset: () => void;
}) {
  const s = profile.settings;
  const c = s.crosshair;
  const [confirmReset, setConfirmReset] = useState(false);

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
            updateProfile((p) => ({ ...p, settings: { ...DEFAULT_SETTINGS, crosshair: { ...DEFAULT_SETTINGS.crosshair } } }));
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
