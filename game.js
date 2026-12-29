(() => {
  "use strict";

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const levelEl = document.getElementById("levelValue");
  const timerEl = document.getElementById("timerValue");
  const holdEl = document.getElementById("holdValue");
  const scoreEl = document.getElementById("scoreValue");
  const pressureBarEl = document.getElementById("pressureBar");
  const muteBtn = document.getElementById("muteBtn");

  const overlay = document.getElementById("overlay");
  const overlayTitle = document.getElementById("overlayTitle");
  const overlaySubtitle = document.getElementById("overlaySubtitle");
  const rulesSection = document.getElementById("rulesSection");
  const howToPlaySection = document.getElementById("howToPlaySection");
  const levelSelectSection = document.getElementById("levelSelectSection");
  const levelGrid = document.getElementById("levelGrid");
  const finalStatsEl = document.getElementById("finalStats");
  const startBtn = document.getElementById("startBtn");
  const backToMenuBtn = document.getElementById("backToMenuBtn");

  const W = canvas.width;
  const H = canvas.height;
  const BEST_KEY = "hydra_bellows_best_v1";
  const UNLOCKED_KEY = "hydra_bellows_unlocked_level_v1";
  const TOTAL_LEVELS = 5;

  let unlockedLevel = Math.max(1, Math.min(TOTAL_LEVELS, Number(localStorage.getItem(UNLOCKED_KEY) || 1)));
  let currentLevel = 1;

  let bestScore = Number(localStorage.getItem(BEST_KEY) || 0);

  // Lightweight Web Audio synthesizer (no external audio files needed)
  let audioCtx = null;
  let muted = false;

  function playTone(freq, duration, type = "sine", volume = 0.08, slideTo = null) {
    if (muted) return;
    if (!audioCtx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      audioCtx = new AudioContext();
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume();
    }

    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    }

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  muteBtn.addEventListener("click", () => {
    muted = !muted;
    muteBtn.textContent = muted ? "🔇" : "🔊";
  });

  // Input state
  const keys = new Set();
  const pointer = { active: false, x: W / 2, y: H / 2 };

  window.addEventListener("keydown", (e) => {
    const code = e.code;
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(code)) {
      e.preventDefault();
    }
    keys.add(code);

    if (code === "KeyP" && (state.status === "playing" || state.status === "paused")) {
      togglePause();
    }
    if (code === "KeyR" && (state.status === "playing" || state.status === "gameover")) {
      startGame();
    }
    if (code === "Escape" && (state.status === "playing" || state.status === "paused" || state.status === "gameover")) {
      showLevelSelect();
    }
    if (code === "Space" && state.status === "playing" && !chargeState.active) {
      chargeState.active = true;
      chargeState.power = 0.25;
    }
  });

  window.addEventListener("keyup", (e) => {
    keys.delete(e.code);
    if (e.code === "Space" && state.status === "playing" && chargeState.active) {
      launchEnergyOrb();
      chargeState.active = false;
      chargeState.power = 0;
    }
  });

  function updatePointerPos(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((clientX - rect.left) / rect.width) * W;
    pointer.y = ((clientY - rect.top) / rect.height) * H;
  }

  const chargeState = { active: false, power: 0 };
  const LAUNCH_PRESSURE_COST = 25;

  function launchEnergyOrb() {
    const p = state.player;
    if (!p) return;
    if (state.launchedOrbs.length > 0) {
      // Only one air pressure bubble can exist at a time
      playTone(140, 0.08, "square", 0.04, 110);
      return;
    }
    if (p.pressure < LAUNCH_PRESSURE_COST) {
      // Insufficient pressure: prevent launch and give feedback
      emitParticles(p.x, p.y, "#f43f5e", 8, 90);
      playTone(140, 0.12, "square", 0.06, 95);
      return;
    }
    p.pressure = Math.max(0, p.pressure - LAUNCH_PRESSURE_COST);
    const angle = Math.atan2(pointer.y - p.y, pointer.x - p.x);
    const speed = 210 + chargeState.power * 70;
    state.launchedOrbs.push({
      x: p.x + Math.cos(angle) * (p.r + 10),
      y: p.y + Math.sin(angle) * (p.r + 10),
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      r: 9,
      life: 4.0,
    });
    emitParticles(p.x, p.y, "#2dd4bf", 10, 140);
    playTone(540, 0.12, "sine", 0.08, 860);
    updateHud();
  }

  canvas.addEventListener("pointerdown", (e) => {
    pointer.active = true;
    updatePointerPos(e.clientX, e.clientY);
    if (e.button === 0 && state.status === "playing") {
      chargeState.active = true;
      chargeState.power = 0.25;
    }
  });

  window.addEventListener("pointermove", (e) => {
    updatePointerPos(e.clientX, e.clientY);
  });

  window.addEventListener("pointerup", (e) => {
    pointer.active = false;
    if (e.button === 0 && state.status === "playing" && chargeState.active) {
      launchEnergyOrb();
      chargeState.active = false;
      chargeState.power = 0;
    }
  });

  // Game state
  const state = {
    status: "menu", // menu | briefing | levelselect | playing | paused | gameover | levelcomplete
    score: 0,
    combo: 1,
    comboTimer: 0,
    elapsed: 0,
    levelTimer: 60,
    holdTimer: 0,
    warningText: "",
    warningTimer: 0,
    shake: 0,
    spawnOrbTimer: 0,
    spawnEnemyTimer: 0,
    stars: Array.from({ length: 70 }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      r: Math.random() * 1.6 + 0.4,
      speed: Math.random() * 22 + 8,
      alpha: Math.random() * 0.6 + 0.25,
    })),
    player: null,
    orbs: [],
    launchedOrbs: [],
    bladders: [],
    bumpers: [],
    hearths: [],
    enemies: [],
    particles: [],
  };

  function createBumpers() {
    if (currentLevel === 1) {
      return [{ x1: W / 2 - 90, y1: 175, x2: W / 2 + 90, y2: 175, flash: 0 }];
    }
    if (currentLevel === 2) {
      return [
        { x1: W / 2 - 80, y1: 145, x2: W / 2 + 80, y2: 215, flash: 0 },
        { x1: W / 2 - 80, y1: H - 145, x2: W / 2 + 80, y2: H - 215, flash: 0 },
      ];
    }
    if (currentLevel === 3) {
      return [
        { x1: W / 2 - 75, y1: 120, x2: W / 2 + 75, y2: 170, flash: 0 },
        { x1: W / 2 - 75, y1: H / 2, x2: W / 2 + 75, y2: H / 2 - 40, flash: 0 },
        { x1: W / 2 - 75, y1: H - 120, x2: W / 2 + 75, y2: H - 170, flash: 0 },
      ];
    }
    if (currentLevel === 4) {
      return [
        { x1: W / 2 - 120, y1: 120, x2: W / 2 + 20, y2: 170, flash: 0 },
        { x1: W / 2 + 40, y1: 230, x2: W / 2 + 160, y2: 180, flash: 0 },
        { x1: W / 2 - 120, y1: H - 120, x2: W / 2 + 20, y2: H - 170, flash: 0 },
        { x1: W / 2 + 40, y1: H - 230, x2: W / 2 + 160, y2: H - 180, flash: 0 },
      ];
    }
    return [
      { x1: 230, y1: 110, x2: 310, y2: 175, flash: 0 },
      { x1: W - 230, y1: 110, x2: W - 310, y2: 175, flash: 0 },
      { x1: 230, y1: H - 110, x2: 310, y2: H - 175, flash: 0 },
      { x1: W - 230, y1: H - 110, x2: W - 310, y2: H - 175, flash: 0 },
      { x1: W / 2 - 75, y1: H / 2, x2: W / 2 + 75, y2: H / 2, flash: 0 },
    ];
  }

  function reflectOrbOffBumper(orb, bumper) {
    const abx = bumper.x2 - bumper.x1;
    const aby = bumper.y2 - bumper.y1;
    const abLenSq = abx * abx + aby * aby || 1;
    const t = Math.max(0, Math.min(1, ((orb.x - bumper.x1) * abx + (orb.y - bumper.y1) * aby) / abLenSq));
    const cx = bumper.x1 + t * abx;
    const cy = bumper.y1 + t * aby;
    const dx = orb.x - cx;
    const dy = orb.y - cy;
    const dist = Math.hypot(dx, dy);
    const hitRadius = orb.r + 6;

    if (dist < hitRadius && dist > 0.0001) {
      const nx = dx / dist;
      const ny = dy / dist;
      const dot = orb.vx * nx + orb.vy * ny;
      if (dot < 0) {
        orb.vx = (orb.vx - 2 * dot * nx) * 1.06;
        orb.vy = (orb.vy - 2 * dot * ny) * 1.06;
        orb.x = cx + nx * hitRadius;
        orb.y = cy + ny * hitRadius;
        orb.bounced = true;
        bumper.flash = 0.25;
        state.score += 15 * state.combo;
        emitParticles(cx, cy, "#38bdf8", 10, 150);
        playTone(680, 0.08, "triangle", 0.07, 940);
      }
    }
  }
  function createBladders() {
    if (currentLevel === 1) {
      return [{ x: 340, y: H / 2, r: 36, cooldown: 0, maxCooldown: 3.5, pulse: 0 }];
    }
    if (currentLevel === 2) {
      return [
        { x: 280, y: 190, r: 34, cooldown: 0, maxCooldown: 4.0, pulse: 0 },
        { x: 280, y: H - 190, r: 34, cooldown: 0, maxCooldown: 4.0, pulse: 2.0 },
      ];
    }
    return [
      { x: 320, y: 180, r: 34, cooldown: 0, maxCooldown: 4.5, pulse: 0 },
      { x: W - 320, y: 180, r: 34, cooldown: 0, maxCooldown: 4.5, pulse: 1.5 },
      { x: 320, y: H - 180, r: 34, cooldown: 0, maxCooldown: 4.5, pulse: 3.0 },
      { x: W - 320, y: H - 180, r: 34, cooldown: 0, maxCooldown: 4.5, pulse: 4.5 },
    ];
  }

  function createPlayer() {
    const maxP = currentLevel === 3 ? 75 : 100;
    return {
      x: W / 2,
      y: H / 2,
      vx: 0,
      vy: 0,
      r: 14,
      speed: 320,
      shield: 100,
      maxShield: 100,
      pressure: maxP,
      maxPressure: maxP,
      invuln: 0,
      dashTimer: 0,
      dashCooldown: 0,
      dashMaxCooldown: 2.2,
      trail: [],
    };
  }

  function resetGame() {
    state.score = 0;
    state.combo = 1;
    state.comboTimer = 0;
    state.elapsed = 0;
    state.levelTimer =
      currentLevel === 1
        ? 90
        : currentLevel === 2
        ? 140
        : currentLevel === 3
        ? 170
        : currentLevel === 4
        ? 250
        : 320;
    state.holdTimer = 0;
    state.warningText = "";
    state.warningTimer = 0;
    state.shake = 0;
    state.spawnOrbTimer = 0.2;
    state.spawnEnemyTimer = 0.8;
    state.player = createPlayer();
    state.orbs = [];
    state.launchedOrbs = [];
    state.bladders = createBladders();
    state.bumpers = createBumpers();
    const hearthTemplates =
      currentLevel === 1
        ? [{ x: W - 280, y: H / 2 - 60, w: 180, h: 120 }]
        : currentLevel === 2
        ? [
            { x: W - 240, y: 110, w: 130, h: 90 },
            { x: W - 240, y: H - 200, w: 130, h: 90 },
          ]
        : currentLevel === 3 || currentLevel === 4
        ? [
            { x: W - 220, y: 80, w: 115, h: 82 },
            { x: W - 220, y: H / 2 - 41, w: 115, h: 82 },
            { x: W - 220, y: H - 162, w: 115, h: 82 },
          ]
        : SOLID_OBJECTS;
    state.hearths = hearthTemplates.map((s) => ({
      ...s,
      temp: 35,
      safeMin: 45,
      safeMax: 80,
      overheatTimer: 0,
    }));
    state.enemies = [];
    state.particles = [];
    chargeState.active = false;
    chargeState.power = 0;
    spawnOrb();
    spawnOrb();
    updateHud();
  }

  function startGame() {
    resetGame();
    state.status = "playing";
    overlay.classList.remove("visible");
    playTone(440, 0.14, "triangle", 0.08, 660);
  }

  function togglePause() {
    if (state.status === "playing") {
      state.status = "paused";
      overlayTitle.textContent = "PAUSED";
      overlaySubtitle.textContent = "Take a breather. Press P or click Resume to continue.";
      finalStatsEl.classList.add("hidden");
      startBtn.textContent = "RESUME";
      overlay.classList.add("visible");
    } else if (state.status === "paused") {
      state.status = "playing";
      overlay.classList.remove("visible");
    }
  }

  // Solid industrial forge structures (player cannot pass through)
  const SOLID_OBJECTS = [
    { x: 110, y: 120, w: 96, h: 68 },
    { x: W - 206, y: 120, w: 96, h: 68 },
    { x: 110, y: H - 188, w: 96, h: 68 },
    { x: W - 206, y: H - 188, w: 96, h: 68 },
  ];

  function resolveCircleRect(circle, rect) {
    const closestX = Math.max(rect.x, Math.min(circle.x, rect.x + rect.w));
    const closestY = Math.max(rect.y, Math.min(circle.y, rect.y + rect.h));
    const dx = circle.x - closestX;
    const dy = circle.y - closestY;
    const distSq = dx * dx + dy * dy;

    if (distSq < circle.r * circle.r) {
      const dist = Math.sqrt(distSq) || 0.001;
      const overlap = circle.r - dist;
      circle.x += (dx / dist) * overlap;
      circle.y += (dy / dist) * overlap;
    }
  }

  function unlockNextLevel() {
    if (currentLevel >= unlockedLevel && currentLevel < TOTAL_LEVELS) {
      unlockedLevel = currentLevel + 1;
      localStorage.setItem(UNLOCKED_KEY, String(unlockedLevel));
    }
  }

  function levelComplete() {
    state.status = "levelcomplete";
    unlockNextLevel();
    overlayTitle.textContent = `LEVEL ${currentLevel} COMPLETE`;
    overlaySubtitle.textContent =
      currentLevel < TOTAL_LEVELS
        ? "Victory! All forge hearths maintained safe temperature for 5.0 continuous seconds. Next level unlocked!"
        : "Victory! You maintained all forge hearths and mastered all 5 levels of Hydra Bellows!";
    rulesSection.classList.add("hidden");
    howToPlaySection.classList.add("hidden");
    levelSelectSection.classList.add("hidden");
    finalStatsEl.textContent = `Score: ${Math.floor(state.score)}  •  Time Left: ${state.levelTimer.toFixed(1)}s`;
    finalStatsEl.classList.remove("hidden");
    if (currentLevel < TOTAL_LEVELS) {
      startBtn.textContent = `NEXT: LEVEL ${currentLevel + 1}`;
      startBtn.classList.remove("hidden");
    } else {
      startBtn.classList.add("hidden");
    }
    backToMenuBtn.classList.remove("hidden");
    overlay.classList.add("visible");
    playTone(523, 0.14, "triangle", 0.08, 784);
  }

  function gameOver(reason = "The silted floodgate locks overwhelmed your ship.") {
    state.status = "gameover";
    if (state.score > bestScore) {
      bestScore = Math.floor(state.score);
      localStorage.setItem(BEST_KEY, String(bestScore));
    }
    overlayTitle.textContent = `LEVEL ${currentLevel} FAILED`;
    overlaySubtitle.textContent = reason;
    rulesSection.classList.add("hidden");
    howToPlaySection.classList.add("hidden");
    levelSelectSection.classList.add("hidden");
    finalStatsEl.textContent = `Score: ${Math.floor(state.score)}  •  Best: ${bestScore}  •  Survived: ${state.elapsed.toFixed(1)}s`;
    finalStatsEl.classList.remove("hidden");
    startBtn.textContent = `RETRY LEVEL ${currentLevel}`;
    startBtn.classList.remove("hidden");
    backToMenuBtn.classList.remove("hidden");
    overlay.classList.add("visible");
    playTone(180, 0.35, "sawtooth", 0.1, 60);
  }

  function renderLevelSelect() {
    levelGrid.innerHTML = "";
    for (let lvl = 1; lvl <= TOTAL_LEVELS; lvl++) {
      const btn = document.createElement("button");
      btn.type = "button";
      const isUnlocked = lvl <= unlockedLevel;
      btn.className = isUnlocked ? "level-btn" : "level-btn locked";
      btn.disabled = !isUnlocked;

      if (isUnlocked) {
        btn.innerHTML = `<span>LVL ${lvl}</span><span>▶</span>`;
        btn.addEventListener("click", () => {
          currentLevel = lvl;
          startGame();
        });
      } else {
        btn.innerHTML = `<span>LVL ${lvl}</span><span class="level-lock">🔒</span>`;
      }
      levelGrid.appendChild(btn);
    }
  }

  function showMenu() {
    state.status = "menu";
    overlayTitle.textContent = "HYDRA BELLOWS";
    overlaySubtitle.classList.add("hidden");
    rulesSection.classList.add("hidden");
    howToPlaySection.classList.add("hidden");
    levelSelectSection.classList.add("hidden");
    finalStatsEl.classList.add("hidden");
    startBtn.textContent = "START GAME";
    startBtn.classList.remove("hidden");
    backToMenuBtn.classList.add("hidden");
    overlay.classList.add("visible");
  }

  function showBriefing() {
    state.status = "briefing";
    overlayTitle.textContent = "HYDRA BELLOWS";
    overlaySubtitle.classList.add("hidden");
    rulesSection.classList.remove("hidden");
    howToPlaySection.classList.remove("hidden");
    levelSelectSection.classList.add("hidden");
    finalStatsEl.classList.add("hidden");
    startBtn.textContent = "SELECT LEVEL";
    startBtn.classList.remove("hidden");
    backToMenuBtn.classList.remove("hidden");
    overlay.classList.add("visible");
  }

  function showLevelSelect() {
    state.status = "levelselect";
    overlayTitle.textContent = "HYDRA BELLOWS";
    overlaySubtitle.textContent = "Choose an unlocked level to begin.";
    overlaySubtitle.classList.remove("hidden");
    rulesSection.classList.add("hidden");
    howToPlaySection.classList.add("hidden");
    levelSelectSection.classList.remove("hidden");
    finalStatsEl.classList.add("hidden");
    startBtn.classList.add("hidden");
    backToMenuBtn.classList.remove("hidden");
    renderLevelSelect();
    overlay.classList.add("visible");
  }

  startBtn.addEventListener("click", () => {
    if (state.status === "paused") {
      togglePause();
    } else if (state.status === "menu") {
      showBriefing();
    } else if (state.status === "briefing") {
      showLevelSelect();
    } else if (state.status === "levelcomplete" && currentLevel < TOTAL_LEVELS) {
      currentLevel += 1;
      startGame();
    } else {
      startGame();
    }
  });

  backToMenuBtn.addEventListener("click", showMenu);

  function triggerDash() {
    const p = state.player;
    if (!p || p.dashCooldown > 0 || p.dashTimer > 0) return;
    p.dashTimer = 0.18;
    p.dashCooldown = p.dashMaxCooldown;
    p.invuln = Math.max(p.invuln, 0.24);
    emitParticles(p.x, p.y, "#a855f7", 14, 180);
    playTone(520, 0.12, "sine", 0.08, 920);
  }

  function spawnOrb() {
    const margin = 36;
    state.orbs.push({
      x: margin + Math.random() * (W - margin * 2),
      y: margin + Math.random() * (H - margin * 2),
      r: 10,
      pulse: Math.random() * Math.PI * 2,
      value: 25,
    });
  }

  function spawnEnemy() {
    const side = Math.floor(Math.random() * 4);
    let x, y;
    const pad = 28;
    if (side === 0) { x = Math.random() * W; y = -pad; }
    else if (side === 1) { x = W + pad; y = Math.random() * H; }
    else if (side === 2) { x = Math.random() * W; y = H + pad; }
    else { x = -pad; y = Math.random() * H; }

    const p = state.player;
    const angle = Math.atan2(p.y - y, p.x - x) + (Math.random() - 0.5) * 0.45;
    const difficultyBoost = Math.min(180, state.elapsed * 3.5);
    const speed = 135 + Math.random() * 85 + difficultyBoost;

    state.enemies.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      r: 11 + Math.random() * 6,
      rot: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 5,
    });
  }

  function emitParticles(x, y, color, count = 10, maxSpeed = 140) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = Math.random() * maxSpeed + 20;
      state.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        r: Math.random() * 3 + 1.5,
        life: 0.35 + Math.random() * 0.35,
        maxLife: 0.7,
        color,
      });
    }
  }

  function updateHud() {
    if (currentLevel === 1) {
      levelEl.textContent = "1/5 Calm Delta";
    } else if (currentLevel === 2) {
      levelEl.textContent = "2/5 Split Current";
    } else if (currentLevel === 3) {
      levelEl.textContent = "3/5 Narrow Locks";
    } else if (currentLevel === 4) {
      levelEl.textContent = "4/5 Converging Currents";
    } else {
      levelEl.textContent = "5/5 Hydra Core";
    }
    const reqHold =
      currentLevel === 2 ? 6.0 : currentLevel === 3 ? 7.0 : currentLevel === 4 ? 8.0 : currentLevel === 5 ? 9.0 : 5.0;
    timerEl.textContent = `${Math.max(0, state.levelTimer).toFixed(1)}s`;
    holdEl.textContent = `${state.holdTimer.toFixed(1)}s / ${reqHold.toFixed(1)}s`;
    scoreEl.textContent = Math.floor(state.score);
    if (state.player) {
      const pressurePct = Math.max(0, (state.player.pressure / state.player.maxPressure) * 100);
      pressureBarEl.style.width = `${pressurePct}%`;
      pressureBarEl.style.opacity = state.player.pressure < LAUNCH_PRESSURE_COST ? "0.45" : "1";
    }
  }

  function update(dt) {
    // Always animate background stars
    for (const s of state.stars) {
      s.y += s.speed * dt;
      if (s.y > H + 4) {
        s.y = -4;
        s.x = Math.random() * W;
      }
    }

    if (state.status !== "playing") return;

    const p = state.player;
    state.elapsed += dt;
    state.levelTimer -= dt;
    if (state.levelTimer <= 0) {
      state.levelTimer = 0;
      updateHud();
      gameOver("Time expired! The level timer reached 0.0s before all hearths stabilized.");
      return;
    }

    if (state.warningTimer > 0) {
      state.warningTimer = Math.max(0, state.warningTimer - dt);
    }

    // Forge hearth cooling, overheat duration check & safe-temperature hold
    const coolRate =
      currentLevel === 1
        ? 2.2
        : currentLevel === 2
        ? 2.8
        : currentLevel === 3
        ? 3.4
        : currentLevel === 4
        ? 4.0
        : 4.6;
    const requiredHold =
      currentLevel === 2 ? 6.0 : currentLevel === 3 ? 7.0 : currentLevel === 4 ? 8.0 : currentLevel === 5 ? 9.0 : 5.0;
    let allSafe = true;
    for (const h of state.hearths) {
      h.temp = Math.max(0, Math.min(100, h.temp - coolRate * dt));
      if (h.temp > h.safeMax) {
        h.overheatTimer += dt;
        if (h.overheatTimer >= 4.0) {
          updateHud();
          gameOver("Overheat failure! A forge hearth remained overheated beyond its allowed duration.");
          return;
        }
      } else {
        h.overheatTimer = 0;
      }
      if (h.temp < h.safeMin || h.temp > h.safeMax) {
        allSafe = false;
      }
    }
    if (allSafe) {
      state.holdTimer += dt;
      if (state.holdTimer >= requiredHold) {
        state.holdTimer = requiredHold;
        updateHud();
        levelComplete();
        return;
      }
    } else {
      state.holdTimer = 0;
    }

    state.score += dt * 10;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 28);

    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) state.combo = 1;
    }

    // Player movement
    let mx = 0;
    let my = 0;
    if (keys.has("KeyW") || keys.has("ArrowUp")) my -= 1;
    if (keys.has("KeyS") || keys.has("ArrowDown")) my += 1;
    if (keys.has("KeyA") || keys.has("ArrowLeft")) mx -= 1;
    if (keys.has("KeyD") || keys.has("ArrowRight")) mx += 1;

    if (mx === 0 && my === 0 && pointer.active) {
      const dx = pointer.x - p.x;
      const dy = pointer.y - p.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 8) {
        mx = dx / dist;
        my = dy / dist;
      }
    } else if (mx !== 0 || my !== 0) {
      const len = Math.hypot(mx, my);
      mx /= len;
      my /= len;
    }

    const hasActiveBubble = state.launchedOrbs.length > 0;
    if (hasActiveBubble) {
      // After the bubble is released, WASD / Arrow keys smoothly steer it in the pressed direction
      const orb = state.launchedOrbs[0];
      if (mx !== 0 || my !== 0) {
        const bubbleSpeed = 240;
        const steerLerp = Math.min(1, dt * 10);
        orb.vx += (mx * bubbleSpeed - orb.vx) * steerLerp;
        orb.vy += (my * bubbleSpeed - orb.vy) * steerLerp;
      }
      p.vx *= 0.85;
      p.vy *= 0.85;
    } else {
      // Before a bubble is launched, WASD / Arrow keys move the player / air bladder
      const targetSpeed = p.dashTimer > 0 ? p.speed * 2.5 : p.speed;
      const targetVx = mx * targetSpeed;
      const targetVy = my * targetSpeed;
      const accel = Math.min(1, dt * 14);
      p.vx += (targetVx - p.vx) * accel;
      p.vy += (targetVy - p.vy) * accel;

      p.x = Math.max(p.r, Math.min(W - p.r, p.x + p.vx * dt));
      p.y = Math.max(p.r, Math.min(H - p.r, p.y + p.vy * dt));

      for (const solid of state.hearths) {
        resolveCircleRect(p, solid);
      }
      p.x = Math.max(p.r, Math.min(W - p.r, p.x));
      p.y = Math.max(p.r, Math.min(H - p.r, p.y));
    }

    if (p.dashTimer > 0) p.dashTimer -= dt;
    if (p.dashCooldown > 0) p.dashCooldown = Math.max(0, p.dashCooldown - dt);
    if (p.invuln > 0) p.invuln -= dt;

    // Air bladder pressure recharges automatically over time
    if (!chargeState.active && p.pressure < p.maxPressure) {
      p.pressure = Math.min(p.maxPressure, p.pressure + 12 * dt);
    }

    p.trail.push({ x: p.x, y: p.y, alpha: 0.65 });
    if (p.trail.length > 12) p.trail.shift();
    for (const t of p.trail) t.alpha *= 0.86;

    if (chargeState.active) {
      chargeState.power = Math.min(1, chargeState.power + dt * 1.1);
    }

    // Angled Bumpers
    for (const bmp of state.bumpers) {
      ctx.save();
      ctx.lineCap = "round";
      ctx.shadowBlur = bmp.flash > 0 ? 22 : 10;
      ctx.shadowColor = "#38bdf8";
      ctx.strokeStyle = bmp.flash > 0 ? "#e0f2fe" : "#38bdf8";
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(bmp.x1, bmp.y1);
      ctx.lineTo(bmp.x2, bmp.y2);
      ctx.stroke();
      ctx.restore();
    }

    // Air Bladders: recharge pressure when player touches an inflated bladder
    for (const b of state.bladders) {
      b.pulse += dt * 3;
      if (b.cooldown > 0) {
        b.cooldown = Math.max(0, b.cooldown - dt);
      } else if (Math.hypot(p.x - b.x, p.y - b.y) < p.r + b.r) {
        if (p.pressure < p.maxPressure) {
          p.pressure = Math.min(p.maxPressure, p.pressure + 45);
          b.cooldown = b.maxCooldown;
          emitParticles(b.x, b.y, "#2dd4bf", 14, 150);
          playTone(390, 0.14, "triangle", 0.08, 620);
        }
      }
    }

    // Launched Energy Orbs: velocity, movement, wall & solid collisions, rebounds, energy transfer
    for (let i = state.launchedOrbs.length - 1; i >= 0; i--) {
      const lo = state.launchedOrbs[i];
      lo.x += lo.vx * dt;
      lo.y += lo.vy * dt;
      lo.life -= dt;

      // Subtle air drag for consistent physics (orbs travel far enough to reach hearths)
      const drag = Math.pow(0.996, dt * 60);
      lo.vx *= drag;
      lo.vy *= drag;

      // Canvas wall collisions & rebounds
      if (lo.x < lo.r) {
        lo.x = lo.r;
        lo.vx = Math.abs(lo.vx) * 0.94;
      } else if (lo.x > W - lo.r) {
        lo.x = W - lo.r;
        lo.vx = -Math.abs(lo.vx) * 0.94;
      }
      if (lo.y < lo.r) {
        lo.y = lo.r;
        lo.vy = Math.abs(lo.vy) * 0.94;
      } else if (lo.y > H - lo.r) {
        lo.y = H - lo.r;
        lo.vy = -Math.abs(lo.vy) * 0.94;
      }

      // Angled bumper collisions & redirection
      for (const bmp of state.bumpers) {
        if (bmp.flash > 0) bmp.flash = Math.max(0, bmp.flash - dt);
        reflectOrbOffBumper(lo, bmp);
      }

      // Solid forge hearth collisions, rebounds & bellows energy transfer
      for (const h of state.hearths) {
        const cx = Math.max(h.x, Math.min(lo.x, h.x + h.w));
        const cy = Math.max(h.y, Math.min(lo.y, h.y + h.h));
        const dx = lo.x - cx;
        const dy = lo.y - cy;
        if (dx * dx + dy * dy < lo.r * lo.r) {
          if (Math.abs(dx) > Math.abs(dy)) {
            lo.vx = -lo.vx * 0.92;
            lo.x = dx >= 0 ? h.x + h.w + lo.r : h.x - lo.r;
          } else {
            lo.vy = -lo.vy * 0.92;
            lo.y = dy >= 0 ? h.y + h.h + lo.r : h.y - lo.r;
          }
          if (lo.bounced) {
            h.temp = Math.min(100, h.temp + 22);
            state.score += 50 * state.combo;
            emitParticles(cx, cy, "#fb923c", 10, 130);
            playTone(580, 0.08, "triangle", 0.06, 760);
          } else {
            // Direct hits do not activate hearths
            emitParticles(cx, cy, "#64748b", 4, 60);
            playTone(220, 0.05, "sine", 0.03, 180);
          }
        }
      }

      // Energy transfer to Void Shards on impact
      for (let j = state.enemies.length - 1; j >= 0; j--) {
        const e = state.enemies[j];
        if (Math.hypot(lo.x - e.x, lo.y - e.y) < lo.r + e.r) {
          state.score += 35 * state.combo;
          lo.vx *= 0.85;
          lo.vy *= 0.85;
          emitParticles(e.x, e.y, "#2dd4bf", 12, 160);
          playTone(720, 0.09, "sine", 0.07, 480);
          state.enemies.splice(j, 1);
        }
      }

      if (lo.life <= 0) {
        emitParticles(lo.x, lo.y, "#5eead4", 8, 90);
        state.launchedOrbs.splice(i, 1);
      }
    }

    // Spawners
    state.spawnOrbTimer -= dt;
    if (state.spawnOrbTimer <= 0 && state.orbs.length < 4) {
      spawnOrb();
      state.spawnOrbTimer = 1.6;
    }

    // Red floating middle hazards removed; Level 3+ uses narrower canal pathways
    state.enemies = [];

    // Angled Bumpers
    for (const bmp of state.bumpers) {
      ctx.save();
      ctx.lineCap = "round";
      ctx.shadowBlur = bmp.flash > 0 ? 22 : 10;
      ctx.shadowColor = "#38bdf8";
      ctx.strokeStyle = bmp.flash > 0 ? "#e0f2fe" : "#38bdf8";
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(bmp.x1, bmp.y1);
      ctx.lineTo(bmp.x2, bmp.y2);
      ctx.stroke();
      ctx.restore();
    }

    // Air Bladders
    for (const b of state.bladders) {
      const ready = b.cooldown <= 0;
      const scale = ready ? 1 + Math.sin(b.pulse) * 0.08 : 0.72;
      ctx.save();
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r * scale, 0, Math.PI * 2);
      ctx.fillStyle = ready ? "rgba(45, 212, 191, 0.25)" : "rgba(15, 45, 68, 0.45)";
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = ready ? "#2dd4bf" : "rgba(148, 163, 184, 0.35)";
      ctx.stroke();

      if (ready) {
        ctx.fillStyle = "#99f6e4";
        ctx.beginPath();
        ctx.arc(b.x, b.y, 6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Launched Energy Orbs (with clear rebound indicator)
    for (const lo of state.launchedOrbs) {
      ctx.save();
      const orbColor = lo.bounced ? "#fbbf24" : "#5eead4";
      ctx.shadowBlur = lo.bounced ? 22 : 14;
      ctx.shadowColor = orbColor;
      ctx.fillStyle = orbColor;
      ctx.beginPath();
      ctx.arc(lo.x, lo.y, lo.r, 0, Math.PI * 2);
      ctx.fill();

      if (lo.bounced) {
        ctx.strokeStyle = "#fef08a";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(lo.x, lo.y, lo.r + 4, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Orbs
    for (let i = state.orbs.length - 1; i >= 0; i--) {
      const o = state.orbs[i];
      o.pulse += dt * 4;
      const dist = Math.hypot(p.x - o.x, p.y - o.y);
      if (dist < p.r + o.r + 2) {
        state.score += o.value * state.combo;
        state.combo = Math.min(10, state.combo + 1);
        state.comboTimer = 3.2;
        p.shield = Math.min(p.maxShield, p.shield + 6);
        emitParticles(o.x, o.y, "#22d3ee", 14, 150);
        playTone(620 + state.combo * 45, 0.11, "sine", 0.08, 980);
        state.orbs.splice(i, 1);
      }
    }

    // Enemies
    for (let i = state.enemies.length - 1; i >= 0; i--) {
      const e = state.enemies[i];
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.rot += e.rotSpeed * dt;

      if (e.x < -80 || e.x > W + 80 || e.y < -80 || e.y > H + 80) {
        state.enemies.splice(i, 1);
        continue;
      }

      const dist = Math.hypot(p.x - e.x, p.y - e.y);
      if (dist < p.r + e.r - 2 && p.invuln <= 0) {
        p.shield -= 34;
        p.invuln = 0.65;
        state.combo = 1;
        state.shake = 10;
        for (const h of state.hearths) {
          h.temp = Math.max(0, h.temp - 6);
        }
        state.warningText = "WARNING: Silted Floodgate Lock hit! Energy & Hearth Heat lost!";
        state.warningTimer = 1.8;
        emitParticles(p.x, p.y, "#f43f5e", 18, 210);
        playTone(160, 0.18, "sawtooth", 0.09, 75);
        state.enemies.splice(i, 1);

        if (p.shield <= 0) {
          p.shield = 0;
          updateHud();
          gameOver("Too many energy losses! Your shield was depleted by Silted Floodgate Locks.");
          return;
        }
      }
    }

    // Particles
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.96;
      pt.vy *= 0.96;
      pt.life -= dt;
      if (pt.life <= 0) state.particles.splice(i, 1);
    }

    updateHud();
  }

  function draw() {
    ctx.save();
    if (state.shake > 0) {
      const sx = (Math.random() - 0.5) * state.shake;
      const sy = (Math.random() - 0.5) * state.shake;
      ctx.translate(sx, sy);
    }

    // Deep dark navy background with subtle teal delta canal bands (never obscures gameplay)
    ctx.fillStyle = "#040d1a";
    ctx.fillRect(0, 0, W, H);

    const flow = (performance.now() * 0.03) % 90;
    ctx.save();
    ctx.fillStyle = "rgba(13, 148, 136, 0.12)";
    ctx.fillRect(0, H * 0.22, W, 44);
    ctx.fillRect(0, H * 0.72, W, 44);

    ctx.strokeStyle = "rgba(45, 212, 191, 0.22)";
    ctx.lineWidth = 2;
    ctx.setLineDash([28, 62]);
    ctx.lineDashOffset = -flow;
    ctx.beginPath();
    ctx.moveTo(0, H * 0.22 + 22);
    ctx.lineTo(W, H * 0.22 + 22);
    ctx.moveTo(0, H * 0.72 + 22);
    ctx.lineTo(W, H * 0.72 + 22);
    ctx.stroke();
    ctx.restore();

    // Split canal lanes divider for Level 2
    if (currentLevel === 2) {
      ctx.save();
      ctx.strokeStyle = "rgba(56, 189, 248, 0.25)";
      ctx.lineWidth = 2;
      ctx.setLineDash([12, 12]);
      ctx.beginPath();
      ctx.moveTo(180, H / 2);
      ctx.lineTo(W - 80, H / 2);
      ctx.stroke();
      ctx.restore();
    }

    // Circular industrial forge hearths with glow, state colors, and large readable temperature
    const hearthsToDraw = state.hearths.length ? state.hearths : SOLID_OBJECTS.map((s) => ({ ...s, temp: 35, safeMin: 45, safeMax: 80 }));
    for (const f of hearthsToDraw) {
      const cx = f.x + f.w / 2;
      const cy = f.y + f.h / 2;
      const r = Math.min(f.w, f.h) / 2;
      const inSafe = f.temp >= f.safeMin && f.temp <= f.safeMax;
      const overheated = f.temp > f.safeMax;
      const stateCol = overheated ? "#f43f5e" : inSafe ? "#fb923c" : "#38bdf8";

      ctx.save();
      ctx.shadowBlur = 24;
      ctx.shadowColor = stateCol;

      // Stone/iron outer ring
      ctx.fillStyle = "#0b2236";
      ctx.strokeStyle = stateCol;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Inner glowing forge core
      ctx.fillStyle = overheated
        ? "rgba(244, 63, 94, 0.35)"
        : inSafe
        ? "rgba(251, 146, 60, 0.35)"
        : "rgba(56, 189, 248, 0.28)";
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.68, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Large, clearly visible temperature value & range
      ctx.fillStyle = "#f8fafc";
      ctx.font = "bold 17px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`${Math.round(f.temp)}°`, cx, cy + 2);
      ctx.fillStyle = "#cbd5e1";
      ctx.font = "bold 11px system-ui, sans-serif";
      ctx.fillText(`${f.safeMin}-${f.safeMax}°`, cx, cy + 17);

      // Clear temperature bar below each circular hearth
      const barW = Math.max(76, r * 1.6);
      ctx.fillStyle = "rgba(2, 6, 23, 0.9)";
      ctx.fillRect(cx - barW / 2, cy + r + 6, barW, 8);
      ctx.fillStyle = stateCol;
      ctx.fillRect(cx - barW / 2, cy + r + 6, (barW * f.temp) / 100, 8);
    }

    // Stars
    for (const s of state.stars) {
      ctx.fillStyle = `rgba(226, 232, 240, ${s.alpha})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Angled Bumpers
    for (const bmp of state.bumpers) {
      ctx.save();
      ctx.lineCap = "round";
      ctx.shadowBlur = bmp.flash > 0 ? 22 : 10;
      ctx.shadowColor = "#38bdf8";
      ctx.strokeStyle = bmp.flash > 0 ? "#e0f2fe" : "#38bdf8";
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(bmp.x1, bmp.y1);
      ctx.lineTo(bmp.x2, bmp.y2);
      ctx.stroke();
      ctx.restore();
    }

    // Air Bladders
    for (const b of state.bladders) {
      const ready = b.cooldown <= 0;
      const scale = ready ? 1 + Math.sin(b.pulse) * 0.08 : 0.72;
      ctx.save();
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r * scale, 0, Math.PI * 2);
      ctx.fillStyle = ready ? "rgba(45, 212, 191, 0.25)" : "rgba(15, 45, 68, 0.45)";
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = ready ? "#2dd4bf" : "rgba(148, 163, 184, 0.35)";
      ctx.stroke();

      if (ready) {
        ctx.fillStyle = "#99f6e4";
        ctx.beginPath();
        ctx.arc(b.x, b.y, 6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Launched Energy Orbs (with clear rebound indicator)
    for (const lo of state.launchedOrbs) {
      ctx.save();
      const orbColor = lo.bounced ? "#fbbf24" : "#5eead4";
      ctx.shadowBlur = lo.bounced ? 22 : 14;
      ctx.shadowColor = orbColor;
      ctx.fillStyle = orbColor;
      ctx.beginPath();
      ctx.arc(lo.x, lo.y, lo.r, 0, Math.PI * 2);
      ctx.fill();

      if (lo.bounced) {
        ctx.strokeStyle = "#fef08a";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(lo.x, lo.y, lo.r + 4, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Orbs
    for (const o of state.orbs) {
      const glow = 1 + Math.sin(o.pulse) * 0.18;
      ctx.save();
      ctx.shadowBlur = 18;
      ctx.shadowColor = "#22d3ee";
      ctx.fillStyle = "#22d3ee";
      ctx.beginPath();
      ctx.arc(o.x, o.y, o.r * glow, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ecfeff";
      ctx.beginPath();
      ctx.arc(o.x, o.y, o.r * 0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Enemies (rotating diamond shards)
    for (const e of state.enemies) {
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(e.rot);
      ctx.shadowBlur = 14;
      ctx.shadowColor = "#f43f5e";
      ctx.fillStyle = "#f43f5e";
      ctx.beginPath();
      ctx.moveTo(0, -e.r);
      ctx.lineTo(e.r * 0.8, 0);
      ctx.lineTo(0, e.r);
      ctx.lineTo(-e.r * 0.8, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Player
    if (state.player) {
      const p = state.player;
      for (let i = 0; i < p.trail.length; i++) {
        const t = p.trail[i];
        const ratio = (i + 1) / p.trail.length;
        ctx.fillStyle = p.dashTimer > 0
          ? `rgba(168, 85, 247, ${t.alpha * 0.5})`
          : `rgba(56, 189, 248, ${t.alpha * 0.35})`;
        ctx.beginPath();
        ctx.arc(t.x, t.y, p.r * ratio * 0.85, 0, Math.PI * 2);
        ctx.fill();
      }

      const blink = p.invuln > 0 && Math.floor(p.invuln * 20) % 2 === 0;
      if (!blink) {
        ctx.save();
        ctx.shadowBlur = 20;
        ctx.shadowColor = p.dashTimer > 0 ? "#a855f7" : "#38bdf8";
        ctx.fillStyle = p.dashTimer > 0 ? "#c084fc" : "#38bdf8";
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#f8fafc";
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * 0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Mouse-based aiming guide & charge indicator (reduced in Level 4+)
      if (state.status === "playing") {
        const aimAngle = Math.atan2(pointer.y - p.y, pointer.x - p.x);
        const baseLen = currentLevel >= 4 ? 24 : 46;
        const chargeLen = currentLevel >= 4 ? 25 : 75;
        const guideLen = chargeState.active ? baseLen + chargeState.power * chargeLen : baseLen;
        const gx = p.x + Math.cos(aimAngle) * guideLen;
        const gy = p.y + Math.sin(aimAngle) * guideLen;
        const canLaunch = p.pressure >= LAUNCH_PRESSURE_COST;

        ctx.save();
        ctx.setLineDash([5, 5]);
        ctx.strokeStyle = canLaunch ? "rgba(45, 212, 191, 0.75)" : "rgba(244, 63, 94, 0.65)";
        ctx.lineWidth = chargeState.active ? 2.5 : 1.5;
        ctx.beginPath();
        ctx.moveTo(p.x + Math.cos(aimAngle) * (p.r + 4), p.y + Math.sin(aimAngle) * (p.r + 4));
        ctx.lineTo(gx, gy);
        ctx.stroke();

        ctx.setLineDash([]);
        ctx.fillStyle = canLaunch ? "#2dd4bf" : "#f43f5e";
        ctx.beginPath();
        ctx.arc(gx, gy, chargeState.active ? 4 + chargeState.power * 3 : 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // Particles
    for (const pt of state.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // On-screen warning banner for Silted Floodgate Lock hits
    if (state.warningTimer > 0 && state.warningText) {
      ctx.save();
      ctx.fillStyle = "rgba(244, 63, 94, 0.88)";
      ctx.fillRect(W / 2 - 260, 18, 520, 34);
      ctx.strokeStyle = "#fecdd3";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(W / 2 - 260, 18, 520, 34);
      ctx.fillStyle = "#fff1f2";
      ctx.font = "bold 14px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(state.warningText, W / 2, 40);
      ctx.restore();
    }

    ctx.restore();
  }

  let lastTime = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    update(dt);
    draw();
    requestAnimationFrame(loop);
  }

  requestAnimationFrame(loop);
})();
