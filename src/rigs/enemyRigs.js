import * as THREE from "three";

// Alive 2.5D Hades-Style Painted 5-Enemy Bestiary:
//  1. hound     (Crag-Hound)        — Faceted obsidian crystal wolf-hound
//  2. cantor    (Hollow Cantor)     — Floating tattered wraith with gentle hover & mist trail
//  3. stalker   (Gilded Stalker)    — Agile crouched assassin with rapid twin-sickle lunge
//  4. warden    (Monolith Warden)   — Towering Elite knight with kite tower shield & halberd
//  5. sovereign (The Pale Sovereign)— Colossal levitating Summit Boss with spinning 3D golden halos,
//                                     4 orbiting 3D obsidian monoliths & Phase II fiery escalation!

const TEX_LOADER = new THREE.TextureLoader();
const ENEMY_TEX_CACHE = {};
const ALL_ENEMY_STYLES = ["hound", "cantor", "stalker", "warden", "sovereign"];

function getEnemyTexture(rigType) {
  if (!ENEMY_TEX_CACHE[rigType]) {
    const tex = TEX_LOADER.load(`./art/enemy_${rigType}.webp`);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    ENEMY_TEX_CACHE[rigType] = tex;
  }
  return ENEMY_TEX_CACHE[rigType];
}
ALL_ENEMY_STYLES.forEach(getEnemyTexture);

const RIG_SPECS = {
  hound:     { size: 2.95, hover: 0.0,  shadowW: 2.55, headH: 2.35, centerH: 1.15 },
  cantor:    { size: 2.95, hover: 0.28, shadowW: 1.85, headH: 2.95, centerH: 1.55 },
  stalker:   { size: 3.05, hover: 0.0,  shadowW: 2.15, headH: 2.85, centerH: 1.45 },
  warden:    { size: 3.70, hover: 0.0,  shadowW: 2.75, headH: 3.55, centerH: 1.75 },
  sovereign: { size: 4.15, hover: 0.34, shadowW: 3.10, headH: 4.15, centerH: 2.10 }
};

export class EnemyRig {
  constructor(mats, rigType, enemyIdx) {
    this.mats = mats;
    this.rigType = rigType;
    this.enemyIdx = enemyIdx;
    this.spec = RIG_SPECS[rigType] || RIG_SPECS.cantor;

    this.root = new THREE.Group();
    this.bodyRoot = new THREE.Group();
    this.root.add(this.bodyRoot);

    // Grounded isometric contact shadow on the painted limestone floor
    this.shadowMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(this.spec.shadowW, this.spec.shadowW * 0.38),
      mats.shadowBlob
    );
    this.shadowMesh.position.set(0, 0.02, -0.05);
    this.root.add(this.shadowMesh);

    // Crisp Painted Enemy Sprite Plane anchored at feet/bottom (y = 0)
    const sz = this.spec.size;
    const planeGeo = new THREE.PlaneGeometry(sz, sz);
    planeGeo.translate(0, sz * 0.49, 0);
    this.spriteMat = new THREE.MeshBasicMaterial({
      map: getEnemyTexture(rigType),
      transparent: true,
      alphaTest: 0.04,
      depthWrite: false
    });
    this.spriteMesh = new THREE.Mesh(planeGeo, this.spriteMat);
    this.spriteMesh.renderOrder = 2;
    this.bodyRoot.add(this.spriteMesh);

    // Single fast invisible hitbox for instant raycasting
    this.hitbox = new THREE.Mesh(
      new THREE.BoxGeometry(sz * 0.62, sz * 0.88, 0.6),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    this.hitbox.position.set(0, sz * 0.46, 0.1);
    this.hitbox.userData.unitRef = { type: "enemy", idx: enemyIdx };
    this.root.add(this.hitbox);

    this.basePos = new THREE.Vector3();
    this.anim = { state: "idle", t: 0, dur: 0.5, targetPos: new THREE.Vector3() };
    this.broken = false;
    this.phase2 = false;
    this.dead = false;
    this.deathT = 0;
    this.flashTimer = 0;
    this.bossFx = null;
    this.statusVisuals = {};

    if (rigType === "sovereign") this._buildSovereign3DHalo();
    this._buildStatusOverlays();
  }

  tagUnitRef(ref) {
    this.hitbox.userData.unitRef = ref;
  }

  _buildSovereign3DHalo() {
    // Live spinning 3D golden filigree halos, floor sigil & 4 orbiting fractured obsidian monoliths behind the Boss!
    const sigil = new THREE.Mesh(
      new THREE.RingGeometry(1.35, 1.56, 44),
      new THREE.MeshBasicMaterial({ color: "#fae09e", transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false })
    );
    sigil.scale.set(1.05, 0.37, 1);
    sigil.position.set(0, 0.03, -0.06);
    this.root.add(sigil);

    const haloOuter = new THREE.Group();
    haloOuter.position.set(0, 2.75, -0.18);
    haloOuter.add(new THREE.Mesh(
      new THREE.TorusGeometry(1.38, 0.042, 8, 44),
      new THREE.MeshBasicMaterial({ color: "#fae09e", transparent: true, opacity: 0.9 })
    ));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const ray = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.38, 4), this.mats.goldGlow);
      ray.position.set(Math.cos(a) * 1.56, Math.sin(a) * 1.56, 0);
      ray.rotation.z = a - Math.PI / 2;
      haloOuter.add(ray);
    }
    this.bodyRoot.add(haloOuter);

    const haloInner = new THREE.Mesh(
      new THREE.TorusGeometry(0.98, 0.028, 6, 36, Math.PI * 1.6),
      new THREE.MeshBasicMaterial({ color: "#e8be6a", transparent: true, opacity: 0.85 })
    );
    haloInner.position.set(0, 2.75, -0.16);
    this.bodyRoot.add(haloInner);

    const phase2Aura = new THREE.Mesh(
      new THREE.TorusGeometry(1.78, 0.058, 8, 44),
      new THREE.MeshBasicMaterial({ color: "#ff9e52", transparent: true, opacity: 0.9 })
    );
    phase2Aura.position.set(0, 2.65, -0.22);
    phase2Aura.visible = false;
    this.bodyRoot.add(phase2Aura);

    // 4 Orbiting Fractured Obsidian & Gold Monoliths
    const monoliths = [];
    for (let i = 0; i < 4; i++) {
      const g = new THREE.Group();
      const slab = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.19, 0.92, 6), this.mats.obsidian);
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.025, 6, 6), this.mats.goldGlow);
      band.rotation.x = Math.PI / 2 + 0.25;
      g.add(slab, band);
      this.bodyRoot.add(g);
      monoliths.push(g);
    }

    this.bossFx = { sigil, haloOuter, haloInner, phase2Aura, monoliths };
  }

  setPhase2(active) {
    this.phase2 = !!active;
    if (this.bossFx?.phase2Aura) this.bossFx.phase2Aura.visible = this.phase2;
  }

  _buildStatusOverlays() {
    const sc = this.rigType === "sovereign" ? 1.35 : this.rigType === "warden" ? 1.2 : 1.0;

    // 3D Translucent FROST Ice Crystals around enemy base
    const frostGroup = new THREE.Group();
    const frostMat = new THREE.MeshBasicMaterial({
      color: "#8ce0f0", transparent: true, opacity: 0.45, depthWrite: false
    });
    for (let i = 0; i < 4; i++) {
      const side = i < 2 ? -1 : 1;
      const c = new THREE.Mesh(new THREE.ConeGeometry(0.22 * sc, 1.15 * sc, 5), frostMat);
      c.position.set(side * (0.55 + (i % 2) * 0.35) * sc, 0.48 * sc, 0.16);
      c.rotation.z = -side * (0.22 + (i % 2) * 0.18);
      frostGroup.add(c);
    }
    frostGroup.visible = false;
    this.root.add(frostGroup);

    // 3D Gold MARK Ring hovering cleanly above head
    const markRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.55 * sc, 0.036, 6, 24),
      new THREE.MeshBasicMaterial({ color: "#fae09e" })
    );
    markRing.scale.set(1, 0.38, 1);
    markRing.position.set(0, this.spec.headH + 0.18, 0.15);
    markRing.visible = false;
    this.root.add(markRing);

    // Translucent Protective Shield Halo
    const shield = new THREE.Mesh(
      new THREE.RingGeometry(1.12 * sc, 1.32 * sc, 36),
      new THREE.MeshBasicMaterial({ color: "#84c4e2", transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false })
    );
    shield.position.set(0, this.spec.centerH, 0.14);
    shield.visible = false;
    this.bodyRoot.add(shield);

    this.statusVisuals = { frostGroup, markRing, shield };
  }

  syncStatusVisuals(enemy) {
    this.broken = !!enemy.broken;
    this.statusVisuals.frostGroup.visible = !!enemy.statuses.FROST;
    this.statusVisuals.markRing.visible = !!enemy.statuses.MARK;
    this.statusVisuals.shield.visible = enemy.ward > 0;
  }

  playAnim(state, dur = 0.52, targetPos = null) {
    this.anim.state = state;
    this.anim.t = 0;
    this.anim.dur = dur;
    if (targetPos) this.anim.targetPos.copy(targetPos);
    if (state === "hit") {
      this.flashTimer = 0.18;
      this.spriteMat.color.set("#ffe6c8");
    }
  }

  kill() {
    this.dead = true;
    this.deathT = 0;
  }

  getCenterWorldPos() {
    return this.root.position.clone().add(new THREE.Vector3(0, this.spec.centerH, 0.14));
  }

  getHeadWorldPos() {
    return this.root.position.clone().add(new THREE.Vector3(0, this.spec.headH, 0.14));
  }

  update(dt, time) {
    if (this.dead) {
      this.deathT = Math.min(1, this.deathT + dt * 2.2);
      this.bodyRoot.scale.setScalar(Math.max(0.001, 1 - this.deathT));
      this.bodyRoot.position.y = -this.deathT * 0.4;
      this.spriteMat.opacity = Math.max(0, 1 - this.deathT);
      this.shadowMesh.scale.setScalar(Math.max(0.001, 1 - this.deathT));
      if (this.deathT >= 1) this.root.visible = false;
      return;
    }

    const phase = this.enemyIdx * 1.85;
    const breath = Math.sin(time * (this.rigType === "hound" ? 3.2 : 2.2) + phase);

    let sx = 1.0 - breath * 0.014;
    let sy = 1.0 + breath * 0.020;
    let px = 0;
    let py = this.spec.hover > 0 ? this.spec.hover + Math.sin(time * 2.1 + phase) * 0.13 : 0;
    let rz = this.broken ? -0.14 : Math.sin(time * 1.4 + phase) * 0.015;

    if (this.broken) {
      sy *= 0.90;
      sx *= 1.06;
      if (this.flashTimer <= 0) this.spriteMat.color.set("#a2b2c4");
    } else if (this.flashTimer <= 0) {
      this.spriteMat.color.set(this.phase2 ? "#ffe8cc" : "#ffffff");
    }

    if (this.statusVisuals.markRing.visible) {
      this.statusVisuals.markRing.rotation.z = time * 2.2;
    }
    if (this.statusVisuals.shield.visible) {
      this.statusVisuals.shield.scale.setScalar(1 + Math.sin(time * 3.4) * 0.03);
    }

    if (this.bossFx) {
      const spd = this.phase2 ? 2.2 : 1.0;
      this.bossFx.haloOuter.rotation.z = time * 0.45 * spd;
      this.bossFx.haloInner.rotation.z = -time * 0.82 * spd;
      this.bossFx.sigil.rotation.z = time * 0.35 * spd;
      if (this.bossFx.phase2Aura.visible) {
        this.bossFx.phase2Aura.rotation.z = time * 1.6;
        this.bossFx.phase2Aura.scale.setScalar(1 + Math.sin(time * 5.2) * 0.05);
      }
      this.bossFx.monoliths.forEach((m, i) => {
        const ang = (i - 1.5) * 0.72 + Math.sin(time * 0.9 * spd + i) * 0.15;
        const rad = this.phase2 ? 2.15 : 1.85;
        m.position.set(
          Math.sin(ang) * rad,
          2.25 + Math.cos(ang) * 0.65 + Math.sin(time * 2.4 * spd + i * 1.5) * 0.14,
          -0.25
        );
        m.rotation.y = time * 0.9 * spd + i;
      });
    }

    if (this.anim.state !== "idle") {
      this.anim.t += dt;
      const u = Math.min(1, this.anim.t / this.anim.dur);
      const dir = this.anim.targetPos.clone().sub(this.basePos);

      if (this.anim.state === "attack") {
        if (this.rigType === "cantor" || this.rigType === "sovereign") {
          // Levitate higher & surge forward with ominous dark energy!
          const lift = Math.sin(u * Math.PI);
          py += lift * 0.55;
          px += dir.x * 0.18 * lift;
          sx = 1.0 + lift * 0.08;
          sy = 1.0 + lift * 0.06;
        } else {
          // Pull back -> Pounce / Dash Strike -> Spring back!
          if (u < 0.25) {
            const w = u / 0.25;
            px = 0.35 * w;
            sx = 1.07; sy = 0.93;
          } else if (u < 0.65) {
            const l = (u - 0.25) / 0.40;
            const dash = Math.sin(l * Math.PI * 0.75);
            px = dir.x * 0.54 * dash;
            py += dir.y * 0.54 * dash + Math.sin(l * Math.PI) * (this.rigType === "hound" ? 0.65 : 0.26);
            rz = 0.16 * Math.sin(l * Math.PI);
            sx = 1.0 + Math.sin(l * Math.PI) * 0.12;
          } else {
            const r = (u - 0.65) / 0.35;
            px = dir.x * 0.40 * (1 - r);
            py += dir.y * 0.40 * (1 - r);
          }
        }
      } else if (this.anim.state === "hit") {
        const k = Math.sin(u * Math.PI);
        px = 0.42 * k;
        rz = -0.18 * k;
        sx = 0.92; sy = 1.07;
      }

      if (u >= 1) this.anim.state = "idle";
    }

    this.bodyRoot.position.set(px, py, 0);
    this.bodyRoot.scale.set(sx, sy, 1);
    this.bodyRoot.rotation.z = rz;

    const airScale = Math.max(0.55, 1 - Math.max(0, py) * 0.22);
    this.shadowMesh.position.set(px, 0.02, -0.05);
    this.shadowMesh.scale.setScalar(airScale);

    if (this.flashTimer > 0) {
      this.flashTimer = Math.max(0, this.flashTimer - dt);
    }
  }
}
