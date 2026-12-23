/**
 * Hydra Bellows - Game Entry Point & State Definitions
 */
(function () {
  "use strict";

  const { WIDTH, HEIGHT, LOADING_DURATION, STATES, COLORS } = HB.CONFIG;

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

  function updateEmbers(embers, dt) {
    for (let i = 0; i < embers.length; i++) {
      const p = embers[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (p.y < -12) {
        p.y = HEIGHT + 12;
        p.x = Math.random() * WIDTH;
      }
      if (p.x < -12) p.x = WIDTH + 12;
      if (p.x > WIDTH + 12) p.x = -12;
    }
  }

  function isPointInRect(px, py, rect) {
    return px >= rect.x && px <= rect.x + rect.w && py >= rect.y && py <= rect.y + rect.h;
  }

  function init() {
    const canvas = document.getElementById("game-canvas");
    if (!canvas) {
      throw new Error("Could not find #game-canvas element.");
    }

    const engine = new HB.GameEngine(canvas);

    // Loading state
    const loadingState = {
      timer: 0,
      progress: 0,
      statusText: "Igniting the furnace...",
      embers: createEmbers(36),
      enter() {
        this.timer = 0;
        this.progress = 0;
        this.statusText = "Igniting the furnace...";
      },
      update(dt, eng) {
        this.timer += dt;
        this.progress = Math.min(1, this.timer / LOADING_DURATION);
        updateEmbers(this.embers, dt);

        if (this.progress < 0.35) {
          this.statusText = "Igniting the furnace...";
        } else if (this.progress < 0.7) {
          this.statusText = "Calibrating Hydra Bellows...";
        } else if (this.progress < 1) {
          this.statusText = "Preparing 1280×720 arena...";
        } else {
          eng.setState(STATES.TITLE);
        }
      },
      render(renderer, eng) {
        renderer.drawLoadingScreen(this, eng.elapsedTime);
      },
    };

    // Title state
    const titleState = {
      embers: createEmbers(40),
      startButton: {
        x: WIDTH / 2 - 140,
        y: HEIGHT / 2 + 138,
        w: 280,
        h: 62,
      },
      hoverStart: false,
      update(dt, eng) {
        updateEmbers(this.embers, dt);
        const ptr = eng.input.pointer;
        this.hoverStart = isPointInRect(ptr.x, ptr.y, this.startButton);

        if (
          (this.hoverStart && ptr.justClicked) ||
          eng.input.wasPressed("Enter") ||
          eng.input.wasPressed("Space")
        ) {
          eng.setState(STATES.PLAYING);
        }
      },
      render(renderer, eng) {
        renderer.drawTitleScreen(this, eng.elapsedTime);
      },
    };

    // Playing state (basic interactive foundation)
    const playingState = {
      embers: createEmbers(28),
      player: { x: WIDTH / 2, y: HEIGHT / 2, speed: 340 },
      bellowsBoost: false,
      enter() {
        this.player.x = WIDTH / 2;
        this.player.y = HEIGHT / 2;
      },
      update(dt, eng) {
        const input = eng.input;

        if (input.wasPressed("Escape") || input.wasPressed("KeyP")) {
          eng.setState(STATES.PAUSED);
          return;
        }

        let dx = 0;
        let dy = 0;
        if (input.isDown("ArrowLeft") || input.isDown("KeyA")) dx -= 1;
        if (input.isDown("ArrowRight") || input.isDown("KeyD")) dx += 1;
        if (input.isDown("ArrowUp") || input.isDown("KeyW")) dy -= 1;
        if (input.isDown("ArrowDown") || input.isDown("KeyS")) dy += 1;

        if (dx !== 0 && dy !== 0) {
          const inv = 1 / Math.SQRT2;
          dx *= inv;
          dy *= inv;
        }

        this.bellowsBoost = input.isDown("Space");
        const speed = this.bellowsBoost ? this.player.speed * 1.45 : this.player.speed;

        this.player.x = Math.max(70, Math.min(WIDTH - 70, this.player.x + dx * speed * dt));
        this.player.y = Math.max(120, Math.min(HEIGHT - 70, this.player.y + dy * speed * dt));

        updateEmbers(this.embers, dt);
      },
      render(renderer, eng) {
        renderer.drawPlayingScreen(this, eng.elapsedTime);
      },
    };

    // Paused state
    const pausedState = {
      update(dt, eng) {
        if (eng.input.wasPressed("Escape") || eng.input.wasPressed("KeyP")) {
          eng.setState(STATES.PLAYING);
        } else if (eng.input.wasPressed("Enter")) {
          eng.setState(STATES.TITLE);
        }
      },
      render(renderer, eng) {
        renderer.drawPlayingScreen(playingState, eng.elapsedTime);
        renderer.drawPauseOverlay();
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
