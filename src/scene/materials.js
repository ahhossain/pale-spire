import * as THREE from "three";

// Studio-Grade Porcelain, Obsidian & Kintsugi Gold PBR Material Library
// Generates 1024x1024 procedural Albedo + Bump/Height + Roughness + Kintsugi Gold Emissive maps,
// clearcoat glazed ceramic porcelain, brushed molten gold, pleated dark cloth, and an Alpine Overcast IBL envMap!

function createSeededRand(seedInit) {
  let seed = seedInit;
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

function makeKintsugiPBR(opts = {}) {
  const {
    baseHex = "#ada79a",
    baseDarkHex = "#8d867a",
    veinHex = "#f4c864",
    tileGrid = false,
    tiles = 4,
    crackCount = 8,
    size = 512,
    seedOffset = 0,
    wearAmount = 1.0,
    groutDarkness = 0.65
  } = opts;

  const cDiff = document.createElement("canvas");
  const cBump = document.createElement("canvas");
  const cRough = document.createElement("canvas");
  const cEmis = document.createElement("canvas");
  [cDiff, cBump, cRough, cEmis].forEach(c => { c.width = size; c.height = size; });

  const gDiff = cDiff.getContext("2d");
  const gBump = cBump.getContext("2d");
  const gRough = cRough.getContext("2d");
  const gEmis = cEmis.getContext("2d");

  const rand = createSeededRand(4219 + crackCount * 131 + seedOffset * 997);

  // Base coats
  gDiff.fillStyle = baseHex;
  gDiff.fillRect(0, 0, size, size);
  gBump.fillStyle = "#888888";
  gBump.fillRect(0, 0, size, size);
  gRough.fillStyle = "#c8c8c8"; // ~0.78 roughness default stone
  gRough.fillRect(0, 0, size, size);
  gEmis.fillStyle = "#000000";
  gEmis.fillRect(0, 0, size, size);

  // Soft cloudy mineral variation (water-stained weathered limestone / basalt)
  for (let i = 0; i < 65; i++) {
    const x = rand() * size, y = rand() * size, r = (0.06 + rand() * 0.18) * size;
    const grd = gDiff.createRadialGradient(x, y, 2, x, y, r);
    const dark = rand() > 0.45;
    grd.addColorStop(0, dark ? `rgba(22, 24, 28, ${0.14 * wearAmount})` : `rgba(248, 242, 232, ${0.12 * wearAmount})`);
    grd.addColorStop(1, "rgba(0,0,0,0)");
    gDiff.fillStyle = grd;
    gDiff.fillRect(x - r, y - r, r * 2, r * 2);

    const bGrd = gBump.createRadialGradient(x, y, 2, x, y, r);
    bGrd.addColorStop(0, dark ? "rgba(60,60,60,0.22)" : "rgba(210,210,210,0.18)");
    bGrd.addColorStop(1, "rgba(128,128,128,0)");
    gBump.fillStyle = bGrd;
    gBump.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Fine chiseled grain speckles
  const speckCount = Math.floor(size * 4.5);
  for (let i = 0; i < speckCount; i++) {
    const x = rand() * size, y = rand() * size, w = 1 + rand() * 4.5, h = 1 + rand() * 3.5;
    const isLight = rand() > 0.52;
    gDiff.fillStyle = isLight ? `rgba(255,250,242,${0.055 * wearAmount})` : `rgba(10,12,16,${0.095 * wearAmount})`;
    gDiff.fillRect(x, y, w, h);
    gBump.fillStyle = isLight ? "rgba(225,225,225,0.12)" : "rgba(35,35,35,0.16)";
    gBump.fillRect(x, y, w, h);
  }

  // Hand-laid weathered stone flagstones with chipped joints & subtle individual tinting!
  if (tileGrid) {
    const step = size / tiles;
    for (let row = 0; row < tiles; row++) {
      const offsetX = (row % 2) * (step * 0.45);
      for (let col = -1; col <= tiles; col++) {
        const tx = col * step + offsetX;
        const ty = row * step;
        const shade = (rand() - 0.5) * 26;
        gDiff.fillStyle = shade > 0 ? `rgba(252,246,236,${shade / 240})` : `rgba(18,20,26,${-shade / 220})`;
        gDiff.fillRect(tx + 4, ty + 4, step - 8, step - 8);

        // Raised slab height in bump map + recessed bevel edge
        const slabH = Math.round(135 + (rand() - 0.5) * 28);
        gBump.fillStyle = `rgb(${slabH},${slabH},${slabH})`;
        gBump.fillRect(tx + 5, ty + 5, step - 10, step - 10);

        // Chiseled warm top-left highlight bevel
        gDiff.strokeStyle = "rgba(255, 250, 240, 0.16)";
        gDiff.lineWidth = 2.4;
        gDiff.beginPath();
        gDiff.moveTo(tx + 5, ty + step - 5);
        gDiff.lineTo(tx + 5, ty + 5);
        gDiff.lineTo(tx + step - 5, ty + 5);
        gDiff.stroke();

        // Deep hand-cut irregular grout seam
        gDiff.strokeStyle = `rgba(14, 16, 22, ${groutDarkness})`;
        gDiff.lineWidth = 4.2;
        gDiff.strokeRect(tx, ty, step, step);

        gBump.strokeStyle = "#181818";
        gBump.lineWidth = 6;
        gBump.strokeRect(tx, ty, step, step);

        gRough.strokeStyle = "#f2f2f2";
        gRough.lineWidth = 5;
        gRough.strokeRect(tx, ty, step, step);
      }
    }
  } else {
    // Subtle dark slate stratification lines for basalt walls & armor
    gDiff.strokeStyle = baseDarkHex;
    gDiff.globalAlpha = 0.22;
    for (let i = 0; i < 18; i++) {
      gDiff.lineWidth = 1 + rand() * 3;
      const y = rand() * size;
      gDiff.beginPath();
      gDiff.moveTo(0, y);
      gDiff.bezierCurveTo(size * 0.33, y + (rand() - 0.5) * 28, size * 0.66, y + (rand() - 0.5) * 28, size, y + (rand() - 0.5) * 16);
      gDiff.stroke();
    }
    gDiff.globalAlpha = 1;
  }

  // Delicate branching Kintsugi Gold Lacquer Cracks (metallic shiny gold seams recessed in dark stone cracks!)
  const drawBranch = (x, y, angle, len, width, depth) => {
    if (depth <= 0 || len < 9) return;
    let cx = x, cy = y, a = angle;
    const steps = Math.max(5, Math.floor(len / 12));
    const pts = [[cx, cy]];
    for (let s = 0; s < steps; s++) {
      a += (rand() - 0.5) * 0.58;
      const seg = len / steps;
      cx += Math.cos(a) * seg;
      cy += Math.sin(a) * seg;
      pts.push([cx, cy]);
      if (s > 1 && rand() < 0.26 && depth > 1) {
        drawBranch(cx, cy, a + (rand() > 0.5 ? 0.68 : -0.68), len * 0.55, width * 0.64, depth - 1);
      }
    }
    const trace = (ctx) => {
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.stroke();
    };

    // Dark recessed fracture trench
    gDiff.strokeStyle = "rgba(8, 7, 5, 0.72)";
    gDiff.lineWidth = width + 2.6;
    trace(gDiff);

    gBump.strokeStyle = "#101010";
    gBump.lineWidth = width + 3.2;
    trace(gBump);

    // Molten Kintsugi Gold vein fill (bright metallic core + smooth roughness!)
    gDiff.strokeStyle = veinHex;
    gDiff.lineWidth = width;
    trace(gDiff);

    gBump.strokeStyle = "#c8c8c8"; // gold lacquer slightly raised inside crack
    gBump.lineWidth = Math.max(1, width * 0.8);
    trace(gBump);

    gRough.strokeStyle = "#262626"; // shiny metallic gold!
    gRough.lineWidth = width + 0.8;
    trace(gRough);

    gEmis.strokeStyle = veinHex;
    gEmis.lineWidth = width * 1.1;
    trace(gEmis);
  };

  for (let i = 0; i < crackCount; i++) {
    drawBranch(
      rand() * size, rand() * size,
      rand() * Math.PI * 2,
      size * (0.14 + rand() * 0.24),
      Math.max(1.2, size * 0.0032 * (0.7 + rand() * 0.7)),
      2
    );
  }

  const wrap = (canvas, isColor = true) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return tex;
  };
  return {
    map: wrap(cDiff, true),
    bumpMap: wrap(cBump, false),
    roughnessMap: wrap(cRough, false),
    emissiveMap: wrap(cEmis, true)
  };
}

function makePorcelainTextures() {
  const size = 512;
  const cDiff = document.createElement("canvas");
  const cBump = document.createElement("canvas");
  const cEmis = document.createElement("canvas");
  [cDiff, cBump, cEmis].forEach(c => { c.width = size; c.height = size; });

  const g = cDiff.getContext("2d");
  const gb = cBump.getContext("2d");
  const ge = cEmis.getContext("2d");

  const grad = g.createRadialGradient(size * 0.5, size * 0.38, 18, size * 0.5, size * 0.5, size * 0.68);
  grad.addColorStop(0, "#ffffff");
  grad.addColorStop(0.55, "#f3eee4");
  grad.addColorStop(1, "#d8d1c4");
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);

  gb.fillStyle = "#c8c8c8";
  gb.fillRect(0, 0, size, size);
  ge.fillStyle = "#000000";
  ge.fillRect(0, 0, size, size);

  // Subtle delicate hairline kintsugi gold repair across forehead & cheek (just like concept art!)
  const drawCrack = (ctx, col, w) => {
    ctx.strokeStyle = col;
    ctx.lineWidth = w;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(116, 48); ctx.lineTo(174, 152); ctx.lineTo(156, 256); ctx.lineTo(222, 366);
    ctx.stroke();
    ctx.lineWidth = w * 0.6;
    ctx.beginPath();
    ctx.moveTo(174, 152); ctx.lineTo(246, 186);
    ctx.moveTo(156, 256); ctx.lineTo(106, 314);
    ctx.stroke();
  };
  drawCrack(g, "#b38736", 3.6);
  drawCrack(g, "#f5d07a", 2.0);
  drawCrack(gb, "#303030", 3.0);
  drawCrack(ge, "#f2c664", 1.8);

  const mk = (c, isCol) => {
    const t = new THREE.CanvasTexture(c);
    if (isCol) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };
  return { map: mk(cDiff, true), bumpMap: mk(cBump, false), emissiveMap: mk(cEmis, true) };
}

function makeClothTextures() {
  const size = 256;
  const cDiff = document.createElement("canvas");
  const cBump = document.createElement("canvas");
  [cDiff, cBump].forEach(c => { c.width = size; c.height = size; });
  const gd = cDiff.getContext("2d");
  const gb = cBump.getContext("2d");
  const rand = createSeededRand(8821);

  gd.fillStyle = "#22262e";
  gd.fillRect(0, 0, size, size);
  gb.fillStyle = "#808080";
  gb.fillRect(0, 0, size, size);

  // Woven heavy ceremonial cloth vertical folds & subtle gold thread weave
  for (let x = 0; x < size; x += 2) {
    const fold = Math.sin((x / size) * Math.PI * 12) * 18;
    gd.fillStyle = fold > 0 ? `rgba(235,230,220,${fold / 260})` : `rgba(4,5,8,${-fold / 140})`;
    gd.fillRect(x, 0, 2, size);
    const bv = Math.round(128 + fold * 2.2);
    gb.fillStyle = `rgb(${bv},${bv},${bv})`;
    gb.fillRect(x, 0, 2, size);
  }
  for (let i = 0; i < 900; i++) {
    gd.fillStyle = rand() > 0.5 ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.06)";
    gd.fillRect(rand() * size, rand() * size, 2, 1);
  }

  const mk = (c, col) => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(2, 2);
    if (col) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  return { map: mk(cDiff, true), bumpMap: mk(cBump, false) };
}

function makeShadowBlobTexture() {
  const size = 128;
  const c = document.createElement("canvas");
  c.width = size; c.height = size;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(size / 2, size / 2, 10, size / 2, size / 2, size / 2);
  grad.addColorStop(0, "rgba(10, 12, 16, 0.58)");
  grad.addColorStop(0.55, "rgba(10, 12, 16, 0.24)");
  grad.addColorStop(1, "rgba(10, 12, 16, 0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(c);
}

// Build an Alpine Overcast + Warm Golden Horizon Studio Environment Map so PBR Porcelain & Gold gleam realistically!
export function createAlpineEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();

  // Overcast pale alpine sky dome with soft cool zenith, misty pale horizon, and dark chasm below
  const skyGeo = new THREE.SphereGeometry(20, 24, 16);
  const pos = skyGeo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const cZenith = new THREE.Color("#b4c2ce");
  const cHorizon = new THREE.Color("#dde3e8");
  const cWarmRim = new THREE.Color("#fae0b4");
  const cGround = new THREE.Color("#262c35");
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i) / 20;
    const x = pos.getX(i) / 20;
    if (y >= 0) {
      tmp.lerpColors(cHorizon, cZenith, Math.pow(y, 0.65));
      if (x > 0.2 && y < 0.45) tmp.lerp(cWarmRim, (x - 0.2) * (1 - y / 0.45) * 0.45);
    } else {
      tmp.lerpColors(cHorizon, cGround, Math.pow(-y, 0.45));
    }
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  skyGeo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  envScene.add(new THREE.Mesh(skyGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));

  // Soft studio key & warm gold rim light cards for crisp porcelain & metallic gold specular reflections
  const keyCard = new THREE.Mesh(new THREE.PlaneGeometry(14, 10), new THREE.MeshBasicMaterial({ color: "#fffaf0", side: THREE.DoubleSide }));
  keyCard.position.set(-10, 12, 8);
  keyCard.lookAt(0, 0, 0);
  envScene.add(keyCard);

  const rimCard = new THREE.Mesh(new THREE.PlaneGeometry(10, 8), new THREE.MeshBasicMaterial({ color: "#ffe0a3", side: THREE.DoubleSide }));
  rimCard.position.set(11, 5, -9);
  rimCard.lookAt(0, 0, 0);
  envScene.add(rimCard);

  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return rt.texture;
}

export function createMaterialLibrary() {
  // 1. Pale Warm Limestone Flagstones (center arena floor — matches concept art!)
  const floorTex = makeKintsugiPBR({
    baseHex: "#aba498",
    baseDarkHex: "#878073",
    veinHex: "#f0c360",
    tileGrid: true,
    tiles: 4,
    crackCount: 9,
    size: 1024,
    seedOffset: 1,
    wearAmount: 1.15,
    groutDarkness: 0.72
  });
  floorTex.map.repeat.set(2.5, 1.8);
  floorTex.bumpMap.repeat.set(2.5, 1.8);
  floorTex.roughnessMap.repeat.set(2.5, 1.8);
  floorTex.emissiveMap.repeat.set(2.5, 1.8);

  // 2. Dark Weathered Basalt / Slate Architecture (perimeter slabs, stairs, archway, cliffs!)
  const stoneTex = makeKintsugiPBR({
    baseHex: "#3a404a",
    baseDarkHex: "#242931",
    veinHex: "#eab954",
    tileGrid: false,
    crackCount: 7,
    size: 512,
    seedOffset: 2,
    wearAmount: 1.1
  });

  // 3. Sculpted Dark Gunmetal / Matte Obsidian Armor with Gold Kintsugi Seams
  const armorTex = makeKintsugiPBR({
    baseHex: "#232832",
    baseDarkHex: "#151920",
    veinHex: "#f2c45e",
    tileGrid: false,
    crackCount: 6,
    size: 512,
    seedOffset: 3,
    wearAmount: 0.85
  });

  // 4. Glossy Fractured Obsidian (Hound carapace, pillars, weapons!)
  const obsidianTex = makeKintsugiPBR({
    baseHex: "#191e26",
    baseDarkHex: "#0f1218",
    veinHex: "#f8cc68",
    tileGrid: false,
    crackCount: 8,
    size: 512,
    seedOffset: 4,
    wearAmount: 0.75
  });

  const porcelainTex = makePorcelainTextures();
  const clothTex = makeClothTextures();
  const shadowBlobTex = makeShadowBlobTexture();

  const floorTile = new THREE.MeshStandardMaterial({
    map: floorTex.map,
    bumpMap: floorTex.bumpMap,
    bumpScale: 0.06,
    roughnessMap: floorTex.roughnessMap,
    roughness: 0.88,
    metalness: 0.08,
    emissive: new THREE.Color("#e8b64c"),
    emissiveMap: floorTex.emissiveMap,
    emissiveIntensity: 0.65
  });

  const darkStone = new THREE.MeshStandardMaterial({
    map: stoneTex.map,
    bumpMap: stoneTex.bumpMap,
    bumpScale: 0.075,
    roughnessMap: stoneTex.roughnessMap,
    roughness: 0.84,
    metalness: 0.14,
    emissive: new THREE.Color("#e0ac42"),
    emissiveMap: stoneTex.emissiveMap,
    emissiveIntensity: 0.55
  });

  const darkArmor = new THREE.MeshStandardMaterial({
    map: armorTex.map,
    bumpMap: armorTex.bumpMap,
    bumpScale: 0.035,
    roughnessMap: armorTex.roughnessMap,
    roughness: 0.44,
    metalness: 0.52,
    emissive: new THREE.Color("#ebb94e"),
    emissiveMap: armorTex.emissiveMap,
    emissiveIntensity: 0.85
  });

  const obsidian = new THREE.MeshStandardMaterial({
    map: obsidianTex.map,
    bumpMap: obsidianTex.bumpMap,
    bumpScale: 0.04,
    roughnessMap: obsidianTex.roughnessMap,
    roughness: 0.24,
    metalness: 0.68,
    emissive: new THREE.Color("#f5c252"),
    emissiveMap: obsidianTex.emissiveMap,
    emissiveIntensity: 1.05
  });

  // Razor-sharp faceted crystalline obsidian for the Crag-Hound (matches concept art!)
  const obsidianFaceted = obsidian.clone();
  obsidianFaceted.flatShading = true;

  // Glazed Ceramic Porcelain with real Clearcoat sheen!
  const porcelain = new THREE.MeshPhysicalMaterial({
    map: porcelainTex.map,
    bumpMap: porcelainTex.bumpMap,
    bumpScale: 0.015,
    emissive: new THREE.Color("#e8b956"),
    emissiveMap: porcelainTex.emissiveMap,
    emissiveIntensity: 0.55,
    color: new THREE.Color("#fbf8f2"),
    roughness: 0.22,
    metalness: 0.02,
    clearcoat: 0.92,
    clearcoatRoughness: 0.14
  });

  const porcelainEye = new THREE.MeshBasicMaterial({ color: new THREE.Color("#07090d") });

  // Brushed Metallic Kintsugi Gold
  const gold = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#efc368"),
    emissive: new THREE.Color("#9e6e18"),
    emissiveIntensity: 0.28,
    roughness: 0.24,
    metalness: 0.90
  });

  // Self-illuminated Molten Gold (triggers crisp selective Bloom!)
  const goldGlow = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#fff0c2"),
    emissive: new THREE.Color("#f7c966"),
    emissiveIntensity: 1.85,
    roughness: 0.18,
    metalness: 0.65
  });

  // Heavy Draped Ceremonial Dark Cloth with woven bump folds
  const clothDark = new THREE.MeshStandardMaterial({
    map: clothTex.map,
    bumpMap: clothTex.bumpMap,
    bumpScale: 0.045,
    color: new THREE.Color("#272c36"),
    roughness: 0.86,
    metalness: 0.05,
    side: THREE.DoubleSide
  });

  // Pale ghostly skin / ceramic limbs for Hollow Cantor
  const paleSpirit = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#b4c0c9"),
    emissive: new THREE.Color("#455566"),
    emissiveIntensity: 0.22,
    roughness: 0.55,
    metalness: 0.05
  });

  const distantSpire = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#5c6876"),
    roughness: 0.92,
    metalness: 0.06,
    fog: true
  });

  const shadowBlob = new THREE.MeshBasicMaterial({
    map: shadowBlobTex,
    transparent: true,
    depthWrite: false
  });

  const makeAccent = (hex, glow = 0.24) => new THREE.MeshStandardMaterial({
    map: clothTex.map,
    bumpMap: clothTex.bumpMap,
    bumpScale: 0.035,
    color: new THREE.Color(hex),
    emissive: new THREE.Color(hex),
    emissiveIntensity: glow,
    roughness: 0.52,
    metalness: 0.22,
    side: THREE.DoubleSide
  });

  // Luminous Crystal / Magic Material (HDR emissive > 1.0 triggers UnrealBloom!)
  const makeCrystal = (hex, intensity = 1.65) => new THREE.MeshStandardMaterial({
    color: new THREE.Color("#ffffff"),
    emissive: new THREE.Color(hex),
    emissiveIntensity: intensity,
    roughness: 0.14,
    metalness: 0.15
  });

  return {
    floorTile, darkStone, darkArmor, obsidian, obsidianFaceted, porcelain, porcelainEye,
    gold, goldGlow, clothDark, paleSpirit, distantSpire, shadowBlob,
    makeAccent, makeCrystal
  };
}
