(() => {
  const DATA = window.PALE_DATA;
  const ICONS = window.PALE_ICONS;
  const CODEX = DATA.CODEX;

  // ===== RICH COLOR-CODED KEYWORD FORMATTER =====
  const KW_LIST = Object.keys(CODEX).sort((a, b) => b.length - a.length);
  const KW_REGEX = new RegExp(`\\b(${KW_LIST.map(k => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})\\b`, "g");
  const formatRichText = (text) => text.replace(KW_REGEX, (m) => {
    const entry = CODEX[m];
    if (!entry) return m;
    return `<span class="kw" data-kw="${m}" style="color:${entry.color}">${m}</span>`;
  });

  // ===== ASSETS =====
  const IMAGES = {};
  const ASSET_KEYS = ["bram", "lyra", "sola", "hound", "cantor", "warden", "sovereign", "broker", "arena", "p_bram", "p_lyra", "p_sola"];
  const assetUrl = (k) => (window.INLINE_ASSETS && window.INLINE_ASSETS[k]) || `./assets/sprites/${k}.webp`;
  const loadAssets = () => Promise.all(ASSET_KEYS.map(k => new Promise(res => {
    const img = new Image();
    img.onload = () => { IMAGES[k] = img; res(); };
    img.onerror = () => res();
    img.src = assetUrl(k);
  })));

  const flashCanvas = document.createElement("canvas");
  const flashCtx = flashCanvas.getContext("2d");

  // ===== PROCEDURAL WEB AUDIO =====
  const SFX = (() => {
    let ctx = null, on = true;
    const ensure = () => {
      if (!on) return null;
      if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === "suspended") ctx.resume();
      return ctx;
    };
    const tone = (type, f1, f2, dur, vol = 0.13, delay = 0) => {
      const c = ensure(); if (!c) return;
      const t = c.currentTime + delay;
      const o = c.createOscillator(), g = c.createGain();
      o.type = type; o.frequency.setValueAtTime(f1, t);
      o.frequency.exponentialRampToValueAtTime(Math.max(24, f2), t + dur);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.009);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(c.destination);
      o.start(t); o.stop(t + dur + 0.02);
    };
    const noise = (dur, freq, vol = 0.14, q = 1) => {
      const c = ensure(); if (!c) return;
      const t = c.currentTime;
      const buf = c.createBuffer(1, Math.floor(c.sampleRate * dur), c.sampleRate);
      const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const s = c.createBufferSource(); s.buffer = buf;
      const f = c.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = freq; f.Q.value = q;
      const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(f); f.connect(g); g.connect(c.destination);
      s.start(t); s.stop(t + dur + 0.02);
    };
    return {
      toggle() { on = !on; return on; },
      ui() { tone("triangle", 440, 620, 0.05, 0.06); },
      phys(heavy = false) {
        tone("sine", heavy ? 128 : 185, heavy ? 30 : 60, heavy ? 0.28 : 0.14, heavy ? 0.34 : 0.2);
        tone("sawtooth", heavy ? 170 : 230, 48, heavy ? 0.16 : 0.09, 0.13);
        noise(heavy ? 0.17 : 0.09, heavy ? 680 : 1400, heavy ? 0.23 : 0.14);
      },
      magic(heavy = false) {
        tone("sine", heavy ? 520 : 640, heavy ? 220 : 960, heavy ? 0.26 : 0.16, 0.15);
        tone("triangle", 880, 1380, 0.18, 0.1, 0.02);
        noise(0.14, 2800, 0.13, 1.8);
      },
      trueDmg() {
        tone("triangle", 1280, 1920, 0.22, 0.16);
        tone("sine", 1920, 2560, 0.24, 0.12, 0.03);
        tone("sine", 140, 38, 0.26, 0.26);
        noise(0.12, 4400, 0.16, 2.2);
      },
      shatter() {
        noise(0.28, 4200, 0.26, 1.5);
        tone("triangle", 1900, 520, 0.22, 0.18);
        tone("triangle", 2500, 840, 0.18, 0.15, 0.04);
        tone("sine", 112, 28, 0.34, 0.32);
      },
      poiseBreak() {
        tone("sine", 112, 26, 0.36, 0.34);
        noise(0.24, 3200, 0.24);
        [640, 960, 1280].forEach((f, i) => tone("triangle", f, f * 0.65, 0.16, 0.12, i * 0.035));
      },
      buff() { [440, 554, 659, 880].forEach((f, i) => tone("sine", f, f * 1.02, 0.15, 0.08, i * 0.045)); },
      saltChime(i = 0) { tone("triangle", 940 + i * 100, 1320 + i * 115, 0.13, 0.08); },
      buy() { tone("triangle", 580, 860, 0.11, 0.11); tone("sine", 860, 1140, 0.15, 0.09, 0.07); },
      enemyHit() { tone("sawtooth", 150, 46, 0.2, 0.18); noise(0.13, 820, 0.16); },
      win() { [440, 554, 659, 880].forEach((f, i) => tone("triangle", f, f, 0.22, 0.12, i * 0.08)); }
    };
  })();

  // ===== STATS & MITIGATION =====
  const getHeroStats = (h) => {
    const s = { ...h.base };
    s.armor += (h.bonusArmor || 0);
    s.mr += (h.bonusMr || 0);
    s.atk += (h.bonusAtk || 0);
    s.mag += (h.bonusMag || 0);
    s.maxHp += (h.bonusHp || 0);
    const specials = new Set();
    Object.values(h.gear).forEach(it => {
      if (!it) return;
      if (it.stats.maxHp) s.maxHp += it.stats.maxHp;
      if (it.stats.atk) s.atk += it.stats.atk;
      if (it.stats.mag) s.mag += it.stats.mag;
      if (it.stats.armor) s.armor += it.stats.armor;
      if (it.stats.mr) s.mr += it.stats.mr;
      if (it.stats.crit) s.crit += it.stats.crit;
      if (it.special) specials.add(it.special);
    });
    if (h.grit) {
      s.atk = Math.round(s.atk * (1 + h.grit * 0.10));
      s.armor = Math.round(s.armor * (1 + h.grit * 0.15));
    }
    if (h.sanctuaryTurns > 0) {
      s.armor = Math.round(s.armor * 1.25);
      s.mr = Math.round(s.mr * 1.25);
    }
    if (h.kilnHeartStacks) {
      const m = 1 + h.kilnHeartStacks * 0.12;
      s.atk = Math.round(s.atk * m); s.mag = Math.round(s.mag * m);
    }
    return { ...s, specials };
  };
  const mitigate = (raw, resist) => {
    const eff = Math.max(-25, resist);
    return raw * (eff >= 0 ? 100 / (100 + eff) : 2 - 100 / (100 - eff));
  };
  const getEnemyDef = (e) => ({
    armor: Math.round(e.armor * (e.statuses.SUNDER ? 0.65 : 1)),
    mr: Math.round(e.mr * (e.statuses.HEX ? 0.65 : 1))
  });
  const getEnemyIntentVal = (e, it) => {
    if (it.type === "ward") return Math.round((e.armor + e.mr) * (it.amtRatio || 0.55));
    return Math.round((e.atk || 24) * (it.mult || 1.0));
  };
  const formatEnemyIntent = (e, it) => {
    const val = getEnemyIntentVal(e, it);
    if (it.type === "ward") return `🛡 +${val} ${it.label.replace(/^🛡\s*\+?/, "")}`;
    return it.label.replace(/\d+%/, String(val));
  };

  // ===== STATE =====
  let state = {
    mode: "MAP",
    floor: 1,
    cleared: new Set(),
    node: null,
    shards: 65,
    aether: 5,
    maxAether: 8,
    chain: 1.0,
    heroes: [],
    enemies: [],
    selectedHero: 0,
    inspected: { type: "hero", idx: 0 },
    armedSkill: null,
    hoverTarget: null,
    shopStock: [],
    shopHero: 0,
    rerollCost: 30,
    busy: false,
    eclipseUsed: false
  };

  const getArmedSkill = () => {
    if (!state.armedSkill || state.mode !== "COMBAT" || state.busy) return null;
    const { heroIdx, skillIdx } = state.armedSkill;
    const hero = state.heroes[heroIdx];
    const skill = hero?.skills?.[skillIdx];
    if (!hero || !skill || hero.hp <= 0 || hero.acted || state.aether < skill.cost) return null;
    return { hero, skill, heroIdx, skillIdx };
  };

  const getPreviewEnemy = () => {
    if (state.hoverTarget?.type === "enemy") {
      const e = state.enemies[state.hoverTarget.idx];
      if (e && e.hp > 0) return e;
    }
    if (state.inspected?.type === "enemy") {
      const e = state.enemies[state.inspected.idx];
      if (e && e.hp > 0) return e;
    }
    return state.enemies.find(e => e.hp > 0) || null;
  };

  const makeHero = (tpl) => ({
    ...tpl,
    hp: tpl.base.maxHp, ward: 0, acted: false, grit: 0, sanctuaryTurns: 0, kilnHeartStacks: 0,
    bonusAtk: 0, bonusMag: 0, bonusArmor: 0, bonusMr: 0, bonusHp: 0,
    gear: { weapon: null, armor: null, relic: null },
    statuses: {},
    ox: 0, oy: 0, sx: 1, sy: 1, flash: 0, flashCol: "#fff", shake: 0, phase: Math.random() * 6.28
  });

  // ===== CLEAN %-SCALING STATUS CODEX INSPECTOR =====
  const codexEl = document.getElementById("codexPopover");
  const openCodex = (key, ctx = {}) => {
    const entry = CODEX[key];
    if (!entry) return;
    SFX.ui();
    const bram = state.heroes[0];
    const lyra = state.heroes[1];
    const effArmor = ctx.effArmor ?? (ctx.unit ? getEnemyDef(ctx.unit).armor : 0);
    const effMr = ctx.effMr ?? (ctx.unit ? getEnemyDef(ctx.unit).mr : 0);
    const physTakenPct = Math.round((100 / (100 + effArmor)) * 100);
    const magTakenPct = Math.round((100 / (100 + effMr)) * 100);
    const fullCtx = {
      ...ctx,
      effArmor, effMr,
      physTakenPct, physBlockedPct: 100 - physTakenPct,
      magTakenPct, magBlockedPct: 100 - magTakenPct,
      bramAtk: bram ? getHeroStats(bram).atk : 28,
      lyraMag: lyra ? getHeroStats(lyra).mag : 32,
      grit: bram ? bram.grit : 0
    };
    const titleSub = ctx.unit ? ` on ${ctx.unit.name}` : "";
    const liveStr = entry.liveCalc ? entry.liveCalc(fullCtx) : "";
    const quickKeys = ["PHYSICAL", "MAGIC", "TRUE DMG", "ARMOR", "MR", "BLEED", "BURN", "FROST", "SHATTER", "MELT", "SUNDER", "HEX", "MARK", "POISE", "SHIELD", "GRIT"];

    codexEl.innerHTML = `
      <div class="cx-head">
        <div class="cx-title" style="color:${entry.color}">
          <span>${entry.name}${ctx.stacks && ctx.stacks > 1 ? ` ×${ctx.stacks}` : ""}</span>
          <span style="font-size:10px;color:var(--muted);font-weight:700">${entry.category}${titleSub}</span>
        </div>
        <button class="cx-close" id="cxCloseBtn" title="Close">✕</button>
      </div>
      <div class="cx-desc">${formatRichText(entry.desc)}</div>
      <div class="cx-box">
        <div class="cx-box-lbl">How It Scales</div>
        <div class="cx-live" style="color:var(--c-true);font-weight:700">${formatRichText(entry.scaling)}</div>
      </div>
      ${liveStr ? `<div class="cx-box"><div class="cx-box-lbl">Live Breakdown</div><div class="cx-live">${formatRichText(liveStr)}</div></div>` : ""}
      <div class="cx-quick">
        ${quickKeys.map(k => `<button class="cx-tab" data-kw="${k}" style="color:${CODEX[k].color};${k === key ? `border-color:${CODEX[k].color};background:#2b3340` : ""}">${k}</button>`).join("")}
      </div>
    `;
    codexEl.classList.add("open");
    document.getElementById("cxCloseBtn").onclick = () => codexEl.classList.remove("open");
  };

  // Global click delegation for ANY colored status keyword (.kw) or codex tab (.cx-tab)!
  document.addEventListener("click", (ev) => {
    const kwEl = ev.target.closest("[data-kw]");
    if (kwEl) {
      ev.stopPropagation();
      const key = kwEl.dataset.kw;
      openCodex(key);
      return;
    }
    if (codexEl.classList.contains("open") && !ev.target.closest("#codexPopover") && !ev.target.closest("#codexBtn") && !ev.target.closest(".stat-chip") && !ev.target.closest(".poise-row") && !ev.target.closest(".intent-badge") && !ev.target.closest(".ws-cell") && !ev.target.closest(".ws-pill")) {
      codexEl.classList.remove("open");
    }
  });

  // ===== VFX ENGINE =====
  const fx = {
    hitstop: 0, shake: 0, sx: 0, sy: 0, flash: 0, flashCol: "#fff",
    particles: [], mist: [], rings: [], slashes: [], beams: [], floats: [], shards: []
  };
  const addShake = (m) => { fx.shake = Math.max(fx.shake, m); };
  const addHitstop = (s) => { fx.hitstop = Math.max(fx.hitstop, s); };
  const addFlash = (c, a = 0.2) => { fx.flashCol = c; fx.flash = Math.max(fx.flash, a); };
  const addParts = (x, y, color, n, shape = "circle", spd = 290) => {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = 65 + Math.random() * spd;
      fx.particles.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 48, color,
        size: 3 + Math.random() * 6, shape,
        life: 0, dur: 0.26 + Math.random() * 0.34, rot: Math.random() * 6.28, vrot: (Math.random() - 0.5) * 14
      });
    }
  };
  const addRing = (x, y, color, maxR = 115, w = 6, dur = 0.34) => fx.rings.push({ x, y, color, r: 12, maxR, w, life: 0, dur });
  const addSlash = (x, y, color, r = 72, ang = -0.6, thick = 10) => fx.slashes.push({ x, y, color, r, ang, thick, life: 0, dur: 0.24 });
  const addBeam = (x1, y1, x2, y2, color) => fx.beams.push({ x1, y1, x2, y2, color, life: 0, dur: 0.24 });
  const addFloat = (x, y, text, color = "#ece6d8", size = 24, sub = "") => {
    fx.floats.push({
      x: x + (Math.random() - 0.5) * 24, y: y - 42, vx: (Math.random() - 0.5) * 38, vy: -150,
      text, sub, color, size, scale: size >= 30 ? 1.7 : 1.28, life: 0, dur: 1.05
    });
  };
  const burstSaltShards = (x, y, amount) => {
    const count = Math.min(9, Math.max(5, Math.round(amount / 12)));
    for (let i = 0; i < count; i++) {
      const ang = -Math.PI * 0.85 + Math.random() * Math.PI * 0.7;
      const spd = 135 + Math.random() * 195;
      fx.shards.push({
        x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 90,
        life: 0, delay: 0.34 + i * 0.055, rot: Math.random() * 6.28, idx: i
      });
    }
  };

  for (let i = 0; i < 20; i++) {
    fx.mist.push({ x: Math.random() * 1400, y: Math.random() * 800, vx: 10 + Math.random() * 16, vy: -5 - Math.random() * 10, s: 1.5 + Math.random() * 2.2, a: 0.16 + Math.random() * 0.28 });
  }

  // ===== CANVAS RENDERER =====
  const canvas = document.getElementById("stage");
  const ctx = canvas.getContext("2d");
  let W = 1000, H = 640;
  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = Math.floor(W * dpr); canvas.height = Math.floor(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (state.mode === "COMBAT") syncUnitPlates();
  };
  window.addEventListener("resize", resize);

  const heroPos = (i) => {
    const xs = [0.18, 0.285, 0.39], ys = [0.59, 0.65, 0.60];
    return { x: W * xs[i], y: H * ys[i] };
  };
  const enemyPos = (i, count) => {
    if (count === 1) return { x: W * 0.72, y: H * 0.61 };
    if (count === 2) return { x: W * (i === 0 ? 0.63 : 0.79), y: H * (i === 0 ? 0.62 : 0.58) };
    const xs = [0.60, 0.725, 0.84], ys = [0.59, 0.65, 0.58];
    return { x: W * xs[i], y: H * ys[i] };
  };
  const unitHeight = (u) => Math.min(H * (u.isBoss ? 0.35 : 0.27), W * (u.isBoss ? 0.27 : 0.21), u.isBoss ? 230 : 180);

  const hitTestUnits = (mx, my) => {
    let best = null, bestDist = Infinity;
    state.enemies.forEach((e, idx) => {
      if (e.hp <= 0) return;
      const p = enemyPos(idx, state.enemies.length);
      const dh = unitHeight(e);
      const d = Math.hypot((mx - p.x) * 1.15, my - (p.y - dh * 0.48));
      const rad = Math.max(76, dh * 0.58);
      if (d < rad && d < bestDist) { bestDist = d; best = { type: "enemy", idx }; }
    });
    state.heroes.forEach((h, idx) => {
      if (h.hp <= 0) return;
      const p = heroPos(idx);
      const dh = unitHeight(h);
      const d = Math.hypot((mx - p.x) * 1.15, my - (p.y - dh * 0.48));
      const rad = Math.max(70, dh * 0.55);
      if (d < rad && d < bestDist) { bestDist = d; best = { type: "hero", idx }; }
    });
    return best;
  };

  const inspectUnit = (type, idx) => {
    state.inspected = { type, idx };
    if (type === "hero") {
      state.selectedHero = idx;
      if (state.armedSkill && state.armedSkill.heroIdx !== idx) {
        state.armedSkill = null;
        state.hoverTarget = null;
      }
    }
    SFX.ui();
    syncDock();
    syncUnitPlates();
  };

  const cancelAim = (silent = false) => {
    if (!state.armedSkill) return;
    state.armedSkill = null;
    state.hoverTarget = null;
    if (!silent) SFX.ui();
    setToast("Your Turn — Click a hero or enemy to inspect, or click a skill to aim.");
    syncDock();
    syncUnitPlates();
  };

  const armSkill = (hIdx, sIdx) => {
    if (state.busy || state.mode !== "COMBAT") return;
    const h = state.heroes[hIdx], sk = h?.skills?.[sIdx];
    if (!h || !sk || h.acted || h.hp <= 0 || state.aether < sk.cost) return;
    if (state.armedSkill && state.armedSkill.heroIdx === hIdx && state.armedSkill.skillIdx === sIdx) {
      cancelAim();
      return;
    }
    state.selectedHero = hIdx;
    state.inspected = { type: "hero", idx: hIdx };
    state.armedSkill = { heroIdx: hIdx, skillIdx: sIdx };
    state.hoverTarget = null;
    tipEl.classList.remove("open");
    SFX.ui();
    if (sk.target === "squad") setToast(`Aiming ${sk.name} (ALL ALLIES) — Click any hero to cast, or Esc to cancel.`);
    else if (sk.target === "all") setToast(`Aiming ${sk.name} (ALL ENEMIES) — Click any enemy to unleash, or Esc to cancel.`);
    else if (sk.target === "random") setToast(`Aiming ${sk.name} (RANDOM ×${sk.hits || 1}) — Click any enemy to unleash, or Esc to cancel.`);
    else setToast(`Aiming ${sk.name} — Click a highlighted enemy to strike, or Esc to cancel.`);
    syncDock();
    syncUnitPlates();
  };

  const updateHoverIndicatorDom = () => {
    const armed = getArmedSkill();
    platesLayer.querySelectorAll(".target-ind").forEach(el => {
      if (!armed || !state.hoverTarget) { el.classList.remove("hovered"); return; }
      const t = armed.skill.target;
      if (t === "all" || t === "random") el.classList.toggle("hovered", state.hoverTarget.type === "enemy");
      else if (t === "squad") el.classList.toggle("hovered", state.hoverTarget.type === "hero");
      else el.classList.toggle("hovered", el.dataset.ttype === state.hoverTarget.type && Number(el.dataset.tidx) === state.hoverTarget.idx);
    });
  };

  canvas.addEventListener("mousemove", (ev) => {
    if (state.mode !== "COMBAT" || state.busy) return;
    const armed = getArmedSkill();
    if (!armed) {
      if (state.hoverTarget) { state.hoverTarget = null; }
      return;
    }
    const hit = hitTestUnits(ev.clientX, ev.clientY);
    const valid = hit && (armed.skill.target === "squad" ? hit.type === "hero" : hit.type === "enemy");
    const next = valid ? hit : null;
    const changed = (next?.type !== state.hoverTarget?.type) || (next?.idx !== state.hoverTarget?.idx);
    if (changed) {
      state.hoverTarget = next;
      updateHoverIndicatorDom();
    }
  });

  canvas.addEventListener("contextmenu", (ev) => {
    if (state.mode === "COMBAT" && state.armedSkill) {
      ev.preventDefault();
      cancelAim();
    }
  });

  canvas.addEventListener("click", (ev) => {
    if (state.mode !== "COMBAT" || state.busy) return;
    const hit = hitTestUnits(ev.clientX, ev.clientY);
    const armed = getArmedSkill();
    if (armed) {
      if (armed.skill.target === "squad") {
        if (hit?.type === "hero") { runSkill(armed.heroIdx, armed.skillIdx, hit.idx); return; }
        cancelAim();
        return;
      }
      if (hit?.type === "enemy") {
        runSkill(armed.heroIdx, armed.skillIdx, hit.idx);
        return;
      }
      if (hit?.type === "hero") {
        state.armedSkill = null; state.hoverTarget = null;
        inspectUnit("hero", hit.idx);
        return;
      }
      cancelAim();
      return;
    }
    if (hit) inspectUnit(hit.type, hit.idx);
  });

  const drawTinted = (img, dx, dy, dw, dh, flashAmt, flashCol) => {
    ctx.drawImage(img, dx, dy, dw, dh);
    if (flashAmt > 0.05) {
      const fw = Math.max(1, Math.round(dw)), fh = Math.max(1, Math.round(dh));
      if (flashCanvas.width !== fw || flashCanvas.height !== fh) { flashCanvas.width = fw; flashCanvas.height = fh; }
      flashCtx.clearRect(0, 0, fw, fh);
      flashCtx.globalCompositeOperation = "source-over";
      flashCtx.drawImage(img, 0, 0, fw, fh);
      flashCtx.globalCompositeOperation = "source-in";
      flashCtx.fillStyle = flashCol;
      flashCtx.fillRect(0, 0, fw, fh);
      ctx.save(); ctx.globalAlpha = Math.min(0.85, flashAmt);
      ctx.drawImage(flashCanvas, dx, dy, dw, dh);
      ctx.restore();
    }
  };

  const drawUnit = (u, x, y, isEnemy, isInspected, targetMode, isHovered, time) => {
    if (u.hp <= 0) return;
    const img = IMAGES[u.sprite];
    const dh = unitHeight(u);
    const ratio = img ? img.width / img.height : 0.78;
    const dw = dh * ratio;

    const breath = Math.sin(time * (u.float ? 3.0 : 2.5) + u.phase);
    const hoverY = u.float ? breath * 6 - 10 : 0;
    const sx = u.sx * (1 + breath * 0.016);
    const sy = u.sy * (1 - breath * 0.02);
    const tilt = Math.sin(time * 2.0 + u.phase) * 0.02;
    const drawX = x + u.ox + (u.shake ? (Math.random() - 0.5) * u.shake : 0);
    const drawY = y + u.oy + hoverY;

    ctx.save();
    ctx.fillStyle = "rgba(18, 23, 30, 0.36)";
    ctx.beginPath();
    ctx.ellipse(x + u.ox, y + 6, Math.max(30, dw * 0.38), 11, 0, 0, Math.PI * 2);
    ctx.fill();

    if (targetMode) {
      const pulse = Math.sin(time * 7) * 3.5;
      const rx = Math.max(40, dw * 0.48) + pulse;
      const ry = 15 + pulse * 0.3;
      const col = targetMode === "all" ? "#7cd4e8" : targetMode === "random" ? "#e2bd73" : targetMode === "squad" ? "#82c49e" : "#e06d74";
      ctx.fillStyle = isHovered ? `${col}38` : `${col}1d`;
      ctx.beginPath();
      ctx.ellipse(x + u.ox, y + 6, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = isHovered ? "#fff4dc" : col;
      ctx.lineWidth = isHovered ? 3.2 : 2.4;
      if (targetMode === "random") ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.ellipse(x + u.ox, y + 6, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      if (targetMode === "all") {
        ctx.strokeStyle = col; ctx.globalAlpha = 0.65; ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(x + u.ox, y + 6, rx + 7, ry + 3, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    } else if (isInspected) {
      const col = isEnemy ? "#c95c63" : "#c9a66b";
      ctx.strokeStyle = col; ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(x + u.ox, y + 6, Math.max(36, dw * 0.45) + Math.sin(time * 5) * 2.5, 14, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.translate(drawX, drawY + 8);
    ctx.rotate(tilt);
    ctx.scale(sx, sy);
    if (!isEnemy && u.acted) ctx.globalAlpha = 0.72;
    if (img) drawTinted(img, -dw / 2, -dh, dw, dh, u.flash, u.flashCol);
    ctx.restore();

    if (u.statuses.FROST) {
      ctx.save(); ctx.translate(drawX, drawY - dh * 0.42);
      ctx.fillStyle = "rgba(128, 199, 214, 0.2)"; ctx.strokeStyle = "#9adbe8"; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(-32, 36); ctx.lineTo(-24, -32); ctx.lineTo(8, -48); ctx.lineTo(34, -12); ctx.lineTo(28, 36);
      ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
    }
    if (u.statuses.BURN && Math.random() < 0.22) {
      addParts(drawX + (Math.random() - 0.5) * 36, drawY - dh * 0.4, "#d97f50", 1, "circle", 75);
    }
  };

  // ===== INTERACTIVE BATTLEFIELD UNIT PLATES (Clickable Statuses, ARM, MR, Poise, Intents, Target Indicators!) =====
  const platesLayer = document.getElementById("unitPlatesLayer");
  const syncUnitPlates = () => {
    platesLayer.innerHTML = "";
    if (state.mode !== "COMBAT") return;
    const armed = getArmedSkill();
    const typeSym = { PHYS: "⚔", MAGIC: "✦", TRUE: "◆", SUP: "🛡" };

    // Heroes
    state.heroes.forEach((h, i) => {
      if (h.hp <= 0) return;
      const p = heroPos(i), st = getHeroStats(h);
      const dh = unitHeight(h);

      // Squad skill target indicator ABOVE living heroes
      if (armed && armed.skill.target === "squad") {
        const sk = armed.skill;
        const hst = getHeroStats(armed.hero);
        const amp = hst.specials.has("healAmp25") ? 1.25 : 1;
        const wardAmt = Math.round(hst.mag * (sk.squadWardMagRatio || 1) * amp);
        const ind = document.createElement("button");
        ind.className = `target-ind squad${state.hoverTarget?.type === "hero" ? " hovered" : ""}`;
        ind.dataset.ttype = "hero";
        ind.dataset.tidx = String(i);
        ind.style.left = `${p.x}px`;
        ind.style.top = `${Math.max(92, p.y - dh - 14)}px`;
        ind.innerHTML = `<span>🛡 ALL ALLIES</span><span class="ti-sub">Click any hero · +${wardAmt} 🛡</span>`;
        ind.onmouseenter = () => { state.hoverTarget = { type: "hero", idx: i }; updateHoverIndicatorDom(); };
        ind.onmouseleave = () => { state.hoverTarget = null; updateHoverIndicatorDom(); };
        ind.onclick = (ev) => { ev.stopPropagation(); runSkill(armed.heroIdx, armed.skillIdx, i); };
        platesLayer.appendChild(ind);
      }

      const plate = document.createElement("div");
      plate.className = "unit-plate";
      plate.style.left = `${p.x}px`;
      plate.style.top = `${p.y + 12}px`;

      const hpPct = Math.max(0, (h.hp / st.maxHp) * 100);
      plate.innerHTML = `
        <div class="up-hp-wrap ${h.ward > 0 ? "warded" : ""}">
          <div class="up-hp-fill" style="width:${hpPct}%;background:${hpPct < 30 ? "var(--crimson)" : "var(--sage)"}"></div>
        </div>
        <div class="up-hp-num">${Math.ceil(h.hp)}/${st.maxHp}${h.ward > 0 ? ` <span style="color:var(--c-shield)">+${Math.ceil(h.ward)}</span>` : ""}</div>
        <div class="up-chips"></div>
      `;
      plate.onclick = (ev) => {
        if (ev.target.closest(".stat-chip")) return;
        ev.stopPropagation();
        if (armed && armed.skill.target === "squad") { runSkill(armed.heroIdx, armed.skillIdx, i); return; }
        if (armed) { state.armedSkill = null; state.hoverTarget = null; }
        inspectUnit("hero", i);
      };
      const chips = plate.querySelector(".up-chips");

      // Clickable Grit / Sanctuary / Shield status chips on Heroes!
      if (h.ward > 0) {
        const c = document.createElement("button");
        c.className = "stat-chip"; c.style.color = "var(--c-shield)";
        c.textContent = `SHIELD ${Math.ceil(h.ward)}`;
        c.onclick = (ev) => { ev.stopPropagation(); openCodex("SHIELD", { unit: h }); };
        chips.appendChild(c);
      }
      if (h.id === "bram" && h.grit > 0) {
        const c = document.createElement("button");
        c.className = "stat-chip"; c.style.color = "var(--c-phys)";
        c.textContent = `GRIT ${h.grit}/4`;
        c.onclick = (ev) => { ev.stopPropagation(); openCodex("GRIT", { unit: h, grit: h.grit }); };
        chips.appendChild(c);
      }
      if (h.sanctuaryTurns > 0) {
        const c = document.createElement("button");
        c.className = "stat-chip"; c.style.color = "var(--sage)";
        c.textContent = `+25% ARM/MR`;
        c.onclick = (ev) => { ev.stopPropagation(); openCodex("ARMOR", { unit: h, effArmor: st.armor, effMr: st.mr }); };
        chips.appendChild(c);
      }
      platesLayer.appendChild(plate);
    });

    // Enemies
    state.enemies.forEach((e, i) => {
      if (e.hp <= 0) return;
      const p = enemyPos(i, state.enemies.length);
      const def = getEnemyDef(e);
      const dh = unitHeight(e);
      const isAimingEnemies = armed && armed.skill.target !== "squad";

      // Target Indicator ABOVE Enemy when aiming a skill!
      if (isAimingEnemies) {
        const sk = armed.skill;
        const mode = sk.target === "all" ? "all" : sk.target === "random" ? "random" : "single";
        const est = estSkillDmg(armed.hero, sk, e);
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
        const isHov = state.hoverTarget?.type === "enemy" && (mode !== "single" || state.hoverTarget.idx === i);
        const ind = document.createElement("button");
        ind.className = `target-ind ${mode}${isHov ? " hovered" : ""}`;
        ind.dataset.ttype = "enemy";
        ind.dataset.tidx = String(i);
        ind.style.left = `${p.x}px`;
        ind.style.top = `${Math.max(94, p.y - dh - 36)}px`;
        ind.innerHTML = `<span>${topLabel}</span><span class="ti-sub">${subLabel}</span>`;
        ind.onmouseenter = () => { state.hoverTarget = { type: "enemy", idx: i }; updateHoverIndicatorDom(); };
        ind.onmouseleave = () => { state.hoverTarget = null; updateHoverIndicatorDom(); };
        ind.onclick = (ev) => { ev.stopPropagation(); runSkill(armed.heroIdx, armed.skillIdx, i); };
        platesLayer.appendChild(ind);
      }

      // Clickable Intent Badge ABOVE Enemy
      const intentEl = document.createElement("button");
      intentEl.className = `intent-badge${isAimingEnemies ? " dimmed" : ""}`;
      const ic = e.broken ? "var(--c-poise)" : e.intent.dmgType === "TRUE" ? "var(--c-true)" : e.intent.dmgType === "MAGIC" ? "var(--c-magic)" : e.intent.type === "ward" ? "var(--c-shield)" : "var(--crimson)";
      intentEl.style.borderColor = ic;
      intentEl.style.color = ic;
      intentEl.style.left = `${p.x}px`;
      intentEl.style.top = `${p.y - dh - 8}px`;
      intentEl.textContent = e.broken ? "POISE BROKEN · STUNNED" : formatEnemyIntent(e, e.intent);
      intentEl.title = e.broken ? "Stunned this turn" : `${e.intent.label} (${e.atk} ATK)`;
      intentEl.onclick = (ev) => {
        ev.stopPropagation();
        if (isAimingEnemies) { runSkill(armed.heroIdx, armed.skillIdx, i); return; }
        if (e.broken) openCodex("POISE", { unit: e });
        else if (e.intent.type === "ward") openCodex("SHIELD", { unit: e });
        else openCodex(e.intent.dmgType === "TRUE" ? "TRUE DMG" : e.intent.dmgType === "MAGIC" ? "MAGIC" : "PHYSICAL");
      };
      platesLayer.appendChild(intentEl);

      // Interactive Plate BELOW Enemy
      const plate = document.createElement("div");
      plate.className = "unit-plate";
      plate.style.left = `${p.x}px`;
      plate.style.top = `${p.y + 12}px`;
      const hpPct = Math.max(0, (e.hp / e.maxHp) * 100);
      plate.innerHTML = `
        <div class="up-hp-wrap ${e.isBoss ? "boss" : ""} ${e.ward > 0 ? "warded" : ""}">
          <div class="up-hp-fill" style="width:${hpPct}%;background:var(--crimson)"></div>
        </div>
        <div class="up-hp-num">${Math.ceil(e.hp)}/${e.maxHp}${e.ward > 0 ? ` <span style="color:var(--c-shield)">+${Math.ceil(e.ward)}</span>` : ""}</div>
        <div class="poise-row" title="Click to inspect POISE"></div>
        <div class="up-chips"></div>
      `;
      plate.onclick = (ev) => {
        if (ev.target.closest(".stat-chip") || ev.target.closest(".poise-row")) return;
        ev.stopPropagation();
        if (isAimingEnemies) { runSkill(armed.heroIdx, armed.skillIdx, i); return; }
        inspectUnit("enemy", i);
      };

      // Clickable Poise pips
      const pRow = plate.querySelector(".poise-row");
      for (let k = 0; k < e.maxPoise; k++) {
        const pip = document.createElement("span");
        pip.className = `poise-pip ${k < e.poise ? "on" : ""}`;
        pRow.appendChild(pip);
      }
      pRow.onclick = (ev) => { ev.stopPropagation(); openCodex("POISE", { unit: e }); };

      const chips = plate.querySelector(".up-chips");
      // Clickable ARM & MR chips (live mitigation calculation!)
      const armBtn = document.createElement("button");
      armBtn.className = "stat-chip";
      armBtn.style.color = e.statuses.SUNDER ? "var(--c-sunder)" : "#d4b594";
      armBtn.textContent = `ARM ${def.armor}`;
      armBtn.title = "Click to see ARMOR scaling";
      armBtn.onclick = (ev) => { ev.stopPropagation(); openCodex("ARMOR", { unit: e, effArmor: def.armor, effMr: def.mr }); };
      chips.appendChild(armBtn);

      const mrBtn = document.createElement("button");
      mrBtn.className = "stat-chip";
      mrBtn.style.color = e.statuses.HEX ? "var(--c-hex)" : "var(--c-magic)";
      mrBtn.textContent = `MR ${def.mr}`;
      mrBtn.title = "Click to see MR scaling";
      mrBtn.onclick = (ev) => { ev.stopPropagation(); openCodex("MR", { unit: e, effArmor: def.armor, effMr: def.mr }); };
      chips.appendChild(mrBtn);

      // Clickable Status Badges (colored to match each status!)
      Object.entries(e.statuses).forEach(([k, v]) => {
        if (!v) return;
        const entry = CODEX[k];
        const sb = document.createElement("button");
        sb.className = "stat-chip";
        sb.style.color = entry ? entry.color : "var(--ink)";
        sb.style.borderColor = entry ? entry.color : "var(--line)";
        sb.textContent = v > 1 && (k === "BLEED" || k === "BURN") ? `${k} ×${v}` : k;
        sb.title = `Click to inspect ${k} scaling`;
        sb.onclick = (ev) => {
          ev.stopPropagation();
          openCodex(k, { unit: e, stacks: v, effArmor: def.armor, effMr: def.mr });
        };
        chips.appendChild(sb);
      });

      platesLayer.appendChild(plate);
    });
    syncUnitWings();
  };

  // ===== RENDER LOOP =====
  let lastFrame = performance.now();
  const loop = (now) => {
    const rawDt = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;
    const t = now / 1000;

    let dt = rawDt;
    if (fx.hitstop > 0) { fx.hitstop -= rawDt; dt = 0; }
    if (fx.shake > 0.2) {
      fx.sx = (Math.random() - 0.5) * fx.shake * 2;
      fx.sy = (Math.random() - 0.5) * fx.shake * 2;
      fx.shake *= Math.pow(0.001, rawDt);
    } else { fx.shake = 0; fx.sx = 0; fx.sy = 0; }
    if (fx.flash > 0) fx.flash = Math.max(0, fx.flash - rawDt * 2.8);

    [...state.heroes, ...state.enemies].forEach(u => {
      if (u.flash > 0) u.flash = Math.max(0, u.flash - rawDt * 7);
      if (u.shake > 0) u.shake = Math.max(0, u.shake - rawDt * 45);
      if (dt > 0) {
        u.ox += (0 - u.ox) * Math.min(1, dt * 13);
        u.oy += (0 - u.oy) * Math.min(1, dt * 13);
        u.sx += (1 - u.sx) * Math.min(1, dt * 13);
        u.sy += (1 - u.sy) * Math.min(1, dt * 13);
      }
    });

    for (const m of fx.mist) {
      m.x += m.vx * rawDt; m.y += m.vy * rawDt;
      if (m.x > W + 10) m.x = -10;
      if (m.y < -10) { m.y = H + 10; m.x = Math.random() * W; }
    }
    for (let i = fx.particles.length - 1; i >= 0; i--) {
      const p = fx.particles[i]; p.life += rawDt;
      if (p.life >= p.dur) { fx.particles.splice(i, 1); continue; }
      p.vy += 420 * rawDt; p.x += p.vx * rawDt; p.y += p.vy * rawDt; p.rot += p.vrot * rawDt;
    }
    for (let i = fx.rings.length - 1; i >= 0; i--) {
      const r = fx.rings[i]; r.life += rawDt;
      if (r.life >= r.dur) { fx.rings.splice(i, 1); continue; }
      r.r = 12 + (r.maxR - 12) * (1 - Math.pow(1 - r.life / r.dur, 3));
    }
    for (let i = fx.slashes.length - 1; i >= 0; i--) { fx.slashes[i].life += rawDt; if (fx.slashes[i].life >= fx.slashes[i].dur) fx.slashes.splice(i, 1); }
    for (let i = fx.beams.length - 1; i >= 0; i--) { fx.beams[i].life += rawDt; if (fx.beams[i].life >= fx.beams[i].dur) fx.beams.splice(i, 1); }
    for (let i = fx.floats.length - 1; i >= 0; i--) {
      const f = fx.floats[i]; f.life += rawDt;
      if (f.life >= f.dur) { fx.floats.splice(i, 1); continue; }
      f.x += f.vx * rawDt; f.y += f.vy * rawDt; f.vy += 260 * rawDt;
      f.scale += (1 - f.scale) * Math.min(1, rawDt * 11);
    }
    for (let i = fx.shards.length - 1; i >= 0; i--) {
      const sh = fx.shards[i]; sh.life += rawDt; sh.rot += 7.5 * rawDt;
      if (sh.life < sh.delay) {
        sh.vy += 650 * rawDt; sh.x += sh.vx * rawDt; sh.y += sh.vy * rawDt;
        if (sh.y > H * 0.74) { sh.y = H * 0.74; sh.vy *= -0.45; sh.vx *= 0.7; }
      } else {
        const tx = 138, ty = 24;
        sh.x += (tx - sh.x) * Math.min(1, rawDt * 9.5);
        sh.y += (ty - sh.y) * Math.min(1, rawDt * 9.5);
        if (Math.hypot(tx - sh.x, ty - sh.y) < 26) {
          SFX.saltChime(sh.idx);
          const pill = document.getElementById("saltPill");
          pill.classList.add("bump"); setTimeout(() => pill.classList.remove("bump"), 140);
          fx.shards.splice(i, 1);
        }
      }
    }

    // Draw
    ctx.save();
    ctx.translate(fx.sx, fx.sy);
    if (IMAGES.arena) {
      const iw = IMAGES.arena.width, ih = IMAGES.arena.height;
      const sc = Math.max((W + 30) / iw, (H + 30) / ih);
      const dw = iw * sc, dh = ih * sc;
      ctx.drawImage(IMAGES.arena, (W - dw) / 2, (H - dh) / 2, dw, dh);
    } else {
      ctx.fillStyle = "#2b3540"; ctx.fillRect(0, 0, W, H);
    }

    for (const m of fx.mist) {
      ctx.fillStyle = `rgba(230, 236, 240, ${m.a})`;
      ctx.beginPath(); ctx.arc(m.x, m.y, m.s, 0, Math.PI * 2); ctx.fill();
    }

    const armed = getArmedSkill();
    // Draw linking sweep line across all living enemies when aiming an ALL or RANDOM enemy skill!
    if (armed && (armed.skill.target === "all" || armed.skill.target === "random")) {
      const alivePts = state.enemies
        .map((e, i) => ({ e, p: enemyPos(i, state.enemies.length) }))
        .filter(x => x.e.hp > 0);
      if (alivePts.length > 1) {
        const isAll = armed.skill.target === "all";
        ctx.save();
        ctx.strokeStyle = isAll ? "rgba(124, 212, 232, 0.7)" : "rgba(226, 189, 115, 0.65)";
        ctx.lineWidth = isAll ? 3.2 : 2.2;
        ctx.setLineDash(isAll ? [10, 6] : [5, 8]);
        ctx.lineDashOffset = -t * 36;
        ctx.beginPath();
        alivePts.forEach((pt, idx) => {
          if (idx === 0) ctx.moveTo(pt.p.x, pt.p.y + 6);
          else ctx.lineTo(pt.p.x, pt.p.y + 6);
        });
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
    }

    const units = [];
    state.heroes.forEach((h, i) => {
      const p = heroPos(i);
      const isInspected = state.mode === "COMBAT" && state.inspected?.type === "hero" && state.inspected.idx === i;
      const targetMode = (armed && armed.skill.target === "squad" && h.hp > 0) ? "squad" : null;
      const isHovered = !!targetMode && state.hoverTarget?.type === "hero";
      units.push({ u: h, x: p.x, y: p.y, isEnemy: false, isInspected, targetMode, isHovered });
    });
    if (state.mode === "COMBAT") {
      state.enemies.forEach((e, i) => {
        const p = enemyPos(i, state.enemies.length);
        const isInspected = state.inspected?.type === "enemy" && state.inspected.idx === i;
        let targetMode = null;
        if (armed && armed.skill.target !== "squad" && e.hp > 0) {
          targetMode = armed.skill.target === "all" ? "all" : armed.skill.target === "random" ? "random" : "single";
        }
        const isHovered = !!targetMode && state.hoverTarget?.type === "enemy" && (targetMode !== "single" || state.hoverTarget.idx === i);
        units.push({ u: e, x: p.x, y: p.y, isEnemy: true, isInspected, targetMode, isHovered });
      });
    }
    units.sort((a, b) => a.y - b.y);
    units.forEach(d => drawUnit(d.u, d.x, d.y, d.isEnemy, d.isInspected, d.targetMode, d.isHovered, t));

    for (const b of fx.beams) {
      const a = 1 - b.life / b.dur;
      ctx.save(); ctx.globalAlpha = a; ctx.strokeStyle = b.color; ctx.lineWidth = 7 * a; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(b.x1, b.y1); ctx.lineTo(b.x2, b.y2); ctx.stroke();
      ctx.strokeStyle = "#ece6d8"; ctx.lineWidth = 2.5 * a; ctx.stroke(); ctx.restore();
    }
    for (const r of fx.rings) {
      const a = 1 - r.life / r.dur;
      ctx.save(); ctx.globalAlpha = a; ctx.strokeStyle = r.color; ctx.lineWidth = r.w * a;
      ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    }
    for (const s of fx.slashes) {
      const p = s.life / s.dur;
      ctx.save(); ctx.globalAlpha = 1 - p; ctx.translate(s.x, s.y); ctx.rotate(s.ang);
      ctx.strokeStyle = s.color; ctx.lineWidth = (1 - p) * s.thick; ctx.lineCap = "round";
      ctx.beginPath(); ctx.arc(0, 0, s.r, -1.0, 1.0); ctx.stroke(); ctx.restore();
    }
    for (const p of fx.particles) {
      const a = 1 - p.life / p.dur;
      ctx.save(); ctx.globalAlpha = a; ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.color;
      if (p.shape === "diamond" || p.shape === "shard") {
        ctx.beginPath(); ctx.moveTo(0, -p.size * 1.45); ctx.lineTo(p.size * 0.8, 0); ctx.lineTo(0, p.size * 1.45); ctx.lineTo(-p.size * 0.8, 0); ctx.closePath(); ctx.fill();
      } else { ctx.beginPath(); ctx.arc(0, 0, p.size * a, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    }
    for (const sh of fx.shards) {
      ctx.save(); ctx.translate(sh.x, sh.y); ctx.rotate(sh.rot);
      ctx.fillStyle = "#9ec5cc"; ctx.strokeStyle = "#ece6d8"; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(6.5, 0); ctx.lineTo(0, 10); ctx.lineTo(-6.5, 0); ctx.closePath();
      ctx.fill(); ctx.stroke(); ctx.restore();
    }
    for (const f of fx.floats) {
      const p = f.life / f.dur, a = p < 0.72 ? 1 : 1 - (p - 0.72) / 0.28;
      ctx.save(); ctx.globalAlpha = Math.max(0, a); ctx.translate(f.x, f.y); ctx.scale(f.scale, f.scale);
      ctx.font = `900 ${f.size}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
      ctx.textAlign = "center"; ctx.lineWidth = 4.5; ctx.strokeStyle = "rgba(18, 22, 28, 0.94)";
      ctx.strokeText(f.text, 0, 0); ctx.fillStyle = f.color; ctx.fillText(f.text, 0, 0);
      if (f.sub) {
        ctx.font = '800 10.5px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
        ctx.strokeText(f.sub, 0, -f.size * 0.85); ctx.fillStyle = "#ece6d8"; ctx.fillText(f.sub, 0, -f.size * 0.85);
      }
      ctx.restore();
    }
    if (fx.flash > 0) { ctx.fillStyle = fx.flashCol; ctx.globalAlpha = fx.flash; ctx.fillRect(-20, -20, W + 40, H + 40); }
    ctx.restore();
    requestAnimationFrame(loop);
  };

  // ===== INTERACTIVE SKILL TOOLTIP (Stays open when moving cursor onto it so you can click colored statuses!) =====
  const tipEl = document.getElementById("skillTooltip");
  let tipHideTimer = null;
  const showTip = (title, tag, tagCol, rawDesc) => {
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
  };
  const scheduleHideTip = () => {
    clearTimeout(tipHideTimer);
    tipHideTimer = setTimeout(() => tipEl.classList.remove("open"), 180);
  };
  tipEl.addEventListener("mouseenter", () => clearTimeout(tipHideTimer));
  tipEl.addEventListener("mouseleave", scheduleHideTip);

  // ===== HUD & OVERLAYS =====
  const setToast = (msg) => { document.getElementById("toastBanner").textContent = msg; };
  const closeOverlays = () => document.querySelectorAll(".overlay").forEach(el => el.classList.remove("open"));
  const updateTopHud = () => {
    document.getElementById("floorNum").textContent = `F${Math.min(6, state.floor)}/6`;
    document.getElementById("saltNum").textContent = state.shards;
    const combatHud = document.getElementById("combatCenterHud");
    const bottomHud = document.getElementById("combatBottomHud");
    const toast = document.getElementById("toastBanner");
    if (state.mode === "COMBAT") {
      combatHud.classList.remove("hidden");
      bottomHud.classList.remove("hidden");
      toast.style.display = "block";
    } else {
      combatHud.classList.add("hidden");
      bottomHud.classList.add("hidden");
      toast.style.display = "none";
      tipEl.classList.remove("open");
      platesLayer.innerHTML = "";
    }
  };

  // ===== BOTTOM-LEFT UNIT STATS & BOTTOM-RIGHT STATUSES WINGS =====
  const ensureInspectedValid = () => {
    if (!state.inspected) state.inspected = { type: "hero", idx: state.selectedHero };
    if (state.inspected.type === "enemy") {
      const e = state.enemies[state.inspected.idx];
      if (!e || e.hp <= 0) state.inspected = { type: "hero", idx: state.selectedHero };
    }
    if (state.inspected.type === "hero") {
      const h = state.heroes[state.inspected.idx];
      if (!h || h.hp <= 0) {
        const alive = state.heroes.findIndex(hr => hr.hp > 0);
        state.inspected = { type: "hero", idx: alive >= 0 ? alive : 0 };
      }
    }
  };

  const syncUnitWings = () => {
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
      statusPanel.className = "hud-wing status-wing is-enemy";

      statsPanel.innerHTML = `
        <div class="wing-head">
          <span class="wing-name" style="color:var(--crimson)">${e.name}</span>
          <span class="wing-role">${e.isBoss ? "SUMMIT BOSS" : "ENEMY"}</span>
        </div>
        <div class="wing-stats-grid">
          <div class="ws-cell"><span>HP</span><b>${Math.ceil(e.hp)}/${e.maxHp}</b></div>
          <div class="ws-cell clickable" data-wing-kw="PHYSICAL"><span>ATK</span><b style="color:var(--c-phys)">${e.atk}</b></div>
          <div class="ws-cell clickable" data-wing-kw="ARMOR"><span>ARM</span><b style="color:${e.statuses.SUNDER ? "var(--c-sunder)" : "#d4b594"}">${def.armor}</b></div>
          <div class="ws-cell clickable" data-wing-kw="MR"><span>MR</span><b style="color:${e.statuses.HEX ? "var(--c-hex)" : "var(--c-magic)"}">${def.mr}</b></div>
          <div class="ws-cell clickable" data-wing-kw="POISE"><span>POISE</span><b style="color:var(--c-poise)">${e.poise}/${e.maxPoise}</b></div>
          <div class="ws-cell"><span>SALT</span><b style="color:var(--salt)">◆ ${e.shards}</b></div>
        </div>
      `;
      statsPanel.querySelectorAll("[data-wing-kw]").forEach(el => {
        el.onclick = (ev) => {
          ev.stopPropagation();
          openCodex(el.dataset.wingKw, { unit: e, effArmor: def.armor, effMr: def.mr });
        };
      });

      const ic = e.broken ? "var(--c-poise)" : e.intent.dmgType === "TRUE" ? "var(--c-true)" : e.intent.dmgType === "MAGIC" ? "var(--c-magic)" : e.intent.type === "ward" ? "var(--c-shield)" : "var(--crimson)";
      statusPanel.innerHTML = `
        <div class="wing-head">
          <span class="wing-name">STATUSES</span>
          <span class="wing-role" style="color:var(--crimson)">${e.name}</span>
        </div>
        <div class="wing-status-list" id="wingStatusList"></div>
        <div class="ws-note">
          <span><b style="color:var(--muted)">Next:</b> <span style="color:${ic};font-weight:800">${e.broken ? "STUNNED" : formatEnemyIntent(e, e.intent)}</span></span>
          <span style="opacity:0.72;font-size:9px">${e.broken ? "Poise Broken" : e.intent.label}</span>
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
        b.style.color = entry ? entry.color : "var(--ink)";
        b.style.borderColor = entry ? entry.color : "var(--line)";
        const sub = (k === "BLEED" || k === "BURN") ? `×${v}` : (k === "SUNDER" || k === "HEX") ? `${v}t` : "";
        b.innerHTML = `${k}${sub ? ` <span class="ws-sub">${sub}</span>` : ""}`;
        b.onclick = (ev) => { ev.stopPropagation(); openCodex(k, { unit: e, stacks: v, effArmor: def.armor, effMr: def.mr }); };
        list.appendChild(b);
      });
      if (!count) list.innerHTML = `<span class="ws-empty">No active statuses</span>`;
      return;
    }

    // Hero inspection
    const h = state.heroes[state.inspected.idx];
    const st = getHeroStats(h);
    statsPanel.className = "hud-wing stats-wing";
    statsPanel.style.borderLeftColor = h.color;
    statusPanel.className = "hud-wing status-wing";
    statusPanel.style.borderRightColor = h.color;

    statsPanel.innerHTML = `
      <div class="wing-head">
        <span class="wing-name" style="color:${h.color}">${h.name}</span>
        <span class="wing-role">${h.role} · ${h.title}</span>
      </div>
      <div class="wing-stats-grid">
        <div class="ws-cell"><span>HP</span><b>${Math.ceil(h.hp)}/${st.maxHp}</b></div>
        <div class="ws-cell clickable" data-wing-kw="PHYSICAL"><span>ATK</span><b style="color:var(--c-phys)">${st.atk}</b></div>
        <div class="ws-cell clickable" data-wing-kw="MAGIC"><span>MAG</span><b style="color:var(--c-magic)">${st.mag}</b></div>
        <div class="ws-cell clickable" data-wing-kw="ARMOR"><span>ARM</span><b style="color:#d4b594">${st.armor}</b></div>
        <div class="ws-cell clickable" data-wing-kw="MR"><span>MR</span><b style="color:var(--c-magic)">${st.mr}</b></div>
        <div class="ws-cell"><span>CRIT</span><b>${Math.round(st.crit * 100)}%</b></div>
      </div>
    `;
    statsPanel.querySelectorAll("[data-wing-kw]").forEach(el => {
      el.onclick = (ev) => {
        ev.stopPropagation();
        openCodex(el.dataset.wingKw, { unit: h, effArmor: st.armor, effMr: st.mr });
      };
    });

    statusPanel.innerHTML = `
      <div class="wing-head">
        <span class="wing-name">STATUSES &amp; BUFFS</span>
        <span class="wing-role" style="color:${h.color}">${h.name}</span>
      </div>
      <div class="wing-status-list" id="wingStatusList"></div>
      <div class="ws-note">
        <span><b style="color:var(--brass)">Passive:</b> ${h.passive.name}</span>
        <span style="color:${h.acted ? "var(--muted)" : "var(--sage)"};font-weight:800;font-size:9px">${h.acted ? "ACTED" : "READY"}</span>
      </div>
    `;
    const list = statusPanel.querySelector("#wingStatusList");
    let count = 0;
    if (h.ward > 0) {
      count++;
      const b = document.createElement("button");
      b.className = "ws-pill"; b.style.color = "var(--c-shield)"; b.style.borderColor = "var(--c-shield)";
      b.innerHTML = `SHIELD <span class="ws-sub">${Math.ceil(h.ward)}</span>`;
      b.onclick = (ev) => { ev.stopPropagation(); openCodex("SHIELD", { unit: h }); };
      list.appendChild(b);
    }
    if (h.id === "bram" && h.grit > 0) {
      count++;
      const b = document.createElement("button");
      b.className = "ws-pill"; b.style.color = "var(--c-phys)"; b.style.borderColor = "var(--c-phys)";
      b.innerHTML = `GRIT ${h.grit}/4 <span class="ws-sub">+${h.grit * 10}% ATK</span>`;
      b.onclick = (ev) => { ev.stopPropagation(); openCodex("GRIT", { unit: h, grit: h.grit }); };
      list.appendChild(b);
    }
    if (h.sanctuaryTurns > 0) {
      count++;
      const b = document.createElement("button");
      b.className = "ws-pill"; b.style.color = "var(--sage)"; b.style.borderColor = "var(--sage)";
      b.innerHTML = `VIGIL WICK <span class="ws-sub">+25% ARM/MR · ${h.sanctuaryTurns}t</span>`;
      b.onclick = (ev) => { ev.stopPropagation(); openCodex("ARMOR", { unit: h, effArmor: st.armor, effMr: st.mr }); };
      list.appendChild(b);
    }
    if (h.kilnHeartStacks > 0) {
      count++;
      const b = document.createElement("button");
      b.className = "ws-pill"; b.style.color = "var(--unique)"; b.style.borderColor = "var(--unique)";
      b.innerHTML = `HEART ×${h.kilnHeartStacks} <span class="ws-sub">+${h.kilnHeartStacks * 12}%</span>`;
      b.onclick = (ev) => { ev.stopPropagation(); openCodex("PHYSICAL", { unit: h, effArmor: st.armor, effMr: st.mr }); };
      list.appendChild(b);
    }
    if (!count) list.innerHTML = `<span class="ws-empty">No active buffs</span>`;
  };

  // ===== SPIRE MAP =====
  const openMap = () => {
    state.mode = "MAP"; state.busy = false; state.armedSkill = null; state.hoverTarget = null;
    closeOverlays(); updateTopHud();
    const lad = document.getElementById("spireLadder");
    lad.innerHTML = "";
    const icoKey = { COMBAT: "sword", ELITE: "elite", SHOP: "shop", SHRINE: "shrine", BOSS: "crown" };
    DATA.FLOORS.forEach(fl => {
      const row = document.createElement("div");
      row.className = "spire-row";
      row.innerHTML = `<div class="spire-num ${fl.floor === state.floor ? "cur" : ""}">${fl.floor}</div>`;
      fl.nodes.forEach(nd => {
        const isClr = state.cleared.has(nd.id), isAvail = fl.floor === state.floor;
        const b = document.createElement("button");
        b.className = `map-node ${isAvail ? "available" : ""} ${isClr ? "cleared" : ""}`;
        b.disabled = !isAvail;
        b.innerHTML = `
          <div class="mn-ico">${ICONS[icoKey[nd.type]]}</div>
          <div><div class="mn-name">${nd.name}</div><div class="mn-tag">${nd.tag}</div></div>
          ${isAvail ? `<span class="enter-tag">ENTER ▶</span>` : isClr ? `<span style="margin-left:auto;color:var(--sage);font-weight:900">✓</span>` : ""}
        `;
        b.onclick = () => enterNode(nd);
        row.appendChild(b);
      });
      lad.appendChild(row);
    });
    document.getElementById("mapOverlay").classList.add("open");
  };

  const enterNode = (nd) => {
    SFX.ui(); state.node = nd;
    if (nd.type === "SHOP") openShop(nd.grand);
    else if (nd.type === "SHRINE") openShrine();
    else startCombat(nd);
  };

  // ===== COMBAT =====
  const selectReadyHero = () => {
    const idx = state.heroes.findIndex(h => h.hp > 0 && !h.acted);
    if (idx >= 0) {
      state.selectedHero = idx;
      state.inspected = { type: "hero", idx };
    }
  };

  const startCombat = (nd) => {
    state.mode = "COMBAT"; closeOverlays();
    state.enemies = nd.enemies.map(id => {
      const t = DATA.ENEMIES[id];
      const sc = 1 + (state.floor - 1) * 0.08;
      const atkSc = 1 + (state.floor - 1) * 0.06;
      const maxHp = Math.round(t.maxHp * (t.isBoss ? 1 : sc));
      const atk = Math.round((t.atk || 24) * (t.isBoss ? 1 : atkSc));
      return {
        ...t, hp: maxHp, maxHp, atk, maxPoise: t.poise, ward: 0, broken: false,
        statuses: {}, intentIdx: 0, intent: t.intents[0],
        ox: 0, oy: 0, sx: 1, sy: 1, flash: 0, flashCol: "#fff", shake: 0, phase: Math.random() * 6.28
      };
    });
    let extraAether = 0;
    state.heroes.forEach(h => {
      const st = getHeroStats(h);
      if (h.hp <= 0) h.hp = Math.round(st.maxHp * 0.35);
      h.hp = Math.min(h.hp, st.maxHp);
      h.acted = false; h.grit = 0; h.sanctuaryTurns = 0; h.kilnHeartStacks = 0; h.statuses = {}; h.ward = 0;
      if (Object.values(h.gear).some(g => g && (g.id === "c_plate" || g.id === "c_cloak"))) h.ward += Math.round(st.maxHp * 0.12);
      if (st.specials.has("startWard20p")) h.ward += Math.round(st.maxHp * 0.20);
      if (st.specials.has("thorns35")) h.ward += Math.round(st.maxHp * 0.25);
      if (st.specials.has("kilnHeart")) h.ward += Math.round(st.maxHp * 0.35);
      if (st.specials.has("startAether1")) extraAether += 1;
    });
    state.aether = Math.min(state.maxAether, 5 + extraAether);
    state.chain = 1.0; state.selectedHero = 0; state.inspected = { type: "hero", idx: 0 };
    state.armedSkill = null; state.hoverTarget = null; state.busy = false; state.eclipseUsed = false;
    setToast(`${nd.name} — Click a hero or enemy to inspect stats, or click a skill then pick a target.`);
    updateTopHud(); syncDock(); syncUnitPlates();
  };

  const estSkillDmg = (h, sk, e) => {
    if (!e || sk.mult <= 0) return 0;
    const st = getHeroStats(h), def = getEnemyDef(e);
    let raw = (sk.scale === "atk" ? st.atk : st.mag) * sk.mult * state.chain;
    if (sk.kind === "BASIC" && sk.dmgType === "PHYS" && Object.values(h.gear).some(g => g && g.id === "c_maul")) raw *= 1.15;
    if (sk.dmgType === "MAGIC" && Object.values(h.gear).some(g => g && g.id === "c_rod")) raw *= 1.15;
    if (e.statuses.MARK || e.broken) raw *= 1.35;
    const effArm = st.specials.has("armPen25") ? Math.round(def.armor * 0.75) : def.armor;
    const effMr = st.specials.has("mrPen25") ? Math.round(def.mr * 0.75) : def.mr;
    let dmg = raw;
    if (sk.dmgType === "PHYS") dmg = mitigate(raw, effArm);
    else if (sk.dmgType === "MAGIC") dmg = mitigate(raw, effMr);
    else if (sk.armorTrueRatio) {
      dmg = mitigate(raw, effArm) + st.armor * sk.armorTrueRatio * state.chain * (e.broken ? 1.35 : 1);
    } else if (sk.perStatusMagRatio) {
      const stacks = Math.max(1, Object.values(e.statuses).reduce((a, b) => a + b, 0));
      dmg = mitigate(raw, effMr) + stacks * st.mag * sk.perStatusMagRatio * state.chain * (e.broken ? 1.35 : 1);
    }
    return Math.max(1, Math.round(dmg));
  };

  const syncDock = () => {
    updateTopHud();
    const armed = getArmedSkill();
    const aimEl = document.getElementById("aimBanner");
    if (armed) {
      const sk = armed.skill;
      let modeTxt = "SINGLE TARGET", modeBg = "#4a2227", modeCol = "#ffd4d7", hint = "Click a highlighted enemy";
      if (sk.target === "all") { modeTxt = "ALL ENEMIES"; modeBg = "#193b49"; modeCol = "#d8f4fa"; hint = "Click any enemy to hit all"; }
      else if (sk.target === "random") { modeTxt = `RANDOM ×${sk.hits || 1}`; modeBg = "#42361c"; modeCol = "#f7e4b6"; hint = "Click any enemy to unleash"; }
      else if (sk.target === "squad") { modeTxt = "ALL ALLIES"; modeBg = "#1c3b2c"; modeCol = "#d5f5e2"; hint = "Click any hero to cast"; }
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

    const ab = document.getElementById("aetherBar");
    ab.innerHTML = "";
    for (let i = 0; i < state.maxAether; i++) {
      const g = document.createElement("div"); g.className = `a-pip ${i < state.aether ? "on" : ""}`; ab.appendChild(g);
    }
    const nt = document.createElement("span"); nt.className = "a-txt"; nt.textContent = `${state.aether}/${state.maxAether}`; ab.appendChild(nt);
    document.getElementById("chainTag").textContent = `×${state.chain.toFixed(2)}`;

    const pr = document.getElementById("portraitsRow");
    pr.innerHTML = "";
    state.heroes.forEach((h, i) => {
      const st = getHeroStats(h), hpPct = Math.max(0, (h.hp / st.maxHp) * 100);
      const b = document.createElement("button");
      b.className = `portrait-btn ${i === state.selectedHero ? "selected" : ""} ${h.acted ? "acted" : ""}`;
      b.disabled = state.busy || h.hp <= 0;
      b.innerHTML = `
        <div class="p-frame" style="border-color:${i === state.selectedHero ? "var(--brass)" : h.color}">
          <img src="${assetUrl(h.portrait)}" alt="${h.name}" />
          ${h.acted ? `<div class="p-done">✓</div>` : ""}
        </div>
        ${!h.acted && h.hp > 0 ? `<span class="p-ready"></span>` : ""}
        <div class="p-hp"><div style="width:${hpPct}%;background:${hpPct < 30 ? "var(--crimson)" : "var(--sage)"}"></div></div>
      `;
      b.onclick = () => inspectUnit("hero", i);
      b.onmouseenter = () => showTip(`${h.name} · ${h.role}`, `HP ${Math.ceil(h.hp)}/${st.maxHp}`, h.color,
        `ATK ${st.atk} · MAG ${st.mag} · ARMOR ${st.armor} · MR ${st.mr} · Crit ${Math.round(st.crit * 100)}%.`);
      b.onmouseleave = scheduleHideTip;
      pr.appendChild(b);
    });

    const sr = document.getElementById("skillsRow");
    sr.innerHTML = "";
    const h = state.heroes[state.selectedHero], tgt = getPreviewEnemy();
    if (h) {
      const hst = getHeroStats(h);
      const pb = document.createElement("button");
      pb.className = "passive-btn";
      pb.innerHTML = `${ICONS[h.passive.icon]}${h.id === "bram" && h.grit > 0 ? `<span class="p-stack">${h.grit}/4</span>` : ""}`;
      pb.onclick = () => openCodex(h.id === "bram" ? "GRIT" : h.id === "lyra" ? "HEX" : "SHIELD");
      pb.onmouseenter = () => showTip(`Passive: ${h.passive.name}`, h.name.toUpperCase(), "var(--brass)", h.passive.desc);
      pb.onmouseleave = scheduleHideTip;
      sr.appendChild(pb);

      const typeCol = { PHYS: "var(--c-phys)", MAGIC: "var(--c-magic)", TRUE: "var(--c-true)", SUP: "var(--c-sup)" };
      const typeSym = { PHYS: "⚔", MAGIC: "✦", TRUE: "◆", SUP: "🛡" };
      const typeName = { PHYS: "PHYSICAL", MAGIC: "MAGIC", TRUE: "TRUE DMG", SUP: "SHIELD" };
      h.skills.forEach((sk, idx) => {
        const isArmed = armed && armed.heroIdx === state.selectedHero && armed.skillIdx === idx;
        const b = document.createElement("button");
        b.className = `skill-tile${isArmed ? " armed" : ""}`;
        b.style.borderBottomColor = typeCol[sk.dmgType];
        b.disabled = state.busy || h.hp <= 0 || h.acted || state.aether < sk.cost;

        let syn = "";
        if (sk.shattersFrost && state.enemies.some(en => en.hp > 0 && en.statuses.FROST)) syn = "SHATTER";
        else if (sk.meltsFrost && state.enemies.some(en => en.hp > 0 && en.statuses.FROST)) syn = "MELT";
        else if (h.id === "bram" && h.grit >= 4 && sk.mult > 0) syn = "TRUE DMG";
        else if (h.id === "lyra" && state.enemies.some(en => en.hp > 0 && en.statuses.HEX) && sk.mult > 0) syn = "ECHO";

        const est = estSkillDmg(h, sk, tgt);
        const amp = hst.specials.has("healAmp25") ? 1.25 : 1;
        const valStr = sk.dmgType === "SUP"
          ? `🛡 +${Math.round(hst.mag * (sk.squadWardMagRatio || 1) * amp)}`
          : (sk.hits || 1) > 1
            ? `${typeSym[sk.dmgType]} ${est}×${sk.hits}`
            : `${typeSym[sk.dmgType]} ${est}`;
        b.innerHTML = `
          ${syn ? `<span class="t-syn">${syn}</span>` : ""}
          <span class="t-key">${idx + 1}</span>
          <span class="t-cost ${sk.cost === 0 ? "gain" : ""}">${sk.cost === 0 ? `+${sk.gainAether}` : sk.cost}</span>
          ${ICONS[sk.icon]}
          <span class="t-val" style="color:${typeCol[sk.dmgType]}">${valStr}</span>
        `;
        b.onclick = () => armSkill(state.selectedHero, idx);
        const tgtTag = sk.target === "all" ? "ALL FOES" : sk.target === "random" ? `RANDOM ×${sk.hits || 1}` : sk.target === "squad" ? "ALL ALLIES" : "1 FOE";
        b.onmouseenter = () => showTip(sk.name, `${typeName[sk.dmgType]} · ${tgtTag} · ${sk.cost === 0 ? "+1 Aether" : sk.cost + " Aether"}`, typeCol[sk.dmgType], sk.desc);
        b.onmouseleave = scheduleHideTip;
        sr.appendChild(b);
      });
    }
    document.getElementById("endBtn").disabled = state.busy;
    syncUnitWings();
  };

  // ===== COMBAT RESOLUTION =====
  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  const popChain = () => {
    const el = document.getElementById("chainTag");
    el.classList.remove("pop"); void el.offsetWidth; el.classList.add("pop");
    setTimeout(() => el.classList.remove("pop"), 160);
  };

  const hitEnemy = (atkHero, e, eIdx, raw, dmgType, opts = {}) => {
    if (e.hp <= 0) return 0;
    const st = getHeroStats(atkHero), def = getEnemyDef(e);
    const pos = enemyPos(eIdx, state.enemies.length);
    let dmg = raw;
    if (!opts.noCrit && (e.statuses.MARK || e.broken)) dmg *= 1.35;
    let isCrit = !opts.noCrit && (opts.forceCrit || Math.random() < st.crit);
    if (isCrit && dmgType !== "DOT") dmg *= 1.5;
    const effArm = st.specials.has("armPen25") ? Math.round(def.armor * 0.75) : def.armor;
    const effMr = st.specials.has("mrPen25") ? Math.round(def.mr * 0.75) : def.mr;
    if (dmgType === "PHYS") dmg = mitigate(dmg, effArm);
    else if (dmgType === "MAGIC") dmg = mitigate(dmg, effMr);
    dmg = Math.max(2, Math.round(dmg));

    let hpDmg = dmg;
    if (e.ward > 0 && dmgType !== "TRUE") { const abs = Math.min(e.ward, hpDmg); e.ward -= abs; hpDmg -= abs; }
    e.hp = Math.max(0, e.hp - hpDmg);
    if (st.specials.has("vamp22") && hpDmg > 0) atkHero.hp = Math.min(st.maxHp, atkHero.hp + Math.max(2, Math.round(hpDmg * 0.22)));

    const col = dmgType === "TRUE" ? "#ebe3ca" : dmgType === "MAGIC" ? "#6cb6c9" : "#d4845a";
    e.ox += opts.heavy || isCrit ? 22 : 12; e.sx = 0.82; e.sy = 1.2; e.flash = 1; e.flashCol = opts.flashCol || col; e.shake = opts.heavy || isCrit ? 14 : 6;

    if (dmgType === "TRUE") {
      SFX.trueDmg(); addHitstop(0.085); addShake(11); addFlash("#ebe3ca", 0.14);
      addRing(pos.x, pos.y - 45, "#ebe3ca", 120, 6); addParts(pos.x, pos.y - 45, "#ebe3ca", 18, "diamond", 340);
    } else if (dmgType === "MAGIC") {
      SFX.magic(opts.heavy); addHitstop(opts.heavy || isCrit ? 0.06 : 0.025); addShake(opts.heavy || isCrit ? 9 : 4);
      addRing(pos.x, pos.y - 45, "#6cb6c9", opts.heavy ? 120 : 82, 5); addParts(pos.x, pos.y - 45, "#6cb6c9", opts.heavy ? 18 : 11, "diamond", 280);
    } else {
      SFX.phys(opts.heavy); addHitstop(opts.heavy || isCrit ? 0.06 : 0.025); addShake(opts.heavy || isCrit ? 10 : 4);
      addSlash(pos.x, pos.y - 48, "#d4845a", opts.heavy ? 84 : 56, -0.7 + Math.random() * 0.5, opts.heavy ? 12 : 8);
      addParts(pos.x, pos.y - 45, "#d4845a", opts.heavy ? 18 : 10, "circle", 290);
    }
    const sub = opts.sub || (dmgType === "TRUE" ? "◆ TRUE DMG" : isCrit ? `${dmgType} CRIT` : dmgType);
    addFloat(pos.x, pos.y - 68, `-${dmg}`, col, (opts.big || isCrit || dmgType === "TRUE") ? 30 : 23, sub);

    if (dmgType !== "TRUE" && !opts.noCrit && e.hp > 0) {
      let bTrue = 0;
      if (isCrit && st.specials.has("critTrue25")) bTrue += Math.round(dmg * 0.25);
      if (st.specials.has("trueConvert30")) bTrue += Math.round(dmg * 0.30);
      if (bTrue > 0) {
        e.hp = Math.max(0, e.hp - bTrue);
        addFloat(pos.x + 24, pos.y - 34, `-${bTrue}`, "#ebe3ca", 22, "◆ TRUE DMG");
        addParts(pos.x, pos.y - 45, "#ebe3ca", 9, "diamond", 230);
      }
    }

    if (e.hp <= 0 && !e.harvested) {
      e.harvested = true;
      const mult = state.heroes.some(hr => Object.values(hr.gear).some(g => g && g.id === "c_scale")) ? 1.15 : 1;
      const gain = Math.round(e.shards * mult);
      state.shards += gain;
      addParts(pos.x, pos.y - 45, "#9ec5cc", 24, "diamond", 350);
      addRing(pos.x, pos.y - 45, "#9ec5cc", 140, 6);
      addFloat(pos.x, pos.y - 98, `+${gain} ◆`, "#cde6eb", 23, "SALTGLASS");
      burstSaltShards(pos.x, pos.y - 40, gain);
      updateTopHud();
    }
    syncUnitPlates();
    return dmg;
  };

  const hitPoise = (atkHero, e, eIdx, amt) => {
    if (e.hp <= 0 || e.poise <= 0 || amt <= 0) return;
    const pos = enemyPos(eIdx, state.enemies.length);
    e.poise = Math.max(0, e.poise - amt);
    if (e.poise === 0) {
      e.broken = true;
      SFX.poiseBreak(); addHitstop(0.11); addShake(14); addFlash("#8db4d1", 0.2);
      addRing(pos.x, pos.y - 45, "#8db4d1", 140, 7);
      addParts(pos.x, pos.y - 45, "#8db4d1", 22, "shard", 360);
      addFloat(pos.x, pos.y - 104, "POISE BREAK", "#8db4d1", 22, "STUNNED");
      if (atkHero.id === "bram") atkHero.grit = Math.min(4, (atkHero.grit || 0) + 1);
      const hst = getHeroStats(atkHero);
      if (hst.specials.has("poiseTrue90") && e.hp > 0) {
        hitEnemy(atkHero, e, eIdx, Math.max(hst.atk, hst.mag) * 0.9, "TRUE", { sub: "◆ SIGNET", noCrit: true });
      }
    }
    syncUnitPlates();
  };

  const triggerSolaPassive = async (sola, sIdx) => {
    const alive = state.enemies.map((e, i) => ({ e, i })).filter(x => x.e.hp > 0);
    if (!alive.length) return;
    alive.sort((a, b) => a.e.hp - b.e.hp);
    const { e, i } = alive[0];
    const hp0 = heroPos(sIdx), ep = enemyPos(i, state.enemies.length);
    addBeam(hp0.x + 26, hp0.y - 70, ep.x, ep.y - 52, "#6da384");
    hitEnemy(sola, e, i, getHeroStats(sola).mag * 0.55, "MAGIC", { sub: "VIGIL WICK" });
    await wait(150);
  };

  const runSkill = async (hIdx, sIdx, targetIdx = null) => {
    if (state.busy || state.mode !== "COMBAT") return;
    const h = state.heroes[hIdx], sk = h.skills[sIdx];
    if (!h || h.acted || h.hp <= 0 || state.aether < sk.cost) return;

    state.armedSkill = null;
    state.hoverTarget = null;
    state.busy = true; h.acted = true; state.aether -= sk.cost;
    if (sk.gainAether) state.aether = Math.min(state.maxAether, state.aether + sk.gainAether);
    if (!state.eclipseUsed && sk.cost > 0 && state.heroes.some(hr => hr.hp > 0 && getHeroStats(hr).specials.has("eclipseAura"))) {
      state.eclipseUsed = true; state.aether = Math.min(state.maxAether, state.aether + 1);
      addFloat(heroPos(hIdx).x, heroPos(hIdx).y - 88, "+1 AETHER", "#c9a66b", 16);
    }

    const st = getHeroStats(h), hPos = heroPos(hIdx);
    setToast(`${h.name}: ${sk.name}`);
    syncDock(); syncUnitPlates();

    if (sk.target === "squad") {
      SFX.buff(); h.sy = 1.16; h.sx = 0.88;
      const amp = st.specials.has("healAmp25") ? 1.25 : 1;
      const wardAmt = Math.round(st.mag * (sk.squadWardMagRatio || 1) * amp);
      const healAmt = Math.round(st.mag * (sk.squadHealMagRatio || 0.8) * amp);
      state.heroes.forEach((al, ai) => {
        if (al.hp <= 0) return;
        const ast = getHeroStats(al);
        const hm = Object.values(al.gear).some(g => g && g.id === "c_brooch") ? 1.15 : 1;
        al.ward += wardAmt; al.hp = Math.min(ast.maxHp, al.hp + Math.round(healAmt * hm));
        al.sanctuaryTurns = 2; al.statuses = {};
        const ap = heroPos(ai);
        addRing(ap.x, ap.y - 45, "#6da384", 88, 4);
        addFloat(ap.x, ap.y - 78, `+${Math.round(healAmt * hm)} HP / +${wardAmt} 🛡`, "#78b08a", 15, "+25% ARM/MR");
      });
      if (h.id === "sola") await triggerSolaPassive(h, hIdx);
      state.chain = +(state.chain + 0.2).toFixed(2); popChain();
      syncUnitPlates(); await wait(340);
    } else if (sk.target === "random") {
      h.ox = sk.dmgType === "PHYS" ? 62 : 24; h.sx = 1.2; h.sy = 0.88;
      const hits = sk.hits || 1;
      let raw = (sk.scale === "atk" ? st.atk : st.mag) * sk.mult * state.chain;
      if (sk.kind === "BASIC" && sk.dmgType === "PHYS" && Object.values(h.gear).some(g => g && g.id === "c_maul")) raw *= 1.15;
      if (sk.dmgType === "MAGIC" && Object.values(h.gear).some(g => g && g.id === "c_rod")) raw *= 1.15;
      let totalDealt = 0;
      for (let hi = 0; hi < hits; hi++) {
        const alive = state.enemies.map((e, i) => ({ e, i })).filter(x => x.e.hp > 0);
        if (!alive.length) break;
        const { e, i } = alive[Math.floor(Math.random() * alive.length)];
        const ep = enemyPos(i, state.enemies.length);
        if (hi > 0) await wait(135);
        if (sk.dmgType === "MAGIC" || sk.dmgType === "TRUE") addBeam(hPos.x + 30, hPos.y - 68, ep.x, ep.y - 52, sk.dmgType === "TRUE" ? "#ebe3ca" : "#6cb6c9");
        totalDealt += hitEnemy(h, e, i, raw, sk.dmgType, { heavy: sk.heavy, sub: hits > 1 ? `HIT ${hi + 1}/${hits}` : undefined });
        if (e.statuses.MARK) delete e.statuses.MARK;
        if (e.hp > 0 && sk.apply) sk.apply.forEach(s => { e.statuses[s] = (s === "BURN" || s === "BLEED") ? Math.min(5, (e.statuses[s] || 0) + 1) : 2; });
        if (e.hp > 0 && sk.poise) hitPoise(h, e, i, sk.poise);
      }
      state.chain = +(state.chain + 0.25).toFixed(2); popChain();
      syncDock(); syncUnitPlates(); await wait(260);
    } else {
      const chosenIdx = (targetIdx !== null && state.enemies[targetIdx] && state.enemies[targetIdx].hp > 0)
        ? targetIdx
        : state.enemies.findIndex(e => e.hp > 0);
      const targets = sk.target === "all"
        ? state.enemies.map((e, i) => ({ e, i })).filter(x => x.e.hp > 0)
        : (chosenIdx >= 0 ? [{ e: state.enemies[chosenIdx], i: chosenIdx }] : []);
      h.ox = sk.dmgType === "PHYS" ? 62 : 24; h.sx = 1.2; h.sy = 0.88;
      if (sk.selfWardArmorRatio) {
        const sw = Math.round(st.armor * sk.selfWardArmorRatio * (st.specials.has("healAmp25") ? 1.25 : 1));
        h.ward += sw;
        addRing(hPos.x, hPos.y - 45, "#7fa6c7", 78, 4);
        addFloat(hPos.x, hPos.y - 78, `+${sw} 🛡`, "#7fa6c7", 15, "SHIELD");
      }

      let totalDealt = 0;
      for (const { e, i } of targets) {
        const ep = enemyPos(i, state.enemies.length);
        if (sk.dmgType === "MAGIC" || sk.dmgType === "TRUE") addBeam(hPos.x + 30, hPos.y - 68, ep.x, ep.y - 52, sk.dmgType === "TRUE" ? "#ebe3ca" : "#6cb6c9");

        let raw = (sk.scale === "atk" ? st.atk : st.mag) * sk.mult * state.chain;
        if (sk.kind === "BASIC" && sk.dmgType === "PHYS" && Object.values(h.gear).some(g => g && g.id === "c_maul")) raw *= 1.15;
        if (sk.dmgType === "MAGIC" && Object.values(h.gear).some(g => g && g.id === "c_rod")) raw *= 1.15;

        let gritTrue = false;
        if (h.id === "bram" && h.grit >= 4) { gritTrue = true; h.grit = 0; }
        const wasHexed = !!e.statuses.HEX;
        let reacted = false;
        const hits = sk.hits || 1;

        if (sk.meltsFrost && e.statuses.FROST) {
          reacted = true; delete e.statuses.FROST;
          SFX.shatter();
          totalDealt += hitEnemy(h, e, i, raw * 1.75 * (st.specials.has("reactAmp35") ? 1.35 : 1), "MAGIC", { heavy: true, forceCrit: true, big: true, sub: "✦ MELT CRIT", flashCol: "#e09560" });
        } else if (sk.id === "iron_verdict") {
          totalDealt += hitEnemy(h, e, i, raw, "PHYS", { heavy: true, sub: "⚔ VERDICT" });
          if (e.statuses.MARK) delete e.statuses.MARK;
          if (e.hp > 0) { await wait(135); totalDealt += hitEnemy(h, e, i, st.armor * sk.armorTrueRatio * state.chain, "TRUE", { heavy: true, big: true, sub: "◆ 80% ARMOR" }); }
        } else if (sk.id === "astral_rift") {
          totalDealt += hitEnemy(h, e, i, raw, "MAGIC", { heavy: true, sub: "✦ RIFT" });
          if (e.statuses.MARK) delete e.statuses.MARK;
          if (e.hp > 0) {
            const stacks = Math.max(1, Object.values(e.statuses).reduce((a, b) => a + b, 0));
            await wait(135);
            totalDealt += hitEnemy(h, e, i, stacks * st.mag * sk.perStatusMagRatio * state.chain, "TRUE", { heavy: true, big: true, sub: `◆ RIFT ×${stacks}` });
          }
        } else {
          for (let hi = 0; hi < hits; hi++) {
            if (e.hp <= 0) break;
            if (hi > 0) {
              h.ox = sk.dmgType === "PHYS" ? 56 : 20;
              await wait(135);
            }
            totalDealt += hitEnemy(h, e, i, raw, sk.dmgType, { heavy: sk.heavy, sub: hits > 1 ? `HIT ${hi + 1}/${hits}` : undefined });
            if (hi === 0 && e.statuses.MARK) delete e.statuses.MARK;
          }
        }

        if (sk.shattersFrost && e.statuses.FROST && e.hp > 0) {
          reacted = true; delete e.statuses.FROST;
          await wait(125); SFX.shatter();
          totalDealt += hitEnemy(h, e, i, st.atk * 1.2 * (st.specials.has("reactAmp35") ? 1.35 : 1) * state.chain, "TRUE", { heavy: true, big: true, sub: "◆ SHATTER" });
        }
        if (gritTrue && e.hp > 0) { await wait(115); totalDealt += hitEnemy(h, e, i, Math.round(raw * hits * 0.35), "TRUE", { big: true, sub: "◆ IRON GRIT" }); }
        if (h.id === "lyra" && (reacted || wasHexed) && e.hp > 0) {
          await wait(115); state.aether = Math.min(state.maxAether, state.aether + 1);
          totalDealt += hitEnemy(h, e, i, st.mag * 0.45, "TRUE", { sub: "ECHO +1 AETHER" });
        }

        if (e.statuses.MARK) delete e.statuses.MARK;
        if (e.hp > 0 && sk.apply) sk.apply.forEach(s => { e.statuses[s] = (s === "BURN" || s === "BLEED") ? Math.min(5, (e.statuses[s] || 0) + 1) : 2; });
        if (e.hp > 0) hitPoise(h, e, i, sk.poise);
      }

      if (sk.healLowestMagRatio) {
        const aliveH = state.heroes.map((hr, hi) => ({ hr, hi, pct: hr.hp / getHeroStats(hr).maxHp })).filter(x => x.hr.hp > 0);
        if (aliveH.length) {
          aliveH.sort((a, b) => a.pct - b.pct);
          const { hr, hi } = aliveH[0];
          const amp = st.specials.has("healAmp25") ? 1.25 : 1;
          const hm = Object.values(hr.gear).some(g => g && g.id === "c_brooch") ? 1.15 : 1;
          const healVal = Math.max(1, Math.round(st.mag * sk.healLowestMagRatio * amp * hm));
          hr.hp = Math.min(getHeroStats(hr).maxHp, hr.hp + healVal); hr.sanctuaryTurns = 2;
          addFloat(heroPos(hi).x, heroPos(hi).y - 72, `+${healVal} HP`, "#78b08a", 17, "+25% ARM/MR");
          if (h.id === "sola") await triggerSolaPassive(h, hIdx);
        }
      }
      if (sk.squadLifesteal && totalDealt > 0) {
        const ha = Math.max(6, Math.round(totalDealt * sk.squadLifesteal));
        state.heroes.forEach((al, ai) => { if (al.hp > 0) { al.hp = Math.min(getHeroStats(al).maxHp, al.hp + ha); al.sanctuaryTurns = 2; addFloat(heroPos(ai).x, heroPos(ai).y - 72, `+${ha} HP`, "#78b08a", 17); } });
      }
      state.chain = +(state.chain + 0.25).toFixed(2); popChain();
      syncDock(); syncUnitPlates(); await wait(260);
    }

    if (state.enemies.every(e => e.hp <= 0)) { await handleWin(); return; }
    if (state.heroes.every(hr => hr.hp <= 0 || hr.acted)) await enemyTurn();
    else { selectReadyHero(); state.busy = false; syncDock(); syncUnitPlates(); }
  };

  const enemyTurn = async () => {
    state.armedSkill = null; state.hoverTarget = null;
    state.busy = true; syncDock(); syncUnitPlates();
    const bramAtk = getHeroStats(state.heroes[0]).atk;
    const lyraMag = getHeroStats(state.heroes[1]).mag;
    for (let i = 0; i < state.enemies.length; i++) {
      const e = state.enemies[i]; if (e.hp <= 0) continue;
      if (e.statuses.BLEED) { hitEnemy(state.heroes[0], e, i, bramAtk * 0.35 * e.statuses.BLEED, "PHYS", { sub: "BLEED", noCrit: true }); await wait(210); }
      if (e.hp > 0 && e.statuses.BURN) { hitEnemy(state.heroes[1], e, i, lyraMag * 0.35 * e.statuses.BURN, "MAGIC", { sub: "BURN", noCrit: true }); await wait(210); }
      if (e.statuses.SUNDER) { e.statuses.SUNDER--; if (e.statuses.SUNDER <= 0) delete e.statuses.SUNDER; }
      if (e.statuses.HEX) { e.statuses.HEX--; if (e.statuses.HEX <= 0) delete e.statuses.HEX; }
    }
    syncUnitPlates();
    if (state.enemies.every(e => e.hp <= 0)) { await handleWin(); return; }

    for (let i = 0; i < state.enemies.length; i++) {
      const e = state.enemies[i]; if (e.hp <= 0) continue;
      const ep = enemyPos(i, state.enemies.length);
      if (e.broken) {
        e.broken = false; e.poise = e.maxPoise;
        addFloat(ep.x, ep.y - 68, "RECOVERED", "#8db4d1", 15); syncUnitPlates(); await wait(300);
      } else {
        const it = e.intent;
        const itVal = getEnemyIntentVal(e, it);
        setToast(`${e.name}: ${formatEnemyIntent(e, it)}`);
        e.ox = -42; e.sx = 1.18; e.sy = 0.88;
        if (it.type === "ward") {
          SFX.buff();
          state.enemies.forEach((al, ai) => {
            if (al.hp <= 0) return; al.ward += itVal;
            const ap = enemyPos(ai, state.enemies.length);
            addRing(ap.x, ap.y - 45, "#7fa6c7", 82, 4); addFloat(ap.x, ap.y - 74, `+${itVal} 🛡`, "#7fa6c7", 17);
          });
        } else {
          const living = state.heroes.map((h, hi) => ({ h, hi })).filter(x => x.h.hp > 0);
          let targets = living;
          if (it.type === "atk") {
            const br = living.find(x => x.h.id === "bram");
            const pick = (br && Math.random() < 0.55) ? br : living[Math.floor(Math.random() * living.length)];
            targets = pick ? [pick] : [];
          }
          if (it.dmgType === "TRUE") SFX.trueDmg(); else if (it.dmgType === "MAGIC") SFX.magic(true); else SFX.enemyHit();
          addShake(9); addHitstop(0.045);
          for (const { h, hi } of targets) {
            const hp0 = heroPos(hi), hst = getHeroStats(h);
            let dmg = itVal;
            if (it.dmgType === "PHYS") dmg = mitigate(dmg, hst.armor);
            else if (it.dmgType === "MAGIC") dmg = mitigate(dmg, hst.mr);
            dmg = Math.max(2, Math.round(dmg));
            if (h.ward > 0 && it.dmgType !== "TRUE") { const abs = Math.min(h.ward, dmg); h.ward -= abs; dmg -= abs; }
            h.hp = Math.max(0, h.hp - dmg); h.ox = -18; h.flash = 1; h.flashCol = "#c95c63"; h.shake = 9;
            if (h.id === "bram" && h.hp > 0) h.grit = Math.min(4, (h.grit || 0) + 1);
            if (hst.specials.has("kilnHeart") && h.hp > 0) h.kilnHeartStacks = Math.min(5, (h.kilnHeartStacks || 0) + 1);
            if (hst.specials.has("thorns35") && e.hp > 0) hitEnemy(h, e, i, hst.armor * 0.35, "TRUE", { sub: "◆ THORNS", noCrit: true });
            const col = it.dmgType === "TRUE" ? "#ebe3ca" : it.dmgType === "MAGIC" ? "#6cb6c9" : "#c95c63";
            addSlash(hp0.x, hp0.y - 48, col, 58, 0.7); addParts(hp0.x, hp0.y - 45, col, 11);
            addFloat(hp0.x, hp0.y - 70, dmg > 0 ? `-${dmg}` : "SHIELDED", dmg > 0 ? col : "#7fa6c7", 23, it.dmgType);
          }
        }
        e.intentIdx = (e.intentIdx + 1) % e.intents.length; e.intent = e.intents[e.intentIdx];
        syncDock(); syncUnitPlates(); await wait(440);
      }
      if (state.heroes.every(h => h.hp <= 0)) { openEnd(false); return; }
      if (state.enemies.every(en => en.hp <= 0)) { await handleWin(); return; }
    }

    state.aether = Math.min(state.maxAether, 5); state.chain = 1.0; state.eclipseUsed = false;
    const eclHolder = state.heroes.find(h => h.hp > 0 && getHeroStats(h).specials.has("eclipseAura"));
    const eclSt = eclHolder ? getHeroStats(eclHolder) : null;
    const eclWard = eclSt ? Math.round(eclSt.mag * 0.40 * (eclSt.specials.has("healAmp25") ? 1.25 : 1)) : 0;
    state.heroes.forEach((h, hi) => {
      h.acted = false; if (h.sanctuaryTurns > 0) h.sanctuaryTurns--;
      if (eclWard > 0 && h.hp > 0) { h.ward += eclWard; addFloat(heroPos(hi).x, heroPos(hi).y - 68, `+${eclWard} 🛡`, "#c9a66b", 15, "VIGIL"); }
    });
    selectReadyHero(); state.busy = false;
    setToast("Your Turn — Click any status, ARM, or MR chip to see how it scales.");
    syncDock(); syncUnitPlates();
  };

  const handleWin = async () => {
    SFX.win();
    const nd = state.node;
    if (nd.bonusShards) { state.shards += nd.bonusShards; updateTopHud(); }
    state.cleared.add(nd.id);
    await wait(800);
    if (nd.type === "BOSS") { openEnd(true); return; }

    state.chain = 1.0; state.enemies = [];
    state.heroes.forEach(h => {
      h.grit = 0; h.sanctuaryTurns = 0; h.kilnHeartStacks = 0; h.ward = 0; h.acted = false; h.statuses = {};
      const st = getHeroStats(h);
      h.hp = h.hp > 0 ? Math.min(st.maxHp, Math.round(h.hp + st.maxHp * 0.2)) : Math.round(st.maxHp * 0.4);
    });
    if (nd.dropMinRarity) openEliteLoot(nd);
    else { state.floor++; openMap(); }
  };

  // ===== SALT-LEDGER SHOP =====
  const rollStock = (grand) => {
    const pick = (r) => DATA.ITEMS.filter(i => i.rarity === r).sort(() => Math.random() - 0.5);
    const c = pick("COMMON"), r = pick("RARE"), e = pick("EPIC"), u = pick("UNIQUE");
    const arr = grand ? [c[0], c[1], r[0], r[1], e[0], e[1], u[0], u[1]] : [c[0], c[1], c[2], r[0], r[1], r[2], e[0], u[0]];
    return arr.filter(Boolean).map(item => ({ item, sold: false }));
  };

  const equipItem = (hIdx, item, refundOld = true) => {
    const h = state.heroes[hIdx];
    const old = h.gear[item.slot];
    if (old && refundOld) state.shards += Math.round(old.cost * 0.5);
    const prev = getHeroStats(h).maxHp;
    h.gear[item.slot] = item;
    const next = getHeroStats(h).maxHp;
    if (next > prev) h.hp += (next - prev);
    else h.hp = Math.min(h.hp, next);
  };

  const openShop = (grand = false) => {
    state.mode = "SHOP"; closeOverlays(); updateTopHud();
    state.shopStock = rollStock(grand); state.rerollCost = 30;
    document.getElementById("brokerAva").src = assetUrl("broker");
    const q = DATA.lore.quotes;
    document.getElementById("brokerQuip").textContent = q[Math.floor(Math.random() * q.length)];
    renderShop();
    document.getElementById("shopOverlay").classList.add("open");
  };

  const renderShop = () => {
    updateTopHud();
    const shRow = document.getElementById("shopHeroes");
    shRow.innerHTML = "";
    state.heroes.forEach((h, i) => {
      const st = getHeroStats(h);
      const b = document.createElement("button");
      b.className = `sh-btn ${i === state.shopHero ? "active" : ""}`;
      b.innerHTML = `<img src="${assetUrl(h.portrait)}" alt="${h.name}" /><span>${h.name}</span><span style="opacity:0.7;font-size:10px">ATK ${st.atk} · MAG ${st.mag} · ARM ${st.armor}</span>`;
      b.onclick = () => { state.shopHero = i; SFX.ui(); renderShop(); };
      shRow.appendChild(b);
    });

    const grid = document.getElementById("shopGrid");
    grid.innerHTML = "";
    const targetH = state.heroes[state.shopHero];
    const rarCol = { COMMON: "var(--common)", RARE: "var(--rare)", EPIC: "var(--epic)", UNIQUE: "var(--unique)" };
    const statLbl = { maxHp: "HP", atk: "ATK", mag: "MAG", armor: "ARM", mr: "MR", crit: "CRIT" };

    state.shopStock.forEach(entry => {
      const it = entry.item;
      const old = targetH.gear[it.slot];
      const refund = old ? Math.round(old.cost * 0.5) : 0;
      const net = Math.max(0, it.cost - refund);
      const canBuy = !entry.sold && state.shards >= net;

      const card = document.createElement("div");
      card.className = `relic-card ${entry.sold ? "sold" : ""}`;
      card.style.borderTopColor = rarCol[it.rarity];
      const statTags = Object.entries(it.stats).map(([k, v]) => `<span class="rc-stat">+${k === "crit" ? Math.round(v * 100) + "%" : v} ${statLbl[k]}</span>`).join("");
      card.innerHTML = `
        <div>
          <div class="rc-top">
            <div class="rc-ico">${ICONS[it.icon] || ICONS.relic}</div>
            <div>
              <div class="rc-name" style="color:${rarCol[it.rarity]}">${it.name}</div>
              <div class="rc-rar">${it.rarity} · ${it.slot.toUpperCase()}</div>
            </div>
          </div>
          <div class="rc-stats" style="margin-top:6px">${statTags}</div>
          <div class="rc-eff" style="margin-top:5px">${formatRichText(it.eff)}</div>
        </div>
        <button class="buy-btn" ${canBuy ? "" : "disabled"}>
          <span>${entry.sold ? "EQUIPPED" : old ? `Swap (${targetH.name})` : `Buy (${targetH.name})`}</span>
          <span>${entry.sold ? "✓" : `◆ ${net}`}</span>
        </button>
      `;
      card.querySelector(".buy-btn").onclick = () => {
        if (!canBuy) return;
        state.shards -= it.cost; equipItem(state.shopHero, it, true);
        entry.sold = true; SFX.buy(); renderShop();
      };
      grid.appendChild(card);
    });

    const rr = document.getElementById("rerollBtn");
    rr.disabled = state.shards < state.rerollCost;
    rr.textContent = `↻ Reroll ◆ ${state.rerollCost}`;
    document.getElementById("healBtn").disabled = state.shards < 40;
  };

  document.getElementById("rerollBtn").onclick = () => {
    if (state.shards < state.rerollCost) return;
    state.shards -= state.rerollCost; state.rerollCost += 15;
    state.shopStock = rollStock(state.node?.grand); SFX.ui(); renderShop();
  };
  document.getElementById("healBtn").onclick = () => {
    if (state.shards < 40) return;
    state.shards -= 40;
    state.heroes.forEach(h => { const st = getHeroStats(h); h.hp = Math.min(st.maxHp, Math.round(h.hp + st.maxHp * 0.45)); });
    SFX.buff(); renderShop();
  };
  document.getElementById("leaveShopBtn").onclick = () => {
    SFX.ui(); if (state.node) state.cleared.add(state.node.id);
    state.floor++; openMap();
  };

  // ===== SHRINE & ELITE LOOT =====
  const openShrine = () => {
    state.mode = "SHRINE"; closeOverlays(); updateTopHud();
    document.getElementById("shrineTitle").textContent = "QUIET CAIRN SANCTUARY";
    const grid = document.getElementById("shrineGrid");
    grid.innerHTML = "";
    [
      { t: "Mend the Party", d: "Restore 55% Max HP to Bram, Lyra, and Sola.", fn: () => {
        state.heroes.forEach(h => { const st = getHeroStats(h); h.hp = Math.min(st.maxHp, Math.round(h.hp + st.maxHp * 0.55)); }); SFX.buff();
      }},
      { t: "Temper Weapons & Wards", d: "Permanently grant +6 ATK, +6 MAG, +6 ARMOR, and +6 MR to all heroes.", fn: () => {
        state.heroes.forEach(h => { h.bonusAtk += 6; h.bonusMag += 6; h.bonusArmor += 6; h.bonusMr += 6; }); SFX.buy();
      }},
      { t: "Crack Saltglass Vein", d: "Harvest +140 ◆ Saltglass for the Salt-Ledger Exchange.", fn: () => {
        state.shards += 140; SFX.saltChime(2);
      }}
    ].forEach(o => {
      const b = document.createElement("button");
      b.className = "choice-card";
      b.innerHTML = `<b style="color:var(--brass);font-size:14px">${o.t}</b><div style="font-size:12px;color:#c9d1dc;line-height:1.4">${formatRichText(o.d)}</div>`;
      b.onclick = () => { o.fn(); if (state.node) state.cleared.add(state.node.id); state.floor++; openMap(); };
      grid.appendChild(b);
    });
    document.getElementById("shrineOverlay").classList.add("open");
  };

  const openEliteLoot = (nd) => {
    state.mode = "SHRINE"; closeOverlays(); updateTopHud();
    document.getElementById("shrineTitle").textContent = `ELITE SPOILS (+${nd.bonusShards} ◆) — CLAIM ONE RELIC`;
    const pool = DATA.ITEMS.filter(it => nd.dropMinRarity === "EPIC" ? (it.rarity === "EPIC" || it.rarity === "UNIQUE") : (it.rarity === "RARE" || it.rarity === "EPIC"));
    const grid = document.getElementById("shrineGrid");
    grid.innerHTML = "";
    pool.sort(() => Math.random() - 0.5).slice(0, 3).forEach(it => {
      const c = document.createElement("div");
      c.className = "choice-card";
      c.style.borderTop = `3px solid var(--${it.rarity.toLowerCase()})`;
      c.innerHTML = `
        <div class="rc-top"><div class="rc-ico">${ICONS[it.icon]}</div><div><b style="color:var(--${it.rarity.toLowerCase()})">${it.name}</b><div class="rc-rar">${it.rarity} · ${it.slot.toUpperCase()}</div></div></div>
        <div style="font-size:11.5px;color:#c9d1dc;line-height:1.38">${formatRichText(it.eff)}</div>
        <div style="display:flex;gap:5px;margin-top:auto">
          ${state.heroes.map((hr, hi) => `<button class="svc-btn" data-hi="${hi}" style="flex:1">${hr.name}</button>`).join("")}
        </div>
      `;
      c.querySelectorAll("button").forEach(btn => {
        btn.onclick = () => { equipItem(Number(btn.dataset.hi), it, false); SFX.buy(); state.floor++; openMap(); };
      });
      grid.appendChild(c);
    });
    document.getElementById("shrineOverlay").classList.add("open");
  };

  // ===== BAG / ROSTER =====
  const toggleBag = () => {
    const el = document.getElementById("bagOverlay");
    if (el.classList.contains("open")) { el.classList.remove("open"); return; }
    const g = document.getElementById("bagGrid");
    g.innerHTML = "";
    state.heroes.forEach(h => {
      const st = getHeroStats(h);
      const card = document.createElement("div");
      card.className = "bag-card";
      card.style.borderTopColor = h.color;
      card.innerHTML = `
        <div class="bag-head">
          <img src="${assetUrl(h.portrait)}" alt="${h.name}" />
          <div><b style="color:${h.color};font-size:14.5px">${h.name}</b><div style="font-size:11px;color:var(--muted)">${h.title} · ${h.role}</div></div>
        </div>
        <div class="bag-stats">
          <div class="bag-cell">HP<b>${Math.ceil(h.hp)}/${st.maxHp}</b></div>
          <div class="bag-cell" data-kw="PHYSICAL" style="color:var(--c-phys)">ATK<b>${st.atk}</b></div>
          <div class="bag-cell" data-kw="MAGIC" style="color:var(--c-magic)">MAG<b>${st.mag}</b></div>
          <div class="bag-cell" data-kw="ARMOR" style="color:var(--c-sunder)">ARMOR<b>${st.armor}</b></div>
          <div class="bag-cell" data-kw="MR" style="color:var(--c-magic)">MR<b>${st.mr}</b></div>
          <div class="bag-cell">CRIT<b>${Math.round(st.crit * 100)}%</b></div>
        </div>
        <div style="font-size:11px;color:#cfd6df;background:#171c24;padding:6px 8px;border-radius:6px;line-height:1.4">
          <b style="color:var(--brass)">${h.passive.name}:</b> ${formatRichText(h.passive.desc)}
        </div>
        ${["weapon", "armor", "relic"].map(sl => {
          const it = h.gear[sl];
          return `<div class="bag-slot"><b style="text-transform:uppercase;opacity:0.65">${sl}:</b> ${it ? `<b style="color:var(--${it.rarity.toLowerCase()})">${it.name}</b>` : `<span style="opacity:0.45">Empty</span>`}</div>`;
        }).join("")}
      `;
      g.appendChild(card);
    });
    el.classList.add("open");
  };

  const openEnd = (won) => {
    state.mode = won ? "WIN" : "LOSE"; closeOverlays(); updateTopHud();
    document.getElementById("endTitle").textContent = won ? "THE PALE SOVEREIGN FALLS" : `FALLEN ON FLOOR ${state.floor}`;
    document.getElementById("endSub").innerHTML = formatRichText(won
      ? `Bram, Lyra, and Sola conquered the Pale Spire with ◆ ${state.shards} Saltglass remaining.`
      : "Tip: Use SUNDER against high-ARMOR Wardens, HEX against high-MR Cantors, and FROST + Quake Maul for SHATTER TRUE DMG.");
    document.getElementById("endOverlay").classList.add("open");
  };

  // ===== INIT =====
  const initRun = () => {
    state.floor = 1; state.cleared = new Set(); state.shards = 65; state.enemies = [];
    state.heroes = DATA.HEROES.map(makeHero);
    codexEl.classList.remove("open");
    openMap();
  };

  document.getElementById("floorIco").innerHTML = ICONS.tower;
  document.getElementById("saltIco").innerHTML = ICONS.salt;
  document.getElementById("codexBtn").innerHTML = ICONS.codex;
  document.getElementById("bagBtn").innerHTML = ICONS.bag;
  document.getElementById("sfxBtn").innerHTML = ICONS.soundOn;
  document.getElementById("restartBtn").innerHTML = ICONS.restart;
  document.getElementById("endBtn").innerHTML = `${ICONS.endTurn}<span>END</span>`;

  document.getElementById("codexBtn").onclick = (ev) => {
    ev.stopPropagation();
    if (codexEl.classList.contains("open")) codexEl.classList.remove("open");
    else openCodex("PHYSICAL");
  };
  document.getElementById("bagBtn").onclick = () => { SFX.ui(); toggleBag(); };
  document.getElementById("closeBagBtn").onclick = () => { SFX.ui(); document.getElementById("bagOverlay").classList.remove("open"); };
  document.getElementById("sfxBtn").onclick = (e) => { const on = SFX.toggle(); e.currentTarget.innerHTML = on ? ICONS.soundOn : ICONS.soundOff; };
  document.getElementById("restartBtn").onclick = () => { SFX.ui(); initRun(); };
  document.getElementById("endBtn").onclick = () => { if (state.mode === "COMBAT" && !state.busy) enemyTurn(); };
  document.getElementById("endAgainBtn").onclick = () => { SFX.ui(); initRun(); };

  window.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape") {
      if (codexEl.classList.contains("open")) { codexEl.classList.remove("open"); return; }
      if (state.armedSkill) { cancelAim(); return; }
      return;
    }
    if (state.mode !== "COMBAT" || state.busy) return;
    if (["1", "2", "3", "4"].includes(ev.key)) armSkill(state.selectedHero, Number(ev.key) - 1);
    else if (ev.code === "Space") { ev.preventDefault(); enemyTurn(); }
    else if (ev.key === "Tab") {
      ev.preventDefault();
      const alive = state.enemies.map((e, i) => ({ e, i })).filter(x => x.e.hp > 0);
      if (alive.length) {
        const curIdx = state.inspected?.type === "enemy" ? alive.findIndex(x => x.i === state.inspected.idx) : -1;
        inspectUnit("enemy", alive[(curIdx + 1) % alive.length].i);
      }
    }
  });

  resize();
  loadAssets().then(() => {
    initRun();
    requestAnimationFrame(loop);
  });
})();
