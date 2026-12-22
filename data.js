// PALE SPIRE — Lore, Status & Damage Formula Codex, 3 Heroes, Enemies, 19 Relics, 6-Floor Spire
window.PALE_DATA = {
  lore: {
    world: "THE PALE SPIRE",
    currency: "Saltglass",
    guild: "The Salt-Ledger Guild",
    quotes: [
      "\"Saltglass crystallizes along the ribs of every Spire beast. Bring me shards; I'll weigh out relics.\"",
      "\"Coin is dead weight on the plateau. The Salt-Ledger trades only in what you shatter.\"",
      "\"Outfit all three travelers early with Common wares, or hold your shards for a Mythic piece.\"",
      "\"Click any colored status word on a relic or fighter to check the exact damage math.\""
    ]
  },

  // COMPLETE STATUS & DAMAGE FORMULA CODEX (Powers rich colored text + click-to-inspect math!)
  CODEX: {
    PHYSICAL: {
      name: "PHYSICAL DMG", color: "var(--c-phys)", category: "Damage Type",
      desc: "Standard weapon & kinetic strikes. Mitigated by the target's ARMOR. Apply SUNDER to lower enemy ARMOR.",
      formula: "Damage = Raw × (100 / (100 + Effective Armor)) × Chain × Crit(1.45×)",
      liveCalc: (ctx) => ctx?.unit ? `Target has ${ctx.effArmor} eff. ARMOR → takes ${Math.round(10000 / (100 + ctx.effArmor)) / 100}% of incoming PHYSICAL DMG.` : "At 50 Armor, PHYSICAL damage is reduced by 33%. At 100 Armor, reduced by 50%."
    },
    MAGIC: {
      name: "MAGIC DMG", color: "var(--c-magic)", category: "Damage Type",
      desc: "Arcane, elemental, and lantern attacks. Mitigated by the target's MR (Magic Resistance). Apply HEX to lower enemy MR.",
      formula: "Damage = Raw × (100 / (100 + Effective MR)) × Chain × Crit(1.45×)",
      liveCalc: (ctx) => ctx?.unit ? `Target has ${ctx.effMr} eff. MR → takes ${Math.round(10000 / (100 + ctx.effMr)) / 100}% of incoming MAGIC DMG.` : "At 50 MR, MAGIC damage is reduced by 33%. At 100 MR, reduced by 50%."
    },
    "TRUE DMG": {
      name: "TRUE DMG", color: "var(--c-true)", category: "Damage Type",
      desc: "Pure unmitigated damage that completely bypasses ARMOR, MR, and SHIELD barriers.",
      formula: "Damage = Raw × Chain × Crit(1.45×)  [Ignores ARMOR & MR]",
      liveCalc: () => "Always deals 100% of its rolled value directly to HP, even against armored Wardens or high-MR Cantors."
    },
    ARMOR: {
      name: "ARMOR", color: "var(--c-sunder)", category: "Defense Stat",
      desc: "Reduces incoming PHYSICAL DMG smoothly without ever hitting 100% immunity. Can be reduced 35% by SUNDER.",
      formula: "PHYSICAL Multiplier = 100 / (100 + Effective Armor)",
      liveCalc: (ctx) => {
        if (!ctx?.unit) return "Example: 34 ARMOR → 74.6% PHYSICAL taken (25.4% mitigated).";
        const pct = Math.round((100 / (100 + ctx.effArmor)) * 1000) / 10;
        const mit = Math.round((100 - pct) * 10) / 10;
        return `${ctx.unit.name}: ${ctx.effArmor} Effective ARMOR → takes ${pct}% PHYSICAL DMG (${mit}% mitigated).`;
      }
    },
    MR: {
      name: "MAGIC RESIST (MR)", color: "var(--c-magic)", category: "Defense Stat",
      desc: "Reduces incoming MAGIC DMG smoothly. Can be reduced 35% by HEX.",
      formula: "MAGIC Multiplier = 100 / (100 + Effective MR)",
      liveCalc: (ctx) => {
        if (!ctx?.unit) return "Example: 52 MR → 65.8% MAGIC taken (34.2% mitigated).";
        const pct = Math.round((100 / (100 + ctx.effMr)) * 1000) / 10;
        const mit = Math.round((100 - pct) * 10) / 10;
        return `${ctx.unit.name}: ${ctx.effMr} Effective MR → takes ${pct}% MAGIC DMG (${mit}% mitigated).`;
      }
    },
    BLEED: {
      name: "BLEED", color: "var(--c-bleed)", category: "Status · Physical DoT",
      desc: "Deals PHYSICAL DMG at the start of the afflicted enemy's turn. Stacks up to 5 times.",
      formula: "Tick = (Stacks × 11) × (100 / (100 + Effective Armor))",
      liveCalc: (ctx) => {
        const stacks = ctx?.stacks || 1;
        const raw = stacks * 11;
        if (!ctx?.unit) return `1 stack = 11 raw PHYSICAL DMG per turn (up to 55 raw at 5 stacks).`;
        const dmg = Math.max(2, Math.round(raw * 100 / (100 + ctx.effArmor)));
        return `${ctx.unit.name} (${stacks} stack${stacks > 1 ? "s" : ""}): ${stacks} × 11 = ${raw} raw → vs ${ctx.effArmor} ARMOR = ${dmg} PHYSICAL DMG next turn.`;
      }
    },
    BURN: {
      name: "BURN", color: "var(--c-burn)", category: "Status · Magic DoT",
      desc: "Deals MAGIC DMG at the start of the afflicted enemy's turn. Stacks up to 5 times.",
      formula: "Tick = (Stacks × 12) × (100 / (100 + Effective MR))",
      liveCalc: (ctx) => {
        const stacks = ctx?.stacks || 1;
        const raw = stacks * 12;
        if (!ctx?.unit) return `1 stack = 12 raw MAGIC DMG per turn (up to 60 raw at 5 stacks).`;
        const dmg = Math.max(2, Math.round(raw * 100 / (100 + ctx.effMr)));
        return `${ctx.unit.name} (${stacks} stack${stacks > 1 ? "s" : ""}): ${stacks} × 12 = ${raw} raw → vs ${ctx.effMr} MR = ${dmg} MAGIC DMG next turn.`;
      }
    },
    FROST: {
      name: "FROST", color: "var(--c-frost)", category: "Status · Reaction Primer",
      desc: "Encases the foe in brittle frost. Hit with Bram's heavy attack to trigger SHATTER (TRUE DMG), or Lyra's Ember Wave for MELT (1.75× MAGIC Crit).",
      formula: "Consumed on SHATTER or MELT for burst bonus damage.",
      liveCalc: (ctx) => ctx?.unit ? `${ctx.unit.name} is primed! Hit with Quake Maul for SHATTER TRUE DMG, or Ember Wave for 1.75× MELT!` : "Primes massive combo bursts when paired with Heavy PHYSICAL or Fire MAGIC."
    },
    SHATTER: {
      name: "SHATTER", color: "var(--c-shatter)", category: "Elemental Reaction",
      desc: "Triggered when a heavy PHYSICAL slam hits a FROST target. Consumes FROST and detonates pure TRUE DMG.",
      formula: "Bonus TRUE DMG = (32 + 0.90 × Attacker ATK) × Squad Chain",
      liveCalc: (ctx) => ctx?.bramAtk ? `With Bram's current ${ctx.bramAtk} ATK: 32 + ${Math.round(ctx.bramAtk * 0.9)} = ${Math.round(32 + ctx.bramAtk * 0.9)} base TRUE DMG (× Squad Chain!).` : "Ignores all ARMOR and MR for a massive burst."
    },
    MELT: {
      name: "MELT", color: "var(--c-melt)", category: "Elemental Reaction",
      desc: "Triggered when Lyra's Ember Wave strikes a FROST target. Consumes FROST for a guaranteed Critical Hit at 1.75× power.",
      formula: "Damage = Skill Raw × 1.75 × Crit(1.45×) × MR Mitigation",
      liveCalc: () => "Effective 2.54× MAGIC burst multiplier (and triggers Lyra's Runic Echo for +1 Aether + TRUE DMG!)."
    },
    SUNDER: {
      name: "SUNDER", color: "var(--c-sunder)", category: "Debuff · Armor Shred",
      desc: "Cracks enemy plating, reducing their ARMOR by 35% for 2 turns so PHYSICAL hits & BLEED deal much more damage.",
      formula: "Effective Armor = Base Armor × 0.65",
      liveCalc: (ctx) => {
        if (!ctx?.unit) return "Example: 58 Base ARMOR drops to 38 Effective ARMOR.";
        const base = ctx.unit.armor;
        const red = Math.round(base * 0.65);
        return `${ctx.unit.name}: ${base} Base ARMOR → ${red} Effective ARMOR (-${base - red} ARMOR).`;
      }
    },
    HEX: {
      name: "HEX", color: "var(--c-hex)", category: "Debuff · MR Shred",
      desc: "Weakens arcane wards, reducing enemy MR by 35% for 2 turns. Also triggers Lyra's Runic Echo passive on hit!",
      formula: "Effective MR = Base MR × 0.65",
      liveCalc: (ctx) => {
        if (!ctx?.unit) return "Example: 52 Base MR drops to 34 Effective MR.";
        const base = ctx.unit.mr;
        const red = Math.round(base * 0.65);
        return `${ctx.unit.name}: ${base} Base MR → ${red} Effective MR (-${base - red} MR).`;
      }
    },
    MARK: {
      name: "MARK", color: "var(--c-mark)", category: "Debuff · Vulnerability",
      desc: "Exposes a weak point. The very next attack against a MARK target deals +35% bonus damage, then consumes MARK.",
      formula: "Next Hit Damage = Base × 1.35",
      liveCalc: () => "Best paired with a high-damage finisher like Quake Maul, Iron Verdict, or Astral Rift."
    },
    POISE: {
      name: "POISE", color: "var(--c-poise)", category: "Guard Gauge",
      desc: "Diamond pips beneath enemies. Depleting all POISE triggers POISE BREAK: cancels the enemy's telegraphed attack and makes them take +35% damage until recovery.",
      formula: "When POISE reaches 0 → Stunned 1 turn + Incoming DMG × 1.35",
      liveCalc: (ctx) => ctx?.unit ? `${ctx.unit.name} has ${ctx.unit.poise}/${ctx.unit.maxPoise} POISE left.` : "Heavy skills remove 2–3 POISE at once."
    },
    SHIELD: {
      name: "SHIELD", color: "var(--c-shield)", category: "Protective Barrier",
      desc: "Absorbs incoming PHYSICAL and MAGIC damage before HP is reduced. Bypassed by TRUE DMG.",
      formula: "HP Loss = max(0, Mitigated Damage − SHIELD)",
      liveCalc: () => "Mitigation from ARMOR and MR applies BEFORE SHIELD absorbs the remaining damage!"
    },
    GRIT: {
      name: "GRIT", color: "var(--c-phys)", category: "Bram's Passive Stack",
      desc: "Bram gains +1 GRIT whenever he takes a hit or breaks enemy POISE (max 4). Each stack grants +12% PHYSICAL DMG and +5 ARMOR. At 4 GRIT, his next attack adds +35% TRUE DMG!",
      formula: "Phys Mult = 1 + (0.12 × GRIT)  |  Armor Bonus = +5 × GRIT",
      liveCalc: (ctx) => {
        const g = ctx?.grit || 0;
        return `Current GRIT: ${g}/4 → +${g * 12}% PHYSICAL DMG & +${g * 5} ARMOR${g >= 4 ? " (NEXT HIT ADDS +35% TRUE DMG!)" : ""}.`;
      }
    }
  },

  HEROES: [
    {
      id: "bram", name: "Bram", title: "Stone-Breaker", role: "BRUISER",
      color: "#c26c4a", sprite: "bram", portrait: "p_bram",
      base: { maxHp: 150, atk: 27, mag: 10, armor: 34, mr: 14, crit: 0.16 },
      passive: {
        name: "Iron Grit", icon: "maul",
        desc: "Taking hits or breaking POISE builds GRIT (max 4: +12% PHYSICAL DMG & +5 ARMOR each). At 4 GRIT, next strike adds +35% TRUE DMG."
      },
      skills: [
        { id: "maul_bash", name: "Crag Blow", icon: "maul", kind: "BASIC", cost: 0, gainAether: 1,
          dmgType: "PHYS", scale: "atk", mult: 1.0, poise: 1, target: "single", apply: ["BLEED"],
          desc: "Basic (+1 Aether). Deals PHYSICAL DMG and inflicts BLEED." },
        { id: "sunder_slam", name: "Sunder Slam", icon: "sunder", kind: "SKILL", cost: 1,
          dmgType: "PHYS", scale: "atk", mult: 1.18, poise: 2, target: "single", apply: ["SUNDER"],
          desc: "Deals PHYSICAL DMG, inflicts SUNDER (-35% ARMOR), and breaks 2 POISE." },
        { id: "quake_maul", name: "Quake Maul", icon: "quake", kind: "SKILL", cost: 2,
          dmgType: "PHYS", scale: "atk", mult: 1.58, poise: 3, target: "single", heavy: true, shattersFrost: true,
          desc: "Heavy PHYSICAL hit (3 POISE). Consumes FROST to trigger SHATTER for huge TRUE DMG." },
        { id: "iron_verdict", name: "Iron Verdict", icon: "crown", kind: "ULT", cost: 3,
          dmgType: "TRUE", scale: "atk", mult: 1.1, armorTrueRatio: 0.65, poise: 2, target: "single", heavy: true, selfWard: 28,
          desc: "Deals PHYSICAL + TRUE DMG scaling with Bram's ARMOR, and grants +28 SHIELD." }
      ]
    },
    {
      id: "lyra", name: "Lyra", title: "Rime Scholar", role: "MAGE",
      color: "#6cb6c9", sprite: "lyra", portrait: "p_lyra",
      base: { maxHp: 108, atk: 10, mag: 31, armor: 12, mr: 28, crit: 0.18 },
      passive: {
        name: "Runic Echo", icon: "bolt",
        desc: "Triggering MELT or hitting a HEX target refunds +1 Aether and fires a bonus TRUE DMG spark (14 + 30% MAG)."
      },
      skills: [
        { id: "cinder_bolt", name: "Ash Bolt", icon: "bolt", kind: "BASIC", cost: 0, gainAether: 1,
          dmgType: "MAGIC", scale: "mag", mult: 1.0, poise: 1, target: "single", apply: ["BURN"],
          desc: "Basic (+1 Aether). Deals MAGIC DMG and stacks BURN." },
        { id: "frost_shard", name: "Rime Lance", icon: "frost", kind: "SKILL", cost: 1,
          dmgType: "MAGIC", scale: "mag", mult: 1.12, poise: 2, target: "single", apply: ["FROST"],
          desc: "Deals MAGIC DMG, inflicts FROST (primes SHATTER or MELT), and breaks 2 POISE." },
        { id: "ember_wave", name: "Ember Wave", icon: "nova", kind: "SKILL", cost: 2,
          dmgType: "MAGIC", scale: "mag", mult: 1.08, poise: 1, target: "all", apply: ["BURN"], meltsFrost: true, heavy: true,
          desc: "Hits ALL foes with MAGIC DMG and BURN. Consumes FROST to trigger 1.75× MELT Crit." },
        { id: "astral_rift", name: "Pale Rift", icon: "rift", kind: "ULT", cost: 3,
          dmgType: "TRUE", scale: "mag", mult: 1.25, perStatusTrue: 14, poise: 2, target: "single", heavy: true,
          desc: "Deals MAGIC DMG + 14 TRUE DMG for every active status stack on the target." }
      ]
    },
    {
      id: "sola", name: "Sola", title: "Vigil Keeper", role: "SUPPORT",
      color: "#6da384", sprite: "sola", portrait: "p_sola",
      base: { maxHp: 122, atk: 12, mag: 25, armor: 22, mr: 34, crit: 0.12 },
      passive: {
        name: "Vigil Wick", icon: "lantern",
        desc: "Healing or granting SHIELD to allies gives them +10 ARMOR & +10 MR (2 turns) and fires a homing MAGIC spark (55% MAG) at the weakest foe."
      },
      skills: [
        { id: "wick_lash", name: "Wick Spark", icon: "lantern", kind: "BASIC", cost: 0, gainAether: 1,
          dmgType: "MAGIC", scale: "mag", mult: 0.92, poise: 1, target: "single", healLowest: 10,
          desc: "Basic (+1 Aether). Deals MAGIC DMG and heals the most injured ally 10 HP." },
        { id: "hex_glare", name: "Hollow Hex", icon: "hex", kind: "SKILL", cost: 1,
          dmgType: "MAGIC", scale: "mag", mult: 0.9, poise: 2, target: "single", apply: ["HEX", "MARK"],
          desc: "Deals MAGIC DMG, inflicts HEX (-35% MR) and MARK (+35% next hit), and breaks 2 POISE." },
        { id: "vigil_ward", name: "Vigil Aegis", icon: "aegis", kind: "SKILL", cost: 2,
          dmgType: "SUP", scale: "mag", mult: 0, poise: 0, target: "squad", squadWard: 26, squadHealBase: 16, squadHealMag: 0.4,
          desc: "Grants ALL heroes +26 SHIELD and heals HP, cleansing debuffs & triggering Vigil Wick." },
        { id: "salt_ray", name: "Salt Reprisal", icon: "prism", kind: "ULT", cost: 2,
          dmgType: "TRUE", scale: "mag", mult: 1.25, poise: 2, target: "single", gainAether: 2, squadLifesteal: 0.35,
          desc: "Deals pure TRUE DMG (ignores ARMOR & MR), refunds +2 Aether, and heals party 35%." }
      ]
    }
  ],

  ENEMIES: {
    hound: {
      id: "hound", name: "Crag-Hound", sprite: "hound",
      maxHp: 108, armor: 24, mr: 12, poise: 3, shards: 48,
      intents: [
        { type: "atk", dmgType: "PHYS", dmg: 21, label: "⚔ 21 PHYS" },
        { type: "atk", dmgType: "PHYS", dmg: 28, label: "⚔ 28 REND" }
      ]
    },
    cantor: {
      id: "cantor", name: "Hollow Cantor", sprite: "cantor", float: true,
      maxHp: 94, armor: 10, mr: 52, poise: 3, shards: 52,
      intents: [
        { type: "aoe", dmgType: "MAGIC", dmg: 13, label: "✦ 13 ALL MAGIC" },
        { type: "atk", dmgType: "MAGIC", dmg: 25, label: "✦ 25 HEX BOLT" }
      ]
    },
    warden: {
      id: "warden", name: "Monolith Warden", sprite: "warden",
      maxHp: 165, armor: 58, mr: 16, poise: 4, shards: 80,
      intents: [
        { type: "atk", dmgType: "PHYS", dmg: 29, label: "⚔ 29 HALBERD" },
        { type: "ward", amt: 30, label: "🛡 +30 SHIELD" },
        { type: "aoe", dmgType: "PHYS", dmg: 16, label: "⚔ 16 QUAKE" }
      ]
    },
    sovereign: {
      id: "sovereign", name: "The Pale Sovereign", sprite: "sovereign", isBoss: true, float: true,
      maxHp: 410, armor: 46, mr: 44, poise: 6, shards: 260,
      intents: [
        { type: "aoe", dmgType: "MAGIC", dmg: 19, label: "✦ 19 PALE DELUGE" },
        { type: "atk", dmgType: "TRUE", dmg: 24, label: "◆ 24 TRUE EDICT" },
        { type: "atk", dmgType: "PHYS", dmg: 36, label: "⚔ 36 TWIN CLEAVE" },
        { type: "ward", amt: 40, label: "🛡 +40 AEGIS" }
      ]
    }
  },

  ITEMS: [
    { id: "c_maul", name: "Weathered Iron Head", slot: "weapon", icon: "maul", rarity: "COMMON", cost: 45, stats: { atk: 7, crit: 0.04 }, eff: "Basic attacks deal +5 PHYSICAL DMG." },
    { id: "c_rod", name: "Salt-Etched Rod", slot: "weapon", icon: "bolt", rarity: "COMMON", cost: 45, stats: { mag: 7, crit: 0.04 }, eff: "Magic skills deal +5 MAGIC DMG." },
    { id: "c_plate", name: "Riveted Shoulderplate", slot: "armor", icon: "armor", rarity: "COMMON", cost: 42, stats: { maxHp: 22, armor: 12 }, eff: "Start fights with +12 SHIELD." },
    { id: "c_cloak", name: "Mist-Woven Cloak", slot: "armor", icon: "armor", rarity: "COMMON", cost: 42, stats: { maxHp: 18, mr: 14 }, eff: "Start fights with +12 SHIELD." },
    { id: "c_scale", name: "Ledger's Brass Scale", slot: "relic", icon: "relic", rarity: "COMMON", cost: 50, stats: { atk: 4, mag: 4 }, eff: "+15% Saltglass harvested from monsters." },
    { id: "c_brooch", name: "Vigil Linen Pin", slot: "relic", icon: "shrine", rarity: "COMMON", cost: 52, stats: { maxHp: 16, crit: 0.07 }, eff: "+15% healing received." },

    { id: "r_axe", name: "Plate-Cracker Axe", slot: "weapon", icon: "sunder", rarity: "RARE", cost: 120, stats: { atk: 14, crit: 0.08 }, eff: "PHYSICAL attacks ignore 15 ARMOR.", special: "armPen15" },
    { id: "r_staff", name: "Glacier Prism Staff", slot: "weapon", icon: "frost", rarity: "RARE", cost: 124, stats: { mag: 15, crit: 0.08 }, eff: "MAGIC attacks ignore 15 MR.", special: "mrPen15" },
    { id: "r_bastion", name: "Limestone Cuirass", slot: "armor", icon: "aegis", rarity: "RARE", cost: 118, stats: { maxHp: 38, armor: 22, mr: 8 }, eff: "Start fights with +24 SHIELD.", special: "startWard24" },
    { id: "r_robe", name: "Warden's Stole", slot: "armor", icon: "lantern", rarity: "RARE", cost: 122, stats: { maxHp: 30, armor: 10, mr: 24 }, eff: "Heals & SHIELD grants are +25% stronger.", special: "healAmp25" },
    { id: "r_signet", name: "Fracture Signet", slot: "relic", icon: "quake", rarity: "RARE", cost: 138, stats: { atk: 7, mag: 7, crit: 0.1 }, eff: "Breaking POISE deals 26 TRUE DMG.", special: "poiseTrue26" },
    { id: "r_bell", name: "Salt-Guild Chime", slot: "relic", icon: "relic", rarity: "RARE", cost: 142, stats: { mag: 8, mr: 10 }, eff: "Start every battle with +1 Aether.", special: "startAether1" },

    { id: "e_blade", name: "Sun-Cracked Maul", slot: "weapon", icon: "sword", rarity: "EPIC", cost: 240, stats: { atk: 24, crit: 0.14 }, eff: "Critical hits deal +25% bonus TRUE DMG.", special: "critTrue25" },
    { id: "e_codex", name: "Rimefire Treatise", slot: "weapon", icon: "nova", rarity: "EPIC", cost: 248, stats: { mag: 26, crit: 0.12 }, eff: "SHATTER and MELT reactions deal +35% DMG.", special: "reactAmp35" },
    { id: "e_aegis", name: "Warden's Basalt Shell", slot: "armor", icon: "aegis", rarity: "EPIC", cost: 232, stats: { maxHp: 58, armor: 32, mr: 20 }, eff: "+40 Start SHIELD & 12 TRUE DMG thorns.", special: "thorns12" },
    { id: "e_chalice", name: "Ashen Chalice", slot: "relic", icon: "shrine", rarity: "EPIC", cost: 258, stats: { maxHp: 34, atk: 10, mag: 10 }, eff: "Heal for 22% of all damage dealt.", special: "vamp22" },

    { id: "u_verdict", name: "★ Pale Edict", slot: "weapon", icon: "crown", rarity: "UNIQUE", cost: 420, stats: { atk: 34, mag: 16, crit: 0.2 }, eff: "UNIQUE: 30% of all PHYSICAL & MAGIC DMG adds bonus TRUE DMG.", special: "trueConvert30" },
    { id: "u_lantern", name: "★ First Vigil Lantern", slot: "relic", icon: "prism", rarity: "UNIQUE", cost: 435, stats: { mag: 28, armor: 18, mr: 26 }, eff: "UNIQUE: +14 party SHIELD each turn & +1 Aether refund.", special: "eclipseAura" },
    { id: "u_heart", name: "★ Sovereign's Heart", slot: "armor", icon: "rift", rarity: "UNIQUE", cost: 410, stats: { maxHp: 85, armor: 38, mr: 38 }, eff: "UNIQUE: +60 SHIELD; taking hits boosts ATK & MAG +12%.", special: "kilnHeart" }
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
