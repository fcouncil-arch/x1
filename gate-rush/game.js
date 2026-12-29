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
  const bossBar = document.getElementById("boss-bar");
  const bossBarFill = document.getElementById("boss-bar-fill");
  const bossBarLabel = document.getElementById("boss-bar-label");

  const STORAGE_KEY = "gate-rush-best";
  const TRACK_HALF = 2.35;
  const LANE = 0.74;
  const CAM_AHEAD = 5.6;
  const FOCAL = 610;
  const HORIZON = 0.15;
  const CAM_HEIGHT = 7.4;

  const LEVELS = [
    {
      name: "The Choice",
      bossHp: 300,
      speed: 9.4,
      rows: gatesEvery(14, 8.2, 8, { op: "add", v: 1 }, { op: "add", v: 99 }),
      enemies: [],
    },
    {
      name: "Safe or Greedy",
      bossHp: 220,
      speed: 10,
      rows: [
        row(12, add(10), add(40)),
        row(20, add(10), sub(25)),
        row(28, add(15), add(80)),
        row(36, add(12), sub(40)),
        row(44, add(20), add(60)),
        row(52, mul(2), add(10)),
        row(60, add(25), sub(50)),
      ],
      enemies: [{ z: 48, x: 0, count: 35 }],
    },
    {
      name: "Order Matters",
      bossHp: 480,
      speed: 10.4,
      rows: [
        row(12, add(20), add(5)),
        row(20, mul(2), add(40)),
        row(28, add(30), mul(2)),
        row(36, sub(20), add(50)),
        row(44, add(15), mul(2)),
        row(52, mul(2), sub(80)),
        row(60, add(40), add(10)),
      ],
      enemies: [
        { z: 32, x: -0.4, count: 40 },
        { z: 56, x: 0.5, count: 55 },
      ],
    },
    {
      name: "Red Carpet",
      bossHp: 700,
      speed: 11,
      rows: [
        row(11, add(1), add(99)),
        row(18, add(25), sub(30)),
        row(25, mul(2), add(20)),
        row(32, add(1), add(99)),
        row(39, sub(60), mul(2)),
        row(46, add(40), div(2)),
        row(53, mul(2), add(15)),
        row(60, add(10), add(80)),
      ],
      enemies: [
        { z: 29, x: 0, count: 70 },
        { z: 50, x: -0.2, count: 90 },
      ],
    },
    {
      name: "Final Gate",
      bossHp: 999,
      speed: 11.4,
      rows: [
        row(11, add(15), add(50)),
        row(18, mul(2), sub(40)),
        row(25, add(20), mul(2)),
        row(32, div(2), add(99)),
        row(39, mul(2), add(10)),
        row(46, sub(100), mul(2)),
        row(53, add(30), mul(2)),
        row(60, mul(2), sub(120)),
      ],
      enemies: [
        { z: 22, x: 0.3, count: 80 },
        { z: 42, x: -0.3, count: 120 },
        { z: 57, x: 0, count: 150 },
      ],
    },
  ];

  const state = {
    mode: "title",
    levelIndex: 0,
    count: 1,
    displayCount: 1,
    x: 0,
    targetX: 0,
    z: 0,
    bossHp: 300,
    bossMax: 300,
    fightTimer: 0,
    fightArmy: 0,
    shake: 0,
    flash: 0,
    flashColor: "rgba(255,255,255,0)",
    time: 0,
    best: loadBest(),
    rows: [],
    enemies: [],
    pops: [],
    particles: [],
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
    collect(big) {
      this.tone(big ? 520 : 380, 0.12, "triangle", 0.05);
      if (big) this.tone(780, 0.16, "sine", 0.04);
    },
    hurt() {
      this.tone(140, 0.18, "sawtooth", 0.04);
    },
    win() {
      this.tone(523, 0.12, "triangle", 0.05);
      setTimeout(() => this.tone(659, 0.12, "triangle", 0.05), 90);
      setTimeout(() => this.tone(784, 0.2, "triangle", 0.05), 180);
    },
    lose() {
      this.tone(220, 0.2, "sawtooth", 0.04);
      setTimeout(() => this.tone(140, 0.28, "sawtooth", 0.04), 120);
    },
  };

  function add(v) {
    return { op: "add", v };
  }
  function sub(v) {
    return { op: "sub", v };
  }
  function mul(v) {
    return { op: "mul", v };
  }
  function div(v) {
    return { op: "div", v };
  }
  function row(z, left, right) {
    return { z, left, right };
  }
  function gatesEvery(start, step, n, left, right) {
    return Array.from({ length: n }, (_, i) => row(start + i * step, left, right));
  }

  function loadBest() {
    const n = Number(localStorage.getItem(STORAGE_KEY) || "1");
    return Number.isFinite(n) ? Math.max(1, Math.min(LEVELS.length, n)) : 1;
  }

  function saveBest(level) {
    state.best = Math.max(state.best, level);
    localStorage.setItem(STORAGE_KEY, String(state.best));
  }

  function gateLabel(gate) {
    if (gate.op === "add") return `+${gate.v}`;
    if (gate.op === "sub") return `-${gate.v}`;
    if (gate.op === "mul") return `x${gate.v}`;
    return `÷${gate.v}`;
  }

  function gateTone(gate) {
    if (gate.op === "add" && gate.v >= 50) return "gold";
    if (gate.op === "mul") return "gold";
    if (gate.op === "add") return "blue";
    return "red";
  }

  function applyGate(gate) {
    const before = state.count;
    if (gate.op === "add") state.count += gate.v;
    else if (gate.op === "sub") state.count = Math.max(0, state.count - gate.v);
    else if (gate.op === "mul") state.count *= gate.v;
    else state.count = Math.max(0, Math.floor(state.count / gate.v));
    const delta = state.count - before;
    spawnPop(delta);
    const big = Math.abs(delta) >= 40 || gate.op === "mul";
    state.flash = 0.18;
    state.flashColor = delta >= 0 ? "rgba(255, 220, 90, 0.18)" : "rgba(255, 70, 70, 0.2)";
    state.shake = big ? 10 : 5;
    if (delta >= 0) audio.collect(big);
    else audio.hurt();
    burst(delta >= 0 ? "#ffd24a" : "#ff5a5a");
  }

  function spawnPop(delta) {
    state.pops.push({
      text: `${delta >= 0 ? "+" : ""}${delta}`,
      life: 0.9,
      y: 0,
      color: delta >= 0 ? "#ffe27a" : "#ff8a8a",
    });
  }

  function burst(color) {
    for (let i = 0; i < 14; i += 1) {
      state.particles.push({
        x: state.x + (Math.random() - 0.5) * 0.8,
        y: 0.4 + Math.random() * 0.8,
        z: state.z + 1.2,
        vx: (Math.random() - 0.5) * 2.4,
        vy: 1.2 + Math.random() * 2,
        vz: (Math.random() - 0.5) * 1.4,
        life: 0.45 + Math.random() * 0.25,
        color,
      });
    }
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
    const depth = Math.max(0.85, z - state.z + CAM_AHEAD);
    const scale = FOCAL / depth;
    return {
      x: state.width / 2 + x * scale,
      y: state.height * HORIZON + (CAM_HEIGHT - y) * scale,
      scale,
      depth,
    };
  }

  function loadCourse(index) {
    const level = LEVELS[index];
    state.levelIndex = index;
    state.bossHp = level.bossHp;
    state.bossMax = level.bossHp;
    state.rows = level.rows.map((r) => ({
      z: r.z,
      left: { ...r.left, taken: false },
      right: { ...r.right, taken: false },
    }));
    state.enemies = level.enemies.map((e) => ({ ...e, taken: false }));
  }

  function startLevel(index) {
    const level = LEVELS[index];
    state.mode = "play";
    state.levelIndex = index;
    state.count = 1;
    state.displayCount = 1;
    state.x = 0;
    state.targetX = 0;
    state.z = 0;
    state.bossHp = level.bossHp;
    state.bossMax = level.bossHp;
    state.fightTimer = 0;
    state.shake = 0;
    state.flash = 0;
    loadCourse(index);
    state.pops = [];
    state.particles = [];
    overlay.classList.add("hidden");
    hud.classList.remove("hidden");
    bossBar.classList.add("hidden");
    hint.textContent = "Drag to steer";
    levelPill.textContent = `Level ${index + 1}`;
    countPill.textContent = "1";
  }

  function showOverlay(kind) {
    overlay.classList.remove("hidden");
    hud.classList.add("hidden");
    const level = LEVELS[state.levelIndex];
    if (kind === "title") {
      overlayLede.textContent =
        "Drag left or right. Blue gates add a few. Gold gates add a lot. Reach the boss with a bigger army than its health.";
      playBtn.textContent = "Tap to play";
      overlayFine.textContent = `Best: Level ${state.best}`;
    } else if (kind === "win") {
      overlayLede.textContent = `Your army of ${Math.round(state.fightArmy)} broke the ${level.bossHp} health boss.`;
      playBtn.textContent = state.levelIndex === LEVELS.length - 1 ? "Play again" : "Next level";
      overlayFine.textContent = `Cleared ${level.name}`;
    } else if (kind === "lose") {
      overlayLede.textContent = `The boss still had ${Math.ceil(state.bossHp)} health. Grab stronger gates and try the run again.`;
      playBtn.textContent = "Try again";
      overlayFine.textContent = `Army left: ${Math.max(0, Math.round(state.count))}`;
    } else if (kind === "clear") {
      overlayLede.textContent = "You cleared every gate and every boss. The red carpet is yours.";
      playBtn.textContent = "Play from Level 1";
      overlayFine.textContent = "Campaign complete";
    }
  }

  function finishFight() {
    if (state.fightArmy > state.bossMax) {
      state.bossHp = 0;
      state.count = Math.max(0, state.fightArmy - state.bossMax);
      audio.win();
      saveBest(Math.min(LEVELS.length, state.levelIndex + 2));
      if (state.levelIndex === LEVELS.length - 1) {
        state.mode = "clear";
        showOverlay("clear");
      } else {
        state.mode = "win";
        showOverlay("win");
      }
    } else {
      state.count = 0;
      audio.lose();
      state.mode = "lose";
      showOverlay("lose");
    }
  }

  function update(dt) {
    state.time += dt;
    state.shake = Math.max(0, state.shake - dt * 28);
    state.flash = Math.max(0, state.flash - dt);
    state.displayCount += (state.count - state.displayCount) * Math.min(1, dt * 10);
    countPill.textContent = String(Math.max(0, Math.round(state.displayCount)));

    state.pops.forEach((p) => {
      p.life -= dt;
      p.y += dt * 46;
    });
    state.pops = state.pops.filter((p) => p.life > 0);

    state.particles.forEach((p) => {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vy -= 6 * dt;
    });
    state.particles = state.particles.filter((p) => p.life > 0);

    if (state.mode === "title" || state.mode === "win" || state.mode === "lose" || state.mode === "clear") {
      return;
    }

    const level = LEVELS[state.levelIndex];
    state.x += (state.targetX - state.x) * Math.min(1, dt * 10);
    state.x = Math.max(-1, Math.min(1, state.x));

    if (state.mode === "play") {
      state.z += level.speed * dt;
      const worldX = state.x * LANE;

      state.rows.forEach((r) => {
        if (state.z + 0.6 < r.z) return;
        if (!r.left.taken && worldX < -0.28) {
          r.left.taken = true;
          r.right.taken = true;
          applyGate(r.left);
        } else if (!r.right.taken && worldX > 0.28) {
          r.left.taken = true;
          r.right.taken = true;
          applyGate(r.right);
        } else if (state.z > r.z + 1.4) {
          r.left.taken = true;
          r.right.taken = true;
        }
      });

      state.enemies.forEach((e) => {
        if (e.taken || state.z + 0.8 < e.z) return;
        e.taken = true;
        const hit = Math.abs(worldX - e.x * LANE) < 0.85;
        if (hit) {
          const lost = Math.min(state.count, e.count);
          state.count = Math.max(0, state.count - e.count);
          spawnPop(-lost);
          state.shake = 12;
          state.flash = 0.2;
          state.flashColor = "rgba(255, 60, 60, 0.22)";
          audio.hurt();
        }
      });

      if (state.count <= 0) {
        state.count = 0;
        state.bossHp = level.bossHp;
        finishFight();
        return;
      }

      const endZ = level.rows[level.rows.length - 1].z + 10;
      if (state.z >= endZ) {
        state.mode = "fight";
        state.fightTimer = 0;
        state.fightArmy = state.count;
        hint.textContent = "Army vs boss";
        bossBar.classList.remove("hidden");
      }
    } else if (state.mode === "fight") {
      state.fightTimer += dt;
      const targetBoss = Math.max(0, state.bossMax - state.fightArmy);
      state.bossHp += (targetBoss - state.bossHp) * Math.min(1, dt * 3.2);
      const ratio = Math.max(0, state.bossHp / state.bossMax);
      bossBarFill.style.transform = `scaleX(${ratio})`;
      bossBarLabel.textContent = String(Math.max(0, Math.ceil(state.bossHp)));
      if (state.fightTimer > 1.15) finishFight();
    }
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
    const near = project(0, 0, state.z - 0.55);
    const far = project(0, 0, state.z + 78);
    ctx.fillStyle = "#c5c0b6";
    ctx.beginPath();
    ctx.moveTo(project(-TRACK_HALF - 1.4, 0, state.z - 0.55).x, near.y);
    ctx.lineTo(project(TRACK_HALF + 1.4, 0, state.z - 0.55).x, near.y);
    ctx.lineTo(project(TRACK_HALF + 0.4, 0, state.z + 78).x, far.y);
    ctx.lineTo(project(-TRACK_HALF - 0.4, 0, state.z + 78).x, far.y);
    ctx.closePath();
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(project(-TRACK_HALF - 1.4, 0, state.z - 0.55).x, near.y);
    ctx.lineTo(project(TRACK_HALF + 1.4, 0, state.z - 0.55).x, near.y);
    ctx.lineTo(project(TRACK_HALF + 0.4, 0, state.z + 78).x, far.y);
    ctx.lineTo(project(-TRACK_HALF - 0.4, 0, state.z + 78).x, far.y);
    ctx.closePath();
    ctx.clip();

    const start = Math.floor(state.z);
    for (let z = start; z < state.z + 78; z += 1) {
      const a = project(-TRACK_HALF - 1.4, 0, z);
      const b = project(TRACK_HALF + 1.4, 0, z);
      ctx.strokeStyle = "rgba(90, 86, 80, 0.28)";
      ctx.lineWidth = Math.max(1, a.scale * 0.01);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    for (let x = -TRACK_HALF - 1; x <= TRACK_HALF + 1; x += 0.7) {
      const a = project(x, 0, state.z - 0.55);
      const b = project(x, 0, state.z + 78);
      ctx.strokeStyle = "rgba(90, 86, 80, 0.22)";
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.restore();

    const carpetNearL = project(-0.72, 0.01, state.z - 0.55);
    const carpetNearR = project(0.72, 0.01, state.z - 0.55);
    const carpetFarL = project(-0.48, 0.01, state.z + 70);
    const carpetFarR = project(0.48, 0.01, state.z + 70);
    ctx.fillStyle = "#c4122f";
    ctx.beginPath();
    ctx.moveTo(carpetNearL.x, carpetNearL.y);
    ctx.lineTo(carpetNearR.x, carpetNearR.y);
    ctx.lineTo(carpetFarR.x, carpetFarR.y);
    ctx.lineTo(carpetFarL.x, carpetFarL.y);
    ctx.closePath();
    ctx.fill();
  }

  function drawWalls() {
    for (let z = Math.floor(state.z + 76); z > state.z - 1; z -= 2) {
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
    ctx.strokeStyle = "rgba(40, 44, 52, 0.45)";
    ctx.stroke();
  }

  function drawGate(gate, x, z, side) {
    if (gate.taken && state.mode === "play") return;
    const tone = gateTone(gate);
    const fill = tone === "gold" ? "#f0c43a" : tone === "blue" ? "#2f8dff" : "#e24b4b";
    const w = 1.15;
    const x0 = x - w / 2;
    const x1 = x + w / 2;
    const bl = project(x0, 0, z);
    const br = project(x1, 0, z);
    const tl = project(x0, 1.55, z);
    const tr = project(x1, 1.55, z);

    ctx.fillStyle = "#6b4a2b";
    ctx.fillRect(bl.x - 4, tl.y, 6, bl.y - tl.y);
    ctx.fillRect(br.x - 2, tr.y, 6, br.y - tr.y);

    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(bl.x, bl.y);
    ctx.lineTo(br.x, br.y);
    ctx.lineTo(tr.x, tr.y);
    ctx.lineTo(tl.x, tl.y);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.35)";
    ctx.stroke();

    const mid = project(x, 0.82, z);
    ctx.fillStyle = "#fff";
    ctx.font = `800 ${Math.max(14, mid.scale * 0.42)}px Avenir Next, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.strokeStyle = "rgba(0,0,0,0.35)";
    ctx.lineWidth = 4;
    ctx.strokeText(gateLabel(gate), mid.x, mid.y);
    ctx.fillText(gateLabel(gate), mid.x, mid.y);

    if (side === "left") {
      const crate = project(x + 0.95, 0.45, z);
      drawCrate(crate, "");
    }
  }

  function drawCrate(p, label) {
    const s = Math.max(10, p.scale * 0.42);
    ctx.fillStyle = "#8a5a32";
    ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s * 0.85);
    ctx.strokeStyle = "#d7dbe3";
    ctx.lineWidth = 2;
    ctx.strokeRect(p.x - s / 2, p.y - s / 2, s, s * 0.85);
    if (label) {
      ctx.fillStyle = "#fff";
      ctx.font = `800 ${Math.max(12, s * 0.38)}px Avenir Next, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, p.x, p.y - s * 0.05);
    }
  }

  function drawSoldier(x, y, z, color, bob) {
    const p = project(x, y + bob, z);
    const s = Math.max(5, p.scale * 0.2);
    ctx.fillStyle = "rgba(0,0,0,0.22)";
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + s * 1.15, s * 0.7, s * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.fillRect(p.x - s * 0.38, p.y - s * 0.15, s * 0.76, s * 1.05);
    ctx.beginPath();
    ctx.arc(p.x, p.y - s * 0.45, s * 0.38, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = shade(color, -25);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - s * 1.05);
    ctx.lineTo(p.x + s * 0.28, p.y - s * 0.5);
    ctx.lineTo(p.x - s * 0.28, p.y - s * 0.5);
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

  function armyLayout(count) {
    const visual = count <= 24 ? Math.max(0, Math.round(count)) : Math.min(84, 24 + Math.round(Math.sqrt(count) * 3));
    const cols = Math.max(1, Math.min(8, Math.ceil(Math.sqrt(Math.max(1, visual) * 1.3))));
    const units = [];
    for (let i = 0; i < visual; i += 1) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      units.push({
        x: (col - (cols - 1) / 2) * 0.15,
        z: -row * 0.2,
      });
    }
    return units;
  }

  function drawArmy() {
    const worldX = state.x * LANE;
    const units = armyLayout(Math.max(1, state.count));
    const sorted = units
      .map((u) => ({ ...u, z: state.z + 1.7 + u.z }))
      .sort((a, b) => b.z - a.z);
    sorted.forEach((u, i) => {
      const bob = Math.sin(state.time * 10 + i) * 0.04;
      drawSoldier(worldX + u.x, 0, u.z, "#e1262f", bob);
    });
    drawSoldier(worldX, 0, state.z + 0.85, "#2f7dff", Math.sin(state.time * 10) * 0.05);

    if (state.mode === "play" || state.mode === "fight" || state.mode === "title") {
      const label = project(worldX, 2.15, state.z + 1.5);
      ctx.fillStyle = "rgba(10,14,24,0.7)";
      roundRect(label.x - 28, label.y - 16, 56, 28, 10);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.font = "800 16px Avenir Next, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(Math.max(0, Math.round(state.displayCount))), label.x, label.y);
    }
  }

  function drawEnemies() {
    state.enemies.forEach((e) => {
      if (e.taken) return;
      const units = armyLayout(e.count);
      units.forEach((u, i) => {
        drawSoldier(e.x * LANE + u.x, 0, e.z + u.z, "#6d1d28", Math.sin(state.time * 8 + i) * 0.03);
      });
      const label = project(e.x * LANE, 2.1, e.z);
      ctx.fillStyle = "#fff";
      ctx.font = `800 ${Math.max(12, label.scale * 0.22)}px Avenir Next, sans-serif`;
      ctx.textAlign = "center";
      ctx.fillText(String(e.count), label.x, label.y);
    });
  }

  function drawBoss() {
    const level = LEVELS[state.levelIndex] || LEVELS[0];
    const z = (level.rows[level.rows.length - 1] ? level.rows[level.rows.length - 1].z : 60) + 10;
    if (z < state.z - 2) return;
    const p = project(0, 0, z);
    const s = Math.max(18, p.scale * 0.42);
    ctx.fillStyle = "rgba(0,0,0,0.28)";
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 6, s * 0.7, s * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#d9dee8";
    ctx.fillRect(p.x - s * 0.38, p.y - s * 0.9, s * 0.76, s * 0.95);
    ctx.fillStyle = "#f2f4f8";
    ctx.beginPath();
    ctx.arc(p.x, p.y - s * 1.05, s * 0.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#c81d2e";
    ctx.fillRect(p.x - s * 0.42, p.y - s * 0.55, s * 0.84, s * 0.16);
    ctx.fillStyle = "#8b93a3";
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - s * 1.55);
    ctx.lineTo(p.x + s * 0.22, p.y - s * 1.12);
    ctx.lineTo(p.x - s * 0.22, p.y - s * 1.12);
    ctx.closePath();
    ctx.fill();

    const crateL = project(-1.7, 0.5, z + 0.4);
    const crateR = project(1.7, 0.5, z + 0.4);
    drawCrate(crateL, "");
    drawCrate(crateR, String(Math.max(0, Math.ceil(state.mode === "title" ? level.bossHp : state.bossHp))));
  }

  function drawPops() {
    state.pops.forEach((p) => {
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.font = "800 28px Avenir Next, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(p.text, state.width / 2, state.height * 0.26 - p.y);
      ctx.globalAlpha = 1;
    });
    state.particles.forEach((p) => {
      const proj = project(p.x, p.y, p.z);
      ctx.globalAlpha = Math.max(0, p.life * 2);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(proj.x, proj.y, Math.max(2, proj.scale * 0.03), 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    });
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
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
    state.rows.forEach((r) => {
      drawables.push({ z: r.z, draw: () => drawGate(r.left, -1.42, r.z, "left") });
      drawables.push({ z: r.z, draw: () => drawGate(r.right, 1.42, r.z, "right") });
    });
    const levelRows = LEVELS[state.levelIndex].rows;
    const bossZ = (levelRows[levelRows.length - 1]?.z || 60) + 10;
    drawables.push({ z: bossZ, draw: drawBoss });
    drawables.push({ z: state.z + 1.2, draw: drawEnemies });
    drawables.push({ z: state.z + 1.0, draw: drawArmy });
    drawables.sort((a, b) => b.z - a.z);
    drawables.forEach((d) => d.draw());
    drawPops();

    if (state.flash > 0) {
      ctx.fillStyle = state.flashColor;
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
    if (state.mode !== "play" && state.mode !== "fight") return;
    state.pointer = { x: pointerX(ev), startTarget: state.targetX };
    ev.preventDefault();
  }

  function onPointerMove(ev) {
    if (!state.pointer || (state.mode !== "play" && state.mode !== "fight")) return;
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
    else if (state.mode === "win") startLevel(state.levelIndex + 1);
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
      if (state.mode !== "play" && state.mode !== "fight") onPlay();
    }
  });

  playBtn.addEventListener("click", onPlay);
  canvas.addEventListener("pointerdown", onPointerDown);
  window.addEventListener("pointermove", onPointerMove);
  window.addEventListener("pointerup", onPointerUp);
  window.addEventListener("pointercancel", onPointerUp);
  window.addEventListener("resize", resize);
  document.addEventListener(
    "touchmove",
    (ev) => {
      ev.preventDefault();
    },
    { passive: false }
  );
  document.addEventListener("gesturestart", (ev) => ev.preventDefault());

  resize();
  loadCourse(0);
  showOverlay("title");
  requestAnimationFrame(frame);

  window.GateRush = {
    state,
    startLevel,
    LEVELS,
  };
})();
