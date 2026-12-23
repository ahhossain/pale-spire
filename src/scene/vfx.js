import * as THREE from "three";

// Optimized 3D VFX Engine + Procedural WebAudio SFX
// Zero dynamic PointLight add/remove (eliminates WebGL shader recompilation freezes!)

export const SFX = (() => {
  let ac = null, muted = false;
  const ctx = () => {
    if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === "suspended") ac.resume();
    return ac;
  };
  const tone = (type, f1, f2, dur, vol, delay = 0) => {
    if (muted) return;
    try {
      const c = ctx(), t0 = c.currentTime + delay;
      const o = c.createOscillator(), g = c.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f1, t0);
      o.frequency.exponentialRampToValueAtTime(Math.max(25, f2), t0 + dur);
      g.gain.setValueAtTime(vol, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      o.connect(g); g.connect(c.destination);
      o.start(t0); o.stop(t0 + dur + 0.02);
    } catch {}
  };
  return {
    toggle() { muted = !muted; return !muted; },
    isMuted() { return muted; },
    ui() { tone("triangle", 520, 680, 0.055, 0.06); },
    forge() { tone("triangle", 320, 640, 0.16, 0.11); tone("sine", 780, 1180, 0.22, 0.07, 0.05); },
    phys(heavy) { tone("sawtooth", heavy ? 155 : 225, 42, heavy ? 0.24 : 0.14, heavy ? 0.17 : 0.12); },
    magic(heavy) { tone("triangle", heavy ? 540 : 660, 220, heavy ? 0.25 : 0.16, 0.11); tone("sine", 940, 1280, 0.14, 0.06, 0.04); },
    lightning() { tone("sawtooth", 920, 210, 0.14, 0.11); tone("square", 1400, 480, 0.11, 0.05, 0.03); },
    poison() { tone("sine", 420, 280, 0.12, 0.08); tone("triangle", 620, 340, 0.1, 0.05, 0.04); },
    trueDmg() { tone("sine", 980, 1420, 0.16, 0.11); tone("triangle", 200, 75, 0.26, 0.14, 0.02); },
    shatter() { [1120, 1460, 1820].forEach((f, i) => tone("triangle", f, f * 0.55, 0.13, 0.09, i * 0.025)); },
    poiseBreak() { tone("sawtooth", 190, 46, 0.34, 0.17); tone("triangle", 640, 960, 0.22, 0.1, 0.04); },
    buff() { tone("sine", 420, 630, 0.16, 0.08); tone("sine", 630, 860, 0.2, 0.07, 0.07); },
    enemyHit() { tone("square", 130, 48, 0.18, 0.12); },
    win() { [440, 554, 659, 880].forEach((f, i) => tone("triangle", f, f, 0.24, 0.1, i * 0.08)); }
  };
})();

export class VfxEngine {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.particles = [];
    this.rings = [];
    this.slashes = [];
    this.bolts = [];
    this.shake = 0;
    this.cameraPunch = 0;
    this.punchTarget = new THREE.Vector3();

    this.diamondGeo = new THREE.OctahedronGeometry(0.11, 0);
    this.ringGeo = new THREE.RingGeometry(0.65, 0.88, 24);
    this.slashGeo = new THREE.RingGeometry(0.62, 1.0, 16, 1, -0.9, 1.8);
    this.flashGeo = new THREE.SphereGeometry(0.32, 8, 6);
  }

  addShake(amt) {
    this.shake = Math.max(this.shake, amt);
  }

  addCameraPunch(worldPos, strength = 0.25) {
    this.cameraPunch = Math.max(this.cameraPunch, strength);
    this.punchTarget.copy(worldPos);
  }

  spawnBurst(pos, hex, count = 12, speed = 4.6, spreadY = 3.2) {
    const n = Math.min(16, count);
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(this.diamondGeo, new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 1 }));
      m.position.copy(pos);
      const s = 0.55 + Math.random() * 1.0;
      m.scale.set(s * 0.7, s * 1.35, s * 0.7);
      const a = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.65) * speed;
      this.group.add(m);
      this.particles.push({
        mesh: m,
        vx: Math.cos(a) * spd,
        vy: 1.4 + Math.random() * spreadY,
        vz: Math.sin(a) * spd,
        rotSpeed: (Math.random() - 0.5) * 14,
        life: 0,
        dur: 0.32 + Math.random() * 0.3
      });
    }
  }

  spawnRing(pos, hex, maxRadius = 2.4, dur = 0.36) {
    const mesh = new THREE.Mesh(
      this.ringGeo,
      new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(pos.x, 0.08, pos.z);
    mesh.scale.setScalar(0.25);
    this.group.add(mesh);
    this.rings.push({ mesh, maxRadius, life: 0, dur });
  }

  spawnSlash(pos, hex, radius = 1.25, tilt = 0.35) {
    const mesh = new THREE.Mesh(
      this.slashGeo,
      new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false })
    );
    mesh.position.copy(pos);
    mesh.scale.setScalar(radius);
    mesh.rotation.set(Math.PI / 2 + tilt, (Math.random() - 0.5) * 0.8, -0.6);
    this.group.add(mesh);
    this.slashes.push({ mesh, baseScale: radius, life: 0, dur: 0.22 });
  }

  spawnLightning(fromPos, toPos, hex = "#84e4f7", segments = 7, dur = 0.24) {
    const pts = [];
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const p = new THREE.Vector3().lerpVectors(fromPos, toPos, t);
      if (i > 0 && i < segments) {
        p.x += (Math.random() - 0.5) * 0.5;
        p.y += (Math.random() - 0.5) * 0.4 + Math.sin(t * Math.PI) * 0.32;
        p.z += (Math.random() - 0.5) * 0.5;
      }
      pts.push(p);
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(curve, segments * 2, 0.055, 5, false),
      new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 1 })
    );
    const flash = new THREE.Mesh(
      this.flashGeo,
      new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.75, depthWrite: false })
    );
    flash.position.copy(toPos);
    this.group.add(tube, flash);
    this.bolts.push({ mesh: tube, flash, life: 0, dur });
  }

  spawnBeam(fromPos, toPos, hex = "#e8be6a", dur = 0.22) {
    const curve = new THREE.LineCurve3(fromPos, toPos);
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 3, 0.065, 5, false),
      new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.95 })
    );
    const flash = new THREE.Mesh(
      this.flashGeo,
      new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.7, depthWrite: false })
    );
    flash.position.copy(toPos);
    this.group.add(tube, flash);
    this.bolts.push({ mesh: tube, flash, life: 0, dur });
  }

  spawnForgeSwirl(centerPos) {
    SFX.forge();
    this.spawnRing(centerPos, "#e8be6a", 2.1, 0.44);
    this.spawnBurst(centerPos.clone().add(new THREE.Vector3(0, 1.0, 0)), "#f0c86e", 14, 3.4, 3.6);
  }

  update(dt) {
    if (this.shake > 0.005) this.shake *= Math.pow(0.0008, dt);
    else this.shake = 0;

    if (this.cameraPunch > 0.005) this.cameraPunch *= Math.pow(0.012, dt);
    else this.cameraPunch = 0;

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.dur) {
        this.group.remove(p.mesh);
        p.mesh.material.dispose();
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= 11.5 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      if (p.mesh.position.y < 0.06) {
        p.mesh.position.y = 0.06;
        p.vy *= -0.4;
        p.vx *= 0.65;
        p.vz *= 0.65;
      }
      p.mesh.rotation.y += p.rotSpeed * dt;
      p.mesh.material.opacity = 1 - p.life / p.dur;
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life += dt;
      if (r.life >= r.dur) {
        this.group.remove(r.mesh);
        r.mesh.material.dispose();
        this.rings.splice(i, 1);
        continue;
      }
      const u = r.life / r.dur;
      const sc = 0.25 + (r.maxRadius - 0.25) * (1 - Math.pow(1 - u, 3));
      r.mesh.scale.setScalar(sc);
      r.mesh.material.opacity = (1 - u) * 0.9;
    }

    for (let i = this.slashes.length - 1; i >= 0; i--) {
      const s = this.slashes[i];
      s.life += dt;
      if (s.life >= s.dur) {
        this.group.remove(s.mesh);
        s.mesh.material.dispose();
        this.slashes.splice(i, 1);
        continue;
      }
      const u = s.life / s.dur;
      s.mesh.rotation.z += dt * 7.5;
      s.mesh.scale.setScalar(s.baseScale * (1 + u * 0.32));
      s.mesh.material.opacity = 1 - u;
    }

    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.life += dt;
      if (b.life >= b.dur) {
        this.group.remove(b.mesh, b.flash);
        b.mesh.geometry.dispose();
        b.mesh.material.dispose();
        b.flash.material.dispose();
        this.bolts.splice(i, 1);
        continue;
      }
      const a = 1 - b.life / b.dur;
      b.mesh.material.opacity = a;
      b.flash.material.opacity = a * 0.7;
      b.flash.scale.setScalar(1 + (1 - a) * 1.4);
    }
  }
}
