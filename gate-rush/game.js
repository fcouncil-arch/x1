(() => {
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const overlay = document.getElementById("overlay");
  const overlayLede = document.getElementById("overlay-lede");
  const overlayFine = document.getElementById("overlay-fine");
  const playBtn = document.getElementById("play-btn");
  const hud = document.getElementById("hud");
  const levelPill = document.getElementById("level-pill");
  const countPill = document.getElementById("count-pill");
  const hint = document.getElementById("hint");
  const healthFill = document.getElementById("health-bar-fill");
  const healthLabel = document.getElementById("health-bar-label");
  const bossBar = document.getElementById("boss-bar");
  const bossBarFill = document.getElementById("boss-bar-fill");
  const bossBarLabel = document.getElementById("boss-bar-label");

  const STORAGE_KEY = "gate-rush-best";
  const TRACK_HALF = 2.35;
  const LANE = 1.35;
  const CAM_AHEAD = 5.6;
  const FOCAL = 610;
  const HORIZON = 0.15;
  const CAM_HEIGHT = 7.4;
  const PLAYER_Z = 1.35;

  const GUNS = [
    { name: "Pistol", damage: 1, rate: 0.38, pellets: 1, spread: 0, color: "#ffe27a" },
    { name: "Rifle", damage: 2, rate: 0.26, pellets: 1, spread: 0, color: "#9be7ff" },
    { name: "Shotgun", damage: 2, rate: 0.42, pellets: 3, spread: 0.22, color: "#ffb15a" },
    { name: "Laser", damage: 4, rate: 0.16, pellets: 1, spread: 0, color: "#ff6ad5" },
  ];

  const LEVELS = [
    {
      name: "The Choice",
      bossHp: 300,
      waves: [
        { at: 0.4, count: 10, hp: 6, speed: 1.7 },
        { at: 6.2, count: 14, hp: 8, speed: 1.85 },
        { at: 11.5, count: 16, hp: 10, speed: 2.0 },
      ],
      pickups: pickupRows(4.2, 2.3, 8, soldier(1), soldier(99)),
    },
    {
      name: "Better Guns",
      bossHp: 420,
      waves: [
        { at: 1, count: 10, hp: 5, speed: 2.7 },
        { at: 7, count: 14, hp: 6, speed: 2.9 },
        { at: 13, count: 18, hp: 7, speed: 3.1 },
      ],
      pickups: [
        ...pickupRows(3.8, 2.6, 3, soldier(4), soldier(12)),
        pickup(11.2, -1.35, gunPickup(1)),
        pickup(11.2, 1.35, power("rate")),
        ...pickupRows(14, 2.5, 3, soldier(6), gunPickup(2)),
      ],
    },
    {
      name: "Red Carpet",
      bossHp: 560,
      waves: [
        { at: 1, count: 12, hp: 6, speed: 2.9 },
        { at: 6.5, count: 16, hp: 8, speed: 3.1 },
        { at: 12.5, count: 20, hp: 9, speed: 3.3 },
      ],
      pickups: [
        pickup(3.6, -1.35, soldier(1)),
        pickup(3.6, 1.35, soldier(99)),
        pickup(6.4, -1.35, power("damage")),
        pickup(6.4, 1.35, gunPickup(1)),
        pickup(9.2, -1.35, soldier(8)),
        pickup(9.2, 1.35, soldier(20)),
        pickup(12, -1.35, gunPickup(2)),
        pickup(12, 1.35, power("rate")),
        pickup(14.8, -1.35, soldier(10)),
        pickup(14.8, 1.35, gunPickup(3)),
      ],
    },
    {
      name: "Hold the Lane",
      bossHp: 740,
      waves: [
        { at: 0.8, count: 14, hp: 8, speed: 3.1 },
        { at: 6, count: 18, hp: 10, speed: 3.3 },
        { at: 11.5, count: 22, hp: 12, speed: 3.5 },
      ],
      pickups: [
        pickup(3.4, -1.35, soldier(6)),
        pickup(3.4, 1.35, gunPickup(1)),
        pickup(6.2, -1.35, power("rate")),
        pickup(6.2, 1.35, soldier(16)),
        pickup(9, -1.35, gunPickup(2)),
        pickup(9, 1.35, power("damage")),
        pickup(11.8, -1.35, soldier(12)),
        pickup(11.8, 1.35, gunPickup(3)),
        pickup(14.6, -1.35, power("heal")),
        pickup(14.6, 1.35, soldier(24)),
      ],
    },
    {
      name: "Final Gate",
      bossHp: 999,
      waves: [
        { at: 0.8, count: 16, hp: 10, speed: 3.3 },
        { at: 6, count: 20, hp: 12, speed: 3.5 },
        { at: 11.2, count: 24, hp: 14, speed: 3.7 },
      ],
      pickups: [
        pickup(3.2, -1.35, gunPickup(1)),
        pickup(3.2, 1.35, soldier(18)),
        pickup(6, -1.35, soldier(8)),
        pickup(6, 1.35, power("damage")),
        pickup(8.8, -1.35, gunPickup(2)),
        pickup(8.8, 1.35, power("rate")),
        pickup(11.6, -1.35, soldier(20)),
        pickup(11.6, 1.35, gunPickup(3)),
        pickup(14.4, -1.35, power("heal")),
        pickup(14.4, 1.35, soldier(30)),
      ],
    },
  ];

  const state = {
    mode: "title",
    levelIndex: 0,
    soldiers: 1,
    gunIndex: 0,
    damageBonus: 0,
    rateBonus: 0,
    hp: 100,
    maxHp: 100,
    x: 0,
    targetX: 0,
    time: 0,
    fireCooldown: 0,
    boss: null,
    bossSpawned: false,
    monsters: [],
    pickups: [],
    bullets: [],
    pops: [],
    particles: [],
    waves: [],
    shake: 0,
    flash: 0,
    best: loadBest(),
    pointer: null,
    width: 0,
    height: 0,
    dpr: 1,
  };

  const audio = {
    ctx: null,
    unlock() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) this.ctx = new AC();
      }
      if (this.ctx && this.ctx.state === "suspended") this.ctx.resume();
    },
    tone(freq, dur, type, gain) {
      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(gain, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + dur);
    },
    shoot() {
      this.tone(640, 0.05, "square", 0.02);
    },
    hit() {
      this.tone(180, 0.06, "sawtooth", 0.025);
    },
    pickup() {
      this.tone(520, 0.1, "triangle", 0.04);
      this.tone(780, 0.12, "sine", 0.03);
    },
    hurt() {
      this.tone(120, 0.16, "sawtooth", 0.04);
    },
    win() {
      this.tone(523, 0.12, "triangle", 0.05);
      setTimeout(() => this.tone(784, 0.18, "triangle", 0.05), 120);
    },
    lose() {
      this.tone(160, 0.28, "sawtooth", 0.04);
    },
  };

  function soldier(v) {
    return { kind: "soldier", v, label: `+${v}` };
  }
  function gunPickup(index) {
    return { kind: "gun", v: index, label: GUNS[index].name };
  }
  function power(kind) {
    const labels = { rate: "Fire+", damage: "Power+", heal: "Heal" };
    return { kind: "power", v: kind, label: labels[kind] };
  }
  function pickup(z, x, item) {
    return { z, x, item };
  }
  function pickupRows(start, step, n, left, right) {
    return Array.from({ length: n }, (_, i) => [
      pickup(start + i * step, -1.35, left),
      pickup(start + i * step, 1.35, right),
    ]).flat();
  }

  function loadBest() {
    const n = Number(localStorage.getItem(STORAGE_KEY) || "1");
    return Number.isFinite(n) ? Math.max(1, Math.min(LEVELS.length, n)) : 1;
  }

  function saveBest(level) {
    state.best = Math.max(state.best, level);
    localStorage.setItem(STORAGE_KEY, String(state.best));
  }

  function currentGun() {
    return GUNS[state.gunIndex];
  }

  function resize() {
    state.dpr = Math.min(window.devicePixelRatio || 1, 2);
    state.width = window.innerWidth;
    state.height = window.innerHeight;
    canvas.width = Math.floor(state.width * state.dpr);
    canvas.height = Math.floor(state.height * state.dpr);
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
  }

  function project(x, y, z) {
    const depth = Math.max(0.85, z + CAM_AHEAD);
    const scale = FOCAL / depth;
    return {
      x: state.width / 2 + x * scale,
      y: state.height * HORIZON + (CAM_HEIGHT - y) * scale,
      scale,
      depth,
    };
  }

  function worldX() {
    return state.x * LANE;
  }

  function loadCourse(index) {
    const level = LEVELS[index];
    state.levelIndex = index;
    state.pickups = level.pickups.map((p) => ({ ...p, item: { ...p.item }, taken: false }));
    state.waves = level.waves.map((w) => ({ ...w, spawned: false }));
    state.monsters = [];
    state.bullets = [];
    state.boss = null;
    state.bossSpawned = false;
  }

  function startLevel(index) {
    loadCourse(index);
    state.mode = "play";
    state.soldiers = 1;
    state.gunIndex = 0;
    state.damageBonus = 0;
    state.rateBonus = 0;
    state.hp = 100;
    state.x = 0;
    state.targetX = 0;
    state.time = 0;
    state.fireCooldown = 0.2;
    state.pops = [];
    state.particles = [];
    state.shake = 0;
    overlay.classList.add("hidden");
    hud.classList.remove("hidden");
    bossBar.classList.add("hidden");
    hint.textContent = "Drag to move. Your squad shoots on its own.";
    syncHud();
  }

  function syncHud() {
    levelPill.textContent = `Soldiers ${state.soldiers}`;
    countPill.textContent = currentGun().name;
    const ratio = Math.max(0, state.hp / state.maxHp);
    healthFill.style.transform = `scaleX(${ratio})`;
    healthLabel.textContent = `HP ${Math.max(0, Math.ceil(state.hp))}`;
    if (state.boss) {
      bossBar.classList.remove("hidden");
      const bossRatio = Math.max(0, state.boss.hp / state.boss.maxHp);
      bossBarFill.style.transform = `scaleX(${bossRatio})`;
      bossBarLabel.textContent = String(Math.max(0, Math.ceil(state.boss.hp)));
    }
  }

  function showOverlay(kind) {
    overlay.classList.remove("hidden");
    hud.classList.add("hidden");
    const level = LEVELS[state.levelIndex];
    if (kind === "title") {
      overlayLede.textContent =
        "Monsters march toward you. Drag left or right to grab soldiers, power-ups, and better guns. Your squad shoots on its own.";
      playBtn.textContent = "Tap to play";
      overlayFine.textContent = `Best: Level ${state.best}`;
    } else if (kind === "win") {
      overlayLede.textContent = `You dropped the ${level.bossHp} health boss with ${state.soldiers} soldiers and a ${currentGun().name}.`;
      playBtn.textContent = state.levelIndex === LEVELS.length - 1 ? "Play again" : "Next level";
      overlayFine.textContent = `Cleared ${level.name}`;
    } else if (kind === "lose") {
      overlayLede.textContent = "The monsters broke through. Grab more soldiers or a better gun and try again.";
      playBtn.textContent = "Try again";
      overlayFine.textContent = `Soldiers left: ${state.soldiers}`;
    } else if (kind === "clear") {
      overlayLede.textContent = "Every wave is down. The lane is clear.";
      playBtn.textContent = "Play from Level 1";
      overlayFine.textContent = "Campaign complete";
    }
  }

  function spawnWave(wave) {
    for (let i = 0; i < wave.count; i += 1) {
      const col = i % 6;
      const row = Math.floor(i / 6);
      state.monsters.push({
        x: (col - 2.5) * 0.28,
        z: 11.5 + row * 0.62 + Math.random() * 0.25,
        hp: wave.hp,
        maxHp: wave.hp,
        speed: wave.speed,
        boss: false,
      });
    }
  }

  function spawnBoss() {
    const level = LEVELS[state.levelIndex];
    state.boss = {
      x: 0,
      z: 18,
      hp: level.bossHp,
      maxHp: level.bossHp,
      speed: 1.15,
      boss: true,
    };
    state.bossSpawned = true;
    hint.textContent = "Boss incoming";
  }

  function pop(text, color) {
    state.pops.push({ text, life: 0.8, y: 0, color });
  }

  function burst(x, z, color) {
    for (let i = 0; i < 8; i += 1) {
      state.particles.push({
        x: x + (Math.random() - 0.5) * 0.3,
        y: 0.4,
        z,
        vx: (Math.random() - 0.5) * 1.6,
        vy: 1 + Math.random(),
        vz: (Math.random() - 0.5),
        life: 0.35,
        color,
      });
    }
  }

  function collect(item) {
    if (item.kind === "soldier") {
      state.soldiers += item.v;
      pop(`+${item.v}`, "#ffe27a");
    } else if (item.kind === "gun") {
      state.gunIndex = Math.max(state.gunIndex, item.v);
      pop(GUNS[item.v].name, "#9be7ff");
    } else if (item.v === "rate") {
      state.rateBonus += 0.04;
      pop("Fire+", "#9be7ff");
    } else if (item.v === "damage") {
      state.damageBonus += 1;
      pop("Power+", "#ffb15a");
    } else if (item.v === "heal") {
      state.hp = Math.min(state.maxHp, state.hp + 30);
      pop("Heal", "#8dffb0");
    }
    audio.pickup();
    state.flash = 0.12;
  }

  function nearestTarget() {
    let best = null;
    let bestZ = Infinity;
    state.monsters.forEach((m) => {
      if (m.hp > 0 && m.z < bestZ) {
        best = m;
        bestZ = m.z;
      }
    });
    if (state.boss && state.boss.hp > 0 && state.boss.z < bestZ) best = state.boss;
    return best;
  }

  function fire() {
    const target = nearestTarget();
    if (!target) return;
    const g = currentGun();
    const damage = g.damage + state.damageBonus + Math.floor(Math.sqrt(state.soldiers));
    const origin = worldX();
    for (let i = 0; i < g.pellets; i += 1) {
      const spread = (i - (g.pellets - 1) / 2) * g.spread;
      state.bullets.push({
        x: origin + spread,
        z: PLAYER_Z + 0.4,
        tx: target.x,
        damage,
        color: g.color,
      });
    }
    audio.shoot();
  }

  function hurt(amount) {
    state.hp -= amount;
    state.shake = 10;
    state.flash = 0.16;
    audio.hurt();
    if (state.hp <= 0) {
      state.hp = 0;
      audio.lose();
      state.mode = "lose";
      showOverlay("lose");
    }
  }

  function finishWin() {
    audio.win();
    saveBest(Math.min(LEVELS.length, state.levelIndex + 2));
    if (state.levelIndex === LEVELS.length - 1) {
      state.mode = "clear";
      showOverlay("clear");
    } else {
      state.mode = "win";
      showOverlay("win");
    }
  }

  function update(dt) {
    state.time += dt;
    state.shake = Math.max(0, state.shake - dt * 28);
    state.flash = Math.max(0, state.flash - dt);
    state.pops.forEach((p) => {
      p.life -= dt;
      p.y += dt * 42;
    });
    state.pops = state.pops.filter((p) => p.life > 0);
    state.particles.forEach((p) => {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vy -= 5 * dt;
    });
    state.particles = state.particles.filter((p) => p.life > 0);

    if (state.mode !== "play") return;

    state.x += (state.targetX - state.x) * Math.min(1, dt * 12);
    state.x = Math.max(-1, Math.min(1, state.x));

    state.waves.forEach((wave) => {
      if (!wave.spawned && state.time >= wave.at) {
        wave.spawned = true;
        spawnWave(wave);
      }
    });

    const wavesDone = state.waves.every((w) => w.spawned);
    if (wavesDone && !state.bossSpawned && state.monsters.length === 0 && state.time > 13) {
      spawnBoss();
    }

    state.pickups.forEach((p) => {
      if (p.taken) return;
      p.z -= 3.4 * dt;
      if (p.z < PLAYER_Z + 0.55 && p.z > PLAYER_Z - 0.4) {
        if (Math.abs(worldX() - p.x) < 0.72) {
          p.taken = true;
          collect(p.item);
        }
      } else if (p.z < PLAYER_Z - 0.5) {
        p.taken = true;
      }
    });

    state.monsters.forEach((m) => {
      m.z -= m.speed * dt;
      if (m.z < PLAYER_Z + 0.35) {
        m.hp = 0;
        hurt(8);
      }
    });
    state.monsters = state.monsters.filter((m) => m.hp > 0);

    if (state.boss && state.boss.hp > 0) {
      state.boss.z = Math.max(4.2, state.boss.z - state.boss.speed * dt);
    }

    state.fireCooldown -= dt;
    if (state.fireCooldown <= 0) {
      fire();
      state.fireCooldown = Math.max(0.08, currentGun().rate - state.rateBonus);
    }

    state.bullets.forEach((b) => {
      b.z += 16 * dt;
      b.x += (b.tx - b.x) * Math.min(1, dt * 6);
      const hitMonster = state.monsters.find((m) => m.hp > 0 && Math.abs(m.z - b.z) < 0.45 && Math.abs(m.x - b.x) < 0.38);
      if (hitMonster) {
        hitMonster.hp -= b.damage;
        b.dead = true;
        burst(hitMonster.x, hitMonster.z, "#ffb0b0");
        audio.hit();
        return;
      }
      if (state.boss && state.boss.hp > 0 && Math.abs(state.boss.z - b.z) < 0.8 && Math.abs(state.boss.x - b.x) < 0.9) {
        state.boss.hp -= b.damage;
        b.dead = true;
        burst(state.boss.x, state.boss.z, "#ffffff");
        audio.hit();
      }
    });
    state.bullets = state.bullets.filter((b) => !b.dead && b.z < 22);

    if (state.boss && state.boss.hp <= 0) {
      state.boss.hp = 0;
      finishWin();
    }

    syncHud();
  }

  function drawSky() {
    const g = ctx.createLinearGradient(0, 0, 0, state.height);
    g.addColorStop(0, "#070b16");
    g.addColorStop(0.45, "#12192b");
    g.addColorStop(1, "#1b2233");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, state.width, state.height);
  }

  function drawGround() {
    const nearZ = -0.4;
    const farZ = 28;
    const near = project(0, 0, nearZ);
    const far = project(0, 0, farZ);
    ctx.fillStyle = "#c5c0b6";
    ctx.beginPath();
    ctx.moveTo(project(-TRACK_HALF - 1.4, 0, nearZ).x, near.y);
    ctx.lineTo(project(TRACK_HALF + 1.4, 0, nearZ).x, near.y);
    ctx.lineTo(project(TRACK_HALF + 0.4, 0, farZ).x, far.y);
    ctx.lineTo(project(-TRACK_HALF - 0.4, 0, farZ).x, far.y);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#c4122f";
    ctx.beginPath();
    ctx.moveTo(project(-0.72, 0.01, nearZ).x, project(-0.72, 0.01, nearZ).y);
    ctx.lineTo(project(0.72, 0.01, nearZ).x, project(0.72, 0.01, nearZ).y);
    ctx.lineTo(project(0.48, 0.01, farZ).x, project(0.48, 0.01, farZ).y);
    ctx.lineTo(project(-0.48, 0.01, farZ).x, project(-0.48, 0.01, farZ).y);
    ctx.closePath();
    ctx.fill();
  }

  function drawWalls() {
    for (let z = 26; z > -0.5; z -= 2) {
      drawWallSegment(-TRACK_HALF - 0.15, z);
      drawWallSegment(TRACK_HALF + 0.15, z);
    }
  }

  function drawWallSegment(x, z) {
    const bl = project(x, 0, z);
    const br = project(x, 0, z + 2);
    const tl = project(x, 1.7, z);
    const tr = project(x, 1.7, z + 2);
    ctx.fillStyle = x < 0 ? "#8d9098" : "#7f838c";
    ctx.beginPath();
    ctx.moveTo(bl.x, bl.y);
    ctx.lineTo(br.x, br.y);
    ctx.lineTo(tr.x, tr.y);
    ctx.lineTo(tl.x, tl.y);
    ctx.closePath();
    ctx.fill();
  }

  function pickupColor(item) {
    if (item.kind === "soldier" && item.v >= 50) return "#f0c43a";
    if (item.kind === "soldier") return "#2f8dff";
    if (item.kind === "gun") return "#f0c43a";
    if (item.v === "heal") return "#3ecf7a";
    return "#ff7a59";
  }

  function drawPickup(p) {
    if (p.taken || p.z < 0.2) return;
    const fill = pickupColor(p.item);
    const w = 1.05;
    const bl = project(p.x - w / 2, 0, p.z);
    const br = project(p.x + w / 2, 0, p.z);
    const tl = project(p.x - w / 2, 1.45, p.z);
    const tr = project(p.x + w / 2, 1.45, p.z);
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(bl.x, bl.y);
    ctx.lineTo(br.x, br.y);
    ctx.lineTo(tr.x, tr.y);
    ctx.lineTo(tl.x, tl.y);
    ctx.closePath();
    ctx.fill();
    const mid = project(p.x, 0.75, p.z);
    ctx.fillStyle = "#fff";
    ctx.font = `800 ${Math.max(12, mid.scale * 0.34)}px Avenir Next, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.strokeStyle = "rgba(0,0,0,0.35)";
    ctx.lineWidth = 4;
    ctx.strokeText(p.item.label, mid.x, mid.y);
    ctx.fillText(p.item.label, mid.x, mid.y);
  }

  function drawSoldier(x, z, color, scaleMul) {
    const p = project(x, 0, z);
    const s = Math.max(5, p.scale * 0.18 * (scaleMul || 1));
    ctx.fillStyle = "rgba(0,0,0,0.22)";
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + s * 1.05, s * 0.7, s * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.fillRect(p.x - s * 0.36, p.y - s * 0.1, s * 0.72, s * 0.95);
    ctx.beginPath();
    ctx.arc(p.x, p.y - s * 0.4, s * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = shade(color, -28);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - s * 0.95);
    ctx.lineTo(p.x + s * 0.26, p.y - s * 0.45);
    ctx.lineTo(p.x - s * 0.26, p.y - s * 0.45);
    ctx.closePath();
    ctx.fill();
  }

  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    const r = Math.max(0, Math.min(255, (n >> 16) + amt));
    const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
    const b = Math.max(0, Math.min(255, (n & 255) + amt));
    return `rgb(${r},${g},${b})`;
  }

  function drawSquad() {
    const visual = Math.min(18, state.soldiers);
    const cols = Math.min(6, Math.max(1, Math.ceil(Math.sqrt(visual))));
    for (let i = 0; i < visual; i += 1) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      drawSoldier(worldX() + (col - (cols - 1) / 2) * 0.2, PLAYER_Z + 0.15 + row * 0.18, "#e1262f", 0.85);
    }
    drawSoldier(worldX(), PLAYER_Z - 0.15, "#2f7dff", 1.05);
  }

  function drawMonsters() {
    state.monsters
      .slice()
      .sort((a, b) => b.z - a.z)
      .forEach((m) => drawSoldier(m.x, m.z, "#8d2230", 1.35));
  }

  function drawBoss() {
    if (!state.boss || state.boss.hp <= 0) return;
    const p = project(state.boss.x, 0, state.boss.z);
    const s = Math.max(22, p.scale * 0.5);
    ctx.fillStyle = "#d9dee8";
    ctx.fillRect(p.x - s * 0.4, p.y - s * 0.95, s * 0.8, s);
    ctx.fillStyle = "#f4f6fa";
    ctx.beginPath();
    ctx.arc(p.x, p.y - s * 1.1, s * 0.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#c81d2e";
    ctx.fillRect(p.x - s * 0.42, p.y - s * 0.55, s * 0.84, s * 0.16);
  }

  function drawBullets() {
    state.bullets.forEach((b) => {
      const p = project(b.x, 0.7, b.z);
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(4, p.scale * 0.055), 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function drawPops() {
    state.pops.forEach((p) => {
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.font = "800 28px Avenir Next, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(p.text, state.width / 2, state.height * 0.28 - p.y);
      ctx.globalAlpha = 1;
    });
    state.particles.forEach((p) => {
      const proj = project(p.x, p.y, p.z);
      ctx.globalAlpha = Math.max(0, p.life * 2);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(proj.x, proj.y, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    });
  }

  function render() {
    const shakeX = state.shake ? (Math.random() - 0.5) * state.shake : 0;
    const shakeY = state.shake ? (Math.random() - 0.5) * state.shake : 0;
    ctx.save();
    ctx.translate(shakeX, shakeY);
    drawSky();
    drawGround();
    drawWalls();
    const drawables = [];
    state.pickups.forEach((p) => drawables.push({ z: p.z, draw: () => drawPickup(p) }));
    drawables.push({ z: 20, draw: drawBoss });
    drawables.push({ z: 10, draw: drawMonsters });
    drawables.push({ z: PLAYER_Z, draw: drawSquad });
    drawables.sort((a, b) => b.z - a.z);
    drawables.forEach((d) => d.draw());
    drawBullets();
    drawPops();
    if (state.flash > 0) {
      ctx.fillStyle = "rgba(255,255,255,0.12)";
      ctx.fillRect(0, 0, state.width, state.height);
    }
    ctx.restore();
  }

  function pointerX(ev) {
    if (ev.touches && ev.touches[0]) return ev.touches[0].clientX;
    return ev.clientX;
  }

  function onPointerDown(ev) {
    audio.unlock();
    if (state.mode !== "play") return;
    state.pointer = { x: pointerX(ev), startTarget: state.targetX };
    ev.preventDefault();
  }

  function onPointerMove(ev) {
    if (!state.pointer || state.mode !== "play") return;
    const dx = pointerX(ev) - state.pointer.x;
    state.targetX = Math.max(-1, Math.min(1, state.pointer.startTarget + dx / (state.width * 0.38)));
    ev.preventDefault();
  }

  function onPointerUp() {
    state.pointer = null;
  }

  function onPlay() {
    audio.unlock();
    if (state.mode === "title" || state.mode === "clear") startLevel(0);
    else if (state.mode === "win") startLevel(Math.min(LEVELS.length - 1, state.levelIndex + 1));
    else if (state.mode === "lose") startLevel(state.levelIndex);
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.033, (now - last) / 1000);
    last = now;
    update(dt);
    render();
    requestAnimationFrame(frame);
  }

  window.addEventListener("keydown", (ev) => {
    if (ev.key === "ArrowLeft" || ev.key === "a" || ev.key === "A") {
      state.targetX = Math.max(-1, state.targetX - 0.18);
    } else if (ev.key === "ArrowRight" || ev.key === "d" || ev.key === "D") {
      state.targetX = Math.min(1, state.targetX + 0.18);
    } else if (ev.key === "Enter" || ev.key === " ") {
      if (state.mode !== "play") onPlay();
    }
  });

  playBtn.addEventListener("click", onPlay);
  canvas.addEventListener("pointerdown", onPointerDown);
  window.addEventListener("pointermove", onPointerMove);
  window.addEventListener("pointerup", onPointerUp);
  window.addEventListener("pointercancel", onPointerUp);
  window.addEventListener("resize", resize);
  document.addEventListener("touchmove", (ev) => ev.preventDefault(), { passive: false });
  document.addEventListener("gesturestart", (ev) => ev.preventDefault());

  resize();
  loadCourse(0);
  showOverlay("title");
  requestAnimationFrame(frame);

  window.GateRush = { state, startLevel, LEVELS, GUNS };
})();
