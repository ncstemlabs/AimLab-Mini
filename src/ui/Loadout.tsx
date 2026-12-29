import { useState } from 'react';
import {
  MODES,
  WEAPONS,
  WEAPON_CLASSES,
  WEAPON_CLASS_ORDER,
  getSkin,
  hexToCss,
  isFixedLoadout,
  isSkinUnlocked,
  levelInfo,
  weaponForMode,
  weaponsInClass,
} from '../game/config';
import type { Profile, WeaponClass, WeaponId } from '../game/types';
import { Icon, ModeIcon } from './icons';
import { Bar, sfx } from './shared';

function WeaponSilhouette({ id, body, secondary, accent }: { id: WeaponId; body: string; secondary: string; accent: string }) {
  const style = { ['--w-body' as string]: body, ['--w-sec' as string]: secondary, ['--w-acc' as string]: accent };
  const common = { className: 'ws-svg', viewBox: '0 0 460 160', style, 'aria-hidden': true as const };
  // One silhouette shape per class; color and kit details come from the equipped skin.
  const cls = WEAPONS[id].class;
  const look: WeaponId = cls === 'ar' ? 'lumen' : cls === 'smg' ? 'drift' : cls === 'marksman' ? 'tempo' : cls === 'cannon' ? 'ember' : 'zenith';
  if (look === 'lumen') {
    return (
      <svg {...common}>
        <rect className="ws-sec" x="24" y="68" width="70" height="9" rx="2" />
        <rect className="ws-sec" x="8" y="60" width="24" height="24" rx="3" />
        <rect className="ws-acc" x="10" y="65" width="6" height="14" rx="2" />
        <rect className="ws-body" x="88" y="62" width="100" height="28" rx="4" />
        <rect className="ws-acc" x="102" y="72" width="70" height="5" rx="2" />
        <rect className="ws-body" x="180" y="58" width="168" height="36" rx="5" />
        <path className="ws-sec" d="M342 62 L414 56 Q426 56 426 68 L426 86 Q426 96 414 96 L342 94 Z" />
        <rect className="ws-sec" x="408" y="52" width="16" height="52" rx="4" />
        <rect className="ws-sec" x="196" y="46" width="128" height="12" rx="3" />
        <rect className="ws-sec" x="238" y="20" width="12" height="28" rx="2" />
        <rect className="ws-sec" x="300" y="20" width="12" height="28" rx="2" />
        <rect className="ws-sec" x="236" y="16" width="78" height="8" rx="2" />
        <circle className="ws-acc" cx="275" cy="32" r="4.5" />
        <path className="ws-body" d="M218 92 L262 92 L254 154 L208 154 Z" />
        <path className="ws-acc" d="M212 130 L257 128 L256 136 L211 138 Z" />
        <path className="ws-sec" d="M312 94 L342 94 L330 146 L302 146 Z" />
        <path className="ws-sec" d="M268 98 Q282 116 304 110" fill="none" stroke="var(--w-sec)" strokeWidth="5" strokeLinecap="round" />
      </svg>
    );
  }
  if (look === 'tempo') {
    return (
      <svg {...common}>
        <rect className="ws-sec" x="12" y="70" width="160" height="8" rx="2" />
        <rect className="ws-body" x="4" y="63" width="34" height="22" rx="3" />
        <rect className="ws-acc" x="12" y="67" width="6" height="14" rx="2" />
        <rect className="ws-body" x="152" y="64" width="118" height="28" rx="4" />
        <rect className="ws-acc" x="164" y="74" width="92" height="5" rx="2" />
        <rect className="ws-body" x="262" y="58" width="140" height="38" rx="5" />
        <path className="ws-sec" d="M394 62 L440 58 Q452 58 452 70 L452 88 Q452 98 440 98 L394 96 Z" />
        <rect className="ws-sec" x="398" y="44" width="56" height="14" rx="5" />
        <rect className="ws-sec" x="440" y="52" width="14" height="54" rx="4" />
        <rect className="ws-body" x="198" y="34" width="114" height="18" rx="6" />
        <rect className="ws-sec" x="184" y="28" width="24" height="30" rx="4" />
        <rect className="ws-sec" x="304" y="32" width="22" height="24" rx="4" />
        <circle className="ws-acc" cx="187" cy="43" r="7" />
        <rect className="ws-sec" x="222" y="50" width="16" height="12" rx="2" />
        <rect className="ws-sec" x="282" y="50" width="16" height="12" rx="2" />
        <path className="ws-body" d="M276 96 L316 96 L308 150 L266 150 Z" />
        <path className="ws-acc" d="M271 130 L311 130 L310 138 L270 138 Z" />
        <path className="ws-sec" d="M344 96 L374 96 L360 148 L332 148 Z" />
        <rect className="ws-sec" x="386" y="69" width="22" height="7" rx="3" />
        <circle className="ws-acc" cx="402" cy="84" r="6" />
      </svg>
    );
  }
  if (look === 'ember') {
    return (
      <svg {...common}>
        <rect className="ws-sec" x="44" y="64" width="216" height="14" rx="3" />
        <path className="ws-body" d="M52 80 L236 80 L236 100 L96 100 Q64 100 52 86 Z" />
        <rect className="ws-body" x="214" y="54" width="108" height="48" rx="8" />
        <circle className="ws-sec" cx="270" cy="80" r="28" />
        <circle className="ws-body" cx="270" cy="80" r="20" />
        <circle className="ws-acc" cx="270" cy="80" r="6" />
        <rect className="ws-sec" x="46" y="54" width="16" height="10" rx="2" />
        <rect className="ws-acc" x="66" y="58" width="6" height="7" rx="1" />
        <path className="ws-sec" d="M304 62 L322 54 L330 66 L314 76 Z" />
        <path className="ws-body" d="M312 92 L356 92 Q374 98 366 122 L344 154 Q336 162 322 158 L298 150 Q290 142 300 126 Z" />
        <path className="ws-acc" d="M299 134 L358 124 L361 134 L302 144 Z" />
        <path d="M232 102 Q258 124 288 104" fill="none" stroke="var(--w-sec)" strokeWidth="5" strokeLinecap="round" />
        <rect className="ws-sec" x="258" y="98" width="5" height="17" rx="2" transform="rotate(18 260 100)" />
        <rect className="ws-acc" x="30" y="70" width="8" height="8" rx="1" />
      </svg>
    );
  }
  if (look === 'drift') {
    return (
      <svg {...common}>
        <rect className="ws-sec" x="34" y="70" width="88" height="9" rx="2" />
        <rect className="ws-body" x="16" y="62" width="32" height="24" rx="3" />
        <rect className="ws-body" x="108" y="60" width="82" height="30" rx="5" />
        <rect className="ws-acc" x="118" y="68" width="12" height="14" rx="2" />
        <rect className="ws-acc" x="140" y="68" width="12" height="14" rx="2" />
        <rect className="ws-acc" x="162" y="68" width="12" height="14" rx="2" />
        <rect className="ws-body" x="184" y="56" width="150" height="38" rx="5" />
        <rect className="ws-sec" x="214" y="42" width="92" height="12" rx="3" />
        <circle cx="258" cy="30" r="17" fill="none" stroke="var(--w-sec)" strokeWidth="5" />
        <circle className="ws-acc" cx="258" cy="30" r="4" />
        <rect className="ws-sec" x="334" y="63" width="54" height="7" rx="2" />
        <rect className="ws-sec" x="334" y="86" width="54" height="7" rx="2" />
        <rect className="ws-sec" x="382" y="52" width="14" height="54" rx="3" />
        <path className="ws-body" d="M216 94 L252 94 L248 158 L206 158 Z" />
        <path className="ws-acc" d="M210 140 L250 138 L249 146 L209 148 Z" />
        <rect className="ws-sec" x="142" y="88" width="24" height="46" rx="6" transform="rotate(-7 154 90)" />
        <path className="ws-sec" d="M302 94 L330 94 L318 140 L292 140 Z" />
        <path d="M264 100 Q278 116 298 108" fill="none" stroke="var(--w-sec)" strokeWidth="5" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <rect className="ws-sec" x="14" y="72" width="182" height="8" rx="2" />
      <rect className="ws-body" x="4" y="62" width="38" height="26" rx="3" />
      <rect className="ws-acc" x="10" y="66" width="6" height="18" rx="2" />
      <rect className="ws-acc" x="22" y="66" width="6" height="18" rx="2" />
      <rect className="ws-body" x="176" y="64" width="112" height="28" rx="4" />
      <rect className="ws-acc" x="192" y="74" width="82" height="5" rx="2" />
      <path d="M126 90 L146 98 L222 98" fill="none" stroke="var(--w-sec)" strokeWidth="6" strokeLinecap="round" />
      <rect className="ws-body" x="280" y="56" width="150" height="40" rx="5" />
      <rect className="ws-sec" x="352" y="60" width="96" height="20" rx="4" />
      <path className="ws-body" d="M352 82 L436 82 L450 120 L418 130 L406 100 L352 96 Z" />
      <rect className="ws-sec" x="438" y="54" width="16" height="78" rx="4" />
      <rect className="ws-sec" x="360" y="44" width="62" height="14" rx="5" />
      <rect className="ws-body" x="204" y="28" width="140" height="22" rx="8" />
      <rect className="ws-sec" x="182" y="22" width="32" height="34" rx="5" />
      <rect className="ws-sec" x="338" y="26" width="26" height="26" rx="5" />
      <circle className="ws-acc" cx="186" cy="39" r="8" />
      <rect className="ws-sec" x="232" y="48" width="18" height="12" rx="2" />
      <rect className="ws-sec" x="302" y="48" width="18" height="12" rx="2" />
      <rect className="ws-sec" x="262" y="16" width="20" height="14" rx="2" />
      <rect className="ws-body" x="306" y="94" width="46" height="32" rx="5" />
      <path className="ws-acc" d="M312 112 H346 V119 H312 Z" />
      <path className="ws-sec" d="M354 96 L382 96 L370 146 L344 146 Z" />
      <rect className="ws-sec" x="384" y="72" width="28" height="7" rx="3" />
      <circle className="ws-acc" cx="406" cy="82" r="7" />
    </svg>
  );
}

export function Loadout({ profile, updateProfile }: { profile: Profile; updateProfile: (fn: (p: Profile) => Profile) => void }) {
  const [viewWeapon, setViewWeapon] = useState<WeaponId>(profile.selected.weapon);
  const w = WEAPONS[viewWeapon];
  const level = levelInfo(profile.xp).level;
  const equippedSkinId = profile.skins[viewWeapon] ?? 'standard';
  const skin = getSkin(viewWeapon, equippedSkinId);
  const isStarting = profile.selected.weapon === viewWeapon;
  const trackingMode = isFixedLoadout(profile.selected.mode);

  const statRows: { label: string; value: number; accent?: boolean }[] = [
    { label: 'Damage', value: w.stats.damage },
    { label: 'Fire rate', value: w.stats.fireRate },
    { label: 'Accuracy', value: w.stats.accuracy },
    { label: 'Recoil control', value: w.stats.control },
    { label: 'Mobility', value: w.stats.mobility },
  ];

  return (
    <div className="page-inner loadout-page">
      <header className="screen-header">
        <div>
          <div className="eyebrow">WEAPON LOADOUT</div>
          <h1 className="screen-title">Choose your hardware</h1>
          <p className="screen-sub">Twenty weapons across five classes — four in each. Every gun has its own rate of fire, recoil, spread and damage. In a session you can switch between the four guns of your class with 1–4, Q/E or the mouse wheel. Tracking mode always deploys you with the Drift and unlimited ammo.</p>
        </div>
        <div className="mode-summary-chip">
          <span>{trackingMode ? 'TRACKING LOADOUT' : 'STARTING WEAPON'}</span>
          <strong>{WEAPONS[weaponForMode(profile.selected.mode, profile.selected.weapon)].name}{trackingMode ? ' · ∞' : ''}</strong>
        </div>
      </header>

      <div className="class-tabs" role="tablist" aria-label="Weapon classes">
        {WEAPON_CLASS_ORDER.map((cls) => {
          const active = cls === w.class;
          return (
            <button
              key={cls}
              type="button"
              role="tab"
              aria-selected={active}
              className={`class-tab ${active ? 'active' : ''}`}
              onMouseEnter={() => sfx.hover()}
              onClick={() => {
                if (active) return;
                sfx.click();
                setViewWeapon(weaponsInClass(cls)[0]);
              }}
            >
              <strong>{WEAPON_CLASSES[cls].name}</strong>
              <span>{weaponsInClass(cls).length} guns · {WEAPON_CLASSES[cls].short}</span>
            </button>
          );
        })}
      </div>

      <div className="class-strip">
        <strong>{WEAPON_CLASSES[w.class].name}</strong>
        <span>{WEAPON_CLASSES[w.class].blurb}</span>
      </div>

      <div className="loadout-layout">
        <div className="weapon-list" role="listbox" aria-label={`${WEAPON_CLASSES[w.class].name} in this class`}>
          {weaponsInClass(w.class).map((id) => {
            const wd = WEAPONS[id];
            const sel = id === viewWeapon;
            return (
              <button
                key={id}
                role="option"
                aria-selected={sel}
                className={`weapon-row ${sel ? 'selected' : ''}`}
                onMouseEnter={() => sfx.hover()}
                onClick={() => {
                  sfx.click();
                  setViewWeapon(id);
                }}
              >
                <span className="weapon-row-slot">{wd.slot}</span>
                <span className="weapon-row-main">
                  <span className="weapon-row-name">{wd.name}</span>
                  <span className="weapon-row-role">{wd.role}</span>
                </span>
                <span className="weapon-row-tags">
                  <span className={`tag ${wd.auto ? 'tag-auto' : 'tag-semi'}`}>{wd.auto ? 'AUTO' : 'SEMI'}</span>
                  {profile.selected.weapon === id && <span className="tag tag-start">START</span>}
                </span>
              </button>
            );
          })}
        </div>

        <div className="weapon-detail">
          <div className="weapon-hero">
            <div className="weapon-hero-glow" style={{ background: `radial-gradient(closest-side, ${hexToCss(skin.accent)}33, transparent)` }} />
            <WeaponSilhouette id={viewWeapon} body={hexToCss(skin.body)} secondary={hexToCss(skin.secondary)} accent={hexToCss(skin.accent)} />
            <div className="weapon-hero-title">
              <div>
                <div className="eyebrow">
                  {WEAPON_CLASSES[w.class].short} · SLOT {w.slot}
                  {w.role.toUpperCase() !== WEAPON_CLASSES[w.class].short ? ` · ${w.role.toUpperCase()}` : ''}
                </div>
                <h2>{w.name}</h2>
              </div>
              <div className="weapon-hero-skin">
                <span className="skin-dot" style={{ background: hexToCss(skin.accent), boxShadow: `0 0 12px ${hexToCss(skin.accent)}` }} />
                {skin.name}
              </div>
            </div>
          </div>

          <p className="weapon-desc">{w.description}</p>

          <div className="weapon-specs">
            <div className="weapon-stats">
              {statRows.map((s) => (
                <div key={s.label} className="stat-row">
                  <span className="stat-label">{s.label}</span>
                  <Bar value={s.value} color={hexToCss(skin.accent)} />
                  <span className="stat-num">{s.value}</span>
                </div>
              ))}
            </div>
            <div className="weapon-numbers">
              <div>
                <span>FIRE RATE</span>
                <strong>{w.rpm} RPM</strong>
              </div>
              <div>
                <span>DAMAGE</span>
                <strong>
                  {w.damage} <em>×{w.headMult.toFixed(2)} HS</em>
                </strong>
              </div>
              <div>
                <span>MAGAZINE</span>
                <strong>{w.magSize} RDS</strong>
              </div>
              <div>
                <span>RELOAD</span>
                <strong>{w.reloadTime.toFixed(2)}s</strong>
              </div>
              <div>
                <span>ADS ZOOM</span>
                <strong>{(1 / w.adsZoom).toFixed(1)}×</strong>
              </div>
              <div>
                <span>{w.scoped ? 'SPREAD (SCOPED)' : 'SPREAD (ADS)'}</span>
                <strong>{w.scoped ? '0.00°' : `${w.adsSpread.toFixed(2)}°`}</strong>
              </div>
            </div>
          </div>

          <div className="weapon-tags-row">
            <span className="weapon-tags-label">BEST FOR</span>
            {w.bestFor.map((mid) => (
              <span key={mid} className="mode-chip">
                <ModeIcon mode={mid} size={13} /> {MODES[mid].name}
              </span>
            ))}
            <span className="weapon-tags-label" style={{ marginLeft: 'auto' }}>
              {w.scoped ? `RIGHT-CLICK RAISES ${(1 / w.adsZoom).toFixed(1)}× SCOPE` : 'RIGHT-CLICK TO AIM'}
            </span>
          </div>

          <div className="skins-block">
            <div className="skins-head">
              <span className="eyebrow">SKINS · EARNED BY LEVELING UP</span>
              <span className="skins-note">No purchases. Skins unlock through play.</span>
            </div>
            <div className="skin-grid">
              {w.skins.map((s) => {
                const unlocked = isSkinUnlocked(s.unlockLevel, level);
                const equipped = s.id === equippedSkinId;
                return (
                  <button
                    key={s.id}
                    className={`skin-card ${equipped ? 'equipped' : ''} ${unlocked ? '' : 'locked'}`}
                    disabled={!unlocked}
                    onMouseEnter={() => unlocked && sfx.hover()}
                    onClick={() => {
                      if (!unlocked) return;
                      sfx.click();
                      updateProfile((p) => ({ ...p, skins: { ...p.skins, [viewWeapon]: s.id } }));
                    }}
                  >
                    <span className="skin-swatch" style={{ background: `linear-gradient(135deg, ${hexToCss(s.body)} 0%, ${hexToCss(s.secondary)} 100%)` }}>
                      <span className="skin-stripe" style={{ background: hexToCss(s.accent), boxShadow: `0 0 10px ${hexToCss(s.accent)}` }} />
                      {equipped && (
                        <span className="skin-badge">
                          <Icon name="check" size={12} />
                        </span>
                      )}
                      {!unlocked && (
                        <span className="skin-badge skin-badge-lock">
                          <Icon name="lock" size={12} />
                        </span>
                      )}
                    </span>
                    <span className="skin-meta">
                      <span className="skin-name">{s.name}</span>
                      <span className="skin-sub">{unlocked ? (equipped ? 'Equipped' : 'Unlocked') : `Unlocks at level ${s.unlockLevel}`}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="weapon-actions">
            <button
              className={`btn ${isStarting ? 'btn-secondary' : 'btn-primary'} btn-lg`}
              onMouseEnter={() => sfx.hover()}
              onClick={() => {
                if (isStarting) return;
                sfx.click();
                updateProfile((p) => ({ ...p, selected: { ...p.selected, weapon: viewWeapon } }));
              }}
            >
              <Icon name={isStarting ? 'check' : 'target'} size={18} />
              <span>{isStarting ? 'CURRENT STARTING WEAPON' : 'SET AS STARTING WEAPON'}</span>
            </button>
            <span className="weapon-actions-note">
              {trackingMode
                ? 'Tracking mode fixes your loadout to the Drift with unlimited ammo. Pick another mode to deploy with the four guns of your chosen class.'
                : `Your starting weapon sets the class. All four ${WEAPON_CLASSES[w.class].name.toLowerCase()} stay available in-session — press 1–4, Q/E or scroll to switch.`}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
