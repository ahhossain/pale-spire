import * as THREE from "three";

// Alive 2.5D Hades-Style Painted Hero Vessel Rig
// Renders crisp studio-painted Porcelain, Obsidian & Gold hero art for all 6 Weapon styles,
// layered with live 3D grounded contact shadows, breathing squash-and-stretch, combat dashes/slams,
// and live 3D glowing Aspect Signifiers (Cloak accent aura, Mask halo/shards, Armor crest, Shield dome)!

const TEX_LOADER = new THREE.TextureLoader();
const HERO_TEX_CACHE = {};
const ALL_HERO_STYLES = ["maul", "daggers", "rod", "staff", "glaive", "flail"];

function getHeroTexture(weaponStyle) {
  const key = weaponStyle || "maul";
  if (!HERO_TEX_CACHE[key]) {
    const tex = TEX_LOADER.load(`./art/hero_${key}.webp`);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    HERO_TEX_CACHE[key] = tex;
  }
  return HERO_TEX_CACHE[key];
}
ALL_HERO_STYLES.forEach(getHeroTexture);

export class VesselRig {
  constructor(mats) {
    this.mats = mats;
    this.root = new THREE.Group();
    this.bodyRoot = new THREE.Group();
    this.root.add(this.bodyRoot);

    this.spriteHeight = 3.15;

    // Grounded isometric contact shadow right under the hero's boots
    this.shadowMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2.35, 0.88),
      mats.shadowBlob
    );
    this.shadowMesh.position.set(0, 0.02, -0.05);
    this.root.add(this.shadowMesh);

    // Subtle Cloak-accent kintsugi aura glow on the floor beneath boots
    this.cloakAura = new THREE.Mesh(
      new THREE.RingGeometry(0.65, 0.88, 32),
      new THREE.MeshBasicMaterial({ color: "#e2b862", transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false })
    );
    this.cloakAura.scale.set(1.15, 0.40, 1);
    this.cloakAura.position.set(0, 0.03, -0.04);
    this.root.add(this.cloakAura);

    // Crisp Painted Hero Sprite Plane anchored at feet (y = 0 -> spriteHeight)
    const planeGeo = new THREE.PlaneGeometry(this.spriteHeight, this.spriteHeight);
    planeGeo.translate(0, this.spriteHeight * 0.49, 0);
    this.spriteMat = new THREE.MeshBasicMaterial({
      map: getHeroTexture("maul"),
      transparent: true,
      alphaTest: 0.04,
      depthWrite: false
    });
    this.spriteMesh = new THREE.Mesh(planeGeo, this.spriteMat);
    this.spriteMesh.renderOrder = 2;
    this.bodyRoot.add(this.spriteMesh);

    // Live 3D Aspect FX Group (floating diamond shards, kintsugi halo, armor/gauntlet glow!)
    this.aspectFxGroup = new THREE.Group();
    this.bodyRoot.add(this.aspectFxGroup);
    this.orbitShards = [];
    this.haloMesh = null;

    // Translucent Protective Shield Dome
    const shieldMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color("#88cae6"),
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    this.shieldBubble = new THREE.Mesh(new THREE.RingGeometry(1.18, 1.38, 36), shieldMat);
    this.shieldBubble.position.set(0, 1.55, 0.14);
    this.shieldBubble.visible = false;
    this.bodyRoot.add(this.shieldBubble);

    // Single fast invisible hitbox for instant raycasting
    this.hitbox = new THREE.Mesh(
      new THREE.BoxGeometry(1.75, 2.95, 0.6),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    this.hitbox.position.set(0, 1.48, 0.1);
    this.hitbox.userData.unitRef = { type: "hero", idx: 0 };
    this.root.add(this.hitbox);

    this.basePos = new THREE.Vector3(0, 0, 0);
    this.anim = { state: "idle", t: 0, dur: 0.5, targetPos: new THREE.Vector3(), hitIndex: 0 };
    this.flashTimer = 0;
    this.weaponStyle = "maul";
  }

  tagUnitRef(ref) {
    this.hitbox.userData.unitRef = ref;
  }

  buildFromLoadout(loadout) {
    const { mask, weapon, cloak, armor, gauntlets } = loadout;
    this.weaponStyle = weapon?.weaponStyle || "maul";
    this.spriteMat.map = getHeroTexture(this.weaponStyle);
    this.spriteMat.needsUpdate = true;

    // Tint the subtle floor kintsugi aura to match the equipped Cloak!
    const accentHex = cloak?.accentColor || weapon?.accentHint || "#e2b862";
    this.cloakAura.material.color.set(accentHex);

    // Rebuild live 3D Aspect signifiers (Mask halo, Armor sigil, Gauntlet orbiting crystals!)
    while (this.aspectFxGroup.children.length) {
      this.aspectFxGroup.remove(this.aspectFxGroup.children[0]);
    }
    this.orbitShards = [];
    this.haloMesh = null;

    // Subtle 3D golden halo arc behind head for Halo / Crowned / Split masks
    if (mask?.maskStyle === "halo" || mask?.maskStyle === "crowned" || mask?.maskStyle === "split") {
      const hMat = new THREE.MeshBasicMaterial({ color: "#fae09e", transparent: true, opacity: 0.68, depthWrite: false });
      this.haloMesh = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.024, 6, 36, Math.PI * 1.35), hMat);
      this.haloMesh.position.set(0.05, 2.48, -0.14);
      this.haloMesh.rotation.z = -Math.PI * 0.17;
      this.aspectFxGroup.add(this.haloMesh);
    }

    // Unlocking Armor adds a subtle rotating golden kintsugi bastion ring behind torso!
    if (armor) {
      const aCol = armor.armorStyle === "spiked_jade" ? "#64d69e" : armor.armorStyle === "ember_collar" ? "#f59b4e" : "#f0ca72";
      const aRing = new THREE.Mesh(
        new THREE.RingGeometry(0.95, 1.03, 6),
        new THREE.MeshBasicMaterial({ color: aCol, transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false })
      );
      aRing.position.set(0, 1.52, -0.18);
      aRing.userData.spin = 0.4;
      this.aspectFxGroup.add(aRing);
    }

    // Floating glowing 3D crystal shards when wearing Gauntlets or arcane cloaks!
    const shardCount = gauntlets ? 4 : (cloak?.cloakStyle === "mantle_wings" || cloak?.cloakStyle === "collared" ? 2 : 0);
    if (shardCount > 0) {
      const sCol = gauntlets?.gauntletStyle === "tempest_rings" ? "#84e4ff"
        : gauntlets?.gauntletStyle === "venom_claws" ? "#64d69e"
        : gauntlets?.gauntletStyle === "orbit_bracers" ? "#fff2d4"
        : accentHex;
      const sMat = new THREE.MeshBasicMaterial({ color: sCol });
      const sGeo = new THREE.OctahedronGeometry(0.095, 0);
      for (let i = 0; i < shardCount; i++) {
        const sh = new THREE.Mesh(sGeo, sMat);
        sh.scale.set(0.55, 1.65, 0.55);
        sh.userData.baseAngle = (i / Math.max(1, shardCount - 1) - 0.5) * 2.1;
        sh.userData.idx = i;
        this.aspectFxGroup.add(sh);
        this.orbitShards.push(sh);
      }
    }

    this.tagUnitRef({ type: "hero", idx: 0 });
  }

  playAnim(state, dur = 0.55, targetPos = null, hitIndex = 0) {
    this.anim.state = state;
    this.anim.t = 0;
    this.anim.dur = dur;
    this.anim.hitIndex = hitIndex;
    if (targetPos) this.anim.targetPos.copy(targetPos);
    if (state === "hit") this.triggerFlash("#ff8c8c", 0.22);
  }

  triggerFlash(hex = "#ffffff", dur = 0.18) {
    this.flashTimer = dur;
    this.spriteMat.color.set(hex);
  }

  setShieldVisible(hasShield) {
    if (this.shieldBubble) this.shieldBubble.visible = !!hasShield;
  }

  getWeaponTipWorldPos() {
    return this.root.position.clone().add(new THREE.Vector3(0.95, 1.85, 0.18));
  }

  getCenterWorldPos() {
    return this.root.position.clone().add(new THREE.Vector3(0, 1.50, 0.12));
  }

  getHeadWorldPos() {
    return this.root.position.clone().add(new THREE.Vector3(0, 3.05, 0.12));
  }

  update(dt, time, isForgePreview = false) {
    const breath = Math.sin(time * 2.6);

    // Organic alive breathing squash & stretch anchored at boots!
    let sx = 1.0 - breath * 0.012;
    let sy = 1.0 + breath * 0.018;
    let px = 0, py = 0, pz = 0, rz = Math.sin(time * 1.4) * 0.012;

    if (isForgePreview) {
      // Heroic poised showcase sway in the Vessel Forge
      sx = 1.06 - breath * 0.012;
      sy = 1.06 + breath * 0.020;
      rz = Math.sin(time * 1.2) * 0.018;
    }

    if (this.haloMesh) {
      this.haloMesh.rotation.z = -Math.PI * 0.17 + Math.sin(time * 1.2) * 0.08;
    }
    for (let i = 0; i < this.aspectFxGroup.children.length; i++) {
      const ch = this.aspectFxGroup.children[i];
      if (ch.userData.spin) ch.rotation.z = time * ch.userData.spin;
    }
    this.orbitShards.forEach((sh, i) => {
      const a = sh.userData.baseAngle + Math.sin(time * 1.5 + i) * 0.12;
      sh.position.set(
        Math.sin(a) * 1.18,
        1.78 + Math.cos(a) * 0.58 + Math.sin(time * 3.1 + i * 1.4) * 0.08,
        -0.12
      );
      sh.rotation.y = time * 2.0 + i;
    });

    if (this.shieldBubble && this.shieldBubble.visible) {
      this.shieldBubble.scale.setScalar(1 + Math.sin(time * 3.6) * 0.035);
      this.shieldBubble.material.opacity = 0.22 + Math.sin(time * 3.6) * 0.06;
    }

    if (!isForgePreview && this.anim.state !== "idle") {
      this.anim.t += dt;
      const u = Math.min(1, this.anim.t / this.anim.dur);
      const dir = this.anim.targetPos.clone().sub(this.basePos);

      if (this.anim.state === "melee") {
        // Anticipation pullback -> explosive Hades dash -> aggressive forward slash lean -> spring back!
        if (u < 0.22) {
          const w = u / 0.22;
          px = -0.35 * w;
          rz = 0.12 * w;
          sx = 1.06; sy = 0.94;
        } else if (u < 0.62) {
          const s = (u - 0.22) / 0.40;
          const dash = Math.sin(s * Math.PI * 0.72);
          px = dir.x * 0.56 * dash;
          py = dir.y * 0.56 * dash + Math.sin(s * Math.PI) * 0.22;
          rz = -0.18 * Math.sin(s * Math.PI);
          sx = 1.0 + Math.sin(s * Math.PI) * 0.12;
          sy = 1.0 - Math.sin(s * Math.PI) * 0.06;
        } else {
          const r = (u - 0.62) / 0.38;
          px = dir.x * 0.44 * (1 - r);
          py = dir.y * 0.44 * (1 - r);
        }
      } else if (this.anim.state === "slam") {
        // Heavy high leap -> dramatic overhead smash!
        const dash = u < 0.48 ? u / 0.48 : u < 0.72 ? 1 : 1 - (u - 0.72) / 0.28;
        px = dir.x * 0.52 * dash;
        py = dir.y * 0.52 * dash + (u < 0.56 ? Math.sin((u / 0.56) * Math.PI) * 1.45 : 0);
        if (u < 0.48) { sx = 0.90; sy = 1.14; rz = 0.12; }
        else if (u < 0.72) { sx = 1.18; sy = 0.84; rz = -0.16; }
      } else if (this.anim.state === "cast") {
        const lift = Math.sin(u * Math.PI);
        py = lift * 0.42;
        sx = 1.0 - lift * 0.05;
        sy = 1.0 + lift * 0.08;
        rz = -0.05 * lift;
      } else if (this.anim.state === "buff") {
        const lift = Math.sin(u * Math.PI);
        py = lift * 0.26;
        sx = 1.0 + lift * 0.06;
        sy = 1.0 + lift * 0.06;
      } else if (this.anim.state === "hit") {
        const k = Math.sin(u * Math.PI);
        px = -0.45 * k;
        rz = 0.18 * k;
        sx = 0.92; sy = 1.06;
      }

      if (u >= 1) this.anim.state = "idle";
    }

    this.bodyRoot.position.set(px, py, pz);
    this.bodyRoot.scale.set(sx, sy, 1);
    this.bodyRoot.rotation.z = rz;

    // Grounded contact shadow tracks X/Y ground position & softens when leaping!
    const airScale = Math.max(0.55, 1 - Math.max(0, py) * 0.25);
    this.shadowMesh.position.set(px, 0.02, -0.05);
    this.shadowMesh.scale.setScalar(airScale);
    this.cloakAura.position.set(px, 0.03, -0.04);

    if (this.flashTimer > 0) {
      this.flashTimer = Math.max(0, this.flashTimer - dt);
      if (this.flashTimer === 0) this.spriteMat.color.set("#ffffff");
    }
  }
}
