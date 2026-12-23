import * as THREE from "three";

// Floating Obsidian & Kintsugi Gold Terrace (Hades 3/4 Isometric Camera + Volumetric Mist + 3D Floor Target Rings)

function makeMistTexture() {
  const size = 256;
  const c = document.createElement("canvas");
  c.width = size; c.height = size;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(size / 2, size / 2, 10, size / 2, size / 2, size / 2);
  grad.addColorStop(0, "rgba(216, 224, 232, 0.32)");
  grad.addColorStop(0.5, "rgba(182, 194, 208, 0.14)");
  grad.addColorStop(1, "rgba(150, 166, 184, 0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class SpireArena {
  constructor(scene, mats) {
    this.scene = scene;
    this.mats = mats;
    this.group = new THREE.Group();
    this.scene.add(this.group);
    this.mistSprites = [];
    this.brazierLights = [];
    this.floorRings = [];
    this.aoeLinkLine = null;

    this._buildAtmosphere();
    this._buildTerrace();
    this._buildTargetingLayer();
  }

  _buildAtmosphere() {
    // Pale misty mountain cloud backdrop so the dark floating basalt terrace pops cleanly!
    this.scene.background = new THREE.Color("#566370");
    this.scene.fog = new THREE.FogExp2("#647280", 0.028);

    // Cool alpine cloud skylight + deep obsidian ground bounce
    const hemi = new THREE.HemisphereLight("#d8e3ec", "#1b212b", 1.3);
    this.scene.add(hemi);

    // Key overcast skylight from upper-left casting crisp soft shadows across pale tiles
    const key = new THREE.DirectionalLight("#f7f2e6", 2.05);
    key.position.set(-8, 15, 9);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.near = 2;
    key.shadow.camera.far = 36;
    const d = 10;
    key.shadow.camera.left = -d;
    key.shadow.camera.right = d;
    key.shadow.camera.top = d;
    key.shadow.camera.bottom = -d;
    key.shadow.bias = -0.0005;
    this.scene.add(key);

    // Warm kintsugi gold rim light from back-right
    const rim = new THREE.DirectionalLight("#f0c874", 0.95);
    rim.position.set(10, 6, -9);
    this.scene.add(rim);

    // Subtle cool rim fill from front-left
    const fill = new THREE.DirectionalLight("#9bc2d6", 0.6);
    fill.position.set(-10, 4, -6);
    this.scene.add(fill);
  }

  _buildTerrace() {
    const addMesh = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, cast = true) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      m.castShadow = cast;
      m.receiveShadow = true;
      this.group.add(m);
      return m;
    };

    // Main floating stone battle deck (11 x 7.5 units)
    addMesh(new THREE.BoxGeometry(11.4, 0.72, 7.6), this.mats.floorTile, 0, -0.36, 0, 0, 0, 0, false);

    // Carved dark-basalt under-cliff crags hanging beneath the floating terrace
    const underSpecs = [
      [0, -1.2, 0, 9.8, 1.4, 6.2],
      [-2.8, -2.0, 1.2, 4.2, 1.8, 3.8],
      [2.6, -2.1, -0.8, 4.5, 1.9, 3.4],
      [0.2, -2.7, 0.4, 5.2, 1.6, 3.2]
    ];
    underSpecs.forEach(([x, y, z, w, h, d]) => {
      addMesh(new THREE.BoxGeometry(w, h, d), this.mats.darkStone, x, y, z, 0, 0.08, 0, false);
    });

    // Chiseled edge coping stones & broken wall blocks along terrace perimeter
    const borderBlocks = [
      [-5.5, 0.14, 2.8, 0.9, 0.36, 1.6],
      [-5.6, 0.22, -2.2, 0.9, 0.52, 2.1],
      [5.5, 0.16, 2.4, 0.9, 0.4, 1.8],
      [5.5, 0.18, -2.5, 0.9, 0.44, 1.7],
      [-2.0, 0.12, 3.7, 2.4, 0.28, 0.65],
      [2.4, 0.14, 3.7, 2.1, 0.32, 0.65]
    ];
    borderBlocks.forEach(([x, y, z, w, h, d]) => {
      addMesh(new THREE.BoxGeometry(w, h, d), this.mats.darkStone, x, y, z);
    });

    // Kintsugi gold inlay circle etched right into the center of the arena floor!
    const centerRing = new THREE.Mesh(new THREE.RingGeometry(1.75, 1.84, 40), this.mats.goldGlow);
    centerRing.rotation.x = -Math.PI / 2;
    centerRing.position.set(0, 0.012, 0);
    this.group.add(centerRing);

    const outerRing = new THREE.Mesh(new THREE.RingGeometry(2.85, 2.91, 48), this.mats.gold);
    outerRing.rotation.x = -Math.PI / 2;
    outerRing.position.set(0, 0.01, 0);
    this.group.add(outerRing);

    // Grand Obsidian Stairway & Ruined Archway in the back-left (just like Image 2!)
    for (let s = 0; s < 5; s++) {
      addMesh(new THREE.BoxGeometry(3.8, 0.32, 0.7), this.mats.darkStone, -3.1, 0.16 + s * 0.3, -4.1 - s * 0.52);
    }
    // Archway backdrop pillars
    addMesh(new THREE.BoxGeometry(1.2, 4.6, 1.1), this.mats.darkStone, -5.2, 2.2, -5.5);
    addMesh(new THREE.BoxGeometry(1.2, 4.6, 1.1), this.mats.darkStone, -1.0, 2.2, -5.5);
    addMesh(new THREE.BoxGeometry(5.8, 0.9, 1.3), this.mats.darkStone, -3.1, 4.6, -5.5);
    // Gold lintel strip across the archway
    addMesh(new THREE.BoxGeometry(4.4, 0.12, 1.36), this.mats.goldGlow, -3.1, 4.18, -5.5);

    // Broken Kintsugi-Veined Monolith Pillars flanking the arena
    addMesh(new THREE.BoxGeometry(0.92, 3.2, 0.92), this.mats.obsidian, 3.9, 1.6, -3.5, 0, 0.12, 0);
    addMesh(new THREE.BoxGeometry(0.98, 0.08, 0.98), this.mats.goldGlow, 3.9, 1.9, -3.5, 0, 0.12, 0.18);
    addMesh(new THREE.BoxGeometry(0.84, 1.45, 0.84), this.mats.darkStone, -5.2, 0.72, 2.8, 0, -0.2, 0);
    addMesh(new THREE.BoxGeometry(0.78, 1.15, 0.78), this.mats.obsidian, 5.2, 0.56, 2.6, 0, 0.25, 0);

    // Warm Glowing Gold-Ember Braziers flanking the back steps
    [[-5.0, 1.5, -3.6], [3.9, 3.25, -3.5]].forEach(([bx, by, bz]) => {
      const bowl = addMesh(new THREE.CylinderGeometry(0.36, 0.22, 0.24, 8), this.mats.gold, bx, by, bz);
      const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), this.mats.goldGlow);
      flame.position.set(bx, by + 0.24, bz);
      this.group.add(flame);
      const pt = new THREE.PointLight("#f2be62", 2.4, 8.5, 1.7);
      pt.position.set(bx, by + 0.55, bz);
      this.group.add(pt);
      this.brazierLights.push({ pt, flame, baseY: by + 0.24 });
    });

    // Multi-layered drifting alpine mist clouds floating around & below the cliff!
    const mistTex = makeMistTexture();
    for (let i = 0; i < 24; i++) {
      const mat = new THREE.SpriteMaterial({
        map: mistTex,
        transparent: true,
        opacity: 0.32 + (i % 4) * 0.08,
        depthWrite: false
      });
      const sp = new THREE.Sprite(mat);
      const ang = (i / 24) * Math.PI * 2;
      const dist = 5.5 + (i % 5) * 2.6;
      const sx = Math.cos(ang) * dist;
      const sz = Math.sin(ang) * dist * 0.8 - 1.5;
      const sy = -1.6 + (i % 3) * 0.85;
      const scale = 6.5 + (i % 4) * 2.8;
      sp.position.set(sx, sy, sz);
      sp.scale.set(scale * 1.4, scale * 0.75, 1);
      sp.userData = { speed: 0.14 + (i % 5) * 0.05, baseY: sy, phase: i * 0.9 };
      this.group.add(sp);
      this.mistSprites.push(sp);
    }
  }

  _buildTargetingLayer() {
    // Pool of 5 reusable 3D floor targeting rings (hero + up to 4 enemies)
    for (let i = 0; i < 5; i++) {
      const g = new THREE.Group();
      const outer = new THREE.Mesh(
        new THREE.RingGeometry(0.95, 1.12, 32),
        new THREE.MeshBasicMaterial({ color: "#e8be6a", transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })
      );
      outer.rotation.x = -Math.PI / 2;
      const inner = new THREE.Mesh(
        new THREE.CircleGeometry(0.92, 32),
        new THREE.MeshBasicMaterial({ color: "#e8be6a", transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })
      );
      inner.rotation.x = -Math.PI / 2;
      g.add(outer, inner);
      g.position.y = 0.03;
      g.visible = false;
      this.group.add(g);
      this.floorRings.push({ group: g, outer, inner });
    }

    // Glowing AoE / Random sweep link line connecting all targeted enemies on the stone floor!
    const lineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
    const lineMat = new THREE.LineBasicMaterial({ color: "#7cdcf0", transparent: true, opacity: 0.85 });
    this.aoeLinkLine = new THREE.Line(lineGeo, lineMat);
    this.aoeLinkLine.visible = false;
    this.group.add(this.aoeLinkLine);
  }

  updateFloorRings(ringConfigs, aoePoints = null, aoeColor = "#7cdcf0", time = 0) {
    this.floorRings.forEach((slot, idx) => {
      const cfg = ringConfigs[idx];
      if (!cfg) {
        slot.group.visible = false;
        return;
      }
      slot.group.visible = true;
      slot.group.position.set(cfg.x, 0.035, cfg.z);
      const pulse = 1 + Math.sin(time * (cfg.armed ? 7.5 : 3.5)) * (cfg.armed ? 0.08 : 0.03);
      const sc = (cfg.radius || 1.0) * pulse * (cfg.hovered ? 1.12 : 1.0);
      slot.group.scale.set(sc, 1, sc);
      slot.outer.material.color.set(cfg.hovered ? "#fff7e2" : cfg.color);
      slot.outer.material.opacity = cfg.hovered ? 0.98 : (cfg.armed ? 0.88 : 0.55);
      slot.inner.material.color.set(cfg.color);
      slot.inner.material.opacity = cfg.hovered ? 0.34 : (cfg.armed ? 0.18 : 0.08);
    });

    if (aoePoints && aoePoints.length > 1) {
      this.aoeLinkLine.geometry.dispose();
      this.aoeLinkLine.geometry = new THREE.BufferGeometry().setFromPoints(
        aoePoints.map(p => new THREE.Vector3(p.x, 0.06, p.z))
      );
      this.aoeLinkLine.material.color.set(aoeColor);
      this.aoeLinkLine.visible = true;
    } else {
      this.aoeLinkLine.visible = false;
    }
  }

  update(dt, time) {
    for (const sp of this.mistSprites) {
      sp.position.x += sp.userData.speed * dt;
      if (sp.position.x > 16) sp.position.x = -16;
      sp.position.y = sp.userData.baseY + Math.sin(time * 0.7 + sp.userData.phase) * 0.18;
    }
    for (const b of this.brazierLights) {
      b.pt.intensity = 2.2 + Math.sin(time * 7.5 + b.baseY) * 0.32;
      b.flame.rotation.y = time * 2.1;
      b.flame.position.y = b.baseY + Math.sin(time * 4.5) * 0.03;
    }
  }
}
