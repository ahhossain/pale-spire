import * as THREE from "three";

// Studio-Grade 5-Enemy 3D Bestiary matching the Porcelain, Obsidian & Kintsugi Gold Concept Art:
//  1. hound     (Crag-Hound)        — Sleek faceted obsidian wolf with swept crystal mane, articulated hocks & glowing amber jaws
//  2. cantor    (Hollow Cantor)     — Floating tattered phantom shroud, drifting mist tail, pale reaching arms & curved porcelain mask
//  3. stalker   (Gilded Stalker)    — Athletic crouched assassin with curved hood, porcelain half-mask & beveled curved twin sickles
//  4. warden    (Monolith Warden)   — Towering curved-plate knight with nested dome pauldrons, beveled kite tower shield & crescent halberd
//  5. sovereign (The Pale Sovereign)— Levitating Summit Boss with pleated royal vestments, twin filigree halos & 4 beveled monoliths!

function shadowMesh(geo, mat) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// Sculpted ragged floating phantom cloak (organic multi-tendril hem — exact concept art wraith!)
function makeTatteredShroudGeo(radius = 0.56, height = 1.65) {
  const pts = [
    new THREE.Vector2(radius, -height * 0.52),
    new THREE.Vector2(radius * 0.86, -height * 0.15),
    new THREE.Vector2(radius * 0.62, height * 0.22),
    new THREE.Vector2(radius * 0.42, height * 0.45),
    new THREE.Vector2(radius * 0.26, height * 0.52)
  ];
  const geo = new THREE.LatheGeometry(pts, 28);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const r = Math.hypot(x, z);
    const drop = Math.max(0, (height * 0.45 - y) / height);
    if (r > 0.01) {
      const a = Math.atan2(z, x);
      const wave = Math.sin(a * 7) * 0.09 * drop + Math.cos(a * 11) * 0.04 * drop;
      const sc = (r + wave) / r;
      pos.setX(i, x * sc);
      pos.setZ(i, z * sc - drop * 0.18); // Gentle backward drift!
      if (drop > 0.65) {
        pos.setY(i, y + Math.sin(a * 6) * 0.24 * (drop - 0.65) * 2.8);
      }
    }
  }
  geo.computeVertexNormals();
  return geo;
}

// Smooth tapered oval porcelain mask
function makeOvalMaskGeo(sc = 1.0) {
  const geo = new THREE.SphereGeometry(0.23 * sc, 20, 16);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i) * 0.82, y = pos.getY(i) * 1.22, z = pos.getZ(i) * 0.65;
    if (y < 0) {
      const t = Math.min(1, -y / (0.28 * sc));
      x *= (1 - t * 0.32);
    }
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

// Beveled Kite Tower Shield (for Monolith Warden!)
function makeKiteShieldGeo() {
  const sh = new THREE.Shape();
  sh.moveTo(0, 0.88);
  sh.lineTo(0.46, 0.72);
  sh.lineTo(0.42, -0.18);
  sh.quadraticCurveTo(0.24, -0.68, 0, -0.92);
  sh.quadraticCurveTo(-0.24, -0.68, -0.42, -0.18);
  sh.lineTo(-0.46, 0.72);
  sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, {
    depth: 0.11,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.03,
    bevelSegments: 2
  });
  geo.translate(0, 0, -0.055);
  return geo;
}

// Beveled Curved Halberd Axe Head
function makeHalberdBladeGeo() {
  const sh = new THREE.Shape();
  sh.moveTo(0, 0.38);
  sh.quadraticCurveTo(0.48, 0.42, 0.56, 0.02);
  sh.quadraticCurveTo(0.48, -0.36, 0, -0.34);
  sh.lineTo(0.14, 0);
  sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, {
    depth: 0.036,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.015,
    bevelSegments: 2
  });
  geo.translate(0, 0, -0.018);
  return geo;
}

// Beveled Curved Sickle Blade (for Gilded Stalker!)
function makeSickleGeo() {
  const sh = new THREE.Shape();
  sh.moveTo(0, 0);
  sh.quadraticCurveTo(0.18, 0.34, 0.44, 0.54);
  sh.quadraticCurveTo(0.22, 0.52, 0.05, 0.32);
  sh.quadraticCurveTo(-0.04, 0.16, -0.06, 0);
  sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, {
    depth: 0.024,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.01,
    bevelSegments: 2
  });
  geo.translate(0, 0, -0.012);
  return geo;
}

// Beveled Sovereign Greatsword Blade
function makeGreatswordBladeGeo() {
  const sh = new THREE.Shape();
  sh.moveTo(-0.14, 0);
  sh.lineTo(-0.10, 1.95);
  sh.lineTo(0, 2.38);
  sh.lineTo(0.10, 1.95);
  sh.lineTo(0.14, 0);
  sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, {
    depth: 0.04,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.018,
    bevelSegments: 2
  });
  geo.translate(0, 0, -0.02);
  return geo;
}

function makeMistWispTex() {
  const size = 64;
  const c = document.createElement("canvas");
  c.width = size; c.height = size;
  const g = c.getContext("2d");
  const grd = g.createRadialGradient(32, 32, 3, 32, 32, 30);
  grd.addColorStop(0, "rgba(220, 232, 240, 0.45)");
  grd.addColorStop(0.55, "rgba(180, 198, 212, 0.16)");
  grd.addColorStop(1, "rgba(160, 180, 196, 0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(c);
}

const SHARED_SHROUD_GEO = makeTatteredShroudGeo(0.56, 1.68);
const SHARED_SOV_ROBE_GEO = makeTatteredShroudGeo(0.96, 2.35);
const SHARED_MASK_GEO = makeOvalMaskGeo(1.0);
const SHARED_BOSS_MASK_GEO = makeOvalMaskGeo(1.32);
const SHARED_SHIELD_GEO = makeKiteShieldGeo();
const SHARED_HALBERD_GEO = makeHalberdBladeGeo();
const SHARED_SICKLE_GEO = makeSickleGeo();
const SHARED_SWORD_GEO = makeGreatswordBladeGeo();
const SHARED_WISP_TEX = makeMistWispTex();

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
    blob.position.y = 0.015;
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
    // Concept-art Razor-Sharp Faceted Obsidian Panther/Wolf with Swept Crystal Mane & Articulated Hocks!
    const facMat = this.mats.obsidianFaceted || this.mats.obsidian;
    const torso = new THREE.Group();
    torso.position.set(0, 0.86, 0);
    this.bodyRoot.add(torso);

    // Faceted angular ribcage + lean waist + sculpted haunch
    const chest = shadowMesh(new THREE.IcosahedronGeometry(0.56, 1), facMat);
    chest.scale.set(0.88, 0.88, 1.28);
    chest.position.set(0, 0.08, 0.34);

    const waist = shadowMesh(new THREE.CylinderGeometry(0.28, 0.32, 0.62, 7), facMat);
    waist.rotation.x = Math.PI / 2 + 0.14;
    waist.position.set(0, 0.04, -0.14);

    const haunch = shadowMesh(new THREE.IcosahedronGeometry(0.44, 1), facMat);
    haunch.scale.set(0.84, 0.85, 1.18);
    haunch.position.set(0, 0.0, -0.56);
    torso.add(chest, waist, haunch);

    // Iconic Swept Angular Obsidian Crystal Mane bursting from the shoulders & spine (concept art!)
    const maneSpecs = [
      [0, 0.56, 0.56, 0.15, 0.78, -0.58, 0],
      [-0.24, 0.48, 0.50, 0.13, 0.68, -0.62, 0.34],
      [0.24, 0.48, 0.50, 0.13, 0.68, -0.62, -0.34],
      [-0.15, 0.54, 0.24, 0.14, 0.80, -0.68, 0.18],
      [0.15, 0.54, 0.24, 0.14, 0.80, -0.68, -0.18],
      [0, 0.44, -0.08, 0.12, 0.56, -0.75, 0],
      [0, 0.34, -0.38, 0.10, 0.42, -0.82, 0],
      [0, 0.24, -0.66, 0.085, 0.34, -0.86, 0]
    ];
    maneSpecs.forEach(([sx, sy, sz, sr, sh, rx, rz], i) => {
      const shard = shadowMesh(new THREE.ConeGeometry(sr, sh, 5), facMat);
      shard.scale.set(0.75, 1, 1.25);
      shard.position.set(sx, sy, sz);
      shard.rotation.set(rx, i * 0.2, rz);
      torso.add(shard);
      if (i < 5) {
        const vein = shadowMesh(new THREE.ConeGeometry(sr * 0.44, sh * 0.85, 4), this.mats.goldGlow);
        vein.position.set(sx, sy - 0.03, sz - 0.04);
        vein.rotation.copy(shard.rotation);
        torso.add(vein);
      }
    });

    // Articulated Faceted Predator Head + Glowing Amber Snarl
    const head = new THREE.Group();
    head.position.set(0, 0.16, 0.96);
    torso.add(head);

    const cranium = shadowMesh(new THREE.IcosahedronGeometry(0.32, 1), facMat);
    cranium.scale.set(0.84, 0.74, 1.32);
    const snout = shadowMesh(new THREE.ConeGeometry(0.22, 0.48, 5), facMat);
    snout.rotation.x = Math.PI / 2 + 0.12;
    snout.position.set(0, 0.01, 0.32);
    const browPlate = shadowMesh(new THREE.ConeGeometry(0.18, 0.36, 5), this.mats.porcelain);
    browPlate.rotation.x = Math.PI / 2 + 0.28;
    browPlate.scale.set(1.1, 1, 0.55);
    browPlate.position.set(0, 0.13, 0.22);
    head.add(cranium, snout, browPlate);

    const eyeMat = this.mats.makeCrystal("#ffbd42", 2.0);
    [-1, 1].forEach(side => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.046, 8, 6), eyeMat);
      eye.scale.set(0.8, 0.6, 1.4);
      eye.position.set(side * 0.16, 0.07, 0.28);
      const ear = shadowMesh(new THREE.ConeGeometry(0.085, 0.36, 4), facMat);
      ear.position.set(side * 0.20, 0.28, -0.06);
      ear.rotation.set(-0.68, 0, -side * 0.28);
      head.add(eye, ear);
    });

    const jaw = new THREE.Group();
    jaw.position.set(0, -0.08, 0.12);
    const jawMesh = shadowMesh(new THREE.ConeGeometry(0.16, 0.42, 5), facMat);
    jawMesh.rotation.x = Math.PI / 2;
    jawMesh.position.set(0, -0.04, 0.20);
    jaw.add(jawMesh);
    [-1, 1].forEach(side => {
      const fang = shadowMesh(new THREE.ConeGeometry(0.028, 0.14, 4), this.mats.goldGlow);
      fang.position.set(side * 0.09, 0.05, 0.30);
      jaw.add(fang);
    });
    head.add(jaw);

    // 4 Faceted Predatory Legs with Sculpted Shoulder Blades & Bent Hocks
    const legs = [];
    const buildQuadLeg = (lx, ly, lz, isFront) => {
      const lg = new THREE.Group();
      lg.position.set(lx, ly, lz);
      const shoulder = shadowMesh(new THREE.DodecahedronGeometry(isFront ? 0.18 : 0.17, 0), facMat);
      shoulder.scale.set(0.85, 1.15, 1.1);
      const upper = shadowMesh(new THREE.CylinderGeometry(isFront ? 0.13 : 0.14, 0.09, 0.42, 6), facMat);
      upper.position.set(0, -0.20, isFront ? -0.04 : 0.07);
      upper.rotation.x = isFront ? 0.30 : -0.44;
      const lower = shadowMesh(new THREE.CylinderGeometry(0.085, 0.065, 0.42, 6), facMat);
      lower.position.set(0, -0.52, isFront ? 0.04 : -0.04);
      lower.rotation.x = isFront ? -0.18 : 0.30;
      const paw = shadowMesh(new THREE.DodecahedronGeometry(0.10, 0), facMat);
      paw.scale.set(1.0, 0.55, 1.45);
      paw.position.set(0, -0.74, isFront ? 0.12 : 0.08);
      const claw = shadowMesh(new THREE.ConeGeometry(0.045, 0.16, 4), this.mats.gold);
      claw.rotation.x = Math.PI / 2;
      claw.position.set(0, -0.74, isFront ? 0.24 : 0.20);
      lg.add(shoulder, upper, lower, paw, claw);
      torso.add(lg);
      legs.push(lg);
    };
    buildQuadLeg(-0.37, -0.04, 0.42, true);
    buildQuadLeg(0.37, -0.04, 0.42, true);
    buildQuadLeg(-0.33, -0.06, -0.56, false);
    buildQuadLeg(0.33, -0.06, -0.56, false);

    // Curved Segmented Obsidian Tail
    const tail = new THREE.Group();
    tail.position.set(0, 0.06, -0.94);
    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0.14, -0.32),
      new THREE.Vector3(0, 0.34, -0.62)
    ]);
    const tMesh = shadowMesh(new THREE.TubeGeometry(tailCurve, 8, 0.065, 7, false), this.mats.obsidian);
    const tTip = shadowMesh(new THREE.ConeGeometry(0.07, 0.24, 5), this.mats.gold);
    tTip.position.set(0, 0.40, -0.72);
    tTip.rotation.x = -Math.PI * 0.35;
    tail.add(tMesh, tTip);
    torso.add(tail);

    this.parts = { torso, head, jaw, legs, tail, height: 1.92 };
  }

  _buildCantor() {
    // Concept-art Floating Phantom Wraith: Ragged layered cloak, wispy mist trail, curved hood & pale outstretched arms!
    const torso = new THREE.Group();
    torso.position.set(0, 1.40, 0);
    this.bodyRoot.add(torso);

    const shroud = shadowMesh(SHARED_SHROUD_GEO, this.mats.clothDark);
    torso.add(shroud);

    // Layered tattered shoulder shawl
    const shawl = shadowMesh(new THREE.ConeGeometry(0.52, 0.56, 16, 2, true), this.mats.obsidian);
    shawl.position.y = 0.44;
    const stole = shadowMesh(new THREE.TorusGeometry(0.32, 0.036, 8, 20), this.mats.gold);
    stole.rotation.x = Math.PI / 2 + 0.16;
    stole.position.y = 0.56;
    torso.add(shawl, stole);

    // Delicate floating golden choir ring behind the Cantor
    const backRing = shadowMesh(new THREE.TorusGeometry(0.62, 0.018, 8, 32), this.mats.goldGlow);
    backRing.position.set(0, 0.55, -0.28);
    torso.add(backRing);

    // Wispy ghost mist sprites trailing beneath the floating hem (exact concept art detail!)
    const wisps = [];
    for (let i = 0; i < 3; i++) {
      const w = new THREE.Sprite(new THREE.SpriteMaterial({
        map: SHARED_WISP_TEX, transparent: true, opacity: 0.46, depthWrite: false
      }));
      w.scale.set(1.25, 0.85, 1);
      w.position.set((i - 1) * 0.24, -0.95 - i * 0.12, -0.15);
      torso.add(w);
      wisps.push(w);
    }

    // Curved Sculpted Hood + Tilted Smooth Ceramic Porcelain Choir Mask
    const head = new THREE.Group();
    head.position.set(0, 0.82, 0.06);
    head.rotation.z = 0.08;
    torso.add(head);

    const hood = shadowMesh(new THREE.SphereGeometry(0.32, 16, 12), this.mats.clothDark);
    hood.scale.set(0.95, 1.15, 1.22);
    hood.position.set(0, 0.05, -0.06);
    head.add(hood);

    const mask = shadowMesh(SHARED_MASK_GEO, this.mats.porcelain);
    mask.position.set(0, -0.02, 0.15);
    head.add(mask);

    [[-0.075, 0.04], [0.075, 0.04], [0, 0.14]].forEach(([ex, ey]) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.034, 8, 6), this.mats.porcelainEye);
      eye.scale.set(0.9, 1.35, 0.55);
      eye.position.set(ex, ey, 0.285);
      head.add(eye);
    });

    // Articulated Pale Ghostly Reaching Arms with Tattered Sleeves & Long Fingers (concept art!)
    const handL = new THREE.Group(); handL.position.set(-0.42, 0.46, 0.08);
    const handR = new THREE.Group(); handR.position.set(0.42, 0.46, 0.08);
    const buildWraithArm = (side) => {
      const g = new THREE.Group();
      const sleeve = shadowMesh(new THREE.ConeGeometry(0.16, 0.48, 10, 1, true), this.mats.clothDark);
      sleeve.position.set(side * 0.14, -0.16, 0.10);
      sleeve.rotation.z = -side * 0.55;
      sleeve.rotation.x = -0.35;
      const forearm = shadowMesh(new THREE.CapsuleGeometry(0.048, 0.34, 6, 10), this.mats.paleSpirit);
      forearm.position.set(side * 0.28, -0.32, 0.24);
      forearm.rotation.z = -side * 0.42;
      forearm.rotation.x = -0.58;
      const palm = shadowMesh(new THREE.SphereGeometry(0.078, 10, 8), this.mats.paleSpirit);
      palm.scale.set(0.85, 1.15, 0.6);
      palm.position.set(side * 0.38, -0.44, 0.36);
      g.add(sleeve, forearm, palm);
      for (let f = -1; f <= 1; f++) {
        const finger = shadowMesh(new THREE.ConeGeometry(0.018, 0.20, 6), this.mats.paleSpirit);
        finger.position.set(side * 0.38 + f * 0.042, -0.56, 0.39);
        finger.rotation.x = Math.PI - 0.32;
        g.add(finger);
      }
      return g;
    };
    handL.add(buildWraithArm(-1));
    handR.add(buildWraithArm(1));
    torso.add(handL, handR);

    this.parts = { torso, head, handL, handR, backRing, wisps, height: 2.55 };
  }

  _buildStalker() {
    // Sleek Crouched Assassin with Curved Hood, Porcelain Half-Mask & Twin Beveled Curved Sickles!
    const pelvis = new THREE.Group();
    pelvis.position.set(0, 0.86, 0);
    this.bodyRoot.add(pelvis);

    const legL = new THREE.Group(); legL.position.set(-0.22, 0, -0.06);
    const legR = new THREE.Group(); legR.position.set(0.22, 0, 0.12);
    [legL, legR].forEach((lg, i) => {
      const th = shadowMesh(new THREE.CapsuleGeometry(0.088, 0.32, 6, 10), this.mats.darkArmor);
      th.position.set(0, -0.22, i === 0 ? -0.04 : 0.06);
      th.rotation.x = i === 0 ? 0.35 : -0.35;
      const sh = shadowMesh(new THREE.CapsuleGeometry(0.072, 0.34, 6, 10), this.mats.obsidian);
      sh.position.set(0, -0.56, i === 0 ? -0.10 : 0.02);
      sh.rotation.x = i === 0 ? -0.2 : 0.2;
      const boot = shadowMesh(new THREE.CapsuleGeometry(0.075, 0.14, 6, 8), this.mats.obsidian);
      boot.rotation.x = Math.PI / 2;
      boot.position.set(0, -0.80, 0.04);
      lg.add(th, sh, boot);
    });
    pelvis.add(legL, legR);

    const torso = new THREE.Group();
    torso.position.set(0, 0.06, 0.05);
    torso.rotation.x = 0.24;
    pelvis.add(torso);

    const chest = shadowMesh(new THREE.CylinderGeometry(0.30, 0.21, 0.68, 14), this.mats.obsidian);
    chest.scale.set(1.05, 1, 0.82);
    chest.position.y = 0.36;
    const scarfMat = this.mats.makeAccent("#a84248", 0.25);
    const scarf = shadowMesh(new THREE.TorusGeometry(0.27, 0.068, 10, 20), scarfMat);
    scarf.rotation.x = Math.PI / 2 - 0.2;
    scarf.position.y = 0.68;

    const tailScarfGeo = new THREE.PlaneGeometry(0.30, 0.98, 4, 8);
    const tsp = tailScarfGeo.attributes.position;
    for (let i = 0; i < tsp.count; i++) {
      const d = (0.49 - tsp.getY(i)) / 0.98;
      tsp.setZ(i, Math.sin(d * Math.PI) * -0.18);
    }
    tailScarfGeo.computeVertexNormals();
    const tailScarf = shadowMesh(tailScarfGeo, scarfMat);
    tailScarf.position.set(0, 0.28, -0.32);
    tailScarf.rotation.x = 0.36;
    torso.add(chest, scarf, tailScarf);

    const head = new THREE.Group();
    head.position.set(0, 0.80, 0.08);
    torso.add(head);
    const hood = shadowMesh(new THREE.SphereGeometry(0.26, 14, 12), this.mats.clothDark);
    hood.scale.set(0.95, 1.05, 1.22);
    const mask = shadowMesh(SHARED_MASK_GEO, this.mats.porcelain);
    mask.scale.set(0.92, 0.92, 0.95);
    mask.position.set(0, -0.02, 0.14);
    const eyeGlow = this.mats.makeCrystal("#ff6b72", 1.9);
    [-1, 1].forEach(side => {
      const slit = new THREE.Mesh(new THREE.CapsuleGeometry(0.015, 0.065, 4, 6), eyeGlow);
      slit.position.set(side * 0.072, 0.04, 0.265);
      slit.rotation.z = Math.PI / 2 + side * 0.25;
      head.add(slit);
    });
    head.add(hood, mask);

    const armL = new THREE.Group(); armL.position.set(-0.37, 0.60, 0.04);
    const armR = new THREE.Group(); armR.position.set(0.37, 0.60, 0.04);
    const makeSickleArm = (side) => {
      const u = shadowMesh(new THREE.CapsuleGeometry(0.078, 0.44, 6, 10), this.mats.darkArmor);
      u.position.y = -0.28;
      const hilt = shadowMesh(new THREE.CylinderGeometry(0.024, 0.028, 0.26, 10), this.mats.gold);
      hilt.position.set(0, -0.58, 0.10);
      hilt.rotation.x = Math.PI / 2;
      const blade = shadowMesh(SHARED_SICKLE_GEO, this.mats.obsidian);
      blade.position.set(0, -0.58, 0.20);
      blade.rotation.y = Math.PI / 2;
      blade.rotation.x = 0.22;
      const edge = shadowMesh(new THREE.TorusGeometry(0.28, 0.014, 6, 16, Math.PI * 0.65), this.mats.goldGlow);
      edge.position.set(0, -0.44, 0.44);
      edge.rotation.y = Math.PI / 2;
      const grp = side < 0 ? armL : armR;
      grp.add(u, hilt, blade, edge);
    };
    makeSickleArm(-1);
    makeSickleArm(1);
    torso.add(armL, armR);

    this.parts = { pelvis, torso, head, armL, armR, tailScarf, height: 2.28 };
  }

  _buildWarden() {
    // Towering Sculpted Cathedral Knight with Curved Cuirass, Nested Dome Pauldrons, Beveled Kite Shield & Crescent Halberd!
    const pelvis = new THREE.Group();
    pelvis.position.set(0, 1.06, 0);
    this.bodyRoot.add(pelvis);

    [-0.32, 0.32].forEach(lx => {
      const thigh = shadowMesh(new THREE.CapsuleGeometry(0.16, 0.42, 6, 12), this.mats.darkArmor);
      thigh.position.set(lx, -0.28, 0);
      const knee = shadowMesh(new THREE.SphereGeometry(0.16, 12, 10), this.mats.gold);
      knee.position.set(lx, -0.52, 0.10);
      const shin = shadowMesh(new THREE.CapsuleGeometry(0.145, 0.44, 6, 12), this.mats.obsidian);
      shin.position.set(lx, -0.76, 0);
      const boot = shadowMesh(new THREE.CapsuleGeometry(0.15, 0.24, 6, 10), this.mats.obsidian);
      boot.rotation.x = Math.PI / 2;
      boot.position.set(lx, -0.98, 0.10);
      pelvis.add(thigh, knee, shin, boot);
    });

    const tassets = shadowMesh(new THREE.CylinderGeometry(0.46, 0.60, 0.56, 16), this.mats.clothDark);
    tassets.position.y = -0.14;
    const belt = shadowMesh(new THREE.TorusGeometry(0.48, 0.068, 8, 22), this.mats.gold);
    belt.rotation.x = Math.PI / 2;
    belt.position.y = 0.08;
    pelvis.add(tassets, belt);

    const torso = new THREE.Group();
    torso.position.set(0, 0.14, 0);
    pelvis.add(torso);

    // Sculpted Curved Heavy Cuirass
    const chestPts = [
      new THREE.Vector2(0.42, 0),
      new THREE.Vector2(0.56, 0.45),
      new THREE.Vector2(0.60, 0.82),
      new THREE.Vector2(0.48, 1.0),
      new THREE.Vector2(0.28, 1.06)
    ];
    const chest = shadowMesh(new THREE.LatheGeometry(chestPts, 18), this.mats.obsidian);
    chest.scale.set(1.06, 1, 0.78);
    const gorget = shadowMesh(new THREE.TorusGeometry(0.38, 0.065, 8, 20), this.mats.gold);
    gorget.rotation.x = Math.PI / 2;
    gorget.position.y = 0.98;
    const crossV = shadowMesh(new THREE.CapsuleGeometry(0.036, 0.66, 6, 10), this.mats.goldGlow);
    crossV.position.set(0, 0.54, 0.47);
    torso.add(chest, gorget, crossV);

    // Domed Porcelain Great-Helm with Glowing Gold Visor Slit & Finial Crest
    const head = new THREE.Group();
    head.position.set(0, 1.24, 0.04);
    torso.add(head);
    const helm = shadowMesh(new THREE.CapsuleGeometry(0.26, 0.24, 8, 16), this.mats.porcelain);
    const browBand = shadowMesh(new THREE.TorusGeometry(0.265, 0.028, 8, 20), this.mats.gold);
    browBand.rotation.x = Math.PI / 2;
    browBand.position.y = 0.12;
    const crown = shadowMesh(new THREE.ConeGeometry(0.14, 0.34, 8), this.mats.gold);
    crown.position.y = 0.40;
    const visor = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.22, 4, 8), this.mats.goldGlow);
    visor.rotation.z = Math.PI / 2;
    visor.position.set(0, 0.02, 0.255);
    head.add(helm, browBand, crown, visor);

    const armL = new THREE.Group(); armL.position.set(-0.74, 0.86, 0);
    const armR = new THREE.Group(); armR.position.set(0.74, 0.86, 0);
    torso.add(armL, armR);

    const pDomeGeo = new THREE.SphereGeometry(0.38, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58);
    [-1, 1].forEach(side => {
      const a = side < 0 ? armL : armR;
      const p1 = shadowMesh(pDomeGeo, this.mats.obsidian);
      p1.scale.set(1.18, 1.0, 1.15);
      p1.rotation.z = -side * 0.35;
      const pTrim = shadowMesh(new THREE.TorusGeometry(0.40, 0.032, 8, 20), this.mats.gold);
      pTrim.rotation.x = Math.PI / 2;
      pTrim.rotation.y = side * 0.35;
      pTrim.position.y = -0.05;
      const limb = shadowMesh(new THREE.CapsuleGeometry(0.145, 0.62, 6, 12), this.mats.darkArmor);
      limb.position.y = -0.44;
      a.add(p1, pTrim, limb);
    });

    // Left Arm: Sculpted Beveled Kite Tower Shield with Porcelain Medallion & Raised Gold Cross!
    const shield = new THREE.Group();
    shield.position.set(-0.24, -0.58, 0.38);
    shield.rotation.y = -Math.PI / 2 + 0.16;
    const sBody = shadowMesh(SHARED_SHIELD_GEO, this.mats.obsidian);
    const sInlay = shadowMesh(SHARED_SHIELD_GEO, this.mats.porcelain);
    sInlay.scale.set(0.72, 0.72, 0.65);
    sInlay.position.z = 0.045;
    const sCrossV = shadowMesh(new THREE.CapsuleGeometry(0.032, 1.25, 4, 8), this.mats.goldGlow);
    sCrossV.position.z = 0.095;
    const sCrossH = shadowMesh(new THREE.CapsuleGeometry(0.028, 0.56, 4, 8), this.mats.gold);
    sCrossH.rotation.z = Math.PI / 2;
    sCrossH.position.set(0, 0.24, 0.095);
    shield.add(sBody, sInlay, sCrossV, sCrossH);
    armL.add(shield);

    // Right Arm: Sculpted Beveled Crescent Halberd!
    const halberd = new THREE.Group();
    halberd.position.set(0.06, -0.78, 0.14);
    halberd.rotation.x = Math.PI / 2 - 0.52;
    const shaft = shadowMesh(new THREE.CylinderGeometry(0.044, 0.052, 2.72, 12), this.mats.darkArmor);
    shaft.position.y = 0.65;
    const axe = shadowMesh(SHARED_HALBERD_GEO, this.mats.obsidian);
    axe.position.set(0, 1.88, 0.02);
    axe.rotation.y = Math.PI / 2;
    const spike = shadowMesh(new THREE.ConeGeometry(0.075, 0.54, 6), this.mats.gold);
    spike.position.y = 2.45;
    const collar = shadowMesh(new THREE.TorusGeometry(0.085, 0.024, 8, 16), this.mats.goldGlow);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 1.52;
    halberd.add(shaft, axe, spike, collar);
    armR.add(halberd);

    this.parts = { pelvis, torso, head, armL, armR, shield, height: 3.15 };
  }

  _buildSovereign() {
    // FLOOR 6 SUMMIT BOSS — THE PALE SOVEREIGN
    const torso = new THREE.Group();
    torso.position.set(0, 1.65, 0);
    this.bodyRoot.add(torso);

    const sigil = new THREE.Mesh(new THREE.RingGeometry(1.18, 1.32, 48), this.mats.goldGlow);
    sigil.rotation.x = -Math.PI / 2;
    sigil.position.y = 0.03;
    this.bodyRoot.add(sigil);

    // Pleated Royal Vestments + Sculpted Ceramic Breastplate + Molten Kintsugi Heart
    const robe = shadowMesh(SHARED_SOV_ROBE_GEO, this.mats.clothDark);
    robe.position.y = -0.35;
    const cuirass = shadowMesh(new THREE.CylinderGeometry(0.56, 0.36, 1.08, 18), this.mats.obsidian);
    cuirass.scale.set(1.08, 1, 0.82);
    cuirass.position.y = 0.44;
    const porcelainChest = shadowMesh(
      new THREE.SphereGeometry(0.48, 20, 14, -Math.PI * 0.4, Math.PI * 0.8, Math.PI * 0.2, Math.PI * 0.55),
      this.mats.porcelain
    );
    porcelainChest.rotation.y = Math.PI / 2;
    porcelainChest.position.set(0, 0.50, 0.08);
    const kintsugiHeart = shadowMesh(new THREE.OctahedronGeometry(0.18, 0), this.mats.goldGlow);
    kintsugiHeart.scale.set(0.85, 1.35, 0.6);
    kintsugiHeart.position.set(0, 0.54, 0.50);
    torso.add(robe, cuirass, porcelainChest, kintsugiHeart);

    // Regal Crowned Porcelain Visage
    const head = new THREE.Group();
    head.position.set(0, 1.26, 0.06);
    torso.add(head);
    const hood = shadowMesh(new THREE.SphereGeometry(0.36, 16, 12), this.mats.obsidian);
    hood.scale.set(0.95, 1.08, 1.18);
    const mask = shadowMesh(SHARED_BOSS_MASK_GEO, this.mats.porcelain);
    mask.position.set(0, -0.02, 0.18);
    head.add(hood, mask);

    for (let i = -2; i <= 2; i++) {
      const a = i * 0.42;
      const h = 0.58 - Math.abs(i) * 0.11;
      const sp = shadowMesh(new THREE.ConeGeometry(0.055, h, 6), i === 0 ? this.mats.goldGlow : this.mats.gold);
      sp.position.set(Math.sin(a) * 0.28, 0.34 + h / 2, 0.06 + Math.cos(a) * 0.26);
      sp.rotation.z = -a * 0.28;
      head.add(sp);
    }
    const eyeMat = this.mats.makeCrystal("#fff4c4", 2.2);
    [-1, 1].forEach(side => {
      const pit = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), this.mats.porcelainEye);
      pit.scale.set(0.9, 1.35, 0.55);
      pit.position.set(side * 0.105, 0.04, 0.36);
      const glow = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 6), eyeMat);
      glow.position.set(side * 0.105, 0.04, 0.39);
      head.add(pit, glow);
    });

    // Twin Counter-Rotating Golden Filigree Halos
    const haloOuter = new THREE.Group();
    haloOuter.position.set(0, 1.14, -0.34);
    const ring1 = shadowMesh(new THREE.TorusGeometry(1.22, 0.042, 10, 44), this.mats.goldGlow);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const ray = shadowMesh(new THREE.ConeGeometry(0.065, 0.38, 6), this.mats.gold);
      ray.position.set(Math.cos(a) * 1.40, Math.sin(a) * 1.40, 0);
      ray.rotation.z = a - Math.PI / 2;
      haloOuter.add(ray);
    }
    haloOuter.add(ring1);
    torso.add(haloOuter);

    const haloInner = new THREE.Group();
    haloInner.position.set(0, 1.14, -0.28);
    haloInner.add(shadowMesh(new THREE.TorusGeometry(0.86, 0.028, 8, 36, Math.PI * 1.65), this.mats.gold));
    torso.add(haloInner);

    const phase2Aura = new THREE.Mesh(
      new THREE.TorusGeometry(1.56, 0.052, 10, 44),
      this.mats.makeCrystal("#ff9e52", 2.2)
    );
    phase2Aura.position.set(0, 1.14, -0.36);
    phase2Aura.visible = false;
    torso.add(phase2Aura);

    // 4 Orbiting Sculpted Tapered Obsidian Obelisks
    const monoliths = [];
    for (let i = 0; i < 4; i++) {
      const mGrp = new THREE.Group();
      const slab = shadowMesh(new THREE.CylinderGeometry(0.12, 0.20, 0.96, 6), this.mats.obsidian);
      const tipT = shadowMesh(new THREE.ConeGeometry(0.12, 0.28, 6), this.mats.gold);
      tipT.position.y = 0.62;
      const tipB = shadowMesh(new THREE.ConeGeometry(0.20, 0.26, 6), this.mats.obsidian);
      tipB.rotation.x = Math.PI;
      tipB.position.y = -0.60;
      const band = shadowMesh(new THREE.TorusGeometry(0.18, 0.026, 6, 6), this.mats.goldGlow);
      band.rotation.x = Math.PI / 2 + 0.22;
      mGrp.add(slab, tipT, tipB, band);
      mGrp.userData.idx = i;
      torso.add(mGrp);
      monoliths.push(mGrp);
    }

    const armL = new THREE.Group(); armL.position.set(-0.92, 0.72, 0.18);
    const armR = new THREE.Group(); armR.position.set(0.88, 0.78, 0.06);
    torso.add(armL, armR);

    const pDome = new THREE.SphereGeometry(0.32, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58);
    [-1, 1].forEach(side => {
      const a = side < 0 ? armL : armR;
      const pld = shadowMesh(pDome, this.mats.porcelain);
      pld.scale.set(1.22, 0.95, 1.1);
      pld.rotation.z = -side * 0.35;
      const trim = shadowMesh(new THREE.TorusGeometry(0.33, 0.028, 8, 20), this.mats.gold);
      trim.rotation.x = Math.PI / 2;
      trim.rotation.y = side * 0.35;
      a.add(pld, trim);
    });

    const orbL = shadowMesh(new THREE.OctahedronGeometry(0.22, 0), this.mats.goldGlow);
    orbL.position.set(-0.12, -0.62, 0.36);
    armL.add(orbL);

    // Beveled Sovereign Kintsugi Greatsword!
    const sword = new THREE.Group();
    sword.position.set(0.08, -0.66, 0.20);
    sword.rotation.x = Math.PI / 2 - 0.55;
    const hilt = shadowMesh(new THREE.CylinderGeometry(0.042, 0.048, 0.66, 10), this.mats.gold);
    const guard = shadowMesh(new THREE.TorusGeometry(0.32, 0.042, 8, 16, Math.PI), this.mats.goldGlow);
    guard.position.y = 0.32;
    guard.rotation.z = Math.PI;
    const blade = shadowMesh(SHARED_SWORD_GEO, this.mats.obsidian);
    blade.position.y = 0.32;
    const spine = shadowMesh(new THREE.CapsuleGeometry(0.022, 1.85, 6, 8), this.mats.goldGlow);
    spine.position.y = 1.32;
    sword.add(hilt, guard, blade, spine);
    armR.add(sword);

    this.parts = { torso, head, armL, armR, haloOuter, haloInner, phase2Aura, monoliths, sigil, height: 3.78 };
  }

  _buildStatusOverlays() {
    const frostGroup = new THREE.Group();
    const frostMat = new THREE.MeshBasicMaterial({
      color: "#8ce0f0", transparent: true, opacity: 0.42, depthWrite: false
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
      new THREE.TorusGeometry(0.58 * sc, 0.032, 8, 28),
      this.mats.goldGlow
    );
    markRing.rotation.x = Math.PI / 2;
    markRing.position.y = (this.parts.height || 2.1) + 0.18;
    markRing.visible = false;
    this.root.add(markRing);

    const shieldMat = new THREE.MeshBasicMaterial({
      color: "#84c4e2", transparent: true, opacity: 0.17, side: THREE.DoubleSide, depthWrite: false
    });
    const shield = new THREE.Mesh(new THREE.SphereGeometry(1.18 * sc, 18, 12), shieldMat);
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
      p.torso.position.y = (this.broken ? 0.56 : 0.86) + pant * 0.032;
      p.jaw.rotation.x = this.broken ? 0.1 : 0.14 + Math.max(0, pant) * 0.18;
      p.tail.rotation.y = Math.sin(time * 3.8 + phase) * 0.26;
      p.head.rotation.x = this.broken ? 0.45 : 0;
      p.legs.forEach(lg => { lg.rotation.x = 0; });
    } else if (this.rigType === "cantor") {
      const hover = Math.sin(time * 2.1 + phase);
      p.torso.position.y = (this.broken ? 0.96 : 1.40) + hover * 0.14;
      p.torso.rotation.z = this.broken ? 0.22 : Math.sin(time * 1.3 + phase) * 0.05;
      p.backRing.rotation.z = time * 0.7;
      p.handL.rotation.x = Math.sin(time * 2.5 + phase) * 0.12;
      p.handR.rotation.x = Math.cos(time * 2.5 + phase) * 0.12;
      if (p.wisps) {
        p.wisps.forEach((w, idx) => {
          w.position.y = -0.92 - idx * 0.10 + Math.sin(time * 2.4 + idx) * 0.08;
        });
      }
    } else if (this.rigType === "stalker") {
      const bob = Math.sin(time * 3.6 + phase);
      p.pelvis.position.y = (this.broken ? 0.62 : 0.86) + bob * 0.042;
      p.torso.rotation.x = this.broken ? 0.52 : 0.24 + bob * 0.04;
      p.armL.rotation.set(-0.32 + bob * 0.08, 0, 0.24);
      p.armR.rotation.set(-0.32 - bob * 0.08, 0, -0.24);
      p.tailScarf.rotation.x = 0.36 + Math.sin(time * 4.2 + phase) * 0.12;
    } else if (this.rigType === "warden") {
      const breath = Math.sin(time * 1.9 + phase);
      p.pelvis.position.y = (this.broken ? 0.82 : 1.06) + breath * 0.024;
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
        const rad = this.phase2 ? 1.78 : 1.50;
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
          const dash = u < 0.32 ? u / 0.32 : u < 0.72 ? 1 : 1 - (u - 0.72) / 0.28;
          this.bodyRoot.position.add(dir.clone().multiplyScalar(dash * 0.66));
          this.bodyRoot.position.y = Math.sin(u * Math.PI) * 0.35;
          const sw = Math.sin(u * Math.PI * 2);
          p.armL.rotation.x = -1.6 + sw * 1.2;
          p.armR.rotation.x = -1.6 - sw * 1.2;
          p.torso.rotation.y = sw * 0.65;
        } else if (this.rigType === "warden") {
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
          const lift = Math.sin(u * Math.PI);
          this.bodyRoot.position.y = lift * 0.68;
          p.armR.rotation.x = -2.15 * Math.sin(u * Math.PI * 0.85) + (u > 0.45 ? 1.8 * ((u - 0.45) / 0.55) : 0);
          p.armL.rotation.x = -1.85 * lift;
          p.monoliths.forEach(m => { m.position.z += lift * 0.95; });
        } else {
          const lift = Math.sin(u * Math.PI);
          this.bodyRoot.position.y = lift * 0.52;
          p.handL.rotation.x = -1.1 * lift;
          p.handR.rotation.x = -1.1 * lift;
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
