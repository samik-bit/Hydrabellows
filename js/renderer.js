/**
 * Hydra Bellows - Canvas Renderer
 * Fantasy-industrial bronze, teal & orange theme with animated water background.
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
    grad.addColorStop(0.55, this.colors.bgMid);
    grad.addColorStop(1, this.colors.bgBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.w, this.h);

    // Subtle warm forge glow rising from the bottom center
    const pulse = 0.85 + Math.sin(time * 1.6) * 0.15;
    const glow = ctx.createRadialGradient(
      this.w * 0.5,
      this.h * 0.88,
      20,
      this.w * 0.5,
      this.h * 0.88,
      540 * pulse
    );
    glow.addColorStop(0, "rgba(249, 115, 22, 0.20)");
    glow.addColorStop(0.45, "rgba(184, 115, 51, 0.10)");
    glow.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, this.w, this.h);
  }

  drawWaterBackground(time, bubbles) {
    const ctx = this.ctx;

    // Animated caustic light shafts from above
    ctx.save();
    for (let i = 0; i < 6; i++) {
      const baseX = (i / 5) * this.w;
      const sway = Math.sin(time * 0.7 + i * 1.3) * 48;
      const grad = ctx.createLinearGradient(baseX + sway, 0, baseX - sway * 0.4, this.h * 0.82);
      grad.addColorStop(0, "rgba(45, 212, 191, 0.10)");
      grad.addColorStop(0.6, "rgba(15, 118, 110, 0.04)");
      grad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(baseX + sway - 45, 0);
      ctx.lineTo(baseX + sway + 45, 0);
      ctx.lineTo(baseX - sway * 0.4 + 130, this.h * 0.82);
      ctx.lineTo(baseX - sway * 0.4 - 130, this.h * 0.82);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Subtle background bronze industrial gears
    this.drawGear(150, 180, 112, 12, time * 0.12, "rgba(184, 115, 51, 0.14)");
    this.drawGear(292, 260, 62, 8, -time * 0.22, "rgba(227, 168, 87, 0.10)");
    this.drawGear(this.w - 140, 210, 128, 14, -time * 0.09, "rgba(184, 115, 51, 0.13)");
    this.drawGear(this.w - 285, 120, 56, 8, time * 0.20, "rgba(227, 168, 87, 0.10)");

    // Layered animated water waves along the lower third
    const layers = [
      { y: 505, amp: 14, freq: 0.0055, speed: 0.9, fill: "rgba(15, 118, 110, 0.28)", stroke: "rgba(45, 212, 191, 0.22)" },
      { y: 552, amp: 18, freq: 0.0072, speed: -1.15, fill: "rgba(17, 94, 109, 0.42)", stroke: "rgba(45, 212, 191, 0.30)" },
      { y: 608, amp: 16, freq: 0.009, speed: 1.35, fill: "rgba(10, 51, 66, 0.68)", stroke: "rgba(227, 168, 87, 0.26)" },
      { y: 658, amp: 12, freq: 0.011, speed: -1.5, fill: "rgba(6, 19, 26, 0.85)", stroke: "rgba(249, 115, 22, 0.30)" },
    ];

    for (let l = 0; l < layers.length; l++) {
      const wave = layers[l];
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, this.h);
      for (let x = 0; x <= this.w; x += 20) {
        const y =
          wave.y +
          Math.sin(x * wave.freq + time * wave.speed) * wave.amp +
          Math.cos(x * wave.freq * 0.6 - time * wave.speed * 0.7) * (wave.amp * 0.35);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(this.w, this.h);
      ctx.closePath();
      ctx.fillStyle = wave.fill;
      ctx.fill();

      ctx.strokeStyle = wave.stroke;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    // Rising water bubbles & warm sparks
    if (bubbles) {
      for (let i = 0; i < bubbles.length; i++) {
        const b = bubbles[i];
        ctx.save();
        ctx.globalAlpha = b.alpha;
        if (b.isSpark) {
          ctx.fillStyle = b.color;
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.size, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.strokeStyle = "rgba(45, 212, 191, 0.75)";
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.size, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
          ctx.beginPath();
          ctx.arc(b.x - b.size * 0.3, b.y - b.size * 0.3, b.size * 0.25, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }
  }

  drawGear(cx, cy, radius, teeth, angle, color) {
    const ctx = this.ctx;
    const innerR = radius * 0.78;
    const toothDepth = radius * 0.14;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 4;

    ctx.beginPath();
    for (let i = 0; i < teeth; i++) {
      const a0 = (i / teeth) * Math.PI * 2;
      const a1 = a0 + (0.2 / teeth) * Math.PI * 2;
      const a2 = a0 + (0.5 / teeth) * Math.PI * 2;
      const a3 = a0 + (0.7 / teeth) * Math.PI * 2;
      const rOuter = radius + toothDepth;
      if (i === 0) {
        ctx.moveTo(Math.cos(a0) * radius, Math.sin(a0) * radius);
      } else {
        ctx.lineTo(Math.cos(a0) * radius, Math.sin(a0) * radius);
      }
      ctx.lineTo(Math.cos(a1) * rOuter, Math.sin(a1) * rOuter);
      ctx.lineTo(Math.cos(a2) * rOuter, Math.sin(a2) * rOuter);
      ctx.lineTo(Math.cos(a3) * radius, Math.sin(a3) * radius);
    }
    ctx.closePath();
    ctx.fill();

    // Inner cutout ring
    ctx.globalCompositeOperation = "destination-out";
    ctx.beginPath();
    ctx.arc(0, 0, innerR * 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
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

    // Outer bronze ring
    ctx.strokeStyle = this.colors.bronze;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 74, 0, Math.PI * 2);
    ctx.stroke();

    // Rotating orange/teal energy arcs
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

  drawIndustrialButton(btn, label, hoverAmount, isPrimary, isSelected) {
    const ctx = this.ctx;
    const scale = 1 + hoverAmount * 0.03;
    const cx = btn.x + btn.w / 2;
    const cy = btn.y + btn.h / 2;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    ctx.translate(-btn.w / 2, -btn.h / 2);

    // Outer glow on hover
    if (hoverAmount > 0.02 || isPrimary) {
      ctx.shadowColor = isPrimary
        ? `rgba(249, 115, 22, ${0.32 + hoverAmount * 0.42})`
        : `rgba(45, 212, 191, ${0.18 + hoverAmount * 0.45})`;
      ctx.shadowBlur = 12 + hoverAmount * 16;
    }

    // Button fill
    const grad = ctx.createLinearGradient(0, 0, 0, btn.h);
    if (isPrimary) {
      grad.addColorStop(0, hoverAmount > 0.5 ? "#fb923c" : "#f97316");
      grad.addColorStop(1, hoverAmount > 0.5 ? "#c2410c" : "#9a3412");
    } else if (isSelected) {
      grad.addColorStop(0, "#14535c");
      grad.addColorStop(1, "#0b2e36");
    } else {
      grad.addColorStop(0, hoverAmount > 0.5 ? "#1b4450" : "#122f38");
      grad.addColorStop(1, hoverAmount > 0.5 ? "#0d252e" : "#0a1c24");
    }
    ctx.fillStyle = grad;
    this.roundRect(0, 0, btn.w, btn.h, 10);
    ctx.fill();

    // Bronze beveled border
    ctx.shadowBlur = 0;
    ctx.lineWidth = isPrimary ? 2.5 : 2;
    ctx.strokeStyle = hoverAmount > 0.4
      ? this.colors.bronzeLight
      : isPrimary
      ? this.colors.accentBright
      : this.colors.bronze;
    this.roundRect(0, 0, btn.w, btn.h, 10);
    ctx.stroke();

    // Inner subtle highlight line
    ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
    ctx.lineWidth = 1;
    this.roundRect(3, 3, btn.w - 6, btn.h - 6, 8);
    ctx.stroke();

    // Decorative bronze rivets in corners
    const rivetColor = hoverAmount > 0.5 ? this.colors.accentBright : this.colors.bronzeLight;
    ctx.fillStyle = rivetColor;
    const rivets = [
      [11, 11],
      [btn.w - 11, 11],
      [11, btn.h - 11],
      [btn.w - 11, btn.h - 11],
    ];
    for (let i = 0; i < rivets.length; i++) {
      ctx.beginPath();
      ctx.arc(rivets[i][0], rivets[i][1], 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Label text
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = isPrimary
      ? "800 22px 'Segoe UI', system-ui, sans-serif"
      : "700 18px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = isPrimary ? "#ffffff" : hoverAmount > 0.4 ? this.colors.accentBright : this.colors.textPrimary;
    ctx.fillText(label, btn.w / 2, btn.h / 2 + 1);

    ctx.restore();
  }

  drawLoadingScreen(stateData, time) {
    const ctx = this.ctx;
    const cx = this.w / 2;
    const cy = this.h / 2;
    const progress = Math.max(0, Math.min(1, stateData.progress));

    this.clearBackground(time);
    this.drawWaterBackground(time, stateData.bubbles);
    this.drawBellowsEmblem(cx, cy - 88, 1.05, time, 1.2);

    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "800 54px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = this.colors.textPrimary;
    ctx.shadowColor = "rgba(249, 115, 22, 0.45)";
    ctx.shadowBlur = 22;
    ctx.fillText("HYDRA BELLOWS", cx, cy + 48);
    ctx.restore();

    ctx.save();
    ctx.textAlign = "center";
    ctx.font = "500 18px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = this.colors.textMuted;
    ctx.fillText(stateData.statusText, cx, cy + 98);
    ctx.restore();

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

    this.clearBackground(time);
    this.drawWaterBackground(time, stateData.bubbles);

    // Subtle decorative bronze frame corners
    this.drawFrameCorners();

    // Smooth view transition wrapper
    ctx.save();
    const alpha = stateData.transitionAlpha;
    const offsetY = (1 - alpha) * 18;
    ctx.globalAlpha = alpha;
    ctx.translate(0, offsetY);

    if (stateData.view === "main") {
      this.drawMainMenuView(stateData, time, cx);
    } else if (stateData.view === "instructions") {
      this.drawInstructionsPanel(stateData, cx);
    } else if (stateData.view === "levels") {
      this.drawLevelSelectPanel(stateData, cx);
    } else if (stateData.view === "credits") {
      this.drawCreditsPanel(stateData, cx);
    }

    ctx.restore();

    // Persistent footer badge
    ctx.save();
    ctx.textAlign = "center";
    ctx.font = "500 14px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = "rgba(156, 194, 200, 0.72)";
    const levelLabel = `Selected Stage: ${stateData.selectedLevel.id} — ${stateData.selectedLevel.name}`;
    ctx.fillText(`${levelLabel}   •   v${HB.CONFIG.VERSION}`, cx, this.h - 24);
    ctx.restore();
  }

  drawFrameCorners() {
    const ctx = this.ctx;
    const pad = 26;
    const len = 36;
    ctx.save();
    ctx.strokeStyle = "rgba(205, 127, 50, 0.45)";
    ctx.lineWidth = 2.5;
    const corners = [
      [pad, pad, 1, 1],
      [this.w - pad, pad, -1, 1],
      [pad, this.h - pad, 1, -1],
      [this.w - pad, this.h - pad, -1, -1],
    ];
    for (let i = 0; i < corners.length; i++) {
      const [x, y, sx, sy] = corners[i];
      ctx.beginPath();
      ctx.moveTo(x, y + len * sy);
      ctx.lineTo(x, y);
      ctx.lineTo(x + len * sx, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawMainMenuView(stateData, time, cx) {
    const ctx = this.ctx;

    // Emblem
    this.drawBellowsEmblem(cx, 152, 0.92, time, 1.0);

    // Title with bronze-to-orange gradient
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "900 72px 'Segoe UI', system-ui, sans-serif";
    const titleGrad = ctx.createLinearGradient(cx - 260, 240, cx + 260, 310);
    titleGrad.addColorStop(0, this.colors.bronzeLight);
    titleGrad.addColorStop(0.5, "#fff4e0");
    titleGrad.addColorStop(1, this.colors.accent);
    ctx.fillStyle = titleGrad;
    ctx.shadowColor = "rgba(249, 115, 22, 0.42)";
    ctx.shadowBlur = 24;
    ctx.fillText("HYDRA BELLOWS", cx, 280);
    ctx.restore();

    // Subtitle
    ctx.save();
    ctx.textAlign = "center";
    ctx.font = "600 17px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = this.colors.hydraTeal;
    ctx.fillText("STEAM  •  TIDE  •  FORGE", cx, 326);
    ctx.restore();

    // Menu buttons
    for (let i = 0; i < stateData.menuButtons.length; i++) {
      const btn = stateData.menuButtons[i];
      const hoverAmount = stateData.hoverStates[btn.id] || 0;
      this.drawIndustrialButton(btn, btn.label, hoverAmount, btn.id === "play", false);
    }
  }

  drawPanelShell(cx, title, subtitle) {
    const ctx = this.ctx;
    const w = 780;
    const h = 490;
    const x = cx - w / 2;
    const y = 96;

    ctx.save();
    ctx.fillStyle = this.colors.panel;
    ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
    ctx.shadowBlur = 32;
    this.roundRect(x, y, w, h, 16);
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.strokeStyle = this.colors.bronze;
    ctx.lineWidth = 2.5;
    this.roundRect(x, y, w, h, 16);
    ctx.stroke();

    // Top teal accent bar
    ctx.fillStyle = this.colors.hydraTeal;
    ctx.fillRect(x + 48, y, w - 96, 3);

    // Header text
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "800 38px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = this.colors.bronzeLight;
    ctx.fillText(title, cx, y + 54);

    if (subtitle) {
      ctx.font = "500 16px 'Segoe UI', system-ui, sans-serif";
      ctx.fillStyle = this.colors.textMuted;
      ctx.fillText(subtitle, cx, y + 90);
    }
    ctx.restore();

    return { x, y, w, h };
  }

  drawInstructionsPanel(stateData, cx) {
    const ctx = this.ctx;
    const p = this.drawPanelShell(cx, "INSTRUCTIONS", "Master the bronze bellows & ride the tide");

    const rows = [
      { key: "WASD / ARROWS", desc: "Steer the Hydra Bellows core through the arena." },
      { key: "SPACE", desc: "Trigger a steam pulse to boost speed and pressure." },
      { key: "ESC / P", desc: "Pause the current run or return to the menu." },
      { key: "MOUSE / TOUCH", desc: "Navigate menus and select industrial stages." },
    ];

    ctx.save();
    for (let i = 0; i < rows.length; i++) {
      const ry = p.y + 148 + i * 62;
      ctx.fillStyle = "rgba(45, 212, 191, 0.08)";
      this.roundRect(p.x + 64, ry - 20, p.w - 128, 46, 8);
      ctx.fill();

      ctx.strokeStyle = "rgba(205, 127, 50, 0.25)";
      ctx.lineWidth = 1;
      this.roundRect(p.x + 64, ry - 20, p.w - 128, 46, 8);
      ctx.stroke();

      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.font = "700 16px 'Segoe UI', system-ui, sans-serif";
      ctx.fillStyle = this.colors.accentBright;
      ctx.fillText(rows[i].key, p.x + 88, ry + 3);

      ctx.font = "500 16px 'Segoe UI', system-ui, sans-serif";
      ctx.fillStyle = this.colors.textPrimary;
      ctx.fillText(rows[i].desc, p.x + 265, ry + 3);
    }
    ctx.restore();

    const backBtn = stateData.backButton;
    this.drawIndustrialButton(backBtn, "BACK", stateData.hoverStates.back || 0, false, false);
  }

  drawLevelSelectPanel(stateData, cx) {
    const ctx = this.ctx;
    this.drawPanelShell(cx, "LEVEL SELECTION", "Choose a floodgate stage to begin");

    for (let i = 0; i < stateData.levelButtons.length; i++) {
      const btn = stateData.levelButtons[i];
      const lvl = btn.level;
      const isSelected = stateData.selectedLevel.id === lvl.id;
      const hoverAmount = stateData.hoverStates[btn.id] || 0;

      this.drawIndustrialButton(btn, "", hoverAmount, false, isSelected);

      ctx.save();
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.font = "800 19px 'Segoe UI', system-ui, sans-serif";
      ctx.fillStyle = isSelected ? this.colors.accentBright : this.colors.textPrimary;
      ctx.fillText(`${lvl.id}. ${lvl.name}`, btn.x + 24, btn.y + 30);

      ctx.font = "500 14px 'Segoe UI', system-ui, sans-serif";
      ctx.fillStyle = this.colors.textMuted;
      ctx.fillText(lvl.desc, btn.x + 24, btn.y + 58);

      ctx.textAlign = "right";
      ctx.font = "700 13px 'Segoe UI', system-ui, sans-serif";
      ctx.fillStyle = isSelected ? this.colors.hydraTeal : this.colors.bronzeLight;
      ctx.fillText(lvl.difficulty.toUpperCase(), btn.x + btn.w - 24, btn.y + 30);
      ctx.restore();
    }

    const backBtn = stateData.backButton;
    this.drawIndustrialButton(backBtn, "BACK", stateData.hoverStates.back || 0, false, false);
  }

  drawCreditsPanel(stateData, cx) {
    const ctx = this.ctx;
    const p = this.drawPanelShell(cx, "CREDITS", "Forged for the web with HTML5 Canvas");

    const lines = [
      { role: "GAME DESIGN & ENGINEERING", name: "Hydra Bellows Studio" },
      { role: "VISUAL THEME", name: "Fantasy Industrial • Bronze, Teal & Forge Orange" },
      { role: "TECHNOLOGY", name: "Vanilla HTML, CSS & JavaScript (1280×720 Canvas)" },
      { role: "SPECIAL THANKS", name: "Players & Early Testers" },
    ];

    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (let i = 0; i < lines.length; i++) {
      const ly = p.y + 162 + i * 64;
      ctx.font = "700 14px 'Segoe UI', system-ui, sans-serif";
      ctx.fillStyle = this.colors.hydraTeal;
      ctx.fillText(lines[i].role, cx, ly);

      ctx.font = "600 19px 'Segoe UI', system-ui, sans-serif";
      ctx.fillStyle = this.colors.textPrimary;
      ctx.fillText(lines[i].name, cx, ly + 25);
    }
    ctx.restore();

    const backBtn = stateData.backButton;
    this.drawIndustrialButton(backBtn, "BACK", stateData.hoverStates.back || 0, false, false);
  }

  drawPlayingScreen(stateData, time) {
    const ctx = this.ctx;
    if (stateData.environment) {
      stateData.environment.render(ctx, time);
    } else {
      this.clearBackground(time);
    }

    if (stateData.confluent) {
      stateData.confluent.render(ctx, time, stateData.environment);
    }

    if (stateData.forges) {
      stateData.forges.render(ctx, time);
    }

    if (stateData.bladders) {
      stateData.bladders.render(ctx, time);
    }

    this.drawEmbers(stateData.embers);

    // Top HUD bar
    ctx.save();
    ctx.fillStyle = this.colors.panel;
    ctx.fillRect(0, 0, this.w, 56);
    ctx.strokeStyle = this.colors.bronze;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 56);
    ctx.lineTo(this.w, 56);
    ctx.stroke();

    ctx.textBaseline = "middle";
    ctx.font = "700 20px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = this.colors.bronzeLight;
    ctx.textAlign = "left";
    ctx.fillText(`HYDRA BELLOWS  —  ${stateData.levelName}`, 24, 28);

    ctx.font = "500 14px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = this.colors.textMuted;
    ctx.textAlign = "right";
    ctx.fillText("1–4 / ←→ / Click: Select   •   Hold Space / Mouse: Compress   •   Esc: Pause", this.w - 24, 28);
    ctx.restore();

    // Bottom HUD panel with Energy & Capped Pressure gauges
    if (stateData.bladders) {
      const sys = stateData.bladders;
      const active = sys.bladders[sys.selectedIndex];
      const panelW = 620;
      const panelH = 54;
      const px = this.w / 2 - panelW / 2;
      const py = this.h - panelH - 12;

      ctx.save();
      ctx.fillStyle = "rgba(6, 19, 26, 0.86)";
      this.roundRect(px, py, panelW, panelH, 10);
      ctx.fill();
      ctx.strokeStyle = sys.exhausted ? "rgba(248, 113, 113, 0.8)" : "rgba(205, 127, 50, 0.55)";
      ctx.lineWidth = 1.5;
      this.roundRect(px, py, panelW, panelH, 10);
      ctx.stroke();

      // Pressure gauge (left)
      const gW = 240;
      const gH = 12;
      const pPct = sys.pressure / sys.maxPressure;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.font = "700 12px 'Segoe UI', system-ui, sans-serif";
      ctx.fillStyle = "#fdba74";
      ctx.fillText(`COMPRESSED AIR  ${Math.round(sys.pressure)}/${sys.maxPressure}`, px + 22, py + 17);

      ctx.fillStyle = "rgba(255, 255, 255, 0.1)";
      this.roundRect(px + 22, py + 29, gW, gH, 6);
      ctx.fill();
      if (pPct > 0) {
        ctx.fillStyle = pPct >= 1 ? "#fb923c" : "#f97316";
        this.roundRect(px + 22, py + 29, Math.max(8, gW * pPct), gH, 6);
        ctx.fill();
      }

      // Energy gauge (right)
      const ePct = sys.energy / sys.maxEnergy;
      ctx.textAlign = "right";
      ctx.fillStyle = sys.exhausted ? "#f87171" : "#2dd4bf";
      ctx.fillText(`ENERGY  ${Math.round(sys.energy)}/${sys.maxEnergy}`, px + panelW - 22, py + 17);

      ctx.fillStyle = "rgba(255, 255, 255, 0.1)";
      this.roundRect(px + panelW - 22 - gW, py + 29, gW, gH, 6);
      ctx.fill();
      if (ePct > 0) {
        ctx.fillStyle = sys.exhausted ? "#f87171" : "#2dd4bf";
        this.roundRect(px + panelW - 22 - gW, py + 29, Math.max(8, gW * ePct), gH, 6);
        ctx.fill();
      }

      // Center active badge or status alert
      ctx.textAlign = "center";
      ctx.font = "800 11px 'Segoe UI', system-ui, sans-serif";
      if (sys.statusMessage) {
        ctx.fillStyle = sys.exhausted ? "#fca5a5" : "#fde68a";
        ctx.fillText(sys.statusMessage, this.w / 2, py - 12);
      }
      ctx.fillStyle = "#9cc2c8";
      ctx.fillText(`[${active.key}]`, this.w / 2, py + 35);
      ctx.restore();
    }
  }

  drawPauseOverlay() {
    const ctx = this.ctx;
    ctx.save();
    ctx.fillStyle = "rgba(6, 19, 26, 0.78)";
    ctx.fillRect(0, 0, this.w, this.h);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "800 56px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = this.colors.bronzeLight;
    ctx.fillText("PAUSED", this.w / 2, this.h / 2 - 22);

    ctx.font = "500 20px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = this.colors.textMuted;
    ctx.fillText("Press Esc / P to Resume  •  Press Enter for Menu", this.w / 2, this.h / 2 + 34);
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
