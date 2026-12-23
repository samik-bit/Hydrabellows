/**
 * Hydra Bellows - Interactive Air Bladder System
 * Allows players to select and compress air bladders with smooth
 * keyboard & mouse controls, selection indicators, and compression animations.
 */
window.HB = window.HB || {};

HB.AirBladderSystem = class AirBladderSystem {
  constructor() {
    this.w = HB.CONFIG.WIDTH;
    this.h = HB.CONFIG.HEIGHT;

    // 4 interactive air bladders positioned along the braided aqueduct channels
    this.bladders = [
      { id: 1, key: "1", label: "NW BLADDER", x: 365, y: 215, r: 44, compression: 0, targetComp: 0, hover: 0, jetDir: { x: -1, y: 0.25 } },
      { id: 2, key: "2", label: "SW BLADDER", x: 365, y: 495, r: 44, compression: 0, targetComp: 0, hover: 0, jetDir: { x: 1, y: -0.2 } },
      { id: 3, key: "3", label: "NE BLADDER", x: this.w - 365, y: 215, r: 44, compression: 0, targetComp: 0, hover: 0, jetDir: { x: 1, y: 0.25 } },
      { id: 4, key: "4", label: "SE BLADDER", x: this.w - 365, y: 495, r: 44, compression: 0, targetComp: 0, hover: 0, jetDir: { x: -1, y: -0.2 } },
    ];

    this.selectedIndex = 0;
    this.totalPressure = 0;
    this.airBursts = [];
    this.burstCooldown = 0;
  }

  _approach(current, target, speed, dt) {
    if (current < target) return Math.min(target, current + speed * dt);
    if (current > target) return Math.max(target, current - speed * dt);
    return current;
  }

  _spawnBurst(b, strength) {
    const count = 4 + Math.floor(strength * 5);
    for (let i = 0; i < count; i++) {
      const spread = (Math.random() - 0.5) * 0.8;
      const baseAngle = Math.atan2(b.jetDir.y, b.jetDir.x) + spread;
      const speed = 130 + Math.random() * 140 * (0.5 + strength);
      this.airBursts.push({
        x: b.x + Math.cos(baseAngle) * 28,
        y: b.y + Math.sin(baseAngle) * 28,
        vx: Math.cos(baseAngle) * speed,
        vy: Math.sin(baseAngle) * speed,
        r: 4 + Math.random() * 7,
        alpha: 0.55 + Math.random() * 0.3,
        color: Math.random() > 0.35 ? "#99f6e4" : "#fdba74",
      });
    }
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

    // 3. Determine compression input (keyboard Space/Enter/W/Up OR mouse hold on bladder)
    const keyCompress =
      input.isDown("Space") ||
      input.isDown("Enter") ||
      input.isDown("ArrowUp") ||
      input.isDown("KeyW");
    const mouseCompress = ptr.down && hoveredIndex === this.selectedIndex;

    let pressureSum = 0;
    this.burstCooldown = Math.max(0, this.burstCooldown - dt);

    for (let i = 0; i < this.bladders.length; i++) {
      const b = this.bladders[i];
      const isSelected = i === this.selectedIndex;
      const isHover = i === hoveredIndex;

      b.hover = this._approach(b.hover, isHover ? 1 : 0, 8, dt);

      const shouldCompress = isSelected && (keyCompress || mouseCompress);
      b.targetComp = shouldCompress ? 1 : 0;

      // Smooth springy compression in, slightly faster rebound out
      const speed = shouldCompress ? 4.2 : 5.4;
      const prevComp = b.compression;
      b.compression = this._approach(b.compression, b.targetComp, speed, dt);

      // Emit air/steam jets while actively compressing or releasing
      if (b.compression > 0.25 && shouldCompress && this.burstCooldown <= 0) {
        this._spawnBurst(b, b.compression);
        this.burstCooldown = 0.11;
      } else if (prevComp > 0.65 && !shouldCompress) {
        this._spawnBurst(b, 1.1);
      }

      pressureSum += b.compression;
    }

    this.totalPressure = pressureSum / this.bladders.length;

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
  }

  render(ctx, time) {
    // Draw air/steam bursts underneath/around bladders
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
    const comp = b.compression; // 0..1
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

      // Soft outer halo
      const halo = ctx.createRadialGradient(0, 0, b.r * 0.6, 0, 0, b.r + 22);
      halo.addColorStop(0, isSelected ? "rgba(45, 212, 191, 0.26)" : "rgba(227, 168, 87, 0.16)");
      halo.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, b.r + 22, 0, Math.PI * 2);
      ctx.fill();

      // Rotating dashed selection ring
      ctx.rotate(time * (isSelected ? 0.75 : 0.35));
      ctx.strokeStyle = isSelected ? "#2dd4bf" : "#e3a857";
      ctx.lineWidth = isSelected ? 3 : 2;
      for (let k = 0; k < 4; k++) {
        const start = (k * Math.PI) / 2 + 0.18;
        ctx.beginPath();
        ctx.arc(0, 0, b.r + 12 * pulse, start, start + 0.9);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Compression pressure arc gauge around the bladder
    if (comp > 0.02) {
      ctx.save();
      ctx.strokeStyle = comp > 0.75 ? "#f97316" : "#fdba74";
      ctx.lineWidth = 4;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(0, 0, b.r + 4, -Math.PI / 2, -Math.PI / 2 + comp * Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Bladder base mount ring
    ctx.fillStyle = "rgba(6, 19, 26, 0.72)";
    ctx.beginPath();
    ctx.arc(0, 0, b.r - 2, 0, Math.PI * 2);
    ctx.fill();

    // Animated squashing bellows/bladder chamber
    ctx.save();
    ctx.scale(squashX, squashY);

    const bodyGrad = ctx.createRadialGradient(-6, -8, 6, 0, 0, b.r - 4);
    if (comp > 0.5) {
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

    // Bronze band ribs across the bladder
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

    // Pressure percentage readout under bladder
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
