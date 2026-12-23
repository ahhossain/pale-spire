import * as THREE from "three";
import "./styles.css";
import { ICONS } from "./data/icons.js";
import {
  CODEX, MASKS, WEAPONS, CLOAKS, ARMORS, GAUNTLETS,
  HERO_BASE, VESSEL_NAMES, VESSEL_TITLES, ENEMIES, FLOOR_WAVES
} from "./data/aspects.js";
import { createMaterialLibrary } from "./scene/materials.js";
import { SpireArena } from "./scene/arena.js";
import { VfxEngine, SFX } from "./scene/vfx.js";
import { VesselRig } from "./rigs/vesselRig.js";
import { EnemyRig } from "./rigs/enemyRigs.js";

// ===== RICH COLOR-CODED CLICKABLE STATUS KEYWORDS =====
const KW_REGEX = new RegExp(
  `\\b(${Object.keys(CODEX).sort((a, b) => b.length - a.length).map(k => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})\\b`,
  "g"
);
const formatRichText = (text) => String(text).replace(KW_REGEX, (m) => {
  const entry = CODEX[m];
  return entry ? `<span class="kw" data-kw="${m}" style="color:${entry.color}">${m}</span>` : m;
});

const pickRand = (arr) => arr[Math.floor(Math.random() * arr.length)];
const wait = (ms) => new Promise(r => setTimeout(r, ms));
const mitigate = (raw, resist) => {
  const eff = Math.max(-25, resist);
  return raw * (eff >= 0 ? 100 / (100 + eff) : 2 - 100 / (100 - eff));
};

// ===== THREE.JS SCENE SETUP (Ultra-Fast WebGL + Software-Renderer Auto-Scaling) =====
let vpW = window.innerWidth;
let vpH = window.innerHeight;
const stageEl = document.getElementById("stage3d");
const renderer = new THREE.WebGLRenderer({
  antialias: false,
  powerPreference: "high-performance",
  precision: "mediump",
  stencil: false
});
renderer.shadowMap.enabled = false;
renderer.toneMapping = THREE.NoToneMapping;

// Detect software WebGL (SwiftShader / llvmpipe / WARP) so we immediately scale cleanly!
let gpuName = "WebGL";
let isSoftwareGpu = false;
try {
  const gl = renderer.getContext();
  const dbg = gl.getExtension("WEBGL_debug_renderer_info");
  if (dbg) {
    gpuName = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || "WebGL");
    isSoftwareGpu = /swiftshader|llvmpipe|software|basic render|mesa offscreen/i.test(gpuName);
  }
} catch {}

let renderScale = isSoftwareGpu ? 0.55 : (vpW * vpH > 1440 * 900 ? 0.85 : 1.0);
const applyRenderScale = () => {
  renderer.setPixelRatio(renderScale);
  renderer.setSize(vpW, vpH, false);
};
applyRenderScale();
stageEl.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(32, vpW / vpH, 0.5, 90);
const camPosCur = new THREE.Vector3(0.4, 2.75, 5.4);
const camLookCur = new THREE.Vector3(0, 1.12, 0);
const camPosGoal = camPosCur.clone();
const camLookGoal = camLookCur.clone();
const scratchProj = new THREE.Vector3();
const scratchCamPos = new THREE.Vector3();
const scratchCamLook = new THREE.Vector3();
const scratchPunchDir = new THREE.Vector3();
camera.position.copy(camPosCur);
camera.lookAt(camLookCur);

const mats = createMaterialLibrary();
const arena = new SpireArena(scene, mats);
const vfx = new VfxEngine(scene);
const vesselRig = new VesselRig(mats);
scene.add(vesselRig.root);

let enemyRigs = [];

// ===== GAME STATE =====
const state = {
  mode: "FORGE",        // FORGE | COMBAT | SPOILS | END
  forgeTab: "FATE",     // FATE | CUSTOM
  floorIdx: 0,
  turn: 1,
  shards: 0,
  aether: 2,
  maxAether: 6,
  basicUsed: false,
  echoUsedThisTurn: false,
  busy: false,
  inspected: { type: "hero", idx: 0 },
  armedSkillIdx: null,
  hoverTarget: null,    // { type: "enemy" | "hero", idx }
  hero: {
    name: "Kael",
    title: "Kiln-Bound",
    hp: 150,
    ward: 0,
    grit: 0,
    sanctuaryTurns: 0,
    loadout: {
      mask: MASKS[0],
      weapon: WEAPONS[0],
      cloak: CLOAKS[0],
      armor: null,
      gauntlets: null
    }
  },
  enemies: []
};

// ===== DERIVED STATS & HELPERS =====
function getHeroStats() {
  const s = { ...HERO_BASE };
  const lo = state.hero.loadout;
  [lo.mask, lo.weapon, lo.cloak, lo.armor, lo.gauntlets].forEach(asp => {
    if (!asp?.stats) return;
    if (asp.stats.maxHp) s.maxHp += asp.stats.maxHp;
    if (asp.stats.atk) s.atk += asp.stats.atk;
    if (asp.stats.mag) s.mag += asp.stats.mag;
    if (asp.stats.armor) s.armor += asp.stats.armor;
    if (asp.stats.mr) s.mr += asp.stats.mr;
    if (asp.stats.crit) s.crit += asp.stats.crit;
  });
  if (state.hero.grit > 0) {
    s.atk = Math.round(s.atk * (1 + state.hero.grit * 0.10));
    s.armor = Math.round(s.armor * (1 + state.hero.grit * 0.15));
  }
  if (state.hero.sanctuaryTurns > 0) {
    s.armor = Math.round(s.armor * 1.25);
    s.mr = Math.round(s.mr * 1.25);
  }
  return s;
}

function getHeroSkills() {
  const lo = state.hero.loadout;
  const list = [];
  if (lo.weapon) list.push({ slot: "WEAPON", aspect: lo.weapon, skill: lo.weapon.skill });
  if (lo.cloak) list.push({ slot: "CLOAK", aspect: lo.cloak, skill: lo.cloak.skill });
  if (lo.armor) list.push({ slot: "ARMOR", aspect: lo.armor, skill: lo.armor.skill });
  else list.push({ slot: "ARMOR", locked: true, label: "ARMOR", hint: "Unlock after Floor 1 (2-Aether Heavy / AoE)" });
  if (lo.gauntlets) list.push({ slot: "GAUNTLETS", aspect: lo.gauntlets, skill: lo.gauntlets.skill });
  else list.push({ slot: "GAUNTLETS", locked: true, label: "GAUNTLETS", hint: "Unlock after Floor 1 (3-Aether Finisher)" });
  return list;
}

function getEnemyDef(e) {
  return {
    armor: Math.round(e.armor * (e.statuses.SUNDER ? 0.65 : 1)),
    mr: Math.round(e.mr * (e.statuses.HEX ? 0.65 : 1))
  };
}

function getEnemyIntentVal(e, it) {
  if (it.type === "ward") return Math.round((e.armor + e.mr) * (it.amtRatio || 0.55));
  return Math.round((e.atk || 20) * (it.mult || 1.0));
}

function formatEnemyIntent(e, it) {
  const val = getEnemyIntentVal(e, it);
  if (it.type === "ward") return `🛡 +${val} ${it.label.replace(/^🛡\s*\+?/, "")}`;
  return it.label.replace(/\d+%/, String(val));
}

function getArmedEntry() {
  if (state.armedSkillIdx === null || state.mode !== "COMBAT" || state.busy) return null;
  const entry = getHeroSkills()[state.armedSkillIdx];
  if (!entry || entry.locked) return null;
  const sk = entry.skill;
  if (sk.kind === "BASIC" && state.basicUsed) return null;
  if (state.aether < sk.cost) return null;
  return { ...entry, idx: state.armedSkillIdx };
}

function getPreviewEnemy() {
  if (state.hoverTarget?.type === "enemy") {
    const e = state.enemies[state.hoverTarget.idx];
    if (e && e.hp > 0) return e;
  }
  if (state.inspected?.type === "enemy") {
    const e = state.enemies[state.inspected.idx];
    if (e && e.hp > 0) return e;
  }
  return state.enemies.find(e => e.hp > 0) || null;
}

function estSkillDmg(sk, e) {
  if (!e || !sk || sk.mult <= 0) return 0;
  const st = getHeroStats();
  const def = getEnemyDef(e);
  let raw = (sk.scale === "atk" ? st.atk : st.mag) * sk.mult;
  if (state.hero.loadout.mask?.passive?.id === "toxic_catalyst") {
    const dotStacks = (e.statuses.POISON || 0) + (e.statuses.BLEED || 0) + (e.statuses.BURN || 0);
    raw *= (1 + Math.min(6, dotStacks) * 0.08);
  }
  if (e.statuses.MARK || e.broken) raw *= 1.35;
  let dmg = raw;
  if (sk.dmgType === "PHYS") dmg = mitigate(raw, def.armor);
  else if (sk.dmgType === "MAGIC") dmg = mitigate(raw, def.mr);
  else if (sk.armorTrueRatio) {
    dmg = mitigate(raw, def.armor) + st.armor * sk.armorTrueRatio * (e.broken ? 1.35 : 1);
  } else if (sk.perStatusMagRatio) {
    const stacks = Math.max(1, Object.values(e.statuses).reduce((a, b) => a + b, 0));
    dmg = mitigate(raw, def.mr) + stacks * st.mag * sk.perStatusMagRatio * (e.broken ? 1.35 : 1);
  }
  return Math.max(1, Math.round(dmg));
}

// ===== 3D TO SCREEN PROJECTION =====
function worldToScreen(vec3) {
  scratchProj.copy(vec3).project(camera);
  return {
    x: (scratchProj.x * 0.5 + 0.5) * vpW,
    y: (-scratchProj.y * 0.5 + 0.5) * vpH,
    visible: scratchProj.z < 1
  };
}

const floatsLayer = document.getElementById("floatsLayer");
function spawnFloat(worldPos, text, color = "#f1ece0", sub = "", big = false) {
  const sp = worldToScreen(worldPos);
  const el = document.createElement("div");
  el.className = `dmg-float${big ? " big" : ""}`;
  el.style.left = `${sp.x + (Math.random() - 0.5) * 28}px`;
  el.style.top = `${sp.y - 12}px`;
  el.innerHTML = `${sub ? `<span class="df-sub">${sub}</span>` : ""}<span class="df-val" style="color:${color}">${text}</span>`;
  floatsLayer.appendChild(el);
  setTimeout(() => el.remove(), 1080);
}

// ===== INTERACTIVE SKILL TOOLTIP & CODEX =====
const tipEl = document.getElementById("skillTooltip");
let tipHideTimer = null;
function showTip(title, tag, tagCol, rawDesc) {
  clearTimeout(tipHideTimer);
  tipEl.innerHTML = `
    <div class="tt-head">
      <span class="tt-title">${title}</span>
      <span class="tt-tag" style="color:${tagCol}">${tag}</span>
    </div>
    <div class="tt-body">${formatRichText(rawDesc)}</div>
    <div class="tt-hint">Click any colored status word above (or on any fighter) to see how it scales.</div>
  `;
  tipEl.classList.add("open");
}
function scheduleHideTip() {
  clearTimeout(tipHideTimer);
  tipHideTimer = setTimeout(() => tipEl.classList.remove("open"), 180);
}
tipEl.addEventListener("mouseenter", () => clearTimeout(tipHideTimer));
tipEl.addEventListener("mouseleave", scheduleHideTip);

const codexEl = document.getElementById("codexPopover");
function openCodex(key, ctx = {}) {
  const entry = CODEX[key];
  if (!entry) return;
  SFX.ui();
  const hst = getHeroStats();
  const effArmor = ctx.effArmor ?? (ctx.unit && ctx.unit.armor !== undefined ? getEnemyDef(ctx.unit).armor : hst.armor);
  const effMr = ctx.effMr ?? (ctx.unit && ctx.unit.mr !== undefined ? getEnemyDef(ctx.unit).mr : hst.mr);
  const physTakenPct = Math.round((100 / (100 + effArmor)) * 100);
  const magTakenPct = Math.round((100 / (100 + effMr)) * 100);
  const fullCtx = {
    ...ctx, effArmor, effMr,
    physTakenPct, physBlockedPct: 100 - physTakenPct,
    magTakenPct, magBlockedPct: 100 - magTakenPct,
    heroAtk: hst.atk, heroMag: hst.mag, grit: state.hero.grit
  };
  const titleSub = ctx.unit ? ` on ${ctx.unit.name}` : "";
  const liveStr = entry.liveCalc ? entry.liveCalc(fullCtx) : "";
  const quickKeys = Object.keys(CODEX);

  codexEl.innerHTML = `
    <div class="cx-head">
      <div class="cx-title" style="color:${entry.color}">
        <span>${entry.name}${ctx.stacks && ctx.stacks > 1 ? ` ×${ctx.stacks}` : ""}</span>
        <span style="font-size:9.5px;color:var(--muted);font-weight:700">${entry.category}${titleSub}</span>
      </div>
      <button class="cx-close" id="cxCloseBtn">✕</button>
    </div>
    <div class="cx-desc">${formatRichText(entry.desc)}</div>
    <div class="cx-box">
      <div class="cx-box-lbl">How It Scales</div>
      <div class="cx-live" style="color:var(--gold-bright);font-weight:700">${formatRichText(entry.scaling)}</div>
    </div>
    ${liveStr ? `<div class="cx-box"><div class="cx-box-lbl">Live Breakdown</div><div class="cx-live">${formatRichText(liveStr)}</div></div>` : ""}
    <div class="cx-quick">
      ${quickKeys.map(k => `<button class="cx-tab" data-kw="${k}" style="color:${CODEX[k].color};${k === key ? `border-color:${CODEX[k].color};background:#242b38` : ""}">${k}</button>`).join("")}
    </div>
  `;
  codexEl.classList.add("open");
  document.getElementById("cxCloseBtn").onclick = () => codexEl.classList.remove("open");
}

document.addEventListener("click", (ev) => {
  const kwEl = ev.target.closest("[data-kw]");
  if (kwEl) {
    ev.stopPropagation();
    openCodex(kwEl.dataset.kw);
    return;
  }
  if (codexEl.classList.contains("open") && !ev.target.closest("#codexPopover") && !ev.target.closest("#codexBtn") && !ev.target.closest(".stat-chip") && !ev.target.closest(".poise-row") && !ev.target.closest(".intent-badge") && !ev.target.closest(".ws-cell") && !ev.target.closest(".ws-pill")) {
    codexEl.classList.remove("open");
  }
});

// ===== HUD & FORGE UI =====
const setToast = (msg) => { document.getElementById("toastBanner").textContent = msg; };

function updateTopHud() {
  document.getElementById("floorNum").textContent = state.mode === "FORGE" ? "VESSEL FORGE" : `FLOOR ${state.floorIdx + 1}`;
  document.getElementById("saltNum").textContent = state.shards;
  const centerHud = document.getElementById("combatCenterHud");
  const bottomHud = document.getElementById("combatBottomHud");
  const toast = document.getElementById("toastBanner");
  const forgeLayer = document.getElementById("forgeLayer");

  if (state.mode === "COMBAT") {
    centerHud.classList.remove("hidden");
    bottomHud.classList.remove("hidden");
    toast.style.display = "block";
    forgeLayer.classList.remove("open");
  } else {
    centerHud.classList.add("hidden");
    bottomHud.classList.add("hidden");
    toast.style.display = "none";
    tipEl.classList.remove("open");
    if (state.mode === "FORGE") forgeLayer.classList.add("open");
    else forgeLayer.classList.remove("open");
  }
}

function rollFateVessel(withVfx = true) {
  state.hero.name = pickRand(VESSEL_NAMES);
  state.hero.title = pickRand(VESSEL_TITLES);
  state.hero.loadout = {
    mask: pickRand(MASKS),
    weapon: pickRand(WEAPONS),
    cloak: pickRand(CLOAKS),
    armor: null,
    gauntlets: null
  };
  rebuildHeroRig(withVfx);
  renderForge();
}

function rebuildHeroRig(withVfx = true) {
  vesselRig.buildFromLoadout(state.hero.loadout);
  if (withVfx) vfx.spawnForgeSwirl(vesselRig.root.position);
}

function openForge() {
  state.mode = "FORGE";
  state.busy = false;
  state.armedSkillIdx = null;
  state.hoverTarget = null;
  state.floorIdx = 0;
  state.shards = 0;
  clearEnemies();

  document.getElementById("spoilsOverlay").classList.remove("open");
  document.getElementById("endOverlay").classList.remove("open");
  document.getElementById("unitPlatesLayer").innerHTML = "";

  // Center the Vessel heroically on the kintsugi gold inlay circle for the Forge!
  vesselRig.basePos.set(0, 0, 0);
  vesselRig.root.position.set(0, 0, 0);
  vesselRig.root.rotation.y = 0;
  vesselRig.setShieldVisible(false);

  camPosGoal.set(0.15, 2.55, 5.6);
  camLookGoal.set(0, 1.15, 0);

  rollFateVessel(false);
  updateTopHud();
}

function renderForge() {
  const lo = state.hero.loadout;
  const st = getHeroStats();

  document.getElementById("modeFateBtn").classList.toggle("active", state.forgeTab === "FATE");
  document.getElementById("modeCustomBtn").classList.toggle("active", state.forgeTab === "CUSTOM");
  document.getElementById("fateSection").classList.toggle("hidden", state.forgeTab !== "FATE");
  document.getElementById("customSection").classList.toggle("hidden", state.forgeTab !== "CUSTOM");

  document.getElementById("fateName").textContent = `${state.hero.name} · ${state.hero.title}`;
  document.getElementById("fateAspectList").innerHTML = [
    { slot: "Mask · Passive", asp: lo.mask, sub: lo.mask.passive.name },
    { slot: "Weapon · Basic Attack", asp: lo.weapon, sub: `${lo.weapon.skill.name} (${lo.weapon.subtitle})` },
    { slot: "Cloak · Utility Spell", asp: lo.cloak, sub: `${lo.cloak.skill.name} (${lo.cloak.subtitle})` }
  ].map(r => `
    <div class="fate-row">
      <div class="fate-ico">${ICONS[r.asp.icon] || ICONS.mask}</div>
      <div>
        <div class="fate-slot">${r.slot}</div>
        <div class="fate-val">${r.asp.name}</div>
        <div class="fate-hint">${r.sub}</div>
      </div>
    </div>
  `).join("");

  // Custom pickers
  const renderPicker = (elId, items, cur, key) => {
    const el = document.getElementById(elId);
    el.innerHTML = "";
    items.forEach(it => {
      const b = document.createElement("button");
      b.className = `aspect-btn ${cur.id === it.id ? "selected" : ""}`;
      b.innerHTML = `
        <div class="ab-ico" ${it.accentColor ? `style="color:${it.accentColor}"` : ""}>${ICONS[it.icon] || ICONS.mask}</div>
        <div><div class="ab-name">${it.name}</div><div class="ab-sub">${it.subtitle}</div></div>
      `;
      b.onclick = () => {
        state.hero.loadout[key] = it;
        rebuildHeroRig(true);
        renderForge();
      };
      el.appendChild(b);
    });
  };
  renderPicker("maskPicker", MASKS, lo.mask, "mask");
  renderPicker("weaponPicker", WEAPONS, lo.weapon, "weapon");
  renderPicker("cloakPicker", CLOAKS, lo.cloak, "cloak");

  // Right-side Live Vessel Summary
  document.getElementById("summaryName").textContent = `${state.hero.name.toUpperCase()} · ${state.hero.title.toUpperCase()}`;
  document.getElementById("summaryStats").innerHTML = `
    <div class="fr-stat"><span>HP</span><b>${st.maxHp}</b></div>
    <div class="fr-stat"><span>ATK</span><b style="color:var(--c-phys)">${st.atk}</b></div>
    <div class="fr-stat"><span>MAG</span><b style="color:var(--c-magic)">${st.mag}</b></div>
    <div class="fr-stat"><span>ARM</span><b style="color:var(--c-sunder)">${st.armor}</b></div>
    <div class="fr-stat"><span>MR</span><b style="color:var(--c-magic)">${st.mr}</b></div>
    <div class="fr-stat"><span>CRIT</span><b>${Math.round(st.crit * 100)}%</b></div>
  `;
  document.getElementById("summaryKit").innerHTML = `
    <div class="kit-item">
      <div class="ki-head"><span class="ki-name">Passive: ${lo.mask.passive.name}</span><span class="ki-tag">MASK</span></div>
      <div class="ki-desc">${formatRichText(lo.mask.passive.desc)}</div>
    </div>
    <div class="kit-item" style="border-left-color:var(--sage)">
      <div class="ki-head"><span class="ki-name">${lo.weapon.skill.name}</span><span class="ki-tag" style="color:var(--sage)">FREE · 1×/TURN</span></div>
      <div class="ki-desc">${formatRichText(lo.weapon.skill.desc)}</div>
    </div>
    <div class="kit-item" style="border-left-color:${lo.cloak.accentColor}">
      <div class="ki-head"><span class="ki-name">${lo.cloak.skill.name}</span><span class="ki-tag">${lo.cloak.skill.cost} AETHER · UTILITY</span></div>
      <div class="ki-desc">${formatRichText(lo.cloak.skill.desc)}</div>
    </div>
  `;
}

// ===== COMBAT SETUP & 3D POSITIONING =====
function clearEnemies() {
  enemyRigs.forEach(rig => scene.remove(rig.root));
  enemyRigs = [];
  state.enemies = [];
}

function getEnemySlotPos(idx, count) {
  if (count === 1) return new THREE.Vector3(2.5, 0, 0.2);
  if (count === 2) return idx === 0 ? new THREE.Vector3(2.1, 0, -1.05) : new THREE.Vector3(2.85, 0, 1.35);
  const pts = [
    new THREE.Vector3(1.9, 0, -1.55),
    new THREE.Vector3(3.1, 0, 0.2),
    new THREE.Vector3(2.15, 0, 1.85)
  ];
  return pts[idx] || new THREE.Vector3(2.5, 0, 0);
}

function startFloor(floorIdx) {
  state.mode = "COMBAT";
  state.floorIdx = floorIdx;
  const wave = FLOOR_WAVES[Math.min(floorIdx, FLOOR_WAVES.length - 1)];

  document.getElementById("spoilsOverlay").classList.remove("open");
  document.getElementById("endOverlay").classList.remove("open");

  clearEnemies();
  const st = getHeroStats();
  state.hero.hp = st.maxHp;
  state.hero.ward = state.hero.loadout.mask?.passive?.id === "vigil_ward" ? Math.round(st.maxHp * 0.20) : 0;
  state.hero.grit = 0;
  state.hero.sanctuaryTurns = 0;

  // Position Hero on the left of the floating terrace, angled 3/4 toward camera & enemies!
  vesselRig.basePos.set(-2.4, 0, 0.45);
  vesselRig.root.position.copy(vesselRig.basePos);
  vesselRig.root.rotation.y = Math.PI * 0.34;
  vesselRig.setShieldVisible(state.hero.ward > 0);

  // Spawn Articulated 3D Enemies on the right!
  wave.enemies.forEach((id, i) => {
    const tpl = ENEMIES[id];
    const sc = 1 + floorIdx * 0.14;
    const maxHp = Math.round(tpl.maxHp * sc);
    const atk = Math.round(tpl.atk * (1 + floorIdx * 0.08));
    const enemy = {
      ...tpl, hp: maxHp, maxHp, atk, maxPoise: tpl.poise,
      ward: 0, broken: false, harvested: false,
      statuses: {}, intentIdx: 0, intent: tpl.intents[0]
    };
    state.enemies.push(enemy);

    const rig = new EnemyRig(mats, tpl.rigType, i);
    const pos = getEnemySlotPos(i, wave.enemies.length);
    rig.basePos.copy(pos);
    rig.root.position.copy(pos);
    rig.root.rotation.y = -Math.PI * 0.58;
    scene.add(rig.root);
    enemyRigs.push(rig);
    vfx.spawnRing(pos, "#e2b862", 1.8, 0.45);
  });

  // True Hades-style 3/4 Diamond Isometric Battle Camera!
  camPosGoal.set(-3.4, 8.2, 10.6);
  camLookGoal.set(0.25, 0.85, 0.1);

  state.turn = 1;
  state.aether = 2;
  state.basicUsed = false;
  state.echoUsedThisTurn = false;
  state.busy = false;
  state.armedSkillIdx = null;
  state.hoverTarget = null;
  state.inspected = { type: "hero", idx: 0 };

  setToast(`${wave.name} — Click any 3D fighter to inspect stats, or click a skill then pick its target.`);
  updateTopHud();
  syncDock();
  syncUnitPlates();
}

// ===== INSPECTION & TWO-STEP SKILL TARGETING =====
function inspectUnit(type, idx) {
  state.inspected = { type, idx };
  SFX.ui();
  syncDock();
  syncUnitPlates();
}

function cancelAim(silent = false) {
  if (state.armedSkillIdx === null) return;
  state.armedSkillIdx = null;
  state.hoverTarget = null;
  if (!silent) SFX.ui();
  setToast("Your Turn — Gain +2 Aether each turn. Click a skill to aim, or click any 3D fighter to inspect.");
  syncDock();
  syncUnitPlates();
}

function armSkill(idx) {
  if (state.mode !== "COMBAT" || state.busy) return;
  const entry = getHeroSkills()[idx];
  if (!entry || entry.locked) return;
  const sk = entry.skill;
  if (sk.kind === "BASIC" && state.basicUsed) return;
  if (state.aether < sk.cost) return;

  if (state.armedSkillIdx === idx) {
    cancelAim();
    return;
  }
  state.armedSkillIdx = idx;
  state.hoverTarget = null;
  tipEl.classList.remove("open");
  SFX.ui();

  if (sk.target === "self") setToast(`Aiming ${sk.name} (SELF) — Click your hero to cast, or Esc to cancel.`);
  else if (sk.target === "all") setToast(`Aiming ${sk.name} (ALL ENEMIES) — Click any enemy to unleash, or Esc to cancel.`);
  else if (sk.target === "random") setToast(`Aiming ${sk.name} (RANDOM ×${sk.hits}) — Click any enemy to unleash, or Esc to cancel.`);
  else setToast(`Aiming ${sk.name} — Click a highlighted enemy to strike, or Esc to cancel.`);

  syncDock();
  syncUnitPlates();
}

// ===== 3-ZONE BOTTOM HUD & UNIT WINGS =====
function ensureInspectedValid() {
  if (state.inspected?.type === "enemy") {
    const e = state.enemies[state.inspected.idx];
    if (!e || e.hp <= 0) state.inspected = { type: "hero", idx: 0 };
  }
}

function syncUnitWings() {
  const statsPanel = document.getElementById("unitStatsPanel");
  const statusPanel = document.getElementById("unitStatusPanel");
  if (state.mode !== "COMBAT") {
    statsPanel.innerHTML = "";
    statusPanel.innerHTML = "";
    return;
  }
  ensureInspectedValid();

  if (state.inspected.type === "enemy") {
    const e = state.enemies[state.inspected.idx];
    const def = getEnemyDef(e);
    statsPanel.className = "hud-wing stats-wing is-enemy";
    statsPanel.style.borderLeftColor = "var(--crimson)";
    statusPanel.className = "hud-wing status-wing is-enemy";
    statusPanel.style.borderRightColor = "var(--crimson)";

    statsPanel.innerHTML = `
      <div class="wing-head">
        <span class="wing-name" style="color:var(--crimson)">${e.name}</span>
        <span class="wing-role" style="color:var(--crimson)">ENEMY</span>
      </div>
      <div class="wing-stats-grid">
        <div class="ws-cell"><span>HP</span><b>${Math.ceil(e.hp)}/${e.maxHp}</b></div>
        <div class="ws-cell clickable" data-wkw="PHYSICAL"><span>ATK</span><b style="color:var(--c-phys)">${e.atk}</b></div>
        <div class="ws-cell clickable" data-wkw="ARMOR"><span>ARM</span><b style="color:${e.statuses.SUNDER ? "var(--c-sunder)" : "var(--porcelain)"}">${def.armor}</b></div>
        <div class="ws-cell clickable" data-wkw="MR"><span>MR</span><b style="color:${e.statuses.HEX ? "var(--c-hex)" : "var(--c-magic)"}">${def.mr}</b></div>
        <div class="ws-cell clickable" data-wkw="POISE"><span>POISE</span><b style="color:var(--gold-bright)">${e.poise}/${e.maxPoise}</b></div>
        <div class="ws-cell"><span>SALT</span><b style="color:var(--gold)">◆ ${e.shards}</b></div>
      </div>
    `;
    statsPanel.querySelectorAll("[data-wkw]").forEach(el => {
      el.onclick = (ev) => { ev.stopPropagation(); openCodex(el.dataset.wkw, { unit: e, effArmor: def.armor, effMr: def.mr }); };
    });

    const ic = e.broken ? "var(--c-poise)" : e.intent.dmgType === "MAGIC" ? "var(--c-magic)" : e.intent.type === "ward" ? "var(--c-shield)" : "var(--crimson)";
    statusPanel.innerHTML = `
      <div class="wing-head">
        <span class="wing-name">STATUSES</span>
        <span class="wing-role" style="color:var(--crimson)">${e.name}</span>
      </div>
      <div class="wing-status-list" id="wingStatusList"></div>
      <div class="ws-note">
        <span><b style="color:var(--muted)">Next:</b> <span style="color:${ic};font-weight:800">${e.broken ? "STUNNED" : formatEnemyIntent(e, e.intent)}</span></span>
        <span style="opacity:0.7;font-size:9px">${e.broken ? "Poise Broken" : e.intent.label}</span>
      </div>
    `;
    const list = statusPanel.querySelector("#wingStatusList");
    let count = 0;
    if (e.broken) {
      count++;
      const b = document.createElement("button");
      b.className = "ws-pill"; b.style.color = "var(--c-poise)"; b.style.borderColor = "var(--c-poise)";
      b.innerHTML = `POISE BROKEN <span class="ws-sub">Stunned</span>`;
      b.onclick = (ev) => { ev.stopPropagation(); openCodex("POISE", { unit: e }); };
      list.appendChild(b);
    }
    if (e.ward > 0) {
      count++;
      const b = document.createElement("button");
      b.className = "ws-pill"; b.style.color = "var(--c-shield)"; b.style.borderColor = "var(--c-shield)";
      b.innerHTML = `SHIELD <span class="ws-sub">${Math.ceil(e.ward)}</span>`;
      b.onclick = (ev) => { ev.stopPropagation(); openCodex("SHIELD", { unit: e }); };
      list.appendChild(b);
    }
    Object.entries(e.statuses).forEach(([k, v]) => {
      if (!v) return;
      count++;
      const entry = CODEX[k];
      const b = document.createElement("button");
      b.className = "ws-pill";
      b.style.color = entry ? entry.color : "var(--porcelain)";
      b.style.borderColor = entry ? entry.color : "var(--line)";
      const sub = (k === "POISON" || k === "BLEED" || k === "BURN") ? `×${v}` : (k === "SUNDER" || k === "HEX") ? `${v}t` : "";
      b.innerHTML = `${k}${sub ? ` <span class="ws-sub">${sub}</span>` : ""}`;
      b.onclick = (ev) => { ev.stopPropagation(); openCodex(k, { unit: e, stacks: v, effArmor: def.armor, effMr: def.mr }); };
      list.appendChild(b);
    });
    if (!count) list.innerHTML = `<span class="ws-empty">No active statuses</span>`;
    return;
  }

  // Hero inspection
  const st = getHeroStats();
  const lo = state.hero.loadout;
  const acc = lo.cloak?.accentColor || "var(--gold)";
  statsPanel.className = "hud-wing stats-wing";
  statsPanel.style.borderLeftColor = acc;
  statusPanel.className = "hud-wing status-wing";
  statusPanel.style.borderRightColor = acc;

  statsPanel.innerHTML = `
    <div class="wing-head">
      <span class="wing-name">${state.hero.name}</span>
      <span class="wing-role" style="color:${acc}">${state.hero.title}</span>
    </div>
    <div class="wing-stats-grid">
      <div class="ws-cell"><span>HP</span><b>${Math.ceil(state.hero.hp)}/${st.maxHp}</b></div>
      <div class="ws-cell clickable" data-wkw="PHYSICAL"><span>ATK</span><b style="color:var(--c-phys)">${st.atk}</b></div>
      <div class="ws-cell clickable" data-wkw="MAGIC"><span>MAG</span><b style="color:var(--c-magic)">${st.mag}</b></div>
      <div class="ws-cell clickable" data-wkw="ARMOR"><span>ARM</span><b style="color:var(--c-sunder)">${st.armor}</b></div>
      <div class="ws-cell clickable" data-wkw="MR"><span>MR</span><b style="color:var(--c-magic)">${st.mr}</b></div>
      <div class="ws-cell"><span>CRIT</span><b>${Math.round(st.crit * 100)}%</b></div>
    </div>
  `;
  statsPanel.querySelectorAll("[data-wkw]").forEach(el => {
    el.onclick = (ev) => { ev.stopPropagation(); openCodex(el.dataset.wkw, { unit: { name: state.hero.name }, effArmor: st.armor, effMr: st.mr }); };
  });

  statusPanel.innerHTML = `
    <div class="wing-head">
      <span class="wing-name">STATUSES &amp; BUFFS</span>
      <span class="wing-role" style="color:${acc}">${state.hero.name}</span>
    </div>
    <div class="wing-status-list" id="wingStatusList"></div>
    <div class="ws-note">
      <span><b style="color:var(--gold)">Passive:</b> ${lo.mask.passive.name}</span>
      <span style="color:${state.basicUsed ? "var(--muted)" : "var(--sage)"};font-weight:800;font-size:9px">${state.basicUsed ? "BASIC USED" : "BASIC READY"}</span>
    </div>
  `;
  const list = statusPanel.querySelector("#wingStatusList");
  let count = 0;
  if (state.hero.ward > 0) {
    count++;
    const b = document.createElement("button");
    b.className = "ws-pill"; b.style.color = "var(--c-shield)"; b.style.borderColor = "var(--c-shield)";
    b.innerHTML = `SHIELD <span class="ws-sub">${Math.ceil(state.hero.ward)}</span>`;
    b.onclick = (ev) => { ev.stopPropagation(); openCodex("SHIELD"); };
    list.appendChild(b);
  }
  if (state.hero.grit > 0) {
    count++;
    const b = document.createElement("button");
    b.className = "ws-pill"; b.style.color = "var(--c-phys)"; b.style.borderColor = "var(--c-phys)";
    b.innerHTML = `GRIT ${state.hero.grit}/4 <span class="ws-sub">+${state.hero.grit * 10}% ATK</span>`;
    b.onclick = (ev) => { ev.stopPropagation(); openCodex("GRIT", { grit: state.hero.grit }); };
    list.appendChild(b);
  }
  if (state.hero.sanctuaryTurns > 0) {
    count++;
    const b = document.createElement("button");
    b.className = "ws-pill"; b.style.color = "var(--sage)"; b.style.borderColor = "var(--sage)";
    b.innerHTML = `VIGIL <span class="ws-sub">+25% ARM/MR · ${state.hero.sanctuaryTurns}t</span>`;
    b.onclick = (ev) => { ev.stopPropagation(); openCodex("ARMOR", { unit: { name: state.hero.name }, effArmor: st.armor, effMr: st.mr }); };
    list.appendChild(b);
  }
  if (!count) list.innerHTML = `<span class="ws-empty">No active buffs</span>`;
}

function syncDock() {
  updateTopHud();
  if (state.mode !== "COMBAT") return;

  const ab = document.getElementById("aetherBar");
  ab.innerHTML = "";
  for (let i = 0; i < state.maxAether; i++) {
    const pip = document.createElement("div");
    pip.className = `a-pip ${i < state.aether ? "on" : ""}`;
    ab.appendChild(pip);
  }
  const txt = document.createElement("span");
  txt.className = "a-txt";
  txt.textContent = `${state.aether}/${state.maxAether}`;
  const gain = document.createElement("span");
  gain.className = "a-gain";
  gain.textContent = "(+2/t)";
  ab.append(txt, gain);
  document.getElementById("turnTag").textContent = `TURN ${state.turn}`;

  // Aiming banner
  const armed = getArmedEntry();
  const aimEl = document.getElementById("aimBanner");
  if (armed) {
    const sk = armed.skill;
    let modeTxt = "SINGLE TARGET", modeBg = "#4a1c22", modeCol = "#ffd8dc", hint = "Click a highlighted enemy";
    if (sk.target === "all") { modeTxt = "ALL ENEMIES"; modeBg = "#163846"; modeCol = "#dcf7fc"; hint = "Click any enemy to hit all"; }
    else if (sk.target === "random") { modeTxt = `RANDOM ×${sk.hits}`; modeBg = "#443616"; modeCol = "#faebca"; hint = "Click any enemy to unleash"; }
    else if (sk.target === "self") { modeTxt = "SELF UTILITY"; modeBg = "#193a2a"; modeCol = "#daf7e6"; hint = "Click your hero to cast"; }
    aimEl.innerHTML = `
      <span class="aim-mode-tag" style="background:${modeBg};color:${modeCol}">${modeTxt}</span>
      <span>${sk.name} · <span style="color:var(--muted);font-weight:700">${hint}</span></span>
      <button class="aim-cancel-btn" id="aimCancelBtn">✕ Cancel</button>
    `;
    aimEl.classList.add("open");
    document.getElementById("aimCancelBtn").onclick = (ev) => { ev.stopPropagation(); cancelAim(); };
  } else {
    aimEl.classList.remove("open");
    aimEl.innerHTML = "";
  }

  // Vessel crest badge (clicking inspects hero & shows passive!)
  const lo = state.hero.loadout;
  const vb = document.getElementById("vesselBadge");
  vb.innerHTML = `
    <div class="vb-crest" style="border-color:${lo.cloak.accentColor}">${ICONS[lo.mask.icon] || ICONS.mask}</div>
    <div class="vb-name">${state.hero.name}</div>
  `;
  vb.onclick = () => inspectUnit("hero", 0);
  vb.onmouseenter = () => showTip(`Passive: ${lo.mask.passive.name}`, lo.mask.name.toUpperCase(), "var(--gold)", lo.mask.passive.desc);
  vb.onmouseleave = scheduleHideTip;

  // 4 Aspect Skill Tiles (Weapon Basic, Cloak Utility, Armor Skill, Gauntlets Finisher)
  const sr = document.getElementById("skillsRow");
  sr.innerHTML = "";
  const tgt = getPreviewEnemy();
  const hst = getHeroStats();
  const typeCol = { PHYS: "var(--c-phys)", MAGIC: "var(--c-magic)", TRUE: "var(--c-true)", SUP: "var(--c-sup)" };
  const typeSym = { PHYS: "⚔", MAGIC: "✦", TRUE: "◆", SUP: "🛡" };
  const typeName = { PHYS: "PHYSICAL", MAGIC: "MAGIC", TRUE: "TRUE DMG", SUP: "UTILITY" };

  getHeroSkills().forEach((entry, idx) => {
    const b = document.createElement("button");
    if (entry.locked) {
      b.className = "skill-tile locked";
      b.innerHTML = `
        <span class="t-key">${idx + 1}</span>
        ${ICONS[entry.slot === "ARMOR" ? "armor" : "gauntlets"]}
        <span class="t-val" style="color:var(--muted)">LOCKED</span>
      `;
      b.onmouseenter = () => showTip(`${entry.label} Aspect (Locked)`, "CLIMB SPOIL", "var(--gold)", entry.hint);
      b.onmouseleave = scheduleHideTip;
      sr.appendChild(b);
      return;
    }

    const sk = entry.skill;
    const isBasicUsed = sk.kind === "BASIC" && state.basicUsed;
    const isArmed = state.armedSkillIdx === idx;
    b.className = `skill-tile${isArmed ? " armed" : ""}`;
    b.style.borderBottomColor = typeCol[sk.dmgType];
    b.disabled = state.busy || isBasicUsed || state.aether < sk.cost;

    let syn = "";
    if (sk.shattersFrost && state.enemies.some(en => en.hp > 0 && en.statuses.FROST)) syn = "SHATTER";
    else if (sk.meltsFrost && state.enemies.some(en => en.hp > 0 && en.statuses.FROST)) syn = "MELT";
    else if (sk.chainMult) syn = "CHAIN";
    else if (state.hero.grit >= 4 && sk.mult > 0) syn = "TRUE DMG";

    const est = estSkillDmg(sk, tgt);
    const valStr = isBasicUsed
      ? "USED"
      : sk.dmgType === "SUP"
        ? `🛡 +${Math.round(Math.max(hst.mag, hst.armor) * (sk.selfWardBestRatio || 1))}`
        : (sk.hits || 1) > 1
          ? `${typeSym[sk.dmgType]} ${est}×${sk.hits}`
          : `${typeSym[sk.dmgType]} ${est}`;

    b.innerHTML = `
      ${syn && !isBasicUsed ? `<span class="t-syn">${syn}</span>` : ""}
      <span class="t-key">${idx + 1}</span>
      <span class="t-cost ${sk.cost === 0 ? "free" : ""}">${sk.cost === 0 ? "FREE" : sk.cost}</span>
      ${ICONS[sk.icon] || ICONS.maul}
      <span class="t-val" style="color:${isBasicUsed ? "var(--muted)" : typeCol[sk.dmgType]}">${valStr}</span>
    `;
    b.onclick = () => armSkill(idx);
    const tgtTag = sk.target === "all" ? "ALL FOES" : sk.target === "random" ? `RANDOM ×${sk.hits}` : sk.target === "self" ? "SELF" : "1 FOE";
    b.onmouseenter = () => showTip(sk.name, `${typeName[sk.dmgType]} · ${tgtTag} · ${sk.cost === 0 ? "FREE (1×/turn)" : sk.cost + " Aether"}`, typeCol[sk.dmgType], sk.desc);
    b.onmouseleave = scheduleHideTip;
    sr.appendChild(b);
  });

  document.getElementById("endBtn").disabled = state.busy;
  syncUnitWings();
}

// ===== 3D-PROJECTED UNIT PLATES & TARGET INDICATORS =====
const platesLayer = document.getElementById("unitPlatesLayer");
let trackedOverlays = []; // { el, getWorldPos, offsetY, minTop }

function syncUnitPlates() {
  platesLayer.innerHTML = "";
  trackedOverlays = [];
  if (state.mode !== "COMBAT") return;

  const armed = getArmedEntry();
  const typeSym = { PHYS: "⚔", MAGIC: "✦", TRUE: "◆", SUP: "🛡" };
  const hst = getHeroStats();

  // Hero Plate
  const hPlate = document.createElement("div");
  hPlate.className = "unit-plate";
  const hPct = Math.max(0, (state.hero.hp / hst.maxHp) * 100);
  hPlate.innerHTML = `
    <div class="up-hp-wrap ${state.hero.ward > 0 ? "warded" : ""}">
      <div class="up-hp-fill" style="width:${hPct}%;background:${hPct < 30 ? "var(--crimson)" : "var(--sage)"}"></div>
    </div>
    <div class="up-hp-num">${Math.ceil(state.hero.hp)}/${hst.maxHp}${state.hero.ward > 0 ? ` <span style="color:var(--c-shield)">+${Math.ceil(state.hero.ward)}</span>` : ""}</div>
    <div class="up-chips"></div>
  `;
  hPlate.onclick = (ev) => {
    if (ev.target.closest(".stat-chip")) return;
    ev.stopPropagation();
    if (armed && armed.skill.target === "self") { executeSkill(armed.idx, 0); return; }
    if (armed) cancelAim(true);
    inspectUnit("hero", 0);
  };
  const hChips = hPlate.querySelector(".up-chips");
  if (state.hero.ward > 0) {
    const c = document.createElement("button");
    c.className = "stat-chip"; c.style.color = "var(--c-shield)"; c.textContent = `SHIELD ${Math.ceil(state.hero.ward)}`;
    c.onclick = (ev) => { ev.stopPropagation(); openCodex("SHIELD"); };
    hChips.appendChild(c);
  }
  if (state.hero.grit > 0) {
    const c = document.createElement("button");
    c.className = "stat-chip"; c.style.color = "var(--c-phys)"; c.textContent = `GRIT ${state.hero.grit}/4`;
    c.onclick = (ev) => { ev.stopPropagation(); openCodex("GRIT", { grit: state.hero.grit }); };
    hChips.appendChild(c);
  }
  if (state.hero.sanctuaryTurns > 0) {
    const c = document.createElement("button");
    c.className = "stat-chip"; c.style.color = "var(--sage)"; c.textContent = `+25% ARM/MR`;
    c.onclick = (ev) => { ev.stopPropagation(); openCodex("ARMOR", { unit: { name: state.hero.name }, effArmor: hst.armor, effMr: hst.mr }); };
    hChips.appendChild(c);
  }
  platesLayer.appendChild(hPlate);
  trackedOverlays.push({ el: hPlate, getWorldPos: () => vesselRig.root.position.clone(), offsetY: 16 });

  // Hero SELF Target Indicator
  if (armed && armed.skill.target === "self") {
    const sk = armed.skill;
    const wardAmt = Math.round(Math.max(hst.mag, hst.armor) * (sk.selfWardBestRatio || 1));
    const ind = document.createElement("button");
    ind.className = `target-ind self${state.hoverTarget?.type === "hero" ? " hovered" : ""}`;
    ind.dataset.ttype = "hero"; ind.dataset.tidx = "0";
    ind.innerHTML = `<span>🛡 CAST ON SELF</span><span class="ti-sub">+${wardAmt} 🛡 · +25% ARM/MR</span>`;
    ind.onmouseenter = () => { state.hoverTarget = { type: "hero", idx: 0 }; };
    ind.onmouseleave = () => { state.hoverTarget = null; };
    ind.onclick = (ev) => { ev.stopPropagation(); executeSkill(armed.idx, 0); };
    platesLayer.appendChild(ind);
    trackedOverlays.push({ el: ind, getWorldPos: () => vesselRig.getHeadWorldPos(), offsetY: -16, minTop: 94 });
  }

  // Enemy Plates, Intents & Target Indicators
  state.enemies.forEach((e, i) => {
    if (e.hp <= 0) return;
    const rig = enemyRigs[i];
    const def = getEnemyDef(e);
    const isAimingEnemies = armed && armed.skill.target !== "self";

    if (isAimingEnemies) {
      const sk = armed.skill;
      const mode = sk.target === "all" ? "all" : sk.target === "random" ? "random" : "single";
      const est = estSkillDmg(sk, e);
      const hits = sk.hits || 1;
      const estStr = mode === "random"
        ? `${typeSym[sk.dmgType]} ${est}/hit`
        : hits > 1
          ? `${typeSym[sk.dmgType]} ${est}×${hits}`
          : `${typeSym[sk.dmgType]} ${est}`;
      let topLabel = "▼ TARGET";
      let subLabel = estStr;
      if (mode === "single" && sk.shattersFrost && e.statuses.FROST) topLabel = "▼ SHATTER!";
      else if (mode === "all") {
        topLabel = (sk.meltsFrost && e.statuses.FROST) ? "✦ ALL · MELT!" : "✦ ALL ENEMIES";
        subLabel = `Click any foe · ${estStr}`;
      } else if (mode === "random") {
        topLabel = `✦ RANDOM ×${hits}`;
        subLabel = `Click any foe · ${estStr}`;
      }
      const ind = document.createElement("button");
      ind.className = `target-ind ${mode}`;
      ind.dataset.ttype = "enemy"; ind.dataset.tidx = String(i);
      ind.innerHTML = `<span>${topLabel}</span><span class="ti-sub">${subLabel}</span>`;
      ind.onmouseenter = () => { state.hoverTarget = { type: "enemy", idx: i }; };
      ind.onmouseleave = () => { state.hoverTarget = null; };
      ind.onclick = (ev) => { ev.stopPropagation(); executeSkill(armed.idx, i); };
      platesLayer.appendChild(ind);
      trackedOverlays.push({ el: ind, getWorldPos: () => rig.getHeadWorldPos(), offsetY: -40, minTop: 94 });
    }

    // Intent Badge
    const intentEl = document.createElement("button");
    intentEl.className = `intent-badge${isAimingEnemies ? " dimmed" : ""}`;
    const ic = e.broken ? "var(--c-poise)" : e.intent.dmgType === "MAGIC" ? "var(--c-magic)" : e.intent.type === "ward" ? "var(--c-shield)" : "var(--crimson)";
    intentEl.style.borderColor = ic;
    intentEl.style.color = ic;
    intentEl.textContent = e.broken ? "POISE BROKEN · STUNNED" : formatEnemyIntent(e, e.intent);
    intentEl.onclick = (ev) => {
      ev.stopPropagation();
      if (isAimingEnemies) { executeSkill(armed.idx, i); return; }
      if (e.broken) openCodex("POISE", { unit: e });
      else if (e.intent.type === "ward") openCodex("SHIELD", { unit: e });
      else openCodex(e.intent.dmgType === "MAGIC" ? "MAGIC" : "PHYSICAL");
    };
    platesLayer.appendChild(intentEl);
    trackedOverlays.push({ el: intentEl, getWorldPos: () => rig.getHeadWorldPos(), offsetY: -10, minTop: 72 });

    // Unit Plate Below Enemy
    const plate = document.createElement("div");
    plate.className = "unit-plate";
    const hpPct = Math.max(0, (e.hp / e.maxHp) * 100);
    plate.innerHTML = `
      <div class="up-hp-wrap ${e.ward > 0 ? "warded" : ""}">
        <div class="up-hp-fill" style="width:${hpPct}%;background:var(--crimson)"></div>
      </div>
      <div class="up-hp-num">${Math.ceil(e.hp)}/${e.maxHp}${e.ward > 0 ? ` <span style="color:var(--c-shield)">+${Math.ceil(e.ward)}</span>` : ""}</div>
      <div class="poise-row" title="Click to inspect POISE"></div>
      <div class="up-chips"></div>
    `;
    plate.onclick = (ev) => {
      if (ev.target.closest(".stat-chip") || ev.target.closest(".poise-row")) return;
      ev.stopPropagation();
      if (isAimingEnemies) { executeSkill(armed.idx, i); return; }
      inspectUnit("enemy", i);
    };
    const pRow = plate.querySelector(".poise-row");
    for (let k = 0; k < e.maxPoise; k++) {
      const pip = document.createElement("span");
      pip.className = `poise-pip ${k < e.poise ? "on" : ""}`;
      pRow.appendChild(pip);
    }
    pRow.onclick = (ev) => { ev.stopPropagation(); openCodex("POISE", { unit: e }); };

    const chips = plate.querySelector(".up-chips");
    const armBtn = document.createElement("button");
    armBtn.className = "stat-chip";
    armBtn.style.color = e.statuses.SUNDER ? "var(--c-sunder)" : "var(--porcelain-dim)";
    armBtn.textContent = `ARM ${def.armor}`;
    armBtn.onclick = (ev) => { ev.stopPropagation(); openCodex("ARMOR", { unit: e, effArmor: def.armor, effMr: def.mr }); };
    chips.appendChild(armBtn);

    const mrBtn = document.createElement("button");
    mrBtn.className = "stat-chip";
    mrBtn.style.color = e.statuses.HEX ? "var(--c-hex)" : "var(--c-magic)";
    mrBtn.textContent = `MR ${def.mr}`;
    mrBtn.onclick = (ev) => { ev.stopPropagation(); openCodex("MR", { unit: e, effArmor: def.armor, effMr: def.mr }); };
    chips.appendChild(mrBtn);

    Object.entries(e.statuses).forEach(([k, v]) => {
      if (!v) return;
      const entry = CODEX[k];
      const sb = document.createElement("button");
      sb.className = "stat-chip";
      sb.style.color = entry ? entry.color : "var(--porcelain)";
      sb.style.borderColor = entry ? entry.color : "var(--line)";
      sb.textContent = v > 1 && (k === "POISON" || k === "BLEED" || k === "BURN") ? `${k} ×${v}` : k;
      sb.onclick = (ev) => { ev.stopPropagation(); openCodex(k, { unit: e, stacks: v, effArmor: def.armor, effMr: def.mr }); };
      chips.appendChild(sb);
    });

    platesLayer.appendChild(plate);
    trackedOverlays.push({ el: plate, getWorldPos: () => rig.root.position.clone(), offsetY: 16 });
  });

  updateTrackedOverlayCoords();
  syncUnitWings();
}

function updateTrackedOverlayCoords() {
  for (let i = 0; i < trackedOverlays.length; i++) {
    const item = trackedOverlays[i];
    const sp = worldToScreen(item.getWorldPos());
    const x = Math.round(sp.x);
    let y = Math.round(sp.y + item.offsetY);
    if (item.minTop !== undefined && y < item.minTop) y = item.minTop;
    if (item.lastX !== x || item.lastY !== y) {
      item.lastX = x;
      item.lastY = y;
      item.el.style.left = `${x}px`;
      item.el.style.top = `${y}px`;
    }
  }
}

// ===== COMBAT RESOLUTION =====
function applyDamageToEnemy(e, eIdx, raw, dmgType, opts = {}) {
  if (e.hp <= 0) return 0;
  const st = getHeroStats();
  const def = getEnemyDef(e);
  const rig = enemyRigs[eIdx];
  const center = rig.getCenterWorldPos();

  let dmg = raw;
  if (!opts.noCrit && state.hero.loadout.mask?.passive?.id === "toxic_catalyst") {
    const dotStacks = (e.statuses.POISON || 0) + (e.statuses.BLEED || 0) + (e.statuses.BURN || 0);
    dmg *= (1 + Math.min(6, dotStacks) * 0.08);
  }
  if (!opts.noCrit && (e.statuses.MARK || e.broken)) dmg *= 1.35;
  const isCrit = !opts.noCrit && (opts.forceCrit || Math.random() < st.crit);
  if (isCrit) dmg *= 1.5;
  if (dmgType === "PHYS") dmg = mitigate(dmg, def.armor);
  else if (dmgType === "MAGIC") dmg = mitigate(dmg, def.mr);
  dmg = Math.max(2, Math.round(dmg));

  let hpDmg = dmg;
  if (e.ward > 0 && dmgType !== "TRUE") {
    const abs = Math.min(e.ward, hpDmg);
    e.ward -= abs;
    hpDmg -= abs;
  }
  e.hp = Math.max(0, e.hp - hpDmg);

  const col = opts.color || (dmgType === "TRUE" ? "#f5eedb" : dmgType === "MAGIC" ? "#7ccfe0" : "#d47163");
  rig.playAnim("hit", 0.28);

  if (dmgType === "TRUE") {
    SFX.trueDmg();
    vfx.addShake(0.24);
    vfx.spawnRing(rig.root.position, "#f5eedb", 2.4, 0.36);
    vfx.spawnBurst(center, "#f5d896", 18, 5.2, 3.6);
  } else if (dmgType === "MAGIC") {
    if (opts.isLightning) SFX.lightning(); else SFX.magic(opts.heavy);
    vfx.addShake(opts.heavy || isCrit ? 0.2 : 0.1);
    vfx.spawnRing(rig.root.position, col, opts.heavy ? 2.4 : 1.7, 0.34);
    vfx.spawnBurst(center, col, opts.heavy ? 18 : 11, 4.4, 3.2);
  } else {
    SFX.phys(opts.heavy);
    vfx.addShake(opts.heavy || isCrit ? 0.22 : 0.11);
    vfx.spawnSlash(center, col, opts.heavy ? 1.55 : 1.15);
    vfx.spawnBurst(center, col, opts.heavy ? 16 : 10, 4.2, 2.8);
  }

  if (opts.heavy || isCrit || dmgType === "TRUE") vfx.addCameraPunch(center, 0.22);

  const sub = opts.sub || (dmgType === "TRUE" ? "◆ TRUE DMG" : isCrit ? `${dmgType} CRIT` : dmgType);
  spawnFloat(rig.getHeadWorldPos(), `-${dmg}`, col, sub, opts.big || isCrit || dmgType === "TRUE");

  if (e.hp <= 0 && !e.harvested) {
    e.harvested = true;
    state.shards += e.shards;
    rig.kill();
    vfx.spawnRing(rig.root.position, "#e8be6a", 2.8, 0.5);
    vfx.spawnBurst(center, "#f2d68d", 24, 5.5, 4.2);
    spawnFloat(rig.getHeadWorldPos().add(new THREE.Vector3(0, 0.45, 0)), `+${e.shards} ◆`, "#f5d896", "SALTGLASS", true);
    const pill = document.getElementById("saltPill");
    pill.classList.add("bump");
    setTimeout(() => pill.classList.remove("bump"), 180);
    updateTopHud();
  }
  rig.syncStatusVisuals(e);
  syncUnitPlates();
  return dmg;
}

function applyPoiseDamage(e, eIdx, amt) {
  if (e.hp <= 0 || e.poise <= 0 || amt <= 0) return;
  const rig = enemyRigs[eIdx];
  e.poise = Math.max(0, e.poise - amt);
  if (e.poise === 0) {
    e.broken = true;
    SFX.poiseBreak();
    vfx.addShake(0.3);
    vfx.addCameraPunch(rig.getCenterWorldPos(), 0.32);
    vfx.spawnRing(rig.root.position, "#e8be6a", 2.9, 0.46);
    vfx.spawnBurst(rig.getCenterWorldPos(), "#f2d68d", 22, 5.4, 3.8);
    spawnFloat(rig.getHeadWorldPos().add(new THREE.Vector3(0, 0.35, 0)), "POISE BREAK", "#f5d896", "STUNNED", true);
    if (state.hero.loadout.mask?.passive?.id === "iron_grit") {
      state.hero.grit = Math.min(4, state.hero.grit + 1);
    }
    rig.syncStatusVisuals(e);
  }
  syncUnitPlates();
}

function addEnemyStatus(e, statusKey) {
  if (statusKey === "POISON") e.statuses.POISON = Math.min(6, (e.statuses.POISON || 0) + 1);
  else if (statusKey === "BLEED" || statusKey === "BURN") e.statuses[statusKey] = Math.min(5, (e.statuses[statusKey] || 0) + 1);
  else e.statuses[statusKey] = 2;
}

async function triggerVigilSpark() {
  const alive = state.enemies.map((e, i) => ({ e, i })).filter(x => x.e.hp > 0);
  if (!alive.length) return;
  alive.sort((a, b) => a.e.hp - b.e.hp);
  const { e, i } = alive[0];
  const st = getHeroStats();
  vfx.spawnBeam(vesselRig.getWeaponTipWorldPos(), enemyRigs[i].getCenterWorldPos(), "#74b493", 0.28);
  applyDamageToEnemy(e, i, st.mag * 0.55, "MAGIC", { sub: "VIGIL WARD", color: "#74b493" });
  await wait(160);
}

async function executeSkill(skillIdx, targetIdx) {
  if (state.mode !== "COMBAT" || state.busy) return;
  const entry = getHeroSkills()[skillIdx];
  if (!entry || entry.locked) return;
  const sk = entry.skill;
  if (sk.kind === "BASIC" && state.basicUsed) return;
  if (state.aether < sk.cost) return;

  state.armedSkillIdx = null;
  state.hoverTarget = null;
  state.busy = true;
  if (sk.kind === "BASIC") state.basicUsed = true;
  state.aether -= sk.cost;

  const st = getHeroStats();
  setToast(`${state.hero.name}: ${sk.name}`);
  syncDock();
  syncUnitPlates();

  if (sk.target === "self") {
    SFX.buff();
    vesselRig.playAnim("buff", 0.52);
    const wardAmt = Math.round(Math.max(st.mag, st.armor) * (sk.selfWardBestRatio || 1));
    state.hero.ward += wardAmt;
    if (sk.grantSanctuary) state.hero.sanctuaryTurns = sk.grantSanctuary;
    let healVal = 0;
    if (sk.selfHealRatio) {
      healVal = Math.round(st.maxHp * sk.selfHealRatio);
      state.hero.hp = Math.min(st.maxHp, state.hero.hp + healVal);
    }
    vesselRig.setShieldVisible(state.hero.ward > 0);
    vfx.spawnRing(vesselRig.root.position, "#74b493", 2.4, 0.45);
    vfx.spawnBurst(vesselRig.getCenterWorldPos(), "#e8be6a", 16, 3.2, 3.2);
    spawnFloat(vesselRig.getHeadWorldPos(), `+${wardAmt} 🛡${healVal ? ` / +${healVal} HP` : ""}`, "#82c9a2", "+25% ARM/MR");
    await wait(320);
    if (sk.kind === "UTILITY" && state.hero.loadout.mask?.passive?.id === "vigil_ward") {
      await triggerVigilSpark();
    }
  } else if (sk.target === "random") {
    // 5 random lightning bolts across living enemies!
    const hits = sk.hits || 5;
    vesselRig.playAnim("cast", 0.95);
    await wait(140);
    for (let hi = 0; hi < hits; hi++) {
      const alive = state.enemies.map((e, i) => ({ e, i })).filter(x => x.e.hp > 0);
      if (!alive.length) break;
      const { e, i } = pickRand(alive);
      const rig = enemyRigs[i];
      vfx.spawnLightning(vesselRig.getWeaponTipWorldPos(), rig.getCenterWorldPos(), "#84e4f7", 8, 0.26);
      applyDamageToEnemy(e, i, (sk.scale === "atk" ? st.atk : st.mag) * sk.mult, sk.dmgType, {
        isLightning: true, color: "#84e4f7", sub: `BOLT ${hi + 1}/${hits}`
      });
      if (e.statuses.MARK) delete e.statuses.MARK;
      if (e.hp > 0 && sk.poise) applyPoiseDamage(e, i, sk.poise);
      if (hi < hits - 1) await wait(145);
    }
  } else {
    const chosenIdx = (targetIdx !== null && state.enemies[targetIdx] && state.enemies[targetIdx].hp > 0)
      ? targetIdx
      : state.enemies.findIndex(e => e.hp > 0);
    const targets = sk.target === "all"
      ? state.enemies.map((e, i) => ({ e, i })).filter(x => x.e.hp > 0)
      : (chosenIdx >= 0 ? [{ e: state.enemies[chosenIdx], i: chosenIdx }] : []);

    if (sk.selfWardMagRatio) {
      const sw = Math.round(st.mag * sk.selfWardMagRatio);
      state.hero.ward += sw;
      vesselRig.setShieldVisible(true);
      vfx.spawnRing(vesselRig.root.position, "#88d6e8", 2.0, 0.38);
      spawnFloat(vesselRig.getHeadWorldPos(), `+${sw} 🛡`, "#84b4d1", "SHIELD");
    }
    if (sk.selfWardArmorRatio) {
      const sw = Math.round(st.armor * sk.selfWardArmorRatio);
      state.hero.ward += sw;
      vesselRig.setShieldVisible(true);
      vfx.spawnRing(vesselRig.root.position, "#e8be6a", 2.1, 0.4);
      spawnFloat(vesselRig.getHeadWorldPos(), `+${sw} 🛡`, "#84b4d1", "SHIELD");
    }
    if (sk.gainGrit) state.hero.grit = Math.min(4, state.hero.grit + sk.gainGrit);

    let gritTrigger = false;
    if (state.hero.grit >= 4 && sk.mult > 0) { gritTrigger = true; state.hero.grit = 0; }

    for (const { e, i } of targets) {
      const rig = enemyRigs[i];
      const raw = (sk.scale === "atk" ? st.atk : st.mag) * sk.mult;
      const hits = sk.hits || 1;
      const wasEchoTarget = !!(e.statuses.HEX || e.statuses.FROST);

      if (sk.dmgType === "PHYS" || sk.id === "iron_verdict") {
        vesselRig.playAnim(sk.heavy ? "slam" : "melee", sk.heavy ? 0.62 : 0.46, rig.root.position, 0);
        await wait(sk.heavy ? 240 : 150);
      } else {
        vesselRig.playAnim("cast", 0.52);
        await wait(140);
      }

      if (sk.meltsFrost && e.statuses.FROST) {
        delete e.statuses.FROST;
        SFX.shatter();
        vfx.spawnBeam(vesselRig.getWeaponTipWorldPos(), rig.getCenterWorldPos(), "#e3874f", 0.3);
        applyDamageToEnemy(e, i, raw * 1.75, "MAGIC", { heavy: true, forceCrit: true, big: true, color: "#e3874f", sub: "✦ MELT CRIT" });
      } else if (sk.id === "iron_verdict") {
        applyDamageToEnemy(e, i, raw, "PHYS", { heavy: true, sub: "⚔ VERDICT" });
        if (e.statuses.MARK) delete e.statuses.MARK;
        if (e.hp > 0) {
          await wait(155);
          applyDamageToEnemy(e, i, st.armor * sk.armorTrueRatio, "TRUE", { heavy: true, big: true, sub: "◆ 90% ARMOR" });
        }
      } else if (sk.id === "pale_rift") {
        vfx.spawnBeam(vesselRig.getWeaponTipWorldPos(), rig.getCenterWorldPos(), "#f5eedb", 0.3);
        applyDamageToEnemy(e, i, raw, "MAGIC", { heavy: true, sub: "✦ RIFT" });
        if (e.statuses.MARK) delete e.statuses.MARK;
        if (e.hp > 0) {
          const stacks = Math.max(1, Object.values(e.statuses).reduce((a, b) => a + b, 0));
          await wait(155);
          applyDamageToEnemy(e, i, stacks * st.mag * sk.perStatusMagRatio, "TRUE", { heavy: true, big: true, sub: `◆ RIFT ×${stacks}` });
        }
      } else {
        for (let hi = 0; hi < hits; hi++) {
          if (e.hp <= 0) break;
          if (hi > 0) {
            vesselRig.playAnim("melee", 0.36, rig.root.position, hi);
            await wait(155);
          }
          if (sk.dmgType === "MAGIC") {
            if (sk.chainMult) vfx.spawnLightning(vesselRig.getWeaponTipWorldPos(), rig.getCenterWorldPos(), "#84e4f7", 8, 0.25);
            else vfx.spawnBeam(vesselRig.getWeaponTipWorldPos(), rig.getCenterWorldPos(), sk.id === "ash_sear" || sk.id === "ember_wave" ? "#e3874f" : "#7ccfe0", 0.24);
          }
          applyDamageToEnemy(e, i, raw, sk.dmgType, {
            heavy: sk.heavy,
            isLightning: !!sk.chainMult,
            color: sk.applyPerHit?.includes("POISON") ? "#69bd8e" : undefined,
            sub: hits > 1 ? `HIT ${hi + 1}/${hits}` : undefined
          });
          if (hi === 0 && e.statuses.MARK) delete e.statuses.MARK;
          if (e.hp > 0 && sk.applyPerHit) {
            sk.applyPerHit.forEach(s => addEnemyStatus(e, s));
            if (sk.applyPerHit.includes("POISON")) SFX.poison();
            rig.syncStatusVisuals(e);
            syncUnitPlates();
          }
        }
      }

      // Lightning Rod CHAIN bounce to another living enemy!
      if (sk.chainMult) {
        const others = state.enemies.map((en, idx) => ({ en, idx })).filter(x => x.idx !== i && x.en.hp > 0);
        if (others.length) {
          await wait(135);
          const pick = pickRand(others);
          vfx.spawnLightning(rig.getCenterWorldPos(), enemyRigs[pick.idx].getCenterWorldPos(), "#86def2", 7, 0.26);
          applyDamageToEnemy(pick.en, pick.idx, st.mag * sk.chainMult, "MAGIC", { isLightning: true, color: "#86def2", sub: "⚡ CHAIN" });
        }
      }

      // SHATTER detonation on FROST!
      if (sk.shattersFrost && e.statuses.FROST && e.hp > 0) {
        delete e.statuses.FROST;
        await wait(145);
        SFX.shatter();
        vfx.spawnBurst(rig.getCenterWorldPos(), "#88d6e8", 22, 5.8, 4.0);
        applyDamageToEnemy(e, i, st.atk * 1.2, "TRUE", { heavy: true, big: true, sub: "◆ SHATTER" });
      }

      // 4-Grit Bonus TRUE DMG!
      if (gritTrigger && e.hp > 0) {
        await wait(130);
        applyDamageToEnemy(e, i, raw * hits * 0.35, "TRUE", { big: true, sub: "◆ IRON GRIT" });
      }

      // Crescent Halo-Mask Runic Echo Passive!
      if (state.hero.loadout.mask?.passive?.id === "runic_echo" && wasEchoTarget && !state.echoUsedThisTurn && e.hp > 0) {
        state.echoUsedThisTurn = true;
        state.aether = Math.min(state.maxAether, state.aether + 1);
        await wait(130);
        vfx.spawnBeam(vesselRig.getHeadWorldPos(), rig.getCenterWorldPos(), "#f5d896", 0.25);
        applyDamageToEnemy(e, i, st.mag * 0.45, "TRUE", { sub: "ECHO +1 AETHER" });
      }

      if (e.statuses.MARK) delete e.statuses.MARK;
      if (e.hp > 0 && sk.apply) sk.apply.forEach(s => addEnemyStatus(e, s));
      if (e.hp > 0 && sk.poise) applyPoiseDamage(e, i, sk.poise);
      rig.syncStatusVisuals(e);
    }

    if (sk.kind === "UTILITY" && state.hero.loadout.mask?.passive?.id === "vigil_ward") {
      await triggerVigilSpark();
    }
  }

  syncDock();
  syncUnitPlates();
  await wait(240);

  if (state.enemies.every(e => e.hp <= 0)) {
    await handleFloorVictory();
    return;
  }

  state.busy = false;
  syncDock();
  syncUnitPlates();
}

async function runEnemyTurn() {
  if (state.mode !== "COMBAT" || state.busy) return;
  state.armedSkillIdx = null;
  state.hoverTarget = null;
  state.busy = true;
  syncDock();
  syncUnitPlates();

  const hst = getHeroStats();

  // DoT Ticks (POISON = 25% ATK TRUE, BLEED = 35% ATK PHYS, BURN = 35% MAG MAGIC)
  for (let i = 0; i < state.enemies.length; i++) {
    const e = state.enemies[i];
    if (e.hp <= 0) continue;
    if (e.statuses.POISON) {
      SFX.poison();
      applyDamageToEnemy(e, i, hst.atk * 0.25 * e.statuses.POISON, "TRUE", { sub: "POISON", color: "#69bd8e", noCrit: true });
      await wait(220);
    }
    if (e.hp > 0 && e.statuses.BLEED) {
      applyDamageToEnemy(e, i, hst.atk * 0.35 * e.statuses.BLEED, "PHYS", { sub: "BLEED", color: "#cf5e63", noCrit: true });
      await wait(220);
    }
    if (e.hp > 0 && e.statuses.BURN) {
      applyDamageToEnemy(e, i, hst.mag * 0.35 * e.statuses.BURN, "MAGIC", { sub: "BURN", color: "#e3874f", noCrit: true });
      await wait(220);
    }
    if (e.statuses.SUNDER) { e.statuses.SUNDER--; if (e.statuses.SUNDER <= 0) delete e.statuses.SUNDER; }
    if (e.statuses.HEX) { e.statuses.HEX--; if (e.statuses.HEX <= 0) delete e.statuses.HEX; }
    enemyRigs[i].syncStatusVisuals(e);
  }
  syncUnitPlates();

  if (state.enemies.every(e => e.hp <= 0)) {
    await handleFloorVictory();
    return;
  }

  // Enemy Actions
  for (let i = 0; i < state.enemies.length; i++) {
    const e = state.enemies[i];
    if (e.hp <= 0) continue;
    const rig = enemyRigs[i];
    if (e.broken) {
      e.broken = false;
      e.poise = e.maxPoise;
      rig.syncStatusVisuals(e);
      spawnFloat(rig.getHeadWorldPos(), "RECOVERED", "#9bc2db");
      syncUnitPlates();
      await wait(320);
    } else {
      const it = e.intent;
      const val = getEnemyIntentVal(e, it);
      setToast(`${e.name}: ${formatEnemyIntent(e, it)}`);

      if (it.type === "ward") {
        SFX.buff();
        rig.playAnim("attack", 0.45, rig.root.position);
        state.enemies.forEach((al, ai) => {
          if (al.hp <= 0) return;
          al.ward += val;
          enemyRigs[ai].syncStatusVisuals(al);
          vfx.spawnRing(enemyRigs[ai].root.position, "#84b4d1", 1.9, 0.38);
          spawnFloat(enemyRigs[ai].getHeadWorldPos(), `+${val} 🛡`, "#84b4d1", "SHIELD");
        });
      } else {
        rig.playAnim("attack", 0.56, vesselRig.root.position);
        await wait(220);
        const curHst = getHeroStats();
        let dmg = val;
        if (it.dmgType === "PHYS") dmg = mitigate(dmg, curHst.armor);
        else if (it.dmgType === "MAGIC") dmg = mitigate(dmg, curHst.mr);
        dmg = Math.max(2, Math.round(dmg));

        if (state.hero.ward > 0 && it.dmgType !== "TRUE") {
          const abs = Math.min(state.hero.ward, dmg);
          state.hero.ward -= abs;
          dmg -= abs;
        }
        state.hero.hp = Math.max(0, state.hero.hp - dmg);
        vesselRig.setShieldVisible(state.hero.ward > 0);
        vesselRig.playAnim("hit", 0.32);

        const col = it.dmgType === "MAGIC" ? "#7ccfe0" : "#cf5b61";
        if (it.dmgType === "MAGIC") {
          SFX.magic(true);
          vfx.spawnBeam(rig.getCenterWorldPos(), vesselRig.getCenterWorldPos(), col, 0.25);
        } else {
          SFX.enemyHit();
          vfx.spawnSlash(vesselRig.getCenterWorldPos(), col, 1.3);
        }
        vfx.addShake(0.22);
        vfx.spawnBurst(vesselRig.getCenterWorldPos(), col, 12, 3.8, 2.5);
        spawnFloat(vesselRig.getHeadWorldPos(), dmg > 0 ? `-${dmg}` : "SHIELDED", dmg > 0 ? col : "#84b4d1", it.dmgType, dmg > 0);

        if (state.hero.hp > 0 && state.hero.loadout.mask?.passive?.id === "iron_grit") {
          state.hero.grit = Math.min(4, state.hero.grit + 1);
        }
      }

      e.intentIdx = (e.intentIdx + 1) % e.intents.length;
      e.intent = e.intents[e.intentIdx];
      syncDock();
      syncUnitPlates();
      await wait(440);
    }

    if (state.hero.hp <= 0) {
      openEndModal(false);
      return;
    }
  }

  // Start Next Player Turn (+2 Aether, capped at maxAether; Free Basic refreshes!)
  state.turn += 1;
  state.aether = Math.min(state.maxAether, state.aether + 2);
  state.basicUsed = false;
  state.echoUsedThisTurn = false;
  if (state.hero.sanctuaryTurns > 0) state.hero.sanctuaryTurns--;
  state.busy = false;
  setToast(`Turn ${state.turn} — +2 Aether (${state.aether}/${state.maxAether}) & Free Basic refreshed.`);
  syncDock();
  syncUnitPlates();
}

// ===== VICTORY & CLIMB ASPECT DRAFT =====
async function handleFloorVictory() {
  SFX.win();
  const wave = FLOOR_WAVES[Math.min(state.floorIdx, FLOOR_WAVES.length - 1)];
  state.shards += wave.bonusShards;
  updateTopHud();
  await wait(750);

  // If we haven't unlocked both Armor & Gauntlets yet, offer a 3-choice Aspect Spoils Draft!
  const lo = state.hero.loadout;
  if (!lo.armor || !lo.gauntlets) {
    openSpoilsModal();
    return;
  }
  openEndModal(true);
}

function openSpoilsModal() {
  state.mode = "SPOILS";
  state.busy = false;
  updateTopHud();
  document.getElementById("unitPlatesLayer").innerHTML = "";

  const lo = state.hero.loadout;
  const pool = [];
  if (!lo.armor) pool.push(...ARMORS.map(a => ({ slot: "armor", label: "ARMOR · HEAVY / AoE (2 AETHER)", item: a })));
  if (!lo.gauntlets) pool.push(...GAUNTLETS.map(g => ({ slot: "gauntlets", label: "GAUNTLETS · FINISHER (3 AETHER)", item: g })));

  // Ensure Tempest Grips (5 random hits) or an AoE Armor is always represented in the 3 choices!
  const shuffled = pool.sort(() => Math.random() - 0.5).slice(0, 3);
  const grid = document.getElementById("spoilsGrid");
  grid.innerHTML = "";
  const statLbl = { maxHp: "HP", atk: "ATK", mag: "MAG", armor: "ARM", mr: "MR", crit: "CRIT" };

  shuffled.forEach(({ slot, label, item }) => {
    const card = document.createElement("button");
    card.className = "spoil-card";
    const tags = Object.entries(item.stats).map(([k, v]) => `<span class="sp-stat">+${k === "crit" ? Math.round(v * 100) + "%" : v} ${statLbl[k]}</span>`).join("");
    card.innerHTML = `
      <div class="sp-slot">${label}</div>
      <div class="sp-name">${item.name}</div>
      <div class="sp-stats">${tags}</div>
      <div class="sp-skill"><b style="color:var(--porcelain)">${item.skill.name}:</b> ${formatRichText(item.skill.desc)}</div>
      <div class="sp-cta">FORGE ONTO 3D VESSEL &amp; CONTINUE ▶</div>
    `;
    card.onclick = () => {
      state.hero.loadout[slot] = item;
      rebuildHeroRig(true);
      startFloor(state.floorIdx + 1);
    };
    grid.appendChild(card);
  });

  document.getElementById("spoilsOverlay").classList.add("open");
}

function openEndModal(won) {
  state.mode = "END";
  state.busy = false;
  updateTopHud();
  document.getElementById("unitPlatesLayer").innerHTML = "";
  document.getElementById("endKicker").textContent = won ? "VERTICAL SLICE CONQUERED" : "VESSEL SHATTERED";
  document.getElementById("endTitle").textContent = won ? `${state.hero.name.toUpperCase()} STANDS UNBROKEN` : "FALLEN ON THE TERRACE";
  document.getElementById("endSub").innerHTML = formatRichText(
    won
      ? `Harvested ◆ ${state.shards} Saltglass with ${state.hero.loadout.weapon.name} & ${state.hero.loadout.mask.name}. Test another build in the Kiln Forge or rematch!`
      : `Tip: Use your Cloak Utility early to apply SHIELD, FROST, HEX, or SUNDER, and break enemy POISE to cancel heavy attacks.`
  );
  document.getElementById("endOverlay").classList.add("open");
}

// ===== FAST SINGLE-BOX 3D RAYCASTING (3-4 Hitboxes instead of 150+ decorative meshes!) =====
const raycaster = new THREE.Raycaster();
const pointerNdc = new THREE.Vector2();
let lastHoverCheck = 0;

function raycastUnits(clientX, clientY) {
  pointerNdc.x = (clientX / vpW) * 2 - 1;
  pointerNdc.y = -(clientY / vpH) * 2 + 1;
  raycaster.setFromCamera(pointerNdc, camera);
  const hitboxes = [vesselRig.hitbox];
  for (let i = 0; i < enemyRigs.length; i++) {
    if (state.enemies[i]?.hp > 0) hitboxes.push(enemyRigs[i].hitbox);
  }
  const hits = raycaster.intersectObjects(hitboxes, false);
  return hits.length ? hits[0].object.userData.unitRef : null;
}

renderer.domElement.addEventListener("pointermove", (ev) => {
  if (state.mode !== "COMBAT" || state.busy) return;
  const armed = getArmedEntry();
  if (!armed) { state.hoverTarget = null; return; }
  const now = performance.now();
  if (now - lastHoverCheck < 32) return;
  lastHoverCheck = now;

  const hit = raycastUnits(ev.clientX, ev.clientY);
  const valid = hit && (armed.skill.target === "self" ? hit.type === "hero" : hit.type === "enemy");
  const next = valid ? hit : null;
  if (next?.type === state.hoverTarget?.type && next?.idx === state.hoverTarget?.idx) return;
  state.hoverTarget = next;

  platesLayer.querySelectorAll(".target-ind").forEach(el => {
    if (!state.hoverTarget) { el.classList.remove("hovered"); return; }
    const t = armed.skill.target;
    if (t === "all" || t === "random") el.classList.toggle("hovered", state.hoverTarget.type === "enemy");
    else if (t === "self") el.classList.toggle("hovered", state.hoverTarget.type === "hero");
    else el.classList.toggle("hovered", el.dataset.ttype === state.hoverTarget.type && Number(el.dataset.tidx) === state.hoverTarget.idx);
  });
});

renderer.domElement.addEventListener("contextmenu", (ev) => {
  if (state.mode === "COMBAT" && state.armedSkillIdx !== null) {
    ev.preventDefault();
    cancelAim();
  }
});

renderer.domElement.addEventListener("click", (ev) => {
  if (state.mode !== "COMBAT" || state.busy) return;
  const hit = raycastUnits(ev.clientX, ev.clientY);
  const armed = getArmedEntry();
  if (armed) {
    if (armed.skill.target === "self") {
      if (hit?.type === "hero") { executeSkill(armed.idx, 0); return; }
      cancelAim();
      return;
    }
    if (hit?.type === "enemy") {
      executeSkill(armed.idx, hit.idx);
      return;
    }
    cancelAim();
    return;
  }
  if (hit) inspectUnit(hit.type, hit.idx);
});

// ===== MAIN 60FPS THREE.JS RENDER LOOP (with Auto-Adaptive Resolution Scaling & FPS Readout) =====
const clock = new THREE.Clock();
const perfPillEl = document.getElementById("perfPill");
let perfFrames = 0;
let perfAccumMs = 0;
let perfLastTick = performance.now();
let lowPerfStrikes = 0;
let manualScaleOverride = false;
window.__palePerf = { fps: 60, avgFrameMs: 16.6, scale: renderScale, gpu: gpuName, calls: 0 };

const updatePerfPill = (fps, avgMs, calls) => {
  if (!perfPillEl) return;
  const pct = Math.round(renderScale * 100);
  perfPillEl.textContent = `${fps} FPS · ${pct}%${isSoftwareGpu ? " SW" : ""}`;
  perfPillEl.title = `${fps} FPS (${avgMs}ms/frame) · ${calls} draw calls · ${gpuName}\nClick to cycle resolution scale (100% / 75% / 55%)`;
  perfPillEl.style.borderColor = fps >= 45 ? "var(--line-gold)" : fps >= 28 ? "var(--c-burn)" : "var(--crimson)";
};

if (perfPillEl) {
  perfPillEl.onclick = () => {
    manualScaleOverride = true;
    renderScale = renderScale > 0.85 ? 0.75 : renderScale > 0.62 ? 0.55 : 1.0;
    applyRenderScale();
    SFX.ui();
    updatePerfPill(window.__palePerf.fps, window.__palePerf.avgFrameMs, window.__palePerf.calls);
  };
}

function animate() {
  requestAnimationFrame(animate);
  if (document.hidden) {
    perfLastTick = performance.now();
    clock.getDelta();
    return;
  }

  const now = performance.now();
  const frameMs = now - perfLastTick;
  perfLastTick = now;
  perfFrames++;
  perfAccumMs += frameMs;
  if (perfAccumMs >= 1000) {
    const fps = Math.round((perfFrames * 1000) / perfAccumMs);
    const avgMs = +(perfAccumMs / perfFrames).toFixed(1);
    const calls = renderer.info.render.calls;
    window.__palePerf = { fps, avgFrameMs: avgMs, scale: renderScale, gpu: gpuName, calls };
    if (!manualScaleOverride && fps < 35) {
      lowPerfStrikes++;
      if (lowPerfStrikes >= 2 && renderScale > 0.55) {
        renderScale = renderScale > 0.75 ? 0.72 : 0.55;
        applyRenderScale();
        lowPerfStrikes = 0;
      }
    } else {
      lowPerfStrikes = 0;
    }
    updatePerfPill(fps, avgMs, calls);
    perfFrames = 0;
    perfAccumMs = 0;
  }

  const dt = Math.min(0.05, clock.getDelta());
  const elapsed = clock.elapsedTime;

  arena.update(dt, elapsed);
  vfx.update(dt);
  vesselRig.update(dt, elapsed, state.mode === "FORGE");
  for (let i = 0; i < enemyRigs.length; i++) enemyRigs[i].update(dt, elapsed);

  // Smooth Camera Glide + Hades Combat Punch & Shake (zero allocations!)
  camPosCur.lerp(camPosGoal, Math.min(1, dt * 5.2));
  camLookCur.lerp(camLookGoal, Math.min(1, dt * 5.2));
  scratchCamPos.copy(camPosCur);
  scratchCamLook.copy(camLookCur);

  if (vfx.cameraPunch > 0.01) {
    scratchPunchDir.copy(vfx.punchTarget).sub(scratchCamPos).normalize();
    scratchCamPos.addScaledVector(scratchPunchDir, vfx.cameraPunch * 1.45);
    scratchCamLook.lerp(vfx.punchTarget, vfx.cameraPunch * 0.25);
  }
  if (vfx.shake > 0.005) {
    scratchCamPos.x += (Math.random() - 0.5) * vfx.shake;
    scratchCamPos.y += (Math.random() - 0.5) * vfx.shake;
  }
  camera.position.copy(scratchCamPos);
  camera.lookAt(scratchCamLook);

  // Update 3D Floor Targeting Rings!
  if (state.mode === "COMBAT") {
    const armed = getArmedEntry();
    const ringCfgs = [];
    let aoePts = null;
    let aoeCol = "#84dff2";

    if (armed) {
      const sk = armed.skill;
      if (sk.target === "self") {
        ringCfgs.push({
          x: vesselRig.root.position.x, z: vesselRig.root.position.z,
          color: "#82c9a2", radius: 1.15, armed: true, hovered: state.hoverTarget?.type === "hero"
        });
      } else {
        const mode = sk.target === "all" ? "all" : sk.target === "random" ? "random" : "single";
        const col = mode === "all" ? "#84dff2" : mode === "random" ? "#f5d896" : "#e06d74";
        const pts = [];
        for (let i = 0; i < state.enemies.length; i++) {
          if (state.enemies[i].hp <= 0) continue;
          const p = enemyRigs[i].root.position;
          pts.push(p);
          const hov = state.hoverTarget?.type === "enemy" && (mode !== "single" || state.hoverTarget.idx === i);
          ringCfgs.push({ x: p.x, z: p.z, color: col, radius: 1.1, armed: true, hovered: hov });
        }
        if (mode === "all" || mode === "random") {
          aoePts = pts;
          aoeCol = col;
        }
      }
    } else if (state.inspected) {
      if (state.inspected.type === "hero") {
        ringCfgs.push({ x: vesselRig.root.position.x, z: vesselRig.root.position.z, color: "#e2b862", radius: 1.05, armed: false });
      } else {
        const rig = enemyRigs[state.inspected.idx];
        if (rig && state.enemies[state.inspected.idx]?.hp > 0) {
          ringCfgs.push({ x: rig.root.position.x, z: rig.root.position.z, color: "#cf5b61", radius: 1.05, armed: false });
        }
      }
    }
    arena.updateFloorRings(ringCfgs, aoePts, aoeCol, elapsed);
    updateTrackedOverlayCoords();
  } else {
    arena.updateFloorRings([]);
  }

  renderer.render(scene, camera);
}

// ===== STATIC BUTTON WIRING =====
document.getElementById("floorIco").innerHTML = ICONS.tower;
document.getElementById("saltIco").innerHTML = ICONS.salt;
document.getElementById("codexBtn").innerHTML = ICONS.codex;
document.getElementById("sfxBtn").innerHTML = ICONS.soundOn;
document.getElementById("forgeResetBtn").innerHTML = ICONS.restart;
document.getElementById("diceIco").innerHTML = ICONS.dice;
document.getElementById("anvilIco").innerHTML = ICONS.anvil;
document.getElementById("endBtn").innerHTML = `${ICONS.endTurn}<span>END</span>`;

document.getElementById("modeFateBtn").onclick = () => { state.forgeTab = "FATE"; SFX.ui(); renderForge(); };
document.getElementById("modeCustomBtn").onclick = () => { state.forgeTab = "CUSTOM"; SFX.ui(); renderForge(); };
document.getElementById("rerollFateBtn").onclick = () => rollFateVessel(true);
document.getElementById("startClimbBtn").onclick = () => { SFX.ui(); startFloor(0); };

document.getElementById("codexBtn").onclick = (ev) => {
  ev.stopPropagation();
  if (codexEl.classList.contains("open")) codexEl.classList.remove("open");
  else openCodex("POISON");
};
document.getElementById("sfxBtn").onclick = (ev) => {
  const on = SFX.toggle();
  ev.currentTarget.innerHTML = on ? ICONS.soundOn : ICONS.soundOff;
};
document.getElementById("forgeResetBtn").onclick = () => { SFX.ui(); openForge(); };
document.getElementById("endBtn").onclick = () => runEnemyTurn();
document.getElementById("endRematchBtn").onclick = () => { SFX.ui(); startFloor(0); };
document.getElementById("endReforgeBtn").onclick = () => { SFX.ui(); openForge(); };

window.addEventListener("keydown", (ev) => {
  if (ev.key === "Escape") {
    if (codexEl.classList.contains("open")) { codexEl.classList.remove("open"); return; }
    if (state.armedSkillIdx !== null) { cancelAim(); return; }
    return;
  }
  if (state.mode !== "COMBAT" || state.busy) return;
  if (["1", "2", "3", "4"].includes(ev.key)) armSkill(Number(ev.key) - 1);
  else if (ev.code === "Space") { ev.preventDefault(); runEnemyTurn(); }
  else if (ev.key === "Tab") {
    ev.preventDefault();
    const alive = state.enemies.map((e, i) => ({ e, i })).filter(x => x.e.hp > 0);
    if (alive.length) {
      const curIdx = state.inspected?.type === "enemy" ? alive.findIndex(x => x.i === state.inspected.idx) : -1;
      inspectUnit("enemy", alive[(curIdx + 1) % alive.length].i);
    }
  }
});

window.addEventListener("resize", () => {
  vpW = window.innerWidth;
  vpH = window.innerHeight;
  camera.aspect = vpW / vpH;
  camera.updateProjectionMatrix();
  applyRenderScale();
  if (state.mode === "COMBAT") updateTrackedOverlayCoords();
});

// Boot!
openForge();
animate();
