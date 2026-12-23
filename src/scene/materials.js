import * as THREE from "three";

// Ultra-Fast Porcelain, Obsidian & Kintsugi Gold Material Library
// Uses ONLY MeshLambertMaterial & MeshBasicMaterial (zero PBR, zero Phong per-pixel pow() specular!)
// Runs smoothly even on integrated laptops and software WebGL while preserving crisp kintsugi gold veins.

function makeKintsugiTextures(baseHex = "#242933", veinHex = "#e8be6a", tileGrid = true, crackCount = 6) {
  const size = 256;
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

  let seed = 1337 + crackCount * 97;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 650; i++) {
    const x = rand() * size, y = rand() * size, r = 1 + rand() * 2.5;
    gDiff.fillStyle = rand() > 0.5 ? "rgba(235, 232, 224, 0.04)" : "rgba(6, 8, 12, 0.09)";
    gDiff.fillRect(x, y, r, r);
  }

  if (tileGrid) {
    const step = 64;
    gDiff.strokeStyle = "rgba(9, 11, 16, 0.65)";
    gDiff.lineWidth = 2;
    for (let x = 0; x <= size; x += step) {
      gDiff.beginPath(); gDiff.moveTo(x, 0); gDiff.lineTo(x, size); gDiff.stroke();
    }
    for (let y = 0; y <= size; y += step) {
      gDiff.beginPath(); gDiff.moveTo(0, y); gDiff.lineTo(size, y); gDiff.stroke();
    }
  }

  const drawBranch = (x, y, angle, len, width, depth) => {
    if (depth <= 0 || len < 5) return;
    let cx = x, cy = y, a = angle;
    const steps = Math.max(3, Math.floor(len / 9));
    gDiff.beginPath(); gDiff.moveTo(cx, cy);
    gEmis.beginPath(); gEmis.moveTo(cx, cy);
    for (let s = 0; s < steps; s++) {
      a += (rand() - 0.5) * 0.65;
      const seg = len / steps;
      cx += Math.cos(a) * seg;
      cy += Math.sin(a) * seg;
      gDiff.lineTo(cx, cy);
      gEmis.lineTo(cx, cy);
      if (s > 1 && rand() < 0.25 && depth > 1) {
        drawBranch(cx, cy, a + (rand() > 0.5 ? 0.72 : -0.72), len * 0.52, width * 0.65, depth - 1);
      }
    }
    gDiff.strokeStyle = veinHex;
    gDiff.lineWidth = width;
    gDiff.lineCap = "round";
    gDiff.stroke();

    gEmis.strokeStyle = veinHex;
    gEmis.lineWidth = width * 1.1;
    gEmis.lineCap = "round";
    gEmis.stroke();
  };

  for (let i = 0; i < crackCount; i++) {
    drawBranch(rand() * size, rand() * size, rand() * Math.PI * 2, 32 + rand() * 58, 0.65 + rand() * 0.65, 2);
  }

  const wrap = (canvas) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    return tex;
  };
  return { map: wrap(cDiff), emissiveMap: wrap(cEmis) };
}

function makePorcelainTexture() {
  const size = 128;
  const c = document.createElement("canvas");
  c.width = size; c.height = size;
  const g = c.getContext("2d");
  const grad = g.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, "#fbf8f2");
  grad.addColorStop(1, "#dfd8ca");
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);

  g.strokeStyle = "#d9ae58";
  g.lineWidth = 1.4;
  g.beginPath();
  g.moveTo(22, 10); g.lineTo(42, 38); g.lineTo(36, 64); g.lineTo(54, 88);
  g.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  return tex;
}

function makeShadowBlobTexture() {
  const size = 64;
  const c = document.createElement("canvas");
  c.width = size; c.height = size;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, "rgba(8, 10, 14, 0.74)");
  grad.addColorStop(0.55, "rgba(8, 10, 14, 0.36)");
  grad.addColorStop(1, "rgba(8, 10, 14, 0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  return tex;
}

export function createMaterialLibrary() {
  const floorTex = makeKintsugiTextures("#58606a", "#e4bc68", true, 6);
  floorTex.map.repeat.set(3, 3);
  floorTex.emissiveMap.repeat.set(3, 3);

  const stoneTex = makeKintsugiTextures("#2e3540", "#d9ae56", false, 5);
  const armorTex = makeKintsugiTextures("#1f2530", "#e3b962", false, 5);
  const obsidianTex = makeKintsugiTextures("#191e27", "#e8be66", false, 5);
  const porcelainTex = makePorcelainTexture();
  const shadowBlobTex = makeShadowBlobTexture();

  // Pure MeshLambertMaterial & MeshBasicMaterial (ultra-cheap GPU shaders!)
  const floorTile = new THREE.MeshLambertMaterial({
    map: floorTex.map,
    emissive: new THREE.Color("#d9aa4e"),
    emissiveMap: floorTex.emissiveMap,
    emissiveIntensity: 0.48
  });

  const darkStone = new THREE.MeshLambertMaterial({
    map: stoneTex.map,
    emissive: new THREE.Color("#c9993f"),
    emissiveMap: stoneTex.emissiveMap,
    emissiveIntensity: 0.36
  });

  const darkArmor = new THREE.MeshLambertMaterial({
    map: armorTex.map,
    emissive: new THREE.Color("#e4b95c"),
    emissiveMap: armorTex.emissiveMap,
    emissiveIntensity: 0.5
  });

  const obsidian = new THREE.MeshLambertMaterial({
    map: obsidianTex.map,
    emissive: new THREE.Color("#eab956"),
    emissiveMap: obsidianTex.emissiveMap,
    emissiveIntensity: 0.65
  });

  const porcelain = new THREE.MeshLambertMaterial({
    map: porcelainTex,
    color: new THREE.Color("#faf6ee"),
    emissive: new THREE.Color("#2b2720"),
    emissiveIntensity: 0.22
  });

  const porcelainEye = new THREE.MeshBasicMaterial({ color: new THREE.Color("#0b0e13") });

  const gold = new THREE.MeshLambertMaterial({
    color: new THREE.Color("#ecc46e"),
    emissive: new THREE.Color("#9e7222"),
    emissiveIntensity: 0.4
  });

  const goldGlow = new THREE.MeshBasicMaterial({
    color: new THREE.Color("#f7d588")
  });

  const clothDark = new THREE.MeshLambertMaterial({
    color: new THREE.Color("#1b2029"),
    side: THREE.DoubleSide
  });

  const shadowBlob = new THREE.MeshBasicMaterial({
    map: shadowBlobTex,
    transparent: true,
    depthWrite: false
  });

  const makeAccent = (hex, glow = 0.25) => new THREE.MeshLambertMaterial({
    color: new THREE.Color(hex),
    emissive: new THREE.Color(hex),
    emissiveIntensity: glow,
    side: THREE.DoubleSide
  });

  const makeCrystal = (hex) => new THREE.MeshBasicMaterial({
    color: new THREE.Color(hex)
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
    shadowBlob,
    makeAccent,
    makeCrystal
  };
}
