/**
 * Hydra Bellows - Interactive Air Bladder System
 * Generates capped compressed air while consuming limited energy.
 * Includes compression progress indicators, regeneration, and visual feedback.
 */
window.HB = window.HB || {};

HB.AirBladderSystem = class AirBladderSystem {
  constructor() {
    this.w = HB.CONFIG.WIDTH;
    this.h = HB.CONFIG.HEIGHT;

    // 4 interactive air bladders positioned along the braided aqueduct channels
    this.bladders = [
      { id: 1, key: "1", label: "NW BLADDER", x: 365, y: 215, r: 44, compression: 0, hover: 0, flash: 0, targetForge: { x: 168, y: 278 }, jetDir: { x: -1, y: 0.25 } },
      { id: 2, key: "2", label: "SW BLADDER", x: 365, y: 495, r: 44, compression: 0, hover: 0, flash: 0, targetForge: { x: 168, y: 278 }, jetDir: { x: -0.6, y: -0.8 } },
      { id: 3, key: "3", label: "NE BLADDER", x: this.w - 365, y: 215, r: 44, compression: 0, hover: 0, flash: 0, targetForge: { x: this.w - 168, y: 278 }, jetDir: { x: 1, y: 0.25 } },
      { id: 4, key: "4", label: "SE BLADDER", x: this.w - 365, y: 495, r: 44, compression: 0, hover: 0, flash: 0, targetForge: { x: this.w - 168, y: 278 }, jetDir: { x: 0.6, y: -0.8 } },
    ];

    this.selectedIndex = 0;

    // Capped resource pools
    this.pressure = 0;
    this.maxPressure = 100;
    this.pressureGenRate = 28; // pressure/sec while compressing
    this.pressureDecayRate = 4.5; // gentle passive bleed/consumption

    this.energy = 100;
    this.maxEnergy = 100;
    this.energyDrainRate = 32; // energy/sec while compressing
    this.energyRegenRate = 20; // energy/sec while resting
    this.exhausted = false;
    this.statusMessage = "";
    this.statusTimer = 0;

    this.airBursts = [];
    this.airStreams = [];
    this.burstCooldown = 0;
  }

  _approach(current, target, speed, dt) {
    if (current < target) return Math.min(target, current + speed * dt);
    if (current > target) return Math.max(target, current - speed * dt);
    return current;
  }

  _setStatus(msg, duration = 1.2) {
    this.statusMessage = msg;
    this.statusTimer = duration;
  }

  _spawnBurst(b, strength) {
    const count = 4 + Math.floor(strength * 5);
    for (let i = 0; i < count; i++) {
      const spread = (Math.random() - 0.5) * 0.8;
      const baseAngle = Math.atan2(b.jetDir.y, b.jetDir.x) + spread;
      const speed = 120 + Math.random() * 140 * (0.5 + strength);
      this.airBursts.push({
        x: b.x + Math.cos(baseAngle) * 26,
        y: b.y + Math.sin(baseAngle) * 26,
        vx: Math.cos(baseAngle) * speed,
        vy: Math.sin(baseAngle) * speed,
        r: 4 + Math.random() * 6,
        alpha: 0.55 + Math.random() * 0.3,
        color: Math.random() > 0.35 ? "#99f6e4" : "#fdba74",
      });
    }
  }

  _spawnAirStream(b) {
    this.airStreams.push({
      x: b.x,
      y: b.y,
      tx: b.targetForge.x,
      ty: b.targetForge.y,
      t: 0,
      speed: 1.65 + Math.random() * 0.4,
      size: 5 + Math.random() * 4,
    });
  }

  update(dt, input) {
    const ptr = input.pointer;

    // 1. Direct keyboard selection via number keys 1-4
    if (input.wasPressed("Digit1") || input.wasPressed("Numpad1")) this.selectedIndex = 0;
    if (input.wasPressed("Digit2") || input.wasPressed("Numpad2")) this.selectedIndex = 1;
    if (input.wasPressed("Digit3") || input.wasPressed("Numpad3")) this.selectedIndex = 2;
    if (input.wasPressed("Digit4") || input.wasPressed("Numpad4")) this.selectedIndex = 3;

    // Cycle selection with Left/Right, A/D, or Tab
    if (input.wasPressed("ArrowRight") || input.wasPressed("KeyD") || input.wasPressed("Tab")) {
      this.selectedIndex = (this.selectedIndex + 1) % this.bladders.length;
    }
    if (input.wasPressed("ArrowLeft") || input.wasPressed("KeyA")) {
      this.selectedIndex = (this.selectedIndex - 1 + this.bladders.length) % this.bladders.length;
    }

    // 2. Mouse hover & click selection
    let hoveredIndex = -1;
    for (let i = 0; i < this.bladders.length; i++) {
      const b = this.bladders[i];
      const dx = ptr.x - b.x;
      const dy = ptr.y - b.y;
      if (dx * dx + dy * dy <= (b.r + 16) * (b.r + 16)) {
        hoveredIndex = i;
        break;
      }
    }

    if (hoveredIndex !== -1 && ptr.justClicked) {
      this.selectedIndex = hoveredIndex;
    }

    // 3. Determine whether player is trying to compress the active bladder
    const keyCompress =
      input.isDown("Space") ||
      input.isDown("Enter") ||
      input.isDown("ArrowUp") ||
      input.isDown("KeyW");
    const mouseCompress = ptr.down && hoveredIndex === this.selectedIndex;
    const wantsCompress = keyCompress || mouseCompress;

    // Exhaustion lockout clears once energy recovers above 20%
    if (this.exhausted && this.energy >= 20) {
      this.exhausted = false;
    }

    const canCompress = wantsCompress && !this.exhausted && this.energy > 0 && this.pressure < this.maxPressure;

    if (wantsCompress && !canCompress) {
      if (this.pressure >= this.maxPressure) {
        this._setStatus("PRESSURE AT MAX CAPACITY (100%)", 0.7);
      } else if (this.exhausted || this.energy <= 0) {
        this._setStatus("LOW ENERGY — RECHARGING...", 0.7);
      }
    }

    // Update energy & capped pressure
    if (canCompress) {
      this.energy = Math.max(0, this.energy - this.energyDrainRate * dt);
      if (this.energy <= 0) {
        this.exhausted = true;
        this._setStatus("ENERGY DEPLETED — RECHARGING", 1.2);
      }
      this.pressure = Math.min(this.maxPressure, this.pressure + this.pressureGenRate * dt);
    } else {
      this.energy = Math.min(this.maxEnergy, this.energy + this.energyRegenRate * dt);
      this.pressure = Math.max(0, this.pressure - this.pressureDecayRate * dt);
    }

    this.statusTimer = Math.max(0, this.statusTimer - dt);
    if (this.statusTimer <= 0) this.statusMessage = "";

    this.burstCooldown = Math.max(0, this.burstCooldown - dt);

    for (let i = 0; i < this.bladders.length; i++) {
      const b = this.bladders[i];
      const isSelected = i === this.selectedIndex;
      const isHover = i === hoveredIndex;

      b.hover = this._approach(b.hover, isHover ? 1 : 0, 8, dt);
      b.flash = Math.max(0, b.flash - 2.5 * dt);

      const activeCompress = isSelected && canCompress;
      const speed = activeCompress ? 4.2 : 5.4;
      const prevComp = b.compression;
      b.compression = this._approach(b.compression, activeCompress ? 1 : 0, speed, dt);

      if (activeCompress && this.burstCooldown <= 0) {
        this._spawnBurst(b, b.compression);
        this._spawnAirStream(b);
        this.burstCooldown = 0.14;
      } else if (prevComp > 0.7 && !activeCompress) {
        this._spawnBurst(b, 1.0);
        b.flash = 0.9;
      }
    }

    // 4. Update air burst particles
    for (let i = this.airBursts.length - 1; i >= 0; i--) {
      const p = this.airBursts[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      p.r += 14 * dt;
      p.alpha -= 1.15 * dt;
      if (p.alpha <= 0) {
        this.airBursts.splice(i, 1);
      }
    }

    // 5. Update compressed air stream orbs traveling to the forge
    for (let i = this.airStreams.length - 1; i >= 0; i--) {
      const s = this.airStreams[i];
      s.t += s.speed * dt;
      if (s.t >= 1) {
        this.airStreams.splice(i, 1);
      }
    }
  }

  render(ctx, time) {
    // Draw compressed air stream orbs traveling toward the forges
    ctx.save();
    for (let i = 0; i < this.airStreams.length; i++) {
      const s = this.airStreams[i];
      const u = s.t;
      const x = s.x + (s.tx - s.x) * u;
      const y = s.y + (s.ty - s.y) * u - Math.sin(u * Math.PI) * 32;
      ctx.globalAlpha = 1 - u * 0.6;
      ctx.fillStyle = "#99f6e4";
      ctx.beginPath();
      ctx.arc(x, y, s.size * (1 - u * 0.3), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Draw air/steam bursts
    ctx.save();
    for (let i = 0; i < this.airBursts.length; i++) {
      const p = this.airBursts[i];
      ctx.globalAlpha = Math.max(0, p.alpha);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    for (let i = 0; i < this.bladders.length; i++) {
      this._drawBladder(ctx, this.bladders[i], i === this.selectedIndex, time);
    }
  }

  _drawBladder(ctx, b, isSelected, time) {
    const comp = b.compression;
    const squashX = 1 + comp * 0.24;
    const squashY = 1 - comp * 0.34;
    const pulse = 0.92 + Math.sin(time * 5 + b.id) * 0.08;

    ctx.save();
    ctx.translate(b.x, b.y);

    // Selection indicator: rotating bracket ring & glow
    if (isSelected || b.hover > 0.05) {
      const alpha = isSelected ? 0.95 : b.hover * 0.55;
      ctx.save();
      ctx.globalAlpha = alpha;

      const haloColor = this.exhausted && isSelected
        ? "rgba(239, 68, 68, 0.26)"
        : isSelected
        ? "rgba(45, 212, 191, 0.26)"
        : "rgba(227, 168, 87, 0.16)";

      const halo = ctx.createRadialGradient(0, 0, b.r * 0.6, 0, 0, b.r + 22);
      halo.addColorStop(0, haloColor);
      halo.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, b.r + 22, 0, Math.PI * 2);
      ctx.fill();

      ctx.rotate(time * (isSelected ? 0.75 : 0.35));
      ctx.strokeStyle = this.exhausted && isSelected ? "#f87171" : isSelected ? "#2dd4bf" : "#e3a857";
      ctx.lineWidth = isSelected ? 3 : 2;
      for (let k = 0; k < 4; k++) {
        const start = (k * Math.PI) / 2 + 0.18;
        ctx.beginPath();
        ctx.arc(0, 0, b.r + 12 * pulse, start, start + 0.9);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Compression progress arc gauge around the bladder
    ctx.save();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.12)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, b.r + 4, 0, Math.PI * 2);
    ctx.stroke();

    if (comp > 0.01) {
      ctx.strokeStyle = comp > 0.75 ? "#f97316" : "#fdba74";
      ctx.lineWidth = 4;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(0, 0, b.r + 4, -Math.PI / 2, -Math.PI / 2 + comp * Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // Base mount ring
    ctx.fillStyle = "rgba(6, 19, 26, 0.72)";
    ctx.beginPath();
    ctx.arc(0, 0, b.r - 2, 0, Math.PI * 2);
    ctx.fill();

    // Animated squashing bellows/bladder chamber
    ctx.save();
    ctx.scale(squashX, squashY);

    const bodyGrad = ctx.createRadialGradient(-6, -8, 6, 0, 0, b.r - 4);
    if (this.exhausted && isSelected) {
      bodyGrad.addColorStop(0, "#94a3b8");
      bodyGrad.addColorStop(0.45, "#475569");
      bodyGrad.addColorStop(1, "#1e293b");
    } else if (comp > 0.5) {
      bodyGrad.addColorStop(0, "#fff7ed");
      bodyGrad.addColorStop(0.45, "#f97316");
      bodyGrad.addColorStop(1, "#7c2d12");
    } else {
      bodyGrad.addColorStop(0, "#99f6e4");
      bodyGrad.addColorStop(0.45, "#0d9488");
      bodyGrad.addColorStop(1, "#134e4a");
    }

    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.arc(0, 0, b.r - 6, 0, Math.PI * 2);
    ctx.fill();

    // Bronze band ribs
    ctx.strokeStyle = "#e3a857";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, b.r - 6, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = "rgba(15, 23, 42, 0.55)";
    ctx.lineWidth = 2.5;
    for (let ry = -14; ry <= 14; ry += 14) {
      ctx.beginPath();
      ctx.moveTo(-(b.r - 12), ry);
      ctx.quadraticCurveTo(0, ry + (comp > 0 ? 4 : -4), b.r - 12, ry);
      ctx.stroke();
    }
    ctx.restore();

    // Flash ring on cycle release
    if (b.flash > 0.02) {
      ctx.save();
      ctx.globalAlpha = b.flash;
      ctx.strokeStyle = "#fdba74";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, b.r + (1 - b.flash) * 24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Keycap badge (1, 2, 3, 4)
    ctx.save();
    ctx.fillStyle = isSelected ? "#2dd4bf" : "#1e2c33";
    ctx.strokeStyle = isSelected ? "#ffffff" : "#b87333";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, -b.r - 16, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "800 13px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = isSelected ? "#06131a" : "#f8f4ed";
    ctx.fillText(b.key, 0, -b.r - 15.5);
    ctx.restore();

    // Compression percentage readout under bladder
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "700 12px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = comp > 0.05 ? "#fdba74" : "#9cc2c8";
    ctx.fillText(`${Math.round(comp * 100)}%`, 0, b.r + 22);
    ctx.restore();

    ctx.restore();
  }
};
