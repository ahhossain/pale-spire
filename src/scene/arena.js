import * as THREE from "three";

// 2.5D Hades-Style Painted Pale Spire Arena Stage
// Displays our studio-painted Porcelain, Obsidian & Kintsugi Gold biome backdrops
// layered with live 3D drifting alpine cloud wisps, rising golden Saltglass motes,
// and isometric floor targeting rings projected cleanly onto the painted flagstones!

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

const BIOME_CONFIG = [
  // Floors 1-2: Alpine Mist
  { art: "./art/arena_alpine.webp", bg: "#9eaab5", mistCol: "#e6edf2", dustCol: "#fae09e", mistOp: 0.24 },
  // Floors 3-4: Amber Kiln Sanctum
  { art: "./art/arena_kiln.webp", bg: "#6c5d57", mistCol: "#f2cfa2", dustCol: "#ffbe6b", mistOp: 0.26 },
  // Floors 5-6: The Pale Summit
  { art: "./art/arena_summit.webp", bg: "#6f7d8a", mistCol: "#d8e4f0", dustCol: "#fff0ba", mistOp: 0.24 }
];

export class SpireArena {
  constructor(scene, mats) {
    this.scene = scene;
    this.mats = mats;
    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.loader = new THREE.TextureLoader();
    this.biomeTextures = BIOME_CONFIG.map(b => {
      const tex = this.loader.load(b.art);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      return tex;
    });

    this.backdropMesh = null;
    this.mistSprites = [];
    this.dustPoints = null;
    this.dustVelocities = null;
    this.floorRings = [];
    this.aoeLinkLine = null;
    this.aoePositions = new Float32Array(24);

    this._buildLights();
    this._buildBackdrop();
    this._buildAtmosphereParticles();
    this._buildTargetingLayer();
    this.setBiome(0);
  }

  _buildLights() {
    this.scene.background = new THREE.Color("#9eaab5");
    this.hemi = new THREE.HemisphereLight("#f4f7fa", "#343b46", 1.35);
    this.scene.add(this.hemi);

    this.keyLight = new THREE.DirectionalLight("#fff6e6", 1.35);
    this.keyLight.position.set(-6, 10, 9);
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight("#f2c872", 0.75);
    this.rimLight.position.set(8, 5, -6);
    this.scene.add(this.rimLight);
  }

  _buildBackdrop() {
    // Full 16:9 studio-painted arena backdrop sitting cleanly behind the 2.5D combat plane
    // Sized generously so subtle camera pans, zoom punches, and combat shakes never expose edges!
    const geo = new THREE.PlaneGeometry(21.2, 11.925);
    const mat = new THREE.MeshBasicMaterial({
      map: this.biomeTextures[0],
      depthWrite: false
    });
    this.backdropMesh = new THREE.Mesh(geo, mat);
    this.backdropMesh.position.set(0, 0.15, -3.4);
    this.backdropMesh.renderOrder = -10;
    this.group.add(this.backdropMesh);
  }

  setBiome(floorIndex) {
    const idx = floorIndex >= 4 ? 2 : floorIndex >= 2 ? 1 : 0;
    const cfg = BIOME_CONFIG[idx];
    this.scene.background.set(cfg.bg);
    if (this.backdropMesh) {
      this.backdropMesh.material.map = this.biomeTextures[idx];
      this.backdropMesh.material.needsUpdate = true;
    }
    this.mistSprites.forEach(sp => {
      sp.material.color.set(cfg.mistCol);
      sp.userData.baseOp = cfg.mistOp;
    });
    if (this.dustPoints) {
      this.dustPoints.material.color.set(cfg.dustCol);
    }
  }

  _buildAtmosphereParticles() {
    // Soft drifting alpine mist puffs around the bottom chasm & upper-right clouds
    const mistTex = makeSoftDiscTexture([
      [0, "rgba(255, 255, 255, 0.42)"],
      [0.5, "rgba(235, 240, 246, 0.14)"],
      [1, "rgba(220, 228, 238, 0)"]
    ]);
    [
      [-6.8, -3.2, -1.2, 5.8, 0.22],
      [6.4, -3.0, -1.1, 6.2, 0.24],
      [0.2, -3.6, -1.0, 7.0, 0.20],
      [6.2, 2.5, -2.2, 6.4, 0.18],
      [-5.6, -2.6, -1.8, 5.2, 0.18]
    ].forEach(([sx, sy, sz, sc, spd], i) => {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: mistTex, color: "#e6edf2", transparent: true, opacity: 0.22, depthWrite: false
      }));
      sp.position.set(sx, sy, sz);
      sp.scale.set(sc * 1.5, sc * 0.65, 1);
      sp.userData = { speed: spd, baseY: sy, phase: i * 1.4, baseOp: 0.22 };
      this.group.add(sp);
      this.mistSprites.push(sp);
    });

    // Subtle rising golden Saltglass dust motes across the terrace
    const count = 44;
    const pos = new Float32Array(count * 3);
    this.dustVelocities = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 14.5;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 7.2;
      pos[i * 3 + 2] = -1.6 + Math.random() * 2.8;
      this.dustVelocities[i] = 0.24 + Math.random() * 0.34;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: "#fae09e",
      size: 0.085,
      transparent: true,
      opacity: 0.68,
      depthWrite: false
    });
    this.dustPoints = new THREE.Points(geo, mat);
    this.group.add(this.dustPoints);
  }

  _buildTargetingLayer() {
    // Tilted isometric elliptical floor rings hugging the painted limestone flagstones!
    const outerGeo = new THREE.RingGeometry(0.92, 1.08, 36);
    const innerGeo = new THREE.CircleGeometry(0.90, 36);
    for (let i = 0; i < 6; i++) {
      const g = new THREE.Group();
      const outer = new THREE.Mesh(
        outerGeo,
        new THREE.MeshBasicMaterial({ color: "#e8be6a", transparent: true, opacity: 0.88, side: THREE.DoubleSide, depthWrite: false })
      );
      const inner = new THREE.Mesh(
        innerGeo,
        new THREE.MeshBasicMaterial({ color: "#e8be6a", transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })
      );
      g.add(outer, inner);
      // Tilt flat into the painted isometric terrace plane (~36% foreshortening!)
      g.scale.set(1.0, 0.38, 1.0);
      g.visible = false;
      this.group.add(g);
      this.floorRings.push({ group: g, outer, inner, lastCol: "", lastHov: false });
    }

    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute("position", new THREE.BufferAttribute(this.aoePositions, 3));
    lineGeo.setDrawRange(0, 0);
    const lineMat = new THREE.LineBasicMaterial({ color: "#7cdcf0", transparent: true, opacity: 0.92 });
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
      slot.group.position.set(cfg.x, cfg.y ?? 0, (cfg.z ?? 0) - 0.06);
      const pulse = 1 + Math.sin(time * (cfg.armed ? 7.5 : 3.5)) * (cfg.armed ? 0.08 : 0.03);
      const sc = (cfg.radius || 1.0) * pulse * (cfg.hovered ? 1.12 : 1.0);
      slot.group.scale.set(sc, sc * 0.37, 1);

      const wantOuter = cfg.hovered ? "#fff7e2" : cfg.color;
      if (slot.lastCol !== wantOuter || slot.lastHov !== !!cfg.hovered) {
        slot.outer.material.color.set(wantOuter);
        slot.inner.material.color.set(cfg.color);
        slot.lastCol = wantOuter;
        slot.lastHov = !!cfg.hovered;
      }
      slot.outer.material.opacity = cfg.hovered ? 0.98 : (cfg.armed ? 0.90 : 0.68);
      slot.inner.material.opacity = cfg.hovered ? 0.34 : (cfg.armed ? 0.20 : 0.10);
    }

    if (aoePoints && aoePoints.length > 1) {
      const n = Math.min(8, aoePoints.length);
      for (let i = 0; i < n; i++) {
        this.aoePositions[i * 3] = aoePoints[i].x;
        this.aoePositions[i * 3 + 1] = aoePoints[i].y;
        this.aoePositions[i * 3 + 2] = aoePoints[i].z - 0.04;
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
      if (sp.position.x > 10.5) sp.position.x = -10.5;
      sp.position.y = sp.userData.baseY + Math.sin(time * 0.55 + sp.userData.phase) * 0.18;
      sp.material.opacity = sp.userData.baseOp * (0.85 + Math.sin(time * 0.8 + i) * 0.15);
    }
    if (this.dustPoints) {
      const attr = this.dustPoints.geometry.attributes.position;
      for (let i = 0; i < this.dustVelocities.length; i++) {
        let y = attr.getY(i) + this.dustVelocities[i] * dt;
        if (y > 4.2) y = -3.4;
        attr.setY(i, y);
      }
      attr.needsUpdate = true;
    }
  }
}
