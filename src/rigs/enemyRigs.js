import * as THREE from "three";

// Full 5-Enemy Articulated 3D Bestiary in Porcelain, Obsidian & Kintsugi Gold:
//  1. hound     (Crag-Hound)       — Quadruped obsidian predator with gold crystal spine & hinged porcelain skull-jaw
//  2. cantor    (Hollow Cantor)    — Floating legless tattered shroud with 3-eyed porcelain choir-mask & detached pale hands
//  3. stalker   (Gilded Stalker)   — Lean crouched obsidian assassin with asymmetric porcelain half-mask & twin gilded sickles
//  4. warden    (Monolith Warden)  — Towering Elite armored knight with cracked porcelain visor, tower shield & basalt halberd
//  5. sovereign (The Pale Sovereign)— Colossal Floor 6 Summit Boss with crowned visage, twin counter-rotating gold halos & 4 orbiting monoliths!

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

    const blobSz = rigType === "sovereign" ? 3.2 : rigType === "warden" ? 2.65 : rigType === "hound" ? 2.45 : 1.95;
    const blob = new THREE.Mesh(new THREE.PlaneGeometry(blobSz, blobSz), mats.shadowBlob);
    blob.rotation.x = -Math.PI / 2;
    blob.position.y = 0.02;
    this.root.add(blob);

    const hbW = rigType === "sovereign" ? 2.3 : rigType === "warden" ? 1.95 : 1.65;
    const hbH = rigType === "sovereign" ? 3.7 : rigType === "warden" ? 3.05 : rigType === "hound" ? 1.88 : 2.52;
    this.hitbox = new THREE.Mesh(
      new THREE.BoxGeometry(hbW, hbH, hbW),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    this.hitbox.position.set(0, hbH * 0.5, 0);
    this.hitbox.userData.unitRef = { type: "enemy", idx: enemyIdx };
    this.root.add(this.hitbox);

    this.basePos = new THREE.Vector3();
    this.anim = { state: "idle", t: 0, dur: 0.5, targetPos: new THREE.Vector3() };
    this.broken = false;
    this.phase2 = false;
    this.dead = false;
    this.deathT = 0;
    this.parts = {};
    this.statusVisuals = {};

    if (rigType === "hound") this._buildHound();
    else if (rigType === "cantor") this._buildCantor();
    else if (rigType === "stalker") this._buildStalker();
    else if (rigType === "warden") this._buildWarden();
    else if (rigType === "sovereign") this._buildSovereign();
    else this._buildCantor();

    this._buildStatusOverlays();
  }

  tagUnitRef(ref) {
    this.hitbox.userData.unitRef = ref;
  }

  setPhase2(active) {
    this.phase2 = !!active;
    if (this.parts.phase2Aura) this.parts.phase2Aura.visible = this.phase2;
  }

  _buildHound() {
    const torso = new THREE.Group();
    torso.position.set(0, 0.88, 0);
    this.bodyRoot.add(torso);

    const chest = shadowMesh(new THREE.DodecahedronGeometry(0.60, 0), this.mats.obsidian);
    chest.scale.set(0.96, 0.86, 1.38);
    chest.position.set(0, 0.06, 0.25);
    const haunch = shadowMesh(new THREE.DodecahedronGeometry(0.48, 0), this.mats.obsidian);
    haunch.scale.set(0.88, 0.78, 1.28);
    haunch.position.set(0, -0.02, -0.46);
    const collar = shadowMesh(new THREE.TorusGeometry(0.42, 0.045, 6, 12), this.mats.gold);
    collar.position.set(0, 0.12, 0.68);
    torso.add(chest, haunch, collar);

    for (let i = 0; i < 6; i++) {
      const sp = shadowMesh(new THREE.ConeGeometry(0.115 - i * 0.008, 0.50 - i * 0.036, 5), i % 2 === 0 ? this.mats.obsidian : this.mats.goldGlow);
      sp.position.set((i % 2 === 0 ? -1 : 1) * 0.08, 0.50 - i * 0.03, 0.44 - i * 0.22);
      sp.rotation.x = -0.35;
      torso.add(sp);
    }

    const head = new THREE.Group();
    head.position.set(0, 0.21, 0.90);
    torso.add(head);

    const skull = shadowMesh(new THREE.DodecahedronGeometry(0.37, 0), this.mats.obsidian);
    skull.scale.set(0.88, 0.78, 1.28);
    head.add(skull);

    const brow = shadowMesh(new THREE.BoxGeometry(0.46, 0.23, 0.48), this.mats.porcelain);
    brow.position.set(0, 0.12, 0.14);
    brow.rotation.x = 0.22;
    head.add(brow);

    const eyeMat = this.mats.makeCrystal("#f2b44b");
    [-1, 1].forEach(side => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.052, 6, 6), eyeMat);
      eye.position.set(side * 0.18, 0.06, 0.31);
      head.add(eye);
      const ear = shadowMesh(new THREE.ConeGeometry(0.085, 0.36, 4), this.mats.obsidian);
      ear.position.set(side * 0.22, 0.33, -0.1);
      ear.rotation.x = -0.55; ear.rotation.z = -side * 0.28;
      head.add(ear);
    });

    const jaw = new THREE.Group();
    jaw.position.set(0, -0.1, 0.14);
    const jawMesh = shadowMesh(new THREE.BoxGeometry(0.34, 0.12, 0.40), this.mats.porcelain);
    jawMesh.position.set(0, -0.04, 0.16);
    jaw.add(jawMesh);
    [-1, 1].forEach(side => {
      const fang = shadowMesh(new THREE.ConeGeometry(0.035, 0.14, 4), this.mats.gold);
      fang.position.set(side * 0.11, 0.05, 0.30);
      jaw.add(fang);
    });
    head.add(jaw);

    const legs = [];
    [[-0.38, -0.12, 0.46], [0.38, -0.12, 0.46], [-0.34, -0.14, -0.52], [0.34, -0.14, -0.52]].forEach(([lx, ly, lz]) => {
      const lg = new THREE.Group();
      lg.position.set(lx, ly, lz);
      const limb = shadowMesh(new THREE.CylinderGeometry(0.115, 0.078, 0.78, 7), this.mats.darkArmor);
      limb.position.y = -0.36;
      const claw = shadowMesh(new THREE.ConeGeometry(0.095, 0.24, 4), this.mats.gold);
      claw.rotation.x = Math.PI / 2;
      claw.position.set(0, -0.72, 0.11);
      lg.add(limb, claw);
      torso.add(lg);
      legs.push(lg);
    });

    const tail = new THREE.Group();
    tail.position.set(0, 0.06, -0.94);
    const tMesh = shadowMesh(new THREE.ConeGeometry(0.12, 0.88, 5), this.mats.obsidian);
    tMesh.rotation.x = -Math.PI / 2 + 0.45;
    tMesh.position.set(0, 0.18, -0.34);
    tail.add(tMesh);
    torso.add(tail);

    this.parts = { torso, head, jaw, legs, tail, height: 1.9 };
  }

  _buildCantor() {
    const torso = new THREE.Group();
    torso.position.set(0, 1.38, 0);
    this.bodyRoot.add(torso);

    const shroud = shadowMesh(new THREE.ConeGeometry(0.58, 1.68, 10, 3, true), this.mats.clothDark);
    const pos = shroud.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      if (y < -0.3) {
        const ang = Math.atan2(pos.getZ(i), pos.getX(i));
        pos.setY(i, y + Math.sin(ang * 5) * 0.18);
      }
    }
    shroud.geometry.computeVertexNormals();
    shroud.position.y = -0.15;
    torso.add(shroud);

    const stole = shadowMesh(new THREE.TorusGeometry(0.36, 0.048, 6, 16), this.mats.gold);
    stole.rotation.x = Math.PI / 2 + 0.18;
    stole.position.y = 0.42;
    torso.add(stole);

    // Floating golden choir ring behind the Cantor
    const backRing = shadowMesh(new THREE.TorusGeometry(0.62, 0.024, 6, 24), this.mats.goldGlow);
    backRing.position.set(0, 0.48, -0.26);
    torso.add(backRing);

    const head = new THREE.Group();
    head.position.set(0, 0.72, 0.04);
    torso.add(head);

    const hood = shadowMesh(new THREE.ConeGeometry(0.39, 0.64, 9), this.mats.obsidian);
    hood.position.set(0, 0.12, -0.04);
    hood.rotation.x = -0.18;
    head.add(hood);

    const mask = shadowMesh(new THREE.SphereGeometry(0.245, 14, 12), this.mats.porcelain);
    mask.scale.set(0.82, 1.24, 0.65);
    mask.position.set(0, -0.02, 0.16);
    head.add(mask);

    [[-0.08, 0.04], [0.08, 0.04], [0, 0.135]].forEach(([ex, ey]) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 6), this.mats.porcelainEye);
      eye.position.set(ex, ey, 0.30);
      head.add(eye);
    });

    const handL = new THREE.Group(); handL.position.set(-0.70, 0.16, 0.28);
    const handR = new THREE.Group(); handR.position.set(0.70, 0.16, 0.28);
    const makeHand = () => {
      const g = new THREE.Group();
      const palm = shadowMesh(new THREE.DodecahedronGeometry(0.115, 0), this.mats.porcelain);
      palm.scale.set(0.85, 1.15, 0.6);
      g.add(palm);
      for (let f = -1; f <= 1; f++) {
        const finger = shadowMesh(new THREE.ConeGeometry(0.026, 0.22, 4), this.mats.porcelain);
        finger.position.set(f * 0.05, -0.15, 0.03);
        finger.rotation.x = Math.PI - 0.25;
        g.add(finger);
      }
      return g;
    };
    handL.add(makeHand());
    handR.add(makeHand());
    torso.add(handL, handR);

    this.parts = { torso, head, handL, handR, backRing, height: 2.5 };
  }

  _buildStalker() {
    // Lean crouched obsidian assassin with sharp asymmetric porcelain half-mask & twin curved gilded sickles!
    const pelvis = new THREE.Group();
    pelvis.position.set(0, 0.86, 0);
    this.bodyRoot.add(pelvis);

    const legL = new THREE.Group(); legL.position.set(-0.22, 0, -0.06);
    const legR = new THREE.Group(); legR.position.set(0.22, 0, 0.10);
    const limbGeo = new THREE.CylinderGeometry(0.09, 0.065, 0.86, 7);
    [legL, legR].forEach((lg, i) => {
      const m = shadowMesh(limbGeo, this.mats.darkArmor);
      m.position.y = -0.42;
      m.rotation.x = i === 0 ? 0.18 : -0.18;
      const boot = shadowMesh(new THREE.BoxGeometry(0.16, 0.14, 0.28), this.mats.obsidian);
      boot.position.set(0, -0.82, 0.04);
      lg.add(m, boot);
    });
    pelvis.add(legL, legR);

    const torso = new THREE.Group();
    torso.position.set(0, 0.06, 0.05);
    torso.rotation.x = 0.24; // Predatory forward crouch!
    pelvis.add(torso);

    const chest = shadowMesh(new THREE.CylinderGeometry(0.30, 0.21, 0.68, 8), this.mats.obsidian);
    chest.position.y = 0.36;
    const scarf = shadowMesh(new THREE.TorusGeometry(0.27, 0.068, 6, 14), this.mats.makeAccent("#a8464c", 0.25));
    scarf.rotation.x = Math.PI / 2 - 0.2;
    scarf.position.y = 0.68;
    const tailScarf = shadowMesh(new THREE.BoxGeometry(0.26, 0.92, 0.04), this.mats.makeAccent("#8f383e", 0.2));
    tailScarf.position.set(0, 0.30, -0.32);
    tailScarf.rotation.x = 0.35;
    torso.add(chest, scarf, tailScarf);

    // Asymmetric sleek pointed porcelain mask
    const head = new THREE.Group();
    head.position.set(0, 0.80, 0.08);
    torso.add(head);
    const skull = shadowMesh(new THREE.SphereGeometry(0.22, 10, 8), this.mats.obsidian);
    const mask = shadowMesh(new THREE.ConeGeometry(0.21, 0.44, 5), this.mats.porcelain);
    mask.rotation.x = Math.PI;
    mask.scale.set(0.95, 1, 0.65);
    mask.position.set(0, -0.02, 0.16);
    const eyeGlow = this.mats.makeCrystal("#f27979");
    [-1, 1].forEach(side => {
      const slit = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.022, 0.02), eyeGlow);
      slit.position.set(side * 0.07, 0.04, 0.27);
      slit.rotation.z = side * 0.25;
      head.add(slit);
    });
    head.add(skull, mask);

    // Twin Arms wielding Curved Obsidian & Gold Sickles!
    const armL = new THREE.Group(); armL.position.set(-0.36, 0.60, 0.04);
    const armR = new THREE.Group(); armR.position.set(0.36, 0.60, 0.04);
    const makeSickleArm = (side) => {
      const u = shadowMesh(new THREE.CylinderGeometry(0.085, 0.07, 0.62, 7), this.mats.darkArmor);
      u.position.y = -0.30;
      const hilt = shadowMesh(new THREE.CylinderGeometry(0.025, 0.028, 0.26, 6), this.mats.gold);
      hilt.position.set(0, -0.62, 0.10);
      hilt.rotation.x = Math.PI / 2;
      const blade = shadowMesh(new THREE.TorusGeometry(0.32, 0.042, 5, 12, Math.PI * 0.88), this.mats.obsidian);
      blade.position.set(0, -0.62, 0.48);
      blade.rotation.y = Math.PI / 2;
      blade.rotation.z = -0.45;
      const edge = shadowMesh(new THREE.TorusGeometry(0.34, 0.016, 4, 12, Math.PI * 0.85), this.mats.goldGlow);
      edge.position.copy(blade.position);
      edge.rotation.copy(blade.rotation);
      const grp = side < 0 ? armL : armR;
      grp.add(u, hilt, blade, edge);
    };
    makeSickleArm(-1);
    makeSickleArm(1);
    torso.add(armL, armR);

    this.parts = { pelvis, torso, head, armL, armR, tailScarf, height: 2.25 };
  }

  _buildWarden() {
    // Towering Elite Obsidian & Kintsugi Monolith Knight with Tower Shield + Basalt Halberd!
    const pelvis = new THREE.Group();
    pelvis.position.set(0, 1.06, 0);
    this.bodyRoot.add(pelvis);

    const legGeo = new THREE.CylinderGeometry(0.18, 0.15, 1.04, 8);
    const bootGeo = new THREE.BoxGeometry(0.34, 0.24, 0.46);
    [-0.32, 0.32].forEach(lx => {
      const leg = shadowMesh(legGeo, this.mats.darkArmor); leg.position.set(lx, -0.52, 0);
      const boot = shadowMesh(bootGeo, this.mats.obsidian); boot.position.set(lx, -0.98, 0.08);
      pelvis.add(leg, boot);
    });

    const waist = shadowMesh(new THREE.CylinderGeometry(0.46, 0.56, 0.48, 8), this.mats.obsidian);
    waist.position.y = -0.10;
    const belt = shadowMesh(new THREE.CylinderGeometry(0.50, 0.50, 0.14, 8), this.mats.gold);
    belt.position.y = 0.08;
    pelvis.add(waist, belt);

    const torso = new THREE.Group();
    torso.position.set(0, 0.14, 0);
    pelvis.add(torso);

    const chest = shadowMesh(new THREE.BoxGeometry(1.06, 0.92, 0.66), this.mats.obsidian);
    chest.position.y = 0.52;
    const goldCrossV = shadowMesh(new THREE.BoxGeometry(0.12, 0.82, 0.70), this.mats.goldGlow);
    goldCrossV.position.y = 0.52;
    const goldCrossH = shadowMesh(new THREE.BoxGeometry(0.74, 0.10, 0.70), this.mats.gold);
    goldCrossH.position.y = 0.64;
    torso.add(chest, goldCrossV, goldCrossH);

    // Cracked Porcelain Great-Helm with Glowing Gold Visor Slit
    const head = new THREE.Group();
    head.position.set(0, 1.18, 0.04);
    torso.add(head);
    const helm = shadowMesh(new THREE.CylinderGeometry(0.28, 0.32, 0.52, 8), this.mats.porcelain);
    const crown = shadowMesh(new THREE.ConeGeometry(0.30, 0.26, 6), this.mats.gold);
    crown.position.y = 0.38;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.12), this.mats.goldGlow);
    visor.position.set(0, 0.02, 0.26);
    head.add(helm, crown, visor);

    // Massive Layered Pauldrons & Arms
    const armL = new THREE.Group(); armL.position.set(-0.74, 0.84, 0);
    const armR = new THREE.Group(); armR.position.set(0.74, 0.84, 0);
    torso.add(armL, armR);

    [-1, 1].forEach(side => {
      const a = side < 0 ? armL : armR;
      const pauldron = shadowMesh(new THREE.DodecahedronGeometry(0.38, 0), this.mats.obsidian);
      pauldron.scale.set(1.2, 0.9, 1.15);
      const pTrim = shadowMesh(new THREE.TorusGeometry(0.34, 0.04, 6, 12), this.mats.gold);
      pTrim.rotation.x = Math.PI / 2;
      const limb = shadowMesh(new THREE.CylinderGeometry(0.16, 0.13, 0.82, 7), this.mats.darkArmor);
      limb.position.y = -0.44;
      a.add(pauldron, pTrim, limb);
    });

    // Left Arm: Colossal Kintsugi Tower Shield!
    const shield = new THREE.Group();
    shield.position.set(-0.22, -0.58, 0.36);
    const sBody = shadowMesh(new THREE.BoxGeometry(0.18, 1.62, 0.94), this.mats.obsidian);
    const sFace = shadowMesh(new THREE.BoxGeometry(0.06, 1.28, 0.64), this.mats.porcelain);
    sFace.position.x = -0.09;
    const sTrim = shadowMesh(new THREE.BoxGeometry(0.22, 1.66, 0.12), this.mats.goldGlow);
    const sTrimH = shadowMesh(new THREE.BoxGeometry(0.22, 0.12, 0.98), this.mats.gold);
    shield.add(sBody, sFace, sTrim, sTrimH);
    armL.add(shield);

    // Right Arm: Heavy Obsidian & Gold Halberd!
    const halberd = new THREE.Group();
    halberd.position.set(0.06, -0.78, 0.14);
    halberd.rotation.x = Math.PI / 2 - 0.52;
    const shaft = shadowMesh(new THREE.CylinderGeometry(0.048, 0.055, 2.65, 8), this.mats.darkArmor);
    shaft.position.y = 0.65;
    const axe = shadowMesh(new THREE.BoxGeometry(0.08, 0.72, 0.56), this.mats.obsidian);
    axe.position.set(0, 1.85, 0.22);
    const edge = shadowMesh(new THREE.BoxGeometry(0.09, 0.74, 0.08), this.mats.goldGlow);
    edge.position.set(0, 1.85, 0.50);
    const spike = shadowMesh(new THREE.ConeGeometry(0.09, 0.52, 4), this.mats.gold);
    spike.position.y = 2.40;
    halberd.add(shaft, axe, edge, spike);
    armR.add(halberd);

    this.parts = { pelvis, torso, head, armL, armR, shield, height: 3.1 };
  }

  _buildSovereign() {
    // FLOOR 6 SUMMIT BOSS — THE PALE SOVEREIGN
    // Towering porcelain-and-obsidian monarch levitating above a gold sigil with twin counter-rotating halos & 4 orbiting monoliths!
    const torso = new THREE.Group();
    torso.position.set(0, 1.65, 0);
    this.bodyRoot.add(torso);

    // Floating gold ground sigil under the Boss
    const sigil = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.32, 32), this.mats.goldGlow);
    sigil.rotation.x = -Math.PI / 2;
    sigil.position.y = 0.04;
    this.bodyRoot.add(sigil);

    // Sweeping royal obsidian vestments + porcelain chestplate
    const robe = shadowMesh(new THREE.ConeGeometry(0.92, 2.25, 12, 2, true), this.mats.clothDark);
    robe.position.y = -0.32;
    const robeHem = shadowMesh(new THREE.TorusGeometry(0.92, 0.045, 6, 24), this.mats.gold);
    robeHem.rotation.x = Math.PI / 2;
    robeHem.position.y = -1.42;
    const cuirass = shadowMesh(new THREE.CylinderGeometry(0.56, 0.36, 1.05, 10), this.mats.obsidian);
    cuirass.position.y = 0.42;
    const porcelainChest = shadowMesh(new THREE.BoxGeometry(0.68, 0.76, 0.34), this.mats.porcelain);
    porcelainChest.position.set(0, 0.48, 0.28);
    const kintsugiHeart = shadowMesh(new THREE.OctahedronGeometry(0.18, 0), this.mats.goldGlow);
    kintsugiHeart.position.set(0, 0.52, 0.48);
    torso.add(robe, robeHem, cuirass, porcelainChest, kintsugiHeart);

    // Sculpted Porcelain Sovereign Visage + High Gilded Crown
    const head = new THREE.Group();
    head.position.set(0, 1.24, 0.06);
    torso.add(head);
    const skull = shadowMesh(new THREE.SphereGeometry(0.32, 12, 10), this.mats.obsidian);
    const mask = shadowMesh(new THREE.SphereGeometry(0.31, 14, 12), this.mats.porcelain);
    mask.scale.set(0.84, 1.24, 0.70);
    mask.position.set(0, -0.02, 0.18);
    head.add(skull, mask);

    // Sovereign Crown Spires
    for (let i = -2; i <= 2; i++) {
      const a = i * 0.42;
      const h = 0.56 - Math.abs(i) * 0.11;
      const sp = shadowMesh(new THREE.ConeGeometry(0.06, h, 4), i === 0 ? this.mats.goldGlow : this.mats.gold);
      sp.position.set(Math.sin(a) * 0.28, 0.32 + h / 2, 0.06 + Math.cos(a) * 0.26);
      sp.rotation.z = -a * 0.28;
      head.add(sp);
    }
    // Piercing golden eyes
    const eyeMat = this.mats.makeCrystal("#fff3c4");
    [-1, 1].forEach(side => {
      const pit = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 6), this.mats.porcelainEye);
      pit.position.set(side * 0.11, 0.04, 0.36);
      const glow = new THREE.Mesh(new THREE.SphereGeometry(0.026, 6, 6), eyeMat);
      glow.position.set(side * 0.11, 0.04, 0.39);
      head.add(pit, glow);
    });

    // Twin Counter-Rotating Golden Kintsugi Halos behind the Sovereign!
    const haloOuter = new THREE.Group();
    haloOuter.position.set(0, 1.12, -0.32);
    const ring1 = shadowMesh(new THREE.TorusGeometry(1.18, 0.048, 8, 36), this.mats.goldGlow);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const ray = shadowMesh(new THREE.ConeGeometry(0.07, 0.34, 4), this.mats.gold);
      ray.position.set(Math.cos(a) * 1.36, Math.sin(a) * 1.36, 0);
      ray.rotation.z = a - Math.PI / 2;
      haloOuter.add(ray);
    }
    haloOuter.add(ring1);
    torso.add(haloOuter);

    const haloInner = new THREE.Group();
    haloInner.position.set(0, 1.12, -0.26);
    const ring2 = shadowMesh(new THREE.TorusGeometry(0.84, 0.032, 6, 28, Math.PI * 1.65), this.mats.gold);
    haloInner.add(ring2);
    torso.add(haloInner);

    // Phase 2 Escalation Aura Ring (appears at <=50% HP!)
    const phase2Aura = new THREE.Mesh(
      new THREE.TorusGeometry(1.52, 0.055, 8, 36),
      this.mats.makeCrystal("#ff9e52")
    );
    phase2Aura.position.set(0, 1.12, -0.35);
    phase2Aura.visible = false;
    torso.add(phase2Aura);

    // 4 Orbiting Fractured Obsidian Monolith Shards!
    const monoliths = [];
    for (let i = 0; i < 4; i++) {
      const mGrp = new THREE.Group();
      const slab = shadowMesh(new THREE.BoxGeometry(0.26, 0.92, 0.18), this.mats.obsidian);
      const band = shadowMesh(new THREE.BoxGeometry(0.28, 0.08, 0.20), this.mats.goldGlow);
      band.rotation.z = 0.25;
      mGrp.add(slab, band);
      mGrp.userData.idx = i;
      torso.add(mGrp);
      monoliths.push(mGrp);
    }

    // Arms: Right holds Sovereign Kintsugi Greatsword; Left is a commanding detached porcelain gauntlet!
    const armL = new THREE.Group(); armL.position.set(-0.92, 0.72, 0.18);
    const armR = new THREE.Group(); armR.position.set(0.88, 0.78, 0.06);
    torso.add(armL, armR);

    [-1, 1].forEach(side => {
      const a = side < 0 ? armL : armR;
      const pld = shadowMesh(new THREE.DodecahedronGeometry(0.32, 0), this.mats.porcelain);
      pld.scale.set(1.25, 0.78, 1.1);
      const trim = shadowMesh(new THREE.TorusGeometry(0.28, 0.032, 6, 12), this.mats.gold);
      trim.rotation.x = Math.PI / 2;
      a.add(pld, trim);
    });

    // Floating Left Hand + Sovereign Orb
    const orbL = shadowMesh(new THREE.OctahedronGeometry(0.22, 0), this.mats.goldGlow);
    orbL.position.set(-0.12, -0.62, 0.36);
    armL.add(orbL);

    // Sovereign Kintsugi Greatsword on Right Arm
    const sword = new THREE.Group();
    sword.position.set(0.08, -0.66, 0.20);
    sword.rotation.x = Math.PI / 2 - 0.55;
    const hilt = shadowMesh(new THREE.CylinderGeometry(0.045, 0.05, 0.65, 8), this.mats.gold);
    const guard = shadowMesh(new THREE.BoxGeometry(0.68, 0.10, 0.12), this.mats.goldGlow);
    guard.position.y = 0.32;
    const blade = shadowMesh(new THREE.ConeGeometry(0.18, 2.35, 4), this.mats.obsidian);
    blade.scale.set(0.32, 1, 1.45);
    blade.position.y = 1.52;
    const spine = shadowMesh(new THREE.BoxGeometry(0.05, 2.05, 0.06), this.mats.goldGlow);
    spine.position.y = 1.38;
    sword.add(hilt, guard, blade, spine);
    armR.add(sword);

    this.parts = { torso, head, armL, armR, haloOuter, haloInner, phase2Aura, monoliths, sigil, height: 3.75 };
  }

  _buildStatusOverlays() {
    const frostGroup = new THREE.Group();
    const frostMat = new THREE.MeshBasicMaterial({
      color: "#8ce0f0", transparent: true, opacity: 0.44, depthWrite: false
    });
    const sc = this.rigType === "sovereign" ? 1.4 : this.rigType === "warden" ? 1.2 : 1.0;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      const c = new THREE.Mesh(new THREE.ConeGeometry(0.24 * sc, 1.2 * sc, 5), frostMat);
      c.position.set(Math.cos(a) * 0.58 * sc, 0.58 * sc, Math.sin(a) * 0.58 * sc);
      c.rotation.z = -Math.cos(a) * 0.28;
      c.rotation.x = Math.sin(a) * 0.28;
      frostGroup.add(c);
    }
    frostGroup.visible = false;
    this.root.add(frostGroup);

    const markRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.58 * sc, 0.036, 6, 20),
      this.mats.goldGlow
    );
    markRing.rotation.x = Math.PI / 2;
    markRing.position.y = (this.parts.height || 2.1) + 0.18;
    markRing.visible = false;
    this.root.add(markRing);

    const shieldMat = new THREE.MeshBasicMaterial({
      color: "#84c4e2", transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false
    });
    const shield = new THREE.Mesh(new THREE.IcosahedronGeometry(1.15 * sc, 1), shieldMat);
    shield.position.y = 1.1 * sc;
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

  playAnim(state, dur = 0.52, targetPos = null) {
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
    const h = this.rigType === "sovereign" ? 1.85 : this.rigType === "warden" ? 1.55 : this.rigType === "hound" ? 0.95 : 1.35;
    return this.root.position.clone().add(new THREE.Vector3(0, h, 0));
  }

  getHeadWorldPos() {
    return this.root.position.clone().add(new THREE.Vector3(0, this.parts.height || 2.2, 0));
  }

  update(dt, time) {
    if (this.dead) {
      this.deathT = Math.min(1, this.deathT + dt * 2.1);
      this.bodyRoot.scale.setScalar(Math.max(0.001, 1 - this.deathT));
      this.bodyRoot.position.y = -this.deathT * 0.55;
      this.bodyRoot.rotation.y += dt * 4.2;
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
      p.torso.position.y = (this.broken ? 0.56 : 0.88) + pant * 0.036;
      p.jaw.rotation.x = this.broken ? 0.1 : 0.14 + Math.max(0, pant) * 0.16;
      p.tail.rotation.y = Math.sin(time * 3.8 + phase) * 0.26;
      p.head.rotation.x = this.broken ? 0.45 : 0;
      p.legs.forEach(lg => { lg.rotation.x = 0; });
    } else if (this.rigType === "cantor") {
      const hover = Math.sin(time * 2.2 + phase);
      p.torso.position.y = (this.broken ? 0.94 : 1.38) + hover * 0.15;
      p.torso.rotation.z = this.broken ? 0.22 : Math.sin(time * 1.4 + phase) * 0.05;
      p.backRing.rotation.z = time * 0.75;
      p.handL.position.y = 0.16 + Math.sin(time * 2.8 + phase) * 0.13;
      p.handR.position.y = 0.16 + Math.cos(time * 2.8 + phase) * 0.13;
      p.handL.position.x = -0.70; p.handR.position.x = 0.70;
      p.handL.position.z = 0.28; p.handR.position.z = 0.28;
    } else if (this.rigType === "stalker") {
      const bob = Math.sin(time * 3.6 + phase);
      p.pelvis.position.y = (this.broken ? 0.62 : 0.86) + bob * 0.045;
      p.torso.rotation.x = this.broken ? 0.52 : 0.24 + bob * 0.04;
      p.armL.rotation.set(-0.32 + bob * 0.08, 0, 0.24);
      p.armR.rotation.set(-0.32 - bob * 0.08, 0, -0.24);
      p.tailScarf.rotation.x = 0.35 + Math.sin(time * 4.2 + phase) * 0.12;
    } else if (this.rigType === "warden") {
      const breath = Math.sin(time * 1.9 + phase);
      p.pelvis.position.y = (this.broken ? 0.82 : 1.06) + breath * 0.025;
      p.torso.rotation.x = this.broken ? 0.28 : 0;
      p.armL.rotation.set(-0.14, 0.18, 0.08);
      p.armR.rotation.set(-0.22 + breath * 0.05, 0, -0.10);
    } else if (this.rigType === "sovereign") {
      const spd = this.phase2 ? 2.2 : 1.0;
      const hover = Math.sin(time * 1.8 * spd);
      p.torso.position.y = (this.broken ? 1.20 : 1.68) + hover * 0.18;
      p.haloOuter.rotation.z = time * 0.45 * spd;
      p.haloInner.rotation.z = -time * 0.85 * spd;
      if (p.phase2Aura.visible) {
        p.phase2Aura.rotation.z = time * 1.6;
        p.phase2Aura.scale.setScalar(1 + Math.sin(time * 5.2) * 0.06);
      }
      p.sigil.rotation.z = time * 0.35 * spd;
      p.armL.rotation.set(-0.25 + hover * 0.08, 0, 0.20);
      p.armR.rotation.set(-0.22 - hover * 0.08, 0, -0.18);
      p.monoliths.forEach((m, i) => {
        const ang = (i - 1.5) * 0.72 + Math.sin(time * 0.9 * spd + i) * 0.16;
        const rad = this.phase2 ? 1.75 : 1.48;
        m.position.set(
          Math.sin(ang) * rad,
          0.62 + Math.cos(ang) * 0.52 + Math.sin(time * 2.4 * spd + i * 1.5) * 0.14,
          -0.65
        );
        m.rotation.y = time * 0.9 * spd + i;
        m.rotation.z = Math.sin(time * 1.5 + i) * 0.14;
      });
    }

    if (this.anim.state !== "idle") {
      this.anim.t += dt;
      const u = Math.min(1, this.anim.t / this.anim.dur);
      const dir = this.anim.targetPos.clone().sub(this.basePos);
      dir.y = 0;

      if (this.anim.state === "attack") {
        if (this.rigType === "hound") {
          if (u < 0.28) {
            const w = u / 0.28;
            this.bodyRoot.position.add(dir.clone().multiplyScalar(-0.18 * w));
            p.torso.position.y -= 0.18 * w;
          } else if (u < 0.62) {
            const l = (u - 0.28) / 0.34;
            this.bodyRoot.position.add(dir.clone().multiplyScalar(0.55 * Math.sin(l * Math.PI * 0.75)));
            this.bodyRoot.position.y = Math.sin(l * Math.PI) * 0.62;
            p.jaw.rotation.x = 0.68;
          } else {
            const r = (u - 0.62) / 0.38;
            this.bodyRoot.position.add(dir.clone().multiplyScalar(0.4 * (1 - r)));
          }
        } else if (this.rigType === "stalker") {
          // Rapid darting lunge + twin-sickle cross slash!
          const dash = u < 0.32 ? u / 0.32 : u < 0.72 ? 1 : 1 - (u - 0.72) / 0.28;
          this.bodyRoot.position.add(dir.clone().multiplyScalar(dash * 0.66));
          this.bodyRoot.position.y = Math.sin(u * Math.PI) * 0.35;
          const sw = Math.sin(u * Math.PI * 2);
          p.armL.rotation.x = -1.6 + sw * 1.2;
          p.armR.rotation.x = -1.6 - sw * 1.2;
          p.torso.rotation.y = sw * 0.65;
        } else if (this.rigType === "warden") {
          // Heavy march forward + colossal halberd overhead slam!
          const dash = u < 0.42 ? u / 0.42 : u < 0.72 ? 1 : 1 - (u - 0.72) / 0.28;
          this.bodyRoot.position.add(dir.clone().multiplyScalar(dash * 0.48));
          if (u < 0.45) {
            const w = u / 0.45;
            p.armR.rotation.x = -2.35 * w;
            p.armL.rotation.y = 0.55 * w;
          } else if (u < 0.72) {
            const s = (u - 0.45) / 0.27;
            p.armR.rotation.x = -2.35 + 3.15 * s;
            p.torso.rotation.x = 0.32 * s;
          } else {
            const r = (u - 0.72) / 0.28;
            p.armR.rotation.x = 0.8 * (1 - r);
            p.torso.rotation.x = 0.32 * (1 - r);
          }
        } else if (this.rigType === "sovereign") {
          // Sovereign rises imperially, flares monolith shards & cleaves with the golden greatsword!
          const lift = Math.sin(u * Math.PI);
          this.bodyRoot.position.y = lift * 0.68;
          p.armR.rotation.x = -2.15 * Math.sin(u * Math.PI * 0.85) + (u > 0.45 ? 1.8 * ((u - 0.45) / 0.55) : 0);
          p.armL.rotation.x = -1.85 * lift;
          p.monoliths.forEach(m => { m.position.z += lift * 0.95; });
        } else {
          // Cantor
          const lift = Math.sin(u * Math.PI);
          this.bodyRoot.position.y = lift * 0.56;
          p.handL.position.x = -0.70 - lift * 0.46;
          p.handR.position.x = 0.70 + lift * 0.46;
          p.handL.position.z = 0.28 + lift * 0.68;
          p.handR.position.z = 0.28 + lift * 0.68;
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
