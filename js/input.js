/**
 * Hydra Bellows - Input Manager
 * Tracks keyboard and pointer state mapped to the 1280x720 logical canvas.
 */
window.HB = window.HB || {};

HB.InputManager = class InputManager {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.justPressed = new Set();
    this.pointer = {
      x: HB.CONFIG.WIDTH / 2,
      y: HB.CONFIG.HEIGHT / 2,
      down: false,
      justClicked: false,
    };

    this._onKeyDown = this._handleKeyDown.bind(this);
    this._onKeyUp = this._handleKeyUp.bind(this);
    this._onPointerMove = this._handlePointerMove.bind(this);
    this._onPointerDown = this._handlePointerDown.bind(this);
    this._onPointerUp = this._handlePointerUp.bind(this);
    this._onBlur = this._handleBlur.bind(this);

    window.addEventListener("keydown", this._onKeyDown);
    window.addEventListener("keyup", this._onKeyUp);
    window.addEventListener("blur", this._onBlur);

    this.canvas.addEventListener("pointermove", this._onPointerMove);
    this.canvas.addEventListener("pointerdown", this._onPointerDown);
    window.addEventListener("pointerup", this._onPointerUp);
  }

  _handleKeyDown(e) {
    const code = e.code;
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(code)) {
      e.preventDefault();
    }
    if (!this.keys.has(code)) {
      this.justPressed.add(code);
    }
    this.keys.add(code);
  }

  _handleKeyUp(e) {
    this.keys.delete(e.code);
  }

  _updatePointerCoords(e) {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const scaleX = HB.CONFIG.WIDTH / rect.width;
    const scaleY = HB.CONFIG.HEIGHT / rect.height;

    this.pointer.x = Math.max(0, Math.min(HB.CONFIG.WIDTH, (e.clientX - rect.left) * scaleX));
    this.pointer.y = Math.max(0, Math.min(HB.CONFIG.HEIGHT, (e.clientY - rect.top) * scaleY));
  }

  _handlePointerMove(e) {
    this._updatePointerCoords(e);
  }

  _handlePointerDown(e) {
    this._updatePointerCoords(e);
    this.pointer.down = true;
    this.pointer.justClicked = true;
    this.canvas.focus();
  }

  _handlePointerUp() {
    this.pointer.down = false;
  }

  _handleBlur() {
    this.keys.clear();
    this.justPressed.clear();
    this.pointer.down = false;
    this.pointer.justClicked = false;
  }

  isDown(code) {
    return this.keys.has(code);
  }

  wasPressed(code) {
    return this.justPressed.has(code);
  }

  endFrame() {
    this.justPressed.clear();
    this.pointer.justClicked = false;
  }

  destroy() {
    window.removeEventListener("keydown", this._onKeyDown);
    window.removeEventListener("keyup", this._onKeyUp);
    window.removeEventListener("blur", this._onBlur);
    this.canvas.removeEventListener("pointermove", this._onPointerMove);
    this.canvas.removeEventListener("pointerdown", this._onPointerDown);
    window.removeEventListener("pointerup", this._onPointerUp);
  }
};
