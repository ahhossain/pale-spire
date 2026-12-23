import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import "./styles.css";
import { ICONS } from "./data/icons.js";
import {
  CODEX, MASKS, WEAPONS, CLOAKS, ARMORS, GAUNTLETS, RELICS,
  HERO_BASE, VESSEL_NAMES, VESSEL_TITLES, ENEMIES, FLOORS
} from "./data/aspects.js";
import { createMaterialLibrary, createAlpineEnvironment } from "./scene/materials.js";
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
const shuffle = (arr) => [...arr].sort(() => Math.random() - 0.5);
const wait = (ms) => new Promise(r => setTimeout(r, ms));
const mitigate = (raw, resist) => {
  const eff = Math.max(-25, resist);
  return raw * (eff >= 0 ? 100 / (100 + eff) : 2 - 100 / (100 - eff));
};

// ===== PERSISTENT RUN HISTORY =====
const STATS_KEY = "pale_spire_stats_v1";
function loadRunStats() {
  try {
    const raw = JSON.parse(localStorage.getItem(STATS_KEY) || "{}");
    return { runs: raw.runs || 0, wins: raw.wins || 0, bestFloor: raw.bestFloor || 0 };
  } catch {
    return { runs: 0, wins: 0, bestFloor: 0 };
  }
}
function saveRunStats(patch) {
  const cur = loadRunStats();
  const next = {
    runs: patch.runs ?? cur.runs,
    wins: patch.wins ?? cur.wins,
    bestFloor: Math.max(cur.bestFloor, patch.bestFloor || 0)
  };
  try { localStorage.setItem(STATS_KEY, JSON.stringify(next)); } catch {}
  return next;
}

// ===== THREE.JS SCENE SETUP (ACES Filmic PBR + Alpine Sky IBL + Soft Shadows + Subtle Golden Bloom) =====
let vpW = window.innerWidth;
let vpH = window.innerHeight;
const stageEl = document.getElementById("stage3d");
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: "high-performance",
  stencil: false
});
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;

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

let qualityTier = isSoftwareGpu ? "LOW" : "HIGH"; // HIGH (Bloom + Soft Shadows) | MED (Shadows) | LOW
let renderScale = isSoftwareGpu ? 0.60 : Math.min(window.devicePixelRatio || 1, 1.5);
let useBloom = !isSoftwareGpu;
let composer = null;
let bloomPass = null;

stageEl.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.environment = createAlpineEnvironment(renderer);
scene.environmentIntensity = 0.88;

const camera = new THREE.PerspectiveCamera(32, vpW / vpH, 0.5, 95);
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

// Subtle HDR selective bloom (half-res buffer = same dreamy glow at 4x GPU speed!)
composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
bloomPass = new UnrealBloomPass(new THREE.Vector2(Math.max(1, vpW >> 1), Math.max(1, vpH >> 1)), 0.30, 0.50, 0.92);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

const applyGraphicsQuality = () => {
  if (qualityTier === "HIGH") {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderScale = Math.min(window.devicePixelRatio || 1, 1.25);
    useBloom = true;
  } else if (qualityTier === "MED") {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderScale = 0.85;
    useBloom = false;
  } else {
    renderer.shadowMap.enabled = false;
    renderScale = 0.60;
    useBloom = false;
  }
  renderer.shadowMap.needsUpdate = true;
  renderer.setPixelRatio(renderScale);
  renderer.setSize(vpW, vpH, false);
  if (composer) {
    composer.setPixelRatio(renderScale);
    composer.setSize(vpW, vpH);
  }
};
applyGraphicsQuality();

const mats = createMaterialLibrary();
const arena = new SpireArena(scene, mats);
const vfx = new VfxEngine(scene);
const vesselRig = new VesselRig(mats);
scene.add(vesselRig.root);

let enemyRigs = [];

// ===== GAME STATE =====
const state = {
  mode: "FORGE",        // FORGE | MAP | COMBAT | SHOP | SHRINE | SPOILS | END
  forgeTab: "FATE",     // FATE | CUSTOM
  currentFloorIdx: 0,   // 0..5 (Floors 1..6)
  activeNode: null,
  clearedNodes: {},     // { floorIdx: nodeId }
  turn: 1,
  shards: 0,
  totalShardsEarned: 0,
  enemiesSlain: 0,
  aether: 2,
  nextTurnAetherBonus: 0,
  basicUsed: false,
  passiveUsedThisTurn: false,
  prismUsedThisCombat: false,
  lastAtkDmgType: null, // for Dual Harmony passive
  busy: false,
  inspected: { type: "hero", idx: 0 },
  armedSkillIdx: null,
  hoverTarget: null,
  relics: [],
  shopStock: { relics: [], aspects: [], mendUsed: false, tier: "outpost" },
  hero: {
    name: "Kael",
    title: "Kiln-Bound",
    hp: 160,
    ward: 0,
    grit: 0,
    sanctuaryTurns: 0,
    focusTurns: 0,
    statuses: {}, // SUNDER, HEX
    temper: { atk: 0, mag: 0, armor: 0, mr: 0 },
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

// ===== DERIVED STATS & RELIC HELPERS =====
const hasRelic = (special) => state.relics.some(r => r.special === special);
const getMaxAether = () => 6 + (hasRelic("aether_cap_2") ? 2 : 0);
const getAetherPerTurn = () => hasRelic("aether_per_turn_3") ? 3 : 2;

function getHeroStats() {
  const s = { ...HERO_BASE };
  const lo = state.hero.loadout;
  const addStats = (st) => {
    if (!st) return;
    if (st.maxHp) s.maxHp += st.maxHp;
    if (st.atk) s.atk += st.atk;
    if (st.mag) s.mag += st.mag;
    if (st.armor) s.armor += st.armor;
    if (st.mr) s.mr += st.mr;
    if (st.crit) s.crit += st.crit;
  };
  [lo.mask, lo.weapon, lo.cloak, lo.armor, lo.gauntlets].forEach(asp => addStats(asp?.stats));
  state.relics.forEach(r => addStats(r.stats));
  addStats(state.hero.temper);

  if (state.hero.grit > 0) {
    s.atk = Math.round(s.atk * (1 + state.hero.grit * 0.10));
    s.armor = Math.round(s.armor * (1 + state.hero.grit * 0.15));
  }
  if (state.hero.sanctuaryTurns > 0) {
    s.armor = Math.round(s.armor * 1.25);
    s.mr = Math.round(s.mr * 1.25);
  }
  if (state.hero.focusTurns > 0) {
    s.crit += 0.25;
  }
  if (state.hero.statuses.SUNDER) s.armor = Math.round(s.armor * 0.65);
  if (state.hero.statuses.HEX) s.mr = Math.round(s.mr * 0.65);
  return s;
}

function getHeroSkills() {
  const lo = state.hero.loadout;
  const list = [];
  if (lo.weapon) list.push({ slot: "WEAPON", aspect: lo.weapon, skill: lo.weapon.skill });
  if (lo.cloak) list.push({ slot: "CLOAK", aspect: lo.cloak, skill: lo.cloak.skill });
  if (lo.armor) list.push({ slot: "ARMOR", aspect: lo.armor, skill: lo.armor.skill });
  else list.push({ slot: "ARMOR", locked: true, label: "ARMOR", hint: "Forge from Combat Spoils, Shrines, or the Salt-Ledger Exchange (2-Aether Heavy/AoE)." });
  if (lo.gauntlets) list.push({ slot: "GAUNTLETS", aspect: lo.gauntlets, skill: lo.gauntlets.skill });
  else list.push({ slot: "GAUNTLETS", locked: true, label: "GAUNTLETS", hint: "Forge from Combat Spoils, Shrines, or the Salt-Ledger Exchange (3-Aether Finisher)." });
  return list;
}

function getEnemyDef(e) {
  let armor = Math.round(e.armor * (e.statuses.SUNDER ? 0.65 : 1));
  let mr = Math.round(e.mr * (e.statuses.HEX ? 0.65 : 1));
  if (hasRelic("pen_25")) {
    armor = Math.round(armor * 0.75);
    mr = Math.round(mr * 0.75);
  }
  return { armor, mr };
}

function getEnemyIntentVal(e, it) {
  if (it.type === "ward" || it.type === "wardAll" || it.type === "wardSelf") {
    return Math.round((e.armor + e.mr) * (it.amtRatio || 0.55));
  }
  return Math.round((e.atk || 20) * (it.mult || 1.0));
}

function formatEnemyIntent(e, it) {
  const val = getEnemyIntentVal(e, it);
  if (it.type === "ward" || it.type === "wardAll" || it.type === "wardSelf") {
    return `🛡 +${val} ${it.label.replace(/^🛡\s*\+?/, "")}`;
  }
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

function getScaleVal(st, scale) {
  if (scale === "atk") return st.atk;
  if (scale === "armor") return st.armor;
  return st.mag;
}

function estSkillDmg(sk, e) {
  if (!e || !sk || sk.mult <= 0) return 0;
  const st = getHeroStats();
  const def = getEnemyDef(e);
  let raw = getScaleVal(st, sk.scale) * sk.mult;
  if (hasRelic("aether_per_turn_3")) raw *= 1.20;
  if (state.hero.loadout.mask?.passive?.id === "toxic_catalyst") {
    const dotStacks = (e.statuses.POISON || 0) + (e.statuses.BLEED || 0) + (e.statuses.BURN || 0);
    raw *= (1 + Math.min(6, dotStacks) * 0.08);
  }
  if (state.hero.loadout.mask?.passive?.id === "dual_harmony" && state.lastAtkDmgType && sk.dmgType !== state.lastAtkDmgType && (sk.dmgType === "PHYS" || sk.dmgType === "MAGIC")) {
    raw *= 1.25;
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

// ===== OVERLAY & HUD MANAGEMENT =====
const setToast = (msg) => { document.getElementById("toastBanner").textContent = msg; };

function closeAllModals() {
  ["mapOverlay", "shopOverlay", "shrineOverlay", "spoilsOverlay", "bagOverlay", "endOverlay"].forEach(id => {
    document.getElementById(id).classList.remove("open");
  });
}

function updateTopHud() {
  const floorLbl = state.mode === "FORGE"
    ? "VESSEL FORGE"
    : `FLOOR ${Math.min(6, state.currentFloorIdx + 1)} / 6`;
  document.getElementById("floorNum").textContent = floorLbl;
  document.getElementById("saltNum").textContent = state.shards;
  document.getElementById("bagCount").textContent = `RELICS ${state.relics.length}`;

  const centerHud = document.getElementById("combatCenterHud");
  const bottomHud = document.getElementById("combatBottomHud");
  const toast = document.getElementById("toastBanner");
  const forgeLayer = document.getElementById("forgeLayer");
  const bagBtn = document.getElementById("bagBtn");

  bagBtn.classList.toggle("hidden", state.mode === "FORGE");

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
    forgeLayer.classList.toggle("open", state.mode === "FORGE");
  }
}

function addShards(amt) {
  state.shards += amt;
  state.totalShardsEarned += amt;
  updateTopHud();
  const pill = document.getElementById("saltPill");
  pill.classList.add("bump");
  setTimeout(() => pill.classList.remove("bump"), 180);
}

// ===== VESSEL FORGE (FATE-FORGED & KILN FORGE) =====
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
  state.currentFloorIdx = 0;
  state.shards = 0;
  state.relics = [];
  state.hero.temper = { atk: 0, mag: 0, armor: 0, mr: 0 };
  clearEnemies();
  closeAllModals();
  document.getElementById("unitPlatesLayer").innerHTML = "";

  arena.setBiome(0);
  vesselRig.basePos.set(0, 0, 0);
  vesselRig.root.position.set(0, 0, 0);
  vesselRig.root.rotation.y = 0;
  vesselRig.setShieldVisible(false);

  camPosGoal.set(0.15, 2.55, 5.65);
  camLookGoal.set(0, 1.15, 0);

  rollFateVessel(false);
  updateTopHud();
}

function renderForge() {
  const lo = state.hero.loadout;
  const st = getHeroStats();
  const hist = loadRunStats();

  const histEl = document.getElementById("runHistoryStrip");
  histEl.innerHTML = hist.runs > 0
    ? `<span>RUNS <b>${hist.runs}</b></span><span>SUMMIT WINS <b>${hist.wins}</b></span><span>BEST FLOOR <b>${hist.bestFloor}/6</b></span>`
    : `<span>6 Masks · 6 Weapons · 5 Cloaks · 16 Relics · 6-Floor Boss Climb</span>`;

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

// ===== BEGIN 6-FLOOR CLIMB & SPIRE MAP =====
function beginClimb() {
  state.currentFloorIdx = 0;
  state.clearedNodes = {};
  state.relics = [];
  state.shards = 55;
  state.totalShardsEarned = 55;
  state.enemiesSlain = 0;
  state.hero.loadout.armor = null;
  state.hero.loadout.gauntlets = null;
  state.hero.temper = { atk: 0, mag: 0, armor: 0, mr: 0 };
  state.hero.statuses = {};
  state.hero.grit = 0;
  state.hero.sanctuaryTurns = 0;
  state.hero.focusTurns = 0;
  rebuildHeroRig(false);
  const st = getHeroStats();
  state.hero.hp = st.maxHp;
  saveRunStats({ runs: loadRunStats().runs + 1, bestFloor: 1 });
  openSpireMap();
}

function openSpireMap() {
  state.mode = "MAP";
  state.busy = false;
  state.armedSkillIdx = null;
  state.hoverTarget = null;
  clearEnemies();
  closeAllModals();
  document.getElementById("unitPlatesLayer").innerHTML = "";
  arena.setBiome(state.currentFloorIdx);

  // Showcase Vessel on the terrace behind the Spire Chart
  vesselRig.basePos.set(0, 0, 0);
  vesselRig.root.position.set(0, 0, 0);
  vesselRig.setShieldVisible(false);
  camPosGoal.set(-2.2, 6.2, 9.6);
  camLookGoal.set(0, 1.0, 0);

  const st = getHeroStats();
  const lo = state.hero.loadout;
  const aspectCount = [lo.mask, lo.weapon, lo.cloak, lo.armor, lo.gauntlets].filter(Boolean).length;
  document.getElementById("mapTitle").textContent = `FLOOR ${state.currentFloorIdx + 1} OF 6 · ${FLOORS[state.currentFloorIdx].biomeName.toUpperCase()}`;
  document.getElementById("mapVesselStrip").innerHTML = `
    <div class="mv-pill">HP <b style="color:${state.hero.hp < st.maxHp * 0.35 ? "var(--crimson)" : "var(--sage)"}">${Math.ceil(state.hero.hp)}/${st.maxHp}</b></div>
    <div class="mv-pill">ASPECTS <b>${aspectCount}/5</b></div>
    <div class="mv-pill">RELICS <b>${state.relics.length}</b></div>
    <div class="mv-pill">◆ <b>${state.shards}</b></div>
  `;

  const list = document.getElementById("spireFloorsList");
  list.innerHTML = "";
  // Show Floor 6 (Summit Boss) at top down to Floor 1 at bottom!
  [...FLOORS].reverse().forEach(fl => {
    const fIdx = fl.floor - 1;
    const isCur = fIdx === state.currentFloorIdx;
    const isCleared = fIdx < state.currentFloorIdx;
    const row = document.createElement("div");
    row.className = `spire-row ${isCur ? "active" : isCleared ? "cleared" : "locked"}`;
    row.innerHTML = `
      <div class="sr-label">
        <span class="sr-num">FLOOR ${fl.floor}${fl.floor === 6 ? " · BOSS" : ""}</span>
        <span class="sr-bio">${fl.biomeName}</span>
      </div>
      <div class="sr-nodes"></div>
    `;
    const nodesWrap = row.querySelector(".sr-nodes");
    fl.nodes.forEach(node => {
      const wasChosen = state.clearedNodes[fIdx] === node.id;
      const btn = document.createElement(isCur ? "button" : "div");
      btn.className = `map-node type-${node.type}${isCur ? " clickable" : ""}`;
      const ico = ICONS[node.type] || ICONS.combat;
      btn.innerHTML = `
        <div class="mn-ico">${ico}</div>
        <div class="mn-info">
          <div class="mn-title">${node.title}</div>
          <div class="mn-sub">${node.subtitle}</div>
        </div>
        ${isCur ? `<span class="mn-cta">ENTER ▶</span>` : wasChosen ? `<span class="mn-done">✓ CLEARED</span>` : ""}
      `;
      if (isCur) {
        btn.onclick = () => enterMapNode(node);
      }
      nodesWrap.appendChild(btn);
    });
    list.appendChild(row);
  });

  document.getElementById("mapOverlay").classList.add("open");
  updateTopHud();
}

function enterMapNode(node) {
  SFX.ui();
  state.activeNode = node;
  saveRunStats({ bestFloor: state.currentFloorIdx + 1 });
  if (node.type === "shop") openShop(node);
  else if (node.type === "shrine") openShrine(node);
  else startCombatNode(node);
}

// ===== SALT-LEDGER GUILD EXCHANGE (SHOP) =====
function rollShopStock(tier) {
  const ownedIds = new Set(state.relics.map(r => r.id));
  const avail = RELICS.filter(r => !ownedIds.has(r.id));
  const byR = (rar) => shuffle(avail.filter(r => r.rarity === rar));

  const picked = [];
  const take = (arr, n) => {
    for (let i = 0; i < n && arr.length; i++) picked.push(arr.pop());
  };
  const cPool = byR("common"), rPool = byR("rare"), ePool = byR("epic"), uPool = byR("unique");
  if (tier === "grand") {
    take(uPool, 1); take(ePool, 2); take(rPool, 2); take(cPool, 1);
  } else {
    take(cPool, 3); take(rPool, 2); take(ePool, 1);
  }
  const rest = shuffle(avail.filter(r => !picked.includes(r)));
  while (picked.length < 6 && rest.length) picked.push(rest.pop());

  // Aspect Anvil: always offer missing Armor / Gauntlets first so player can complete their 3D kit!
  const lo = state.hero.loadout;
  const aspectOffers = [];
  if (!lo.armor) {
    const a = pickRand(ARMORS);
    aspectOffers.push({ slot: "armor", label: "ARMOR · 2-AETHER SKILL", item: a, price: a.price || 115 });
  }
  if (!lo.gauntlets) {
    const g = pickRand(GAUNTLETS);
    aspectOffers.push({ slot: "gauntlets", label: "GAUNTLETS · 3-AETHER FINISHER", item: g, price: g.price || 145 });
  }
  const extraPools = [
    ...ARMORS.filter(a => a.id !== lo.armor?.id).map(a => ({ slot: "armor", label: "ARMOR · 2-AETHER SKILL", item: a, price: a.price || 115 })),
    ...GAUNTLETS.filter(g => g.id !== lo.gauntlets?.id).map(g => ({ slot: "gauntlets", label: "GAUNTLETS · 3-AETHER FINISHER", item: g, price: g.price || 145 })),
    ...WEAPONS.filter(w => w.id !== lo.weapon?.id).map(w => ({ slot: "weapon", label: "WEAPON · FREE BASIC", item: w, price: 95 })),
    ...CLOAKS.filter(c => c.id !== lo.cloak?.id).map(c => ({ slot: "cloak", label: "CLOAK · 1-AETHER UTILITY", item: c, price: 90 }))
  ];
  const extras = shuffle(extraPools).filter(x => !aspectOffers.some(o => o.item.id === x.item.id));
  while (aspectOffers.length < 3 && extras.length) aspectOffers.push(extras.pop());

  state.shopStock = {
    tier,
    mendUsed: false,
    relics: picked.map(r => ({ relic: r, sold: false })),
    aspects: aspectOffers.map(a => ({ ...a, sold: false }))
  };
}

function openShop(node) {
  state.mode = "SHOP";
  closeAllModals();
  rollShopStock(node.tier || "outpost");
  document.getElementById("shopKicker").textContent = node.tier === "grand" ? "FLOOR 4 · GRAND GUILD VAULT" : "FLOOR 2 · SALT-LEDGER OUTPOST";
  document.getElementById("shopTitle").textContent = node.title.toUpperCase();
  renderShop();
  document.getElementById("shopOverlay").classList.add("open");
  updateTopHud();
}

function renderShop() {
  const st = getHeroStats();
  document.getElementById("shopWallet").textContent = `◆ ${state.shards}`;
  const mendBtn = document.getElementById("shopMendBtn");
  const needHeal = state.hero.hp < st.maxHp;
  mendBtn.textContent = state.shopStock.mendUsed ? "MENDED ✓" : `MEND +45% HP (40 ◆)`;
  mendBtn.disabled = state.shopStock.mendUsed || !needHeal || state.shards < 40;
  document.getElementById("shopRerollBtn").disabled = state.shards < 35;

  const rCol = { common: "var(--r-common)", rare: "var(--r-rare)", epic: "var(--r-epic)", unique: "var(--r-unique)" };
  const rg = document.getElementById("shopRelicsGrid");
  rg.innerHTML = "";
  state.shopStock.relics.forEach(slot => {
    const r = slot.relic;
    const card = document.createElement("div");
    card.className = `shop-card r-${r.rarity}${slot.sold ? " sold" : ""}`;
    card.innerHTML = `
      <div class="sc-head">
        <div class="sc-ico" style="color:${rCol[r.rarity]}">${ICONS[r.icon] || ICONS.relic}</div>
        <div>
          <div class="sc-rarity" style="color:${rCol[r.rarity]}">${r.rarity}</div>
          <div class="sc-name">${r.name}</div>
        </div>
      </div>
      <div class="sc-desc">${formatRichText(r.desc)}</div>
      <div class="sc-foot">
        <span class="sc-price">◆ ${r.price}</span>
        <button class="sc-buy-btn" ${slot.sold || state.shards < r.price ? "disabled" : ""}>${slot.sold ? "ACQUIRED" : "BUY RELIC"}</button>
      </div>
    `;
    const btn = card.querySelector(".sc-buy-btn");
    btn.onclick = () => {
      if (slot.sold || state.shards < r.price) return;
      state.shards -= r.price;
      slot.sold = true;
      const oldMax = getHeroStats().maxHp;
      state.relics.push(r);
      const newMax = getHeroStats().maxHp;
      if (newMax > oldMax) state.hero.hp += (newMax - oldMax);
      SFX.forge();
      updateTopHud();
      renderShop();
    };
    rg.appendChild(card);
  });

  const ag = document.getElementById("shopAspectsGrid");
  ag.innerHTML = "";
  const statLbl = { maxHp: "HP", atk: "ATK", mag: "MAG", armor: "ARM", mr: "MR", crit: "CRIT" };
  state.shopStock.aspects.forEach(offer => {
    const it = offer.item;
    const card = document.createElement("div");
    card.className = `shop-card r-rare${offer.sold ? " sold" : ""}`;
    const tags = Object.entries(it.stats || {}).map(([k, v]) => `<span class="sp-stat">+${k === "crit" ? Math.round(v * 100) + "%" : v} ${statLbl[k]}</span>`).join("");
    const skillText = it.skill ? `<b style="color:var(--porcelain)">${it.skill.name}:</b> ${formatRichText(it.skill.desc)}` : "";
    card.innerHTML = `
      <div class="sc-head">
        <div class="sc-ico">${ICONS[it.icon] || ICONS.armor}</div>
        <div>
          <div class="sc-rarity" style="color:var(--gold)">${offer.label}</div>
          <div class="sc-name">${it.name}</div>
        </div>
      </div>
      <div class="sp-stats">${tags}</div>
      <div class="sc-desc">${skillText}</div>
      <div class="sc-foot">
        <span class="sc-price">◆ ${offer.price}</span>
        <button class="sc-buy-btn" ${offer.sold || state.shards < offer.price ? "disabled" : ""}>${offer.sold ? "FORGED ✓" : "FORGE ONTO 3D HERO"}</button>
      </div>
    `;
    card.querySelector(".sc-buy-btn").onclick = () => {
      if (offer.sold || state.shards < offer.price) return;
      state.shards -= offer.price;
      offer.sold = true;
      const oldMax = getHeroStats().maxHp;
      state.hero.loadout[offer.slot] = it;
      const newMax = getHeroStats().maxHp;
      state.hero.hp = Math.min(newMax, state.hero.hp + Math.max(0, newMax - oldMax));
      rebuildHeroRig(true);
      updateTopHud();
      renderShop();
    };
    ag.appendChild(card);
  });
}

function leaveShop() {
  SFX.ui();
  state.clearedNodes[state.currentFloorIdx] = state.activeNode.id;
  state.currentFloorIdx++;
  openSpireMap();
}

// ===== QUIET CAIRN SHRINE =====
function openShrine(node) {
  state.mode = "SHRINE";
  closeAllModals();
  const st = getHeroStats();
  document.getElementById("shrineTitle").textContent = node.title.toUpperCase();
  const grid = document.getElementById("shrineGrid");
  grid.innerHTML = "";

  const finishShrine = () => {
    state.clearedNodes[state.currentFloorIdx] = node.id;
    state.currentFloorIdx++;
    openSpireMap();
  };

  const healAmt = Math.round(st.maxHp * 0.55);
  const choices = [
    {
      slot: "RESTORATION",
      name: "Mend Porcelain Vessel",
      stats: [`+${healAmt} HP`],
      desc: `Restore 55% of your Max HP (${Math.ceil(state.hero.hp)} → ${Math.min(st.maxHp, Math.ceil(state.hero.hp + healAmt))}/${st.maxHp}).`,
      cta: "MEND & CONTINUE ▶",
      onPick: () => {
        state.hero.hp = Math.min(st.maxHp, state.hero.hp + healAmt);
        SFX.buff();
        finishShrine();
      }
    },
    {
      slot: "KILN TEMPERING",
      name: "Gild Your Frame",
      stats: ["+5 ATK", "+5 MAG", "+6 ARM", "+6 MR"],
      desc: "Permanently temper your Vessel's stats for the rest of this climb.",
      cta: "TEMPER & CONTINUE ▶",
      onPick: () => {
        state.hero.temper.atk += 5;
        state.hero.temper.mag += 5;
        state.hero.temper.armor += 6;
        state.hero.temper.mr += 6;
        SFX.forge();
        finishShrine();
      }
    },
    {
      slot: "SALTGLASS VEIN",
      name: "Harvest Raw Saltglass",
      stats: ["+140 ◆"],
      desc: "Shatter an untouched crystalline vein to fund Rare, Epic, or Unique Relics.",
      cta: "HARVEST & CONTINUE ▶",
      onPick: () => {
        addShards(140);
        SFX.forge();
        finishShrine();
      }
    }
  ];

  if (!state.hero.loadout.armor || !state.hero.loadout.gauntlets) {
    const missingSlot = !state.hero.loadout.armor ? "armor" : "gauntlets";
    choices.push({
      slot: "FORGE MISSING ASPECT",
      name: missingSlot === "armor" ? "Awaken Armor Aspect" : "Awaken Gauntlet Aspect",
      stats: ["FREE 3D ASPECT"],
      desc: `Draft and forge a free ${missingSlot.toUpperCase()} Aspect directly onto your 3D Vessel!`,
      cta: "DRAFT ASPECT ▶",
      onPick: () => {
        SFX.forge();
        openSpoilsModal("aspect");
      }
    });
  }

  choices.forEach(ch => {
    const c = document.createElement("button");
    c.className = "spoil-card";
    c.innerHTML = `
      <div class="sp-slot">${ch.slot}</div>
      <div class="sp-name">${ch.name}</div>
      <div class="sp-stats">${ch.stats.map(s => `<span class="sp-stat">${s}</span>`).join("")}</div>
      <div class="sp-skill">${formatRichText(ch.desc)}</div>
      <div class="sp-cta">${ch.cta}</div>
    `;
    c.onclick = ch.onPick;
    grid.appendChild(c);
  });

  document.getElementById("shrineOverlay").classList.add("open");
  updateTopHud();
}

// ===== VESSEL LOADOUT & RELICS BAG MODAL =====
function openBagModal() {
  SFX.ui();
  const st = getHeroStats();
  const lo = state.hero.loadout;
  document.getElementById("bagTitle").textContent = `${state.hero.name.toUpperCase()} · ${state.hero.title.toUpperCase()}`;
  document.getElementById("bagStatsBar").innerHTML = `
    <div class="fr-stat"><span>HP</span><b>${Math.ceil(state.hero.hp)}/${st.maxHp}</b></div>
    <div class="fr-stat"><span>ATK</span><b style="color:var(--c-phys)">${st.atk}</b></div>
    <div class="fr-stat"><span>MAG</span><b style="color:var(--c-magic)">${st.mag}</b></div>
    <div class="fr-stat"><span>ARM</span><b style="color:var(--c-sunder)">${st.armor}</b></div>
    <div class="fr-stat"><span>MR</span><b style="color:var(--c-magic)">${st.mr}</b></div>
    <div class="fr-stat"><span>CRIT</span><b>${Math.round(st.crit * 100)}%</b></div>
    <div class="fr-stat"><span>AETHER</span><b style="color:var(--gold-bright)">+${getAetherPerTurn()}/t (Max ${getMaxAether()})</b></div>
  `;

  const ag = document.getElementById("bagAspectsGrid");
  ag.innerHTML = [
    { lbl: "MASK", it: lo.mask },
    { lbl: "WEAPON", it: lo.weapon },
    { lbl: "CLOAK", it: lo.cloak },
    { lbl: "ARMOR", it: lo.armor },
    { lbl: "GAUNTLETS", it: lo.gauntlets }
  ].map(s => `
    <div class="fate-row" style="flex-direction:column;align-items:flex-start;gap:4px">
      <div class="fate-slot">${s.lbl}</div>
      <div class="fate-val">${s.it ? s.it.name : "Locked Slot"}</div>
      <div class="fate-hint">${s.it ? (s.it.passive?.name || s.it.skill?.name || s.it.subtitle) : "Forge on climb"}</div>
    </div>
  `).join("");

  const rg = document.getElementById("bagRelicsGrid");
  const rCol = { common: "var(--r-common)", rare: "var(--r-rare)", epic: "var(--r-epic)", unique: "var(--r-unique)" };
  rg.innerHTML = state.relics.length
    ? state.relics.map(r => `
      <div class="shop-card r-${r.rarity}" style="padding:9px">
        <div class="sc-head">
          <div class="sc-ico" style="color:${rCol[r.rarity]}">${ICONS[r.icon] || ICONS.relic}</div>
          <div>
            <div class="sc-rarity" style="color:${rCol[r.rarity]}">${r.rarity}</div>
            <div class="sc-name" style="font-size:12px">${r.name}</div>
          </div>
        </div>
        <div class="sc-desc" style="font-size:10.5px">${formatRichText(r.desc)}</div>
      </div>
    `).join("")
    : `<div class="ws-empty">No Salt-Ledger Relics yet — visit the Salt-Ledger Exchange or defeat Elites!</div>`;

  document.getElementById("bagOverlay").classList.add("open");
}

// ===== COMBAT SETUP & 3D POSITIONING =====
function clearEnemies() {
  enemyRigs.forEach(rig => scene.remove(rig.root));
  enemyRigs = [];
  state.enemies = [];
}

function getEnemySlotPos(idx, count, rigType) {
  if (count === 1) return new THREE.Vector3(2.45, 0, 0.15);
  if (count === 2) {
    if (rigType === "sovereign" && idx === 0) return new THREE.Vector3(2.4, 0, -0.55);
    return idx === 0 ? new THREE.Vector3(2.05, 0, -1.1) : new THREE.Vector3(2.9, 0, 1.45);
  }
  const pts = [
    new THREE.Vector3(1.85, 0, -1.65),
    new THREE.Vector3(3.15, 0, 0.15),
    new THREE.Vector3(2.1, 0, 1.9)
  ];
  return pts[idx] || new THREE.Vector3(2.5, 0, 0);
}

function startCombatNode(node) {
  state.mode = "COMBAT";
  closeAllModals();
  clearEnemies();
  arena.setBiome(state.currentFloorIdx);

  const st = getHeroStats();
  state.hero.hp = Math.min(st.maxHp, Math.max(1, state.hero.hp));
  let startWard = 0;
  if (state.hero.loadout.mask?.passive?.id === "vigil_ward") startWard += Math.round(st.maxHp * 0.22);
  if (hasRelic("start_ward_18")) startWard += Math.round(st.maxHp * 0.18);
  if (hasRelic("turn_ward_12")) startWard += Math.round(st.maxHp * 0.12);
  state.hero.ward = startWard;
  state.hero.grit = 0;
  state.hero.sanctuaryTurns = 0;
  state.hero.focusTurns = 0;
  state.hero.statuses = {};
  state.lastAtkDmgType = null;
  state.prismUsedThisCombat = false;
  state.nextTurnAetherBonus = 0;

  vesselRig.basePos.set(-2.55, 0, 0.45);
  vesselRig.root.position.copy(vesselRig.basePos);
  vesselRig.root.rotation.y = Math.PI * 0.24;
  vesselRig.setShieldVisible(state.hero.ward > 0);

  node.enemies.forEach((id, i) => {
    const tpl = ENEMIES[id];
    const maxHp = Math.round(tpl.maxHp * (node.scaleHp || 1));
    const atk = Math.round(tpl.atk * (node.scaleAtk || 1));
    const enemy = {
      ...tpl, hp: maxHp, maxHp, atk, maxPoise: tpl.poise,
      ward: 0, broken: false, phase2: false, harvested: false,
      statuses: {}, intentIdx: 0, intent: tpl.intents[0]
    };
    state.enemies.push(enemy);

    const rig = new EnemyRig(mats, tpl.rigType, i);
    const pos = getEnemySlotPos(i, node.enemies.length, tpl.rigType);
    rig.basePos.copy(pos);
    rig.root.position.copy(pos);
    rig.root.rotation.y = tpl.rigType === "hound" ? -Math.PI * 0.52 : -Math.PI * 0.34;
    scene.add(rig.root);
    enemyRigs.push(rig);
    vfx.spawnRing(pos, tpl.isBoss ? "#fae09e" : "#e2b862", tpl.isBoss ? 2.6 : 1.8, 0.5);
  });

  // Hades-angle 3/4 Diamond Isometric Camera (slightly wider on Boss Summit!)
  if (node.type === "boss") {
    camPosGoal.set(-3.7, 8.8, 11.4);
    camLookGoal.set(0.35, 1.15, 0.05);
  } else {
    camPosGoal.set(-3.4, 8.2, 10.6);
    camLookGoal.set(0.25, 0.85, 0.1);
  }

  state.turn = 1;
  state.aether = Math.min(getMaxAether(), getAetherPerTurn() + (hasRelic("aether_cap_2") ? 1 : 0));
  state.basicUsed = false;
  state.passiveUsedThisTurn = false;
  state.busy = false;
  state.armedSkillIdx = null;
  state.hoverTarget = null;
  state.inspected = { type: "hero", idx: 0 };

  setToast(`Floor ${state.currentFloorIdx + 1}: ${node.title} — Click a skill then pick a target, or click any 3D fighter to inspect.`);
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
  setToast(`Your Turn — Gain +${getAetherPerTurn()} Aether each turn. Click a skill to aim, or click any 3D fighter to inspect.`);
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
    const roleTag = e.isBoss ? (e.phase2 ? "BOSS · PHASE II" : "SUMMIT BOSS") : e.isElite ? "ELITE" : "ENEMY";
    statsPanel.className = "hud-wing stats-wing is-enemy";
    statsPanel.style.borderLeftColor = e.isBoss ? "var(--gold-bright)" : "var(--crimson)";
    statusPanel.className = "hud-wing status-wing is-enemy";
    statusPanel.style.borderRightColor = e.isBoss ? "var(--gold-bright)" : "var(--crimson)";

    statsPanel.innerHTML = `
      <div class="wing-head">
        <span class="wing-name" style="color:${e.isBoss ? "var(--gold-bright)" : "var(--crimson)"}">${e.name}</span>
        <span class="wing-role" style="color:${e.isBoss ? "var(--gold)" : "var(--crimson)"}">${roleTag}</span>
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

    const isWard = e.intent.type === "ward" || e.intent.type === "wardAll" || e.intent.type === "wardSelf";
    const ic = e.broken ? "var(--c-poise)" : e.intent.dmgType === "MAGIC" ? "var(--c-magic)" : isWard ? "var(--c-shield)" : "var(--crimson)";
    statusPanel.innerHTML = `
      <div class="wing-head">
        <span class="wing-name">STATUSES</span>
        <span class="wing-role" style="color:${e.isBoss ? "var(--gold)" : "var(--crimson)"}">${e.name}</span>
      </div>
      <div class="wing-status-list" id="wingStatusList"></div>
      <div class="ws-note">
        <span><b style="color:var(--muted)">Next:</b> <span style="color:${ic};font-weight:800">${e.broken ? "STUNNED" : formatEnemyIntent(e, e.intent)}</span></span>
        <span style="opacity:0.7;font-size:9px">${e.broken ? "Poise Broken" : e.intent.label}</span>
      </div>
    `;
    const list = statusPanel.querySelector("#wingStatusList");
    let count = 0;
    if (e.phase2) {
      count++;
      const b = document.createElement("button");
      b.className = "ws-pill"; b.style.color = "var(--gold-bright)"; b.style.borderColor = "var(--gold-bright)";
      b.innerHTML = `SHATTERED CROWN <span class="ws-sub">+20% ATK</span>`;
      list.appendChild(b);
    }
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
      <div class="ws-cell clickable" data-wkw="ARMOR"><span>ARM</span><b style="color:${state.hero.statuses.SUNDER ? "var(--crimson)" : "var(--c-sunder)"}">${st.armor}</b></div>
      <div class="ws-cell clickable" data-wkw="MR"><span>MR</span><b style="color:${state.hero.statuses.HEX ? "var(--c-hex)" : "var(--c-magic)"}">${st.mr}</b></div>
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
  if (state.hero.focusTurns > 0) {
    count++;
    const b = document.createElement("button");
    b.className = "ws-pill"; b.style.color = "var(--gold-bright)"; b.style.borderColor = "var(--gold-bright)";
    b.innerHTML = `FOCUS <span class="ws-sub">+25% CRIT · ${state.hero.focusTurns}t</span>`;
    list.appendChild(b);
  }
  Object.entries(state.hero.statuses).forEach(([k, v]) => {
    if (!v) return;
    count++;
    const entry = CODEX[k];
    const b = document.createElement("button");
    b.className = "ws-pill"; b.style.color = entry?.color || "var(--crimson)"; b.style.borderColor = entry?.color || "var(--crimson)";
    b.innerHTML = `${k} <span class="ws-sub">${v}t</span>`;
    b.onclick = (ev) => { ev.stopPropagation(); openCodex(k, { unit: { name: state.hero.name, armor: st.armor, mr: st.mr }, effArmor: st.armor, effMr: st.mr }); };
    list.appendChild(b);
  });
  if (!count) list.innerHTML = `<span class="ws-empty">No active buffs or debuffs</span>`;
}

function syncDock() {
  updateTopHud();
  if (state.mode !== "COMBAT") return;

  const maxAe = getMaxAether();
  const ab = document.getElementById("aetherBar");
  ab.innerHTML = "";
  for (let i = 0; i < maxAe; i++) {
    const pip = document.createElement("div");
    pip.className = `a-pip ${i < state.aether ? "on" : ""}`;
    ab.appendChild(pip);
  }
  const txt = document.createElement("span");
  txt.className = "a-txt";
  txt.textContent = `${state.aether}/${maxAe}`;
  const gain = document.createElement("span");
  gain.className = "a-gain";
  gain.textContent = `(+${getAetherPerTurn()}/t)`;
  ab.append(txt, gain);
  document.getElementById("turnTag").textContent = `TURN ${state.turn}`;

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

  const lo = state.hero.loadout;
  const vb = document.getElementById("vesselBadge");
  vb.innerHTML = `
    <div class="vb-crest" style="border-color:${lo.cloak.accentColor}">${ICONS[lo.mask.icon] || ICONS.mask}</div>
    <div class="vb-name">${state.hero.name}</div>
  `;
  vb.onclick = () => inspectUnit("hero", 0);
  vb.onmouseenter = () => showTip(`Passive: ${lo.mask.passive.name}`, lo.mask.name.toUpperCase(), "var(--gold)", lo.mask.passive.desc);
  vb.onmouseleave = scheduleHideTip;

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
    else if (lo.mask.passive.id === "dual_harmony" && state.lastAtkDmgType && sk.dmgType !== state.lastAtkDmgType && (sk.dmgType === "PHYS" || sk.dmgType === "MAGIC")) syn = "HARMONY";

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
let trackedOverlays = [];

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
  if (state.hero.focusTurns > 0) {
    const c = document.createElement("button");
    c.className = "stat-chip"; c.style.color = "var(--gold-bright)"; c.textContent = `+25% CRIT`;
    hChips.appendChild(c);
  }
  Object.entries(state.hero.statuses).forEach(([k, v]) => {
    if (!v) return;
    const entry = CODEX[k];
    const c = document.createElement("button");
    c.className = "stat-chip"; c.style.color = entry?.color || "var(--crimson)"; c.textContent = `${k} ${v}t`;
    c.onclick = (ev) => { ev.stopPropagation(); openCodex(k, { unit: { name: state.hero.name, armor: hst.armor, mr: hst.mr }, effArmor: hst.armor, effMr: hst.mr }); };
    hChips.appendChild(c);
  });
  platesLayer.appendChild(hPlate);
  trackedOverlays.push({ el: hPlate, getWorldPos: () => vesselRig.root.position.clone(), offsetY: 16 });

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
      trackedOverlays.push({ el: ind, getWorldPos: () => rig.getHeadWorldPos(), offsetY: -40, minTop: 112 });
    }

    const intentEl = document.createElement("button");
    intentEl.className = `intent-badge${isAimingEnemies ? " dimmed" : ""}`;
    const isWard = e.intent.type === "ward" || e.intent.type === "wardAll" || e.intent.type === "wardSelf";
    const ic = e.broken ? "var(--c-poise)" : e.intent.dmgType === "MAGIC" ? "var(--c-magic)" : isWard ? "var(--c-shield)" : "var(--crimson)";
    intentEl.style.borderColor = ic;
    intentEl.style.color = ic;
    intentEl.textContent = e.broken ? "POISE BROKEN · STUNNED" : formatEnemyIntent(e, e.intent);
    intentEl.onclick = (ev) => {
      ev.stopPropagation();
      if (isAimingEnemies) { executeSkill(armed.idx, i); return; }
      if (e.broken) openCodex("POISE", { unit: e });
      else if (isWard) openCodex("SHIELD", { unit: e });
      else openCodex(e.intent.dmgType === "MAGIC" ? "MAGIC" : "PHYSICAL");
    };
    platesLayer.appendChild(intentEl);
    trackedOverlays.push({ el: intentEl, getWorldPos: () => rig.getHeadWorldPos(), offsetY: -10, minTop: 98 });

    const plate = document.createElement("div");
    plate.className = "unit-plate";
    const hpPct = Math.max(0, (e.hp / e.maxHp) * 100);
    plate.innerHTML = `
      <div class="up-hp-wrap ${e.isBoss ? "boss-bar" : ""} ${e.ward > 0 ? "warded" : ""}">
        <div class="up-hp-fill" style="width:${hpPct}%;background:${e.isBoss ? "linear-gradient(90deg, #cf5b61, #e5b85c)" : "var(--crimson)"}"></div>
      </div>
      <div class="up-hp-num">${e.isBoss ? "👑 " : ""}${Math.ceil(e.hp)}/${e.maxHp}${e.ward > 0 ? ` <span style="color:var(--c-shield)">+${Math.ceil(e.ward)}</span>` : ""}</div>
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
function triggerGildedDominance() {
  if (state.hero.loadout.mask?.passive?.id !== "gilded_dominance" || state.passiveUsedThisTurn) return;
  state.passiveUsedThisTurn = true;
  state.aether = Math.min(getMaxAether(), state.aether + 1);
  const st = getHeroStats();
  const heal = Math.round(st.maxHp * 0.08);
  state.hero.hp = Math.min(st.maxHp, state.hero.hp + heal);
  spawnFloat(vesselRig.getHeadWorldPos(), `+1 AETHER / +${heal}`, "#f5d896", "SOVEREIGN VISAGE");
}

function checkBossPhase2(e, eIdx) {
  if (!e.isBoss || e.phase2 || e.hp <= 0 || e.hp > e.maxHp * 0.5) return;
  e.phase2 = true;
  e.atk = Math.round(e.atk * 1.2);
  const p2Ward = Math.round(e.maxHp * 0.15);
  e.ward += p2Ward;
  delete e.statuses.SUNDER;
  delete e.statuses.HEX;
  delete e.statuses.MARK;
  const rig = enemyRigs[eIdx];
  rig.setPhase2(true);
  rig.syncStatusVisuals(e);
  SFX.poiseBreak();
  vfx.addShake(0.42);
  vfx.addCameraPunch(rig.getCenterWorldPos(), 0.36);
  vfx.spawnRing(rig.root.position, "#ff9e52", 3.8, 0.6);
  vfx.spawnBurst(rig.getCenterWorldPos(), "#fae09e", 26, 6.0, 4.5);
  spawnFloat(rig.getHeadWorldPos().add(new THREE.Vector3(0, 0.5, 0)), "PHASE II · SHATTERED CROWN", "#ff9e52", `+${p2Ward} 🛡 · +20% ATK`, true);
  setToast("THE PALE SOVEREIGN enters PHASE II: SHATTERED CROWN (+20% ATK & Sovereign Shield)!");
}

function applyDamageToEnemy(e, eIdx, raw, dmgType, opts = {}) {
  if (e.hp <= 0) return 0;
  const st = getHeroStats();
  const def = getEnemyDef(e);
  const rig = enemyRigs[eIdx];
  const center = rig.getCenterWorldPos();

  let dmg = raw;
  if (!opts.noCrit && hasRelic("aether_per_turn_3")) dmg *= 1.20;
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

  // Relic bonus TRUE DMG triggers (Gilded Executioner on Crit & Heart of the Kiln on every direct hit)
  let bonusTrue = 0;
  if (!opts.noCrit && isCrit && hasRelic("crit_true_30")) bonusTrue += Math.round(dmg * 0.30);
  if (!opts.noCrit && dmgType !== "TRUE" && hasRelic("true_convert_25")) bonusTrue += Math.round(dmg * 0.25);

  let hpDmg = dmg;
  if (e.ward > 0 && dmgType !== "TRUE") {
    const abs = Math.min(e.ward, hpDmg);
    e.ward -= abs;
    hpDmg -= abs;
  }
  e.hp = Math.max(0, e.hp - hpDmg - bonusTrue);

  // Siphoning Seal Lifesteal
  if (!opts.noCrit && hasRelic("lifesteal_18") && (hpDmg + bonusTrue) > 0) {
    const ls = Math.max(1, Math.round((hpDmg + bonusTrue) * 0.18));
    state.hero.hp = Math.min(st.maxHp, state.hero.hp + ls);
  }
  if (isCrit) triggerGildedDominance();

  const col = opts.color || (dmgType === "TRUE" ? "#f5eedb" : dmgType === "MAGIC" ? "#7ccfe0" : "#d47163");
  rig.playAnim("hit", 0.28);

  if (dmgType === "TRUE") {
    SFX.trueDmg();
    vfx.addShake(0.24);
    vfx.spawnRing(rig.root.position, "#f5eedb", 2.4, 0.36);
    vfx.spawnBurst(center, "#f5d896", 16, 5.2, 3.6);
  } else if (dmgType === "MAGIC") {
    if (opts.isLightning) SFX.lightning(); else SFX.magic(opts.heavy);
    vfx.addShake(opts.heavy || isCrit ? 0.2 : 0.1);
    vfx.spawnRing(rig.root.position, col, opts.heavy ? 2.4 : 1.7, 0.34);
    vfx.spawnBurst(center, col, opts.heavy ? 16 : 10, 4.4, 3.2);
  } else {
    SFX.phys(opts.heavy);
    vfx.addShake(opts.heavy || isCrit ? 0.22 : 0.11);
    vfx.spawnSlash(center, col, opts.heavy ? 1.55 : 1.15);
    vfx.spawnBurst(center, col, opts.heavy ? 15 : 10, 4.2, 2.8);
  }

  if (opts.heavy || isCrit || dmgType === "TRUE") vfx.addCameraPunch(center, 0.22);

  const totalShown = dmg + bonusTrue;
  const sub = opts.sub || (dmgType === "TRUE" ? "◆ TRUE DMG" : isCrit ? `${dmgType} CRIT${bonusTrue ? " +◆" : ""}` : bonusTrue ? `${dmgType} +◆` : dmgType);
  spawnFloat(rig.getHeadWorldPos(), `-${totalShown}`, col, sub, opts.big || isCrit || dmgType === "TRUE");

  checkBossPhase2(e, eIdx);

  if (e.hp <= 0 && !e.harvested) {
    e.harvested = true;
    state.enemiesSlain++;
    addShards(e.shards);
    rig.kill();
    vfx.spawnRing(rig.root.position, "#e8be6a", 2.8, 0.5);
    vfx.spawnBurst(center, "#f2d68d", 20, 5.5, 4.2);
    spawnFloat(rig.getHeadWorldPos().add(new THREE.Vector3(0, 0.45, 0)), `+${e.shards} ◆`, "#f5d896", "SALTGLASS", true);
  }
  rig.syncStatusVisuals(e);
  syncUnitPlates();
  return totalShown;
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
    vfx.spawnBurst(rig.getCenterWorldPos(), "#f2d68d", 20, 5.4, 3.8);
    spawnFloat(rig.getHeadWorldPos().add(new THREE.Vector3(0, 0.35, 0)), "POISE BREAK", "#f5d896", "STUNNED", true);
    if (state.hero.loadout.mask?.passive?.id === "iron_grit") {
      state.hero.grit = Math.min(4, state.hero.grit + 1);
    }
    triggerGildedDominance();
    if (hasRelic("poise_blast_95") && e.hp > 0) {
      const st = getHeroStats();
      applyDamageToEnemy(e, eIdx, Math.max(st.atk, st.mag) * 0.95, "TRUE", { sub: "POISE BELL", noCrit: true, big: true });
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

  // Echoing Prism Relic: refund +1 Aether on first 2+ Aether skill each combat
  if (sk.cost >= 2 && hasRelic("heavy_refund_1") && !state.prismUsedThisCombat) {
    state.prismUsedThisCombat = true;
    state.aether = Math.min(getMaxAether(), state.aether + 1);
    spawnFloat(vesselRig.getHeadWorldPos(), "+1 AETHER", "#b88fe0", "ECHOING PRISM");
  }

  const st = getHeroStats();
  const isHarmony = state.hero.loadout.mask?.passive?.id === "dual_harmony"
    && state.lastAtkDmgType && sk.dmgType !== state.lastAtkDmgType
    && (sk.dmgType === "PHYS" || sk.dmgType === "MAGIC");
  if (sk.dmgType === "PHYS" || sk.dmgType === "MAGIC") state.lastAtkDmgType = sk.dmgType;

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
    const hits = sk.hits || 5;
    const isPhysRand = sk.dmgType === "PHYS";
    vesselRig.playAnim(isPhysRand ? "melee" : "cast", 0.95);
    await wait(140);
    for (let hi = 0; hi < hits; hi++) {
      const alive = state.enemies.map((e, i) => ({ e, i })).filter(x => x.e.hp > 0);
      if (!alive.length) break;
      const { e, i } = pickRand(alive);
      const rig = enemyRigs[i];
      if (!isPhysRand) {
        vfx.spawnLightning(vesselRig.getWeaponTipWorldPos(), rig.getCenterWorldPos(), "#84e4f7", 8, 0.26);
      } else {
        vesselRig.playAnim("melee", 0.30, rig.root.position, hi);
      }
      applyDamageToEnemy(e, i, getScaleVal(st, sk.scale) * sk.mult * (isHarmony ? 1.25 : 1), sk.dmgType, {
        isLightning: !isPhysRand,
        color: isPhysRand ? "#69bd8e" : "#84e4f7",
        sub: `${isPhysRand ? "STRIKE" : "BOLT"} ${hi + 1}/${hits}`
      });
      if (e.statuses.MARK) delete e.statuses.MARK;
      if (e.hp > 0 && sk.applyPerHit) {
        sk.applyPerHit.forEach(s => addEnemyStatus(e, s));
        rig.syncStatusVisuals(e);
      }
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
    if (sk.selfHealRatio) {
      const healVal = Math.round(st.maxHp * sk.selfHealRatio);
      state.hero.hp = Math.min(st.maxHp, state.hero.hp + healVal);
      spawnFloat(vesselRig.getHeadWorldPos(), `+${healVal} HP`, "#82c9a2", "MEND");
    }
    if (sk.grantFocus) {
      state.hero.focusTurns = sk.grantFocus;
      spawnFloat(vesselRig.getHeadWorldPos(), "+25% CRIT", "#f5d896", "FOCUS");
    }
    if (sk.nextTurnAether) {
      state.nextTurnAetherBonus += sk.nextTurnAether;
    }
    if (sk.gainGrit) state.hero.grit = Math.min(4, state.hero.grit + sk.gainGrit);

    let gritTrigger = false;
    if (state.hero.grit >= 4 && sk.mult > 0) { gritTrigger = true; state.hero.grit = 0; }

    for (const { e, i } of targets) {
      const rig = enemyRigs[i];
      const raw = getScaleVal(st, sk.scale) * sk.mult * (isHarmony ? 1.25 : 1);
      const hits = sk.hits || 1;
      const wasEchoTarget = !!(e.statuses.HEX || e.statuses.FROST);

      if (sk.dmgType === "PHYS" || sk.id === "iron_verdict" || sk.id === "gilded_bastion") {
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
          applyDamageToEnemy(e, i, st.armor * sk.armorTrueRatio, "TRUE", { heavy: true, big: true, sub: "◆ 95% ARMOR" });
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

      if (sk.chainMult) {
        const others = state.enemies.map((en, idx) => ({ en, idx })).filter(x => x.idx !== i && x.en.hp > 0);
        if (others.length) {
          await wait(135);
          const pick = pickRand(others);
          vfx.spawnLightning(rig.getCenterWorldPos(), enemyRigs[pick.idx].getCenterWorldPos(), "#86def2", 7, 0.26);
          applyDamageToEnemy(pick.en, pick.idx, st.mag * sk.chainMult, "MAGIC", { isLightning: true, color: "#86def2", sub: "⚡ CHAIN" });
        }
      }

      if (sk.shattersFrost && e.statuses.FROST && e.hp > 0) {
        delete e.statuses.FROST;
        await wait(145);
        SFX.shatter();
        vfx.spawnBurst(rig.getCenterWorldPos(), "#88d6e8", 20, 5.8, 4.0);
        applyDamageToEnemy(e, i, st.atk * 1.2, "TRUE", { heavy: true, big: true, sub: "◆ SHATTER" });
      }

      if (gritTrigger && e.hp > 0) {
        await wait(130);
        applyDamageToEnemy(e, i, raw * hits * 0.35, "TRUE", { big: true, sub: "◆ IRON GRIT" });
      }

      if (isHarmony && e.hp > 0) {
        await wait(120);
        vfx.spawnBeam(vesselRig.getHeadWorldPos(), rig.getCenterWorldPos(), "#f5d896", 0.24);
        applyDamageToEnemy(e, i, Math.max(st.atk, st.mag) * 0.35, "TRUE", { sub: "DUAL HARMONY", noCrit: true });
      }

      if (state.hero.loadout.mask?.passive?.id === "runic_echo" && wasEchoTarget && !state.passiveUsedThisTurn && e.hp > 0) {
        state.passiveUsedThisTurn = true;
        state.aether = Math.min(getMaxAether(), state.aether + 1);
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
    await handleCombatVictory();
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
  const dotMult = hasRelic("dot_35") ? 1.35 : 1.0;

  // DoT Ticks
  for (let i = 0; i < state.enemies.length; i++) {
    const e = state.enemies[i];
    if (e.hp <= 0) continue;
    if (e.statuses.POISON) {
      SFX.poison();
      applyDamageToEnemy(e, i, hst.atk * 0.25 * e.statuses.POISON * dotMult, "TRUE", { sub: "POISON", color: "#69bd8e", noCrit: true });
      await wait(210);
    }
    if (e.hp > 0 && e.statuses.BLEED) {
      applyDamageToEnemy(e, i, hst.atk * 0.35 * e.statuses.BLEED * dotMult, "PHYS", { sub: "BLEED", color: "#cf5e63", noCrit: true });
      await wait(210);
    }
    if (e.hp > 0 && e.statuses.BURN) {
      applyDamageToEnemy(e, i, hst.mag * 0.35 * e.statuses.BURN * dotMult, "MAGIC", { sub: "BURN", color: "#e3874f", noCrit: true });
      await wait(210);
    }
    if (e.statuses.SUNDER) { e.statuses.SUNDER--; if (e.statuses.SUNDER <= 0) delete e.statuses.SUNDER; }
    if (e.statuses.HEX) { e.statuses.HEX--; if (e.statuses.HEX <= 0) delete e.statuses.HEX; }
    enemyRigs[i].syncStatusVisuals(e);
  }
  syncUnitPlates();

  if (state.enemies.every(e => e.hp <= 0)) {
    await handleCombatVictory();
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
      await wait(300);
    } else {
      const it = e.intent;
      const val = getEnemyIntentVal(e, it);
      setToast(`${e.name}: ${formatEnemyIntent(e, it)}`);

      if (it.type === "ward" || it.type === "wardAll" || it.type === "wardSelf") {
        SFX.buff();
        rig.playAnim("attack", 0.45, rig.root.position);
        const recipients = it.type === "wardSelf"
          ? [{ al: e, ai: i }]
          : state.enemies.map((al, ai) => ({ al, ai })).filter(x => x.al.hp > 0);
        recipients.forEach(({ al, ai }) => {
          al.ward += val;
          enemyRigs[ai].syncStatusVisuals(al);
          vfx.spawnRing(enemyRigs[ai].root.position, "#84b4d1", 1.9, 0.38);
          spawnFloat(enemyRigs[ai].getHeadWorldPos(), `+${val} 🛡`, "#84b4d1", "SHIELD");
        });
      } else {
        const hits = it.hits || 1;
        for (let hi = 0; hi < hits; hi++) {
          if (state.hero.hp <= 0 || e.hp <= 0) break;
          rig.playAnim("attack", 0.50, vesselRig.root.position);
          await wait(200);
          const curHst = getHeroStats();
          let dmg = val;
          if (it.dmgType === "PHYS") dmg = mitigate(dmg, curHst.armor);
          else if (it.dmgType === "MAGIC") dmg = mitigate(dmg, curHst.mr);
          dmg = Math.max(2, Math.round(dmg));

          const wasShielded = state.hero.ward > 0;
          if (state.hero.ward > 0 && it.dmgType !== "TRUE") {
            const abs = Math.min(state.hero.ward, dmg);
            state.hero.ward -= abs;
            dmg -= abs;
          }
          state.hero.hp = Math.max(0, state.hero.hp - dmg);
          vesselRig.setShieldVisible(state.hero.ward > 0);
          vesselRig.playAnim("hit", 0.30);

          const col = it.dmgType === "MAGIC" ? "#7ccfe0" : "#cf5b61";
          if (it.dmgType === "MAGIC") {
            SFX.magic(true);
            vfx.spawnBeam(rig.getCenterWorldPos(), vesselRig.getCenterWorldPos(), col, 0.25);
          } else {
            SFX.enemyHit();
            vfx.spawnSlash(vesselRig.getCenterWorldPos(), col, 1.3);
          }
          vfx.addShake(0.22);
          vfx.spawnBurst(vesselRig.getCenterWorldPos(), col, 10, 3.8, 2.5);
          spawnFloat(vesselRig.getHeadWorldPos(), dmg > 0 ? `-${dmg}` : "SHIELDED", dmg > 0 ? col : "#84b4d1", hits > 1 ? `HIT ${hi + 1}/${hits}` : it.dmgType, dmg > 0);

          if (wasShielded && hasRelic("thorns_45") && e.hp > 0) {
            applyDamageToEnemy(e, i, curHst.armor * 0.45, "TRUE", { sub: "MIRROR THORNS", noCrit: true });
          }
          if (state.hero.hp > 0 && state.hero.loadout.mask?.passive?.id === "iron_grit") {
            state.hero.grit = Math.min(4, state.hero.grit + 1);
          }
          if (hi < hits - 1) await wait(160);
        }

        if (state.hero.hp > 0 && it.applyHero) {
          state.hero.statuses[it.applyHero] = 2;
          spawnFloat(vesselRig.getHeadWorldPos().add(new THREE.Vector3(0, 0.35, 0)), it.applyHero, CODEX[it.applyHero]?.color || "#d49c56", "2 TURNS");
        }
      }

      e.intentIdx = (e.intentIdx + 1) % e.intents.length;
      e.intent = e.intents[e.intentIdx];
      syncDock();
      syncUnitPlates();
      await wait(400);
    }

    if (state.hero.hp <= 0) {
      openEndModal(false);
      return;
    }
    if (state.enemies.every(en => en.hp <= 0)) {
      await handleCombatVictory();
      return;
    }
  }

  // Start Next Player Turn
  state.turn += 1;
  const gainAe = getAetherPerTurn() + state.nextTurnAetherBonus;
  state.nextTurnAetherBonus = 0;
  state.aether = Math.min(getMaxAether(), state.aether + gainAe);
  state.basicUsed = false;
  state.passiveUsedThisTurn = false;
  if (state.hero.sanctuaryTurns > 0) state.hero.sanctuaryTurns--;
  if (state.hero.focusTurns > 0) state.hero.focusTurns--;
  Object.keys(state.hero.statuses).forEach(k => {
    state.hero.statuses[k]--;
    if (state.hero.statuses[k] <= 0) delete state.hero.statuses[k];
  });
  if (hasRelic("turn_ward_12")) {
    const bw = Math.round(getHeroStats().maxHp * 0.12);
    state.hero.ward += bw;
    vesselRig.setShieldVisible(true);
    spawnFloat(vesselRig.getHeadWorldPos(), `+${bw} 🛡`, "#84b4d1", "BASTION CORE");
  }
  state.busy = false;
  setToast(`Turn ${state.turn} — +${gainAe} Aether (${state.aether}/${getMaxAether()}) & Free Basic refreshed.`);
  syncDock();
  syncUnitPlates();
}

// ===== VICTORY, ASPECT & RELIC SPOILS DRAFT, END MODAL =====
async function handleCombatVictory() {
  SFX.win();
  const node = state.activeNode;
  if (node?.bonusShards) addShards(node.bonusShards);

  // Natural post-battle recovery (15% Max HP, +18% extra with Censer Bead!)
  const st = getHeroStats();
  const recPct = 0.15 + (hasRelic("post_heal_18") ? 0.18 : 0);
  state.hero.hp = Math.min(st.maxHp, state.hero.hp + Math.round(st.maxHp * recPct));
  await wait(750);

  if (node?.rewardType === "victory") {
    saveRunStats({ wins: loadRunStats().wins + 1, bestFloor: 6 });
    openEndModal(true);
    return;
  }

  openSpoilsModal(node?.rewardType || "aspect");
}

function openSpoilsModal(rewardType) {
  state.mode = "SPOILS";
  state.busy = false;
  closeAllModals();
  updateTopHud();
  document.getElementById("unitPlatesLayer").innerHTML = "";

  const advanceAfterSpoils = () => {
    state.clearedNodes[state.currentFloorIdx] = state.activeNode.id;
    state.currentFloorIdx++;
    openSpireMap();
  };

  const grid = document.getElementById("spoilsGrid");
  grid.innerHTML = "";
  const statLbl = { maxHp: "HP", atk: "ATK", mag: "MAG", armor: "ARM", mr: "MR", crit: "CRIT" };

  if (rewardType === "relic_rare" || rewardType === "relic_epic") {
    document.getElementById("spoilsKicker").textContent = "ELITE VICTORY · GUILD TREASURY";
    document.getElementById("spoilsTitle").textContent = "CLAIM A FREE RELIC SPOIL";
    document.getElementById("spoilsSub").textContent = "Choose one Relic recovered from the fallen Elite before continuing your climb.";

    const owned = new Set(state.relics.map(r => r.id));
    const preferredRarities = rewardType === "relic_epic" ? ["unique", "epic", "rare"] : ["epic", "rare", "common"];
    let pool = RELICS.filter(r => !owned.has(r.id) && preferredRarities.includes(r.rarity));
    if (pool.length < 3) pool = RELICS.filter(r => !owned.has(r.id));
    const picks = shuffle(pool).slice(0, 3);
    const rCol = { common: "var(--r-common)", rare: "var(--r-rare)", epic: "var(--r-epic)", unique: "var(--r-unique)" };

    picks.forEach(r => {
      const card = document.createElement("button");
      card.className = "spoil-card";
      card.style.borderTopColor = rCol[r.rarity];
      card.innerHTML = `
        <div class="sp-slot" style="color:${rCol[r.rarity]}">${r.rarity.toUpperCase()} RELIC</div>
        <div class="sp-name">${r.name}</div>
        <div class="sp-skill">${formatRichText(r.desc)}</div>
        <div class="sp-cta">EQUIP RELIC &amp; CONTINUE ▶</div>
      `;
      card.onclick = () => {
        const oldMax = getHeroStats().maxHp;
        state.relics.push(r);
        const newMax = getHeroStats().maxHp;
        if (newMax > oldMax) state.hero.hp += (newMax - oldMax);
        SFX.forge();
        advanceAfterSpoils();
      };
      grid.appendChild(card);
    });
  } else {
    document.getElementById("spoilsKicker").textContent = "VICTORY · KINTSUGI SPOILS";
    document.getElementById("spoilsTitle").textContent = "FORGE AN ASPECT ONTO YOUR 3D VESSEL";
    document.getElementById("spoilsSub").textContent = "Choose one Aspect to permanently bolt onto your 3D hero and unlock or upgrade its Aether skill.";

    const lo = state.hero.loadout;
    const pool = [];
    if (!lo.armor) pool.push(...ARMORS.map(a => ({ slot: "armor", label: "ARMOR · HEAVY / AoE (2 AETHER)", item: a })));
    if (!lo.gauntlets) pool.push(...GAUNTLETS.map(g => ({ slot: "gauntlets", label: "GAUNTLETS · FINISHER (3 AETHER)", item: g })));
    if (pool.length < 3) {
      pool.push(...ARMORS.filter(a => a.id !== lo.armor?.id).map(a => ({ slot: "armor", label: "SWAP ARMOR (2 AETHER)", item: a })));
      pool.push(...GAUNTLETS.filter(g => g.id !== lo.gauntlets?.id).map(g => ({ slot: "gauntlets", label: "SWAP GAUNTLETS (3 AETHER)", item: g })));
    }
    const picks = shuffle(pool).slice(0, lo.armor && lo.gauntlets ? 2 : 3);
    picks.forEach(({ slot, label, item }) => {
      const card = document.createElement("button");
      card.className = "spoil-card";
      const tags = Object.entries(item.stats).map(([k, v]) => `<span class="sp-stat">+${k === "crit" ? Math.round(v * 100) + "%" : v} ${statLbl[k]}</span>`).join("");
      card.innerHTML = `
        <div class="sp-slot">${label}</div>
        <div class="sp-name">${item.name}</div>
        <div class="sp-stats">${tags}</div>
        <div class="sp-skill"><b style="color:var(--porcelain)">${item.skill.name}:</b> ${formatRichText(item.skill.desc)}</div>
        <div class="sp-cta">FORGE ONTO 3D VESSEL ▶</div>
      `;
      card.onclick = () => {
        const oldMax = getHeroStats().maxHp;
        state.hero.loadout[slot] = item;
        const newMax = getHeroStats().maxHp;
        state.hero.hp = Math.min(newMax, state.hero.hp + Math.max(0, newMax - oldMax));
        rebuildHeroRig(true);
        advanceAfterSpoils();
      };
      grid.appendChild(card);
    });

    // If both Armor & Gauntlets are already filled, also offer a Saltglass + Temper option!
    if (lo.armor && lo.gauntlets) {
      const bonus = document.createElement("button");
      bonus.className = "spoil-card";
      bonus.innerHTML = `
        <div class="sp-slot">KEEP LOADOUT · TEMPER</div>
        <div class="sp-name">Gilded Spoils Cache</div>
        <div class="sp-stats"><span class="sp-stat">+70 ◆</span><span class="sp-stat">+3 ATK/MAG</span></div>
        <div class="sp-skill">Keep your current 3D Armor &amp; Gauntlets, pocket +70 Saltglass ◆, and temper +3 ATK &amp; +3 MAG.</div>
        <div class="sp-cta">CLAIM CACHE ▶</div>
      `;
      bonus.onclick = () => {
        addShards(70);
        state.hero.temper.atk += 3;
        state.hero.temper.mag += 3;
        SFX.forge();
        advanceAfterSpoils();
      };
      grid.appendChild(bonus);
    }
  }

  document.getElementById("spoilsOverlay").classList.add("open");
}

function openEndModal(won) {
  state.mode = "END";
  state.busy = false;
  closeAllModals();
  updateTopHud();
  document.getElementById("unitPlatesLayer").innerHTML = "";
  document.getElementById("endKicker").textContent = won ? "THE PALE SUMMIT CONQUERED" : `VESSEL SHATTERED · FLOOR ${state.currentFloorIdx + 1}`;
  document.getElementById("endTitle").textContent = won ? `${state.hero.name.toUpperCase()} CLAIMS THE CROWN` : "FALLEN ON THE SPIRE";
  document.getElementById("endSub").innerHTML = formatRichText(
    won
      ? `You toppled The Pale Sovereign wielding ${state.hero.loadout.weapon.name} and ${state.hero.loadout.mask.name}!`
      : `Tip: Visit the Salt-Ledger Exchange to forge missing Armor/Gauntlets, use Utility skills early for SHIELD, FROST, or SUNDER, and break enemy POISE.`
  );
  document.getElementById("endSummaryGrid").innerHTML = `
    <div class="es-box"><div class="es-lbl">FLOOR REACHED</div><div class="es-val">${state.currentFloorIdx + 1} / 6</div></div>
    <div class="es-box"><div class="es-lbl">SALTGLASS</div><div class="es-val">◆ ${state.totalShardsEarned}</div></div>
    <div class="es-box"><div class="es-lbl">RELICS / FOES</div><div class="es-val">${state.relics.length} · ${state.enemiesSlain}</div></div>
  `;
  document.getElementById("endOverlay").classList.add("open");
}

// ===== FAST SINGLE-BOX 3D RAYCASTING =====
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

// ===== MAIN 60FPS THREE.JS RENDER LOOP + ADAPTIVE QUALITY =====
const clock = new THREE.Clock();
const perfPillEl = document.getElementById("perfPill");
let perfFrames = 0;
let perfAccumMs = 0;
let perfLastTick = performance.now();
let lowPerfStrikes = 0;
let manualQualityOverride = false;
window.__palePerf = { fps: 60, avgFrameMs: 16.6, scale: renderScale, quality: qualityTier, gpu: gpuName, calls: 0 };

const updatePerfPill = (fps, avgMs, calls) => {
  if (!perfPillEl) return;
  perfPillEl.textContent = `${fps} FPS · ${qualityTier}${isSoftwareGpu ? " SW" : ""}`;
  perfPillEl.title = `${fps} FPS (${avgMs}ms/frame) · ${calls} draw calls · ${qualityTier} · ${gpuName}\nClick to cycle quality: HIGH (Shadows) / MED / LOW`;
  perfPillEl.style.borderColor = fps >= 45 ? "var(--line-gold)" : fps >= 28 ? "var(--c-burn)" : "var(--crimson)";
};

if (perfPillEl) {
  perfPillEl.onclick = () => {
    manualQualityOverride = true;
    qualityTier = qualityTier === "HIGH" ? "MED" : qualityTier === "MED" ? "LOW" : "HIGH";
    applyGraphicsQuality();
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
    window.__palePerf = { fps, avgFrameMs: avgMs, scale: renderScale, quality: qualityTier, gpu: gpuName, calls };
    if (!manualQualityOverride && fps < 30 && qualityTier !== "LOW") {
      lowPerfStrikes++;
      if (lowPerfStrikes >= 2) {
        qualityTier = qualityTier === "HIGH" ? "MED" : "LOW";
        applyGraphicsQuality();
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
  vesselRig.update(dt, elapsed, state.mode === "FORGE" || state.mode === "MAP");
  for (let i = 0; i < enemyRigs.length; i++) enemyRigs[i].update(dt, elapsed);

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
          ringCfgs.push({ x: p.x, z: p.z, color: col, radius: state.enemies[i].isBoss ? 1.55 : 1.1, armed: true, hovered: hov });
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
        const en = state.enemies[state.inspected.idx];
        if (rig && en?.hp > 0) {
          ringCfgs.push({ x: rig.root.position.x, z: rig.root.position.z, color: en.isBoss ? "#fae09e" : "#cf5b61", radius: en.isBoss ? 1.5 : 1.05, armed: false });
        }
      }
    }
    arena.updateFloorRings(ringCfgs, aoePts, aoeCol, elapsed);
    updateTrackedOverlayCoords();
  } else {
    arena.updateFloorRings([]);
  }

  if (useBloom && composer) composer.render();
  else renderer.render(scene, camera);
}

// ===== STATIC BUTTON WIRING =====
document.getElementById("floorIco").innerHTML = ICONS.tower;
document.getElementById("saltIco").innerHTML = ICONS.salt;
document.getElementById("bagIco").innerHTML = ICONS.bag;
document.getElementById("codexBtn").innerHTML = ICONS.codex;
document.getElementById("sfxBtn").innerHTML = ICONS.soundOn;
document.getElementById("forgeResetBtn").innerHTML = ICONS.restart;
document.getElementById("diceIco").innerHTML = ICONS.dice;
document.getElementById("anvilIco").innerHTML = ICONS.anvil;
document.getElementById("endBtn").innerHTML = `${ICONS.endTurn}<span>END</span>`;

document.getElementById("modeFateBtn").onclick = () => { state.forgeTab = "FATE"; SFX.ui(); renderForge(); };
document.getElementById("modeCustomBtn").onclick = () => { state.forgeTab = "CUSTOM"; SFX.ui(); renderForge(); };
document.getElementById("rerollFateBtn").onclick = () => rollFateVessel(true);
document.getElementById("startClimbBtn").onclick = () => { SFX.ui(); beginClimb(); };

document.getElementById("bagBtn").onclick = () => openBagModal();
document.getElementById("bagCloseBtn").onclick = () => document.getElementById("bagOverlay").classList.remove("open");

document.getElementById("shopMendBtn").onclick = () => {
  const st = getHeroStats();
  if (state.shopStock.mendUsed || state.shards < 40 || state.hero.hp >= st.maxHp) return;
  state.shards -= 40;
  state.shopStock.mendUsed = true;
  state.hero.hp = Math.min(st.maxHp, state.hero.hp + Math.round(st.maxHp * 0.45));
  SFX.buff();
  updateTopHud();
  renderShop();
};
document.getElementById("shopRerollBtn").onclick = () => {
  if (state.shards < 35) return;
  state.shards -= 35;
  SFX.ui();
  const wasMended = state.shopStock.mendUsed;
  rollShopStock(state.shopStock.tier);
  state.shopStock.mendUsed = wasMended;
  updateTopHud();
  renderShop();
};
document.getElementById("shopLeaveBtn").onclick = () => leaveShop();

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
document.getElementById("endRematchBtn").onclick = () => { SFX.ui(); beginClimb(); };
document.getElementById("endReforgeBtn").onclick = () => { SFX.ui(); openForge(); };

window.addEventListener("keydown", (ev) => {
  if (ev.key === "Escape") {
    if (document.getElementById("bagOverlay").classList.contains("open")) {
      document.getElementById("bagOverlay").classList.remove("open"); return;
    }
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
  applyGraphicsQuality();
  if (state.mode === "COMBAT") updateTrackedOverlayCoords();
});

// Boot!
openForge();
animate();
