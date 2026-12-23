/**
 * Hydra Bellows - Core Game Engine
 * Manages the fixed/clamped timestep loop and state machine.
 */
window.HB = window.HB || {};

HB.GameEngine = class GameEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.input = new HB.InputManager(canvas);
    this.renderer = new HB.Renderer(this.ctx);

    this.states = new Map();
    this.currentStateName = null;
    this.currentState = null;

    this.rafId = null;
    this.lastTimestamp = 0;
    this.elapsedTime = 0;
    this.running = false;

    this._loop = this._tick.bind(this);
  }

  registerState(name, stateImpl) {
    this.states.set(name, stateImpl);
  }

  setState(name) {
    const next = this.states.get(name);
    if (!next) {
      throw new Error(`Unknown game state: "${name}"`);
    }
    if (this.currentState && typeof this.currentState.exit === "function") {
      this.currentState.exit(this);
    }
    this.currentStateName = name;
    this.currentState = next;
    if (typeof this.currentState.enter === "function") {
      this.currentState.enter(this);
    }
  }

  start(initialState) {
    if (this.running) return;
    this.setState(initialState);
    this.running = true;
    this.lastTimestamp = performance.now();
    this.rafId = requestAnimationFrame(this._loop);
  }

  stop() {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.input.destroy();
  }

  _tick(timestamp) {
    if (!this.running) return;

    const rawDt = (timestamp - this.lastTimestamp) / 1000;
    this.lastTimestamp = timestamp;
    const dt = Math.min(Math.max(rawDt, 0), HB.CONFIG.MAX_DT);
    this.elapsedTime += dt;

    if (this.currentState) {
      if (typeof this.currentState.update === "function") {
        this.currentState.update(dt, this);
      }
      if (typeof this.currentState.render === "function") {
        this.currentState.render(this.renderer, this);
      }
    }

    this.input.endFrame();
    this.rafId = requestAnimationFrame(this._loop);
  }
};
