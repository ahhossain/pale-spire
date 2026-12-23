import * as THREE from "three";

// Modular 3D Porcelain, Obsidian & Kintsugi Gold Vessel Rig
// Physically rebuilds Mask, Weapon, Cloak, Armor/Pauldrons, and Gauntlets in real time!

function shadowMesh(geo, mat) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

export class VesselRig {
  constructor(mats) {
    this.mats = mats;
    this.root = new THREE.Group();
    this.bodyRoot = new THREE.Group();
    this.root.add(this.bodyRoot);

    this.basePos = new THREE.Vector3(0, 0, 0);
    this.anim = { state: "idle", t: 0, dur: 0.5, targetPos: new THREE.Vector3(), hitIndex: 0 };
    this.flashTimer = 0;
    this.flashColor = new THREE.Color("#ffffff");
    this.shieldBubble = null;
    this.parts = {};
    this.accentMat = mats.makeAccent("#c86058", 0.22);
    this.glowMat = mats.makeCrystal("#e8be6a", 1.3);
    this.lanternLight = null;
    this.orbitShards = [];
    this.censerPivot = null;
  }

  tagUnitRef(ref) {
    this.root.traverse(obj => {
      if (obj.isMesh) obj.userData.unitRef = ref;
    });
  }

  buildFromLoadout(loadout) {
    // Clear existing body meshes cleanly
    while (this.bodyRoot.children.length) this.bodyRoot.remove(this.bodyRoot.children[0]);
    this.orbitShards = [];
    this.censerPivot = null;
    this.lanternLight = null;

    const { mask, weapon, cloak, armor, gauntlets } = loadout;
    const build = mask?.build || "tall"; // heavy | agile | tall
    const accentHex = cloak?.accentColor || weapon?.accentHint || "#d4a656";
    this.accentMat = this.mats.makeAccent(accentHex, 0.24);
    this.glowMat = this.mats.makeCrystal(accentHex, 1.35);

    const bw = build === "heavy" ? 1.24 : build === "agile" ? 0.92 : 1.0;
    const bh = build === "heavy" ? 0.98 : build === "agile" ? 0.96 : 1.08;

    // Hierarchy: pelvis -> torso -> head / leftArm / rightArm / cloak / armor
    const pelvis = new THREE.Group();
    pelvis.position.set(0, 0.88 * bh, 0);
    this.bodyRoot.add(pelvis);

    // Legs (articulated dark armored boots & greaves)
    const legL = new THREE.Group(); legL.position.set(-0.2 * bw, 0, 0);
    const legR = new THREE.Group(); legR.position.set(0.2 * bw, 0, 0);
    const legGeo = new THREE.CylinderGeometry(0.11 * bw, 0.09 * bw, 0.86 * bh, 7);
    const bootGeo = new THREE.BoxGeometry(0.2 * bw, 0.16, 0.32);
    const mLegL = shadowMesh(legGeo, this.mats.darkArmor); mLegL.position.y = -0.43 * bh;
    const mLegR = shadowMesh(legGeo, this.mats.darkArmor); mLegR.position.y = -0.43 * bh;
    const mBootL = shadowMesh(bootGeo, this.mats.obsidian); mBootL.position.set(0, -0.82 * bh, 0.05);
    const mBootR = shadowMesh(bootGeo, this.mats.obsidian); mBootR.position.set(0, -0.82 * bh, 0.05);
    legL.add(mLegL, mBootL);
    legR.add(mLegR, mBootR);
    pelvis.add(legL, legR);

    // Lower robe / tunic skirt
    const skirt = shadowMesh(
      new THREE.CylinderGeometry(0.29 * bw, 0.48 * bw, 0.82 * bh, 8, 1, true),
      this.mats.clothDark
    );
    skirt.position.y = -0.35 * bh;
    pelvis.add(skirt);

    // Gold kintsugi belt & accent sash
    const belt = shadowMesh(new THREE.CylinderGeometry(0.31 * bw, 0.32 * bw, 0.12, 8), this.mats.gold);
    belt.position.y = 0.04;
    pelvis.add(belt);
    const sash = shadowMesh(new THREE.BoxGeometry(0.16, 0.54 * bh, 0.04), this.accentMat);
    sash.position.set(0, -0.26 * bh, 0.32 * bw);
    sash.rotation.x = -0.14;
    pelvis.add(sash);

    // Torso
    const torso = new THREE.Group();
    torso.position.set(0, 0.08, 0);
    pelvis.add(torso);

    const chest = shadowMesh(
      new THREE.CylinderGeometry(0.36 * bw, 0.27 * bw, 0.72 * bh, 8),
      this.mats.darkArmor
    );
    chest.position.y = 0.38 * bh;
    torso.add(chest);

    // Gold sternum trim
    const trim = shadowMesh(new THREE.BoxGeometry(0.08, 0.56 * bh, 0.06), this.mats.gold);
    trim.position.set(0, 0.38 * bh, 0.32 * bw);
    torso.add(trim);

    // Head + Swappable Porcelain Mask!
    const head = new THREE.Group();
    head.position.set(0, 0.84 * bh, 0.02);
    torso.add(head);
    this._buildMask(head, mask?.maskStyle || "horned", bw);

    // Cloak (back pivot so it billows dynamically!)
    const cloakPivot = new THREE.Group();
    cloakPivot.position.set(0, 0.68 * bh, -0.22 * bw);
    torso.add(cloakPivot);
    this._buildCloak(cloakPivot, cloak?.cloakStyle || "heavy", bw, bh);

    // Arms
    const armL = new THREE.Group();
    armL.position.set(-0.44 * bw, 0.64 * bh, 0);
    const armR = new THREE.Group();
    armR.position.set(0.44 * bw, 0.64 * bh, 0);
    torso.add(armL, armR);

    const upperArmGeo = new THREE.CylinderGeometry(0.105 * bw, 0.088 * bw, 0.68 * bh, 7);
    const uArmL = shadowMesh(upperArmGeo, this.mats.darkArmor); uArmL.position.y = -0.32 * bh;
    const uArmR = shadowMesh(upperArmGeo, this.mats.darkArmor); uArmR.position.y = -0.32 * bh;
    armL.add(uArmL); armR.add(uArmR);

    // Default sleek shoulder caps (upgraded visually when Armor aspect is equipped!)
    const capGeo = new THREE.SphereGeometry(0.14 * bw, 8, 6);
    armL.add(shadowMesh(capGeo, this.mats.darkArmor));
    armR.add(shadowMesh(capGeo, this.mats.darkArmor));

    // Hand pivots
    const handL = new THREE.Group(); handL.position.set(0, -0.66 * bh, 0.04);
    const handR = new THREE.Group(); handR.position.set(0, -0.66 * bh, 0.04);
    armL.add(handL); armR.add(handR);

    const fistGeo = new THREE.DodecahedronGeometry(0.095, 0);
    handL.add(shadowMesh(fistGeo, this.mats.obsidian));
    handR.add(shadowMesh(fistGeo, this.mats.obsidian));

    // Weapon!
    const weaponTip = new THREE.Object3D();
    this._buildWeapon(handR, handL, torso, weapon?.weaponStyle || "maul", weaponTip);

    // Optional Climb Aspect 4: ARMOR / PAULDRONS!
    if (armor) this._buildArmor(torso, armL, armR, armor.armorStyle, bw, bh);

    // Optional Climb Aspect 5: GAUNTLETS!
    if (gauntlets) this._buildGauntlets(handL, handR, torso, gauntlets.gauntletStyle);

    // Translucent Protective Shield Dome (hidden until hero has SHIELD > 0)
    const shieldMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color("#88bed9"),
      emissive: new THREE.Color("#68a8c9"),
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0.16,
      roughness: 0.15,
      metalness: 0.2,
      wireframe: false,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    this.shieldBubble = new THREE.Mesh(new THREE.IcosahedronGeometry(1.18, 1), shieldMat);
    this.shieldBubble.position.set(0, 1.15, 0);
    this.shieldBubble.visible = false;
    this.bodyRoot.add(this.shieldBubble);

    this.parts = { pelvis, torso, head, armL, armR, handL, handR, legL, legR, cloakPivot, weaponTip, bh, bw, weaponStyle: weapon?.weaponStyle || "maul" };
    this.tagUnitRef({ type: "hero", idx: 0 });
  }

  _buildMask(head, style, bw) {
    // Dark inner cowl / skull base
    const cowl = shadowMesh(new THREE.SphereGeometry(0.25, 10, 8), this.mats.clothDark);
    head.add(cowl);

    // Porcelain face mask plate
    if (style === "horned") {
      // Square-jawed heavy porcelain war-mask + curved gold horns
      const face = shadowMesh(new THREE.BoxGeometry(0.32, 0.36, 0.14), this.mats.porcelain);
      face.position.set(0, -0.01, 0.18);
      head.add(face);
      const jaw = shadowMesh(new THREE.ConeGeometry(0.18, 0.16, 4), this.mats.porcelain);
      jaw.rotation.x = Math.PI; jaw.rotation.y = Math.PI / 4;
      jaw.position.set(0, -0.22, 0.18);
      head.add(jaw);
      // Curved gold-tipped horns
      [-1, 1].forEach(side => {
        const h1 = shadowMesh(new THREE.ConeGeometry(0.055, 0.34, 6), this.mats.gold);
        h1.position.set(side * 0.22, 0.2, 0.08);
        h1.rotation.z = -side * 0.48;
        h1.rotation.x = 0.22;
        head.add(h1);
      });
    } else if (style === "halo") {
      // Sleek elongated porcelain mask + floating kintsugi gold crescent halo!
      const face = shadowMesh(new THREE.SphereGeometry(0.21, 12, 10), this.mats.porcelain);
      face.scale.set(0.84, 1.16, 0.65);
      face.position.set(0, 0, 0.14);
      head.add(face);
      const halo = shadowMesh(new THREE.TorusGeometry(0.42, 0.026, 8, 28, Math.PI * 1.45), this.mats.goldGlow);
      halo.position.set(0, 0.14, -0.14);
      halo.rotation.z = -Math.PI * 0.22;
      head.add(halo);
      // 3 floating gold diamond ticks around halo
      for (let i = 0; i < 3; i++) {
        const a = (i - 1) * 0.72 + Math.PI / 2;
        const gem = shadowMesh(new THREE.OctahedronGeometry(0.055, 0), this.glowMat);
        gem.position.set(Math.cos(a) * 0.54, 0.14 + Math.sin(a) * 0.54, -0.14);
        head.add(gem);
      }
    } else if (style === "weeping") {
      // Hooded cowl + serene elongated porcelain mask with vertical gold tear-lines
      const hood = shadowMesh(new THREE.ConeGeometry(0.37, 0.56, 8), this.mats.clothDark);
      hood.position.set(0, 0.12, -0.05);
      hood.rotation.x = -0.22;
      head.add(hood);
      const face = shadowMesh(new THREE.SphereGeometry(0.2, 12, 10), this.mats.porcelain);
      face.scale.set(0.82, 1.15, 0.62);
      face.position.set(0, -0.02, 0.15);
      head.add(face);
      [-1, 1].forEach(side => {
        const tear = shadowMesh(new THREE.BoxGeometry(0.018, 0.16, 0.02), this.mats.goldGlow);
        tear.position.set(side * 0.068, -0.09, 0.26);
        head.add(tear);
      });
    } else {
      // Beaked Plague-Mask (sharp porcelain beak + obsidian hood)
      const hood = shadowMesh(new THREE.SphereGeometry(0.28, 10, 8), this.mats.obsidian);
      hood.scale.set(1, 1.05, 1.12);
      head.add(hood);
      const face = shadowMesh(new THREE.SphereGeometry(0.2, 10, 8), this.mats.porcelain);
      face.scale.set(0.86, 1.05, 0.7);
      face.position.set(0, -0.01, 0.15);
      head.add(face);
      const beak = shadowMesh(new THREE.ConeGeometry(0.095, 0.36, 5), this.mats.porcelain);
      beak.rotation.x = Math.PI / 2 + 0.24;
      beak.position.set(0, -0.07, 0.34);
      head.add(beak);
      const ridge = shadowMesh(new THREE.BoxGeometry(0.022, 0.022, 0.32), this.mats.gold);
      ridge.position.set(0, -0.01, 0.31);
      ridge.rotation.x = 0.24;
      head.add(ridge);
    }

    // Dark recessed porcelain eye hollows (+ subtle glowing eye pinpoint for halo/beak)
    [-1, 1].forEach(side => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 6), this.mats.porcelainEye);
      eye.scale.set(1.25, 0.72, 0.6);
      eye.position.set(side * 0.075, 0.03, 0.265);
      head.add(eye);
      if (style === "halo" || style === "beak") {
        const spark = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 6), this.glowMat);
        spark.position.set(side * 0.075, 0.03, 0.282);
        head.add(spark);
      }
    });
  }

  _buildCloak(pivot, style, bw, bh) {
    // Draped obsidian cape with colored inner lining + gold border trim
    const capeW = style === "heavy" ? 0.92 * bw : 0.78 * bw;
    const capeH = style === "tattered" ? 1.38 * bh : 1.46 * bh;
    const cape = shadowMesh(new THREE.PlaneGeometry(capeW, capeH, 4, 4), this.mats.clothDark);
    // Slight sculptural curve on cape vertices
    const pos = cape.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i);
      const normY = (capeH / 2 - y) / capeH; // 0 at top, 1 at bottom
      pos.setX(i, x * (0.72 + normY * 0.55));
      pos.setZ(i, -normY * 0.32 - Math.abs(x) * 0.14);
    }
    cape.geometry.computeVertexNormals();
    cape.position.y = -capeH / 2;
    pivot.add(cape);

    // Accent trim band at hem & shoulders
    const collar = shadowMesh(
      new THREE.TorusGeometry(0.32 * bw, style === "collared" ? 0.08 : 0.055, 6, 12, Math.PI * 1.25),
      this.accentMat
    );
    collar.rotation.x = Math.PI / 2 - 0.3;
    collar.rotation.z = -Math.PI * 0.12;
    collar.position.set(0, 0.04, 0.16);
    pivot.add(collar);

    const hemTrim = shadowMesh(new THREE.BoxGeometry(capeW * 1.15, 0.06, 0.03), this.accentMat);
    hemTrim.position.set(0, -capeH + 0.04, -0.32);
    pivot.add(hemTrim);

    // Vigil Censer-Mantle adds a real swinging golden lantern on a chain + warm point light!
    if (style === "censer") {
      const arm = shadowMesh(new THREE.CylinderGeometry(0.02, 0.02, 0.6, 6), this.mats.gold);
      arm.position.set(-0.46 * bw, 0.22, 0.18);
      arm.rotation.z = 0.55;
      pivot.add(arm);

      this.censerPivot = new THREE.Group();
      this.censerPivot.position.set(-0.62 * bw, 0.44, 0.18);
      pivot.add(this.censerPivot);

      const chain = shadowMesh(new THREE.CylinderGeometry(0.012, 0.012, 0.48, 5), this.mats.gold);
      chain.position.y = -0.24;
      const cage = shadowMesh(new THREE.OctahedronGeometry(0.14, 0), this.mats.goldGlow);
      cage.position.y = -0.54;
      const ring = shadowMesh(new THREE.TorusGeometry(0.15, 0.018, 6, 12), this.mats.gold);
      ring.position.y = -0.54;
      this.censerPivot.add(chain, cage, ring);

      this.lanternLight = new THREE.PointLight("#f2c26b", 2.2, 6.5, 1.8);
      this.lanternLight.position.set(0, -0.54, 0);
      this.censerPivot.add(this.lanternLight);
    }

    // Rime Shroud adds tall crystalline collar shards
    if (style === "collared") {
      [-1, 1].forEach(side => {
        const fin = shadowMesh(new THREE.ConeGeometry(0.08, 0.42, 4), this.accentMat);
        fin.position.set(side * 0.32 * bw, 0.18, 0.06);
        fin.rotation.z = -side * 0.38;
        fin.rotation.x = -0.2;
        pivot.add(fin);
      });
    }
  }

  _buildWeapon(handR, handL, torso, style, weaponTip) {
    if (style === "maul") {
      // Monolithic Basalt & Kintsugi Gold War-Maul
      const g = new THREE.Group();
      g.rotation.x = Math.PI / 2 - 0.35;
      const shaft = shadowMesh(new THREE.CylinderGeometry(0.042, 0.048, 1.95, 7), this.mats.darkArmor);
      shaft.position.y = 0.42;
      const head = shadowMesh(new THREE.BoxGeometry(0.46, 0.44, 0.68), this.mats.obsidian);
      head.position.y = 1.38;
      const band1 = shadowMesh(new THREE.BoxGeometry(0.49, 0.09, 0.71), this.mats.gold);
      band1.position.y = 1.38;
      const band2 = shadowMesh(new THREE.BoxGeometry(0.49, 0.46, 0.09), this.mats.goldGlow);
      band2.position.y = 1.38;
      g.add(shaft, head, band1, band2);
      weaponTip.position.set(0, 1.45, 0);
      g.add(weaponTip);
      handR.add(g);
    } else if (style === "daggers") {
      // Twin Curved Obsidian & Venom-Jade Daggers in BOTH hands!
      const poisonMat = this.mats.makeCrystal("#59b88a", 1.15);
      const makeDagger = (flip) => {
        const d = new THREE.Group();
        d.rotation.x = Math.PI / 2 - 0.15;
        const hilt = shadowMesh(new THREE.CylinderGeometry(0.028, 0.032, 0.24, 6), this.mats.gold);
        const guard = shadowMesh(new THREE.BoxGeometry(0.18, 0.035, 0.05), this.mats.gold);
        guard.position.y = 0.12;
        const blade = shadowMesh(new THREE.ConeGeometry(0.068, 0.78, 4), this.mats.obsidian);
        blade.scale.set(0.45, 1, 1.35);
        blade.position.y = 0.52;
        const edge = shadowMesh(new THREE.BoxGeometry(0.018, 0.64, 0.04), poisonMat);
        edge.position.set(0, 0.48, flip * 0.045);
        d.add(hilt, guard, blade, edge);
        return d;
      };
      const dR = makeDagger(1);
      weaponTip.position.set(0, 0.85, 0);
      dR.add(weaponTip);
      handR.add(dR);
      handL.add(makeDagger(-1));
    } else if (style === "rod") {
      // Gold-Coiled Lightning Conductor Rod + Orbiting Pale-Opal Arc Shards!
      const arcMat = this.mats.makeCrystal("#80dff2", 1.7);
      const g = new THREE.Group();
      g.rotation.x = Math.PI / 2 - 0.72;
      const shaft = shadowMesh(new THREE.CylinderGeometry(0.032, 0.04, 1.85, 7), this.mats.obsidian);
      shaft.position.y = 0.35;
      g.add(shaft);
      for (let i = 0; i < 3; i++) {
        const coil = shadowMesh(new THREE.TorusGeometry(0.095 + i * 0.02, 0.018, 6, 14), this.mats.gold);
        coil.rotation.x = Math.PI / 2;
        coil.position.y = 0.92 + i * 0.18;
        g.add(coil);
      }
      const orb = shadowMesh(new THREE.OctahedronGeometry(0.16, 0), arcMat);
      orb.position.y = 1.46;
      g.add(orb);
      const pt = new THREE.PointLight("#7cdcf0", 1.8, 5, 1.8);
      pt.position.y = 1.46;
      g.add(pt);
      weaponTip.position.set(0, 1.46, 0);
      g.add(weaponTip);
      handR.add(g);

      // Add floating crystal shard halo behind back (like Image 2!)
      this._addOrbitingShards(torso, arcMat, 5);
    } else {
      // Cinder Staff (Bronze-Gold Kiln Brazier Staff + Orbiting Molten Shards!)
      const emberMat = this.mats.makeCrystal("#f08d49", 1.6);
      const g = new THREE.Group();
      g.rotation.x = Math.PI / 2 - 0.7;
      const shaft = shadowMesh(new THREE.CylinderGeometry(0.035, 0.044, 1.9, 7), this.mats.darkArmor);
      shaft.position.y = 0.35;
      const cradle = shadowMesh(new THREE.TorusGeometry(0.18, 0.03, 6, 12, Math.PI * 1.4), this.mats.gold);
      cradle.position.y = 1.38;
      cradle.rotation.z = -Math.PI * 0.7;
      const core = shadowMesh(new THREE.OctahedronGeometry(0.14, 0), emberMat);
      core.position.y = 1.42;
      const pt = new THREE.PointLight("#f08d49", 1.9, 5.5, 1.8);
      pt.position.y = 1.42;
      g.add(shaft, cradle, core, pt);
      weaponTip.position.set(0, 1.42, 0);
      g.add(weaponTip);
      handR.add(g);

      this._addOrbitingShards(torso, emberMat, 5);
    }
  }

  _addOrbitingShards(torso, crystalMat, count) {
    for (let i = 0; i < count; i++) {
      const shard = shadowMesh(new THREE.OctahedronGeometry(0.095, 0), crystalMat);
      shard.scale.set(0.65, 1.65, 0.65);
      const angle = (i / (count - 1) - 0.5) * 2.1;
      shard.userData.baseAngle = angle;
      shard.userData.idx = i;
      shard.position.set(Math.sin(angle) * 0.72, 0.85 + Math.cos(angle) * 0.42, -0.34);
      torso.add(shard);
      this.orbitShards.push(shard);
    }
  }

  _buildArmor(torso, armL, armR, style, bw, bh) {
    // Bold sculpted 3D Pauldrons & Chest Plate bolted right onto the Vessel!
    const mat = style === "ember_collar" ? this.mats.obsidian : this.mats.darkArmor;
    const trimMat = style === "spiked_jade" ? this.mats.makeCrystal("#59b88a", 0.9) : this.mats.goldGlow;
    [-1, 1].forEach(side => {
      const parent = side < 0 ? armL : armR;
      const pauldron = shadowMesh(new THREE.DodecahedronGeometry(0.24 * bw, 0), mat);
      pauldron.scale.set(1.25, 0.85, 1.15);
      pauldron.position.set(side * 0.08, 0.06, 0);
      const rim = shadowMesh(new THREE.TorusGeometry(0.2 * bw, 0.025, 6, 10), trimMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.set(side * 0.08, 0.04, 0);
      parent.add(pauldron, rim);

      if (style === "spiked_jade" || style === "basalt_heavy") {
        const spike = shadowMesh(new THREE.ConeGeometry(0.06, 0.3, 5), trimMat);
        spike.position.set(side * 0.22, 0.22, 0);
        spike.rotation.z = -side * 0.52;
        parent.add(spike);
      }
    });
    const breastplate = shadowMesh(new THREE.BoxGeometry(0.58 * bw, 0.42 * bh, 0.26), this.mats.obsidian);
    breastplate.position.set(0, 0.45 * bh, 0.22 * bw);
    const goldCrack = shadowMesh(new THREE.BoxGeometry(0.46 * bw, 0.045, 0.28), trimMat);
    goldCrack.position.set(0, 0.46 * bh, 0.23 * bw);
    goldCrack.rotation.z = 0.28;
    torso.add(breastplate, goldCrack);
  }

  _buildGauntlets(handL, handR, torso, style) {
    const glow = style === "tempest_rings" ? this.mats.makeCrystal("#7cdcf0", 1.6)
      : style === "orbit_bracers" ? this.mats.makeCrystal("#ebe3ca", 1.5)
      : this.mats.goldGlow;
    [handL, handR].forEach(hand => {
      const cuff = shadowMesh(new THREE.CylinderGeometry(0.12, 0.105, 0.26, 7), this.mats.gold);
      cuff.position.y = 0.1;
      const ring = shadowMesh(new THREE.TorusGeometry(0.15, 0.022, 6, 14), glow);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.14;
      hand.add(cuff, ring);
    });
    // Subtle waist/back kintsugi energy aura for Gauntlets Finisher readiness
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
    return this.root.position.clone().add(new THREE.Vector3(0, 2.25, 0));
  }

  update(dt, time, isForgePreview = false) {
    const p = this.parts;
    if (!p.torso) return;

    // Gentle idle breathing + cloak wave + orbiting shards + swinging lantern!
    const breath = Math.sin(time * 2.4);
    p.torso.position.y = 0.08 + breath * 0.025;
    p.head.rotation.y = Math.sin(time * 1.1) * 0.08;
    p.cloakPivot.rotation.x = 0.14 + Math.sin(time * 2.2) * 0.07;

    if (this.censerPivot) {
      this.censerPivot.rotation.z = Math.sin(time * 2.6) * 0.22;
      this.censerPivot.rotation.x = Math.cos(time * 1.9) * 0.12;
    }

    this.orbitShards.forEach((sh, i) => {
      const a = sh.userData.baseAngle + Math.sin(time * 1.4 + i) * 0.12;
      sh.position.set(
        Math.sin(a) * 0.76,
        0.86 + Math.cos(a) * 0.42 + Math.sin(time * 3.1 + i * 1.3) * 0.07,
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
      this.bodyRoot.rotation.y = Math.sin(time * 0.55) * 0.42 + 0.35;
      p.armR.rotation.set(-0.22 + breath * 0.05, 0, -0.14);
      p.armL.rotation.set(-0.12 - breath * 0.04, 0, 0.14);
      return;
    }

    // Combat pose & animation state machine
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
        // Lunge toward target, wind up, strike through, spring back!
        const dash = u < 0.35 ? u / 0.35 : u < 0.7 ? 1 : 1 - (u - 0.7) / 0.3;
        const step = dir.clone().multiplyScalar(Math.min(0.62, Math.max(0, dash * 0.56)));
        this.bodyRoot.position.add(step);
        const swingDir = this.anim.hitIndex % 2 === 0 ? 1 : -1;
        if (u < 0.32) {
          const w = u / 0.32;
          p.torso.rotation.y = -0.55 * swingDir * w;
          p.armR.rotation.x = -1.65 * w;
          p.armL.rotation.x = -0.85 * w;
        } else if (u < 0.65) {
          const s = (u - 0.32) / 0.33;
          p.torso.rotation.y = (-0.55 + 1.35 * s) * swingDir;
          p.armR.rotation.x = -1.65 + 2.35 * s;
          p.armL.rotation.x = -0.85 + 1.75 * s;
        } else {
          const r = (u - 0.65) / 0.35;
          p.torso.rotation.y = 0.8 * swingDir * (1 - r);
          p.armR.rotation.x = 0.7 * (1 - r);
        }
      } else if (this.anim.state === "slam") {
        // Heavy overhead leap & smash!
        const dash = u < 0.45 ? u / 0.45 : u < 0.72 ? 1 : 1 - (u - 0.72) / 0.28;
        this.bodyRoot.position.add(dir.clone().multiplyScalar(dash * 0.55));
        this.bodyRoot.position.y = u < 0.55 ? Math.sin((u / 0.55) * Math.PI) * 0.95 : 0;
        if (u < 0.48) {
          const w = u / 0.48;
          p.armR.rotation.x = -2.45 * w;
          p.armL.rotation.x = -2.25 * w;
          p.torso.rotation.x = -0.25 * w;
        } else if (u < 0.72) {
          const s = (u - 0.48) / 0.24;
          p.armR.rotation.x = -2.45 + 3.25 * s;
          p.armL.rotation.x = -2.25 + 2.9 * s;
          p.torso.rotation.x = -0.25 + 0.6 * s;
        } else {
          const r = (u - 0.72) / 0.28;
          p.armR.rotation.x = 0.8 * (1 - r);
          p.torso.rotation.x = 0.35 * (1 - r);
        }
      } else if (this.anim.state === "cast") {
        // Levitate slightly, raise arms & channel orbiting crystals forward!
        const lift = Math.sin(u * Math.PI);
        this.bodyRoot.position.y = lift * 0.36;
        p.armR.rotation.x = -1.75 * lift;
        p.armL.rotation.x = -1.45 * lift;
        p.armL.rotation.z = 0.55 * lift;
        p.armR.rotation.z = -0.45 * lift;
        this.orbitShards.forEach(sh => { sh.position.z += lift * 0.65; });
      } else if (this.anim.state === "buff") {
        const lift = Math.sin(u * Math.PI);
        this.bodyRoot.position.y = lift * 0.22;
        p.armR.rotation.x = -2.1 * lift;
        p.armL.rotation.x = -2.1 * lift;
        p.cloakPivot.rotation.x = 0.14 + lift * 0.55;
      } else if (this.anim.state === "hit") {
        const k = Math.sin(u * Math.PI);
        this.bodyRoot.position.x = -0.35 * k;
        p.torso.rotation.x = -0.35 * k;
      }

      if (u >= 1) this.anim.state = "idle";
    }

    if (this.flashTimer > 0) {
      this.flashTimer = Math.max(0, this.flashTimer - dt);
    }
  }
}
