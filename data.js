// PALE SPIRE — Clean %-Stat Scaling System, Human-Readable Status Codex, 3 Heroes, Enemies, 19 Relics, 6-Floor Spire
window.PALE_DATA = {
  lore: {
    world: "THE PALE SPIRE",
    currency: "Saltglass",
    guild: "The Salt-Ledger Guild",
    quotes: [
      "\"Saltglass crystallizes along the ribs of every Spire beast. Bring me shards; I'll weigh out relics.\"",
      "\"Every skill, BLEED, and BURN scales directly off your hero's stats—gear makes your whole kit stronger.\"",
      "\"Outfit all three travelers early with Common wares, or hold your shards for a Mythic piece.\"",
      "\"Click any colored status word on a relic or fighter to see how it scales.\""
    ]
  },

  // CLEAN, HUMAN-READABLE STATUS & SCALING CODEX (No complex algebra walls!)
  CODEX: {
    PHYSICAL: {
      name: "PHYSICAL DMG", color: "var(--c-phys)", category: "Damage Type",
      desc: "Weapon & kinetic strikes that scale off ATK. Reduced by the target's ARMOR. Inflict SUNDER to shred enemy ARMOR.",
      scaling: "Scales with ATK · Reduced by enemy ARMOR · Crits deal 150%",
      liveCalc: (ctx) => ctx?.unit
        ? `${ctx.unit.name} has ${ctx.effArmor} ARMOR → takes ${ctx.physTakenPct}% of incoming PHYSICAL DMG.`
        : "Boost Bram's ATK with Weapons to scale all his PHYSICAL hits, BLEED, and SHATTER."
    },
    MAGIC: {
      name: "MAGIC DMG", color: "var(--c-magic)", category: "Damage Type",
      desc: "Arcane & lantern spells that scale off MAG. Reduced by the target's MR. Inflict HEX to shred enemy MR.",
      scaling: "Scales with MAG · Reduced by enemy MR · Crits deal 150%",
      liveCalc: (ctx) => ctx?.unit
        ? `${ctx.unit.name} has ${ctx.effMr} MR → takes ${ctx.magTakenPct}% of incoming MAGIC DMG.`
        : "Boost Lyra & Sola's MAG to scale all their MAGIC spells, BURN, heals, and SHIELD."
    },
    "TRUE DMG": {
      name: "TRUE DMG", color: "var(--c-true)", category: "Damage Type",
      desc: "Pure unmitigated damage that completely ignores ARMOR, MR, and SHIELD barriers.",
      scaling: "Deals 100% of its rolled % value directly to HP",
      liveCalc: () => "Best answer to armored Monolith Wardens or high-MR Hollow Cantors."
    },
    ARMOR: {
      name: "ARMOR", color: "var(--c-sunder)", category: "Defense Stat",
      desc: "Reduces incoming PHYSICAL DMG. Also powers Bram's Iron Verdict TRUE DMG and SHIELD! Reduced 35% by SUNDER.",
      scaling: "50 ARMOR = 33% less PHYSICAL DMG · 100 ARMOR = 50% less",
      liveCalc: (ctx) => {
        if (!ctx?.unit) return "Smooth diminishing returns—ARMOR always helps, never hits 100% immunity.";
        return `${ctx.unit.name} (${ctx.effArmor} ARMOR): blocks ${ctx.physBlockedPct}% of PHYSICAL DMG (takes ${ctx.physTakenPct}%).`;
      }
    },
    MR: {
      name: "MAGIC RESIST (MR)", color: "var(--c-magic)", category: "Defense Stat",
      desc: "Reduces incoming MAGIC DMG (including BURN ticks). Reduced 35% by HEX.",
      scaling: "50 MR = 33% less MAGIC DMG · 100 MR = 50% less",
      liveCalc: (ctx) => {
        if (!ctx?.unit) return "High-MR casters resist MAGIC—use HEX, PHYSICAL strikes, or TRUE DMG.";
        return `${ctx.unit.name} (${ctx.effMr} MR): blocks ${ctx.magBlockedPct}% of MAGIC DMG (takes ${ctx.magTakenPct}%).`;
      }
    },
    BLEED: {
      name: "BLEED", color: "var(--c-bleed)", category: "Status · Physical DoT",
      desc: "Deals 35% of Bram's ATK as PHYSICAL DMG per stack at the start of the enemy's turn (up to 5 stacks).",
      scaling: "35% ATK per stack each turn (up to 175% ATK at 5 stacks)",
      liveCalc: (ctx) => {
        const stacks = ctx?.stacks || 1;
        const atk = ctx?.bramAtk || 27;
        const pct = stacks * 35;
        const raw = Math.round(atk * (pct / 100));
        if (!ctx?.unit) return `1 stack = 35% of Bram's ${atk} ATK (${raw} raw PHYSICAL DMG per turn).`;
        const finalDmg = Math.max(2, Math.round(raw * 100 / (100 + ctx.effArmor)));
        return `${ctx.unit.name} (${stacks} stack${stacks > 1 ? "s" : ""}): ${pct}% of ${atk} ATK = ${raw} raw → ${finalDmg} PHYSICAL DMG after ${ctx.effArmor} ARMOR.`;
      }
    },
    BURN: {
      name: "BURN", color: "var(--c-burn)", category: "Status · Magic DoT",
      desc: "Deals 35% of Lyra's MAG as MAGIC DMG per stack at the start of the enemy's turn (up to 5 stacks).",
      scaling: "35% MAG per stack each turn (up to 175% MAG at 5 stacks)",
      liveCalc: (ctx) => {
        const stacks = ctx?.stacks || 1;
        const mag = ctx?.lyraMag || 31;
        const pct = stacks * 35;
        const raw = Math.round(mag * (pct / 100));
        if (!ctx?.unit) return `1 stack = 35% of Lyra's ${mag} MAG (${raw} raw MAGIC DMG per turn).`;
        const finalDmg = Math.max(2, Math.round(raw * 100 / (100 + ctx.effMr)));
        return `${ctx.unit.name} (${stacks} stack${stacks > 1 ? "s" : ""}): ${pct}% of ${mag} MAG = ${raw} raw → ${finalDmg} MAGIC DMG after ${ctx.effMr} MR.`;
      }
    },
    FROST: {
      name: "FROST", color: "var(--c-frost)", category: "Status · Combo Primer",
      desc: "Chills the enemy for a combo detonation. Hit with Bram's Quake Maul for SHATTER (TRUE DMG), or Lyra's Ember Wave for MELT (175% Crit).",
      scaling: "Consumed on SHATTER (+120% ATK TRUE DMG) or MELT (175% Crit)",
      liveCalc: (ctx) => ctx?.unit
        ? `${ctx.unit.name} is primed! Hit with Quake Maul for SHATTER, or Ember Wave for MELT.`
        : "Apply with Lyra's Rime Lance, then detonate with your next hero in the turn."
    },
    SHATTER: {
      name: "SHATTER", color: "var(--c-shatter)", category: "Combo Detonation",
      desc: "Triggered when Bram's Quake Maul hits a FROST target. Consumes FROST to blast bonus TRUE DMG.",
      scaling: "+120% of Bram's ATK as bonus TRUE DMG (scales with Squad Chain)",
      liveCalc: (ctx) => {
        const atk = ctx?.bramAtk || 27;
        return `120% of Bram's ${atk} ATK = ${Math.round(atk * 1.2)} base TRUE DMG (ignores ARMOR & MR).`;
      }
    },
    MELT: {
      name: "MELT", color: "var(--c-melt)", category: "Combo Detonation",
      desc: "Triggered when Lyra's Ember Wave hits a FROST target. Consumes FROST for 175% damage and a guaranteed Crit (150%)!",
      scaling: "Ember Wave deals 175% × 150% Crit (262% total) MAGIC DMG",
      liveCalc: () => "Also triggers Lyra's Runic Echo passive for +1 Aether and a 45% MAG TRUE DMG spark!"
    },
    SUNDER: {
      name: "SUNDER", color: "var(--c-sunder)", category: "Debuff · Armor Shred",
      desc: "Cracks plating, lowering enemy ARMOR by 35% for 2 turns so PHYSICAL attacks and BLEED hit harder.",
      scaling: "Enemy ARMOR reduced by 35% (2 turns)",
      liveCalc: (ctx) => {
        if (!ctx?.unit) return "Example: 60 ARMOR drops to 39 ARMOR.";
        const base = ctx.unit.armor, red = Math.round(base * 0.65);
        return `${ctx.unit.name}: ${base} ARMOR → ${red} ARMOR (-${base - red}).`;
      }
    },
    HEX: {
      name: "HEX", color: "var(--c-hex)", category: "Debuff · MR Shred",
      desc: "Weakens arcane wards, lowering enemy MR by 35% for 2 turns. Also triggers Lyra's Runic Echo passive when hit!",
      scaling: "Enemy MR reduced by 35% (2 turns)",
      liveCalc: (ctx) => {
        if (!ctx?.unit) return "Example: 52 MR drops to 34 MR.";
        const base = ctx.unit.mr, red = Math.round(base * 0.65);
        return `${ctx.unit.name}: ${base} MR → ${red} MR (-${base - red}).`;
      }
    },
    MARK: {
      name: "MARK", color: "var(--c-mark)", category: "Debuff · Target Focus",
      desc: "Exposes a weak point. The very next attack against a MARK target deals +35% more damage, then consumes MARK.",
      scaling: "Next hit deals 135% damage",
      liveCalc: () => "Use Sola's Hollow Hex to MARK a boss right before Bram or Lyra's big skill."
    },
    POISE: {
      name: "POISE", color: "var(--c-poise)", category: "Guard Gauge",
      desc: "Diamond pips beneath enemies. Breaking all POISE cancels their telegraphed attack and makes them take +35% damage until recovery.",
      scaling: "0 POISE → Stunned 1 turn & takes 135% damage",
      liveCalc: (ctx) => ctx?.unit ? `${ctx.unit.name} has ${ctx.unit.poise}/${ctx.unit.maxPoise} POISE remaining.` : "Multi-hit and heavy skills remove 2–3 POISE."
    },
    SHIELD: {
      name: "SHIELD", color: "var(--c-shield)", category: "Protective Barrier",
      desc: "Absorbs incoming PHYSICAL and MAGIC damage before HP drops. Bypassed by TRUE DMG.",
      scaling: "Blocks damage after ARMOR / MR mitigation",
      liveCalc: () => "Scales cleanly with Sola's MAG (100% MAG party SHIELD) and Bram's ARMOR (75% ARMOR)."
    },
    GRIT: {
      name: "GRIT", color: "var(--c-phys)", category: "Bram's Passive Stack",
      desc: "Bram gains +1 GRIT whenever he takes a hit or breaks POISE (max 4). Each stack adds +10% ATK & +15% ARMOR. At 4 GRIT, his next strike deals +35% bonus TRUE DMG!",
      scaling: "+10% ATK & +15% ARMOR per stack · Max 4 stacks",
      liveCalc: (ctx) => {
        const g = ctx?.grit || 0;
        return `Current GRIT: ${g}/4 (+${g * 10}% ATK, +${g * 15}% ARMOR${g >= 4 ? " — NEXT HIT ADDS +35% TRUE DMG!" : ""}).`;
      }
    }
  },

  HEROES: [
    {
      id: "bram", name: "Bram", title: "Stone-Breaker", role: "BRUISER",
      color: "#c26c4a", sprite: "bram", portrait: "p_bram",
      base: { maxHp: 150, atk: 28, mag: 10, armor: 34, mr: 14, crit: 0.16 },
      passive: {
        name: "Iron Grit", icon: "maul",
        desc: "Taking hits or breaking POISE builds GRIT (max 4: +10% ATK & +15% ARMOR each). At 4 GRIT, next strike deals +35% bonus TRUE DMG."
      },
      skills: [
        { id: "twin_cleave", name: "Twin Cleave", icon: "maul", kind: "BASIC", cost: 0, gainAether: 1,
          dmgType: "PHYS", scale: "atk", mult: 0.6, hits: 2, poise: 1, target: "single", apply: ["BLEED"],
          desc: "Basic (+1 Aether). Strikes twice for 60% ATK PHYSICAL DMG each hit (120% total) and applies BLEED." },
        { id: "sunder_slam", name: "Sunder Slam", icon: "sunder", kind: "SKILL", cost: 1,
          dmgType: "PHYS", scale: "atk", mult: 1.2, hits: 1, poise: 2, target: "single", apply: ["SUNDER"],
          desc: "Deals 120% ATK PHYSICAL DMG, inflicts SUNDER (-35% ARMOR), and breaks 2 POISE." },
        { id: "quake_maul", name: "Quake Maul", icon: "quake", kind: "SKILL", cost: 2,
          dmgType: "PHYS", scale: "atk", mult: 1.6, hits: 1, poise: 3, target: "single", heavy: true, shattersFrost: true,
          desc: "Heavy slam dealing 160% ATK PHYSICAL DMG (3 POISE). Consumes FROST to trigger SHATTER (+120% ATK TRUE DMG)." },
        { id: "iron_verdict", name: "Iron Verdict", icon: "crown", kind: "ULT", cost: 3,
          dmgType: "TRUE", scale: "atk", mult: 1.1, hits: 1, armorTrueRatio: 0.8, selfWardArmorRatio: 0.75, poise: 2, target: "single", heavy: true,
          desc: "Deals 110% ATK PHYSICAL DMG + 80% ARMOR TRUE DMG, and grants 75% ARMOR as SHIELD." }
      ]
    },
    {
      id: "lyra", name: "Lyra", title: "Rime Scholar", role: "MAGE",
      color: "#6cb6c9", sprite: "lyra", portrait: "p_lyra",
      base: { maxHp: 110, atk: 10, mag: 32, armor: 12, mr: 28, crit: 0.18 },
      passive: {
        name: "Runic Echo", icon: "bolt",
        desc: "Triggering MELT or hitting a HEX target refunds +1 Aether and fires a 45% MAG TRUE DMG spark."
      },
      skills: [
        { id: "cinder_bolt", name: "Ash Bolt", icon: "bolt", kind: "BASIC", cost: 0, gainAether: 1,
          dmgType: "MAGIC", scale: "mag", mult: 1.0, hits: 1, poise: 1, target: "single", apply: ["BURN"],
          desc: "Basic (+1 Aether). Deals 100% MAG MAGIC DMG and stacks BURN (35% MAG per turn)." },
        { id: "frost_shard", name: "Rime Lance", icon: "frost", kind: "SKILL", cost: 1,
          dmgType: "MAGIC", scale: "mag", mult: 1.15, hits: 1, poise: 2, target: "single", apply: ["FROST"],
          desc: "Deals 115% MAG MAGIC DMG, inflicts FROST (primes SHATTER or MELT), and breaks 2 POISE." },
        { id: "ember_wave", name: "Ember Wave", icon: "nova", kind: "SKILL", cost: 2,
          dmgType: "MAGIC", scale: "mag", mult: 1.05, hits: 1, poise: 1, target: "all", apply: ["BURN"], meltsFrost: true, heavy: true,
          desc: "Deals 105% MAG MAGIC DMG + BURN to ALL foes. Consumes FROST for 175% MELT Crit." },
        { id: "astral_rift", name: "Pale Rift", icon: "rift", kind: "ULT", cost: 3,
          dmgType: "TRUE", scale: "mag", mult: 1.25, hits: 1, perStatusMagRatio: 0.4, poise: 2, target: "single", heavy: true,
          desc: "Deals 125% MAG MAGIC DMG + 40% MAG TRUE DMG for each status stack on the target." }
      ]
    },
    {
      id: "sola", name: "Sola", title: "Vigil Keeper", role: "SUPPORT",
      color: "#6da384", sprite: "sola", portrait: "p_sola",
      base: { maxHp: 122, atk: 12, mag: 26, armor: 22, mr: 34, crit: 0.12 },
      passive: {
        name: "Vigil Wick", icon: "lantern",
        desc: "Healing or granting SHIELD gives allies +25% ARMOR & +25% MR (2t) and fires a 55% MAG MAGIC spark at the weakest foe."
      },
      skills: [
        { id: "wick_lash", name: "Wick Spark", icon: "lantern", kind: "BASIC", cost: 0, gainAether: 1,
          dmgType: "MAGIC", scale: "mag", mult: 0.9, hits: 1, poise: 1, target: "single", healLowestMagRatio: 0.45,
          desc: "Basic (+1 Aether). Deals 90% MAG MAGIC DMG and heals the most injured ally for 45% MAG HP." },
        { id: "hex_glare", name: "Hollow Hex", icon: "hex", kind: "SKILL", cost: 1,
          dmgType: "MAGIC", scale: "mag", mult: 0.9, hits: 1, poise: 2, target: "single", apply: ["HEX", "MARK"],
          desc: "Deals 90% MAG MAGIC DMG, inflicts HEX (-35% MR) & MARK (+35% next hit), and breaks 2 POISE." },
        { id: "vigil_ward", name: "Vigil Aegis", icon: "aegis", kind: "SKILL", cost: 2,
          dmgType: "SUP", scale: "mag", mult: 0, hits: 0, poise: 0, target: "squad", squadWardMagRatio: 1.0, squadHealMagRatio: 0.8,
          desc: "Grants ALL heroes 100% MAG as SHIELD and heals 80% MAG HP, cleansing debuffs & triggering Vigil Wick." },
        { id: "salt_ray", name: "Salt Reprisal", icon: "prism", kind: "ULT", cost: 2,
          dmgType: "TRUE", scale: "mag", mult: 1.25, hits: 1, poise: 2, target: "single", gainAether: 2, squadLifesteal: 0.35,
          desc: "Deals 125% MAG TRUE DMG (ignores ARMOR & MR), refunds +2 Aether, and heals party for 35% of DMG dealt." }
      ]
    }
  ],

  ENEMIES: {
    hound: {
      id: "hound", name: "Crag-Hound", sprite: "hound",
      maxHp: 112, atk: 24, armor: 24, mr: 12, poise: 3, shards: 48,
      intents: [
        { type: "atk", dmgType: "PHYS", mult: 0.9, label: "⚔ 90% PHYS" },
        { type: "atk", dmgType: "PHYS", mult: 1.2, label: "⚔ 120% REND" }
      ]
    },
    cantor: {
      id: "cantor", name: "Hollow Cantor", sprite: "cantor", float: true,
      maxHp: 96, atk: 24, armor: 10, mr: 52, poise: 3, shards: 52,
      intents: [
        { type: "aoe", dmgType: "MAGIC", mult: 0.58, label: "✦ 58% ALL MAGIC" },
        { type: "atk", dmgType: "MAGIC", mult: 1.05, label: "✦ 105% HEX BOLT" }
      ]
    },
    warden: {
      id: "warden", name: "Monolith Warden", sprite: "warden",
      maxHp: 168, atk: 28, armor: 58, mr: 16, poise: 4, shards: 80,
      intents: [
        { type: "atk", dmgType: "PHYS", mult: 1.05, label: "⚔ 105% HALBERD" },
        { type: "ward", amtRatio: 0.55, label: "🛡 +SHIELD TEAM" },
        { type: "aoe", dmgType: "PHYS", mult: 0.6, label: "⚔ 60% ALL QUAKE" }
      ]
    },
    sovereign: {
      id: "sovereign", name: "The Pale Sovereign", sprite: "sovereign", isBoss: true, float: true,
      maxHp: 420, atk: 32, armor: 46, mr: 44, poise: 6, shards: 260,
      intents: [
        { type: "aoe", dmgType: "MAGIC", mult: 0.62, label: "✦ 62% ALL MAGIC" },
        { type: "atk", dmgType: "TRUE", mult: 0.75, label: "◆ 75% TRUE EDICT" },
        { type: "atk", dmgType: "PHYS", mult: 1.15, label: "⚔ 115% CLEAVE" },
        { type: "ward", amtRatio: 0.9, label: "🛡 +AEGIS" }
      ]
    }
  },

  ITEMS: [
    { id: "c_maul", name: "Weathered Iron Head", slot: "weapon", icon: "maul", rarity: "COMMON", cost: 45, stats: { atk: 7, crit: 0.04 }, eff: "Basic attacks deal +15% PHYSICAL DMG." },
    { id: "c_rod", name: "Salt-Etched Rod", slot: "weapon", icon: "bolt", rarity: "COMMON", cost: 45, stats: { mag: 7, crit: 0.04 }, eff: "Magic skills deal +15% MAGIC DMG." },
    { id: "c_plate", name: "Riveted Shoulderplate", slot: "armor", icon: "armor", rarity: "COMMON", cost: 42, stats: { maxHp: 22, armor: 12 }, eff: "Start fights with 12% Max HP as SHIELD." },
    { id: "c_cloak", name: "Mist-Woven Cloak", slot: "armor", icon: "armor", rarity: "COMMON", cost: 42, stats: { maxHp: 18, mr: 14 }, eff: "Start fights with 12% Max HP as SHIELD." },
    { id: "c_scale", name: "Ledger's Brass Scale", slot: "relic", icon: "relic", rarity: "COMMON", cost: 50, stats: { atk: 4, mag: 4 }, eff: "+15% Saltglass harvested from monsters." },
    { id: "c_brooch", name: "Vigil Linen Pin", slot: "relic", icon: "shrine", rarity: "COMMON", cost: 52, stats: { maxHp: 16, crit: 0.07 }, eff: "+15% healing received." },

    { id: "r_axe", name: "Plate-Cracker Axe", slot: "weapon", icon: "sunder", rarity: "RARE", cost: 120, stats: { atk: 14, crit: 0.08 }, eff: "PHYSICAL attacks ignore 25% of enemy ARMOR.", special: "armPen25" },
    { id: "r_staff", name: "Glacier Prism Staff", slot: "weapon", icon: "frost", rarity: "RARE", cost: 124, stats: { mag: 15, crit: 0.08 }, eff: "MAGIC attacks ignore 25% of enemy MR.", special: "mrPen25" },
    { id: "r_bastion", name: "Limestone Cuirass", slot: "armor", icon: "aegis", rarity: "RARE", cost: 118, stats: { maxHp: 38, armor: 22, mr: 8 }, eff: "Start fights with 20% Max HP as SHIELD.", special: "startWard20p" },
    { id: "r_robe", name: "Warden's Stole", slot: "armor", icon: "lantern", rarity: "RARE", cost: 122, stats: { maxHp: 30, armor: 10, mr: 24 }, eff: "Heals & SHIELD grants are +25% stronger.", special: "healAmp25" },
    { id: "r_signet", name: "Fracture Signet", slot: "relic", icon: "quake", rarity: "RARE", cost: 138, stats: { atk: 7, mag: 7, crit: 0.1 }, eff: "Breaking POISE deals 90% ATK/MAG as TRUE DMG.", special: "poiseTrue90" },
    { id: "r_bell", name: "Salt-Guild Chime", slot: "relic", icon: "relic", rarity: "RARE", cost: 142, stats: { mag: 8, mr: 10 }, eff: "Start every battle with +1 Aether.", special: "startAether1" },

    { id: "e_blade", name: "Sun-Cracked Maul", slot: "weapon", icon: "sword", rarity: "EPIC", cost: 240, stats: { atk: 24, crit: 0.14 }, eff: "Critical hits deal +25% bonus TRUE DMG.", special: "critTrue25" },
    { id: "e_codex", name: "Rimefire Treatise", slot: "weapon", icon: "nova", rarity: "EPIC", cost: 248, stats: { mag: 26, crit: 0.12 }, eff: "SHATTER and MELT reactions deal +35% DMG.", special: "reactAmp35" },
    { id: "e_aegis", name: "Warden's Basalt Shell", slot: "armor", icon: "aegis", rarity: "EPIC", cost: 232, stats: { maxHp: 58, armor: 32, mr: 20 }, eff: "Start with 25% Max HP SHIELD & 35% ARMOR TRUE DMG thorns.", special: "thorns35" },
    { id: "e_chalice", name: "Ashen Chalice", slot: "relic", icon: "shrine", rarity: "EPIC", cost: 258, stats: { maxHp: 34, atk: 10, mag: 10 }, eff: "Heal for 22% of all damage dealt.", special: "vamp22" },

    { id: "u_verdict", name: "★ Pale Edict", slot: "weapon", icon: "crown", rarity: "UNIQUE", cost: 420, stats: { atk: 34, mag: 16, crit: 0.2 }, eff: "UNIQUE: 30% of all PHYSICAL & MAGIC DMG adds bonus TRUE DMG.", special: "trueConvert30" },
    { id: "u_lantern", name: "★ First Vigil Lantern", slot: "relic", icon: "prism", rarity: "UNIQUE", cost: 435, stats: { mag: 28, armor: 18, mr: 26 }, eff: "UNIQUE: +40% MAG party SHIELD each turn & +1 Aether refund.", special: "eclipseAura" },
    { id: "u_heart", name: "★ Sovereign's Heart", slot: "armor", icon: "rift", rarity: "UNIQUE", cost: 410, stats: { maxHp: 85, armor: 38, mr: 38 }, eff: "UNIQUE: Start with 35% Max HP SHIELD; taking hits boosts ATK & MAG +12%.", special: "kilnHeart" }
  ],

  FLOORS: [
    { floor: 1, nodes: [
      { id: "f1", type: "COMBAT", name: "Misty Archway", tag: "Crag-Hound + Cantor · +30\u00a0◆", enemies: ["hound", "cantor"], bonusShards: 30 }
    ]},
    { floor: 2, nodes: [
      { id: "f2_shop", type: "SHOP", name: "Salt-Ledger Outpost", tag: "8 Relics · Common → Unique" },
      { id: "f2_fight", type: "COMBAT", name: "Ridge Patrol", tag: "2 Hounds + Cantor · +60\u00a0◆", enemies: ["hound", "hound", "cantor"], bonusShards: 60 }
    ]},
    { floor: 3, nodes: [
      { id: "f3_elite", type: "ELITE", name: "Warden's Gate", tag: "Elite · Free Relic + 85\u00a0◆", enemies: ["warden", "cantor"], bonusShards: 85, dropMinRarity: "RARE" },
      { id: "f3_shrine", type: "SHRINE", name: "Quiet Cairn", tag: "Mend, Temper, or +140\u00a0◆" }
    ]},
    { floor: 4, nodes: [
      { id: "f4_shop", type: "SHOP", name: "Grand Salt-Ledger Exchange", tag: "8 Relics · 2 Mythic Uniques", grand: true }
    ]},
    { floor: 5, nodes: [
      { id: "f5_elite", type: "ELITE", name: "High Terrace", tag: "Elite · Free Epic + 110\u00a0◆", enemies: ["warden", "hound", "cantor"], bonusShards: 110, dropMinRarity: "EPIC" },
      { id: "f5_shrine", type: "SHRINE", name: "Summit Cairn", tag: "Prepare Before the Sovereign" }
    ]},
    { floor: 6, nodes: [
      { id: "f6_boss", type: "BOSS", name: "THE PALE SOVEREIGN", tag: "Summit Boss", enemies: ["sovereign", "cantor"], bonusShards: 220 }
    ]}
  ]
};
