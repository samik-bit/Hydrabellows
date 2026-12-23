/**
 * Hydra Bellows - Level 1 Guided Beginner Stage (Tideforge Lock)
 * Walks players through air bladder compression, confluent bellows distribution,
 * angled bumper rebounds, and sustaining both linked hearths.
 */
window.HB = window.HB || {};

HB.Level1Guide = class Level1Guide {
  constructor() {
    this.w = HB.CONFIG.WIDTH;
    this.h = HB.CONFIG.HEIGHT;
    this.reset();
  }

  reset(levelId = 1) {
    this.levelId = levelId;
    this.step = 0; // 0: Compress, 1: Hub Flow, 2: Bumper Rebound, 3: Sustain Both
    this.sustainTime = 0;
    this.sustainGoal = levelId >= 2 ? 16 : 12;
    this.completed = false;
    this.failed = false;
    this.bannerPulse = 0;
    this.hasCompressed = false;
    this.hasFlowed = false;
    this.hasRebounded = false;
  }

  update(dt, stateData) {
    if (this.completed || this.failed) return;

    this.bannerPulse += dt * 4;
    const bladders = stateData.bladders;
    const confluent = stateData.confluent;
    const forges = stateData.forges;

    if (!bladders || !confluent || !forges) return;

    // Level-tuned cooling rates: calm on Level 1, faster on Level 2 split-lane
    const coolRate = this.levelId >= 2 ? 5.2 : 3.2;
    for (let i = 0; i < forges.forges.length; i++) {
      forges.forges[i].coolingRate = coolRate;
    }

    // Track guided milestones (Level 1 tutorial)
    if (this.levelId === 1) {
      if (bladders.pressure >= 18) this.hasCompressed = true;
      if (confluent.hub.pressure >= 18) this.hasFlowed = true;
      if (confluent.forgeHits.west + confluent.forgeHits.east >= 2) this.hasRebounded = true;

      if (this.step === 0 && this.hasCompressed) this.step = 1;
      else if (this.step === 1 && this.hasFlowed) this.step = 2;
      else if (this.step === 2 && this.hasRebounded) this.step = 3;
    } else {
      this.step = 3;
    }

    // Check if both linked hearths are in OPTIMAL range (250°C - 850°C)
    const westOk = forges.forges[0].status === "OPTIMAL";
    const eastOk = forges.forges[1].status === "OPTIMAL";

    if (westOk && eastOk) {
      this.sustainTime = Math.min(this.sustainGoal, this.sustainTime + dt);
      if (this.sustainTime >= this.sustainGoal) {
        this.completed = true;
      }
    } else {
      // Gentle decay instead of harsh reset
      this.sustainTime = Math.max(0, this.sustainTime - dt * 0.4);
    }

    if (stateData.remainingTime <= 0 && !this.completed) {
      this.failed = true;
    }
  }

  getInstructionText() {
    if (this.levelId >= 2) {
      return {
        tag: `LEVEL ${this.levelId}  •  SPLIT-LANE CHALLENGE`,
        text: `Sustain BOTH forges OPTIMAL (250–850°C) for ${this.sustainGoal}s with faster cooling!`,
      };
    }
    switch (this.step) {
      case 0:
        return {
          tag: "STEP 1 / 4  •  AIR BLADDERS",
          text: "Hold SPACE (or click & hold a bladder) to compress air.",
        };
      case 1:
        return {
          tag: "STEP 2 / 4  •  CONFLUENT BELLOWS",
          text: "Air feeds the Central Hub — keep pumping to build flow.",
        };
      case 2:
        return {
          tag: "STEP 3 / 4  •  BUMPER REBOUNDS",
          text: "Airflow ricochets off angled bumpers to heat both forges.",
        };
      default:
        return {
          tag: "OBJECTIVE  •  SUSTAIN BOTH HEARTHS",
          text: "Keep West & East Forge OPTIMAL (250–850°C) for 12s.",
        };
    }
  }

  _drawSpotlight(ctx, x, y, r, label, time, color = "#fde047") {
    const pulse = 1 + Math.sin(time * 6) * 0.08;
    const bounceY = Math.sin(time * 5) * 5;

    ctx.save();
    // Pulsing target ring
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    ctx.lineDashOffset = -time * 24;
    ctx.beginPath();
    ctx.arc(x, y, r * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Floating callout pill above the object
    if (label) {
      const ly = y - r - 30 + bounceY;
      ctx.font = "800 11px 'Segoe UI', system-ui, sans-serif";
      const tw = ctx.measureText(label).width;
      const pw = tw + 18;
      const ph = 22;

      ctx.fillStyle = "rgba(6, 19, 26, 0.92)";
      this._roundRect(ctx, x - pw / 2, ly - ph / 2, pw, ph, 6);
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      this._roundRect(ctx, x - pw / 2, ly - ph / 2, pw, ph, 6);
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = color;
      ctx.fillText(label, x, ly + 0.5);
    }
    ctx.restore();
  }

  render(ctx, time, stateData) {
    // 0. In-world interactive tutorial spotlights on important objects
    if (!this.completed && !this.failed) {
      if (this.step === 0) {
        this._drawSpotlight(ctx, 365, 215, 62, "HOLD SPACE OR CLICK", time, "#2dd4bf");
      } else if (this.step === 1) {
        this._drawSpotlight(ctx, this.w / 2, 362, 74, "BELLOWS HUB FILLING", time, "#fde047");
      } else if (this.step === 2) {
        this._drawSpotlight(ctx, 451, 221, 44, "ANGLED BUMPER", time, "#fdba74");
        this._drawSpotlight(ctx, 829, 221, 44, "ANGLED BUMPER", time, "#fdba74");
      } else if (this.step === 3 && this.sustainTime < 3) {
        this._drawSpotlight(ctx, 168, 278, 76, "KEEP OPTIMAL", time, "#2dd4bf");
        this._drawSpotlight(ctx, this.w - 168, 278, 76, "KEEP OPTIMAL", time, "#2dd4bf");
      }
    }

    // 1. Compact Guided Objective Banner beneath top bar
    const info = this.getInstructionText();
    const bW = 540;
    const bH = 54;
    const bx = this.w / 2 - bW / 2;
    const by = 72;

    ctx.save();
    ctx.fillStyle = "rgba(6, 19, 26, 0.86)";
    this._roundRect(ctx, bx, by, bW, bH, 10);
    ctx.fill();
    ctx.strokeStyle = this.step === 3 ? "#2dd4bf" : "#e3a857";
    ctx.lineWidth = 1.6;
    this._roundRect(ctx, bx, by, bW, bH, 10);
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "800 10px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = this.step === 3 ? "#2dd4bf" : "#fdba74";
    ctx.fillText(info.tag, this.w / 2, by + 13);

    ctx.font = "600 13px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = "#f8f4ed";
    ctx.fillText(info.text, this.w / 2, by + 29);

    // Sustain progress mini-bar
    const progW = 360;
    const progH = 6;
    const px = this.w / 2 - progW / 2;
    const py = by + 42;
    const pct = this.sustainTime / this.sustainGoal;

    ctx.fillStyle = "rgba(255, 255, 255, 0.12)";
    this._roundRect(ctx, px, py, progW, progH, 3);
    ctx.fill();
    if (pct > 0) {
      ctx.fillStyle = pct >= 1 ? "#2dd4bf" : "#f97316";
      this._roundRect(ctx, px, py, Math.max(6, progW * pct), progH, 3);
      ctx.fill();
    }
    ctx.restore();

    // 2. Complete Victory / Failure Screen with Performance Summary
    if (this.completed || this.failed) {
      const rem = stateData ? Math.max(0, Math.ceil(stateData.remainingTime || 0)) : 0;
      const westHits = stateData && stateData.confluent ? stateData.confluent.forgeHits.west : 0;
      const eastHits = stateData && stateData.confluent ? stateData.confluent.forgeHits.east : 0;
      const rating = !this.completed ? "—" : rem >= 40 ? "S" : rem >= 22 ? "A" : "B";

      ctx.save();
      ctx.fillStyle = "rgba(6, 19, 26, 0.86)";
      ctx.fillRect(0, 0, this.w, this.h);

      const cx = this.w / 2;
      const cy = this.h / 2;

      // Summary card
      const cw = 520;
      const ch = 320;
      ctx.fillStyle = "rgba(10, 26, 34, 0.96)";
      this._roundRect(ctx, cx - cw / 2, cy - ch / 2, cw, ch, 16);
      ctx.fill();
      ctx.strokeStyle = this.completed ? "#2dd4bf" : "#ef4444";
      ctx.lineWidth = 2.5;
      this._roundRect(ctx, cx - cw / 2, cy - ch / 2, cw, ch, 16);
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = "900 42px 'Segoe UI', system-ui, sans-serif";
      ctx.fillStyle = this.completed ? "#2dd4bf" : "#f87171";
      ctx.fillText(this.completed ? "VICTORY!" : "STAGE FAILED", cx, cy - 102);

      ctx.font = "600 16px 'Segoe UI', system-ui, sans-serif";
      ctx.fillStyle = "#9cc2c8";
      ctx.fillText(
        `Level ${this.levelId} — ${this.completed ? "Both hearths sustained" : "Time expired before target"}`,
        cx,
        cy - 62
      );

      // Performance summary metrics
      const stats = [
        `SUSTAIN: ${this.sustainTime.toFixed(1)}s / ${this.sustainGoal}s`,
        `TIME LEFT: ${rem}s`,
        `FORGE HITS: W ${westHits}  •  E ${eastHits}`,
        `RATING: ${rating}`,
      ];
      ctx.font = "700 15px 'Segoe UI', system-ui, sans-serif";
      ctx.fillStyle = "#f8f4ed";
      for (let i = 0; i < stats.length; i++) {
        ctx.fillText(stats[i], cx, cy - 16 + i * 26);
      }

      // Action buttons (visual hints + keyboard controls)
      const btnY = cy + 104;
      ctx.fillStyle = "#f97316";
      this._roundRect(ctx, cx - 168, btnY, 154, 42, 8);
      ctx.fill();
      ctx.fillStyle = "#1e2c33";
      this._roundRect(ctx, cx + 14, btnY, 154, 42, 8);
      ctx.fill();
      ctx.strokeStyle = "#b87333";
      ctx.lineWidth = 1.5;
      this._roundRect(ctx, cx + 14, btnY, 154, 42, 8);
      ctx.stroke();

      ctx.font = "800 14px 'Segoe UI', system-ui, sans-serif";
      ctx.fillStyle = "#ffffff";
      ctx.fillText("RETRY [ENTER]", cx - 91, btnY + 21);
      ctx.fillText("MENU [ESC]", cx + 91, btnY + 21);

      ctx.restore();
    }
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
