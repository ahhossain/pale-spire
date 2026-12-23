import * as THREE from "three";

// Articulated 3D Floor 1 Enemies in the Porcelain, Obsidian & Kintsugi Gold Theme:
//  - Crag-Hound: Quadruped jagged obsidian predator with gold crystal spine & cracked porcelain skull-jaw
//  - Hollow Cantor: Floating legless tattered shroud with 3-eyed porcelain choir-mask & detached pale hands

function shadowMesh(geo, mat) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  m.receiveShadow = false;
  return m;
}

export class EnemyRig {
  constructor(mats, rigType, enemyIdx) {
    this.mats = mats;
    this.rigType = rigType;
    this.enemyIdx = enemyIdx;
    this.root = new THREE.Group();
    this.bodyRoot = new THREE.Group();
    this.root.add(this.bodyRoot);

    const blob = new THREE.Mesh(
      new THREE.PlaneGeometry(rigType === "hound" ? 2.15 : 1.75, rigType === "hound" ? 2.15 : 1.75),
      mats.shadowBlob
    );
    blob.rotation.x = -Math.PI / 2;
    blob.position.y = 0.02;
    this.root.add(blob);

    this.hitbox = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, rigType === "hound" ? 1.85 : 2.5, 1.8),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    this.hitbox.position.set(0, rigType === "hound" ? 0.95 : 1.28, 0);
    this.hitbox.userData.unitRef = { type: "enemy", idx: enemyIdx };
    this.root.add(this.hitbox);

    this.basePos = new THREE.Vector3();
    this.anim = { state: "idle", t: 0, dur: 0.5, targetPos: new THREE.Vector3() };
    this.broken = false;
    this.dead = false;
    this.deathT = 0;
    this.parts = {};
    this.statusVisuals = {};

    if (rigType === "hound") this._buildHound();
    else this._buildCantor();

    this._buildStatusOverlays();
  }

  tagUnitRef(ref) {
    this.hitbox.userData.unitRef = ref;
  }

  _buildHound() {
    // Low muscular quadruped obsidian beast with gold-veined crystal ridge & porcelain skull-jaw
    const torso = new THREE.Group();
    torso.position.set(0, 0.88, 0);
    this.bodyRoot.add(torso);

    const chest = shadowMesh(new THREE.DodecahedronGeometry(0.58, 0), this.mats.obsidian);
    chest.scale.set(0.95, 0.85, 1.35);
    chest.position.set(0, 0.05, 0.25);
    const haunch = shadowMesh(new THREE.DodecahedronGeometry(0.46, 0), this.mats.obsidian);
    haunch.scale.set(0.88, 0.78, 1.25);
    haunch.position.set(0, -0.02, -0.45);
    torso.add(chest, haunch);

    // Jagged gold-veined crystal spikes along spine!
    for (let i = 0; i < 6; i++) {
      const sp = shadowMesh(new THREE.ConeGeometry(0.11 - i * 0.008, 0.48 - i * 0.035, 5), i % 2 === 0 ? this.mats.obsidian : this.mats.goldGlow);
      sp.position.set((i % 2 === 0 ? -1 : 1) * 0.08, 0.48 - i * 0.03, 0.42 - i * 0.22);
      sp.rotation.x = -0.35;
      torso.add(sp);
    }

    // Articulated Head + Hinged Porcelain Skull-Jaw
    const head = new THREE.Group();
    head.position.set(0, 0.2, 0.88);
    torso.add(head);

    const skull = shadowMesh(new THREE.DodecahedronGeometry(0.36, 0), this.mats.obsidian);
    skull.scale.set(0.88, 0.78, 1.25);
    head.add(skull);

    // Cracked white porcelain brow-plate + snout
    const brow = shadowMesh(new THREE.BoxGeometry(0.44, 0.22, 0.46), this.mats.porcelain);
    brow.position.set(0, 0.12, 0.14);
    brow.rotation.x = 0.22;
    head.add(brow);

    // Glowing amber eyes
    const eyeMat = this.mats.makeCrystal("#f2b44b", 1.8);
    [-1, 1].forEach(side => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 6), eyeMat);
      eye.position.set(side * 0.18, 0.06, 0.3);
      head.add(eye);
      // Angular swept ears
      const ear = shadowMesh(new THREE.ConeGeometry(0.08, 0.34, 4), this.mats.obsidian);
      ear.position.set(side * 0.22, 0.32, -0.1);
      ear.rotation.x = -0.55; ear.rotation.z = -side * 0.28;
      head.add(ear);
    });

    // Hinged lower porcelain jaw
    const jaw = new THREE.Group();
    jaw.position.set(0, -0.1, 0.14);
    const jawMesh = shadowMesh(new THREE.BoxGeometry(0.32, 0.12, 0.38), this.mats.porcelain);
    jawMesh.position.set(0, -0.04, 0.16);
    jaw.add(jawMesh);
    head.add(jaw);

    // 4 Articulated Legs
    const legs = [];
    const legSpecs = [
      [-0.38, -0.12, 0.46], [0.38, -0.12, 0.46],
      [-0.34, -0.14, -0.52], [0.34, -0.14, -0.52]
    ];
    legSpecs.forEach(([lx, ly, lz]) => {
      const lg = new THREE.Group();
      lg.position.set(lx, ly, lz);
      const limb = shadowMesh(new THREE.CylinderGeometry(0.11, 0.075, 0.78, 6), this.mats.darkArmor);
      limb.position.y = -0.36;
      const claw = shadowMesh(new THREE.ConeGeometry(0.09, 0.22, 4), this.mats.gold);
      claw.rotation.x = Math.PI / 2;
      claw.position.set(0, -0.72, 0.1);
      lg.add(limb, claw);
      torso.add(lg);
      legs.push(lg);
    });

    // Spiked Tail
    const tail = new THREE.Group();
    tail.position.set(0, 0.06, -0.92);
    const tMesh = shadowMesh(new THREE.ConeGeometry(0.12, 0.85, 5), this.mats.obsidian);
    tMesh.rotation.x = -Math.PI / 2 + 0.45;
    tMesh.position.set(0, 0.18, -0.32);
    tail.add(tMesh);
    torso.add(tail);

    this.parts = { torso, head, jaw, legs, tail, height: 1.85 };
  }

  _buildCantor() {
    // Floating legless tattered obsidian shroud + 3-eyed asymmetric porcelain choir-mask + detached pale hands!
    const torso = new THREE.Group();
    torso.position.set(0, 1.38, 0);
    this.bodyRoot.add(torso);

    // Billowing tattered shroud cone
    const shroud = shadowMesh(new THREE.ConeGeometry(0.56, 1.65, 9, 3, true), this.mats.clothDark);
    const pos = shroud.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      if (y < -0.3) {
        const ang = Math.atan2(pos.getZ(i), pos.getX(i));
        pos.setY(i, y + Math.sin(ang * 5) * 0.16);
      }
    }
    shroud.geometry.computeVertexNormals();
    shroud.position.y = -0.15;
    torso.add(shroud);

    // Kintsugi gold shoulder stole
    const stole = shadowMesh(new THREE.TorusGeometry(0.34, 0.045, 6, 14), this.mats.gold);
    stole.rotation.x = Math.PI / 2 + 0.18;
    stole.position.y = 0.42;
    torso.add(stole);

    // Hood & Asymmetric 3-Eyed Porcelain Choir Mask
    const head = new THREE.Group();
    head.position.set(0, 0.72, 0.04);
    torso.add(head);

    const hood = shadowMesh(new THREE.ConeGeometry(0.38, 0.62, 8), this.mats.obsidian);
    hood.position.set(0, 0.12, -0.04);
    hood.rotation.x = -0.18;
    head.add(hood);

    const mask = shadowMesh(new THREE.SphereGeometry(0.24, 12, 10), this.mats.porcelain);
    mask.scale.set(0.82, 1.22, 0.64);
    mask.position.set(0, -0.02, 0.16);
    head.add(mask);

    // 3 dark hollow choir eye-pits!
    [[-0.08, 0.04], [0.08, 0.04], [0, 0.13]].forEach(([ex, ey]) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 6), this.mats.porcelainEye);
      eye.position.set(ex, ey, 0.295);
      head.add(eye);
    });

    // Two DETACHED pale porcelain-and-mist floating hands!
    const handL = new THREE.Group(); handL.position.set(-0.68, 0.16, 0.28);
    const handR = new THREE.Group(); handR.position.set(0.68, 0.16, 0.28);
    const makeHand = () => {
      const g = new THREE.Group();
      const palm = shadowMesh(new THREE.DodecahedronGeometry(0.11, 0), this.mats.porcelain);
      palm.scale.set(0.85, 1.15, 0.6);
      g.add(palm);
      for (let f = -1; f <= 1; f++) {
        const finger = shadowMesh(new THREE.ConeGeometry(0.025, 0.2, 4), this.mats.porcelain);
        finger.position.set(f * 0.048, -0.14, 0.03);
        finger.rotation.x = Math.PI - 0.25;
        g.add(finger);
      }
      return g;
    };
    handL.add(makeHand());
    handR.add(makeHand());
    torso.add(handL, handR);

    this.parts = { torso, head, handL, handR, height: 2.45 };
  }

  _buildStatusOverlays() {
    // 3D Ice Crystal prison when FROSTed
    const frostGroup = new THREE.Group();
    const frostMat = new THREE.MeshBasicMaterial({
      color: "#8ce0f0", transparent: true, opacity: 0.44, depthWrite: false
    });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      const c = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.15, 5), frostMat);
      c.position.set(Math.cos(a) * 0.55, 0.55, Math.sin(a) * 0.55);
      c.rotation.z = -Math.cos(a) * 0.28;
      c.rotation.x = Math.sin(a) * 0.28;
      frostGroup.add(c);
    }
    frostGroup.visible = false;
    this.root.add(frostGroup);

    // 3D Gold MARK halo ring spinning above enemy
    const markRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.55, 0.032, 6, 18),
      this.mats.goldGlow
    );
    markRing.rotation.x = Math.PI / 2;
    markRing.position.y = (this.parts.height || 2.0) + 0.15;
    markRing.visible = false;
    this.root.add(markRing);

    // 3D Shield Dome
    const shieldMat = new THREE.MeshBasicMaterial({
      color: "#84c4e2", transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false
    });
    const shield = new THREE.Mesh(new THREE.IcosahedronGeometry(1.1, 1), shieldMat);
    shield.position.y = 1.05;
    shield.visible = false;
    this.root.add(shield);

    this.statusVisuals = { frostGroup, markRing, shield };
  }

  syncStatusVisuals(enemy) {
    this.broken = !!enemy.broken;
    this.statusVisuals.frostGroup.visible = !!enemy.statuses.FROST;
    this.statusVisuals.markRing.visible = !!enemy.statuses.MARK;
    this.statusVisuals.shield.visible = enemy.ward > 0;
  }

  playAnim(state, dur = 0.5, targetPos = null) {
    this.anim.state = state;
    this.anim.t = 0;
    this.anim.dur = dur;
    if (targetPos) this.anim.targetPos.copy(targetPos);
  }

  kill() {
    this.dead = true;
    this.deathT = 0;
  }

  getCenterWorldPos() {
    return this.root.position.clone().add(new THREE.Vector3(0, this.rigType === "hound" ? 0.95 : 1.35, 0));
  }

  getHeadWorldPos() {
    return this.root.position.clone().add(new THREE.Vector3(0, this.parts.height || 2.1, 0));
  }

  update(dt, time) {
    if (this.dead) {
      this.deathT = Math.min(1, this.deathT + dt * 2.2);
      this.bodyRoot.scale.setScalar(Math.max(0.001, 1 - this.deathT));
      this.bodyRoot.position.y = -this.deathT * 0.5;
      this.bodyRoot.rotation.y += dt * 4.5;
      if (this.deathT >= 1) this.root.visible = false;
      return;
    }

    const p = this.parts;
    const phase = this.enemyIdx * 1.9;
    this.bodyRoot.position.set(0, 0, 0);
    this.bodyRoot.rotation.set(0, 0, 0);

    if (this.statusVisuals.markRing.visible) {
      this.statusVisuals.markRing.rotation.z = time * 2.2;
    }

    if (this.rigType === "hound") {
      const pant = Math.sin(time * 3.2 + phase);
      p.torso.position.y = (this.broken ? 0.56 : 0.88) + pant * 0.035;
      p.jaw.rotation.x = this.broken ? 0.1 : 0.14 + Math.max(0, pant) * 0.16;
      p.tail.rotation.y = Math.sin(time * 3.8 + phase) * 0.25;
      p.head.rotation.x = this.broken ? 0.45 : 0;
      p.legs.forEach(lg => { lg.rotation.x = 0; });
    } else {
      const hover = Math.sin(time * 2.2 + phase);
      p.torso.position.y = (this.broken ? 0.92 : 1.38) + hover * 0.14;
      p.torso.rotation.z = this.broken ? 0.22 : Math.sin(time * 1.4 + phase) * 0.05;
      p.handL.position.y = 0.16 + Math.sin(time * 2.8 + phase) * 0.12;
      p.handR.position.y = 0.16 + Math.cos(time * 2.8 + phase) * 0.12;
      p.handL.position.x = -0.68;
      p.handR.position.x = 0.68;
    }

    if (this.anim.state !== "idle") {
      this.anim.t += dt;
      const u = Math.min(1, this.anim.t / this.anim.dur);
      const dir = this.anim.targetPos.clone().sub(this.basePos);
      dir.y = 0;

      if (this.anim.state === "attack") {
        if (this.rigType === "hound") {
          // Crouch back -> Pounce lunge -> Snap jaw -> Return!
          if (u < 0.28) {
            const w = u / 0.28;
            this.bodyRoot.position.add(dir.clone().multiplyScalar(-0.18 * w));
            p.torso.position.y -= 0.18 * w;
          } else if (u < 0.62) {
            const l = (u - 0.28) / 0.34;
            this.bodyRoot.position.add(dir.clone().multiplyScalar(0.55 * Math.sin(l * Math.PI * 0.75)));
            this.bodyRoot.position.y = Math.sin(l * Math.PI) * 0.62;
            p.jaw.rotation.x = 0.65;
          } else {
            const r = (u - 0.62) / 0.38;
            this.bodyRoot.position.add(dir.clone().multiplyScalar(0.4 * (1 - r)));
          }
        } else {
          // Cantor rises up and thrusts both detached hands wide forward!
          const lift = Math.sin(u * Math.PI);
          this.bodyRoot.position.y = lift * 0.55;
          p.handL.position.x = -0.68 - lift * 0.45;
          p.handR.position.x = 0.68 + lift * 0.45;
          p.handL.position.z = 0.28 + lift * 0.65;
          p.handR.position.z = 0.28 + lift * 0.65;
        }
      } else if (this.anim.state === "hit") {
        const k = Math.sin(u * Math.PI);
        this.bodyRoot.position.x = 0.36 * k;
        this.bodyRoot.rotation.z = -0.22 * k;
      }

      if (u >= 1) this.anim.state = "idle";
    }
  }
}
