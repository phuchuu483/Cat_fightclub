import * as THREE from 'three';

export interface ProceduralTexturePack {
  textures: THREE.Texture[];
  catTabby: THREE.CanvasTexture;
  catSakura: THREE.CanvasTexture;
  catCyber: THREE.CanvasTexture;
  catGolden: THREE.CanvasTexture;
  catTuxedo: THREE.CanvasTexture;
  catFrost: THREE.CanvasTexture;
  dogClassic: THREE.CanvasTexture;
  dogShiba: THREE.CanvasTexture;
  dogHusky: THREE.CanvasTexture;
  dogMecha: THREE.CanvasTexture;
  dogLava: THREE.CanvasTexture;
  dogLavaEmissive: THREE.CanvasTexture;
  dogRoyal: THREE.CanvasTexture;
  pedestalTop: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  isColor = true,
  repeat = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = anisotropy;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  if (repeat !== 1) {
    tex.repeat.set(repeat, repeat);
  }
  tex.needsUpdate = true;
  return tex;
}

function paintFurGrain(
  ctx: CanvasRenderingContext2D,
  size: number,
  strokeColor: string,
  count = 420,
  alpha = 0.16,
) {
  ctx.save();
  ctx.strokeStyle = strokeColor;
  ctx.globalAlpha = alpha;
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  for (let i = 0; i < count; i++) {
    const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const y = (Math.sin(i * 78.233) * 43758.5453) % 1;
    const px = Math.abs(x) * size;
    const py = Math.abs(y) * size;
    const len = 5 + (i % 7);
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + ((i % 3) - 1) * 1.4, py + len);
    ctx.stroke();
  }
  ctx.restore();
}

export function createProceduralTexturePack(anisotropy: number): ProceduralTexturePack {
  const textures: THREE.Texture[] = [];
  const register = (tex: THREE.CanvasTexture) => {
    textures.push(tex);
    return tex;
  };

  // 1. Classic Tabby Cat
  const catTabby = (() => {
    const [c, ctx] = makeCanvas(256);
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#f38c2c');
    grad.addColorStop(0.55, '#e8741e');
    grad.addColorStop(1, '#d96218');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#9c3e0b';
    ctx.globalAlpha = 0.42;
    for (let y = 18; y < 256; y += 34) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x <= 256; x += 32) {
        ctx.quadraticCurveTo(x + 16, y + (x % 64 === 0 ? 11 : -8), x + 32, y);
      }
      ctx.lineTo(256, y + 11);
      ctx.lineTo(0, y + 11);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    paintFurGrain(ctx, 256, '#ffd8a8', 380, 0.22);
    return register(finalizeTexture(c, anisotropy));
  })();

  // 2. Sakura Cat
  const catSakura = (() => {
    const [c, ctx] = makeCanvas(256);
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#fbb8cf');
    grad.addColorStop(0.6, '#f28eb2');
    grad.addColorStop(1, '#e878a0');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    // Subtle blossom petals
    for (let i = 0; i < 24; i++) {
      const px = ((i * 53) % 230) + 12;
      const py = ((i * 89) % 230) + 12;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate((i * 0.7) % Math.PI);
      ctx.fillStyle = i % 2 === 0 ? '#ffe4ef' : '#db2777';
      ctx.globalAlpha = i % 2 === 0 ? 0.65 : 0.28;
      for (let p = 0; p < 5; p++) {
        ctx.rotate((Math.PI * 2) / 5);
        ctx.beginPath();
        ctx.ellipse(0, -6, 3.2, 5.4, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    paintFurGrain(ctx, 256, '#fff0f6', 320, 0.25);
    return register(finalizeTexture(c, anisotropy));
  })();

  // 3. Cyber Cat
  const catCyber = (() => {
    const [c, ctx] = makeCanvas(256);
    ctx.fillStyle = '#263244';
    ctx.fillRect(0, 0, 256, 256);
    // Panel seams
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3;
    for (let i = 32; i < 256; i += 64) {
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(256, i);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 256);
      ctx.stroke();
    }
    // Glowing cyan circuit traces
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.72;
    for (let i = 16; i < 256; i += 48) {
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(80, i);
      ctx.lineTo(104, i + 20);
      ctx.lineTo(256, i + 20);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    return register(finalizeTexture(c, anisotropy));
  })();

  // 4. Golden Cat
  const catGolden = (() => {
    const [c, ctx] = makeCanvas(256);
    const grad = ctx.createLinearGradient(0, 0, 256, 256);
    grad.addColorStop(0, '#facc15');
    grad.addColorStop(0.5, '#eab308');
    grad.addColorStop(1, '#ca8a04');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    // Brushed gold sheen lines
    paintFurGrain(ctx, 256, '#fef9c3', 450, 0.28);
    paintFurGrain(ctx, 256, '#a16207', 220, 0.16);
    return register(finalizeTexture(c, anisotropy));
  })();

  // 5. Tuxedo Cat
  const catTuxedo = (() => {
    const [c, ctx] = makeCanvas(256);
    ctx.fillStyle = '#1b1d24';
    ctx.fillRect(0, 0, 256, 256);
    paintFurGrain(ctx, 256, '#3f4454', 360, 0.22);
    paintFurGrain(ctx, 256, '#0b0c10', 240, 0.35);
    return register(finalizeTexture(c, anisotropy));
  })();

  // 6. Frost Cat
  const catFrost = (() => {
    const [c, ctx] = makeCanvas(256);
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#dbeafe');
    grad.addColorStop(0.55, '#93c5fd');
    grad.addColorStop(1, '#60a5fa');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    // Ice crystal facets
    ctx.strokeStyle = '#ffffff';
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 20; i++) {
      const cx = (i * 67) % 256;
      const cy = (i * 43) % 256;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 14);
      ctx.lineTo(cx + 12, cy);
      ctx.lineTo(cx, cy + 14);
      ctx.lineTo(cx - 12, cy);
      ctx.closePath();
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    paintFurGrain(ctx, 256, '#f0f9ff', 320, 0.28);
    return register(finalizeTexture(c, anisotropy));
  })();

  // 7. Classic Brown Dog
  const dogClassic = (() => {
    const [c, ctx] = makeCanvas(256);
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#b36b3f');
    grad.addColorStop(0.55, '#96542d');
    grad.addColorStop(1, '#7c4221');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    paintFurGrain(ctx, 256, '#d99a6c', 420, 0.2);
    paintFurGrain(ctx, 256, '#572d14', 240, 0.18);
    return register(finalizeTexture(c, anisotropy));
  })();

  // 8. Shiba Dog
  const dogShiba = (() => {
    const [c, ctx] = makeCanvas(256);
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#e3873e');
    grad.addColorStop(0.65, '#d47028');
    grad.addColorStop(1, '#f3dec0');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    paintFurGrain(ctx, 256, '#ffebd2', 420, 0.25);
    return register(finalizeTexture(c, anisotropy));
  })();

  // 9. Husky Dog
  const dogHusky = (() => {
    const [c, ctx] = makeCanvas(256);
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#334155');
    grad.addColorStop(0.55, '#475569');
    grad.addColorStop(1, '#cbd5e1');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    paintFurGrain(ctx, 256, '#f8fafc', 420, 0.24);
    paintFurGrain(ctx, 256, '#1e293b', 220, 0.24);
    return register(finalizeTexture(c, anisotropy));
  })();

  // 10. Mecha Dog
  const dogMecha = (() => {
    const [c, ctx] = makeCanvas(256);
    ctx.fillStyle = '#526071';
    ctx.fillRect(0, 0, 256, 256);
    // Armor plate bevel lines & rivets
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 3;
    ctx.strokeRect(12, 12, 232, 108);
    ctx.strokeRect(12, 136, 232, 108);
    ctx.fillStyle = '#94a3b8';
    for (let x = 26; x <= 230; x += 51) {
      for (const y of [24, 108, 148, 232]) {
        ctx.beginPath();
        ctx.arc(x, y, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 128);
    ctx.lineTo(256, 128);
    ctx.stroke();
    return register(finalizeTexture(c, anisotropy));
  })();

  // 11. Lava Dog + Emissive Magma Veins
  const [dogLava, dogLavaEmissive] = (() => {
    const [c, ctx] = makeCanvas(256);
    const [ec, ectx] = makeCanvas(256);
    ctx.fillStyle = '#231f1e';
    ctx.fillRect(0, 0, 256, 256);
    ectx.fillStyle = '#000000';
    ectx.fillRect(0, 0, 256, 256);

    const drawCrack = (
      target: CanvasRenderingContext2D,
      color: string,
      width: number,
    ) => {
      target.strokeStyle = color;
      target.lineWidth = width;
      target.lineCap = 'round';
      for (let i = 0; i < 11; i++) {
        let x = (i * 47) % 256;
        let y = (i * 29) % 256;
        target.beginPath();
        target.moveTo(x, y);
        for (let step = 0; step < 5; step++) {
          x += ((i + step) % 2 === 0 ? 1 : -1) * 24;
          y += 28;
          target.lineTo(x, y);
        }
        target.stroke();
      }
    };

    drawCrack(ctx, '#c2410c', 6);
    drawCrack(ctx, '#fb923c', 2.6);
    drawCrack(ectx, '#ea580c', 5.5);
    drawCrack(ectx, '#fde047', 2.2);

    return [
      register(finalizeTexture(c, anisotropy)),
      register(finalizeTexture(ec, anisotropy)),
    ];
  })();

  // 12. Royal Dog
  const dogRoyal = (() => {
    const [c, ctx] = makeCanvas(256);
    const grad = ctx.createLinearGradient(0, 0, 256, 256);
    grad.addColorStop(0, '#312e81');
    grad.addColorStop(0.5, '#1e1b4b');
    grad.addColorStop(1, '#3730a3');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    // Subtle gold diamond brocade pattern
    ctx.strokeStyle = '#fbbf24';
    ctx.globalAlpha = 0.25;
    ctx.lineWidth = 1.6;
    for (let y = 0; y < 256; y += 32) {
      for (let x = 0; x < 256; x += 32) {
        ctx.beginPath();
        ctx.moveTo(x + 16, y + 4);
        ctx.lineTo(x + 28, y + 16);
        ctx.lineTo(x + 16, y + 28);
        ctx.lineTo(x + 4, y + 16);
        ctx.closePath();
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    paintFurGrain(ctx, 256, '#818cf8', 260, 0.16);
    return register(finalizeTexture(c, anisotropy));
  })();

  // Pedestal Top Texture (stylized stone & battle royale ring markings)
  const pedestalTop = (() => {
    const [c, ctx] = makeCanvas(512);
    const rad = ctx.createRadialGradient(256, 256, 30, 256, 256, 256);
    rad.addColorStop(0, '#3b475a');
    rad.addColorStop(0.68, '#2b3445');
    rad.addColorStop(0.92, '#1f2735');
    rad.addColorStop(1, '#181e29');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, 512, 512);

    // Subtle stone grain speckles
    for (let i = 0; i < 900; i++) {
      const a = (i * 2.39996) % (Math.PI * 2);
      const r = Math.sqrt(i / 900) * 244;
      const x = 256 + Math.cos(a) * r;
      const y = 256 + Math.sin(a) * r;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.08)';
      ctx.fillRect(x, y, 2.5, 2.5);
    }

    // Concentric tactical arena rings
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.32)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(256, 256, 224, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([12, 10]);
    ctx.beginPath();
    ctx.arc(256, 256, 160, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Degree tick marks around outer ring
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.42)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 36; i++) {
      const angle = (i / 36) * Math.PI * 2;
      const r1 = i % 3 === 0 ? 210 : 217;
      const r2 = 224;
      ctx.beginPath();
      ctx.moveTo(256 + Math.cos(angle) * r1, 256 + Math.sin(angle) * r1);
      ctx.lineTo(256 + Math.cos(angle) * r2, 256 + Math.sin(angle) * r2);
      ctx.stroke();
    }

    return register(finalizeTexture(c, anisotropy));
  })();

  // Soft Radial Contact Shadow
  const contactShadow = (() => {
    const [c, ctx] = makeCanvas(128);
    const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
    grad.addColorStop(0, 'rgba(6, 10, 18, 0.65)');
    grad.addColorStop(0.55, 'rgba(6, 10, 18, 0.28)');
    grad.addColorStop(1, 'rgba(6, 10, 18, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    textures.push(tex);
    return tex;
  })();

  return {
    textures,
    catTabby,
    catSakura,
    catCyber,
    catGolden,
    catTuxedo,
    catFrost,
    dogClassic,
    dogShiba,
    dogHusky,
    dogMecha,
    dogLava,
    dogLavaEmissive,
    dogRoyal,
    pedestalTop,
    contactShadow,
    dispose: () => {
      textures.forEach((t) => t.dispose());
    },
  };
}
