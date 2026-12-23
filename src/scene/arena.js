import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// High-Fidelity Sculpted Floating Obsidian & Kintsugi Gold Spire Terrace
// Closely inspired by the Porcelain & Kintsugi Gold concept art:
// - Warm pale limestone flagstones bordered by cracked beveled dark basalt slabs
// - Organic displaced jagged cliff rock mass hanging into a rolling pale alpine cloud sea
// - Grand weathered staircase with sloped stone banisters & curved gold-trimmed arched sanctuary doorway
// - Chiseled fractured stone obelisks, subtle scattered rubble stones, & cascading front-right mist waterfall!

function makeCloudPuffTexture(rgbaInner, rgbaMid, rgbaOuter) {
  const size = 128;
  const c = document.createElement("canvas");
  c.width = size; c.height = size;
  const g = c.getContext("2d");
  // Multi-lobe painterly cloud puff (organic, not a plain circle!)
  const puffs = [
    [0.50, 0.52, 0.42],
    [0.34, 0.55, 0.30],
    [0.66, 0.54, 0.32],
    [0.48, 0.38, 0.28],
    [0.56, 0.62, 0.26]
  ];
  puffs.forEach(([px, py, pr]) => {
    const grd = g.createRadialGradient(px * size, py * size, 2, px * size, py * size, pr * size);
    grd.addColorStop(0, rgbaInner);
    grd.addColorStop(0.55, rgbaMid);
    grd.addColorStop(1, rgbaOuter);
    g.fillStyle = grd;
    g.fillRect(0, 0, size, size);
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSoftDiscTexture(stops) {
  const size = 64;
  const c = document.createElement("canvas");
  c.width = size; c.height = size;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  stops.forEach(([pos, col]) => grad.addColorStop(pos, col));
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Deterministic rock/chisel vertex displacement so stone looks carved & fractured, never Lego-boxy!
function chiselGeo(geo, amount = 0.08, seed = 1) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const n1 = Math.sin(x * 3.1 + y * 2.3 + z * 1.9 + seed * 11.7);
    const n2 = Math.cos(x * 5.7 - z * 4.3 + y * 3.7 + seed * 5.3);
    const d = (n1 * 0.65 + n2 * 0.35) * amount;
    pos.setXYZ(i, x + d, y + d * 0.55, z + d);
  }
  g.computeVertexNormals();
  return g;
}

function bakeGeo(geo, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz));
  m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(sx, sy, sz));
  const nonIndexed = geo.index ? geo.toNonIndexed() : geo.clone();
  nonIndexed.applyMatrix4(m);
  if (!nonIndexed.attributes.uv) {
    // Ensure UVs exist for merge compatibility
    const count = nonIndexed.attributes.position.count;
    nonIndexed.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }
  return nonIndexed;
}

// Create a beveled polygonal stone slab (looks like genuine hand-cut masonry!)
function makeBeveledSlab(pts, depth = 0.32, bevel = 0.055) {
  const shape = new THREE.Shape();
  shape.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) shape.lineTo(pts[i][0], pts[i][1]);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2
  });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

// Create a true sculpted Gothic/Sanctuary Stone Archway
function makeArchwayGeo(outerW, outerH, innerW, innerH, depth) {
  const shape = new THREE.Shape();
  const hw = outerW / 2;
  shape.moveTo(-hw, 0);
  shape.lineTo(-hw, outerH);
  shape.lineTo(hw, outerH);
  shape.lineTo(hw, 0);
  const ihw = innerW / 2;
  const springY = innerH - ihw;
  shape.lineTo(ihw, 0);
  shape.lineTo(ihw, springY);
  shape.absarc(0, springY, ihw, 0, Math.PI, false);
  shape.lineTo(-ihw, 0);
  shape.closePath();

  return new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 2,
    curveSegments: 18
  });
}

const BIOMES = [
  // Floors 1-2: Luminous Alpine Mist (matches original concept art daylight & pale cloud sea!)
  {
    bg: "#b8c3cc", fog: "#c5cfd6", density: 0.023,
    hemiSky: "#edf3f8", hemiGround: "#3b424d", hemiInt: 1.05,
    keyCol: "#fff8ec", keyInt: 2.05,
    rimCol: "#f5cb78", rimInt: 0.85,
    cloudTint: "#e8eef2"
  },
  // Floors 3-4: Warm Amber Kiln Dusk
  {
    bg: "#7a7072", fog: "#8c7f7c", density: 0.024,
    hemiSky: "#f2dfd0", hemiGround: "#2e2830", hemiInt: 0.95,
    keyCol: "#ffe3be", keyInt: 2.1,
    rimCol: "#f59d52", rimInt: 1.0,
    cloudTint: "#d6c8c0"
  },
  // Floors 5-6: High Pale Summit Twilight
  {
    bg: "#4a586b", fog: "#5c6c80", density: 0.021,
    hemiSky: "#d8e6f8", hemiGround: "#222736", hemiInt: 1.0,
    keyCol: "#f0f5ff", keyInt: 2.15,
    rimCol: "#fae09e", rimInt: 1.15,
    cloudTint: "#b8c7d9"
  }
];

export class SpireArena {
  constructor(scene, mats) {
    this.scene = scene;
    this.mats = mats;
    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.mistSprites = [];
    this.waterfallSprites = [];
    this.brazierFlames = [];
    this.floorRings = [];
    this.aoeLinkLine = null;
    this.aoePositions = new Float32Array(24);
    this.dustPoints = null;
    this.dustVelocities = null;

    this._buildAtmosphere();
    this._buildTerrace();
    this._buildDistantSpires();
    this._buildCloudSeaAndWaterfall();
    this._buildSaltDust();
    this._buildTargetingLayer();
    this.setBiome(0);
  }

  _buildAtmosphere() {
    this.scene.background = new THREE.Color("#b8c3cc");
    this.scene.fog = new THREE.FogExp2("#c5cfd6", 0.023);

    this.hemi = new THREE.HemisphereLight("#edf3f8", "#3b424d", 1.05);
    this.scene.add(this.hemi);

    // High-resolution soft directional key light angled just like the concept art (casting long soft diagonal shadows!)
    this.keyLight = new THREE.DirectionalLight("#fff8ec", 2.05);
    this.keyLight.position.set(-9, 15, 8);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 3;
    this.keyLight.shadow.camera.far = 38;
    const d = 9.8;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.025;
    this.scene.add(this.keyLight);

    // Warm golden rim backlight to make dark obsidian silhouettes & edges pop cleanly against the mist
    this.rimLight = new THREE.DirectionalLight("#f5cb78", 0.85);
    this.rimLight.position.set(10, 6.5, -10);
    this.scene.add(this.rimLight);

    // Subtle front-right cool bounce fill from the cloud sea
    this.fillLight = new THREE.DirectionalLight("#c8daf0", 0.42);
    this.fillLight.position.set(6, 3, 10);
    this.scene.add(this.fillLight);
  }

  setBiome(floorIndex) {
    const bIdx = floorIndex >= 4 ? 2 : floorIndex >= 2 ? 1 : 0;
    const b = BIOMES[bIdx];
    this.scene.background.set(b.bg);
    this.scene.fog.color.set(b.fog);
    this.scene.fog.density = b.density;
    this.hemi.color.set(b.hemiSky);
    this.hemi.groundColor.set(b.hemiGround);
    this.hemi.intensity = b.hemiInt;
    this.keyLight.color.set(b.keyCol);
    this.keyLight.intensity = b.keyInt;
    this.rimLight.color.set(b.rimCol);
    this.rimLight.intensity = b.rimInt;
    this.mistSprites.forEach(sp => sp.material.color.set(b.cloudTint));
  }

  _buildTerrace() {
    // 1. Center Pale Warm Limestone Battle Deck (beveled irregular octagon-like terrace!)
    const deckGeo = makeBeveledSlab([
      [-5.1, -3.3], [4.6, -3.4], [5.4, -1.9], [5.3, 2.7],
      [3.2, 3.8], [-3.8, 3.7], [-5.5, 2.2], [-5.6, -2.0]
    ], 0.56, 0.08);
    // Normalize top planar UVs so the 1024px limestone flagstones map crisply without stretching!
    const dPos = deckGeo.attributes.position;
    const dUv = deckGeo.attributes.uv;
    for (let i = 0; i < dPos.count; i++) {
      dUv.setXY(i, dPos.getX(i) * 0.16 + 0.5, dPos.getZ(i) * 0.16 + 0.5);
    }
    const deck = new THREE.Mesh(deckGeo, this.mats.floorTile);
    deck.position.set(0, -0.58, 0);
    deck.receiveShadow = true;
    deck.castShadow = true;
    this.group.add(deck);

    // 2. Sculpted Dark Basalt Perimeter Slabs, Grand Staircase, Archway & Jagged Cliff Mass (merged!)
    const stoneGeos = [];
    const addChiseledBox = (w, h, d, x, y, z, rx = 0, ry = 0, rz = 0, amt = 0.055, seed = 1) => {
      const g = chiselGeo(new THREE.BoxGeometry(w, h, d, 3, 2, 3), amt, seed);
      stoneGeos.push(bakeGeo(g, x, y, z, rx, ry, rz));
    };

    // Organic jagged cliff rock strata beneath the floating terrace (displaced dodecahedra & fractured crags!)
    const cliffSpecs = [
      [0, -1.55, 0, 5.2, 1.5, 3.6, 1],
      [-3.3, -2.1, 1.4, 2.9, 1.9, 2.5, 2],
      [3.1, -2.2, 0.8, 3.1, 2.1, 2.7, 3],
      [-0.4, -2.9, -0.8, 3.6, 2.2, 2.4, 4],
      [1.8, -3.3, 2.1, 2.2, 1.8, 1.9, 5],
      [-2.1, -3.6, -0.2, 2.3, 1.9, 1.8, 6],
      [4.5, -1.35, -1.9, 1.9, 1.4, 1.8, 7],
      [-4.6, -1.3, -1.8, 2.1, 1.5, 1.9, 8]
    ];
    cliffSpecs.forEach(([cx, cy, cz, sx, sy, sz, seed]) => {
      const rock = chiselGeo(new THREE.IcosahedronGeometry(1.0, 1), 0.16, seed);
      stoneGeos.push(bakeGeo(rock, cx, cy, cz, 0, seed * 0.5, 0, sx, sy, sz));
    });

    // Cracked Dark Slate Border Slabs framing the pale limestone center (exact concept art look!)
    const edgeSlabs = [
      { pts: [[-5.7, 2.2], [-3.6, 3.9], [-1.0, 3.9], [-1.2, 2.9], [-4.5, 2.5]], y: -0.22, h: 0.34 },
      { pts: [[-0.8, 3.9], [2.4, 4.0], [2.6, 3.0], [-0.9, 3.0]], y: -0.24, h: 0.33 },
      { pts: [[3.2, 3.9], [5.6, 2.7], [5.7, 0.8], [4.5, 0.9], [4.3, 2.5], [2.9, 3.1]], y: -0.20, h: 0.36 },
      { pts: [[5.7, 0.5], [5.7, -2.5], [4.4, -3.5], [3.6, -2.6], [4.5, -1.8], [4.6, 0.4]], y: -0.22, h: 0.34 },
      { pts: [[-5.9, -2.3], [-5.9, 2.0], [-4.7, 1.8], [-4.7, -2.1]], y: -0.22, h: 0.35 }
    ];
    edgeSlabs.forEach((sl, idx) => {
      const g = chiselGeo(makeBeveledSlab(sl.pts, sl.h, 0.05), 0.03, 20 + idx);
      stoneGeos.push(bakeGeo(g, 0, sl.y, 0));
    });

    // Low Broken Parapet Walls & Corner Plinths
    addChiseledBox(0.88, 0.85, 0.88, -5.25, 0.42, 2.55, 0, -0.15, 0, 0.06, 31);
    addChiseledBox(0.92, 1.35, 0.92, 5.25, 0.68, 2.25, 0, 0.12, 0, 0.07, 32);
    addChiseledBox(1.8, 0.52, 0.58, 5.35, 0.26, -0.2, 0, 1.57, 0, 0.04, 33);
    addChiseledBox(2.4, 0.48, 0.54, 1.2, 0.24, -3.65, 0, 0, 0, 0.04, 34);

    // Grand Weathered Stone Stairway (back-left, rising to the recessed Sanctuary Archway!)
    for (let s = 0; s < 6; s++) {
      addChiseledBox(3.9, 0.30, 0.68, -2.75, 0.14 + s * 0.28, -3.85 - s * 0.56, 0, 0, 0, 0.035, 40 + s);
    }
    // Upper sanctuary landing terrace behind stairs
    addChiseledBox(7.2, 1.8, 3.6, -2.75, 0.88, -7.8, 0, 0, 0, 0.06, 48);

    // Sloped Stone Stair Banisters + Square Plinth Caps (iconic silhouette from the concept art!)
    [-4.95, -0.55].forEach((bx, bi) => {
      // Sloped stringer beam
      addChiseledBox(0.58, 0.65, 4.1, bx, 1.15, -5.25, 0.46, 0, 0, 0.04, 50 + bi);
      // Lower plinth post
      addChiseledBox(0.74, 0.92, 0.74, bx, 0.46, -3.55, 0, 0, 0, 0.04, 52 + bi);
      // Upper plinth post
      addChiseledBox(0.78, 2.2, 0.78, bx, 1.25, -6.95, 0, 0, 0, 0.04, 54 + bi);
    });

    // True Sculpted Curved Arched Sanctuary Entrance (back-left top!)
    const archGeo = chiselGeo(makeArchwayGeo(5.8, 5.1, 2.6, 3.7, 1.35), 0.045, 60);
    stoneGeos.push(bakeGeo(archGeo, -2.75, 1.72, -8.5));

    // Recessed dark interior behind the archway
    addChiseledBox(3.2, 4.0, 0.5, -2.75, 3.6, -8.7, 0, 0, 0, 0.02, 62);

    // Flanking Sanctuary Wall Buttresses (back-center)
    addChiseledBox(1.2, 4.6, 1.2, 0.55, 2.3, -5.4, 0, 0.06, 0, 0.065, 64);
    addChiseledBox(1.05, 4.2, 1.05, 2.2, 2.1, -6.4, 0, -0.08, 0, 0.06, 65);

    // Scattered small weathered rubble stones on the deck rim (adds instant handcrafted scale!)
    [[-4.7, 0.09, 1.5, 0.28], [-4.3, 0.07, 2.1, 0.2], [4.1, 0.08, 2.9, 0.24], [3.6, 0.07, -2.9, 0.22], [-0.4, 0.06, -3.1, 0.18]].forEach(([rx, ry, rz, rs], ri) => {
      const rGeo = chiselGeo(new THREE.DodecahedronGeometry(rs, 0), 0.04, 70 + ri);
      stoneGeos.push(bakeGeo(rGeo, rx, ry, rz, ri * 0.7, ri * 1.1, 0, 1.2, 0.65, 1.0));
    });

    const stoneMesh = new THREE.Mesh(mergeGeometries(stoneGeos, false), this.mats.darkStone);
    stoneMesh.receiveShadow = true;
    stoneMesh.castShadow = true;
    this.group.add(stoneMesh);

    // 3. Tall Chiseled Fractured Obsidian Monolith Pillars (concept art right-back & foreground!)
    const obsGeos = [];
    const mainPillar = chiselGeo(new THREE.CylinderGeometry(0.46, 0.56, 3.9, 7, 5), 0.075, 81);
    obsGeos.push(bakeGeo(mainPillar, 3.65, 1.95, -3.35, 0, 0.25, 0.02));
    const brokenCap = chiselGeo(new THREE.ConeGeometry(0.48, 0.75, 6), 0.06, 82);
    obsGeos.push(bakeGeo(brokenCap, 3.65, 4.15, -3.35, 0.12, 0.4, -0.18));

    const sidePillar = chiselGeo(new THREE.CylinderGeometry(0.40, 0.48, 1.95, 7, 3), 0.065, 83);
    obsGeos.push(bakeGeo(sidePillar, 5.25, 1.05, 1.55, 0, -0.3, 0.03));

    const obsMesh = new THREE.Mesh(mergeGeometries(obsGeos, false), this.mats.obsidian);
    obsMesh.castShadow = true;
    obsMesh.receiveShadow = true;
    this.group.add(obsMesh);

    // 4. Sculpted Gold Archway Trim & Subtle Kintsugi Cracks on Architecture (matches concept art!)
    const goldGeos = [];
    // Curved kintsugi gold trim hugging the inner sanctuary arch!
    goldGeos.push(bakeGeo(new THREE.TorusGeometry(1.34, 0.055, 8, 28, Math.PI), -2.75, 4.12, -7.12));
    goldGeos.push(bakeGeo(new THREE.BoxGeometry(0.09, 2.42, 0.10), -4.08, 2.92, -7.12));
    goldGeos.push(bakeGeo(new THREE.BoxGeometry(0.09, 2.42, 0.10), -1.42, 2.92, -7.12));
    // Subtle kintsugi gold crack veins inlaid into the terrace rim & main monolith!
    goldGeos.push(bakeGeo(new THREE.BoxGeometry(1.05, 0.045, 1.05), 3.65, 1.45, -3.35, 0, 0.25, 0.22));
    goldGeos.push(bakeGeo(new THREE.BoxGeometry(1.02, 0.035, 1.02), 3.65, 2.55, -3.35, 0, 0.25, -0.18));
    // Delicate thin sunken kintsugi medallion ring in the center limestone (restrained & classy!)
    goldGeos.push(bakeGeo(new THREE.RingGeometry(1.92, 1.955, 48), 0, 0.008, 0.15, -Math.PI / 2, 0, 0));

    const goldTrimMesh = new THREE.Mesh(mergeGeometries(goldGeos, false), this.mats.gold);
    this.group.add(goldTrimMesh);

    // 5. Subtle Warm Kintsugi Lantern Braziers on stair plinths
    const glowTex = makeSoftDiscTexture([
      [0, "rgba(255, 218, 128, 0.62)"],
      [0.45, "rgba(240, 178, 72, 0.20)"],
      [1, "rgba(240, 178, 72, 0)"]
    ]);
    const bowlGeos = [];
    [[-4.95, 0.98, -3.55], [-0.55, 0.98, -3.55]].forEach(([bx, by, bz]) => {
      bowlGeos.push(bakeGeo(new THREE.CylinderGeometry(0.28, 0.16, 0.22, 10), bx, by, bz));
      const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), this.mats.goldGlow);
      flame.scale.set(0.8, 1.4, 0.8);
      flame.position.set(bx, by + 0.22, bz);
      this.group.add(flame);

      const halo = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
      }));
      halo.position.set(bx, by + 0.28, bz);
      halo.scale.set(1.9, 1.9, 1);
      this.group.add(halo);
      this.brazierFlames.push({ flame, halo, baseY: by + 0.22 });
    });
    this.group.add(new THREE.Mesh(mergeGeometries(bowlGeos, false), this.mats.gold));
  }

  _buildDistantSpires() {
    // Distant silhouetted Spire architecture fading smoothly into the pale alpine fog
    const spireGeos = [];
    const addSpire = (w, h, d, x, y, z, ry, seed) => {
      const b = chiselGeo(new THREE.BoxGeometry(w, h, d, 2, 3, 2), 0.14, seed);
      spireGeos.push(bakeGeo(b, x, y, z, 0, ry, 0));
    };
    addSpire(2.8, 18, 2.8, -14.5, -1.0, -16.5, 0.28, 91);
    addSpire(3.4, 22, 3.4, 12.5, 1.5, -19.0, -0.22, 92);
    addSpire(2.2, 14, 2.2, 2.5, -2.5, -21.0, 0.14, 93);
    addSpire(2.6, 15, 2.6, 16.5, -2.0, -9.5, 0.36, 94);
    this.group.add(new THREE.Mesh(mergeGeometries(spireGeos, false), this.mats.distantSpire));
  }

  _buildCloudSeaAndWaterfall() {
    // Painterly layered pale Alpine Cloud Sea swirling around the floating cliff (just like concept art!)
    const cloudTex = makeCloudPuffTexture(
      "rgba(246, 249, 252, 0.52)",
      "rgba(220, 228, 236, 0.22)",
      "rgba(195, 208, 220, 0)"
    );
    const placements = [
      [-10.5, -1.3, -4.5, 9.2, 0.62],
      [9.4, -1.1, -5.2, 10.5, 0.66],
      [11.2, -1.5, 1.8, 9.5, 0.62],
      [-9.2, -1.6, 5.2, 8.6, 0.58],
      [7.8, -1.8, 6.2, 8.8, 0.58],
      [0.4, -2.2, 7.6, 9.4, 0.54],
      [1.2, -2.0, -10.5, 11.2, 0.58],
      [-5.5, -2.6, 0.2, 8.2, 0.45],
      [5.8, -2.5, -1.5, 8.6, 0.48]
    ];
    placements.forEach(([sx, sy, sz, scale, op], i) => {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: cloudTex, color: "#e8eef2", transparent: true, opacity: op, depthWrite: false
      }));
      sp.position.set(sx, sy, sz);
      sp.scale.set(scale * 1.55, scale * 0.72, 1);
      sp.userData = { speed: 0.12 + (i % 3) * 0.04, baseY: sy, phase: i * 1.15 };
      this.group.add(sp);
      this.mistSprites.push(sp);
    });

    // Subtle cascading mist-waterfall spilling over the front-right fractured cliff notch (concept art signature detail!)
    const fallTex = makeSoftDiscTexture([
      [0, "rgba(242, 248, 252, 0.52)"],
      [0.5, "rgba(220, 232, 242, 0.22)"],
      [1, "rgba(210, 225, 238, 0)"]
    ]);
    for (let i = 0; i < 6; i++) {
      const wSp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: fallTex, transparent: true, opacity: 0.52, depthWrite: false
      }));
      wSp.scale.set(0.75, 1.65, 1);
      wSp.userData = { phase: i / 6 };
      this.group.add(wSp);
      this.waterfallSprites.push(wSp);
    }
  }

  _buildSaltDust() {
    const count = 48;
    const pos = new Float32Array(count * 3);
    this.dustVelocities = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 14;
      pos[i * 3 + 1] = Math.random() * 5.2;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 10;
      this.dustVelocities[i] = 0.20 + Math.random() * 0.30;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: "#ffebb3",
      size: 0.08,
      transparent: true,
      opacity: 0.72,
      depthWrite: false
    });
    this.dustPoints = new THREE.Points(geo, mat);
    this.group.add(this.dustPoints);
  }

  _buildTargetingLayer() {
    const outerGeo = new THREE.RingGeometry(0.95, 1.12, 32);
    const innerGeo = new THREE.CircleGeometry(0.92, 32);
    for (let i = 0; i < 6; i++) {
      const g = new THREE.Group();
      const outer = new THREE.Mesh(
        outerGeo,
        new THREE.MeshBasicMaterial({ color: "#e8be6a", transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })
      );
      outer.rotation.x = -Math.PI / 2;
      const inner = new THREE.Mesh(
        innerGeo,
        new THREE.MeshBasicMaterial({ color: "#e8be6a", transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })
      );
      inner.rotation.x = -Math.PI / 2;
      g.add(outer, inner);
      g.position.y = 0.032;
      g.visible = false;
      this.group.add(g);
      this.floorRings.push({ group: g, outer, inner, lastCol: "", lastHov: false });
    }

    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute("position", new THREE.BufferAttribute(this.aoePositions, 3));
    lineGeo.setDrawRange(0, 0);
    const lineMat = new THREE.LineBasicMaterial({ color: "#7cdcf0", transparent: true, opacity: 0.9 });
    this.aoeLinkLine = new THREE.Line(lineGeo, lineMat);
    this.aoeLinkLine.visible = false;
    this.aoeLinkLine.frustumCulled = false;
    this.group.add(this.aoeLinkLine);
  }

  updateFloorRings(ringConfigs, aoePoints = null, aoeColor = "#7cdcf0", time = 0) {
    for (let idx = 0; idx < this.floorRings.length; idx++) {
      const slot = this.floorRings[idx];
      const cfg = ringConfigs[idx];
      if (!cfg) {
        slot.group.visible = false;
        continue;
      }
      slot.group.visible = true;
      slot.group.position.set(cfg.x, 0.035, cfg.z);
      const pulse = 1 + Math.sin(time * (cfg.armed ? 7.5 : 3.5)) * (cfg.armed ? 0.08 : 0.03);
      const sc = (cfg.radius || 1.0) * pulse * (cfg.hovered ? 1.12 : 1.0);
      slot.group.scale.set(sc, 1, sc);

      const wantOuter = cfg.hovered ? "#fff7e2" : cfg.color;
      if (slot.lastCol !== wantOuter || slot.lastHov !== !!cfg.hovered) {
        slot.outer.material.color.set(wantOuter);
        slot.inner.material.color.set(cfg.color);
        slot.lastCol = wantOuter;
        slot.lastHov = !!cfg.hovered;
      }
      slot.outer.material.opacity = cfg.hovered ? 0.98 : (cfg.armed ? 0.88 : 0.62);
      slot.inner.material.opacity = cfg.hovered ? 0.34 : (cfg.armed ? 0.18 : 0.08);
    }

    if (aoePoints && aoePoints.length > 1) {
      const n = Math.min(8, aoePoints.length);
      for (let i = 0; i < n; i++) {
        this.aoePositions[i * 3] = aoePoints[i].x;
        this.aoePositions[i * 3 + 1] = 0.06;
        this.aoePositions[i * 3 + 2] = aoePoints[i].z;
      }
      this.aoeLinkLine.geometry.attributes.position.needsUpdate = true;
      this.aoeLinkLine.geometry.setDrawRange(0, n);
      this.aoeLinkLine.material.color.set(aoeColor);
      this.aoeLinkLine.visible = true;
    } else {
      this.aoeLinkLine.visible = false;
    }
  }

  update(dt, time) {
    for (let i = 0; i < this.mistSprites.length; i++) {
      const sp = this.mistSprites[i];
      sp.position.x += sp.userData.speed * dt;
      if (sp.position.x > 14.5) sp.position.x = -14.5;
      sp.position.y = sp.userData.baseY + Math.sin(time * 0.65 + sp.userData.phase) * 0.16;
    }
    for (let i = 0; i < this.waterfallSprites.length; i++) {
      const w = this.waterfallSprites[i];
      const u = (time * 0.42 + w.userData.phase) % 1;
      w.position.set(2.75 + u * 0.25, -0.05 - u * 2.4, 3.65 + u * 0.42);
      w.material.opacity = Math.sin(u * Math.PI) * 0.52;
    }
    for (let i = 0; i < this.brazierFlames.length; i++) {
      const b = this.brazierFlames[i];
      b.flame.rotation.y = time * 2.2;
      b.flame.position.y = b.baseY + Math.sin(time * 4.5 + i) * 0.03;
      const sc = 1.85 + Math.sin(time * 6.0 + i) * 0.18;
      b.halo.scale.set(sc, sc, 1);
    }
    if (this.dustPoints) {
      const attr = this.dustPoints.geometry.attributes.position;
      for (let i = 0; i < this.dustVelocities.length; i++) {
        let y = attr.getY(i) + this.dustVelocities[i] * dt;
        if (y > 5.4) y = 0.1;
        attr.setY(i, y);
      }
      attr.needsUpdate = true;
    }
  }
}
