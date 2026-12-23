import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// Sculpted Multi-Biome Floating Obsidian & Kintsugi Gold Spire Terrace
// - Carved balustrades, grand steps, fractured archway, obelisk monoliths, distant spire ruins in mist
// - Merged static meshes (keeps GPU draw calls super low!)
// - Dynamic lighting biomes as you climb: Floors 1-2 Alpine Mist, Floors 3-4 Kiln Dusk, Floors 5-6 Pale Summit!
// - Drifting golden Saltglass dust motes & zero-allocation 3D floor targeting rings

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
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  return tex;
}

function bakeGeo(geo, x, y, z, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz));
  m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(1, 1, 1));
  const nonIndexed = geo.index ? geo.toNonIndexed() : geo;
  nonIndexed.applyMatrix4(m);
  return nonIndexed;
}

const BIOMES = [
  // Floors 1-2: Misty Alpine Approaches
  { bg: "#5c6a78", fog: "#6c7b8a", hemiSky: "#e6eef6", hemiGround: "#212834", keyCol: "#fff7e8", rimCol: "#f2ca78", density: 0.024 },
  // Floors 3-4: Amber Kiln Sanctum
  { bg: "#4e474b", fog: "#5e5352", hemiSky: "#ebd8cc", hemiGround: "#1e1a22", keyCol: "#ffe6c7", rimCol: "#f5a55d", density: 0.025 },
  // Floors 5-6: The Pale Summit (Boss Throne)
  { bg: "#2b3545", fog: "#364255", hemiSky: "#c8daf0", hemiGround: "#151924", keyCol: "#eef4ff", rimCol: "#fae09e", density: 0.022 }
];

export class SpireArena {
  constructor(scene, mats) {
    this.scene = scene;
    this.mats = mats;
    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.mistSprites = [];
    this.brazierFlames = [];
    this.floorRings = [];
    this.aoeLinkLine = null;
    this.aoePositions = new Float32Array(24);
    this.dustPoints = null;
    this.dustVelocities = null;

    this._buildAtmosphere();
    this._buildTerrace();
    this._buildDistantSpires();
    this._buildSaltDust();
    this._buildTargetingLayer();
    this.setBiome(0);
  }

  _buildAtmosphere() {
    this.scene.background = new THREE.Color("#5c6a78");
    this.scene.fog = new THREE.FogExp2("#6c7b8a", 0.024);

    this.hemi = new THREE.HemisphereLight("#e6eef6", "#212834", 1.2);
    this.scene.add(this.hemi);

    this.keyLight = new THREE.DirectionalLight("#fff7e8", 1.48);
    this.keyLight.position.set(-8, 16, 10);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 4;
    this.keyLight.shadow.camera.far = 34;
    const d = 8.5;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0008;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight("#f2ca78", 0.78);
    this.rimLight.position.set(10, 7, -10);
    this.scene.add(this.rimLight);
  }

  setBiome(floorIndex) {
    const bIdx = floorIndex >= 4 ? 2 : floorIndex >= 2 ? 1 : 0;
    const b = BIOMES[bIdx];
    this.scene.background.set(b.bg);
    this.scene.fog.color.set(b.fog);
    this.scene.fog.density = b.density;
    this.hemi.color.set(b.hemiSky);
    this.hemi.groundColor.set(b.hemiGround);
    this.keyLight.color.set(b.keyCol);
    this.rimLight.color.set(b.rimCol);
  }

  _buildTerrace() {
    // 1. Main pale-limestone battle deck (receives crisp cast shadows!)
    const deck = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.74, 7.8), this.mats.floorTile);
    deck.position.set(0, -0.37, 0);
    deck.receiveShadow = true;
    this.group.add(deck);

    // 2. Sculpted dark-basalt architecture merged into ONE batched draw call!
    const stoneGeos = [];
    const addStone = (w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => {
      stoneGeos.push(bakeGeo(new THREE.BoxGeometry(w, h, d), x, y, z, rx, ry, rz));
    };

    // Multi-tiered jagged cliff mass hanging beneath terrace
    addStone(10.2, 1.4, 6.4, 0, -1.2, 0, 0, 0.06, 0);
    addStone(4.4, 2.0, 4.0, -3.0, -2.1, 1.0, 0, 0.1, 0);
    addStone(4.8, 2.2, 3.6, 2.8, -2.2, -0.8, 0, -0.08, 0);
    addStone(5.4, 2.0, 3.4, 0.1, -2.9, 0.3, 0, 0.04, 0);
    addStone(2.8, 1.6, 2.2, -1.4, -3.7, -0.4, 0, 0.2, 0);

    // Sculpted perimeter stone parapet & broken balustrades
    addStone(0.85, 0.4, 2.2, -5.6, 0.18, -2.4);
    addStone(0.85, 0.36, 1.7, -5.55, 0.16, 2.7);
    addStone(0.85, 0.42, 2.0, 5.6, 0.19, 2.3);
    addStone(0.85, 0.46, 1.9, 5.6, 0.21, -2.4);
    addStone(2.5, 0.3, 0.65, -2.2, 0.13, 3.8);
    addStone(2.2, 0.34, 0.65, 2.5, 0.15, 3.8);
    // Low stone balusters along back-right rim
    for (let i = 0; i < 4; i++) {
      addStone(0.24, 0.62, 0.24, 0.5 + i * 0.72, 0.31, -3.78);
    }
    addStone(2.8, 0.16, 0.42, 1.6, 0.68, -3.78);

    // Grand Obsidian Stairway & Monumental Ruined Archway (back-left)
    for (let s = 0; s < 6; s++) {
      addStone(4.0, 0.3, 0.72, -3.2, 0.15 + s * 0.28, -4.15 - s * 0.54);
    }
    // Stepped side walls flanking stairs
    addStone(0.7, 1.7, 3.6, -5.4, 0.85, -5.4);
    addStone(0.7, 1.7, 3.6, -1.0, 0.85, -5.4);
    // Archway pillars & broken crown
    addStone(1.25, 4.9, 1.15, -5.3, 2.45, -5.9);
    addStone(1.25, 4.9, 1.15, -1.1, 2.45, -5.9);
    addStone(6.0, 0.95, 1.38, -3.2, 4.95, -5.9);
    addStone(1.4, 0.65, 1.2, -5.3, 5.6, -5.9, 0, 0.08, 0.06);
    addStone(1.1, 0.5, 1.1, -1.1, 5.5, -5.9, 0, -0.05, -0.08);
    // Front-left broken plinth
    addStone(0.88, 1.55, 0.88, -5.3, 0.78, 2.9, 0, -0.22, 0);

    const stoneMesh = new THREE.Mesh(mergeGeometries(stoneGeos, false), this.mats.darkStone);
    stoneMesh.receiveShadow = true;
    stoneMesh.castShadow = true;
    this.group.add(stoneMesh);

    // 3. Fractured Obsidian Monolith Pillars (1 draw call)
    const obsGeos = [
      bakeGeo(new THREE.BoxGeometry(0.96, 3.4, 0.96), 4.0, 1.7, -3.55, 0, 0.14, 0),
      bakeGeo(new THREE.ConeGeometry(0.58, 0.95, 4), 4.0, 3.8, -3.55, 0, 0.92, 0.08),
      bakeGeo(new THREE.BoxGeometry(0.82, 1.25, 0.82), 5.3, 0.62, 2.65, 0, 0.25, 0),
      bakeGeo(new THREE.BoxGeometry(0.66, 0.88, 0.66), 4.85, 0.44, -0.2, 0, -0.32, 0)
    ];
    const obsMesh = new THREE.Mesh(mergeGeometries(obsGeos, false), this.mats.obsidian);
    obsMesh.castShadow = true;
    obsMesh.receiveShadow = true;
    this.group.add(obsMesh);

    // 4. Kintsugi Gold Floor Inlays & Architectural Trims (1 draw call)
    const goldGeos = [
      bakeGeo(new THREE.RingGeometry(1.76, 1.84, 40), 0, 0.014, 0, -Math.PI / 2, 0, 0),
      bakeGeo(new THREE.RingGeometry(2.86, 2.92, 44), 0, 0.012, 0, -Math.PI / 2, 0, 0),
      bakeGeo(new THREE.RingGeometry(0.42, 0.47, 6), 0, 0.014, 0, -Math.PI / 2, 0, 0),
      bakeGeo(new THREE.BoxGeometry(4.6, 0.12, 1.44), -3.2, 4.48, -5.9),
      bakeGeo(new THREE.BoxGeometry(1.02, 0.08, 1.02), 4.0, 2.05, -3.55, 0, 0.14, 0.16),
      bakeGeo(new THREE.BoxGeometry(1.02, 0.06, 1.02), 4.0, 1.05, -3.55, 0, 0.14, -0.14)
    ];
    this.group.add(new THREE.Mesh(mergeGeometries(goldGeos, false), this.mats.goldGlow));

    // Grounded contact shadows under monolith pillars
    [[4.0, -3.55, 2.4], [-5.3, 2.9, 1.9], [5.3, 2.65, 1.8]].forEach(([px, pz, sz]) => {
      const sh = new THREE.Mesh(new THREE.PlaneGeometry(sz, sz), this.mats.shadowBlob);
      sh.rotation.x = -Math.PI / 2;
      sh.position.set(px, 0.016, pz);
      this.group.add(sh);
    });

    // 5. Warm Glowing Kintsugi Braziers
    const glowTex = makeSoftDiscTexture([[0, "rgba(250, 208, 114, 0.58)"], [0.55, "rgba(235, 175, 76, 0.18)"], [1, "rgba(235, 175, 76, 0)"]]);
    const bowlGeos = [];
    [[-5.1, 1.78, -3.85], [4.0, 4.18, -3.55], [-5.3, 1.62, 2.9]].forEach(([bx, by, bz]) => {
      bowlGeos.push(bakeGeo(new THREE.CylinderGeometry(0.38, 0.22, 0.26, 8), bx, by, bz));
      const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.19, 0), this.mats.goldGlow);
      flame.position.set(bx, by + 0.26, bz);
      this.group.add(flame);

      const halo = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
      }));
      halo.position.set(bx, by + 0.34, bz);
      halo.scale.set(2.3, 2.3, 1);
      this.group.add(halo);
      this.brazierFlames.push({ flame, halo, baseY: by + 0.26 });
    });
    this.group.add(new THREE.Mesh(mergeGeometries(bowlGeos, false), this.mats.gold));

    // 6. Compact Outer-Rim Mist Clouds (low overdraw, dramatic cliff framing!)
    const mistTex = makeSoftDiscTexture([[0, "rgba(226, 234, 242, 0.36)"], [0.55, "rgba(190, 202, 216, 0.14)"], [1, "rgba(150, 166, 184, 0)"]]);
    [
      [-9.5, -1.5, -5.0, 6.8],
      [8.6, -1.4, -5.6, 7.2],
      [-8.4, -1.8, 5.4, 6.2],
      [8.4, -1.7, 5.0, 6.4],
      [0.2, -2.0, -9.2, 8.2]
    ].forEach(([sx, sy, sz, scale], i) => {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: mistTex, transparent: true, opacity: 0.4, depthWrite: false
      }));
      sp.position.set(sx, sy, sz);
      sp.scale.set(scale * 1.4, scale * 0.65, 1);
      sp.userData = { speed: 0.14 + i * 0.03, baseY: sy, phase: i * 1.3 };
      this.group.add(sp);
      this.mistSprites.push(sp);
    });
  }

  _buildDistantSpires() {
    // Atmospheric monolithic Spire towers rising out of the misty chasm in the distance (1 draw call!)
    const spireGeos = [
      bakeGeo(new THREE.BoxGeometry(2.4, 16, 2.4), -13.5, -1.5, -15.5, 0, 0.3, 0.04),
      bakeGeo(new THREE.ConeGeometry(1.7, 4.5, 4), -13.5, 8.6, -15.5, 0, 0.3, 0.04),
      bakeGeo(new THREE.BoxGeometry(3.2, 20, 3.2), 11.5, 0.5, -18.0, 0, -0.2, -0.03),
      bakeGeo(new THREE.BoxGeometry(2.0, 13, 2.0), 1.8, -3.0, -19.5, 0, 0.15, 0),
      bakeGeo(new THREE.BoxGeometry(2.6, 12, 2.6), 15.5, -2.5, -8.5, 0, 0.4, 0)
    ];
    this.group.add(new THREE.Mesh(mergeGeometries(spireGeos, false), this.mats.distantSpire));
  }

  _buildSaltDust() {
    // Subtle drifting golden Saltglass motes floating up from the chasm (1 tiny Points draw call!)
    const count = 42;
    const pos = new Float32Array(count * 3);
    this.dustVelocities = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 14;
      pos[i * 3 + 1] = Math.random() * 5.2;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 10;
      this.dustVelocities[i] = 0.22 + Math.random() * 0.32;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: "#fae09e",
      size: 0.085,
      transparent: true,
      opacity: 0.65,
      depthWrite: false
    });
    this.dustPoints = new THREE.Points(geo, mat);
    this.group.add(this.dustPoints);
  }

  _buildTargetingLayer() {
    const outerGeo = new THREE.RingGeometry(0.95, 1.12, 28);
    const innerGeo = new THREE.CircleGeometry(0.92, 28);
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
      slot.outer.material.opacity = cfg.hovered ? 0.98 : (cfg.armed ? 0.88 : 0.58);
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
      if (sp.position.x > 13.5) sp.position.x = -13.5;
      sp.position.y = sp.userData.baseY + Math.sin(time * 0.7 + sp.userData.phase) * 0.14;
    }
    for (let i = 0; i < this.brazierFlames.length; i++) {
      const b = this.brazierFlames[i];
      b.flame.rotation.y = time * 2.2;
      b.flame.position.y = b.baseY + Math.sin(time * 4.5 + i) * 0.03;
      const sc = 2.15 + Math.sin(time * 6.0 + i) * 0.18;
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
