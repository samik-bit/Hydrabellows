/**
 * Hydra Bellows - Professional Gameplay HUD
 * Displays live animated progress bars for:
 *  - Available Air Pressure
 *  - Compression Energy
 *  - West & East Forge Temperatures
 *  - Remaining Time
 *  - Current Level
 *  - Confluent Bellows Status
 */
window.HB = window.HB || {};

HB.HUD = class HUD {
  constructor() {
    this.w = HB.CONFIG.WIDTH;
    this.h = HB.CONFIG.HEIGHT;

    // Smoothly animated display values (0..100)
    this.dispPressure = 0;
    this.dispEnergy = 100;
    this.dispWest = 32;
    this.dispEast = 38;
  }

  _lerp(cur, target, dt, speed = 8) {
    return cur + (target - cur) * Math.min(1, dt * speed);
  }

  update(dt, stateData) {
    const b = stateData.bladders;
    const f = stateData.forges;
    if (b) {
      this.dispPressure = this._lerp(this.dispPressure, b.pressure, dt, 9);
      this.dispEnergy = this._lerp(this.dispEnergy, b.energy, dt, 9);
    }
    if (f && f.forges.length >= 2) {
      this.dispWest = this._lerp(this.dispWest, f.forges[0].temp, dt, 7);
      this.dispEast = this._lerp(this.dispEast, f.forges[1].temp, dt, 7);
    }
  }

  _formatTime(sec) {
    const s = Math.max(0, Math.ceil(sec));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${String(m).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
  }

  render(ctx, time, stateData) {
    const bladders = stateData.bladders;
    const confluent = stateData.confluent;
    const forges = stateData.forges;
    const remaining = stateData.remainingTime || 0;
    const lowTime = remaining <= 15 && remaining > 0;

    // ---------------------------------------------------------
    // TOP COMMAND BAR (Level | Timer | Bellows Status | Controls)
    // ---------------------------------------------------------
    ctx.save();
    ctx.fillStyle = "rgba(6, 19, 26, 0.90)";
    ctx.fillRect(0, 0, this.w, 60);
    ctx.strokeStyle = "#b87333";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 60);
    ctx.lineTo(this.w, 60);
    ctx.stroke();

    // Teal accent hairline
    ctx.strokeStyle = "rgba(45, 212, 191, 0.35)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 62);
    ctx.lineTo(this.w, 62);
    ctx.stroke();

    // Left: Current Level
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.font = "800 11px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = "#2dd4bf";
    ctx.fillText("CURRENT STAGE", 24, 19);

    ctx.font = "800 18px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = "#f8f4ed";
    ctx.fillText(`LVL ${stateData.levelId || 1} — ${stateData.levelName}`, 24, 41);

    // Center: Countdown Timer pill
    const tW = 148;
    const tH = 42;
    const tx = this.w / 2 - tW / 2;
    const ty = 9;
    const timerPulse = lowTime ? 0.55 + Math.sin(time * 9) * 0.45 : 1;

    ctx.save();
    ctx.globalAlpha = timerPulse;
    ctx.fillStyle = lowTime ? "rgba(153, 27, 27, 0.85)" : "rgba(15, 36, 46, 0.95)";
    this._roundRect(ctx, tx, ty, tW, tH, 9);
    ctx.fill();
    ctx.strokeStyle = lowTime ? "#fca5a5" : "#e3a857";
    ctx.lineWidth = 1.8;
    this._roundRect(ctx, tx, ty, tW, tH, 9);
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.font = "700 10px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = lowTime ? "#fecaca" : "#9cc2c8";
    ctx.fillText("TIME REMAINING", this.w / 2, ty + 12);

    ctx.font = "900 20px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = lowTime ? "#ffffff" : "#fde68a";
    ctx.fillText(this._formatTime(remaining), this.w / 2, ty + 30);
    ctx.restore();

    // Right: Bellows Status Badge
    const mode = bladders && bladders.exhausted ? "EXHAUSTED" : confluent ? confluent.hub.mode : "IDLE";
    const statusColor =
      mode === "EXHAUSTED"
        ? "#ef4444"
        : mode === "SURGING"
        ? "#f97316"
        : mode === "FLOWING"
        ? "#2dd4bf"
        : "#64748b";

    const bx = this.w - 220;
    ctx.fillStyle = "rgba(15, 36, 46, 0.92)";
    this._roundRect(ctx, bx, 11, 196, 38, 8);
    ctx.fill();
    ctx.strokeStyle = statusColor;
    ctx.lineWidth = 1.8;
    this._roundRect(ctx, bx, 11, 196, 38, 8);
    ctx.stroke();

    // Status indicator dot
    ctx.fillStyle = statusColor;
    ctx.beginPath();
    ctx.arc(bx + 20, 30, 5.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.textAlign = "left";
    ctx.font = "700 10px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = "#9cc2c8";
    ctx.fillText("BELLOWS STATUS", bx + 34, 22);
    ctx.font = "900 14px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = "#f8f4ed";
    ctx.fillText(mode, bx + 34, 38);

    // Sound mute indicator pill (press M to toggle)
    const muted = stateData.audio ? stateData.audio.muted : false;
    ctx.textAlign = "right";
    ctx.font = "700 11px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = muted ? "#f87171" : "#2dd4bf";
    ctx.fillText(muted ? "🔇 MUTED [M]" : "🔊 SFX ON [M]", bx - 18, 30);

    ctx.restore();

    // ---------------------------------------------------------
    // BOTTOM TELEMETRY CONSOLE
    // (West Forge | Air Pressure | Compression Energy | East Forge)
    // ---------------------------------------------------------
    const pW = 980;
    const pH = 66;
    const px = this.w / 2 - pW / 2;
    const py = this.h - pH - 10;

    ctx.save();
    ctx.fillStyle = "rgba(6, 19, 26, 0.90)";
    this._roundRect(ctx, px, py, pW, pH, 12);
    ctx.fill();
    ctx.strokeStyle = "rgba(205, 127, 50, 0.65)";
    ctx.lineWidth = 2;
    this._roundRect(ctx, px, py, pW, pH, 12);
    ctx.stroke();

    // West Forge Bar
    const wForge = forges ? forges.forges[0] : null;
    const wWarn = wForge && wForge.status !== "OPTIMAL";
    this._drawBar(
      ctx,
      px + 20,
      py + 14,
      205,
      "WEST FORGE",
      `${Math.round(this.dispWest * 10)}°C`,
      this.dispWest / 100,
      wForge && wForge.status === "OVERHEAT" ? "#ef4444" : wForge && wForge.status === "LOW" ? "#38bdf8" : "#f97316",
      wWarn ? wForge.status : null,
      time
    );

    // Air Pressure Bar
    const pFull = this.dispPressure >= 99;
    this._drawBar(
      ctx,
      px + 260,
      py + 14,
      215,
      "AIR PRESSURE",
      `${Math.round(this.dispPressure)} / 100`,
      this.dispPressure / 100,
      "#f97316",
      pFull ? "MAX" : null,
      time
    );

    // Compression Energy Bar
    const eLow = bladders && (bladders.exhausted || this.dispEnergy < 22);
    this._drawBar(
      ctx,
      px + 505,
      py + 14,
      215,
      "COMPRESSION ENERGY",
      `${Math.round(this.dispEnergy)} / 100`,
      this.dispEnergy / 100,
      eLow ? "#ef4444" : "#2dd4bf",
      eLow ? "LOW" : null,
      time
    );

    // East Forge Bar
    const eForge = forges ? forges.forges[1] : null;
    const eWarn = eForge && eForge.status !== "OPTIMAL";
    this._drawBar(
      ctx,
      px + 755,
      py + 14,
      205,
      "EAST FORGE",
      `${Math.round(this.dispEast * 10)}°C`,
      this.dispEast / 100,
      eForge && eForge.status === "OVERHEAT" ? "#ef4444" : eForge && eForge.status === "LOW" ? "#38bdf8" : "#f97316",
      eWarn ? eForge.status : null,
      time
    );

    // Active status message above bottom console
    if (bladders && bladders.statusMessage) {
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = "800 12px 'Segoe UI', system-ui, sans-serif";
      ctx.fillStyle = bladders.exhausted ? "#fca5a5" : "#fde68a";
      ctx.fillText(bladders.statusMessage, this.w / 2, py - 12);
    }

    ctx.restore();
  }

  _drawBar(ctx, x, y, w, label, valueText, pct, color, warningTag, time) {
    const clamped = Math.max(0, Math.min(1, pct));
    ctx.save();

    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.font = "800 11px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = "#9cc2c8";
    ctx.fillText(label, x, y + 6);

    ctx.textAlign = "right";
    ctx.fillStyle = "#f8f4ed";
    ctx.fillText(valueText, x + w, y + 6);

    // Track
    const barY = y + 20;
    const barH = 14;
    ctx.fillStyle = "rgba(255, 255, 255, 0.10)";
    this._roundRect(ctx, x, barY, w, barH, 7);
    ctx.fill();

    // Animated fill
    if (clamped > 0.01) {
      ctx.fillStyle = color;
      this._roundRect(ctx, x, barY, Math.max(10, w * clamped), barH, 7);
      ctx.fill();
    }

    // Subtle border
    ctx.strokeStyle = warningTag ? color : "rgba(255, 255, 255, 0.16)";
    ctx.lineWidth = warningTag ? 1.8 : 1;
    this._roundRect(ctx, x, barY, w, barH, 7);
    ctx.stroke();

    // Pulsing warning tag centered below label if active
    if (warningTag) {
      const pulse = 0.55 + Math.sin(time * 8) * 0.45;
      ctx.globalAlpha = pulse;
      ctx.textAlign = "center";
      ctx.font = "900 10px 'Segoe UI', system-ui, sans-serif";
      ctx.fillStyle = warningTag === "OVERHEAT" || warningTag === "LOW" ? "#fde047" : "#ffffff";
      ctx.fillText(warningTag, x + w / 2, barY + barH / 2 + 0.5);
    }

    ctx.restore();
  }

  _roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }
};
