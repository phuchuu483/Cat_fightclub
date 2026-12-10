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

export interface EnvironmentTexturePack {
  textures: THREE.Texture[];
  roofTileMap: THREE.CanvasTexture;
  roofTileBump: THREE.CanvasTexture;
  plasterMap: THREE.CanvasTexture;
  plasterBump: THREE.CanvasTexture;
  cobblePlinthMap: THREE.CanvasTexture;
  cobblePlinthBump: THREE.CanvasTexture;
  woodPlankMap: THREE.CanvasTexture;
  woodPlankBump: THREE.CanvasTexture;
  riverWaterMap: THREE.CanvasTexture;
  dispose: () => void;
}

/**
 * Generates high-craft procedural PBR albedo & bump textures for the fantasy village:
 * scalloped ceramic roof tiles, warm cream plaster, mossy cobblestone plinths,
 * weathered wood planks, and sparkling turquoise river water.
 */
export function createEnvironmentTexturePack(anisotropy = 4): EnvironmentTexturePack {
  const textures: THREE.Texture[] = [];
  const register = (tex: THREE.CanvasTexture) => {
    textures.push(tex);
    return tex;
  };

  // 1. Scalloped Ceramic Roof Tiles (neutral bright albedo for color tinting + crisp bump)
  const [roofTileMap, roofTileBump] = (() => {
    const size = 256;
    const [c, ctx] = makeCanvas(size);
    const [bc, bctx] = makeCanvas(size);

    ctx.fillStyle = '#d4d4d8';
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = '#555555';
    bctx.fillRect(0, 0, size, size);

    const rows = 8;
    const cols = 8;
    const rowH = size / rows;
    const colW = size / cols;

    for (let r = -1; r <= rows; r++) {
      const y = r * rowH;
      const offsetX = (r % 2) * (colW * 0.5);
      for (let col = -1; col <= cols; col++) {
        const x = col * colW + offsetX;
        const shade = 216 + (((r * 13 + col * 29) & 15) - 7) * 2;

        // Soft drop shadow beneath overlapping ceramic scallop
        ctx.fillStyle = 'rgba(18, 20, 28, 0.34)';
        ctx.beginPath();
        ctx.arc(x + colW * 0.5, y + rowH * 0.62, colW * 0.52, 0, Math.PI, false);
        ctx.fill();

        // Tile body gradient
        const g = ctx.createLinearGradient(x, y, x, y + rowH);
        g.addColorStop(0, `rgb(${shade - 22},${shade - 22},${shade - 20})`);
        g.addColorStop(0.55, `rgb(${shade + 12},${shade + 12},${shade + 10})`);
        g.addColorStop(1, `rgb(${shade - 10},${shade - 10},${shade - 12})`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(x + 1, y);
        ctx.lineTo(x + colW - 1, y);
        ctx.lineTo(x + colW - 1, y + rowH * 0.52);
        ctx.arc(x + colW * 0.5, y + rowH * 0.52, colW * 0.49, 0, Math.PI, false);
        ctx.closePath();
        ctx.fill();

        // Specular ceramic ridge highlight
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(x + colW * 0.5, y + rowH * 0.5, colW * 0.41, 0.25, Math.PI - 0.25, false);
        ctx.stroke();

        // Bump height (bright convex scallop, dark seam)
        const bg = bctx.createRadialGradient(
          x + colW * 0.5,
          y + rowH * 0.45,
          2,
          x + colW * 0.5,
          y + rowH * 0.52,
          colW * 0.55,
        );
        bg.addColorStop(0, '#f4f4f4');
        bg.addColorStop(0.75, '#a8a8a8');
        bg.addColorStop(1, '#262626');
        bctx.fillStyle = bg;
        bctx.beginPath();
        bctx.moveTo(x + 1, y);
        bctx.lineTo(x + colW - 1, y);
        bctx.lineTo(x + colW - 1, y + rowH * 0.52);
        bctx.arc(x + colW * 0.5, y + rowH * 0.52, colW * 0.48, 0, Math.PI, false);
        bctx.closePath();
        bctx.fill();
      }
    }

    return [
      register(finalizeTexture(c, anisotropy, true, 2.5)),
      register(finalizeTexture(bc, anisotropy, false, 2.5)),
    ];
  })();

  // 2. Warm Cream Plaster with subtle trowel grain
  const [plasterMap, plasterBump] = (() => {
    const size = 256;
    const [c, ctx] = makeCanvas(size);
    const [bc, bctx] = makeCanvas(size);

    ctx.fillStyle = '#f6efe4';
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, size, size);

    // Soft stucco mottling
    for (let i = 0; i < 420; i++) {
      const px = Math.abs((Math.sin(i * 19.31) * 43758.5453) % 1) * size;
      const py = Math.abs((Math.sin(i * 61.17) * 28461.137) % 1) * size;
      const r = 4 + (i % 14);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 252, 245, 0.22)' : 'rgba(186, 166, 140, 0.14)';
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();

      bctx.fillStyle = i % 2 === 0 ? 'rgba(220, 220, 220, 0.22)' : 'rgba(55, 55, 55, 0.2)';
      bctx.beginPath();
      bctx.arc(px, py, r * 0.75, 0, Math.PI * 2);
      bctx.fill();
    }

    // Subtle warm weathering near base
    const grad = ctx.createLinearGradient(0, 0, 0, size);
    grad.addColorStop(0, 'rgba(255, 250, 240, 0.08)');
    grad.addColorStop(0.82, 'rgba(0, 0, 0, 0)');
    grad.addColorStop(1, 'rgba(120, 100, 75, 0.16)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    return [
      register(finalizeTexture(c, anisotropy, true, 1.5)),
      register(finalizeTexture(bc, anisotropy, false, 1.5)),
    ];
  })();

  // 3. Mossy Cobblestone Plinth
  const [cobblePlinthMap, cobblePlinthBump] = (() => {
    const size = 256;
    const [c, ctx] = makeCanvas(size);
    const [bc, bctx] = makeCanvas(size);

    ctx.fillStyle = '#47505c';
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = '#202020';
    bctx.fillRect(0, 0, size, size);

    const rows = 6;
    const rowH = size / rows;
    for (let r = 0; r < rows; r++) {
      const cols = 5 + (r % 2);
      const colW = size / cols;
      const offsetX = (r % 2) * (colW * 0.45);
      for (let col = -1; col <= cols; col++) {
        const x = col * colW + offsetX + 3;
        const y = r * rowH + 3;
        const w = colW - 6;
        const h = rowH - 6;
        const tone = 112 + ((r * 23 + col * 37) % 34);

        ctx.fillStyle = `rgb(${tone}, ${tone + 4}, ${tone + 10})`;
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, 8);
        ctx.fill();

        // Top highlight on each beveled stone
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(x + 1, y + 1, w - 2, h - 2, 7);
        ctx.stroke();

        // Subtle moss patches in lower courses
        if (r >= 4 || (r + col) % 5 === 0) {
          ctx.fillStyle = 'rgba(92, 156, 74, 0.42)';
          ctx.beginPath();
          ctx.arc(x + w * 0.35, y + h * 0.85, 7 + (col % 4) * 2, 0, Math.PI * 2);
          ctx.fill();
        }

        bctx.fillStyle = '#dcdcdc';
        bctx.beginPath();
        bctx.roundRect(x, y, w, h, 8);
        bctx.fill();
      }
    }

    return [
      register(finalizeTexture(c, anisotropy, true, 2)),
      register(finalizeTexture(bc, anisotropy, false, 2)),
    ];
  })();

  // 4. Weathered Wood Planks
  const [woodPlankMap, woodPlankBump] = (() => {
    const size = 256;
    const [c, ctx] = makeCanvas(size);
    const [bc, bctx] = makeCanvas(size);

    ctx.fillStyle = '#8b5a2b';
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = '#909090';
    bctx.fillRect(0, 0, size, size);

    const planks = 6;
    const ph = size / planks;
    for (let p = 0; p < planks; p++) {
      const y = p * ph;
      const tint = ((p * 19) % 24) - 12;
      ctx.fillStyle = `rgb(${144 + tint}, ${94 + Math.round(tint * 0.7)}, ${50 + Math.round(tint * 0.5)})`;
      ctx.fillRect(0, y + 2, size, ph - 3);

      // Wood grain streaks
      ctx.strokeStyle = 'rgba(64, 34, 14, 0.24)';
      ctx.lineWidth = 1.4;
      bctx.strokeStyle = 'rgba(40, 40, 40, 0.28)';
      bctx.lineWidth = 1.4;
      for (let g = 0; g < 6; g++) {
        const gy = y + 6 + (g / 6) * (ph - 10);
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.bezierCurveTo(size * 0.33, gy + ((p + g) % 2 ? 3 : -3), size * 0.66, gy - 2, size, gy);
        ctx.stroke();

        bctx.beginPath();
        bctx.moveTo(0, gy);
        bctx.bezierCurveTo(size * 0.33, gy + ((p + g) % 2 ? 3 : -3), size * 0.66, gy - 2, size, gy);
        bctx.stroke();
      }

      // Plank seam groove
      ctx.fillStyle = 'rgba(34, 18, 8, 0.65)';
      ctx.fillRect(0, y, size, 2.5);
      bctx.fillStyle = '#181818';
      bctx.fillRect(0, y, size, 3);

      // Nail heads
      ctx.fillStyle = '#2b2420';
      for (const nx of [14, size - 14]) {
        ctx.beginPath();
        ctx.arc(nx, y + ph * 0.5, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    return [
      register(finalizeTexture(c, anisotropy, true, 1.5)),
      register(finalizeTexture(bc, anisotropy, false, 1.5)),
    ];
  })();

  // 5. Sparkling Turquoise River Water with soft foam streaks
  const riverWaterMap = (() => {
    const size = 256;
    const [c, ctx] = makeCanvas(size);

    const grad = ctx.createLinearGradient(0, 0, size, 0);
    grad.addColorStop(0, '#5eead4');
    grad.addColorStop(0.22, '#22d3ee');
    grad.addColorStop(0.5, '#0ea5e9');
    grad.addColorStop(0.78, '#22d3ee');
    grad.addColorStop(1, '#5eead4');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Caustic turquoise shimmer bands
    for (let i = 0; i < 42; i++) {
      const x = (i * 37) % size;
      const y = (i * 53) % size;
      const w = 3 + (i % 4) * 1.5;
      const h = 24 + (i % 5) * 14;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(224, 242, 254, 0.55)' : 'rgba(125, 211, 252, 0.36)';
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 3);
      ctx.fill();
    }

    // Soft bright white foam sparkles near banks and center current
    for (let i = 0; i < 36; i++) {
      const x = (i * 67 + 11) % size;
      const y = (i * 41 + 19) % size;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.68)';
      ctx.beginPath();
      ctx.ellipse(x, y, 2.2, 6 + (i % 4) * 3, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    const tex = finalizeTexture(c, anisotropy, true, 1);
    tex.repeat.set(2, 11);
    return register(tex);
  })();

  return {
    textures,
    roofTileMap,
    roofTileBump,
    plasterMap,
    plasterBump,
    cobblePlinthMap,
    cobblePlinthBump,
    woodPlankMap,
    woodPlankBump,
    riverWaterMap,
    dispose: () => {
      textures.forEach((t) => t.dispose());
    },
  };
}

export interface CharacterTexturePack {
  textures: THREE.Texture[];
  furBump: THREE.CanvasTexture;
  amberIris: THREE.CanvasTexture;
  iceIris: THREE.CanvasTexture;
  leatherBump: THREE.CanvasTexture;
  dispose: () => void;
}

function paintRadialIris(
  size: number,
  palette: {
    limbal: string;
    outer: string;
    mid: string;
    inner: string;
    fiberLight: string;
    fiberDark: string;
    bounceGlow: string;
  },
  anisotropy: number,
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(size);
  const cx = size * 0.5;
  const cy = size * 0.5;
  const r = size * 0.49;

  // Base dark limbal background
  ctx.fillStyle = palette.limbal;
  ctx.fillRect(0, 0, size, size);

  // Main radial iris gradient
  const grad = ctx.createRadialGradient(cx, cy, r * 0.22, cx, cy, r);
  grad.addColorStop(0.0, palette.inner);
  grad.addColorStop(0.45, palette.mid);
  grad.addColorStop(0.82, palette.outer);
  grad.addColorStop(0.94, palette.limbal);
  grad.addColorStop(1.0, '#09090b');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  // Subtle radial iris fibers
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 96; i++) {
    const angle = (i / 96) * Math.PI * 2;
    const wobble = Math.sin(i * 7.3) * 0.04;
    ctx.strokeStyle = i % 2 === 0 ? palette.fiberLight : palette.fiberDark;
    ctx.globalAlpha = i % 3 === 0 ? 0.34 : 0.2;
    ctx.lineWidth = i % 4 === 0 ? 2.1 : 1.3;
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * r * 0.36, Math.sin(angle) * r * 0.36);
    ctx.lineTo(
      Math.cos(angle + wobble) * r * (0.84 + (i % 3) * 0.03),
      Math.sin(angle + wobble) * r * (0.84 + (i % 3) * 0.03),
    );
    ctx.stroke();
  }
  ctx.restore();

  // Lower crescent caustic bounce glow (Pixar-style internal eye refraction)
  const glow = ctx.createRadialGradient(cx, cy + r * 0.34, r * 0.04, cx, cy + r * 0.34, r * 0.46);
  glow.addColorStop(0, palette.bounceGlow);
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.88, 0, Math.PI * 2);
  ctx.fill();

  // Crisp deep pupil center
  const pupilGrad = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r * 0.41);
  pupilGrad.addColorStop(0, '#050507');
  pupilGrad.addColorStop(0.84, '#09090d');
  pupilGrad.addColorStop(1, 'rgba(9, 9, 13, 0)');
  ctx.fillStyle = pupilGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.42, 0, Math.PI * 2);
  ctx.fill();

  // Soft upper eyelid ambient shadow at top of iris
  const topShadow = ctx.createLinearGradient(0, 0, 0, size * 0.42);
  topShadow.addColorStop(0, 'rgba(10, 8, 14, 0.55)');
  topShadow.addColorStop(1, 'rgba(10, 8, 14, 0)');
  ctx.fillStyle = topShadow;
  ctx.fillRect(0, 0, size, size * 0.42);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates stylized realistic PBR textures for Cat & Dog characters:
 * plush directional fur micro-strand bump, golden-amber & icy-blue radial irises,
 * and pebbled stitched leather bump for satchels & collars.
 */
export function createCharacterTexturePack(anisotropy = 4): CharacterTexturePack {
  const textures: THREE.Texture[] = [];
  const register = (tex: THREE.CanvasTexture) => {
    textures.push(tex);
    return tex;
  };

  // 1. Soft directional fur micro-strand bump map (256x256, RepeatWrapping)
  const furBump = (() => {
    const size = 256;
    const [c, ctx] = makeCanvas(size);
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, size, size);

    // Soft undercoat height undulation
    for (let i = 0; i < 180; i++) {
      const px = Math.abs((Math.sin(i * 17.31) * 43758.5453) % 1) * size;
      const py = Math.abs((Math.sin(i * 53.77) * 28461.137) % 1) * size;
      const r = 6 + (i % 10);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(205, 205, 205, 0.14)' : 'rgba(60, 60, 60, 0.14)';
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Layered directional fine fur strands (wrapped vertically for seamless tiling)
    ctx.lineCap = 'round';
    for (let i = 0; i < 1400; i++) {
      const x = Math.abs((Math.sin(i * 12.9898) * 43758.5453) % 1) * size;
      const y = Math.abs((Math.sin(i * 78.233) * 43758.5453) % 1) * size;
      const len = 7 + (i % 11);
      const drift = ((i % 5) - 2) * 0.7;
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(245, 245, 245, 0.34)' : 'rgba(35, 35, 35, 0.28)';
      ctx.lineWidth = i % 3 === 0 ? 1.45 : 0.95;

      for (const oy of [0, -size, size]) {
        if (y + oy + len < -2 || y + oy > size + 2) continue;
        ctx.beginPath();
        ctx.moveTo(x, y + oy);
        ctx.quadraticCurveTo(x + drift * 0.5, y + oy + len * 0.5, x + drift, y + oy + len);
        ctx.stroke();
      }
    }

    return register(finalizeTexture(c, anisotropy, false, 2.5));
  })();

  // 2. Rich radial golden-amber iris texture (256x256)
  const amberIris = register(
    paintRadialIris(
      256,
      {
        limbal: '#3b1c08',
        outer: '#b45309',
        mid: '#f59e0b',
        inner: '#fde047',
        fiberLight: '#fef08a',
        fiberDark: '#78350f',
        bounceGlow: 'rgba(254, 240, 138, 0.52)',
      },
      anisotropy,
    ),
  );

  // 3. Vibrant icy-blue radial iris texture (256x256)
  const iceIris = register(
    paintRadialIris(
      256,
      {
        limbal: '#0c2d48',
        outer: '#0284c7',
        mid: '#38bdf8',
        inner: '#e0f2fe',
        fiberLight: '#f0f9ff',
        fiberDark: '#0369a1',
        bounceGlow: 'rgba(186, 230, 253, 0.58)',
      },
      anisotropy,
    ),
  );

  // 4. Fine pebbled leather grain + subtle stitched border bump map (128x128)
  const leatherBump = (() => {
    const size = 128;
    const [c, ctx] = makeCanvas(size);
    ctx.fillStyle = '#707070';
    ctx.fillRect(0, 0, size, size);

    // Pebbled leather cells
    for (let i = 0; i < 420; i++) {
      const px = Math.abs((Math.sin(i * 23.17) * 43758.5453) % 1) * size;
      const py = Math.abs((Math.sin(i * 91.53) * 28461.137) % 1) * size;
      const rx = 2.2 + (i % 3) * 0.9;
      const ry = 1.8 + ((i + 1) % 3) * 0.8;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(218, 218, 218, 0.42)' : 'rgba(55, 55, 55, 0.35)';
      ctx.beginPath();
      ctx.ellipse(px, py, rx, ry, (i * 0.6) % Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle recessed stitched border around edges
    ctx.strokeStyle = '#242424';
    ctx.lineWidth = 2;
    ctx.strokeRect(7, 7, size - 14, size - 14);

    ctx.strokeStyle = '#f2f2f2';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([5, 4]);
    ctx.strokeRect(10, 10, size - 20, size - 20);
    ctx.setLineDash([]);

    return register(finalizeTexture(c, anisotropy, false, 1));
  })();

  return {
    textures,
    furBump,
    amberIris,
    iceIris,
    leatherBump,
    dispose: () => {
      textures.forEach((t) => t.dispose());
    },
  };
}
