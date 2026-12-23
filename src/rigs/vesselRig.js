import * as THREE from "three";

// Sculpted Modular 3D Porcelain, Obsidian & Kintsugi Gold Vessel Rig
// Physically rebuilds 6 Masks, 6 Weapons, 5 Cloaks, 4 Armors/Pauldrons, and 4 Gauntlets in real time!

function shadowMesh(geo, mat) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  m.receiveShadow = false;
  return m;
}

// Reusable sculpted flared tunic geometry (LatheGeometry creates smooth ceramic/cloth silhouettes)
const TUNIC_POINTS = [
  new THREE.Vector2(0.49, -0.44),
  new THREE.Vector2(0.44, -0.22),
  new THREE.Vector2(0.36, 0.04),
  new THREE.Vector2(0.30, 0.30),
  new THREE.Vector2(0.28, 0.42)
];
const SHARED_TUNIC_GEO = new THREE.LatheGeometry(TUNIC_POINTS, 12);

const TORSO_POINTS = [
  new THREE.Vector2(0.25, 0.0),
  new THREE.Vector2(0.29, 0.22),
  new THREE.Vector2(0.37, 0.56),
  new THREE.Vector2(0.34, 0.72),
  new THREE.Vector2(0.22, 0.76)
];
const SHARED_TORSO_GEO = new THREE.LatheGeometry(TORSO_POINTS, 12);

export class VesselRig {
  constructor(mats) {
    this.mats = mats;
    this.root = new THREE.Group();
    this.bodyRoot = new THREE.Group();
    this.root.add(this.bodyRoot);

    // Grounded contact shadow disc (always keeps hero grounded even if shadows are off)
    const blob = new THREE.Mesh(new THREE.PlaneGeometry(2.15, 2.15), mats.shadowBlob);
    blob.rotation.x = -Math.PI / 2;
    blob.position.y = 0.02;
    this.root.add(blob);

    // Single fast invisible hitbox for instant non-recursive raycasting
    this.hitbox = new THREE.Mesh(
      new THREE.BoxGeometry(1.42, 2.45, 1.42),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    this.hitbox.position.set(0, 1.22, 0);
    this.hitbox.userData.unitRef = { type: "hero", idx: 0 };
    this.root.add(this.hitbox);

    this.basePos = new THREE.Vector3(0, 0, 0);
    this.anim = { state: "idle", t: 0, dur: 0.5, targetPos: new THREE.Vector3(), hitIndex: 0 };
    this.flashTimer = 0;
    this.flashColor = new THREE.Color("#ffffff");
    this.shieldBubble = null;
    this.parts = {};
    this.accentMat = mats.makeAccent("#c86058", 0.24);
    this.glowMat = mats.makeCrystal("#e8be6a");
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
    const build = mask?.build || "tall"; // heavy | agile | tall
    const accentHex = cloak?.accentColor || weapon?.accentHint || "#d4a656";
    this.accentMat = this.mats.makeAccent(accentHex, 0.25);
    this.glowMat = this.mats.makeCrystal(accentHex);

    const bw = build === "heavy" ? 1.22 : build === "agile" ? 0.92 : 1.02;
    const bh = build === "heavy" ? 0.99 : build === "agile" ? 0.96 : 1.07;

    // Hierarchy: pelvis -> legs + tunic + torso -> head / arms / cloak / armor
    const pelvis = new THREE.Group();
    pelvis.position.set(0, 0.9 * bh, 0);
    this.bodyRoot.add(pelvis);

    // Sculpted greaves, knee guards & obsidian boots
    const legL = new THREE.Group(); legL.position.set(-0.21 * bw, 0, 0);
    const legR = new THREE.Group(); legR.position.set(0.21 * bw, 0, 0);
    const legGeo = new THREE.CylinderGeometry(0.115 * bw, 0.085 * bw, 0.86 * bh, 8);
    const kneeGeo = new THREE.DodecahedronGeometry(0.105 * bw, 0);
    const bootGeo = new THREE.BoxGeometry(0.21 * bw, 0.17, 0.35);
    [legL, legR].forEach(lg => {
      const mLeg = shadowMesh(legGeo, this.mats.darkArmor); mLeg.position.y = -0.43 * bh;
      const mKnee = shadowMesh(kneeGeo, this.mats.gold); mKnee.position.set(0, -0.36 * bh, 0.09 * bw); mKnee.scale.set(0.9, 1.05, 0.65);
      const mBoot = shadowMesh(bootGeo, this.mats.obsidian); mBoot.position.set(0, -0.82 * bh, 0.05);
      lg.add(mLeg, mKnee, mBoot);
    });
    pelvis.add(legL, legR);

    // Sculpted flared coat/tunic skirt + gold hem band
    const skirt = shadowMesh(SHARED_TUNIC_GEO, this.mats.clothDark);
    skirt.scale.set(bw, bh, bw);
    skirt.position.y = -0.36 * bh;
    pelvis.add(skirt);

    const skirtHem = shadowMesh(new THREE.TorusGeometry(0.49 * bw, 0.022, 6, 18), this.mats.gold);
    skirtHem.rotation.x = Math.PI / 2;
    skirtHem.position.y = -0.78 * bh;
    pelvis.add(skirtHem);

    // Kintsugi gold belt + buckle + sculpted front accent tabard
    const belt = shadowMesh(new THREE.CylinderGeometry(0.315 * bw, 0.325 * bw, 0.12, 10), this.mats.gold);
    belt.position.y = 0.04;
    pelvis.add(belt);
    const buckle = shadowMesh(new THREE.OctahedronGeometry(0.085, 0), this.glowMat);
    buckle.position.set(0, 0.04, 0.32 * bw);
    buckle.scale.set(1.1, 1.25, 0.5);
    pelvis.add(buckle);

    const sash = shadowMesh(new THREE.BoxGeometry(0.19, 0.58 * bh, 0.04), this.accentMat);
    sash.position.set(0, -0.28 * bh, 0.33 * bw);
    sash.rotation.x = -0.15;
    pelvis.add(sash);
    const sashTrim = shadowMesh(new THREE.BoxGeometry(0.21, 0.045, 0.048), this.mats.gold);
    sashTrim.position.set(0, -0.54 * bh, 0.37 * bw);
    pelvis.add(sashTrim);

    // Sculpted Lathe Torso Cuirass + Gorget Collar
    const torso = new THREE.Group();
    torso.position.set(0, 0.08, 0);
    pelvis.add(torso);

    const chest = shadowMesh(SHARED_TORSO_GEO, this.mats.darkArmor);
    chest.scale.set(bw, bh, bw * 0.88);
    torso.add(chest);

    const gorget = shadowMesh(new THREE.TorusGeometry(0.24 * bw, 0.045, 6, 14), this.mats.gold);
    gorget.rotation.x = Math.PI / 2;
    gorget.position.y = 0.72 * bh;
    torso.add(gorget);

    // Kintsugi gold sternum inlay
    const trim = shadowMesh(new THREE.BoxGeometry(0.075, 0.56 * bh, 0.065), this.mats.gold);
    trim.position.set(0, 0.38 * bh, 0.305 * bw);
    torso.add(trim);
    const chestGem = shadowMesh(new THREE.OctahedronGeometry(0.07, 0), this.glowMat);
    chestGem.position.set(0, 0.50 * bh, 0.34 * bw);
    chestGem.scale.set(0.85, 1.25, 0.5);
    torso.add(chestGem);

    // Head + Swappable Sculpted Porcelain Mask (6 styles!)
    const head = new THREE.Group();
    head.position.set(0, 0.86 * bh, 0.02);
    torso.add(head);
    this._buildMask(head, mask?.maskStyle || "horned", bw);

    // Cloak (5 styles!)
    const cloakPivot = new THREE.Group();
    cloakPivot.position.set(0, 0.70 * bh, -0.22 * bw);
    torso.add(cloakPivot);
    this._buildCloak(cloakPivot, cloak?.cloakStyle || "heavy", bw, bh);

    // Articulated Arms with Sculpted Forearm Bracers
    const armL = new THREE.Group(); armL.position.set(-0.45 * bw, 0.65 * bh, 0);
    const armR = new THREE.Group(); armR.position.set(0.45 * bw, 0.65 * bh, 0);
    torso.add(armL, armR);

    const upperArmGeo = new THREE.CylinderGeometry(0.11 * bw, 0.088 * bw, 0.68 * bh, 8);
    const capGeo = new THREE.SphereGeometry(0.15 * bw, 8, 7);
    const cuffTrimGeo = new THREE.TorusGeometry(0.095 * bw, 0.018, 6, 12);
    [armL, armR].forEach(arm => {
      const uArm = shadowMesh(upperArmGeo, this.mats.darkArmor); uArm.position.y = -0.32 * bh;
      const cap = shadowMesh(capGeo, this.mats.obsidian);
      const cuffTrim = shadowMesh(cuffTrimGeo, this.mats.gold);
      cuffTrim.rotation.x = Math.PI / 2;
      cuffTrim.position.y = -0.52 * bh;
      arm.add(uArm, cap, cuffTrim);
    });

    const handL = new THREE.Group(); handL.position.set(0, -0.66 * bh, 0.04);
    const handR = new THREE.Group(); handR.position.set(0, -0.66 * bh, 0.04);
    armL.add(handL); armR.add(handR);

    const fistGeo = new THREE.DodecahedronGeometry(0.098, 0);
    handL.add(shadowMesh(fistGeo, this.mats.obsidian));
    handR.add(shadowMesh(fistGeo, this.mats.obsidian));

    // Weapon (6 styles!)
    const weaponTip = new THREE.Object3D();
    this._buildWeapon(handR, handL, torso, weapon?.weaponStyle || "maul", weaponTip);

    // Optional Climb Aspect 4: ARMOR / PAULDRONS!
    if (armor) this._buildArmor(torso, armL, armR, armor.armorStyle, bw, bh);

    // Optional Climb Aspect 5: GAUNTLETS!
    if (gauntlets) this._buildGauntlets(handL, handR, torso, gauntlets.gauntletStyle);

    // Translucent Protective Shield Dome
    const shieldMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color("#84c4e2"),
      transparent: true,
      opacity: 0.2,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    this.shieldBubble = new THREE.Mesh(new THREE.IcosahedronGeometry(1.22, 1), shieldMat);
    this.shieldBubble.position.set(0, 1.18, 0);
    this.shieldBubble.visible = false;
    this.bodyRoot.add(this.shieldBubble);

    this.parts = { pelvis, torso, head, armL, armR, handL, handR, legL, legR, cloakPivot, weaponTip, bh, bw, weaponStyle: weapon?.weaponStyle || "maul" };
    this.tagUnitRef({ type: "hero", idx: 0 });
  }

  _buildMask(head, style, bw) {
    const cowl = shadowMesh(new THREE.SphereGeometry(0.255, 12, 10), this.mats.clothDark);
    head.add(cowl);

    if (style === "horned") {
      // Sculpted Heavy Porcelain War-Mask + Curved Segmented Gold-Tipped Horns
      const face = shadowMesh(new THREE.SphereGeometry(0.23, 12, 10), this.mats.porcelain);
      face.scale.set(0.95, 1.08, 0.72);
      face.position.set(0, -0.01, 0.14);
      head.add(face);
      const brow = shadowMesh(new THREE.BoxGeometry(0.34, 0.08, 0.14), this.mats.porcelain);
      brow.position.set(0, 0.11, 0.20);
      head.add(brow);
      const jaw = shadowMesh(new THREE.ConeGeometry(0.18, 0.19, 4), this.mats.porcelain);
      jaw.rotation.x = Math.PI; jaw.rotation.y = Math.PI / 4;
      jaw.position.set(0, -0.22, 0.17);
      head.add(jaw);
      [-1, 1].forEach(side => {
        const hBase = shadowMesh(new THREE.CylinderGeometry(0.055, 0.075, 0.22, 6), this.mats.obsidian);
        hBase.position.set(side * 0.20, 0.17, 0.06);
        hBase.rotation.z = -side * 0.52;
        const hTip = shadowMesh(new THREE.ConeGeometry(0.056, 0.34, 6), this.mats.gold);
        hTip.position.set(side * 0.31, 0.35, 0.10);
        hTip.rotation.z = -side * 0.22;
        hTip.rotation.x = 0.24;
        head.add(hBase, hTip);
      });
    } else if (style === "halo") {
      // Sleek Porcelain Mask + Rotating Dual-Arc Kintsugi Solar Halo
      const face = shadowMesh(new THREE.SphereGeometry(0.215, 14, 12), this.mats.porcelain);
      face.scale.set(0.84, 1.18, 0.66);
      face.position.set(0, 0, 0.14);
      head.add(face);
      const haloGrp = new THREE.Group();
      haloGrp.position.set(0, 0.14, -0.15);
      const halo = shadowMesh(new THREE.TorusGeometry(0.45, 0.028, 8, 32, Math.PI * 1.55), this.mats.goldGlow);
      halo.rotation.z = -Math.PI * 0.27;
      const innerHalo = shadowMesh(new THREE.TorusGeometry(0.36, 0.015, 6, 24), this.mats.gold);
      haloGrp.add(halo, innerHalo);
      for (let i = 0; i < 3; i++) {
        const a = (i - 1) * 0.72 + Math.PI / 2;
        const gem = shadowMesh(new THREE.OctahedronGeometry(0.058, 0), this.glowMat);
        gem.position.set(Math.cos(a) * 0.56, Math.sin(a) * 0.56, 0);
        haloGrp.add(gem);
      }
      head.add(haloGrp);
      this.haloRing = haloGrp;
    } else if (style === "weeping") {
      // Deep Hooded Cowl + Serene Porcelain Mask + Gilded Tear-Lines
      const hood = shadowMesh(new THREE.ConeGeometry(0.39, 0.60, 10), this.mats.clothDark);
      hood.position.set(0, 0.13, -0.05);
      hood.rotation.x = -0.22;
      head.add(hood);
      const hoodTrim = shadowMesh(new THREE.TorusGeometry(0.25, 0.022, 6, 16, Math.PI * 1.2), this.mats.gold);
      hoodTrim.position.set(0, 0.04, 0.11);
      hoodTrim.rotation.z = -Math.PI * 0.1;
      head.add(hoodTrim);
      const face = shadowMesh(new THREE.SphereGeometry(0.205, 14, 12), this.mats.porcelain);
      face.scale.set(0.82, 1.18, 0.64);
      face.position.set(0, -0.02, 0.15);
      head.add(face);
      [-1, 1].forEach(side => {
        const tear = shadowMesh(new THREE.BoxGeometry(0.02, 0.18, 0.022), this.mats.goldGlow);
        tear.position.set(side * 0.07, -0.09, 0.27);
        head.add(tear);
      });
    } else if (style === "crowned") {
      // Sovereign Visage — Regal Porcelain Face + 5-Point Kintsugi Crown + Forehead Jewel
      const face = shadowMesh(new THREE.SphereGeometry(0.22, 14, 12), this.mats.porcelain);
      face.scale.set(0.88, 1.15, 0.68);
      face.position.set(0, -0.01, 0.15);
      head.add(face);
      const crownBand = shadowMesh(new THREE.CylinderGeometry(0.24, 0.22, 0.10, 10), this.mats.gold);
      crownBand.position.set(0, 0.22, 0.04);
      head.add(crownBand);
      for (let i = -2; i <= 2; i++) {
        const ang = i * 0.44;
        const h = 0.28 - Math.abs(i) * 0.055;
        const spire = shadowMesh(new THREE.ConeGeometry(0.042, h, 4), i === 0 ? this.mats.goldGlow : this.mats.gold);
        spire.position.set(Math.sin(ang) * 0.23, 0.26 + h / 2, 0.04 + Math.cos(ang) * 0.22);
        spire.rotation.z = -ang * 0.3;
        head.add(spire);
      }
      const thirdEye = shadowMesh(new THREE.OctahedronGeometry(0.048, 0), this.glowMat);
      thirdEye.position.set(0, 0.14, 0.28);
      head.add(thirdEye);
    } else if (style === "split") {
      // Twin-Face Mask — Half White Porcelain / Half Glossy Obsidian split by Glowing Kintsugi Seam!
      const leftHalf = shadowMesh(new THREE.SphereGeometry(0.215, 12, 10, 0, Math.PI), this.mats.porcelain);
      leftHalf.scale.set(0.86, 1.15, 0.68);
      leftHalf.rotation.y = Math.PI / 2;
      leftHalf.position.set(0, 0, 0.15);
      const rightHalf = shadowMesh(new THREE.SphereGeometry(0.215, 12, 10, Math.PI, Math.PI), this.mats.obsidian);
      rightHalf.scale.set(0.86, 1.15, 0.68);
      rightHalf.rotation.y = Math.PI / 2;
      rightHalf.position.set(0, 0, 0.15);
      const seam = shadowMesh(new THREE.BoxGeometry(0.024, 0.44, 0.05), this.mats.goldGlow);
      seam.position.set(0, 0.0, 0.27);
      seam.rotation.z = 0.06;
      const crest = shadowMesh(new THREE.ConeGeometry(0.06, 0.28, 4), this.mats.gold);
      crest.position.set(0, 0.30, 0.12);
      head.add(leftHalf, rightHalf, seam, crest);
    } else {
      // Beaked Plague-Mask (sharp porcelain raven-beak + obsidian cowl + gold crest)
      const hood = shadowMesh(new THREE.SphereGeometry(0.28, 12, 10), this.mats.obsidian);
      hood.scale.set(1, 1.06, 1.14);
      head.add(hood);
      const face = shadowMesh(new THREE.SphereGeometry(0.205, 12, 10), this.mats.porcelain);
      face.scale.set(0.86, 1.06, 0.72);
      face.position.set(0, -0.01, 0.15);
      head.add(face);
      const beak = shadowMesh(new THREE.ConeGeometry(0.098, 0.40, 5), this.mats.porcelain);
      beak.rotation.x = Math.PI / 2 + 0.24;
      beak.position.set(0, -0.07, 0.36);
      head.add(beak);
      const ridge = shadowMesh(new THREE.BoxGeometry(0.025, 0.025, 0.36), this.mats.gold);
      ridge.position.set(0, -0.01, 0.33);
      ridge.rotation.x = 0.24;
      head.add(ridge);
    }

    // Recessed porcelain eye hollows + focused glowing pinpoint on arcane/agile masks
    [-1, 1].forEach(side => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 6), this.mats.porcelainEye);
      eye.scale.set(1.28, 0.72, 0.6);
      eye.position.set(side * 0.078, 0.03, 0.27);
      head.add(eye);
      if (style === "halo" || style === "beak" || style === "crowned" || (style === "split" && side > 0)) {
        const spark = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), this.glowMat);
        spark.position.set(side * 0.078, 0.03, 0.29);
        head.add(spark);
      }
    });
  }

  _buildCloak(pivot, style, bw, bh) {
    const capeW = style === "heavy" ? 0.96 * bw : 0.80 * bw;
    const capeH = style === "tattered" ? 1.40 * bh : 1.50 * bh;
    const cape = shadowMesh(new THREE.PlaneGeometry(capeW, capeH, 6, 5), this.mats.clothDark);
    const pos = cape.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i);
      const normY = (capeH / 2 - y) / capeH;
      pos.setX(i, x * (0.72 + normY * 0.58));
      let zOff = -normY * 0.35 - Math.abs(x) * 0.16;
      if (style === "tattered" && normY > 0.78) {
        pos.setY(i, y + Math.sin(x * 14) * 0.14);
      }
      pos.setZ(i, zOff);
    }
    cape.geometry.computeVertexNormals();
    cape.position.y = -capeH / 2;
    pivot.add(cape);

    // Colored inner lining strips & sculpted mantle collar
    const collar = shadowMesh(
      new THREE.TorusGeometry(0.33 * bw, style === "collared" ? 0.085 : 0.058, 7, 14, Math.PI * 1.28),
      this.accentMat
    );
    collar.rotation.x = Math.PI / 2 - 0.3;
    collar.rotation.z = -Math.PI * 0.14;
    collar.position.set(0, 0.04, 0.16);
    pivot.add(collar);

    const hemTrim = shadowMesh(new THREE.BoxGeometry(capeW * 1.18, 0.065, 0.032), this.accentMat);
    hemTrim.position.set(0, -capeH + 0.05, -0.35);
    pivot.add(hemTrim);

    const goldLine = shadowMesh(new THREE.BoxGeometry(capeW * 1.12, 0.025, 0.038), this.mats.gold);
    goldLine.position.set(0, -capeH + 0.11, -0.34);
    pivot.add(goldLine);

    if (style === "censer") {
      // Vigil Censer-Mantle: Swinging golden lantern on a curved bracket!
      const arm = shadowMesh(new THREE.CylinderGeometry(0.022, 0.022, 0.64, 6), this.mats.gold);
      arm.position.set(-0.48 * bw, 0.24, 0.18);
      arm.rotation.z = 0.55;
      pivot.add(arm);

      this.censerPivot = new THREE.Group();
      this.censerPivot.position.set(-0.66 * bw, 0.46, 0.18);
      pivot.add(this.censerPivot);

      const chain = shadowMesh(new THREE.CylinderGeometry(0.012, 0.012, 0.48, 5), this.mats.gold);
      chain.position.y = -0.24;
      const cage = shadowMesh(new THREE.OctahedronGeometry(0.145, 0), this.mats.goldGlow);
      cage.position.y = -0.54;
      const ring = shadowMesh(new THREE.TorusGeometry(0.16, 0.02, 6, 14), this.mats.gold);
      ring.position.y = -0.54;
      this.censerPivot.add(chain, cage, ring);
    }

    if (style === "collared") {
      // Rime Shroud: Tall crystalline collar fins!
      [-1, 1].forEach(side => {
        const fin = shadowMesh(new THREE.ConeGeometry(0.09, 0.48, 4), this.accentMat);
        fin.position.set(side * 0.34 * bw, 0.20, 0.06);
        fin.rotation.z = -side * 0.38;
        fin.rotation.x = -0.22;
        pivot.add(fin);
      });
    }

    if (style === "mantle_wings") {
      // Tempest Shawl: Twin swept obsidian & gold-ribbed wing-fins + glowing storm pinions!
      [-1, 1].forEach(side => {
        for (let r = 0; r < 3; r++) {
          const rib = shadowMesh(new THREE.BoxGeometry(0.045, 0.66 - r * 0.11, 0.04), r === 0 ? this.mats.goldGlow : this.accentMat);
          rib.position.set(side * (0.42 + r * 0.14) * bw, 0.18 - r * 0.15, -0.14 - r * 0.05);
          rib.rotation.z = -side * (0.82 + r * 0.24);
          rib.rotation.y = side * 0.28;
          pivot.add(rib);
        }
      });
    }
  }

  _buildWeapon(handR, handL, torso, style, weaponTip) {
    if (style === "maul") {
      // Monolithic Flanged Basalt & Kintsugi Gold War-Maul
      const g = new THREE.Group();
      g.rotation.x = Math.PI / 2 - 0.35;
      const shaft = shadowMesh(new THREE.CylinderGeometry(0.044, 0.05, 2.0, 8), this.mats.darkArmor);
      shaft.position.y = 0.44;
      const pommel = shadowMesh(new THREE.ConeGeometry(0.07, 0.2, 6), this.mats.gold);
      pommel.rotation.x = Math.PI;
      pommel.position.y = -0.60;
      const head = shadowMesh(new THREE.BoxGeometry(0.48, 0.46, 0.72), this.mats.obsidian);
      head.position.y = 1.42;
      const band1 = shadowMesh(new THREE.BoxGeometry(0.51, 0.095, 0.75), this.mats.gold);
      band1.position.y = 1.42;
      const band2 = shadowMesh(new THREE.BoxGeometry(0.51, 0.48, 0.095), this.mats.goldGlow);
      band2.position.y = 1.42;
      const capF = shadowMesh(new THREE.ConeGeometry(0.24, 0.18, 4), this.mats.gold);
      capF.rotation.x = Math.PI / 2; capF.rotation.y = Math.PI / 4;
      capF.position.set(0, 1.42, 0.44);
      g.add(shaft, pommel, head, band1, band2, capF);
      weaponTip.position.set(0, 1.5, 0);
      g.add(weaponTip);
      handR.add(g);
    } else if (style === "daggers") {
      // Twin Curved Obsidian & Venom-Jade Daggers in BOTH hands
      const poisonMat = this.mats.makeCrystal("#59b88a");
      const makeDagger = (flip) => {
        const d = new THREE.Group();
        d.rotation.x = Math.PI / 2 - 0.15;
        const hilt = shadowMesh(new THREE.CylinderGeometry(0.028, 0.032, 0.25, 6), this.mats.gold);
        const guard = shadowMesh(new THREE.BoxGeometry(0.22, 0.038, 0.055), this.mats.gold);
        guard.position.y = 0.12;
        const blade = shadowMesh(new THREE.ConeGeometry(0.072, 0.84, 4), this.mats.obsidian);
        blade.scale.set(0.45, 1, 1.4);
        blade.position.y = 0.55;
        const edge = shadowMesh(new THREE.BoxGeometry(0.02, 0.68, 0.042), poisonMat);
        edge.position.set(0, 0.50, flip * 0.048);
        d.add(hilt, guard, blade, edge);
        return d;
      };
      const dR = makeDagger(1);
      weaponTip.position.set(0, 0.90, 0);
      dR.add(weaponTip);
      handR.add(dR);
      handL.add(makeDagger(-1));
    } else if (style === "rod") {
      // Gold-Coiled Lightning Conductor Rod + Orbiting Pale-Opal Arc Shards
      const arcMat = this.mats.makeCrystal("#80dff2");
      const g = new THREE.Group();
      g.rotation.x = Math.PI / 2 - 0.72;
      const shaft = shadowMesh(new THREE.CylinderGeometry(0.034, 0.042, 1.9, 8), this.mats.obsidian);
      shaft.position.y = 0.36;
      g.add(shaft);
      for (let i = 0; i < 3; i++) {
        const coil = shadowMesh(new THREE.TorusGeometry(0.10 + i * 0.022, 0.02, 6, 16), this.mats.gold);
        coil.rotation.x = Math.PI / 2;
        coil.position.y = 0.92 + i * 0.19;
        g.add(coil);
      }
      const orb = shadowMesh(new THREE.OctahedronGeometry(0.175, 0), arcMat);
      orb.position.y = 1.48;
      g.add(orb);
      weaponTip.position.set(0, 1.48, 0);
      g.add(weaponTip);
      handR.add(g);
      this._addOrbitingShards(torso, arcMat, 5);
    } else if (style === "glaive") {
      // Obsidian Kintsugi Glaive — Tall Sweeping Ceremonial Polearm
      const g = new THREE.Group();
      g.rotation.x = Math.PI / 2 - 0.52;
      const shaft = shadowMesh(new THREE.CylinderGeometry(0.032, 0.036, 2.25, 8), this.mats.darkArmor);
      shaft.position.y = 0.45;
      const collar = shadowMesh(new THREE.TorusGeometry(0.075, 0.024, 6, 12), this.mats.gold);
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 1.46;
      const blade = shadowMesh(new THREE.ConeGeometry(0.16, 0.98, 4), this.mats.obsidian);
      blade.scale.set(0.28, 1, 1.35);
      blade.position.set(0, 1.94, 0.04);
      blade.rotation.x = 0.08;
      const goldEdge = shadowMesh(new THREE.BoxGeometry(0.024, 0.84, 0.065), this.mats.goldGlow);
      goldEdge.position.set(0, 1.88, 0.14);
      goldEdge.rotation.x = 0.12;
      const pommel = shadowMesh(new THREE.ConeGeometry(0.055, 0.24, 4), this.mats.gold);
      pommel.rotation.x = Math.PI;
      pommel.position.y = -0.74;
      g.add(shaft, collar, blade, goldEdge, pommel);
      weaponTip.position.set(0, 2.32, 0.08);
      g.add(weaponTip);
      handR.add(g);
    } else if (style === "flail") {
      // Vigil Censer-Flail — Gold-Shafted Swinging Porcelain-and-Gold War Censer!
      const jadeGold = this.mats.makeCrystal("#f2d07a");
      const g = new THREE.Group();
      g.rotation.x = Math.PI / 2 - 0.56;
      const shaft = shadowMesh(new THREE.CylinderGeometry(0.034, 0.04, 1.28, 8), this.mats.gold);
      shaft.position.y = 0.36;
      const topRing = shadowMesh(new THREE.TorusGeometry(0.09, 0.022, 6, 12), this.mats.gold);
      topRing.position.y = 1.04;
      g.add(shaft, topRing);

      this.flailPivot = new THREE.Group();
      this.flailPivot.position.set(0, 1.04, 0);
      g.add(this.flailPivot);

      const chain = shadowMesh(new THREE.CylinderGeometry(0.015, 0.015, 0.52, 6), this.mats.gold);
      chain.position.y = 0.26;
      const orb = shadowMesh(new THREE.DodecahedronGeometry(0.22, 0), this.mats.porcelain);
      orb.position.y = 0.56;
      const band = shadowMesh(new THREE.TorusGeometry(0.23, 0.028, 6, 14), this.mats.goldGlow);
      band.position.y = 0.56;
      const core = shadowMesh(new THREE.OctahedronGeometry(0.12, 0), jadeGold);
      core.position.y = 0.56;
      this.flailPivot.add(chain, orb, band, core);
      weaponTip.position.set(0, 0.58, 0);
      this.flailPivot.add(weaponTip);
      handR.add(g);
    } else {
      // Cinder Staff (Bronze-Gold Kiln Brazier Staff + Orbiting Molten Shards)
      const emberMat = this.mats.makeCrystal("#f08d49");
      const g = new THREE.Group();
      g.rotation.x = Math.PI / 2 - 0.7;
      const shaft = shadowMesh(new THREE.CylinderGeometry(0.036, 0.044, 1.95, 8), this.mats.darkArmor);
      shaft.position.y = 0.36;
      const cradle = shadowMesh(new THREE.TorusGeometry(0.20, 0.032, 6, 14, Math.PI * 1.45), this.mats.gold);
      cradle.position.y = 1.40;
      cradle.rotation.z = -Math.PI * 0.72;
      const core = shadowMesh(new THREE.OctahedronGeometry(0.155, 0), emberMat);
      core.position.y = 1.44;
      g.add(shaft, cradle, core);
      weaponTip.position.set(0, 1.44, 0);
      g.add(weaponTip);
      handR.add(g);
      this._addOrbitingShards(torso, emberMat, 5);
    }
  }

  _addOrbitingShards(torso, crystalMat, count) {
    for (let i = 0; i < count; i++) {
      const shard = shadowMesh(new THREE.OctahedronGeometry(0.098, 0), crystalMat);
      shard.scale.set(0.65, 1.7, 0.65);
      const angle = (i / (count - 1) - 0.5) * 2.15;
      shard.userData.baseAngle = angle;
      shard.userData.idx = i;
      shard.position.set(Math.sin(angle) * 0.78, 0.88 + Math.cos(angle) * 0.44, -0.36);
      torso.add(shard);
      this.orbitShards.push(shard);
    }
  }

  _buildArmor(torso, armL, armR, style, bw, bh) {
    const mat = style === "ember_collar" ? this.mats.obsidian : this.mats.darkArmor;
    const trimMat = style === "spiked_jade" ? this.mats.makeCrystal("#59b88a") : this.mats.goldGlow;
    [-1, 1].forEach(side => {
      const parent = side < 0 ? armL : armR;
      const pauldron = shadowMesh(new THREE.DodecahedronGeometry(0.26 * bw, 0), mat);
      pauldron.scale.set(1.28, 0.86, 1.18);
      pauldron.position.set(side * 0.09, 0.07, 0);
      const rim = shadowMesh(new THREE.TorusGeometry(0.22 * bw, 0.028, 6, 12), trimMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.set(side * 0.09, 0.05, 0);
      parent.add(pauldron, rim);

      if (style === "spiked_jade" || style === "basalt_heavy") {
        const spike = shadowMesh(new THREE.ConeGeometry(0.068, 0.34, 5), trimMat);
        spike.position.set(side * 0.24, 0.24, 0);
        spike.rotation.z = -side * 0.52;
        parent.add(spike);
      }
      if (style === "porcelain_aegis") {
        const plate = shadowMesh(new THREE.BoxGeometry(0.18, 0.28, 0.26), this.mats.porcelain);
        plate.position.set(side * 0.20, 0.10, 0);
        plate.rotation.z = -side * 0.22;
        parent.add(plate);
      }
    });
    const breastplate = shadowMesh(new THREE.BoxGeometry(0.60 * bw, 0.44 * bh, 0.28), this.mats.obsidian);
    breastplate.position.set(0, 0.46 * bh, 0.22 * bw);
    const goldCrack = shadowMesh(new THREE.BoxGeometry(0.48 * bw, 0.048, 0.30), trimMat);
    goldCrack.position.set(0, 0.47 * bh, 0.23 * bw);
    goldCrack.rotation.z = 0.28;
    torso.add(breastplate, goldCrack);
  }

  _buildGauntlets(handL, handR, torso, style) {
    const glow = style === "tempest_rings" ? this.mats.makeCrystal("#7cdcf0")
      : style === "orbit_bracers" ? this.mats.makeCrystal("#ebe3ca")
      : style === "venom_claws" ? this.mats.makeCrystal("#59b88a")
      : this.mats.goldGlow;
    [handL, handR].forEach(hand => {
      const cuff = shadowMesh(new THREE.CylinderGeometry(0.128, 0.11, 0.28, 8), this.mats.gold);
      cuff.position.y = 0.11;
      const ring = shadowMesh(new THREE.TorusGeometry(0.165, 0.025, 6, 16), glow);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.15;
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
    return this.root.position.clone().add(new THREE.Vector3(0, 2.32, 0));
  }

  update(dt, time, isForgePreview = false) {
    const p = this.parts;
    if (!p.torso) return;

    const breath = Math.sin(time * 2.4);
    p.torso.position.y = 0.08 + breath * 0.026;
    p.head.rotation.y = Math.sin(time * 1.1) * 0.08;
    p.cloakPivot.rotation.x = 0.14 + Math.sin(time * 2.2) * 0.07;

    if (this.censerPivot) {
      this.censerPivot.rotation.z = Math.sin(time * 2.6) * 0.22;
      this.censerPivot.rotation.x = Math.cos(time * 1.9) * 0.12;
    }
    if (this.flailPivot) {
      const sway = this.anim.state === "melee" || this.anim.state === "slam" ? 0.65 : 0.22;
      this.flailPivot.rotation.z = Math.sin(time * 3.8) * sway;
      this.flailPivot.rotation.x = Math.cos(time * 2.9) * sway * 0.6;
    }
    if (this.haloRing) {
      this.haloRing.rotation.z = Math.sin(time * 0.9) * 0.12;
    }

    this.orbitShards.forEach((sh, i) => {
      const a = sh.userData.baseAngle + Math.sin(time * 1.4 + i) * 0.12;
      sh.position.set(
        Math.sin(a) * 0.78,
        0.88 + Math.cos(a) * 0.44 + Math.sin(time * 3.1 + i * 1.3) * 0.07,
        -0.36
      );
      sh.rotation.y = time * 1.8 + i;
      sh.rotation.z = Math.sin(time * 2 + i) * 0.2;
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
