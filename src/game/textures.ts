import * as THREE from 'three';

export interface ProceduralTextureSet {
  asphaltMap: THREE.CanvasTexture;
  snowMap: THREE.CanvasTexture;
  cobbleMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const anisotropy = Math.max(1, Math.min(8, maxAnisotropy));

  // 1. Crisp damp winter asphalt texture
  const asphaltCanvas = document.createElement('canvas');
  asphaltCanvas.width = 256;
  asphaltCanvas.height = 256;
  const aCtx = asphaltCanvas.getContext('2d')!;
  aCtx.fillStyle = '#2c3442';
  aCtx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const shade = 36 + Math.floor(Math.random() * 24);
    aCtx.fillStyle = `rgb(${shade}, ${shade + 6}, ${shade + 16})`;
    aCtx.fillRect(x, y, 2, 2);
  }
  // Subtle frost sheen streaks
  aCtx.strokeStyle = 'rgba(180, 210, 240, 0.07)';
  aCtx.lineWidth = 1.5;
  for (let i = 0; i < 18; i++) {
    aCtx.beginPath();
    const y = Math.random() * 256;
    aCtx.moveTo(0, y);
    aCtx.lineTo(256, y + (Math.random() - 0.5) * 16);
    aCtx.stroke();
  }

  const asphaltMap = new THREE.CanvasTexture(asphaltCanvas);
  asphaltMap.wrapS = THREE.RepeatWrapping;
  asphaltMap.wrapT = THREE.RepeatWrapping;
  asphaltMap.repeat.set(16, 16);
  asphaltMap.colorSpace = THREE.SRGBColorSpace;
  asphaltMap.anisotropy = anisotropy;

  // 2. Powdery winter snow surface texture with subtle blue-white grain
  const snowCanvas = document.createElement('canvas');
  snowCanvas.width = 256;
  snowCanvas.height = 256;
  const sCtx = snowCanvas.getContext('2d')!;
  sCtx.fillStyle = '#edf5ff';
  sCtx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 2800; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const isSparkle = Math.random() > 0.92;
    sCtx.fillStyle = isSparkle
      ? 'rgba(255, 255, 255, 0.95)'
      : `rgba(205, 224, 248, ${0.15 + Math.random() * 0.25})`;
    const sz = isSparkle ? 1.5 : 2.5;
    sCtx.fillRect(x, y, sz, sz);
  }

  const snowMap = new THREE.CanvasTexture(snowCanvas);
  snowMap.wrapS = THREE.RepeatWrapping;
  snowMap.wrapT = THREE.RepeatWrapping;
  snowMap.repeat.set(22, 22);
  snowMap.colorSpace = THREE.SRGBColorSpace;
  snowMap.anisotropy = anisotropy;

  // 3. Cozy town sidewalk cobblestone texture
  const cobbleCanvas = document.createElement('canvas');
  cobbleCanvas.width = 256;
  cobbleCanvas.height = 256;
  const cCtx = cobbleCanvas.getContext('2d')!;
  cCtx.fillStyle = '#6d7788';
  cCtx.fillRect(0, 0, 256, 256);

  const rows = 8;
  const cols = 8;
  const cellW = 256 / cols;
  const cellH = 256 / rows;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (cellW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const shade = 115 + Math.floor(Math.random() * 26);
      cCtx.fillStyle = `rgb(${shade}, ${shade + 6}, ${shade + 16})`;
      cCtx.beginPath();
      cCtx.roundRect(c * cellW + offset + 2, r * cellH + 2, cellW - 4, cellH - 4, 4);
      cCtx.fill();
    }
  }

  const cobbleMap = new THREE.CanvasTexture(cobbleCanvas);
  cobbleMap.wrapS = THREE.RepeatWrapping;
  cobbleMap.wrapT = THREE.RepeatWrapping;
  cobbleMap.repeat.set(4, 4);
  cobbleMap.colorSpace = THREE.SRGBColorSpace;
  cobbleMap.anisotropy = anisotropy;

  // 4. Soft radial contact shadow texture
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 128;
  shadowCanvas.height = 128;
  const shCtx = shadowCanvas.getContext('2d')!;
  const grad = shCtx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(12, 20, 36, 0.58)');
  grad.addColorStop(0.65, 'rgba(12, 20, 36, 0.24)');
  grad.addColorStop(1, 'rgba(12, 20, 36, 0.0)');
  shCtx.fillStyle = grad;
  shCtx.fillRect(0, 0, 128, 128);

  const contactShadowMap = new THREE.CanvasTexture(shadowCanvas);
  contactShadowMap.colorSpace = THREE.SRGBColorSpace;

  return {
    asphaltMap,
    snowMap,
    cobbleMap,
    contactShadowMap,
    dispose: () => {
      asphaltMap.dispose();
      snowMap.dispose();
      cobbleMap.dispose();
      contactShadowMap.dispose();
    },
  };
}
