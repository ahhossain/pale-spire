// PALE SPIRE — 5-Aspect Modular Vessel Generation System (Porcelain, Obsidian & Kintsugi Gold)
// Every Aspect physically changes the 3D Vessel AND grants a specific gameplay role!
//   1. MASK (Start)      -> 3D Porcelain Mask Silhouette + Passive
//   2. WEAPON (Start)    -> 3D Weapon + Combat Animation + Free Basic Attack (0 Aether, 1x/turn)
//   3. CLOAK (Start)     -> 3D Cloak + Accent Color + Utility Spell (1 Aether)
//   4. ARMOR (Climb)     -> 3D Sculpted Shoulders/Plate + Heavy / AoE Skill (2 Aether)
//   5. GAUNTLETS (Climb) -> 3D Glowing Gauntlets/Aura + Signature Finisher (3 Aether)

export const CODEX = {
  PHYSICAL: {
    name: "PHYSICAL DMG", color: "var(--c-phys)", category: "Damage Type",
    desc: "Weapon strikes that scale off ATK. Reduced by enemy ARMOR. Inflict SUNDER to shred ARMOR.",
    scaling: "Scales with ATK · Reduced by enemy ARMOR · Crits deal 150%",
    liveCalc: (ctx) => ctx?.unit
      ? `${ctx.unit.name} (${ctx.effArmor} ARMOR) takes ${ctx.physTakenPct}% of incoming PHYSICAL DMG.`
      : "Weapons like Venom Daggers and Basalt Maul scale off ATK."
  },
  MAGIC: {
    name: "MAGIC DMG", color: "var(--c-magic)", category: "Damage Type",
    desc: "Arcane, lightning, and kiln spells that scale off MAG. Reduced by enemy MR. Inflict HEX to shred MR.",
    scaling: "Scales with MAG · Reduced by enemy MR · Crits deal 150%",
    liveCalc: (ctx) => ctx?.unit
      ? `${ctx.unit.name} (${ctx.effMr} MR) takes ${ctx.magTakenPct}% of incoming MAGIC DMG.`
      : "Weapons like Lightning Rod and Cinder Staff scale off MAG."
  },
  "TRUE DMG": {
    name: "TRUE DMG", color: "var(--c-true)", category: "Damage Type",
    desc: "Pure unmitigated damage that completely bypasses ARMOR, MR, and SHIELD barriers.",
    scaling: "Deals 100% of its % stat value directly to HP",
    liveCalc: () => "POISON ticks, SHATTER blasts, and Finishers bypass all armor & wards."
  },
  ARMOR: {
    name: "ARMOR", color: "var(--c-sunder)", category: "Defense Stat",
    desc: "Reduces incoming PHYSICAL DMG. Lowered 35% by SUNDER.",
    scaling: "50 ARMOR = 33% less PHYSICAL DMG · 100 ARMOR = 50% less",
    liveCalc: (ctx) => ctx?.unit
      ? `${ctx.unit.name} (${ctx.effArmor} ARMOR): blocks ${ctx.physBlockedPct}% of PHYSICAL DMG.`
      : "Higher ARMOR softens physical hits and powers Iron Verdict."
  },
  MR: {
    name: "MAGIC RESIST (MR)", color: "var(--c-magic)", category: "Defense Stat",
    desc: "Reduces incoming MAGIC DMG (including BURN & CHAIN lightning). Lowered 35% by HEX.",
    scaling: "50 MR = 33% less MAGIC DMG · 100 MR = 50% less",
    liveCalc: (ctx) => ctx?.unit
      ? `${ctx.unit.name} (${ctx.effMr} MR): blocks ${ctx.magBlockedPct}% of MAGIC DMG.`
      : "Use HEX, PHYSICAL strikes, or TRUE DMG against high-MR enemies."
  },
  POISON: {
    name: "POISON", color: "var(--c-poison)", category: "Status · True DoT",
    desc: "Venom that eats straight through defenses. Deals 25% of your ATK as TRUE DMG per stack at the start of the enemy's turn (up to 6 stacks).",
    scaling: "25% ATK TRUE DMG per stack each turn (ignores ARMOR & MR)",
    liveCalc: (ctx) => {
      const stacks = ctx?.stacks || 1;
      const atk = ctx?.heroAtk || 28;
      const dmg = Math.max(2, Math.round(atk * 0.25 * stacks));
      return `${stacks} stack${stacks > 1 ? "s" : ""}: ${stacks * 25}% of ${atk} ATK = ${dmg} TRUE DMG per turn.`;
    }
  },
  BLEED: {
    name: "BLEED", color: "var(--c-bleed)", category: "Status · Physical DoT",
    desc: "Deals 35% of your ATK as PHYSICAL DMG per stack at the start of the enemy's turn (up to 5 stacks).",
    scaling: "35% ATK PHYSICAL DMG per stack each turn",
    liveCalc: (ctx) => {
      const stacks = ctx?.stacks || 1;
      const atk = ctx?.heroAtk || 28;
      const raw = Math.round(atk * 0.35 * stacks);
      if (!ctx?.unit) return `1 stack = 35% of ${atk} ATK (${raw} raw PHYSICAL DMG/turn).`;
      const finalDmg = Math.max(2, Math.round(raw * 100 / (100 + ctx.effArmor)));
      return `${ctx.unit.name} (${stacks}×): ${stacks * 35}% of ${atk} ATK = ${raw} raw → ${finalDmg} PHYSICAL DMG after ${ctx.effArmor} ARMOR.`;
    }
  },
  BURN: {
    name: "BURN", color: "var(--c-burn)", category: "Status · Magic DoT",
    desc: "Deals 35% of your MAG as MAGIC DMG per stack at the start of the enemy's turn (up to 5 stacks).",
    scaling: "35% MAG MAGIC DMG per stack each turn",
    liveCalc: (ctx) => {
      const stacks = ctx?.stacks || 1;
      const mag = ctx?.heroMag || 30;
      const raw = Math.round(mag * 0.35 * stacks);
      if (!ctx?.unit) return `1 stack = 35% of ${mag} MAG (${raw} raw MAGIC DMG/turn).`;
      const finalDmg = Math.max(2, Math.round(raw * 100 / (100 + ctx.effMr)));
      return `${ctx.unit.name} (${stacks}×): ${stacks * 35}% of ${mag} MAG = ${raw} raw → ${finalDmg} MAGIC DMG after ${ctx.effMr} MR.`;
    }
  },
  CHAIN: {
    name: "CHAIN", color: "var(--c-chain)", category: "Lightning Arc",
    desc: "Arcs of kintsugi lightning leap from your primary target to another living enemy for 50% MAG MAGIC DMG.",
    scaling: "Bounces to another foe for 50% MAG MAGIC DMG",
    liveCalc: (ctx) => {
      const mag = ctx?.heroMag || 30;
      return `Chain bounce = 50% of ${mag} MAG (${Math.round(mag * 0.5)} raw MAGIC DMG).`;
    }
  },
  FROST: {
    name: "FROST", color: "var(--c-frost)", category: "Status · Combo Primer",
    desc: "Chills an enemy for a detonation. Hit with Quake Slam for SHATTER (+120% ATK TRUE DMG) or Ember Wave for MELT (175% Crit).",
    scaling: "Consumed on SHATTER (+120% ATK TRUE) or MELT (175% Crit)",
    liveCalc: () => "Prime FROST with Rime Shroud, then detonate with heavy Armor skills."
  },
  SHATTER: {
    name: "SHATTER", color: "var(--c-frost)", category: "Combo Detonation",
    desc: "Consumes FROST when struck by a heavy impact to blast bonus TRUE DMG.",
    scaling: "+120% ATK TRUE DMG (ignores ARMOR & MR)",
    liveCalc: (ctx) => {
      const atk = ctx?.heroAtk || 28;
      return `120% of ${atk} ATK = ${Math.round(atk * 1.2)} TRUE DMG.`;
    }
  },
  MELT: {
    name: "MELT", color: "var(--c-burn)", category: "Combo Detonation",
    desc: "Consumes FROST when struck by fire for 175% damage and a guaranteed 150% Crit!",
    scaling: "175% × 150% Crit (262% total MAGIC DMG)",
    liveCalc: () => "Ember Plate hitting a FROST foe triggers an explosive guaranteed Crit."
  },
  SUNDER: {
    name: "SUNDER", color: "var(--c-sunder)", category: "Debuff · Armor Shred",
    desc: "Cracks obsidian plating, lowering enemy ARMOR by 35% for 2 turns.",
    scaling: "Enemy ARMOR reduced by 35% (2 turns)",
    liveCalc: (ctx) => ctx?.unit
      ? `${ctx.unit.name}: ${ctx.unit.armor} ARMOR → ${Math.round(ctx.unit.armor * 0.65)} ARMOR.`
      : "Great before Twin Cleave or Blight Nova."
  },
  HEX: {
    name: "HEX", color: "var(--c-hex)", category: "Debuff · MR Shred",
    desc: "Weakens arcane wards, lowering enemy MR by 35% for 2 turns.",
    scaling: "Enemy MR reduced by 35% (2 turns)",
    liveCalc: (ctx) => ctx?.unit
      ? `${ctx.unit.name}: ${ctx.unit.mr} MR → ${Math.round(ctx.unit.mr * 0.65)} MR.`
      : "Great before Lightning Rod, Cinder Staff, or Chain Storm."
  },
  MARK: {
    name: "MARK", color: "var(--c-gold)", category: "Debuff · Target Focus",
    desc: "Exposes a glowing kintsugi fault. The very next hit deals +35% damage, then consumes MARK.",
    scaling: "Next hit deals 135% damage",
    liveCalc: () => "Apply MARK right before a big heavy skill or multi-hit finisher."
  },
  POISE: {
    name: "POISE", color: "var(--c-poise)", category: "Guard Gauge",
    desc: "Diamond guard pips beneath enemies. Breaking all POISE stuns them for 1 turn and makes them take +35% damage.",
    scaling: "0 POISE → Stunned 1 turn & takes 135% damage",
    liveCalc: (ctx) => ctx?.unit ? `${ctx.unit.name} has ${ctx.unit.poise}/${ctx.unit.maxPoise} POISE left.` : "Utility and Heavy skills deal 2–3 POISE damage."
  },
  SHIELD: {
    name: "SHIELD", color: "var(--c-shield)", category: "Protective Barrier",
    desc: "Absorbs incoming PHYSICAL and MAGIC damage before HP drops. Bypassed by TRUE DMG.",
    scaling: "Blocks damage after ARMOR / MR mitigation",
    liveCalc: () => "Persists until broken or refreshed by your Cloak/Mask."
  },
  GRIT: {
    name: "GRIT", color: "var(--c-phys)", category: "Passive Stack",
    desc: "Gained when taking hits or breaking POISE (max 4). Each stack gives +10% ATK & +15% ARMOR. At 4 GRIT, your next attack deals +35% bonus TRUE DMG!",
    scaling: "+10% ATK & +15% ARMOR per stack · Max 4 stacks",
    liveCalc: (ctx) => {
      const g = ctx?.grit || 0;
      return `Current GRIT: ${g}/4 (+${g * 10}% ATK, +${g * 15}% ARMOR).`;
    }
  }
};

// ===== 1. MASKS (Start) -> 3D Porcelain Mask Silhouette + Passive =====
export const MASKS = [
  {
    id: "mask_horned",
    name: "Horned War-Mask",
    subtitle: "Iron Grit Passive",
    icon: "mask",
    build: "heavy",
    maskStyle: "horned",
    stats: { maxHp: 30, atk: 5, armor: 10 },
    passive: {
      id: "iron_grit",
      name: "Iron Grit",
      desc: "Taking hits or breaking POISE builds GRIT (max 4: +10% ATK & +15% ARMOR each). At 4 GRIT, next hit adds +35% TRUE DMG."
    }
  },
  {
    id: "mask_halo",
    name: "Crescent Halo-Mask",
    subtitle: "Runic Echo Passive",
    icon: "crown",
    build: "tall",
    maskStyle: "halo",
    stats: { maxHp: 12, mag: 6, mr: 10, crit: 0.05 },
    passive: {
      id: "runic_echo",
      name: "Runic Echo",
      desc: "Hitting a HEX or FROST enemy refunds +1 Aether (1×/turn) and fires a 45% MAG TRUE DMG kintsugi spark."
    }
  },
  {
    id: "mask_vigil",
    name: "Weeping Vigil-Mask",
    subtitle: "Vigil Ward Passive",
    icon: "mask",
    build: "tall",
    maskStyle: "weeping",
    stats: { maxHp: 22, mag: 4, armor: 8, mr: 12 },
    passive: {
      id: "vigil_ward",
      name: "Vigil Ward",
      desc: "Start combat with 20% Max HP as SHIELD. Casting any Utility skill fires a 55% MAG MAGIC spark at the weakest enemy."
    }
  },
  {
    id: "mask_beak",
    name: "Beaked Plague-Mask",
    subtitle: "Toxic Catalyst Passive",
    icon: "hex",
    build: "agile",
    maskStyle: "beak",
    stats: { maxHp: 16, atk: 5, mag: 3, crit: 0.08 },
    passive: {
      id: "toxic_catalyst",
      name: "Toxic Catalyst",
      desc: "Deal +8% more damage for every POISON, BLEED, or BURN stack on your target (up to +48%)."
    }
  }
];

// ===== 2. WEAPONS (Start) -> 3D Weapon + Animation + Free Basic Attack (0 Aether, 1x/turn) =====
export const WEAPONS = [
  {
    id: "wpn_daggers",
    name: "Venom Daggers",
    subtitle: "2 Hits + Poison Each",
    icon: "daggers",
    weaponStyle: "daggers",
    accentHint: "#62b58f",
    stats: { atk: 14, crit: 0.08 },
    skill: {
      id: "fang_flurry", name: "Fang Flurry", icon: "daggers", kind: "BASIC", cost: 0,
      dmgType: "PHYS", scale: "atk", mult: 0.55, hits: 2, poise: 1, target: "single",
      applyPerHit: ["POISON"],
      desc: "Free Basic (1×/turn). Strikes twice for 55% ATK PHYSICAL DMG each hit and inflicts POISON on every hit."
    }
  },
  {
    id: "wpn_rod",
    name: "Lightning Rod",
    subtitle: "Arcs & Chains Magic",
    icon: "lightning",
    weaponStyle: "rod",
    accentHint: "#7ad4e6",
    stats: { mag: 16, crit: 0.06 },
    skill: {
      id: "arc_bolt", name: "Arc Bolt", icon: "lightning", kind: "BASIC", cost: 0,
      dmgType: "MAGIC", scale: "mag", mult: 0.9, hits: 1, poise: 1, target: "single",
      chainMult: 0.5,
      desc: "Free Basic (1×/turn). Deals 90% MAG MAGIC DMG and triggers CHAIN lightning to another foe for 50% MAG MAGIC DMG."
    }
  },
  {
    id: "wpn_cinder",
    name: "Cinder Staff",
    subtitle: "Molten Burn Cast",
    icon: "staff",
    weaponStyle: "staff",
    accentHint: "#e0874f",
    stats: { mag: 15, maxHp: 10 },
    skill: {
      id: "ash_sear", name: "Ash Sear", icon: "staff", kind: "BASIC", cost: 0,
      dmgType: "MAGIC", scale: "mag", mult: 0.95, hits: 1, poise: 1, target: "single",
      apply: ["BURN"],
      desc: "Free Basic (1×/turn). Blasts for 95% MAG MAGIC DMG and stacks BURN (35% MAG MAGIC DMG per turn)."
    }
  },
  {
    id: "wpn_maul",
    name: "Basalt War-Maul",
    subtitle: "2 Heavy Hits + Bleed",
    icon: "maul",
    weaponStyle: "maul",
    accentHint: "#c9625d",
    stats: { atk: 15, armor: 6 },
    skill: {
      id: "twin_cleave", name: "Twin Cleave", icon: "maul", kind: "BASIC", cost: 0,
      dmgType: "PHYS", scale: "atk", mult: 0.6, hits: 2, poise: 1, target: "single",
      apply: ["BLEED"],
      desc: "Free Basic (1×/turn). Swings twice for 60% ATK PHYSICAL DMG each hit (120% total) and stacks BLEED."
    }
  }
];

// ===== 3. CLOAKS (Start) -> 3D Cloak + Accent Color + Utility Spell (1 Aether) =====
export const CLOAKS = [
  {
    id: "clk_vigil",
    name: "Vigil Censer-Mantle",
    subtitle: "Shield + ARM/MR Utility",
    icon: "cloak",
    cloakStyle: "censer",
    accentColor: "#6da88c",
    stats: { maxHp: 18, armor: 8, mr: 10 },
    skill: {
      id: "vigil_aegis", name: "Vigil Aegis", icon: "armor", kind: "UTILITY", cost: 1,
      dmgType: "SUP", scale: "mag", mult: 0, hits: 0, poise: 0, target: "self",
      selfWardBestRatio: 1.0, grantSanctuary: 2, selfHealRatio: 0.14,
      desc: "Utility (1 Aether). Grants 100% MAG (or ARMOR) as SHIELD, heals 14% Max HP, and grants +25% ARMOR & +25% MR (2t)."
    }
  },
  {
    id: "clk_rime",
    name: "Rime-Opal Shroud",
    subtitle: "Frost + Shield Utility",
    icon: "frost",
    cloakStyle: "collared",
    accentColor: "#78c8dc",
    stats: { mag: 6, mr: 12 },
    skill: {
      id: "rime_bind", name: "Rime Bind", icon: "frost", kind: "UTILITY", cost: 1,
      dmgType: "MAGIC", scale: "mag", mult: 0.9, hits: 1, poise: 2, target: "single",
      apply: ["FROST"], selfWardMagRatio: 0.6,
      desc: "Utility (1 Aether). Deals 90% MAG MAGIC DMG, inflicts FROST (2 POISE), and grants 60% MAG as SHIELD."
    }
  },
  {
    id: "clk_hex",
    name: "Ash-Veil Cape",
    subtitle: "Hex + Mark Utility",
    icon: "hex",
    cloakStyle: "tattered",
    accentColor: "#a887c7",
    stats: { atk: 4, mag: 6, crit: 0.05 },
    skill: {
      id: "hollow_hex", name: "Hollow Hex", icon: "hex", kind: "UTILITY", cost: 1,
      dmgType: "MAGIC", scale: "mag", mult: 0.85, hits: 1, poise: 2, target: "single",
      apply: ["HEX", "MARK"],
      desc: "Utility (1 Aether). Deals 85% MAG MAGIC DMG, inflicts HEX (-35% MR) & MARK (+35% next hit), and breaks 2 POISE."
    }
  },
  {
    id: "clk_kiln",
    name: "Kiln-Guard Cape",
    subtitle: "Sunder + Grit Utility",
    icon: "sunder",
    cloakStyle: "heavy",
    accentColor: "#c86058",
    stats: { atk: 6, armor: 10 },
    skill: {
      id: "sunder_step", name: "Sunder Step", icon: "sunder", kind: "UTILITY", cost: 1,
      dmgType: "PHYS", scale: "atk", mult: 1.0, hits: 1, poise: 2, target: "single",
      apply: ["SUNDER"], gainGrit: 1,
      desc: "Utility (1 Aether). Strikes for 100% ATK PHYSICAL DMG, inflicts SUNDER (-35% ARMOR), breaks 2 POISE, and gains +1 GRIT."
    }
  }
];

// ===== 4. ARMOR / PAULDRONS (Unlocked as Climb Spoils!) -> 3D Armor + Heavy/AoE Skill (2 Aether) =====
export const ARMORS = [
  {
    id: "arm_quake",
    name: "Quake Pauldrons",
    subtitle: "Heavy Shatter Slam",
    icon: "armor",
    armorStyle: "basalt_heavy",
    stats: { maxHp: 28, atk: 7, armor: 16 },
    skill: {
      id: "quake_slam", name: "Quake Slam", icon: "maul", kind: "SKILL", cost: 2,
      dmgType: "PHYS", scale: "atk", mult: 1.65, hits: 1, poise: 3, target: "single",
      heavy: true, shattersFrost: true,
      desc: "Heavy (2 Aether). Deals 165% ATK PHYSICAL DMG (3 POISE). Consumes FROST to trigger SHATTER (+120% ATK TRUE DMG)."
    }
  },
  {
    id: "arm_ember",
    name: "Ember Kiln-Plate",
    subtitle: "All-Enemies Melt Wave",
    icon: "nova",
    armorStyle: "ember_collar",
    stats: { maxHp: 20, mag: 9, mr: 14 },
    skill: {
      id: "ember_wave", name: "Ember Wave", icon: "nova", kind: "SKILL", cost: 2,
      dmgType: "MAGIC", scale: "mag", mult: 1.15, hits: 1, poise: 1, target: "all",
      apply: ["BURN"], meltsFrost: true, heavy: true,
      desc: "AoE (2 Aether). Deals 115% MAG MAGIC DMG + BURN to ALL enemies. Consumes FROST for 175% MELT Crit!"
    }
  },
  {
    id: "arm_blight",
    name: "Venom Carapace",
    subtitle: "All-Enemies Poison Nova",
    icon: "sunder",
    armorStyle: "spiked_jade",
    stats: { maxHp: 22, atk: 8, armor: 12, crit: 0.06 },
    skill: {
      id: "blight_nova", name: "Blight Nova", icon: "nova", kind: "SKILL", cost: 2,
      dmgType: "PHYS", scale: "atk", mult: 0.95, hits: 1, poise: 1, target: "all",
      apply: ["POISON", "SUNDER"], heavy: true,
      desc: "AoE (2 Aether). Sweeps ALL enemies for 95% ATK PHYSICAL DMG, inflicting POISON and SUNDER to every foe."
    }
  }
];

// ===== 5. GAUNTLETS (Unlocked as Climb Spoils!) -> 3D Glowing Gauntlets + Signature Finisher (3 Aether) =====
export const GAUNTLETS = [
  {
    id: "gnt_tempest",
    name: "Tempest Grips",
    subtitle: "5 Random Lightning Strikes",
    icon: "lightning",
    gauntletStyle: "tempest_rings",
    stats: { mag: 10, crit: 0.08 },
    skill: {
      id: "chain_storm", name: "Chain Storm", icon: "lightning", kind: "ULT", cost: 3,
      dmgType: "MAGIC", scale: "mag", mult: 0.65, hits: 5, poise: 1, target: "random",
      heavy: true,
      desc: "Finisher (3 Aether). Unleashes 5 random lightning bolts across enemies, each dealing 65% MAG MAGIC DMG (1 POISE each)."
    }
  },
  {
    id: "gnt_verdict",
    name: "Verdict Gauntlets",
    subtitle: "Armor True DMG Finisher",
    icon: "gauntlets",
    gauntletStyle: "gilded_fists",
    stats: { atk: 10, armor: 14 },
    skill: {
      id: "iron_verdict", name: "Iron Verdict", icon: "crown", kind: "ULT", cost: 3,
      dmgType: "TRUE", scale: "atk", mult: 1.2, hits: 1, poise: 2, target: "single",
      armorTrueRatio: 0.9, selfWardArmorRatio: 0.75, heavy: true,
      desc: "Finisher (3 Aether). Deals 120% ATK PHYSICAL + 90% ARMOR TRUE DMG, and grants 75% ARMOR as SHIELD."
    }
  },
  {
    id: "gnt_rift",
    name: "Pale Rift Bracers",
    subtitle: "Status Detonation Finisher",
    icon: "rift",
    gauntletStyle: "orbit_bracers",
    stats: { mag: 10, mr: 10, crit: 0.06 },
    skill: {
      id: "pale_rift", name: "Pale Rift", icon: "rift", kind: "ULT", cost: 3,
      dmgType: "TRUE", scale: "mag", mult: 1.25, hits: 1, poise: 2, target: "single",
      perStatusMagRatio: 0.45, heavy: true,
      desc: "Finisher (3 Aether). Deals 125% MAG MAGIC DMG + 45% MAG TRUE DMG for every status stack on the target."
    }
  }
];

export const HERO_BASE = {
  maxHp: 130,
  atk: 18,
  mag: 18,
  armor: 16,
  mr: 16,
  crit: 0.12
};

export const VESSEL_TITLES = [
  "Kiln-Bound", "Gilded", "Fractured", "Ashen", "Vigilant", "Salt-Worn", "Hollow-Touched", "Shattered"
];
export const VESSEL_NAMES = [
  "Kael", "Vesper", "Orin", "Maren", "Thane", "Sera", "Cinder", "Nyx", "Bram", "Lyra", "Sola"
];

export const ENEMIES = {
  hound: {
    id: "hound",
    name: "Crag-Hound",
    rigType: "hound",
    maxHp: 96,
    atk: 20,
    armor: 22,
    mr: 10,
    poise: 3,
    shards: 50,
    intents: [
      { type: "atk", dmgType: "PHYS", mult: 0.85, label: "⚔ 85% REND" },
      { type: "atk", dmgType: "PHYS", mult: 1.15, label: "⚔ 115% POUNCE" }
    ]
  },
  cantor: {
    id: "cantor",
    name: "Hollow Cantor",
    rigType: "cantor",
    maxHp: 82,
    atk: 20,
    armor: 10,
    mr: 44,
    poise: 3,
    shards: 55,
    intents: [
      { type: "atk", dmgType: "MAGIC", mult: 0.8, label: "✦ 80% DIRGE" },
      { type: "ward", amtRatio: 0.55, label: "🛡 +SALT WARD" },
      { type: "atk", dmgType: "MAGIC", mult: 1.1, label: "✦ 110% HEX BOLT" }
    ]
  }
};

export const FLOOR_WAVES = [
  {
    floor: 1,
    name: "Floor 1 · Obsidian Approach",
    enemies: ["hound", "cantor"],
    bonusShards: 35
  },
  {
    floor: 2,
    name: "Floor 2 · Shattered Promenade (Test Your New Aspect!)",
    enemies: ["hound", "hound", "cantor"],
    bonusShards: 65
  }
];
