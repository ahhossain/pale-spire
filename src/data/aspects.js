// PALE SPIRE — Full 6-Floor Roguelike Data (Porcelain, Obsidian & Kintsugi Gold)
// 5 Modular 3D Aspects + 16 Tiered Salt-Ledger Relics + 5 Articulated Enemies + 6-Floor Branching Spire
// Every number scales cleanly as a % of ATK, MAG, ARMOR, MR, or Max HP!

export const CODEX = {
  PHYSICAL: {
    name: "PHYSICAL DMG", color: "var(--c-phys)", category: "Damage Type",
    desc: "Weapon strikes that scale off ATK. Reduced by enemy ARMOR. Inflict SUNDER to shred ARMOR.",
    scaling: "Scales with ATK · Reduced by enemy ARMOR · Crits deal 150%",
    liveCalc: (ctx) => ctx?.unit
      ? `${ctx.unit.name} (${ctx.effArmor} ARMOR) takes ${ctx.physTakenPct}% of incoming PHYSICAL DMG.`
      : "Weapons like Venom Daggers, Basalt Maul, and Obsidian Glaive scale off ATK."
  },
  MAGIC: {
    name: "MAGIC DMG", color: "var(--c-magic)", category: "Damage Type",
    desc: "Arcane, lightning, and kiln spells that scale off MAG. Reduced by enemy MR. Inflict HEX to shred MR.",
    scaling: "Scales with MAG · Reduced by enemy MR · Crits deal 150%",
    liveCalc: (ctx) => ctx?.unit
      ? `${ctx.unit.name} (${ctx.effMr} MR) takes ${ctx.magTakenPct}% of incoming MAGIC DMG.`
      : "Weapons like Lightning Rod, Cinder Staff, and Censer-Flail scale off MAG."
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
      : "Higher ARMOR softens physical hits and powers Iron Verdict & Gilded Bastion."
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
      : "Great against high-ARMOR foes like the Monolith Warden."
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
    liveCalc: () => "Persists until broken or refreshed by your Cloak/Relics."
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

// ===== 1. MASKS (6) -> 3D Porcelain Mask Silhouette + Passive =====
export const MASKS = [
  {
    id: "mask_horned",
    name: "Horned War-Mask",
    subtitle: "Iron Grit Passive",
    icon: "mask",
    build: "heavy",
    maskStyle: "horned",
    stats: { maxHp: 32, atk: 5, armor: 10 },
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
    stats: { maxHp: 14, mag: 6, mr: 10, crit: 0.05 },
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
    stats: { maxHp: 24, mag: 4, armor: 8, mr: 12 },
    passive: {
      id: "vigil_ward",
      name: "Vigil Ward",
      desc: "Start combat with 22% Max HP as SHIELD. Casting any Utility skill fires a 55% MAG MAGIC spark at the weakest enemy."
    }
  },
  {
    id: "mask_beak",
    name: "Beaked Plague-Mask",
    subtitle: "Toxic Catalyst Passive",
    icon: "hex",
    build: "agile",
    maskStyle: "beak",
    stats: { maxHp: 18, atk: 5, mag: 3, crit: 0.08 },
    passive: {
      id: "toxic_catalyst",
      name: "Toxic Catalyst",
      desc: "Deal +8% more damage for every POISON, BLEED, or BURN stack on your target (up to +48%)."
    }
  },
  {
    id: "mask_crowned",
    name: "Sovereign Visage",
    subtitle: "Gilded Dominance",
    icon: "boss",
    build: "tall",
    maskStyle: "crowned",
    stats: { maxHp: 22, atk: 4, mag: 4, crit: 0.10 },
    passive: {
      id: "gilded_dominance",
      name: "Gilded Dominance",
      desc: "Landing a Critical Hit or breaking POISE refunds +1 Aether (1×/turn) and heals 8% Max HP."
    }
  },
  {
    id: "mask_split",
    name: "Twin-Face Mask",
    subtitle: "Dual Harmony Passive",
    icon: "rift",
    build: "agile",
    maskStyle: "split",
    stats: { maxHp: 18, atk: 5, mag: 5, armor: 6, mr: 6 },
    passive: {
      id: "dual_harmony",
      name: "Dual Harmony",
      desc: "Alternating between PHYSICAL and MAGIC attacks deals +25% bonus damage and triggers a 35% ATK/MAG TRUE DMG spark."
    }
  }
];

// ===== 2. WEAPONS (6) -> 3D Weapon + Animation + Free Basic Attack (0 Aether, 1x/turn) =====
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
      dmgType: "PHYS", scale: "atk", mult: 0.58, hits: 2, poise: 1, target: "single",
      applyPerHit: ["POISON"],
      desc: "Free Basic (1×/turn). Strikes twice for 58% ATK PHYSICAL DMG each hit and inflicts POISON on every hit."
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
      dmgType: "MAGIC", scale: "mag", mult: 0.92, hits: 1, poise: 1, target: "single",
      chainMult: 0.55,
      desc: "Free Basic (1×/turn). Deals 92% MAG MAGIC DMG and triggers CHAIN lightning to another foe for 55% MAG MAGIC DMG."
    }
  },
  {
    id: "wpn_cinder",
    name: "Cinder Staff",
    subtitle: "Molten Burn Cast",
    icon: "staff",
    weaponStyle: "staff",
    accentHint: "#e0874f",
    stats: { mag: 15, maxHp: 12 },
    skill: {
      id: "ash_sear", name: "Ash Sear", icon: "staff", kind: "BASIC", cost: 0,
      dmgType: "MAGIC", scale: "mag", mult: 0.98, hits: 1, poise: 1, target: "single",
      apply: ["BURN"],
      desc: "Free Basic (1×/turn). Blasts for 98% MAG MAGIC DMG and stacks BURN (35% MAG MAGIC DMG per turn)."
    }
  },
  {
    id: "wpn_maul",
    name: "Basalt War-Maul",
    subtitle: "2 Heavy Hits + Bleed",
    icon: "maul",
    weaponStyle: "maul",
    accentHint: "#c9625d",
    stats: { atk: 15, armor: 7 },
    skill: {
      id: "twin_cleave", name: "Twin Cleave", icon: "maul", kind: "BASIC", cost: 0,
      dmgType: "PHYS", scale: "atk", mult: 0.62, hits: 2, poise: 1, target: "single",
      apply: ["BLEED"],
      desc: "Free Basic (1×/turn). Swings twice for 62% ATK PHYSICAL DMG each hit (124% total) and stacks BLEED."
    }
  },
  {
    id: "wpn_glaive",
    name: "Obsidian Glaive",
    subtitle: "Sunder + 2 Poise Sweep",
    icon: "glaive",
    weaponStyle: "glaive",
    accentHint: "#d4a656",
    stats: { atk: 16, crit: 0.05 },
    skill: {
      id: "sunder_sweep", name: "Sunder Sweep", icon: "glaive", kind: "BASIC", cost: 0,
      dmgType: "PHYS", scale: "atk", mult: 1.08, hits: 1, poise: 2, target: "single",
      apply: ["SUNDER"],
      desc: "Free Basic (1×/turn). Cleaves for 108% ATK PHYSICAL DMG, inflicts SUNDER (-35% ARMOR), and breaks 2 POISE."
    }
  },
  {
    id: "wpn_flail",
    name: "Vigil Censer-Flail",
    subtitle: "Magic Strike + Heal",
    icon: "flail",
    weaponStyle: "flail",
    accentHint: "#73b896",
    stats: { mag: 14, maxHp: 14, mr: 8 },
    skill: {
      id: "censer_toll", name: "Censer Toll", icon: "flail", kind: "BASIC", cost: 0,
      dmgType: "MAGIC", scale: "mag", mult: 0.90, hits: 1, poise: 1, target: "single",
      selfHealRatio: 0.09, selfWardMagRatio: 0.35,
      desc: "Free Basic (1×/turn). Strikes for 90% MAG MAGIC DMG, heals 9% Max HP, and grants 35% MAG as SHIELD."
    }
  }
];

// ===== 3. CLOAKS (5) -> 3D Cloak + Accent Color + Utility Spell (1 Aether) =====
export const CLOAKS = [
  {
    id: "clk_vigil",
    name: "Vigil Censer-Mantle",
    subtitle: "Shield + ARM/MR Utility",
    icon: "cloak",
    cloakStyle: "censer",
    accentColor: "#6da88c",
    stats: { maxHp: 20, armor: 8, mr: 10 },
    skill: {
      id: "vigil_aegis", name: "Vigil Aegis", icon: "armor", kind: "UTILITY", cost: 1,
      dmgType: "SUP", scale: "mag", mult: 0, hits: 0, poise: 0, target: "self",
      selfWardBestRatio: 1.05, grantSanctuary: 2, selfHealRatio: 0.15,
      desc: "Utility (1 Aether). Grants 105% MAG (or ARMOR) as SHIELD, heals 15% Max HP, and grants +25% ARMOR & +25% MR (2t)."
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
      dmgType: "MAGIC", scale: "mag", mult: 0.92, hits: 1, poise: 2, target: "single",
      apply: ["FROST"], selfWardMagRatio: 0.65,
      desc: "Utility (1 Aether). Deals 92% MAG MAGIC DMG, inflicts FROST (2 POISE), and grants 65% MAG as SHIELD."
    }
  },
  {
    id: "clk_hex",
    name: "Ash-Veil Cape",
    subtitle: "Hex + Mark Utility",
    icon: "hex",
    cloakStyle: "tattered",
    accentColor: "#a887c7",
    stats: { atk: 4, mag: 6, crit: 0.06 },
    skill: {
      id: "hollow_hex", name: "Hollow Hex", icon: "hex", kind: "UTILITY", cost: 1,
      dmgType: "MAGIC", scale: "mag", mult: 0.88, hits: 1, poise: 2, target: "single",
      apply: ["HEX", "MARK"],
      desc: "Utility (1 Aether). Deals 88% MAG MAGIC DMG, inflicts HEX (-35% MR) & MARK (+35% next hit), and breaks 2 POISE."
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
      dmgType: "PHYS", scale: "atk", mult: 1.05, hits: 1, poise: 2, target: "single",
      apply: ["SUNDER"], gainGrit: 1,
      desc: "Utility (1 Aether). Strikes for 105% ATK PHYSICAL DMG, inflicts SUNDER (-35% ARMOR), breaks 2 POISE, and gains +1 GRIT."
    }
  },
  {
    id: "clk_tempest",
    name: "Tempest Shawl",
    subtitle: "Chain + Focus Utility",
    icon: "wings",
    cloakStyle: "mantle_wings",
    accentColor: "#d9b366",
    stats: { atk: 4, mag: 6, crit: 0.08 },
    skill: {
      id: "gale_surge", name: "Gale Surge", icon: "wings", kind: "UTILITY", cost: 1,
      dmgType: "MAGIC", scale: "mag", mult: 0.82, hits: 1, poise: 1, target: "single",
      chainMult: 0.55, grantFocus: 2, nextTurnAether: 1,
      desc: "Utility (1 Aether). Deals 82% MAG MAGIC DMG + CHAIN bounce, grants +25% CRIT (2t), and banks +1 Aether for next turn."
    }
  }
];

// ===== 4. ARMOR / PAULDRONS (4) -> 3D Sculpted Shoulders + Heavy / AoE Skill (2 Aether) =====
export const ARMORS = [
  {
    id: "arm_quake",
    name: "Quake Pauldrons",
    subtitle: "Heavy Shatter Slam",
    icon: "armor",
    armorStyle: "basalt_heavy",
    price: 115,
    stats: { maxHp: 30, atk: 8, armor: 16 },
    skill: {
      id: "quake_slam", name: "Quake Slam", icon: "maul", kind: "SKILL", cost: 2,
      dmgType: "PHYS", scale: "atk", mult: 1.7, hits: 1, poise: 3, target: "single",
      heavy: true, shattersFrost: true,
      desc: "Heavy (2 Aether). Deals 170% ATK PHYSICAL DMG (3 POISE). Consumes FROST to trigger SHATTER (+120% ATK TRUE DMG)."
    }
  },
  {
    id: "arm_ember",
    name: "Ember Kiln-Plate",
    subtitle: "All-Enemies Melt Wave",
    icon: "nova",
    armorStyle: "ember_collar",
    price: 115,
    stats: { maxHp: 22, mag: 10, mr: 14 },
    skill: {
      id: "ember_wave", name: "Ember Wave", icon: "nova", kind: "SKILL", cost: 2,
      dmgType: "MAGIC", scale: "mag", mult: 1.2, hits: 1, poise: 1, target: "all",
      apply: ["BURN"], meltsFrost: true, heavy: true,
      desc: "AoE (2 Aether). Deals 120% MAG MAGIC DMG + BURN to ALL enemies. Consumes FROST for 175% MELT Crit!"
    }
  },
  {
    id: "arm_blight",
    name: "Venom Carapace",
    subtitle: "All-Enemies Poison Nova",
    icon: "sunder",
    armorStyle: "spiked_jade",
    price: 115,
    stats: { maxHp: 24, atk: 9, armor: 12, crit: 0.06 },
    skill: {
      id: "blight_nova", name: "Blight Nova", icon: "nova", kind: "SKILL", cost: 2,
      dmgType: "PHYS", scale: "atk", mult: 1.0, hits: 1, poise: 1, target: "all",
      apply: ["POISON", "SUNDER"], heavy: true,
      desc: "AoE (2 Aether). Sweeps ALL enemies for 100% ATK PHYSICAL DMG, inflicting POISON and SUNDER to every foe."
    }
  },
  {
    id: "arm_aegis",
    name: "Porcelain Aegis-Plate",
    subtitle: "Armor True AoE + Shield",
    icon: "armor",
    armorStyle: "porcelain_aegis",
    price: 125,
    stats: { maxHp: 34, armor: 20, mr: 14 },
    skill: {
      id: "gilded_bastion", name: "Gilded Bastion", icon: "armor", kind: "SKILL", cost: 2,
      dmgType: "TRUE", scale: "armor", mult: 1.15, hits: 1, poise: 2, target: "all",
      selfWardArmorRatio: 1.15, heavy: true,
      desc: "AoE (2 Aether). Blasts ALL enemies for 115% ARMOR TRUE DMG (2 POISE) and grants 115% ARMOR as SHIELD."
    }
  }
];

// ===== 5. GAUNTLETS (4) -> 3D Glowing Gauntlets + Signature Finisher (3 Aether) =====
export const GAUNTLETS = [
  {
    id: "gnt_tempest",
    name: "Tempest Grips",
    subtitle: "5 Random Lightning Strikes",
    icon: "lightning",
    gauntletStyle: "tempest_rings",
    price: 145,
    stats: { mag: 11, crit: 0.08 },
    skill: {
      id: "chain_storm", name: "Chain Storm", icon: "lightning", kind: "ULT", cost: 3,
      dmgType: "MAGIC", scale: "mag", mult: 0.68, hits: 5, poise: 1, target: "random",
      heavy: true,
      desc: "Finisher (3 Aether). Unleashes 5 random lightning bolts across enemies, each dealing 68% MAG MAGIC DMG (1 POISE each)."
    }
  },
  {
    id: "gnt_verdict",
    name: "Verdict Gauntlets",
    subtitle: "Armor True DMG Finisher",
    icon: "gauntlets",
    gauntletStyle: "gilded_fists",
    price: 145,
    stats: { atk: 11, armor: 16 },
    skill: {
      id: "iron_verdict", name: "Iron Verdict", icon: "crown", kind: "ULT", cost: 3,
      dmgType: "TRUE", scale: "atk", mult: 1.25, hits: 1, poise: 2, target: "single",
      armorTrueRatio: 0.95, selfWardArmorRatio: 0.80, heavy: true,
      desc: "Finisher (3 Aether). Deals 125% ATK PHYSICAL + 95% ARMOR TRUE DMG, and grants 80% ARMOR as SHIELD."
    }
  },
  {
    id: "gnt_rift",
    name: "Pale Rift Bracers",
    subtitle: "Status Detonation Finisher",
    icon: "rift",
    gauntletStyle: "orbit_bracers",
    price: 145,
    stats: { mag: 11, mr: 12, crit: 0.06 },
    skill: {
      id: "pale_rift", name: "Pale Rift", icon: "rift", kind: "ULT", cost: 3,
      dmgType: "TRUE", scale: "mag", mult: 1.30, hits: 1, poise: 2, target: "single",
      perStatusMagRatio: 0.50, heavy: true,
      desc: "Finisher (3 Aether). Deals 130% MAG MAGIC DMG + 50% MAG TRUE DMG for every status stack on the target."
    }
  },
  {
    id: "gnt_viper",
    name: "Viper Fang-Claws",
    subtitle: "4 Random Poison+Bleed Hits",
    icon: "daggers",
    gauntletStyle: "venom_claws",
    price: 145,
    stats: { atk: 11, crit: 0.10 },
    skill: {
      id: "kintsugi_flurry", name: "Kintsugi Flurry", icon: "daggers", kind: "ULT", cost: 3,
      dmgType: "PHYS", scale: "atk", mult: 0.65, hits: 4, poise: 1, target: "random",
      applyPerHit: ["POISON", "BLEED"], heavy: true,
      desc: "Finisher (3 Aether). Strikes random foes 4 times for 65% ATK PHYSICAL DMG each, stacking POISON & BLEED on every hit."
    }
  }
];

// ===== 16 TIERED SALT-LEDGER RELICS (Common -> Rare -> Epic -> Mythic Unique) =====
export const RELICS = [
  // COMMON (45-55 ◆)
  { id: "rel_charm", name: "Salt-Etched Charm", rarity: "common", price: 45, icon: "relic", stats: { maxHp: 20, atk: 5, mag: 5 }, desc: "+20 Max HP, +5 ATK, +5 MAG." },
  { id: "rel_buckler", name: "Kiln Buckler", rarity: "common", price: 50, icon: "armor", stats: { armor: 12, mr: 8 }, special: "start_ward_18", desc: "+12 ARMOR, +8 MR. Start every battle with 18% Max HP as SHIELD." },
  { id: "rel_whetstone", name: "Gilded Whetstone", rarity: "common", price: 50, icon: "glaive", stats: { atk: 9, crit: 0.08 }, desc: "+9 ATK and +8% CRIT chance." },
  { id: "rel_conduit", name: "Opal Conduit", rarity: "common", price: 50, icon: "lightning", stats: { mag: 10, mr: 10 }, desc: "+10 MAG and +10 MR." },
  { id: "rel_censer", name: "Censer Bead", rarity: "common", price: 55, icon: "flail", stats: { maxHp: 14 }, special: "post_heal_18", desc: "+14 Max HP. Automatically mend 18% Max HP after every battle." },

  // RARE (115-140 ◆)
  { id: "rel_mirror", name: "Kintsugi Mirror", rarity: "rare", price: 115, icon: "armor", stats: { armor: 10, mr: 10 }, special: "thorns_45", desc: "+10 ARMOR, +10 MR. When hit while shielded, reflect 45% ARMOR as TRUE DMG." },
  { id: "rel_chisel", name: "Rending Chisel", rarity: "rare", price: 125, icon: "sunder", stats: { atk: 7, mag: 7 }, special: "pen_25", desc: "+7 ATK, +7 MAG. All your attacks ignore 25% of enemy ARMOR and MR." },
  { id: "rel_vial", name: "Venom Vial", rarity: "rare", price: 125, icon: "daggers", stats: { atk: 6, mag: 6 }, special: "dot_35", desc: "+6 ATK, +6 MAG. All POISON, BLEED, and BURN ticks deal +35% more damage." },
  { id: "rel_bell", name: "Poise Bell", rarity: "rare", price: 135, icon: "maul", stats: { maxHp: 16, atk: 5, mag: 5 }, special: "poise_blast_95", desc: "Breaking enemy POISE blasts them for 95% of your highest ATK/MAG as TRUE DMG." },
  { id: "rel_siphon", name: "Siphoning Seal", rarity: "rare", price: 140, icon: "hex", stats: { maxHp: 18 }, special: "lifesteal_18", desc: "+18 Max HP. Heal for 18% of all direct attack damage you deal." },

  // EPIC (220-255 ◆)
  { id: "rel_crucible", name: "Aether Crucible", rarity: "epic", price: 225, icon: "nova", stats: { mag: 10, mr: 10 }, special: "aether_cap_2", desc: "+10 MAG, +10 MR. Raises max Aether to 8 and starts every combat with +1 extra Aether." },
  { id: "rel_exec", name: "Gilded Executioner", rarity: "epic", price: 235, icon: "crown", stats: { atk: 12, crit: 0.15 }, special: "crit_true_30", desc: "+12 ATK, +15% CRIT. Every Critical Hit adds +30% bonus TRUE DMG." },
  { id: "rel_bastion", name: "Bastion Core", rarity: "epic", price: 245, icon: "armor", stats: { maxHp: 28, armor: 22, mr: 22 }, special: "turn_ward_12", desc: "+28 Max HP, +22 ARMOR, +22 MR. Gain 12% Max HP as SHIELD at the start of every turn." },
  { id: "rel_prism", name: "Echoing Prism", rarity: "epic", price: 255, icon: "rift", stats: { atk: 8, mag: 10 }, special: "heavy_refund_1", desc: "+8 ATK, +10 MAG. Your first 2+ Aether skill each combat refunds +1 Aether immediately." },

  // MYTHIC UNIQUE (365-390 ◆)
  { id: "rel_kiln_heart", name: "Heart of the Kiln", rarity: "unique", price: 365, icon: "boss", stats: { maxHp: 45, atk: 14, mag: 14, armor: 14, mr: 14 }, special: "true_convert_25", desc: "+45 HP, +14 to all combat stats. Every attack deals +25% bonus TRUE DMG!" },
  { id: "rel_sov_seal", name: "Sovereign's Fractured Seal", rarity: "unique", price: 390, icon: "trophy", stats: { maxHp: 25, crit: 0.12 }, special: "aether_per_turn_3", desc: "+25 HP, +12% CRIT. Gain +3 Aether every turn instead of +2, and all skills deal +20% damage!" }
];

export const HERO_BASE = {
  maxHp: 140,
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

// ===== FULL 5-ENEMY 3D BESTIARY =====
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
    shards: 48,
    intents: [
      { type: "atk", dmgType: "PHYS", mult: 0.85, label: "⚔ 85% REND" },
      { type: "atk", dmgType: "PHYS", mult: 1.15, label: "⚔ 115% POUNCE" }
    ]
  },
  cantor: {
    id: "cantor",
    name: "Hollow Cantor",
    rigType: "cantor",
    maxHp: 84,
    atk: 20,
    armor: 10,
    mr: 46,
    poise: 3,
    shards: 54,
    intents: [
      { type: "atk", dmgType: "MAGIC", mult: 0.82, label: "✦ 82% DIRGE" },
      { type: "ward", amtRatio: 0.58, label: "🛡 +SALT WARD" },
      { type: "atk", dmgType: "MAGIC", mult: 1.10, applyHero: "HEX", label: "✦ 110% HEX BOLT" }
    ]
  },
  stalker: {
    id: "stalker",
    name: "Gilded Stalker",
    rigType: "stalker",
    maxHp: 104,
    atk: 24,
    armor: 16,
    mr: 20,
    poise: 3,
    shards: 64,
    intents: [
      { type: "atk", dmgType: "PHYS", mult: 0.58, hits: 2, label: "⚔ 2×58% SICKLES" },
      { type: "atk", dmgType: "PHYS", mult: 1.05, applyHero: "SUNDER", label: "⚔ 105% SUNDER CUT" },
      { type: "atk", dmgType: "PHYS", mult: 1.25, label: "⚔ 125% AMBUSH" }
    ]
  },
  warden: {
    id: "warden",
    name: "Monolith Warden",
    rigType: "warden",
    isElite: true,
    maxHp: 195,
    atk: 27,
    armor: 56,
    mr: 24,
    poise: 5,
    shards: 105,
    intents: [
      { type: "atk", dmgType: "PHYS", mult: 1.12, applyHero: "SUNDER", label: "⚔ 112% HALBERD" },
      { type: "wardAll", amtRatio: 0.65, label: "🛡 TEAM BASTION" },
      { type: "atk", dmgType: "PHYS", mult: 1.40, label: "⚔ 140% QUAKE SLAM" }
    ]
  },
  sovereign: {
    id: "sovereign",
    name: "The Pale Sovereign",
    rigType: "sovereign",
    isBoss: true,
    maxHp: 350,
    atk: 31,
    armor: 44,
    mr: 44,
    poise: 6,
    shards: 250,
    intents: [
      { type: "atk", dmgType: "MAGIC", mult: 1.10, applyHero: "HEX", label: "✦ 110% DECREE" },
      { type: "atk", dmgType: "PHYS", mult: 0.55, hits: 3, label: "⚔ 3×55% MONOLITHS" },
      { type: "wardSelf", amtRatio: 0.85, label: "🛡 SOVEREIGN AEGIS" },
      { type: "atk", dmgType: "MAGIC", mult: 1.48, label: "✦ 148% KINTSUGI CLEAVE" }
    ]
  }
};

// ===== FULL 6-FLOOR BRANCHING SPIRE MAP =====
export const FLOORS = [
  {
    floor: 1,
    biomeName: "Alpine Approach",
    nodes: [
      {
        id: "f1_approach",
        type: "combat",
        title: "Obsidian Approach",
        subtitle: "Crag-Hound & Hollow Cantor · Guaranteed Aspect Spoils!",
        enemies: ["hound", "cantor"],
        scaleHp: 1.0,
        scaleAtk: 1.0,
        bonusShards: 45,
        rewardType: "aspect"
      }
    ]
  },
  {
    floor: 2,
    biomeName: "Lower Promenade",
    nodes: [
      {
        id: "f2_shop",
        type: "shop",
        title: "Salt-Ledger Outpost",
        subtitle: "Spend Saltglass ◆ on Relics, Armor & Gauntlet forging",
        tier: "outpost"
      },
      {
        id: "f2_ambush",
        type: "combat",
        title: "Ridge Ambush",
        subtitle: "Gilded Stalker & Crag-Hound · +80 ◆ & Aspect Draft",
        enemies: ["stalker", "hound"],
        scaleHp: 1.08,
        scaleAtk: 1.05,
        bonusShards: 80,
        rewardType: "aspect"
      }
    ]
  },
  {
    floor: 3,
    biomeName: "Kiln Sanctum",
    nodes: [
      {
        id: "f3_elite",
        type: "elite",
        title: "Warden's Gate",
        subtitle: "ELITE Monolith Warden + Cantor · Free Rare/Epic Relic & +115 ◆",
        enemies: ["warden", "cantor"],
        scaleHp: 1.08,
        scaleAtk: 1.06,
        bonusShards: 115,
        rewardType: "relic_rare"
      },
      {
        id: "f3_shrine",
        type: "shrine",
        title: "Quiet Cairn",
        subtitle: "Mend HP, Temper Vessel stats, Forge an Aspect, or harvest ◆"
      }
    ]
  },
  {
    floor: 4,
    biomeName: "Upper Kiln Exchange",
    nodes: [
      {
        id: "f4_shop",
        type: "shop",
        title: "Grand Salt-Ledger",
        subtitle: "Epic & Mythic Unique Relics + full Aspect Anvil stock",
        tier: "grand"
      },
      {
        id: "f4_belfry",
        type: "combat",
        title: "Shattered Belfry",
        subtitle: "2× Gilded Stalker & Cantor · +135 ◆ & Aspect Upgrade",
        enemies: ["stalker", "stalker", "cantor"],
        scaleHp: 1.15,
        scaleAtk: 1.10,
        bonusShards: 135,
        rewardType: "aspect"
      }
    ]
  },
  {
    floor: 5,
    biomeName: "Summit Approach",
    nodes: [
      {
        id: "f5_elite",
        type: "elite",
        title: "High Terrace",
        subtitle: "ELITE Monolith Warden + Stalker + Cantor · Epic/Unique Relic & +160 ◆",
        enemies: ["warden", "stalker", "cantor"],
        scaleHp: 1.18,
        scaleAtk: 1.14,
        bonusShards: 160,
        rewardType: "relic_epic"
      },
      {
        id: "f5_shrine",
        type: "shrine",
        title: "Summit Cairn",
        subtitle: "Final preparation before facing The Pale Sovereign"
      }
    ]
  },
  {
    floor: 6,
    biomeName: "The Pale Summit",
    nodes: [
      {
        id: "f6_boss",
        type: "boss",
        title: "The Pale Sovereign",
        subtitle: "SUMMIT BOSS · Monarch of the Porcelain Spire (2 Phases)",
        enemies: ["sovereign", "cantor"],
        scaleHp: 1.0,
        scaleAtk: 1.0,
        bonusShards: 250,
        rewardType: "victory"
      }
    ]
  }
];
