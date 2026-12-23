import * as THREE from "three";

// Optimized Floating Obsidian & Kintsugi Gold Terrace
// - Zero PointLights (eliminates dynamic shader recompilations & per-pixel multi-light cost!)
// - Lightweight 512px shadow map + grounded contact shadows
// - Low-overdraw drifting mist (6 edge clouds instead of 24 full-screen overlapping sprites)
// - Zero-allocation pre-allocated floor targeting rings & AoE sweep line

function makeMistTexture() {
  const size = 128;
  const c = document.createElement("canvas");
  c.width = size; c.height = size;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(size / 2, size / 2, 6, size / 2, size / 2, size / 2);
  grad.addColorStop(0, "rgba(222, 230, 238, 0.34)");
  grad.addColorStop(0.55, "rgba(186, 198, 212, 0.14)");
  grad.addColorStop(1, "rgba(150, 166, 184, 0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeGlowDiscTexture(hexCenter = "rgba(244, 198, 104, 0.45)") {
  const size = 64;
  const c = document.createElement("canvas");
  c.width = size; c.height = size;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0, hexCenter);
  grad.addColorStop(1, "rgba(244, 198, 104, 0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(c);
}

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
    this.aoePositions = new Float32Array(18); // up to 6 points, zero per-frame alloc!

    this._buildAtmosphere();
    this._buildTerrace();
    this._buildTargetingLayer();
  }

  _buildAtmosphere() {
    this.scene.background = new THREE.Color("#566370");
    this.scene.fog = new THREE.FogExp2("#647280", 0.026);

    // Only 3 fast directional/hemisphere lights total (zero PointLights!)
    const hemi = new THREE.HemisphereLight("#dce6ef", "#1d232e", 1.35);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight("#f7f2e6", 1.85);
    key.position.set(-8, 15, 9);
    key.castShadow = true;
    key.shadow.mapSize.set(512, 512);
    key.shadow.camera.near = 4;
    key.shadow.camera.far = 32;
    const d = 8.5;
    key.shadow.camera.left = -d;
    key.shadow.camera.right = d;
    key.shadow.camera.top = d;
    key.shadow.camera.bottom = -d;
    key.shadow.bias = -0.001;
    this.scene.add(key);

    const rim = new THREE.DirectionalLight("#f0c874", 0.9);
    rim.position.set(10, 6, -9);
    this.scene.add(rim);
  }

  _buildTerrace() {
    const addMesh = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, cast = false) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      m.castShadow = cast;
      m.receiveShadow = true;
      this.group.add(m);
      return m;
    };

    // Main floating pale-limestone battle deck
    addMesh(new THREE.BoxGeometry(11.4, 0.72, 7.6), this.mats.floorTile, 0, -0.36, 0, 0, 0, 0, false);

    // Carved dark-basalt under-cliff crags
    const underSpecs = [
      [0, -1.2, 0, 9.8, 1.4, 6.2],
      [-2.8, -2.0, 1.2, 4.2, 1.8, 3.8],
      [2.6, -2.1, -0.8, 4.5, 1.9, 3.4],
      [0.2, -2.7, 0.4, 5.2, 1.6, 3.2]
    ];
    underSpecs.forEach(([x, y, z, w, h, d]) => {
      addMesh(new THREE.BoxGeometry(w, h, d), this.mats.darkStone, x, y, z, 0, 0.08, 0, false);
    });

    // Chiseled edge coping stones
    const borderBlocks = [
      [-5.5, 0.14, 2.8, 0.9, 0.36, 1.6],
      [-5.6, 0.22, -2.2, 0.9, 0.52, 2.1],
      [5.5, 0.16, 2.4, 0.9, 0.4, 1.8],
      [5.5, 0.18, -2.5, 0.9, 0.44, 1.7],
      [-2.0, 0.12, 3.7, 2.4, 0.28, 0.65],
      [2.4, 0.14, 3.7, 2.1, 0.32, 0.65]
    ];
    borderBlocks.forEach(([x, y, z, w, h, d]) => {
      addMesh(new THREE.BoxGeometry(w, h, d), this.mats.darkStone, x, y, z, 0, 0, 0, false);
    });

    // Kintsugi gold inlay rings etched into the arena floor
    const centerRing = new THREE.Mesh(new THREE.RingGeometry(1.75, 1.83, 36), this.mats.goldGlow);
    centerRing.rotation.x = -Math.PI / 2;
    centerRing.position.set(0, 0.012, 0);
    this.group.add(centerRing);

    const outerRing = new THREE.Mesh(new THREE.RingGeometry(2.85, 2.91, 40), this.mats.gold);
    outerRing.rotation.x = -Math.PI / 2;
    outerRing.position.set(0, 0.01, 0);
    this.group.add(outerRing);

    // Grand Obsidian Stairway & Ruined Archway in the back-left
    for (let s = 0; s < 5; s++) {
      addMesh(new THREE.BoxGeometry(3.8, 0.32, 0.7), this.mats.darkStone, -3.1, 0.16 + s * 0.3, -4.1 - s * 0.52, 0, 0, 0, false);
    }
    addMesh(new THREE.BoxGeometry(1.2, 4.6, 1.1), this.mats.darkStone, -5.2, 2.2, -5.5, 0, 0, 0, true);
    addMesh(new THREE.BoxGeometry(1.2, 4.6, 1.1), this.mats.darkStone, -1.0, 2.2, -5.5, 0, 0, 0, true);
    addMesh(new THREE.BoxGeometry(5.8, 0.9, 1.3), this.mats.darkStone, -3.1, 4.6, -5.5, 0, 0, 0, false);
    addMesh(new THREE.BoxGeometry(4.4, 0.12, 1.36), this.mats.goldGlow, -3.1, 4.18, -5.5, 0, 0, 0, false);

    // Broken Kintsugi-Veined Monolith Pillars
    addMesh(new THREE.BoxGeometry(0.92, 3.2, 0.92), this.mats.obsidian, 3.9, 1.6, -3.5, 0, 0.12, 0, true);
    addMesh(new THREE.BoxGeometry(0.98, 0.08, 0.98), this.mats.goldGlow, 3.9, 1.9, -3.5, 0, 0.12, 0.18, false);
    addMesh(new THREE.BoxGeometry(0.84, 1.45, 0.84), this.mats.darkStone, -5.2, 0.72, 2.8, 0, -0.2, 0, false);
    addMesh(new THREE.BoxGeometry(0.78, 1.15, 0.78), this.mats.obsidian, 5.2, 0.56, 2.6, 0, 0.25, 0, false);

    // Warm Glowing Gold-Ember Braziers (using fast additive glow sprites instead of PointLights!)
    const glowTex = makeGlowDiscTexture("rgba(245, 200, 108, 0.52)");
    [[-5.0, 1.5, -3.6], [3.9, 3.25, -3.5]].forEach(([bx, by, bz]) => {
      addMesh(new THREE.CylinderGeometry(0.36, 0.22, 0.24, 8), this.mats.gold, bx, by, bz, 0, 0, 0, false);
      const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), this.mats.goldGlow);
      flame.position.set(bx, by + 0.24, bz);
      this.group.add(flame);

      const halo = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
      }));
      halo.position.set(bx, by + 0.34, bz);
      halo.scale.set(2.2, 2.2, 1);
      this.group.add(halo);
      this.brazierFlames.push({ flame, halo, baseY: by + 0.24 });
    });

    // Lightweight drifting alpine mist (only 6 edge sprites -> cuts overdraw by 75%!)
    const mistTex = makeMistTexture();
    const mistSpots = [
      [-8.5, -1.3, -4.5, 7.5],
      [7.8, -1.2, -5.2, 8.2],
      [-7.2, -1.6, 4.8, 6.8],
      [7.2, -1.5, 4.2, 7.2],
      [0.5, -1.8, -7.8, 9.0],
      [-1.5, -1.9, 6.8, 7.0]
    ];
    mistSpots.forEach(([sx, sy, sz, scale], i) => {
      const mat = new THREE.SpriteMaterial({
        map: mistTex, transparent: true, opacity: 0.42, depthWrite: false
      });
      const sp = new THREE.Sprite(mat);
      sp.position.set(sx, sy, sz);
      sp.scale.set(scale * 1.45, scale * 0.72, 1);
      sp.userData = { speed: 0.14 + (i % 3) * 0.05, baseY: sy, phase: i * 1.2 };
      this.group.add(sp);
      this.mistSprites.push(sp);
    });
  }

  _buildTargetingLayer() {
    for (let i = 0; i < 5; i++) {
      const g = new THREE.Group();
      const outer = new THREE.Mesh(
        new THREE.RingGeometry(0.95, 1.12, 28),
        new THREE.MeshBasicMaterial({ color: "#e8be6a", transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })
      );
      outer.rotation.x = -Math.PI / 2;
      const inner = new THREE.Mesh(
        new THREE.CircleGeometry(0.92, 28),
        new THREE.MeshBasicMaterial({ color: "#e8be6a", transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })
      );
      inner.rotation.x = -Math.PI / 2;
      g.add(outer, inner);
      g.position.y = 0.03;
      g.visible = false;
      this.group.add(g);
      this.floorRings.push({ group: g, outer, inner, lastCol: "", lastHov: false });
    }

    // Pre-allocated dynamic line buffer (ZERO GPU alloc/dispose per frame!)
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute("position", new THREE.BufferAttribute(this.aoePositions, 3));
    lineGeo.setDrawRange(0, 0);
    const lineMat = new THREE.LineBasicMaterial({ color: "#7cdcf0", transparent: true, opacity: 0.88 });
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
      slot.outer.material.opacity = cfg.hovered ? 0.98 : (cfg.armed ? 0.88 : 0.55);
      slot.inner.material.opacity = cfg.hovered ? 0.34 : (cfg.armed ? 0.18 : 0.08);
    }

    if (aoePoints && aoePoints.length > 1) {
      const n = Math.min(6, aoePoints.length);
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
    for (const sp of this.mistSprites) {
      sp.position.x += sp.userData.speed * dt;
      if (sp.position.x > 14) sp.position.x = -14;
      sp.position.y = sp.userData.baseY + Math.sin(time * 0.7 + sp.userData.phase) * 0.15;
    }
    for (const b of this.brazierFlames) {
      b.flame.rotation.y = time * 2.1;
      b.flame.position.y = b.baseY + Math.sin(time * 4.5) * 0.03;
      const sc = 2.05 + Math.sin(time * 6.5 + b.baseY) * 0.18;
      b.halo.scale.set(sc, sc, 1);
    }
  }
}
