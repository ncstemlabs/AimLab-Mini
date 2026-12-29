import * as THREE from 'three';

/**
 * Procedural skybox used for image-based lighting (IBL).
 * Painted on a canvas and pre-filtered with PMREM so metal guns, bots and the
 * polished floor pick up believable reflections without any external assets.
 */
export function createEnvironmentMap(renderer: THREE.WebGLRenderer): THREE.Texture | null {
  try {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 512;
    const ctx = c.getContext('2d');
    if (!ctx) return null;

    // Base vertical gradient: dark ceiling -> blue horizon glow -> dark floor bounce.
    const g = ctx.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, '#04070c');
    g.addColorStop(0.2, '#122036');
    g.addColorStop(0.42, '#3c5f8c');
    g.addColorStop(0.5, '#27415f');
    g.addColorStop(0.6, '#172a42');
    g.addColorStop(0.82, '#0d1a2c');
    g.addColorStop(1, '#070c14');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1024, 512);

    const soft = (x: number, y: number, r: number, color: string, a: number) => {
      const rg = ctx.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, color);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = rg;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
      ctx.restore();
    };

    // Rows of ceiling light panels (top of the image is straight up).
    for (let i = 0; i < 10; i++) {
      const x = 52 + i * 102.4;
      soft(x, 58, 46, '#cfe4ff', 0.95);
      ctx.fillStyle = 'rgba(230,242,255,0.95)';
      ctx.fillRect(x - 24, 50, 48, 12);
      soft(x, 150, 70, '#6ea6e8', 0.3);
    }

    // Blue light strips along the side walls, just above the horizon.
    for (let i = 0; i < 8; i++) {
      const x = 20 + i * 128;
      soft(x, 222, 58, '#4d9cff', 0.55);
      ctx.fillStyle = 'rgba(110,180,255,0.85)';
      ctx.fillRect(x, 214, 78, 7);
    }
    // Warm back-wall screen glow.
    soft(512, 248, 90, '#ff9a52', 0.4);
    soft(512, 236, 60, '#ffd2a0', 0.35);

    // Firing-line floor glow and metal floor reflections (bottom of the image).
    soft(300, 380, 190, '#3f6ea8', 0.5);
    soft(760, 390, 170, '#35619a', 0.42);
    soft(512, 330, 260, '#4a7dba', 0.32);
    ctx.fillStyle = 'rgba(150,195,255,0.2)';
    ctx.fillRect(0, 300, 1024, 5);
    ctx.fillStyle = 'rgba(255,150,80,0.2)';
    ctx.fillRect(470, 304, 88, 4);

    const tex = new THREE.CanvasTexture(c);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.colorSpace = THREE.SRGBColorSpace;

    const pmrem = new THREE.PMREMGenerator(renderer);
    const rt = pmrem.fromEquirectangular(tex);
    const env = rt.texture;
    tex.dispose();
    pmrem.dispose();
    return env;
  } catch {
    return null;
  }
}
