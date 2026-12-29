import * as THREE from 'three';
import type { Settings } from './types';

/**
 * Screen-space feedback layer rendered with plain DOM for crispness and speed:
 * dynamic crosshair, hitmarker, scope overlay, damage numbers, toasts, countdown.
 */
export class HudFX {
  private layer: HTMLDivElement;
  private ch: HTMLDivElement;
  private hm: HTMLDivElement;
  private scope: HTMLDivElement;
  private floaters: HTMLDivElement;
  private toasts: HTMLDivElement;
  private countdownEl: HTMLDivElement;
  private countdownSub: HTMLDivElement;
  private hurtEl: HTMLDivElement;
  private hurtDirEl: HTMLDivElement;
  private bannerEl: HTMLDivElement;
  private bannerTimeout = 0;
  private hmTimeout = 0;
  private missTimeout = 0;
  private hurtTimeout = 0;
  private projected = new THREE.Vector3();

  constructor(container: HTMLElement) {
    this.layer = document.createElement('div');
    this.layer.className = 'fx-layer fx-hidden';
    this.layer.innerHTML = `
      <div class="hurt-flash"></div>
      <div class="hurt-dirs"></div>
      <div class="scope" aria-hidden="true">
        <div class="scope-vignette"></div>
        <div class="scope-lens">
          <div class="scope-glass"></div>
          <div class="scope-reticle">
            <i class="s-h"></i><i class="s-v"></i>
            <i class="s-post s-post-l"></i><i class="s-post s-post-r"></i>
            <i class="s-post s-post-t"></i><i class="s-post s-post-b"></i>
            <i class="s-tick s-tick-1"></i><i class="s-tick s-tick-2"></i><i class="s-tick s-tick-3"></i><i class="s-tick s-tick-4"></i>
            <i class="s-tick s-tick-5"></i><i class="s-tick s-tick-6"></i><i class="s-tick s-tick-7"></i><i class="s-tick s-tick-8"></i>
            <b class="s-dot"></b>
          </div>
          <div class="scope-glare"></div>
          <div class="scope-ring"></div>
        </div>
      </div>
      <div class="wave-banner"><span class="wb-title"></span><span class="wb-sub"></span></div>
      <div class="ch">
        <i class="ch-line ch-t"></i>
        <i class="ch-line ch-b"></i>
        <i class="ch-line ch-l"></i>
        <i class="ch-line ch-r"></i>
        <i class="ch-dot"></i>
        <div class="hm"><i></i><i></i><i></i><i></i></div>
        <div class="miss-x"><i></i><i></i></div>
      </div>
      <div class="floaters"></div>
      <div class="toasts"></div>
      <div class="countdown"><span class="cd-main"></span><span class="cd-sub"></span></div>
    `;
    container.appendChild(this.layer);
    this.ch = this.layer.querySelector('.ch') as HTMLDivElement;
    this.hm = this.layer.querySelector('.hm') as HTMLDivElement;
    this.scope = this.layer.querySelector('.scope') as HTMLDivElement;
    this.floaters = this.layer.querySelector('.floaters') as HTMLDivElement;
    this.toasts = this.layer.querySelector('.toasts') as HTMLDivElement;
    this.countdownEl = this.layer.querySelector('.countdown') as HTMLDivElement;
    this.countdownSub = this.layer.querySelector('.cd-sub') as HTMLDivElement;
    this.hurtEl = this.layer.querySelector('.hurt-flash') as HTMLDivElement;
    this.hurtDirEl = this.layer.querySelector('.hurt-dirs') as HTMLDivElement;
    this.bannerEl = this.layer.querySelector('.wave-banner') as HTMLDivElement;
  }

  destroy(): void {
    window.clearTimeout(this.hmTimeout);
    window.clearTimeout(this.missTimeout);
    window.clearTimeout(this.hurtTimeout);
    window.clearTimeout(this.bannerTimeout);
    this.layer.remove();
  }

  setActive(active: boolean): void {
    this.layer.classList.toggle('fx-hidden', !active);
    if (!active) {
      this.scope.classList.remove('on');
      this.ch.classList.remove('scope-hidden');
      this.hurtEl.classList.remove('show');
      this.hurtDirEl.replaceChildren();
      this.bannerEl.classList.remove('show');
      this.setCountdown(null);
    }
  }

  /** Red edge flash when the player takes damage; angleDeg points to the shooter (0 = straight ahead, clockwise). */
  hurt(angleDeg?: number): void {
    this.hurtEl.classList.remove('show');
    void this.hurtEl.offsetWidth;
    this.hurtEl.classList.add('show');
    window.clearTimeout(this.hurtTimeout);
    this.hurtTimeout = window.setTimeout(() => this.hurtEl.classList.remove('show'), 520);
    if (angleDeg !== undefined) {
      while (this.hurtDirEl.children.length >= 3) this.hurtDirEl.firstElementChild?.remove();
      const mark = document.createElement('div');
      mark.className = 'hurt-dir';
      mark.style.setProperty('--rot', `${angleDeg.toFixed(1)}deg`);
      const arc = document.createElement('i');
      mark.appendChild(arc);
      this.hurtDirEl.appendChild(mark);
      window.setTimeout(() => mark.remove(), 950);
    }
  }

  /** Center-screen wave / stage announcement. */
  showBanner(title: string, sub: string, tone: 'wave' | 'warn' | 'boss' | 'clear' = 'wave'): void {
    const t = this.bannerEl.querySelector('.wb-title') as HTMLSpanElement;
    const s = this.bannerEl.querySelector('.wb-sub') as HTMLSpanElement;
    t.textContent = title;
    s.textContent = sub;
    this.bannerEl.className = `wave-banner tone-${tone}`;
    void this.bannerEl.offsetWidth;
    this.bannerEl.classList.add('show');
    window.clearTimeout(this.bannerTimeout);
    this.bannerTimeout = window.setTimeout(() => this.bannerEl.classList.remove('show'), 1900);
  }

  applySettings(s: Settings): void {
    const c = s.crosshair;
    this.ch.style.setProperty('--ch-color', c.color);
    this.ch.style.setProperty('--ch-len', `${c.length}px`);
    this.ch.style.setProperty('--ch-thick', `${c.thickness}px`);
    this.ch.style.setProperty('--ch-gap', `${c.gap}px`);
    this.ch.classList.toggle('no-dot', !c.dot);
    this.ch.classList.toggle('no-outline', !c.outline);
  }

  setGap(px: number): void {
    this.ch.style.setProperty('--gap', `${Math.min(160, Math.max(0, px)).toFixed(2)}px`);
  }

  showScope(on: boolean): void {
    this.scope.classList.toggle('on', on);
    // Hides the HUD crosshair lines, dot and miss marker. The hit marker and kill ring stay visible.
    this.ch.classList.toggle('scope-hidden', on);
  }

  hitmarker(kind: 'body' | 'head' | 'kill' | 'headkill'): void {
    const kill = kind === 'kill' || kind === 'headkill';
    const head = kind === 'head' || kind === 'headkill';
    this.hm.classList.remove('show', 'head', 'kill', 'big');
    this.ch.classList.remove('killpop');
    // force reflow so the animation restarts even on rapid hits
    void this.hm.offsetWidth;
    if (head) this.hm.classList.add('head');
    if (kill) this.hm.classList.add('kill');
    if (kill || head) this.hm.classList.add('big');
    this.hm.classList.add('show');
    // kills and headshots add a short expanding ring around the crosshair
    if (kill || head) this.ch.classList.add('killpop');
    window.clearTimeout(this.hmTimeout);
    this.hmTimeout = window.setTimeout(() => {
      this.hm.classList.remove('show');
      this.ch.classList.remove('killpop');
    }, kill ? 340 : head ? 250 : 190);
  }

  miss(): void {
    this.ch.classList.remove('miss');
    void this.ch.offsetWidth;
    this.ch.classList.add('miss');
    window.clearTimeout(this.missTimeout);
    this.missTimeout = window.setTimeout(() => this.ch.classList.remove('miss'), 140);
  }

  private project(worldPos: THREE.Vector3, camera: THREE.Camera): { x: number; y: number } | null {
    this.projected.copy(worldPos).project(camera);
    if (this.projected.z > 1 || this.projected.z < -1) return null;
    const x = (this.projected.x * 0.5 + 0.5) * window.innerWidth;
    const y = (-this.projected.y * 0.5 + 0.5) * window.innerHeight;
    if (x < -80 || x > window.innerWidth + 80 || y < -80 || y > window.innerHeight + 80) return null;
    return { x, y };
  }

  popNumber(text: string, worldPos: THREE.Vector3, camera: THREE.Camera, kind: 'dmg' | 'head' | 'score' | 'core' = 'dmg'): void {
    const p = this.project(worldPos, camera);
    if (!p) return;
    const el = document.createElement('div');
    el.className = `float-num fn-${kind}`;
    el.textContent = text;
    el.style.left = `${p.x}px`;
    el.style.top = `${p.y}px`;
    // small random horizontal jitter
    el.style.setProperty('--dx', `${(Math.random() - 0.5) * 28}px`);
    this.floaters.appendChild(el);
    window.setTimeout(() => el.remove(), 760);
  }

  popScreen(text: string, kind: 'miss' | 'warn' = 'miss'): void {
    const el = document.createElement('div');
    el.className = `float-num fn-screen fn-${kind}`;
    el.textContent = text;
    el.style.left = '50%';
    el.style.top = 'calc(50% + 64px)';
    this.floaters.appendChild(el);
    window.setTimeout(() => el.remove(), 760);
  }

  toast(text: string, tone: 'info' | 'warn' | 'bad' | 'good' = 'info'): void {
    while (this.toasts.children.length >= 2) this.toasts.firstElementChild?.remove();
    const el = document.createElement('div');
    el.className = `toast toast-${tone}`;
    el.textContent = text;
    this.toasts.appendChild(el);
    window.setTimeout(() => el.remove(), 1150);
  }

  setCountdown(text: string | null, sub = ''): void {
    if (text === null) {
      this.countdownEl.classList.remove('show', 'go');
      return;
    }
    const main = this.countdownEl.querySelector('.cd-main') as HTMLSpanElement;
    main.textContent = text;
    this.countdownSub.textContent = sub;
    // restart the pop animation on every new countdown value
    main.style.animation = 'none';
    void main.offsetWidth;
    main.style.animation = '';
    this.countdownEl.classList.remove('go');
    if (text === 'GO') this.countdownEl.classList.add('go');
    this.countdownEl.classList.add('show');
  }
}
