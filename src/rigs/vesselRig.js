import * as THREE from "three";

// Studio-Grade Modular 3D Porcelain, Obsidian & Kintsugi Gold Vessel Rig
// Sculpted pleated LatheGeometry robes, smooth glazed porcelain masks, curved dome pauldrons,
// articulated CapsuleGeometry limbs, beveled ExtrudeGeometry weapons, and flowing capes!

function shadowMesh(geo, mat) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// Build a fluted/pleated flowing robe skirt geometry (real vertical fabric folds!)
function makePleatedSkirtGeo() {
  const pts = [
    new THREE.Vector2(0.56, -0.82),
    new THREE.Vector2(0.50, -0.54),
    new THREE.Vector2(0.41, -0.24),
    new THREE.Vector2(0.32, 0.02),
    new THREE.Vector2(0.28, 0.14)
  ];
  const geo = new THREE.LatheGeometry(pts, 28);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r > 0.01) {
      const ang = Math.atan2(z, x);
      const drop = Math.max(0, (0.14 - y) / 0.96); // 0 at waist, 1 at hem
      const pleat = Math.sin(ang * 9) * 0.045 * drop + Math.cos(ang * 5) * 0.022 * drop;
      const scale = (r + pleat) / r;
      pos.setX(i, x * scale);
      pos.setZ(i, z * scale);
      // Slight graceful slit opening in front center
      if (z > 0.25 && Math.abs(x) < 0.16 && drop > 0.45) {
        pos.setY(i, y + (drop - 0.45) * 0.26);
      }
    }
  }
  geo.computeVertexNormals();
  return geo;
}

// Sculpted anatomical cuirass / torso silhouette
function makeTorsoGeo() {
  const pts = [
    new THREE.Vector2(0.24, 0.0),
    new THREE.Vector2(0.27, 0.16),
    new THREE.Vector2(0.35, 0.44),
    new THREE.Vector2(0.38, 0.62),
    new THREE.Vector2(0.33, 0.74),
    new THREE.Vector2(0.18, 0.80)
  ];
  const geo = new THREE.LatheGeometry(pts, 20);
  geo.scale(1.06, 1.0, 0.82); // Natural oval chest proportion
  return geo;
}

// Sculpted hooded cowl profile (organic curved hood framing the porcelain mask — exact concept art silhouette!)
function makeSculptedHoodGeo() {
  const geo = new THREE.SphereGeometry(0.31, 18, 14);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    // Elongate gently back and slightly pointed at top rear
    if (z < 0) z *= 1.28;
    if (y > 0.12 && z < 0.05) {
      y += (-z) * 0.34;
      x *= 0.88;
    }
    if (y < -0.1) {
      x *= 1.15;
      z *= 1.12;
    }
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

// Smooth tapered oval ceramic porcelain mask (tapered cheekbones & chin, smooth dome brow!)
function makePorcelainMaskGeo() {
  const geo = new THREE.SphereGeometry(0.22, 22, 18);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    x *= 0.82;
    y *= 1.22;
    z *= 0.66;
    // Taper chin gently for graceful porcelain visage
    if (y < 0) {
      const chinT = Math.min(1, -y / 0.27);
      x *= (1 - chinT * 0.34);
      z *= (1 - chinT * 0.12);
    }
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

// Sculpted curved dome shoulder pauldron (layered spherical shell — NOT boxy!)
function makePauldronShellGeo() {
  return new THREE.SphereGeometry(0.25, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58);
}

// Beveled curved blade helper for Glaive / Daggers / Swords
function makeCurvedBladeGeo(length = 0.9, width = 0.14, curve = 0.12) {
  const sh = new THREE.Shape();
  sh.moveTo(0, 0);
  sh.quadraticCurveTo(width * 0.65, length * 0.38, curve, length);
  sh.quadraticCurveTo(-width * 0.35, length * 0.55, -width * 0.32, 0);
  sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, {
    depth: 0.028,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.012,
    bevelSegments: 2,
    curveSegments: 14
  });
  geo.translate(0, 0, -0.014);
  return geo;
}

// Beveled octagonal war-maul head (like concept art bruiser!)
function makeMaulHeadGeo() {
  const sh = new THREE.Shape();
  const r = 0.25;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const px = Math.cos(a) * r, py = Math.sin(a) * r;
    if (i === 0) sh.moveTo(px, py); else sh.lineTo(px, py);
  }
  sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, {
    depth: 0.58,
    bevelEnabled: true,
    bevelThickness: 0.065,
    bevelSize: 0.045,
    bevelSegments: 2
  });
  geo.translate(0, 0, -0.29);
  return geo;
}

const SHARED_SKIRT_GEO = makePleatedSkirtGeo();
const SHARED_TORSO_GEO = makeTorsoGeo();
const SHARED_HOOD_GEO = makeSculptedHoodGeo();
const SHARED_MASK_GEO = makePorcelainMaskGeo();
const SHARED_PAULDRON_GEO = makePauldronShellGeo();
const SHARED_MAUL_HEAD = makeMaulHeadGeo();
const SHARED_DAGGER_BLADE = makeCurvedBladeGeo(0.76, 0.11, 0.08);
const SHARED_GLAIVE_BLADE = makeCurvedBladeGeo(1.05, 0.18, 0.18);

export class VesselRig {
  constructor(mats) {
    this.mats = mats;
    this.root = new THREE.Group();
    this.bodyRoot = new THREE.Group();
    this.root.add(this.bodyRoot);

    const blob = new THREE.Mesh(new THREE.PlaneGeometry(2.15, 2.15), mats.shadowBlob);
    blob.rotation.x = -Math.PI / 2;
    blob.position.y = 0.015;
    this.root.add(blob);

    this.hitbox = new THREE.Mesh(
      new THREE.BoxGeometry(1.42, 2.48, 1.42),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    this.hitbox.position.set(0, 1.24, 0);
    this.hitbox.userData.unitRef = { type: "hero", idx: 0 };
    this.root.add(this.hitbox);

    this.basePos = new THREE.Vector3(0, 0, 0);
    this.anim = { state: "idle", t: 0, dur: 0.5, targetPos: new THREE.Vector3(), hitIndex: 0 };
    this.flashTimer = 0;
    this.flashColor = new THREE.Color("#ffffff");
    this.shieldBubble = null;
    this.parts = {};
    this.accentMat = mats.makeAccent("#c86058", 0.24);
    this.glowMat = mats.makeCrystal("#f5d27a", 1.7);
    this.orbitShards = [];
    this.censerPivot = null;
    this.flailPivot = null;
    this.haloRing = null;
  }

  tagUnitRef(ref) {
    this.hitbox.userData.unitRef = ref;
  }

  buildFromLoadout(loadout) {
    while (this.bodyRoot.children.length) this.bodyRoot.remove(this.bodyRoot.children[0]);
    this.orbitShards = [];
    this.censerPivot = null;
    this.flailPivot = null;
    this.haloRing = null;

    const { mask, weapon, cloak, armor, gauntlets } = loadout;
    const build = mask?.build || "tall";
    const accentHex = cloak?.accentColor || weapon?.accentHint || "#d4a656";
    this.accentMat = this.mats.makeAccent(accentHex, 0.22);
    this.glowMat = this.mats.makeCrystal(accentHex, 1.65);

    const bw = build === "heavy" ? 1.20 : build === "agile" ? 0.93 : 1.02;
    const bh = build === "heavy" ? 0.99 : build === "agile" ? 0.97 : 1.06;

    const pelvis = new THREE.Group();
    pelvis.position.set(0, 0.90 * bh, 0);
    this.bodyRoot.add(pelvis);

    // Smooth sculpted legs (Capsule thighs + shins + rounded knee cops + armored greave boots)
    const legL = new THREE.Group(); legL.position.set(-0.20 * bw, 0, 0);
    const legR = new THREE.Group(); legR.position.set(0.20 * bw, 0, 0);
    const thighGeo = new THREE.CapsuleGeometry(0.105 * bw, 0.30 * bh, 6, 12);
    const shinGeo = new THREE.CapsuleGeometry(0.088 * bw, 0.32 * bh, 6, 12);
    const kneeGeo = new THREE.SphereGeometry(0.105 * bw, 12, 10);
    const bootGeo = new THREE.CapsuleGeometry(0.095 * bw, 0.16, 6, 10);
    [legL, legR].forEach(lg => {
      const mThigh = shadowMesh(thighGeo, this.mats.darkArmor); mThigh.position.y = -0.22 * bh;
      const mKnee = shadowMesh(kneeGeo, this.mats.gold); mKnee.position.set(0, -0.40 * bh, 0.065 * bw); mKnee.scale.set(0.9, 1.05, 0.65);
      const mShin = shadowMesh(shinGeo, this.mats.darkArmor); mShin.position.y = -0.60 * bh;
      const mBoot = shadowMesh(bootGeo, this.mats.obsidian);
      mBoot.rotation.x = Math.PI / 2;
      mBoot.scale.set(1.08, 1.0, 0.72);
      mBoot.position.set(0, -0.82 * bh, 0.07);
      lg.add(mThigh, mKnee, mShin, mBoot);
    });
    pelvis.add(legL, legR);

    // Pleated Sculpted Ceremonial Robe Skirt + Fine Metallic Gold Hem Trim
    const skirt = shadowMesh(SHARED_SKIRT_GEO, this.mats.clothDark);
    skirt.scale.set(bw, bh, bw);
    pelvis.add(skirt);

    const skirtHem = shadowMesh(new THREE.TorusGeometry(0.555 * bw, 0.018, 8, 28), this.mats.gold);
    skirtHem.rotation.x = Math.PI / 2;
    skirtHem.position.y = -0.80 * bh;
    pelvis.add(skirtHem);

    // Sculpted Cinch Belt + Gold Medallion Buckle + Curved Flowing Front Tabard
    const belt = shadowMesh(new THREE.TorusGeometry(0.29 * bw, 0.052, 8, 20), this.mats.gold);
    belt.rotation.x = Math.PI / 2;
    belt.scale.set(1.06, 0.85, 1.0);
    belt.position.y = 0.05;
    pelvis.add(belt);

    const buckle = shadowMesh(new THREE.OctahedronGeometry(0.078, 0), this.glowMat);
    buckle.position.set(0, 0.05, 0.29 * bw);
    buckle.scale.set(1.05, 1.3, 0.45);
    pelvis.add(buckle);

    const sashGeo = new THREE.PlaneGeometry(0.22, 0.64 * bh, 4, 6);
    const sp = sashGeo.attributes.position;
    for (let i = 0; i < sp.count; i++) {
      const sy = sp.getY(i), sx = sp.getX(i);
      const d = (0.32 * bh - sy) / (0.64 * bh);
      sp.setX(i, sx * (0.8 + d * 0.45));
      sp.setZ(i, Math.sin(d * Math.PI * 0.8) * 0.09);
    }
    sashGeo.computeVertexNormals();
    const sash = shadowMesh(sashGeo, this.accentMat);
    sash.position.set(0, -0.30 * bh, 0.31 * bw);
    sash.rotation.x = -0.14;
    pelvis.add(sash);

    // Smooth Sculpted Torso Cuirass + Draped Collar Stole
    const torso = new THREE.Group();
    torso.position.set(0, 0.08, 0);
    pelvis.add(torso);

    const chest = shadowMesh(SHARED_TORSO_GEO, this.mats.darkArmor);
    chest.scale.set(bw, bh, bw);
    torso.add(chest);

    // Draped gold-trimmed stole / shawl around shoulders (matches concept art mage & lantern bearer!)
    const stole = shadowMesh(new THREE.TorusGeometry(0.32 * bw, 0.068, 10, 22), this.mats.clothDark);
    stole.rotation.x = Math.PI / 2 + 0.14;
    stole.scale.set(1.08, 0.88, 1.0);
    stole.position.y = 0.68 * bh;
    const gorgetGold = shadowMesh(new THREE.TorusGeometry(0.26 * bw, 0.022, 8, 20), this.mats.gold);
    gorgetGold.rotation.x = Math.PI / 2 + 0.1;
    gorgetGold.position.y = 0.72 * bh;
    torso.add(stole, gorgetGold);

    // Sculpted gold kintsugi sternum filigree
    const sternum = shadowMesh(new THREE.CapsuleGeometry(0.022, 0.44 * bh, 4, 8), this.mats.gold);
    sternum.position.set(0, 0.39 * bh, 0.305 * bw);
    const chestGem = shadowMesh(new THREE.OctahedronGeometry(0.064, 0), this.glowMat);
    chestGem.position.set(0, 0.51 * bh, 0.33 * bw);
    chestGem.scale.set(0.85, 1.35, 0.45);
    torso.add(sternum, chestGem);

    // Head + Sculpted Clearcoat Glazed Porcelain Mask (6 styles!)
    const head = new THREE.Group();
    head.position.set(0, 0.88 * bh, 0.02);
    torso.add(head);
    this._buildMask(head, mask?.maskStyle || "horned", bw);

    // Flowing Multi-Segment Sculpted Cloak (5 styles!)
    const cloakPivot = new THREE.Group();
    cloakPivot.position.set(0, 0.71 * bh, -0.21 * bw);
    torso.add(cloakPivot);
    this._buildCloak(cloakPivot, cloak?.cloakStyle || "heavy", bw, bh);

    // Smooth Articulated Arms (Upper Arm + Elbow + Flared Sleeve/Bracer + Sculpted Hand)
    const armL = new THREE.Group(); armL.position.set(-0.44 * bw, 0.65 * bh, 0);
    const armR = new THREE.Group(); armR.position.set(0.44 * bw, 0.65 * bh, 0);
    torso.add(armL, armR);

    const upperArmGeo = new THREE.CapsuleGeometry(0.095 * bw, 0.24 * bh, 6, 12);
    const foreArmGeo = new THREE.CylinderGeometry(0.088 * bw, 0.115 * bw, 0.32 * bh, 12);
    const capGeo = new THREE.SphereGeometry(0.155 * bw, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62);
    const cuffTrimGeo = new THREE.TorusGeometry(0.112 * bw, 0.018, 8, 16);
    [armL, armR].forEach((arm, idx) => {
      const side = idx === 0 ? -1 : 1;
      const uArm = shadowMesh(upperArmGeo, this.mats.darkArmor); uArm.position.y = -0.18 * bh;
      const fArm = shadowMesh(foreArmGeo, this.mats.clothDark); fArm.position.set(0, -0.46 * bh, 0.03);
      const cap = shadowMesh(capGeo, this.mats.obsidian);
      cap.position.set(side * 0.03, 0.02, 0);
      cap.rotation.z = -side * 0.35;
      const capRim = shadowMesh(new THREE.TorusGeometry(0.145 * bw, 0.016, 6, 16), this.mats.gold);
      capRim.rotation.x = Math.PI / 2;
      capRim.rotation.y = side * 0.35;
      capRim.position.set(side * 0.04, -0.02, 0);
      const cuffTrim = shadowMesh(cuffTrimGeo, this.mats.gold);
      cuffTrim.rotation.x = Math.PI / 2;
      cuffTrim.position.set(0, -0.60 * bh, 0.03);
      arm.add(uArm, fArm, cap, capRim, cuffTrim);
    });

    const handL = new THREE.Group(); handL.position.set(0, -0.66 * bh, 0.05);
    const handR = new THREE.Group(); handR.position.set(0, -0.66 * bh, 0.05);
    armL.add(handL); armR.add(handR);

    const fistGeo = new THREE.SphereGeometry(0.088, 10, 8);
    handL.add(shadowMesh(fistGeo, this.mats.obsidian));
    handR.add(shadowMesh(fistGeo, this.mats.obsidian));

    // Sculpted Beveled Weapon (6 styles!)
    const weaponTip = new THREE.Object3D();
    this._buildWeapon(handR, handL, torso, weapon?.weaponStyle || "maul", weaponTip);

    // Optional Climb Aspect 4: LAYERED CURVED DOME ARMOR PAULDRONS!
    if (armor) this._buildArmor(torso, armL, armR, armor.armorStyle, bw, bh);

    // Optional Climb Aspect 5: GLOWING SCULPTED GAUNTLETS!
    if (gauntlets) this._buildGauntlets(handL, handR, torso, gauntlets.gauntletStyle);

    // Translucent Protective Shield Dome
    const shieldMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color("#88cae6"),
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    this.shieldBubble = new THREE.Mesh(new THREE.SphereGeometry(1.24, 20, 14), shieldMat);
    this.shieldBubble.position.set(0, 1.18, 0);
    this.shieldBubble.visible = false;
    this.bodyRoot.add(this.shieldBubble);

    this.parts = { pelvis, torso, head, armL, armR, handL, handR, legL, legR, cloakPivot, weaponTip, bh, bw, weaponStyle: weapon?.weaponStyle || "maul" };
    this.tagUnitRef({ type: "hero", idx: 0 });
  }

  _buildMask(head, style, bw) {
    // Organic curved hood / inner skull cowl framing the smooth ceramic face
    const hood = shadowMesh(SHARED_HOOD_GEO, style === "horned" ? this.mats.obsidian : this.mats.clothDark);
    hood.position.set(0, 0.04, -0.04);
    head.add(hood);

    const hoodRim = shadowMesh(new THREE.TorusGeometry(0.245, 0.018, 8, 22), this.mats.gold);
    hoodRim.position.set(0, 0.01, 0.12);
    hoodRim.scale.set(0.88, 1.12, 1);
    head.add(hoodRim);

    if (style === "horned") {
      const face = shadowMesh(SHARED_MASK_GEO, this.mats.porcelain);
      face.scale.set(1.06, 0.98, 1.05);
      face.position.set(0, -0.01, 0.14);
      head.add(face);
      // Graceful curved sweeping gold-tipped horns (TubeGeometry curves!)
      [-1, 1].forEach(side => {
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 0.18, 0.14, 0.04),
          new THREE.Vector3(side * 0.34, 0.24, -0.02),
          new THREE.Vector3(side * 0.38, 0.44, 0.06),
          new THREE.Vector3(side * 0.28, 0.56, 0.14)
        ]);
        const horn = shadowMesh(new THREE.TubeGeometry(curve, 12, 0.042, 8, false), this.mats.obsidian);
        const tip = shadowMesh(new THREE.ConeGeometry(0.044, 0.18, 8), this.mats.gold);
        tip.position.set(side * 0.26, 0.60, 0.16);
        tip.rotation.z = side * 0.42;
        tip.rotation.x = 0.35;
        head.add(horn, tip);
      });
    } else if (style === "halo") {
      const face = shadowMesh(SHARED_MASK_GEO, this.mats.porcelain);
      face.position.set(0, -0.01, 0.14);
      head.add(face);
      // Concept-art luminous floating diamond crystal halo behind the hood!
      const haloGrp = new THREE.Group();
      haloGrp.position.set(0, 0.12, -0.18);
      const ring = shadowMesh(new THREE.TorusGeometry(0.48, 0.018, 8, 36, Math.PI * 1.45), this.mats.gold);
      ring.rotation.z = -Math.PI * 0.22;
      haloGrp.add(ring);
      for (let i = 0; i < 5; i++) {
        const a = (i - 2) * 0.52 + Math.PI / 2;
        const shard = shadowMesh(new THREE.OctahedronGeometry(i === 2 ? 0.095 : 0.072, 0), this.mats.goldGlow);
        shard.scale.set(0.62, 1.55, 0.45);
        shard.position.set(Math.cos(a) * 0.58, Math.sin(a) * 0.58, 0);
        shard.rotation.z = a - Math.PI / 2;
        haloGrp.add(shard);
      }
      head.add(haloGrp);
      this.haloRing = haloGrp;
    } else if (style === "weeping") {
      const face = shadowMesh(SHARED_MASK_GEO, this.mats.porcelain);
      face.position.set(0, -0.01, 0.14);
      head.add(face);
      [-1, 1].forEach(side => {
        const tear = shadowMesh(new THREE.CapsuleGeometry(0.011, 0.15, 4, 8), this.mats.goldGlow);
        tear.position.set(side * 0.068, -0.08, 0.265);
        head.add(tear);
      });
    } else if (style === "crowned") {
      const face = shadowMesh(SHARED_MASK_GEO, this.mats.porcelain);
      face.position.set(0, -0.01, 0.14);
      head.add(face);
      const band = shadowMesh(new THREE.TorusGeometry(0.22, 0.032, 8, 20), this.mats.gold);
      band.rotation.x = Math.PI / 2;
      band.position.set(0, 0.24, 0.04);
      head.add(band);
      for (let i = -2; i <= 2; i++) {
        const ang = i * 0.44;
        const h = 0.30 - Math.abs(i) * 0.055;
        const spire = shadowMesh(new THREE.ConeGeometry(0.036, h, 6), i === 0 ? this.mats.goldGlow : this.mats.gold);
        spire.position.set(Math.sin(ang) * 0.22, 0.26 + h / 2, 0.04 + Math.cos(ang) * 0.21);
        spire.rotation.z = -ang * 0.28;
        head.add(spire);
      }
      const gem = shadowMesh(new THREE.OctahedronGeometry(0.046, 0), this.glowMat);
      gem.position.set(0, 0.14, 0.275);
      head.add(gem);
    } else if (style === "split") {
      const leftHalf = shadowMesh(new THREE.SphereGeometry(0.215, 18, 14, 0, Math.PI), this.mats.porcelain);
      leftHalf.scale.set(0.84, 1.18, 0.68);
      leftHalf.rotation.y = Math.PI / 2;
      leftHalf.position.set(0, -0.01, 0.14);
      const rightHalf = shadowMesh(new THREE.SphereGeometry(0.215, 18, 14, Math.PI, Math.PI), this.mats.obsidian);
      rightHalf.scale.set(0.84, 1.18, 0.68);
      rightHalf.rotation.y = Math.PI / 2;
      rightHalf.position.set(0, -0.01, 0.14);
      const seam = shadowMesh(new THREE.CapsuleGeometry(0.014, 0.42, 4, 8), this.mats.goldGlow);
      seam.position.set(0, 0, 0.268);
      seam.rotation.z = 0.05;
      head.add(leftHalf, rightHalf, seam);
    } else {
      // Sculpted Porcelain Raven Beak-Mask
      const face = shadowMesh(SHARED_MASK_GEO, this.mats.porcelain);
      face.position.set(0, -0.01, 0.14);
      head.add(face);
      const beakCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.02, 0.24),
        new THREE.Vector3(0, -0.04, 0.40),
        new THREE.Vector3(0, -0.14, 0.50)
      ]);
      const beak = shadowMesh(new THREE.TubeGeometry(beakCurve, 10, 0.058, 8, false), this.mats.porcelain);
      const beakTip = shadowMesh(new THREE.ConeGeometry(0.058, 0.14, 8), this.mats.gold);
      beakTip.position.set(0, -0.18, 0.53);
      beakTip.rotation.x = Math.PI * 0.62;
      head.add(beak, beakTip);
    }

    // Recessed vertical almond eye hollows (signature Porcelain Mask look from concept art!)
    [-1, 1].forEach(side => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.034, 10, 8), this.mats.porcelainEye);
      eye.scale.set(0.95, 1.38, 0.55);
      eye.rotation.z = side * 0.14;
      eye.position.set(side * 0.068, 0.03, 0.265);
      head.add(eye);
      if (style === "halo" || style === "beak" || style === "crowned" || (style === "split" && side > 0)) {
        const spark = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), this.glowMat);
        spark.position.set(side * 0.068, 0.03, 0.282);
        head.add(spark);
      }
    });
  }

  _buildCloak(pivot, style, bw, bh) {
    // High-resolution billowing draped cape with organic cloth pleats & flared lower hem
    const capeW = style === "heavy" ? 0.96 * bw : 0.82 * bw;
    const capeH = style === "tattered" ? 1.44 * bh : 1.54 * bh;
    const cape = shadowMesh(new THREE.PlaneGeometry(capeW, capeH, 12, 10), this.mats.clothDark);
    const pos = cape.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i);
      const normY = (capeH / 2 - y) / capeH;
      const pleat = Math.sin(x * 13) * 0.055 * normY;
      pos.setX(i, x * (0.70 + normY * 0.62));
      let zOff = -normY * 0.36 - Math.abs(x) * 0.18 + pleat;
      if (style === "tattered" && normY > 0.72) {
        pos.setY(i, y + Math.sin(x * 16) * 0.15 * (normY - 0.72) * 3.5);
      }
      pos.setZ(i, zOff);
    }
    cape.geometry.computeVertexNormals();
    cape.position.y = -capeH / 2;
    pivot.add(cape);

    // Sculpted Draped Collar & Gold Filigree Edging
    const collar = shadowMesh(
      new THREE.TorusGeometry(0.35 * bw, style === "collared" ? 0.08 : 0.055, 10, 22, Math.PI * 1.35),
      this.accentMat
    );
    collar.rotation.x = Math.PI / 2 - 0.28;
    collar.rotation.z = -Math.PI * 0.17;
    collar.position.set(0, 0.04, 0.16);
    pivot.add(collar);

    const hemTrim = shadowMesh(new THREE.TorusGeometry(capeW * 0.56, 0.022, 6, 18, Math.PI * 0.72), this.accentMat);
    hemTrim.rotation.x = Math.PI / 2;
    hemTrim.rotation.z = -Math.PI * 0.86;
    hemTrim.position.set(0, -capeH + 0.06, -0.08);
    pivot.add(hemTrim);

    if (style === "censer") {
      // Concept-art Swinging Ornate Gold Lantern on a Chain!
      const arm = shadowMesh(new THREE.CapsuleGeometry(0.018, 0.56, 4, 8), this.mats.gold);
      arm.position.set(-0.48 * bw, 0.24, 0.18);
      arm.rotation.z = 0.55;
      pivot.add(arm);

      this.censerPivot = new THREE.Group();
      this.censerPivot.position.set(-0.66 * bw, 0.46, 0.18);
      pivot.add(this.censerPivot);

      for (let c = 0; c < 4; c++) {
        const link = shadowMesh(new THREE.TorusGeometry(0.028, 0.008, 6, 10), this.mats.gold);
        link.position.y = -0.08 - c * 0.11;
        link.rotation.y = (c % 2) * Math.PI / 2;
        this.censerPivot.add(link);
      }
      const lanternCore = shadowMesh(new THREE.OctahedronGeometry(0.12, 1), this.mats.goldGlow);
      lanternCore.scale.set(0.85, 1.25, 0.85);
      lanternCore.position.y = -0.58;
      const capTop = shadowMesh(new THREE.ConeGeometry(0.15, 0.14, 6), this.mats.gold);
      capTop.position.y = -0.44;
      const capBot = shadowMesh(new THREE.ConeGeometry(0.13, 0.12, 6), this.mats.gold);
      capBot.rotation.x = Math.PI;
      capBot.position.y = -0.72;
      const cageRing = shadowMesh(new THREE.TorusGeometry(0.155, 0.015, 6, 16), this.mats.gold);
      cageRing.rotation.x = Math.PI / 2;
      cageRing.position.y = -0.58;
      this.censerPivot.add(lanternCore, capTop, capBot, cageRing);
    }

    if (style === "collared") {
      [-1, 1].forEach(side => {
        const fin = shadowMesh(new THREE.ConeGeometry(0.085, 0.50, 6), this.accentMat);
        fin.scale.set(0.5, 1, 1.3);
        fin.position.set(side * 0.34 * bw, 0.22, 0.04);
        fin.rotation.z = -side * 0.36;
        fin.rotation.x = -0.22;
        pivot.add(fin);
      });
    }

    if (style === "mantle_wings") {
      [-1, 1].forEach(side => {
        for (let r = 0; r < 3; r++) {
          const curve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(side * 0.25 * bw, 0.04 - r * 0.08, -0.05),
            new THREE.Vector3(side * (0.58 + r * 0.14) * bw, 0.26 - r * 0.14, -0.18),
            new THREE.Vector3(side * (0.88 + r * 0.12) * bw, 0.44 - r * 0.22, -0.28)
          ]);
          const rib = shadowMesh(new THREE.TubeGeometry(curve, 10, 0.022 - r * 0.003, 6, false), r === 0 ? this.mats.goldGlow : this.accentMat);
          pivot.add(rib);
        }
      });
    }
  }

  _buildWeapon(handR, handL, torso, style, weaponTip) {
    if (style === "maul") {
      // Concept-art Beveled Octagonal Basalt & Gold War-Maul
      const g = new THREE.Group();
      g.rotation.x = Math.PI / 2 - 0.35;
      const shaft = shadowMesh(new THREE.CylinderGeometry(0.040, 0.046, 2.05, 12), this.mats.darkArmor);
      shaft.position.y = 0.45;
      const pommel = shadowMesh(new THREE.ConeGeometry(0.072, 0.20, 8), this.mats.gold);
      pommel.rotation.x = Math.PI;
      pommel.position.y = -0.64;
      const head = shadowMesh(SHARED_MAUL_HEAD, this.mats.obsidian);
      head.position.y = 1.46;
      const bandL = shadowMesh(new THREE.TorusGeometry(0.265, 0.025, 8, 8), this.mats.gold);
      bandL.position.set(0, 1.46, 0.18);
      bandL.rotation.z = Math.PI / 8;
      const bandR = bandL.clone();
      bandR.position.z = -0.18;
      const centerRing = shadowMesh(new THREE.TorusGeometry(0.275, 0.024, 8, 8), this.mats.goldGlow);
      centerRing.position.set(0, 1.46, 0);
      centerRing.rotation.z = Math.PI / 8;
      g.add(shaft, pommel, head, bandL, bandR, centerRing);
      weaponTip.position.set(0, 1.52, 0);
      g.add(weaponTip);
      handR.add(g);
    } else if (style === "daggers") {
      const poisonMat = this.mats.makeCrystal("#64d69e", 1.55);
      const makeDagger = (flip) => {
        const d = new THREE.Group();
        d.rotation.x = Math.PI / 2 - 0.15;
        const hilt = shadowMesh(new THREE.CylinderGeometry(0.026, 0.030, 0.26, 10), this.mats.gold);
        const guard = shadowMesh(new THREE.TorusGeometry(0.09, 0.018, 6, 12, Math.PI), this.mats.gold);
        guard.position.y = 0.13;
        guard.rotation.z = Math.PI;
        const blade = shadowMesh(SHARED_DAGGER_BLADE, this.mats.obsidian);
        blade.position.y = 0.12;
        blade.scale.x = flip;
        const edge = shadowMesh(new THREE.CapsuleGeometry(0.012, 0.56, 4, 6), poisonMat);
        edge.position.set(flip * 0.04, 0.45, 0);
        d.add(hilt, guard, blade, edge);
        return d;
      };
      const dR = makeDagger(1);
      weaponTip.position.set(0, 0.90, 0);
      dR.add(weaponTip);
      handR.add(dR);
      handL.add(makeDagger(-1));
    } else if (style === "rod") {
      const arcMat = this.mats.makeCrystal("#8ae8ff", 1.75);
      const g = new THREE.Group();
      g.rotation.x = Math.PI / 2 - 0.72;
      const shaft = shadowMesh(new THREE.CylinderGeometry(0.032, 0.040, 1.92, 12), this.mats.obsidian);
      shaft.position.y = 0.36;
      g.add(shaft);
      for (let i = 0; i < 3; i++) {
        const coil = shadowMesh(new THREE.TorusGeometry(0.095 + i * 0.025, 0.018, 8, 20), this.mats.gold);
        coil.rotation.x = Math.PI / 2;
        coil.position.y = 0.92 + i * 0.19;
        g.add(coil);
      }
      const orb = shadowMesh(new THREE.OctahedronGeometry(0.165, 0), arcMat);
      orb.scale.set(0.75, 1.4, 0.75);
      orb.position.y = 1.50;
      g.add(orb);
      weaponTip.position.set(0, 1.50, 0);
      g.add(weaponTip);
      handR.add(g);
      this._addOrbitingShards(torso, arcMat, 5);
    } else if (style === "glaive") {
      const g = new THREE.Group();
      g.rotation.x = Math.PI / 2 - 0.52;
      const shaft = shadowMesh(new THREE.CylinderGeometry(0.030, 0.035, 2.22, 12), this.mats.darkArmor);
      shaft.position.y = 0.42;
      const collar = shadowMesh(new THREE.TorusGeometry(0.068, 0.022, 8, 16), this.mats.gold);
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 1.46;
      const blade = shadowMesh(SHARED_GLAIVE_BLADE, this.mats.obsidian);
      blade.position.y = 1.46;
      blade.rotation.y = Math.PI / 2;
      const goldSpine = shadowMesh(new THREE.CapsuleGeometry(0.015, 0.78, 4, 8), this.mats.goldGlow);
      goldSpine.position.set(0, 1.90, -0.02);
      const pommel = shadowMesh(new THREE.ConeGeometry(0.052, 0.24, 8), this.mats.gold);
      pommel.rotation.x = Math.PI;
      pommel.position.y = -0.74;
      g.add(shaft, collar, blade, goldSpine, pommel);
      weaponTip.position.set(0, 2.45, 0.12);
      g.add(weaponTip);
      handR.add(g);
    } else if (style === "flail") {
      const g = new THREE.Group();
      g.rotation.x = Math.PI / 2 - 0.56;
      const shaft = shadowMesh(new THREE.CylinderGeometry(0.032, 0.038, 1.28, 12), this.mats.gold);
      shaft.position.y = 0.36;
      const topRing = shadowMesh(new THREE.TorusGeometry(0.088, 0.02, 8, 16), this.mats.gold);
      topRing.position.y = 1.04;
      g.add(shaft, topRing);

      this.flailPivot = new THREE.Group();
      this.flailPivot.position.set(0, 1.04, 0);
      g.add(this.flailPivot);

      for (let c = 0; c < 4; c++) {
        const link = shadowMesh(new THREE.TorusGeometry(0.030, 0.009, 6, 10), this.mats.gold);
        link.position.y = 0.08 + c * 0.11;
        link.rotation.y = (c % 2) * Math.PI / 2;
        this.flailPivot.add(link);
      }
      const orb = shadowMesh(new THREE.SphereGeometry(0.19, 16, 12), this.mats.porcelain);
      orb.position.y = 0.62;
      const band1 = shadowMesh(new THREE.TorusGeometry(0.20, 0.024, 8, 18), this.mats.goldGlow);
      band1.position.y = 0.62;
      const band2 = band1.clone();
      band2.rotation.y = Math.PI / 2;
      this.flailPivot.add(orb, band1, band2);
      weaponTip.position.set(0, 0.62, 0);
      this.flailPivot.add(weaponTip);
      handR.add(g);
    } else {
      const emberMat = this.mats.makeCrystal("#ff9b4e", 1.75);
      const g = new THREE.Group();
      g.rotation.x = Math.PI / 2 - 0.7;
      const shaft = shadowMesh(new THREE.CylinderGeometry(0.034, 0.042, 1.96, 12), this.mats.darkArmor);
      shaft.position.y = 0.36;
      const cradle = shadowMesh(new THREE.TorusGeometry(0.21, 0.028, 8, 22, Math.PI * 1.45), this.mats.gold);
      cradle.position.y = 1.42;
      cradle.rotation.z = -Math.PI * 0.72;
      const core = shadowMesh(new THREE.OctahedronGeometry(0.145, 0), emberMat);
      core.scale.set(0.8, 1.35, 0.8);
      core.position.y = 1.45;
      g.add(shaft, cradle, core);
      weaponTip.position.set(0, 1.45, 0);
      g.add(weaponTip);
      handR.add(g);
      this._addOrbitingShards(torso, emberMat, 5);
    }
  }

  _addOrbitingShards(torso, crystalMat, count) {
    // Concept-art radiant floating diamond crystals arrayed gracefully in a semi-halo behind the hero!
    for (let i = 0; i < count; i++) {
      const shard = shadowMesh(new THREE.OctahedronGeometry(0.105, 0), crystalMat);
      shard.scale.set(0.55, 1.75, 0.42);
      const angle = (i / (count - 1) - 0.5) * 2.25;
      shard.userData.baseAngle = angle;
      shard.userData.idx = i;
      shard.position.set(Math.sin(angle) * 0.84, 0.90 + Math.cos(angle) * 0.46, -0.34);
      torso.add(shard);
      this.orbitShards.push(shard);
    }
  }

  _buildArmor(torso, armL, armR, style, bw, bh) {
    // Sculpted Nested Curved Dome Pauldrons (concept-art bruiser armor!) + Sculpted Breastplate
    const mat = style === "ember_collar" ? this.mats.obsidian : this.mats.darkArmor;
    const trimMat = style === "spiked_jade" ? this.mats.makeCrystal("#62d49a", 1.4) : this.mats.gold;
    [-1, 1].forEach(side => {
      const parent = side < 0 ? armL : armR;
      // Upper dome pauldron
      const p1 = shadowMesh(SHARED_PAULDRON_GEO, mat);
      p1.scale.set(1.22 * bw, 1.05, 1.18);
      p1.position.set(side * 0.08, 0.06, 0);
      p1.rotation.z = -side * 0.35;
      const r1 = shadowMesh(new THREE.TorusGeometry(0.27 * bw, 0.022, 8, 20), trimMat);
      r1.rotation.x = Math.PI / 2;
      r1.rotation.y = side * 0.35;
      r1.position.set(side * 0.09, 0.01, 0);
      // Lower layered lamination lames
      const p2 = shadowMesh(SHARED_PAULDRON_GEO, style === "porcelain_aegis" ? this.mats.porcelain : mat);
      p2.scale.set(1.06 * bw, 0.85, 1.04);
      p2.position.set(side * 0.12, -0.06, 0);
      p2.rotation.z = -side * 0.52;
      parent.add(p1, r1, p2);

      if (style === "spiked_jade" || style === "basalt_heavy") {
        const crest = shadowMesh(new THREE.ConeGeometry(0.058, 0.32, 6), trimMat);
        crest.position.set(side * 0.24, 0.22, 0);
        crest.rotation.z = -side * 0.55;
        parent.add(crest);
      }
    });

    // Curved sculpted pectoral cuirass plate
    const plate = shadowMesh(new THREE.SphereGeometry(0.38 * bw, 18, 12, -Math.PI * 0.42, Math.PI * 0.84, Math.PI * 0.25, Math.PI * 0.5), style === "porcelain_aegis" ? this.mats.porcelain : this.mats.obsidian);
    plate.rotation.y = Math.PI / 2;
    plate.scale.set(0.95, 1.15 * bh, 1.05);
    plate.position.set(0, 0.44 * bh, 0.05);
    torso.add(plate);
  }

  _buildGauntlets(handL, handR, torso, style) {
    const glow = style === "tempest_rings" ? this.mats.makeCrystal("#82e4ff", 1.8)
      : style === "orbit_bracers" ? this.mats.makeCrystal("#fff2d4", 1.7)
      : style === "venom_claws" ? this.mats.makeCrystal("#64d69e", 1.7)
      : this.mats.goldGlow;
    [handL, handR].forEach(hand => {
      const cuff = shadowMesh(new THREE.CylinderGeometry(0.122, 0.102, 0.28, 12), this.mats.gold);
      cuff.position.y = 0.12;
      const ring = shadowMesh(new THREE.TorusGeometry(0.155, 0.022, 8, 20), glow);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.16;
      hand.add(cuff, ring);
    });
    if (this.orbitShards.length === 0) {
      this._addOrbitingShards(torso, glow, 3);
    }
  }

  playAnim(state, dur = 0.55, targetPos = null, hitIndex = 0) {
    this.anim.state = state;
    this.anim.t = 0;
    this.anim.dur = dur;
    this.anim.hitIndex = hitIndex;
    if (targetPos) this.anim.targetPos.copy(targetPos);
  }

  triggerFlash(hex = "#ffffff", dur = 0.16) {
    this.flashTimer = dur;
    this.flashColor.set(hex);
  }

  setShieldVisible(hasShield) {
    if (this.shieldBubble) this.shieldBubble.visible = !!hasShield;
  }

  getWeaponTipWorldPos() {
    const v = new THREE.Vector3();
    if (this.parts.weaponTip) this.parts.weaponTip.getWorldPosition(v);
    else this.root.getWorldPosition(v).add(new THREE.Vector3(0, 1.3, 0));
    return v;
  }

  getCenterWorldPos() {
    return this.root.position.clone().add(new THREE.Vector3(0, 1.15, 0));
  }

  getHeadWorldPos() {
    return this.root.position.clone().add(new THREE.Vector3(0, 2.34, 0));
  }

  update(dt, time, isForgePreview = false) {
    const p = this.parts;
    if (!p.torso) return;

    const breath = Math.sin(time * 2.4);
    p.torso.position.y = 0.08 + breath * 0.024;
    p.head.rotation.y = Math.sin(time * 1.1) * 0.08;
    p.cloakPivot.rotation.x = 0.14 + Math.sin(time * 2.2) * 0.07;

    if (this.censerPivot) {
      this.censerPivot.rotation.z = Math.sin(time * 2.5) * 0.20;
      this.censerPivot.rotation.x = Math.cos(time * 1.8) * 0.11;
    }
    if (this.flailPivot) {
      const sway = this.anim.state === "melee" || this.anim.state === "slam" ? 0.65 : 0.22;
      this.flailPivot.rotation.z = Math.sin(time * 3.8) * sway;
      this.flailPivot.rotation.x = Math.cos(time * 2.9) * sway * 0.6;
    }
    if (this.haloRing) {
      this.haloRing.rotation.z = Math.sin(time * 0.85) * 0.10;
    }

    this.orbitShards.forEach((sh, i) => {
      const a = sh.userData.baseAngle + Math.sin(time * 1.4 + i) * 0.10;
      sh.position.set(
        Math.sin(a) * 0.84,
        0.90 + Math.cos(a) * 0.46 + Math.sin(time * 3.0 + i * 1.3) * 0.07,
        -0.34
      );
      sh.rotation.y = time * 1.6 + i;
      sh.rotation.z = Math.sin(time * 1.9 + i) * 0.18;
    });

    if (this.shieldBubble && this.shieldBubble.visible) {
      this.shieldBubble.rotation.y = time * 0.45;
      this.shieldBubble.scale.setScalar(1 + Math.sin(time * 3.5) * 0.025);
    }

    if (isForgePreview) {
      this.root.position.copy(this.basePos);
      this.bodyRoot.position.set(0, 0, 0);
      this.bodyRoot.rotation.y = Math.sin(time * 0.55) * 0.44 + 0.34;
      p.armR.rotation.set(-0.22 + breath * 0.05, 0, -0.14);
      p.armL.rotation.set(-0.12 - breath * 0.04, 0, 0.14);
      return;
    }

    this.bodyRoot.rotation.set(0, 0, 0);
    this.bodyRoot.position.set(0, 0, 0);
    p.armR.rotation.set(-0.24 + breath * 0.05, 0, -0.15);
    p.armL.rotation.set(-0.18 - breath * 0.05, 0, 0.16);
    p.torso.rotation.set(0, 0, 0);
    p.legL.rotation.set(0, 0, 0);
    p.legR.rotation.set(0, 0, 0);

    if (this.anim.state !== "idle") {
      this.anim.t += dt;
      const u = Math.min(1, this.anim.t / this.anim.dur);
      const dir = this.anim.targetPos.clone().sub(this.basePos);
      dir.y = 0;

      if (this.anim.state === "melee") {
        const dash = u < 0.35 ? u / 0.35 : u < 0.7 ? 1 : 1 - (u - 0.7) / 0.3;
        const step = dir.clone().multiplyScalar(Math.min(0.62, Math.max(0, dash * 0.56)));
        this.bodyRoot.position.add(step);
        const swingDir = this.anim.hitIndex % 2 === 0 ? 1 : -1;
        if (u < 0.32) {
          const w = u / 0.32;
          p.torso.rotation.y = -0.58 * swingDir * w;
          p.armR.rotation.x = -1.68 * w;
          p.armL.rotation.x = -0.88 * w;
        } else if (u < 0.65) {
          const s = (u - 0.32) / 0.33;
          p.torso.rotation.y = (-0.58 + 1.40 * s) * swingDir;
          p.armR.rotation.x = -1.68 + 2.40 * s;
          p.armL.rotation.x = -0.88 + 1.78 * s;
        } else {
          const r = (u - 0.65) / 0.35;
          p.torso.rotation.y = 0.82 * swingDir * (1 - r);
          p.armR.rotation.x = 0.72 * (1 - r);
        }
      } else if (this.anim.state === "slam") {
        const dash = u < 0.45 ? u / 0.45 : u < 0.72 ? 1 : 1 - (u - 0.72) / 0.28;
        this.bodyRoot.position.add(dir.clone().multiplyScalar(dash * 0.55));
        this.bodyRoot.position.y = u < 0.55 ? Math.sin((u / 0.55) * Math.PI) * 0.98 : 0;
        if (u < 0.48) {
          const w = u / 0.48;
          p.armR.rotation.x = -2.48 * w;
          p.armL.rotation.x = -2.28 * w;
          p.torso.rotation.x = -0.26 * w;
        } else if (u < 0.72) {
          const s = (u - 0.48) / 0.24;
          p.armR.rotation.x = -2.48 + 3.28 * s;
          p.armL.rotation.x = -2.28 + 2.95 * s;
          p.torso.rotation.x = -0.26 + 0.62 * s;
        } else {
          const r = (u - 0.72) / 0.28;
          p.armR.rotation.x = 0.8 * (1 - r);
          p.torso.rotation.x = 0.36 * (1 - r);
        }
      } else if (this.anim.state === "cast") {
        const lift = Math.sin(u * Math.PI);
        this.bodyRoot.position.y = lift * 0.38;
        p.armR.rotation.x = -1.78 * lift;
        p.armL.rotation.x = -1.48 * lift;
        p.armL.rotation.z = 0.58 * lift;
        p.armR.rotation.z = -0.48 * lift;
        this.orbitShards.forEach(sh => { sh.position.z += lift * 0.68; });
      } else if (this.anim.state === "buff") {
        const lift = Math.sin(u * Math.PI);
        this.bodyRoot.position.y = lift * 0.24;
        p.armR.rotation.x = -2.15 * lift;
        p.armL.rotation.x = -2.15 * lift;
        p.cloakPivot.rotation.x = 0.14 + lift * 0.58;
      } else if (this.anim.state === "hit") {
        const k = Math.sin(u * Math.PI);
        this.bodyRoot.position.x = -0.36 * k;
        p.torso.rotation.x = -0.36 * k;
      }

      if (u >= 1) this.anim.state = "idle";
    }

    if (this.flashTimer > 0) {
      this.flashTimer = Math.max(0, this.flashTimer - dt);
    }
  }
}
