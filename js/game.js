/**
 * Hydra Bellows - Game Entry Point & State Definitions
 */
(function () {
  "use strict";

  const { WIDTH, HEIGHT, LOADING_DURATION, STATES, COLORS, LEVELS } = HB.CONFIG;

  function createEmbers(count) {
    const embers = [];
    for (let i = 0; i < count; i++) {
      embers.push({
        x: Math.random() * WIDTH,
        y: Math.random() * HEIGHT,
        vx: (Math.random() - 0.5) * 26,
        vy: -18 - Math.random() * 44,
        size: 1.5 + Math.random() * 3.5,
        alpha: 0.25 + Math.random() * 0.55,
        color: Math.random() > 0.35 ? COLORS.ember : COLORS.hydraTeal,
      });
    }
    return embers;
  }

  function createWaterParticles(count) {
    const items = [];
    for (let i = 0; i < count; i++) {
      const isSpark = Math.random() > 0.65;
      items.push({
        x: Math.random() * WIDTH,
        y: Math.random() * HEIGHT,
        vx: (Math.random() - 0.5) * (isSpark ? 28 : 16),
        vy: isSpark ? -24 - Math.random() * 42 : -14 - Math.random() * 28,
        size: isSpark ? 1.5 + Math.random() * 2.5 : 3 + Math.random() * 5,
        alpha: isSpark ? 0.35 + Math.random() * 0.5 : 0.18 + Math.random() * 0.32,
        isSpark,
        color: Math.random() > 0.4 ? COLORS.ember : COLORS.bronzeLight,
      });
    }
    return items;
  }

  function updateParticles(list, dt) {
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (p.y < -14) {
        p.y = HEIGHT + 14;
        p.x = Math.random() * WIDTH;
      }
      if (p.x < -14) p.x = WIDTH + 14;
      if (p.x > WIDTH + 14) p.x = -14;
    }
  }

  function isPointInRect(px, py, rect) {
    return px >= rect.x && px <= rect.x + rect.w && py >= rect.y && py <= rect.y + rect.h;
  }

  function approach(current, target, speed, dt) {
    if (current < target) return Math.min(target, current + speed * dt);
    if (current > target) return Math.max(target, current - speed * dt);
    return current;
  }

  function init() {
    const canvas = document.getElementById("game-canvas");
    if (!canvas) {
      throw new Error("Could not find #game-canvas element.");
    }

    // Progression state persisted via localStorage (Level 1 unlocked initially)
    const progression = {
      unlockedMaxLevel: 1,
      completed: {},
      load() {
        try {
          const raw = localStorage.getItem("hydra_bellows_progress");
          if (raw) {
            const parsed = JSON.parse(raw);
            this.unlockedMaxLevel = Math.max(1, parsed.unlockedMaxLevel || 1);
            this.completed = parsed.completed || {};
          }
        } catch (_) {}
      },
      save() {
        try {
          localStorage.setItem(
            "hydra_bellows_progress",
            JSON.stringify({ unlockedMaxLevel: this.unlockedMaxLevel, completed: this.completed })
          );
        } catch (_) {}
      },
      isUnlocked(levelId) {
        return levelId <= this.unlockedMaxLevel;
      },
      markComplete(levelId) {
        this.completed[levelId] = true;
        if (levelId + 1 > this.unlockedMaxLevel) {
          this.unlockedMaxLevel = levelId + 1;
        }
        this.save();
      },
    };
    progression.load();

    const engine = new HB.GameEngine(canvas);
    const audio = new HB.AudioManager();

    // Unlock Web Audio on first user interaction
    const unlockAudio = () => audio.unlock();
    window.addEventListener("pointerdown", unlockAudio, { once: true });
    window.addEventListener("keydown", unlockAudio, { once: true });

    // Loading state
    const loadingState = {
      timer: 0,
      progress: 0,
      statusText: "Igniting the furnace...",
      bubbles: createWaterParticles(42),
      enter() {
        this.timer = 0;
        this.progress = 0;
        this.statusText = "Igniting the furnace...";
      },
      update(dt, eng) {
        this.timer += dt;
        this.progress = Math.min(1, this.timer / LOADING_DURATION);
        updateParticles(this.bubbles, dt);

        if (this.progress < 0.35) {
          this.statusText = "Igniting the furnace...";
        } else if (this.progress < 0.7) {
          this.statusText = "Calibrating Hydra Bellows...";
        } else if (this.progress < 1) {
          this.statusText = "Flooding the 1280×720 chamber...";
        } else {
          eng.setState(STATES.TITLE);
        }
      },
      render(renderer, eng) {
        renderer.drawLoadingScreen(this, eng.elapsedTime);
      },
    };

    // Main Menu / Title state with smooth sub-view transitions
    const btnW = 300;
    const btnH = 54;
    const btnX = WIDTH / 2 - btnW / 2;

    const titleState = {
      bubbles: createWaterParticles(48),
      view: "main", // "main" | "instructions" | "levels" | "credits"
      pendingView: null,
      transitionAlpha: 1,
      selectedLevel: LEVELS[0],
      progression,
      hoverStates: {},

      menuButtons: [
        { id: "play", label: "PLAY", x: btnX, y: 372, w: btnW, h: 60 },
        { id: "levels", label: "LEVEL SELECTION", x: btnX, y: 446, w: btnW, h: btnH },
        { id: "instructions", label: "INSTRUCTIONS", x: btnX, y: 514, w: btnW, h: btnH },
        { id: "credits", label: "CREDITS", x: btnX, y: 582, w: btnW, h: btnH },
      ],

      levelButtons: LEVELS.map((lvl, idx) => ({
        id: `level-${lvl.id}`,
        level: lvl,
        x: WIDTH / 2 - 330 + (idx % 2) * 340,
        y: 238 + Math.floor(idx / 2) * 108,
        w: 320,
        h: 86,
      })),

      backButton: {
        id: "back",
        label: "BACK",
        x: WIDTH / 2 - 110,
        y: 516,
        w: 220,
        h: 50,
      },

      enter() {
        this.view = "main";
        this.pendingView = null;
        this.transitionAlpha = 0;
        this.hoverStates = {};
      },

      switchView(nextView) {
        if (nextView === this.view || this.pendingView === nextView) return;
        this.pendingView = nextView;
      },

      update(dt, eng) {
        updateParticles(this.bubbles, dt);

        // Smooth fade/slide transition between views
        if (this.pendingView) {
          this.transitionAlpha = approach(this.transitionAlpha, 0, 6.5, dt);
          if (this.transitionAlpha <= 0.01) {
            this.view = this.pendingView;
            this.pendingView = null;
          }
        } else {
          this.transitionAlpha = approach(this.transitionAlpha, 1, 5.0, dt);
        }

        const ptr = eng.input.pointer;
        const activeButtons =
          this.view === "main"
            ? this.menuButtons
            : this.view === "levels"
            ? [...this.levelButtons, this.backButton]
            : [this.backButton];

        let hoveredId = null;
        for (let i = 0; i < activeButtons.length; i++) {
          const btn = activeButtons[i];
          const isHover = isPointInRect(ptr.x, ptr.y, btn);
          if (isHover) hoveredId = btn.id;
          const prev = this.hoverStates[btn.id] || 0;
          this.hoverStates[btn.id] = approach(prev, isHover ? 1 : 0, 7.5, dt);
        }

        // Keyboard shortcuts
        if (this.view === "main") {
          if (eng.input.wasPressed("Enter") || eng.input.wasPressed("Space")) {
            eng.setState(STATES.PLAYING);
            return;
          }
        } else if (eng.input.wasPressed("Escape")) {
          this.switchView("main");
          return;
        }

        // Click handling
        if (ptr.justClicked && hoveredId && !this.pendingView) {
          if (this.view === "main") {
            if (hoveredId === "play") {
              eng.setState(STATES.PLAYING);
            } else if (hoveredId === "levels") {
              this.switchView("levels");
            } else if (hoveredId === "instructions") {
              this.switchView("instructions");
            } else if (hoveredId === "credits") {
              this.switchView("credits");
            }
          } else if (hoveredId === "back") {
            this.switchView("main");
          } else if (hoveredId.startsWith("level-")) {
            const match = this.levelButtons.find((b) => b.id === hoveredId);
            if (match && this.progression.isUnlocked(match.level.id)) {
              this.selectedLevel = match.level;
            }
          }
        }
      },

      render(renderer, eng) {
        renderer.drawTitleScreen(this, eng.elapsedTime);
      },
    };

    // Playing state (braided delta aqueduct arena with Level 1 guided stage)
    const playingState = {
      environment: new HB.AqueductEnvironment(),
      forges: new HB.ForgeSystem(),
      confluent: new HB.ConfluentBellowsSystem(),
      bladders: new HB.AirBladderSystem(),
      levelGuide: new HB.Level1Guide(),
      hud: new HB.HUD(),
      audio,
      embers: createEmbers(16),
      levelId: LEVELS[0].id,
      levelName: LEVELS[0].name,
      remainingTime: 90,
      enter() {
        this.levelId = titleState.selectedLevel.id;
        this.levelName = titleState.selectedLevel.name;
        this.remainingTime = this.levelId >= 2 ? 75 : 90;
        this.environment.setLevel(this.levelId);
        this.forges = new HB.ForgeSystem();
        this.confluent = new HB.ConfluentBellowsSystem();
        this.bladders = new HB.AirBladderSystem();
        this.levelGuide.reset(this.levelId);
      },
      update(dt, eng) {
        const input = eng.input;

        if (this.levelGuide.completed || this.levelGuide.failed) {
          const ptr = input.pointer;
          const cx = WIDTH / 2;
          const btnY = HEIGHT / 2 + 104;
          const clickRetry = ptr.justClicked && ptr.x >= cx - 168 && ptr.x <= cx - 14 && ptr.y >= btnY && ptr.y <= btnY + 42;
          const clickMenu = ptr.justClicked && ptr.x >= cx + 14 && ptr.x <= cx + 168 && ptr.y >= btnY && ptr.y <= btnY + 42;

          if (input.wasPressed("Enter") || clickRetry) {
            this.enter();
          } else if (input.wasPressed("Escape") || clickMenu) {
            eng.setState(STATES.TITLE);
          }
          return;
        }

        if (input.wasPressed("KeyR")) {
          this.enter();
          return;
        }

        if (input.wasPressed("KeyM")) {
          this.audio.toggleMute();
        }

        if (input.wasPressed("Escape") || input.wasPressed("KeyP")) {
          eng.setState(STATES.PAUSED);
          return;
        }

        this.remainingTime = Math.max(0, this.remainingTime - dt);

        this.environment.update(dt);
        const prevP = this.bladders.pressure;
        this.bladders.update(dt, input);
        if (this.bladders.pressure > prevP + 0.05) {
          this.audio.playBellows();
        }
        this.confluent.update(dt, this.bladders, this.environment, this.forges, this.audio);
        this.forges.update(dt);
        this.levelGuide.update(dt, this);
        if (this.levelGuide.completed) {
          progression.markComplete(this.levelId);
        }
        this.hud.update(dt, this);
        updateParticles(this.embers, dt);
      },
      render(renderer, eng) {
        renderer.drawPlayingScreen(this, eng.elapsedTime);
      },
    };

    // Paused & Settings state
    const pausedState = {
      view: "pause", // "pause" | "settings"
      hoverId: null,
      buttons: [],
      enter() {
        this.view = "pause";
        this.hoverId = null;
      },
      _getButtons() {
        const cx = WIDTH / 2;
        const bw = 260;
        const bh = 46;
        if (this.view === "settings") {
          return [
            { id: "audio", label: audio.muted ? "AUDIO: OFF [M]" : "AUDIO: ON [M]", x: cx - bw / 2, y: HEIGHT / 2 - 24, w: bw, h: bh, primary: false },
            { id: "back", label: "BACK", x: cx - bw / 2, y: HEIGHT / 2 + 40, w: bw, h: bh, primary: true },
          ];
        }
        return [
          { id: "resume", label: "RESUME", x: cx - bw / 2, y: HEIGHT / 2 - 66, w: bw, h: bh, primary: true },
          { id: "settings", label: "SETTINGS", x: cx - bw / 2, y: HEIGHT / 2 - 10, w: bw, h: bh, primary: false },
          { id: "restart", label: "RESTART", x: cx - bw / 2, y: HEIGHT / 2 + 46, w: bw, h: bh, primary: false },
          { id: "menu", label: "MAIN MENU", x: cx - bw / 2, y: HEIGHT / 2 + 102, w: bw, h: bh, primary: false },
        ];
      },
      update(dt, eng) {
        const input = eng.input;
        const ptr = input.pointer;
        this.buttons = this._getButtons();
        this.hoverId = null;

        for (let i = 0; i < this.buttons.length; i++) {
          if (isPointInRect(ptr.x, ptr.y, this.buttons[i])) {
            this.hoverId = this.buttons[i].id;
            break;
          }
        }

        if (input.wasPressed("KeyM")) {
          audio.toggleMute();
        }

        if (input.wasPressed("Escape") || input.wasPressed("KeyP")) {
          if (this.view === "settings") this.view = "pause";
          else eng.setState(STATES.PLAYING);
          return;
        }

        if (ptr.justClicked && this.hoverId) {
          if (this.hoverId === "resume") eng.setState(STATES.PLAYING);
          else if (this.hoverId === "settings") this.view = "settings";
          else if (this.hoverId === "back") this.view = "pause";
          else if (this.hoverId === "audio") audio.toggleMute();
          else if (this.hoverId === "restart") {
            playingState.enter();
            eng.setState(STATES.PLAYING);
          } else if (this.hoverId === "menu") {
            eng.setState(STATES.TITLE);
          }
        }
      },
      render(renderer, eng) {
        renderer.drawPlayingScreen(playingState, eng.elapsedTime);
        renderer.drawPauseOverlay(this);
      },
    };

    engine.registerState(STATES.LOADING, loadingState);
    engine.registerState(STATES.TITLE, titleState);
    engine.registerState(STATES.PLAYING, playingState);
    engine.registerState(STATES.PAUSED, pausedState);

    engine.start(STATES.LOADING);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
