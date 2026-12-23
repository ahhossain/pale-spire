import * as THREE from "three";

// Lightweight Procedural Kintsugi Gold-Vein Basalt & Porcelain Material Library
// Uses fast Lambert / Phong shaders (3-4x faster than PBR StandardMaterial!) with zero bumpMap overhead
// while preserving crisp kintsugi gold crack emission and smooth porcelain ceramic contrast.

function makeKintsugiTextures(baseHex = "#242933", veinHex = "#e8be6a", tileGrid = true, crackCount = 6) {
  const size = 256; // 256x256 tiles cleanly & uploads 4x faster to GPU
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

  // Subtle deterministic stone grain
  let seed = 1337 + crackCount * 97;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 800; i++) {
    const x = rand() * size, y = rand() * size, r = 1 + rand() * 2.5;
    gDiff.fillStyle = rand() > 0.5 ? "rgba(235, 232, 224, 0.035)" : "rgba(6, 8, 12, 0.08)";
    gDiff.fillRect(x, y, r, r);
  }

  if (tileGrid) {
    const step = 64;
    gDiff.strokeStyle = "rgba(9, 11, 16, 0.62)";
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
  grad.addColorStop(0, "#f7f3eb");
  grad.addColorStop(1, "#e2dccf");
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);

  g.strokeStyle = "#d9ae58";
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(22, 10); g.lineTo(42, 38); g.lineTo(36, 64); g.lineTo(54, 88);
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
  grad.addColorStop(0, "rgba(10, 13, 18, 0.62)");
  grad.addColorStop(0.6, "rgba(10, 13, 18, 0.28)");
  grad.addColorStop(1, "rgba(10, 13, 18, 0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  return tex;
}

export function createMaterialLibrary() {
  const floorTex = makeKintsugiTextures("#58606a", "#e4bc68", true, 6);
  floorTex.map.repeat.set(3, 3);
  floorTex.emissiveMap.repeat.set(3, 3);

  const stoneTex = makeKintsugiTextures("#2d343e", "#d9ae56", false, 5);
  const armorTex = makeKintsugiTextures("#1a1f27", "#e3b962", false, 5);
  const obsidianTex = makeKintsugiTextures("#151921", "#e8be66", false, 5);
  const porcelainTex = makePorcelainTexture();
  const shadowBlobTex = makeShadowBlobTexture();

  // Fast Lambert materials (zero PBR cook-torrance overhead!)
  const floorTile = new THREE.MeshLambertMaterial({
    map: floorTex.map,
    emissive: new THREE.Color("#d9aa4e"),
    emissiveMap: floorTex.emissiveMap,
    emissiveIntensity: 0.45
  });

  const darkStone = new THREE.MeshLambertMaterial({
    map: stoneTex.map,
    emissive: new THREE.Color("#c9993f"),
    emissiveMap: stoneTex.emissiveMap,
    emissiveIntensity: 0.35
  });

  const darkArmor = new THREE.MeshPhongMaterial({
    map: armorTex.map,
    emissive: new THREE.Color("#e4b95c"),
    emissiveMap: armorTex.emissiveMap,
    emissiveIntensity: 0.48,
    shininess: 32,
    specular: new THREE.Color("#4a5360")
  });

  const obsidian = new THREE.MeshPhongMaterial({
    map: obsidianTex.map,
    emissive: new THREE.Color("#eab956"),
    emissiveMap: obsidianTex.emissiveMap,
    emissiveIntensity: 0.62,
    shininess: 55,
    specular: new THREE.Color("#6b7485")
  });

  const porcelain = new THREE.MeshPhongMaterial({
    map: porcelainTex,
    color: new THREE.Color("#f5f0e6"),
    shininess: 40,
    specular: new THREE.Color("#ffffff")
  });

  const porcelainEye = new THREE.MeshBasicMaterial({ color: new THREE.Color("#0b0e13") });

  const gold = new THREE.MeshPhongMaterial({
    color: new THREE.Color("#e4ba64"),
    emissive: new THREE.Color("#9e7222"),
    emissiveIntensity: 0.32,
    shininess: 75,
    specular: new THREE.Color("#fff0c4")
  });

  const goldGlow = new THREE.MeshBasicMaterial({
    color: new THREE.Color("#f7d588")
  });

  const clothDark = new THREE.MeshLambertMaterial({
    color: new THREE.Color("#1a1f28"),
    side: THREE.DoubleSide
  });

  const shadowBlob = new THREE.MeshBasicMaterial({
    map: shadowBlobTex,
    transparent: true,
    depthWrite: false
  });

  const makeAccent = (hex, glow = 0.22) => new THREE.MeshLambertMaterial({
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
