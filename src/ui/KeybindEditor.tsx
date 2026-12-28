import { useEffect, useState } from 'react';
import { DEFAULT_KEYBINDS, KEYBIND_ACTIONS, canBindKey, formatKey } from '../game/keybinds';
import type { KeybindAction, Keybinds } from '../game/types';
import { Icon } from './icons';
import { sfx } from './shared';

/** Click an action, press a key. Duplicate keys swap so every action keeps a binding. */
export function KeybindEditor({ keybinds, onChange }: { keybinds: Keybinds; onChange: (kb: Keybinds) => void }) {
  const [capture, setCapture] = useState<KeybindAction | null>(null);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    if (!capture) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Tab') return;
      e.preventDefault();
      e.stopPropagation();
      if (e.repeat) return;
      if (e.code === 'Escape') {
        setCapture(null);
        return;
      }
      if (!canBindKey(e.code)) {
        setNote('That key belongs to the browser. Pick a different key.');
        return;
      }
      const next: Keybinds = { ...keybinds };
      const owner = (Object.keys(next) as KeybindAction[]).find((a) => a !== capture && next[a] === e.code);
      if (owner) {
        next[owner] = keybinds[capture];
        const label = KEYBIND_ACTIONS.find((a) => a.action === owner)?.label ?? owner;
        setNote(`Swapped with ${label}.`);
      } else {
        setNote(null);
      }
      next[capture] = e.code;
      onChange(next);
      sfx.click();
      setCapture(null);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [capture, keybinds, onChange]);

  const groups: ('Movement' | 'Combat')[] = ['Movement', 'Combat'];

  return (
    <div className="keybind-editor">
      {groups.map((group) => (
        <div key={group} className="keybind-group">
          <div className="keybind-group-head">{group}</div>
          <div className="keybind-grid">
            {KEYBIND_ACTIONS.filter((a) => a.group === group).map((a) => {
              const listening = capture === a.action;
              return (
                <button
                  key={a.action}
                  type="button"
                  className={`keybind-row ${listening ? 'listening' : ''}`}
                  onClick={() => {
                    sfx.click();
                    setNote(null);
                    setCapture(listening ? null : a.action);
                  }}
                >
                  <span className="keybind-text">
                    <span className="keybind-label">{a.label}</span>
                    {a.hint && <span className="keybind-hint">{a.hint}</span>}
                  </span>
                  <kbd className={`keybind-key ${listening ? 'listening' : ''}`}>{listening ? 'PRESS A KEY…' : formatKey(keybinds[a.action])}</kbd>
                </button>
              );
            })}
          </div>
        </div>
      ))}
      <div className="keybind-foot">
        <span className="keybind-note">
          {capture ? note ?? 'Press ESC to cancel.' : note ?? 'Click a row, then press the new key. Mouse buttons stay on Fire and Aim. ESC pauses during mouse capture.'}
        </span>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => {
            sfx.back();
            setCapture(null);
            setNote(null);
            onChange({ ...DEFAULT_KEYBINDS });
          }}
        >
          <Icon name="refresh" size={13} /> <span>RESET KEYS</span>
        </button>
      </div>
    </div>
  );
}
