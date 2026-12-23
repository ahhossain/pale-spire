import * as THREE from "three";

// High-Craft Porcelain, Obsidian & Kintsugi Gold Material Library
// Crafted procedural 512x512 stone flagstones, branching gold kintsugi cracks, smooth ceramic porcelain,
// and subtle metallic sheen — fast on real GPUs with clean Phong/Lambert shaders (zero heavy PBR stalls).

function makeKintsugiTextures(baseHex, veinHex, opts = {}) {
  const { tileGrid = false, crackCount = 7, size = 512, seedOffset = 0, bevels = true, runeCircles = false } = opts;
  const cDiff = document.createElement("canvas");
  cDiff.width = size; cDiff.height = size;
  const gDiff = cDiff.getContext("2d");

  const cEmis = document.createElement("canvas");
  cEmis.width = size; cEmis.height = size;
  const gEmis = cEmis.getContext("2d");

  gDiff.fillStyle = baseHex;
  gDiff.fillRect(0, 0, size, size);
  gEmis.fillStyle = "#000000";
  gEmis.fillRect(0, 0, size, size);

  let seed = 4219 + crackCount * 131 + seedOffset * 997;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Multi-scale carved stone weathering & mineral grain
  for (let i = 0; i < 2200; i++) {
    const x = rand() * size, y = rand() * size, w = 1 + rand() * 5, h = 1 + rand() * 4;
    const isLight = rand() > 0.52;
    gDiff.fillStyle = isLight ? "rgba(244, 240, 230, 0.045)" : "rgba(6, 8, 12, 0.095)";
    gDiff.fillRect(x, y, w, h);
  }

  // Flagstone slabs with staggered brick offset, recessed mortar & subtle lit top-left bevels!
  if (tileGrid) {
    const step = size / 4;
    for (let row = 0; row < 4; row++) {
      const offsetX = (row % 2) * (step * 0.5);
      for (let col = -1; col < 5; col++) {
        const tx = col * step + offsetX;
        const ty = row * step;
        // Subtle per-tile tonal variation so stone looks hand-laid, never repetitive
        const shade = (rand() - 0.5) * 14;
        gDiff.fillStyle = shade > 0 ? `rgba(245,240,232,${shade / 300})` : `rgba(8,10,14,${-shade / 240})`;
        gDiff.fillRect(tx + 3, ty + 3, step - 6, step - 6);

        if (bevels) {
          gDiff.strokeStyle = "rgba(255, 250, 240, 0.09)";
          gDiff.lineWidth = 2;
          gDiff.beginPath();
          gDiff.moveTo(tx + 3, ty + step - 4);
          gDiff.lineTo(tx + 3, ty + 3);
          gDiff.lineTo(tx + step - 4, ty + 3);
          gDiff.stroke();
        }

        // Recessed dark grout seam
        gDiff.strokeStyle = "rgba(8, 10, 15, 0.72)";
        gDiff.lineWidth = 3.5;
        gDiff.strokeRect(tx, ty, step, step);
      }
    }

    if (runeCircles) {
      gDiff.strokeStyle = "rgba(228, 188, 104, 0.16)";
      gDiff.lineWidth = 2;
      gDiff.strokeRect(size * 0.15, size * 0.15, size * 0.7, size * 0.7);
    }
  }

  // Delicate branching Kintsugi Gold Cracks (fine gilded lacquer veins!)
  const drawBranch = (x, y, angle, len, width, depth) => {
    if (depth <= 0 || len < 7) return;
    let cx = x, cy = y, a = angle;
    const steps = Math.max(4, Math.floor(len / 11));
    gDiff.beginPath(); gDiff.moveTo(cx, cy);
    gEmis.beginPath(); gEmis.moveTo(cx, cy);
    for (let s = 0; s < steps; s++) {
      a += (rand() - 0.5) * 0.62;
      const seg = len / steps;
      cx += Math.cos(a) * seg;
      cy += Math.sin(a) * seg;
      gDiff.lineTo(cx, cy);
      gEmis.lineTo(cx, cy);
      if (s > 1 && rand() < 0.26 && depth > 1) {
        drawBranch(cx, cy, a + (rand() > 0.5 ? 0.68 : -0.68), len * 0.52, width * 0.62, depth - 1);
      }
    }
    // Dark fracture shadow edge under the gold
    gDiff.strokeStyle = "rgba(10, 8, 5, 0.55)";
    gDiff.lineWidth = width + 2.0;
    gDiff.lineCap = "round";
    gDiff.stroke();

    // Molten Kintsugi Gold fill
    gDiff.strokeStyle = veinHex;
    gDiff.lineWidth = width;
    gDiff.stroke();

    gEmis.strokeStyle = veinHex;
    gEmis.lineWidth = width * 1.15;
    gEmis.lineCap = "round";
    gEmis.stroke();
  };

  for (let i = 0; i < crackCount; i++) {
    drawBranch(rand() * size, rand() * size, rand() * Math.PI * 2, 48 + rand() * 115, 0.9 + rand() * 1.0, 2);
  }

  const wrap = (canvas) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  };
  return { map: wrap(cDiff), emissiveMap: wrap(cEmis) };
}

function makePorcelainTexture() {
  const size = 256;
  const c = document.createElement("canvas");
  c.width = size; c.height = size;
  const g = c.getContext("2d");

  const grad = g.createRadialGradient(size * 0.5, size * 0.35, 10, size * 0.5, size * 0.5, size * 0.72);
  grad.addColorStop(0, "#fffdf8");
  grad.addColorStop(0.65, "#f0eadf");
  grad.addColorStop(1, "#d5cdc0");
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);

  // Fine hairline kintsugi gold crack across brow & cheek
  g.strokeStyle = "#deb45e";
  g.lineWidth = 2.0;
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(48, 22); g.lineTo(86, 82); g.lineTo(74, 134); g.lineTo(114, 188);
  g.stroke();

  g.lineWidth = 1.1;
  g.beginPath();
  g.moveTo(86, 82); g.lineTo(132, 98);
  g.moveTo(74, 134); g.lineTo(52, 162);
  g.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeShadowBlobTexture() {
  const size = 128;
  const c = document.createElement("canvas");
  c.width = size; c.height = size;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(size / 2, size / 2, 8, size / 2, size / 2, size / 2);
  grad.addColorStop(0, "rgba(7, 9, 14, 0.76)");
  grad.addColorStop(0.5, "rgba(7, 9, 14, 0.38)");
  grad.addColorStop(1, "rgba(7, 9, 14, 0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(c);
}

export function createMaterialLibrary() {
  const floorTex = makeKintsugiTextures("#606872", "#e8c068", { tileGrid: true, crackCount: 7, size: 512, seedOffset: 1 });
  floorTex.map.repeat.set(3, 2.5);
  floorTex.emissiveMap.repeat.set(3, 2.5);

  const stoneTex = makeKintsugiTextures("#2b323d", "#dfb358", { tileGrid: false, crackCount: 5, size: 256, seedOffset: 2 });
  const armorTex = makeKintsugiTextures("#1a2029", "#e6bc64", { tileGrid: false, crackCount: 5, size: 256, seedOffset: 3 });
  const obsidianTex = makeKintsugiTextures("#131821", "#f0c464", { tileGrid: false, crackCount: 6, size: 256, seedOffset: 4 });
  const porcelainTex = makePorcelainTexture();
  const shadowBlobTex = makeShadowBlobTexture();

  const floorTile = new THREE.MeshLambertMaterial({
    map: floorTex.map,
    emissive: new THREE.Color("#deb050"),
    emissiveMap: floorTex.emissiveMap,
    emissiveIntensity: 0.48
  });

  const darkStone = new THREE.MeshLambertMaterial({
    map: stoneTex.map,
    emissive: new THREE.Color("#cfa044"),
    emissiveMap: stoneTex.emissiveMap,
    emissiveIntensity: 0.38
  });

  const darkArmor = new THREE.MeshPhongMaterial({
    map: armorTex.map,
    emissive: new THREE.Color("#e8be62"),
    emissiveMap: armorTex.emissiveMap,
    emissiveIntensity: 0.52,
    shininess: 36,
    specular: new THREE.Color("#5a6575")
  });

  const obsidian = new THREE.MeshPhongMaterial({
    map: obsidianTex.map,
    emissive: new THREE.Color("#f0c25e"),
    emissiveMap: obsidianTex.emissiveMap,
    emissiveIntensity: 0.68,
    shininess: 65,
    specular: new THREE.Color("#8894a8")
  });

  const porcelain = new THREE.MeshPhongMaterial({
    map: porcelainTex,
    color: new THREE.Color("#fcf9f2"),
    emissive: new THREE.Color("#29251e"),
    emissiveIntensity: 0.2,
    shininess: 48,
    specular: new THREE.Color("#ffffff")
  });

  const porcelainEye = new THREE.MeshBasicMaterial({ color: new THREE.Color("#090b10") });

  const gold = new THREE.MeshPhongMaterial({
    color: new THREE.Color("#ebc26c"),
    emissive: new THREE.Color("#a87822"),
    emissiveIntensity: 0.36,
    shininess: 85,
    specular: new THREE.Color("#fff5d4")
  });

  const goldGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color("#fae09e") });

  const clothDark = new THREE.MeshLambertMaterial({
    color: new THREE.Color("#181d26"),
    side: THREE.DoubleSide
  });

  const distantSpire = new THREE.MeshLambertMaterial({
    color: new THREE.Color("#36414f"),
    fog: true
  });

  const shadowBlob = new THREE.MeshBasicMaterial({
    map: shadowBlobTex,
    transparent: true,
    depthWrite: false
  });

  const makeAccent = (hex, glow = 0.26) => new THREE.MeshLambertMaterial({
    color: new THREE.Color(hex),
    emissive: new THREE.Color(hex),
    emissiveIntensity: glow,
    side: THREE.DoubleSide
  });

  const makeCrystal = (hex) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex) });

  return {
    floorTile, darkStone, darkArmor, obsidian, porcelain, porcelainEye,
    gold, goldGlow, clothDark, distantSpire, shadowBlob, makeAccent, makeCrystal
  };
}
