/**
 * Hydra Bellows - Canvas Renderer
 * Handles background atmosphere, loading screen, title screen, and starter scene.
 */
window.HB = window.HB || {};

HB.Renderer = class Renderer {
  constructor(ctx) {
    this.ctx = ctx;
    this.w = HB.CONFIG.WIDTH;
    this.h = HB.CONFIG.HEIGHT;
    this.colors = HB.CONFIG.COLORS;
  }

  clearBackground(time) {
    const ctx = this.ctx;
    const grad = ctx.createLinearGradient(0, 0, 0, this.h);
    grad.addColorStop(0, this.colors.bgTop);
    grad.addColorStop(1, this.colors.bgBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.w, this.h);

    // Subtle forged glow near bottom center
    const pulse = 0.85 + Math.sin(time * 1.8) * 0.15;
    const glow = ctx.createRadialGradient(
      this.w * 0.5,
      this.h * 0.82,
      20,
      this.w * 0.5,
      this.h * 0.82,
      460 * pulse
    );
    glow.addColorStop(0, "rgba(249, 115, 22, 0.18)");
    glow.addColorStop(0.5, "rgba(45, 212, 191, 0.05)");
    glow.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, this.w, this.h);
  }

  drawEmbers(embers) {
    const ctx = this.ctx;
    for (let i = 0; i < embers.length; i++) {
      const p = embers[i];
      ctx.save();
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  drawBellowsEmblem(cx, cy, scale, time, breathAmount = 1) {
    const ctx = this.ctx;
    const pump = 1 + Math.sin(time * 3.2) * 0.08 * breathAmount;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);

    // Outer arcane ring
    ctx.strokeStyle = "rgba(45, 212, 191, 0.35)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 74, 0, Math.PI * 2);
    ctx.stroke();

    // Rotating accent arcs
    ctx.save();
    ctx.rotate(time * 0.45);
    ctx.strokeStyle = this.colors.accent;
    ctx.lineWidth = 4;
    for (let i = 0; i < 3; i++) {
      const start = (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.arc(0, 0, 84, start, start + 0.85);
      ctx.stroke();
    }
    ctx.restore();

    // Stylized bellows chamber (pulsing core)
    ctx.save();
    ctx.scale(pump, 1 / Math.sqrt(pump));
    const coreGrad = ctx.createRadialGradient(0, -10, 6, 0, 0, 48);
    coreGrad.addColorStop(0, this.colors.accentBright);
    coreGrad.addColorStop(0.55, this.colors.accent);
    coreGrad.addColorStop(1, this.colors.hydraDeep);
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.moveTo(-48, 22);
    ctx.quadraticCurveTo(-56, -24, 0, -44);
    ctx.quadraticCurveTo(56, -24, 48, 22);
    ctx.quadraticCurveTo(0, 42, -48, 22);
    ctx.closePath();
    ctx.fill();

    // Bellows ribs
    ctx.strokeStyle = "rgba(15, 23, 42, 0.55)";
    ctx.lineWidth = 3;
    for (let r = -22; r <= 22; r += 22) {
      ctx.beginPath();
      ctx.moveTo(r, -28);
      ctx.quadraticCurveTo(r * 1.15, 2, r * 0.85, 26);
      ctx.stroke();
    }
    ctx.restore();

    // Three stylized hydra crest prongs
    ctx.fillStyle = this.colors.hydraTeal;
    const angles = [-0.55, 0, 0.55];
    for (let i = 0; i < angles.length; i++) {
      ctx.save();
      ctx.rotate(angles[i] + Math.sin(time * 2.5 + i) * 0.05);
      ctx.beginPath();
      ctx.moveTo(-8, -32);
      ctx.lineTo(0, -64);
      ctx.lineTo(8, -32);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  drawLoadingScreen(stateData, time) {
    const ctx = this.ctx;
    const cx = this.w / 2;
    const cy = this.h / 2;
    const progress = Math.max(0, Math.min(1, stateData.progress));

    this.clearBackground(time);
    this.drawEmbers(stateData.embers);

    this.drawBellowsEmblem(cx, cy - 88, 1.05, time, 1.2);

    // Title
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "800 54px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = this.colors.textPrimary;
    ctx.shadowColor = "rgba(249, 115, 22, 0.45)";
    ctx.shadowBlur = 22;
    ctx.fillText("HYDRA BELLOWS", cx, cy + 48);
    ctx.restore();

    // Subtitle / loading status
    ctx.save();
    ctx.textAlign = "center";
    ctx.font = "500 18px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = this.colors.textMuted;
    ctx.fillText(stateData.statusText, cx, cy + 98);
    ctx.restore();

    // Progress bar
    const barW = 420;
    const barH = 14;
    const barX = cx - barW / 2;
    const barY = cy + 132;

    ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
    this.roundRect(barX, barY, barW, barH, 7);
    ctx.fill();

    if (progress > 0) {
      const fillW = Math.max(14, barW * progress);
      const barGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
      barGrad.addColorStop(0, this.colors.hydraDeep);
      barGrad.addColorStop(0.5, this.colors.hydraTeal);
      barGrad.addColorStop(1, this.colors.accent);
      ctx.fillStyle = barGrad;
      this.roundRect(barX, barY, fillW, barH, 7);
      ctx.fill();
    }

    ctx.strokeStyle = this.colors.panelBorder;
    ctx.lineWidth = 1.5;
    this.roundRect(barX, barY, barW, barH, 7);
    ctx.stroke();

    // Percentage
    ctx.save();
    ctx.textAlign = "center";
    ctx.font = "600 15px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = this.colors.accentBright;
    ctx.fillText(`${Math.round(progress * 100)}%`, cx, barY + 34);
    ctx.restore();
  }

  drawTitleScreen(stateData, time) {
    const ctx = this.ctx;
    const cx = this.w / 2;
    const cy = this.h / 2;

    this.clearBackground(time);
    this.drawEmbers(stateData.embers);

    this.drawBellowsEmblem(cx, cy - 110, 1.15, time, 0.8);

    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "800 72px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = this.colors.textPrimary;
    ctx.shadowColor = "rgba(249, 115, 22, 0.45)";
    ctx.shadowBlur = 28;
    ctx.fillText("HYDRA BELLOWS", cx, cy + 36);
    ctx.restore();

    ctx.save();
    ctx.textAlign = "center";
    ctx.font = "500 20px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = this.colors.textMuted;
    ctx.fillText("1280 × 720 Canvas  •  Core Architecture Ready", cx, cy + 92);
    ctx.restore();

    // Start button
    const btn = stateData.startButton;
    const hovered = stateData.hoverStart;
    ctx.save();
    const btnGrad = ctx.createLinearGradient(btn.x, btn.y, btn.x, btn.y + btn.h);
    if (hovered) {
      btnGrad.addColorStop(0, "#fb923c");
      btnGrad.addColorStop(1, "#ea580c");
    } else {
      btnGrad.addColorStop(0, "#f97316");
      btnGrad.addColorStop(1, "#c2410c");
    }
    ctx.fillStyle = btnGrad;
    ctx.shadowColor = "rgba(249, 115, 22, 0.45)";
    ctx.shadowBlur = hovered ? 24 : 12;
    this.roundRect(btn.x, btn.y, btn.w, btn.h, 12);
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
    ctx.lineWidth = 1.5;
    this.roundRect(btn.x, btn.y, btn.w, btn.h, 12);
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "700 24px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = "#ffffff";
    ctx.fillText("START GAME", btn.x + btn.w / 2, btn.y + btn.h / 2 + 1);
    ctx.restore();

    // Footer hint
    ctx.save();
    ctx.textAlign = "center";
    ctx.font = "500 15px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = "rgba(148, 163, 184, 0.8)";
    ctx.fillText("Press Enter / Space or click Start Game  •  v" + HB.CONFIG.VERSION, cx, this.h - 32);
    ctx.restore();
  }

  drawPlayingScreen(stateData, time) {
    const ctx = this.ctx;
    this.clearBackground(time);

    // Subtle arena grid
    ctx.save();
    ctx.strokeStyle = "rgba(148, 163, 184, 0.06)";
    ctx.lineWidth = 1;
    const step = 64;
    for (let x = step; x < this.w; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, this.h);
      ctx.stroke();
    }
    for (let y = step; y < this.h; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(this.w, y);
      ctx.stroke();
    }
    ctx.restore();

    this.drawEmbers(stateData.embers);

    // Player / Hydra Bellows core entity
    const player = stateData.player;
    this.drawBellowsEmblem(player.x, player.y, 0.68, time, stateData.bellowsBoost ? 2.2 : 0.9);

    // Top HUD bar
    ctx.save();
    ctx.fillStyle = this.colors.panel;
    ctx.fillRect(0, 0, this.w, 56);
    ctx.strokeStyle = this.colors.panelBorder;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 56);
    ctx.lineTo(this.w, 56);
    ctx.stroke();

    ctx.textBaseline = "middle";
    ctx.font = "700 20px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = this.colors.textPrimary;
    ctx.textAlign = "left";
    ctx.fillText("HYDRA BELLOWS", 24, 28);

    ctx.font = "500 15px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = this.colors.textMuted;
    ctx.textAlign = "right";
    ctx.fillText("WASD / Arrows: Move   •   Space: Pulse   •   Esc / P: Pause", this.w - 24, 28);
    ctx.restore();
  }

  drawPauseOverlay() {
    const ctx = this.ctx;
    ctx.save();
    ctx.fillStyle = "rgba(9, 13, 22, 0.72)";
    ctx.fillRect(0, 0, this.w, this.h);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "800 56px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = this.colors.textPrimary;
    ctx.fillText("PAUSED", this.w / 2, this.h / 2 - 22);

    ctx.font = "500 20px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = this.colors.textMuted;
    ctx.fillText("Press Esc / P to Resume  •  Press Enter for Title", this.w / 2, this.h / 2 + 34);
    ctx.restore();
  }

  roundRect(x, y, w, h, r) {
    const ctx = this.ctx;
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
