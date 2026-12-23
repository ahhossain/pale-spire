import * as THREE from "three";

// Procedural Kintsugi Gold-Vein Basalt & Porcelain Texture Generators
// Creates crisp ceramic/stone grain + glowing gold crack seams at boot with zero external assets!

function makeKintsugiTextures(baseHex = "#242933", veinHex = "#e8be6a", tileGrid = true, crackCount = 14) {
  const size = 512;
  const cDiff = document.createElement("canvas");
  cDiff.width = size; cDiff.height = size;
  const gDiff = cDiff.getContext("2d");

  const cEmis = document.createElement("canvas");
  cEmis.width = size; cEmis.height = size;
  const gEmis = cEmis.getContext("2d");

  const cBump = document.createElement("canvas");
  cBump.width = size; cBump.height = size;
  const gBump = cBump.getContext("2d");

  // Base matte stone fill
  gDiff.fillStyle = baseHex;
  gDiff.fillRect(0, 0, size, size);
  gEmis.fillStyle = "#000000";
  gEmis.fillRect(0, 0, size, size);
  gBump.fillStyle = "#808080";
  gBump.fillRect(0, 0, size, size);

  // Subtle mineral stone speckle grain (deterministic PRNG)
  let seed = 1337 + crackCount * 97;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 2400; i++) {
    const x = rand() * size, y = rand() * size, r = 1 + rand() * 3.5;
    const light = rand() > 0.5;
    gDiff.fillStyle = light ? "rgba(235, 232, 224, 0.032)" : "rgba(6, 8, 12, 0.08)";
    gDiff.fillRect(x, y, r, r);
    gBump.fillStyle = light ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.08)";
    gBump.fillRect(x, y, r, r);
  }

  // Carved flagstones if tileGrid enabled
  if (tileGrid) {
    const step = 128;
    gDiff.strokeStyle = "rgba(9, 11, 16, 0.65)";
    gDiff.lineWidth = 4;
    gBump.strokeStyle = "#181818";
    gBump.lineWidth = 5;
    for (let x = 0; x <= size; x += step) {
      gDiff.beginPath(); gDiff.moveTo(x, 0); gDiff.lineTo(x, size); gDiff.stroke();
      gBump.beginPath(); gBump.moveTo(x, 0); gBump.lineTo(x, size); gBump.stroke();
    }
    for (let y = 0; y <= size; y += step) {
      gDiff.beginPath(); gDiff.moveTo(0, y); gDiff.lineTo(size, y); gDiff.stroke();
      gBump.beginPath(); gBump.moveTo(0, y); gBump.lineTo(size, y); gBump.stroke();
    }
    // Subtle lighter bevel edge on tiles
    gDiff.strokeStyle = "rgba(220, 215, 200, 0.06)";
    gDiff.lineWidth = 1.5;
    for (let x = 3; x < size; x += step) {
      gDiff.beginPath(); gDiff.moveTo(x, 0); gDiff.lineTo(x, size); gDiff.stroke();
    }
  }

  // Branching Kintsugi Gold Cracks!
  const drawBranch = (x, y, angle, len, width, depth) => {
    if (depth <= 0 || len < 8) return;
    let cx = x, cy = y, a = angle;
    const steps = Math.max(3, Math.floor(len / 14));
    gDiff.beginPath(); gDiff.moveTo(cx, cy);
    gEmis.beginPath(); gEmis.moveTo(cx, cy);
    gBump.beginPath(); gBump.moveTo(cx, cy);

    for (let s = 0; s < steps; s++) {
      a += (rand() - 0.5) * 0.68;
      const seg = len / steps;
      cx += Math.cos(a) * seg;
      cy += Math.sin(a) * seg;
      gDiff.lineTo(cx, cy);
      gEmis.lineTo(cx, cy);
      gBump.lineTo(cx, cy);
      if (s > 1 && rand() < 0.28 && depth > 1) {
        drawBranch(cx, cy, a + (rand() > 0.5 ? 0.75 : -0.75), len * 0.52, width * 0.65, depth - 1);
      }
    }
    gDiff.strokeStyle = veinHex;
    gDiff.lineWidth = width;
    gDiff.lineCap = "round";
    gDiff.stroke();

    gEmis.strokeStyle = veinHex;
    gEmis.lineWidth = width * 1.15;
    gEmis.lineCap = "round";
    gEmis.stroke();

    gBump.strokeStyle = "#d8d8d8";
    gBump.lineWidth = width;
    gBump.stroke();
  };

  for (let i = 0; i < crackCount; i++) {
    drawBranch(rand() * size, rand() * size, rand() * Math.PI * 2, 58 + rand() * 110, 0.85 + rand() * 0.9, 2);
  }

  const wrap = (canvas, isColor = true) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };
  return {
    map: wrap(cDiff, true),
    emissiveMap: wrap(cEmis, true),
    bumpMap: wrap(cBump, false)
  };
}

function makePorcelainTexture() {
  const size = 256;
  const c = document.createElement("canvas");
  c.width = size; c.height = size;
  const g = c.getContext("2d");

  // Smooth warm chalk-ivory porcelain gradient
  const grad = g.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, "#f7f3eb");
  grad.addColorStop(1, "#e2dccf");
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);

  // Delicate hairline kintsugi gold crack across cheek/forehead
  g.strokeStyle = "#d9ae58";
  g.lineWidth = 1.8;
  g.beginPath();
  g.moveTo(45, 20);
  g.lineTo(82, 78);
  g.lineTo(72, 128);
  g.lineTo(108, 174);
  g.stroke();

  g.lineWidth = 1.0;
  g.beginPath();
  g.moveTo(82, 78);
  g.lineTo(128, 92);
  g.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createMaterialLibrary() {
  // Pale weathered limestone terrace tiles with fine kintsugi gold seams (so dark silhouettes & shadows POP!)
  const floorTex = makeKintsugiTextures("#58606a", "#e4bc68", true, 7);
  floorTex.map.repeat.set(3, 3);
  floorTex.emissiveMap.repeat.set(3, 3);
  floorTex.bumpMap.repeat.set(3, 3);

  const stoneTex = makeKintsugiTextures("#2d343e", "#d9ae56", false, 5);
  const armorTex = makeKintsugiTextures("#1a1f27", "#e3b962", false, 5);
  const obsidianTex = makeKintsugiTextures("#151921", "#e8be66", false, 6);
  const porcelainTex = makePorcelainTexture();

  const floorTile = new THREE.MeshStandardMaterial({
    map: floorTex.map,
    emissive: new THREE.Color("#d9aa4e"),
    emissiveMap: floorTex.emissiveMap,
    emissiveIntensity: 0.45,
    bumpMap: floorTex.bumpMap,
    bumpScale: 0.04,
    roughness: 0.88,
    metalness: 0.1
  });

  const darkStone = new THREE.MeshStandardMaterial({
    map: stoneTex.map,
    emissive: new THREE.Color("#c9993f"),
    emissiveMap: stoneTex.emissiveMap,
    emissiveIntensity: 0.35,
    bumpMap: stoneTex.bumpMap,
    bumpScale: 0.03,
    roughness: 0.9,
    metalness: 0.12
  });

  const darkArmor = new THREE.MeshStandardMaterial({
    map: armorTex.map,
    emissive: new THREE.Color("#e4b95c"),
    emissiveMap: armorTex.emissiveMap,
    emissiveIntensity: 0.48,
    roughness: 0.48,
    metalness: 0.44
  });

  const obsidian = new THREE.MeshStandardMaterial({
    map: obsidianTex.map,
    emissive: new THREE.Color("#eab956"),
    emissiveMap: obsidianTex.emissiveMap,
    emissiveIntensity: 0.62,
    roughness: 0.32,
    metalness: 0.56
  });

  const porcelain = new THREE.MeshStandardMaterial({
    map: porcelainTex,
    color: new THREE.Color("#f3eee3"),
    roughness: 0.36,
    metalness: 0.06
  });

  const porcelainEye = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#0d1015"),
    roughness: 0.9,
    metalness: 0.1
  });

  const gold = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#e4ba64"),
    emissive: new THREE.Color("#9e7222"),
    emissiveIntensity: 0.35,
    roughness: 0.28,
    metalness: 0.84
  });

  const goldGlow = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#ffdf94"),
    emissive: new THREE.Color("#f0b84a"),
    emissiveIntensity: 1.5,
    roughness: 0.2,
    metalness: 0.4
  });

  const clothDark = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#1a1f28"),
    roughness: 0.92,
    metalness: 0.05,
    side: THREE.DoubleSide
  });

  const makeAccent = (hex, glow = 0.25) => new THREE.MeshStandardMaterial({
    color: new THREE.Color(hex),
    emissive: new THREE.Color(hex),
    emissiveIntensity: glow,
    roughness: 0.45,
    metalness: 0.25,
    side: THREE.DoubleSide
  });

  const makeCrystal = (hex, glow = 1.2) => new THREE.MeshStandardMaterial({
    color: new THREE.Color(hex),
    emissive: new THREE.Color(hex),
    emissiveIntensity: glow,
    roughness: 0.18,
    metalness: 0.22
  });

  return {
    floorTile,
    darkStone,
    darkArmor,
    obsidian,
    porcelain,
    porcelainEye,
    gold,
    goldGlow,
    clothDark,
    makeAccent,
    makeCrystal
  };
}
