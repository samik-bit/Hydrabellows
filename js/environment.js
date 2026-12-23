/**
 * Hydra Bellows - Braided Delta Aqueduct Environment
 * Layered 2D fantasy-industrial arena with flowing water channels,
 * stone platforms, industrial pipes, two forges, angled bumper walls,
 * and decorative structures.
 */
window.HB = window.HB || {};

HB.AqueductEnvironment = class AqueductEnvironment {
  constructor() {
    this.w = HB.CONFIG.WIDTH;
    this.h = HB.CONFIG.HEIGHT;
    this.colors = HB.CONFIG.COLORS;

    // Two primary forge locations (usable for both rendering and gameplay)
    this.forges = [
      { id: "west", x: 168, y: 278, r: 58, label: "WEST FORGE" },
      { id: "east", x: this.w - 168, y: 278, r: 58, label: "EAST FORGE" },
    ];

    // Base angled bumper walls (Level 1)
    this.baseBumpers = [
      { x1: 68, y1: 148, x2: 192, y2: 76, color: "#2dd4bf" },
      { x1: this.w - 192, y1: 76, x2: this.w - 68, y2: 148, color: "#2dd4bf" },
      { x1: 56, y1: 548, x2: 186, y2: 668, color: "#f97316" },
      { x1: this.w - 186, y1: 668, x2: this.w - 56, y2: 548, color: "#f97316" },
      // Mid-delta diamond deflectors
      { x1: 424, y1: 238, x2: 478, y2: 204, color: "#e3a857" },
      { x1: 802, y1: 204, x2: 856, y2: 238, color: "#e3a857" },
    ];

    // Extra split-lane angled bumpers for Level 2+
    this.splitLaneBumpers = [
      { x1: 520, y1: 162, x2: 576, y2: 206, color: "#2dd4bf" },
      { x1: this.w - 576, y1: 206, x2: this.w - 520, y2: 162, color: "#2dd4bf" },
      { x1: 492, y1: 500, x2: 556, y2: 454, color: "#f97316" },
      { x1: this.w - 556, y1: 454, x2: this.w - 492, y2: 500, color: "#f97316" },
    ];

    this.levelId = 1;
    this.bumpers = [...this.baseBumpers];

    // Silted floodgate lock obstacles (interrupt airflow when CLOSED)
    this.floodgates = [];
    this.setLevel(1);

    // Animated steam puffs emitted from pipe valves and forge chimneys
    this.steamPuffs = [];
    this.steamTimer = 0;

    // Flow streak particles moving down the braided channels
    this.flowStreaks = [];
    for (let i = 0; i < 65; i++) {
      this.flowStreaks.push(this._makeFlowStreak(true));
    }

    // Forge embers
    this.forgeEmbers = [];
    for (let i = 0; i < 36; i++) {
      this.forgeEmbers.push(this._makeForgeEmber());
    }
  }

  setLevel(levelId) {
    this.levelId = levelId;
    if (levelId >= 2) {
      this.bumpers = [...this.baseBumpers, ...this.splitLaneBumpers];
      // Level 2: Two staggered silted floodgate locks (one always open for fairness)
      this.floodgates = [
        { id: "gate-west", x: 318, y: 248, w: 22, h: 74, cycle: 7.5, openDur: 3.4, warnDur: 1.5, phase: 0, state: "OPEN", closeAnim: 0 },
        { id: "gate-east", x: this.w - 318, y: 248, w: 22, h: 74, cycle: 7.5, openDur: 3.4, warnDur: 1.5, phase: 3.75, state: "OPEN", closeAnim: 0 },
      ];
    } else {
      this.bumpers = [...this.baseBumpers];
      // Level 1: Single slow, beginner-friendly floodgate lock
      this.floodgates = [
        { id: "gate-west", x: 318, y: 248, w: 22, h: 74, cycle: 9.2, openDur: 5.5, warnDur: 1.5, phase: 0, state: "OPEN", closeAnim: 0 },
      ];
    }
  }

  checkFloodgateBlock(x, y, r) {
    for (let i = 0; i < this.floodgates.length; i++) {
      const g = this.floodgates[i];
      if (g.state !== "CLOSED" && g.closeAnim < 0.75) continue;
      if (
        x + r > g.x - g.w / 2 &&
        x - r < g.x + g.w / 2 &&
        y + r > g.y - g.h / 2 &&
        y - r < g.y + g.h / 2
      ) {
        return g;
      }
    }
    return null;
  }

  _makeFlowStreak(randomY) {
    const channel = Math.floor(Math.random() * 3); // 0: left braid, 1: center, 2: right braid
    let x = this.w * 0.5;
    if (channel === 0) x = 260 + Math.random() * 190;
    else if (channel === 1) x = 520 + Math.random() * 240;
    else x = 830 + Math.random() * 190;

    return {
      channel,
      x,
      y: randomY ? 70 + Math.random() * (this.h - 70) : 64,
      speed: 75 + Math.random() * 95,
      len: 18 + Math.random() * 32,
      alpha: 0.16 + Math.random() * 0.28,
      drift: (Math.random() - 0.5) * 20,
    };
  }

  _makeForgeEmber() {
    const forge = this.forges[Math.random() < 0.5 ? 0 : 1];
    return {
      x: forge.x + (Math.random() - 0.5) * 44,
      y: forge.y - 12 + Math.random() * 24,
      vx: (Math.random() - 0.5) * 28,
      vy: -28 - Math.random() * 48,
      size: 1.5 + Math.random() * 2.8,
      life: Math.random(),
      maxLife: 0.8 + Math.random() * 1.1,
    };
  }

  update(dt) {
    // Update braided channel flow streaks
    for (let i = 0; i < this.flowStreaks.length; i++) {
      const s = this.flowStreaks[i];
      s.y += s.speed * dt;
      s.x += Math.sin(s.y * 0.015 + s.channel) * 18 * dt + s.drift * 0.15 * dt;
      if (s.y > this.h + 40) {
        this.flowStreaks[i] = this._makeFlowStreak(false);
      }
    }

    // Update forge embers
    for (let i = 0; i < this.forgeEmbers.length; i++) {
      const e = this.forgeEmbers[i];
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.life += dt;
      if (e.life >= e.maxLife) {
        this.forgeEmbers[i] = this._makeForgeEmber();
      }
    }

    // Emit industrial steam puffs from pipe junctions
    this.steamTimer += dt;
    if (this.steamTimer > 0.26) {
      this.steamTimer = 0;
      const vents = [
        { x: 312, y: 122 },
        { x: this.w - 312, y: 122 },
        { x: 168, y: 186 },
        { x: this.w - 168, y: 186 },
      ];
      const v = vents[Math.floor(Math.random() * vents.length)];
      this.steamPuffs.push({
        x: v.x + (Math.random() - 0.5) * 10,
        y: v.y,
        vx: (Math.random() - 0.5) * 18,
        vy: -26 - Math.random() * 20,
        r: 7 + Math.random() * 6,
        alpha: 0.34,
      });
    }

    for (let i = this.steamPuffs.length - 1; i >= 0; i--) {
      const p = this.steamPuffs[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.r += 16 * dt;
      p.alpha -= 0.22 * dt;
      if (p.alpha <= 0) {
        this.steamPuffs.splice(i, 1);
      }
    }

    // Update silted floodgate lock cycles
    for (let i = 0; i < this.floodgates.length; i++) {
      const g = this.floodgates[i];
      g.phase = (g.phase + dt) % g.cycle;
      if (g.phase < g.openDur) {
        g.state = "OPEN";
        g.closeAnim = Math.max(0, g.closeAnim - dt * 4);
      } else if (g.phase < g.openDur + g.warnDur) {
        g.state = "WARNING";
        g.closeAnim = Math.max(0, g.closeAnim - dt * 2);
      } else {
        g.state = "CLOSED";
        g.closeAnim = Math.min(1, g.closeAnim + dt * 5);
      }
    }
  }

  render(ctx, time) {
    this._drawDeepWaterBed(ctx, time);
    this._drawAqueductArches(ctx, time);
    this._drawBraidedChannels(ctx, time);
    this._drawStonePlatforms(ctx);
    this._drawWaterWheels(ctx, time);
    this._drawIndustrialPipes(ctx);
    this._drawForges(ctx, time);
    this._drawAngledBumpers(ctx, time);
    this._drawFloodgates(ctx, time);
    this._drawLanterns(ctx, time);
    this._drawSteamAndEmbers(ctx);
  }

  _drawFloodgates(ctx, time) {
    for (let i = 0; i < this.floodgates.length; i++) {
      const g = this.floodgates[i];
      const gx = g.x - g.w / 2;
      const gy = g.y - g.h / 2;

      ctx.save();
      // Outer bronze gate frame posts
      ctx.fillStyle = "#5c3a1a";
      ctx.fillRect(gx - 3, gy - 6, g.w + 6, 8);
      ctx.fillRect(gx - 3, gy + g.h - 2, g.w + 6, 8);

      // Gate shutter animating closed with silt bars
      if (g.closeAnim > 0.02) {
        const curH = g.h * g.closeAnim;
        ctx.fillStyle = "#4b382a";
        ctx.fillRect(gx, gy, g.w, curH);
        ctx.strokeStyle = "#b87333";
        ctx.lineWidth = 2;
        ctx.strokeRect(gx, gy, g.w, curH);
      }

      // Warning / status beacon above the lock
      const beaconY = gy - 16;
      const isWarn = g.state === "WARNING";
      const isClosed = g.state === "CLOSED";
      const pulse = isWarn ? 0.45 + Math.sin(time * 12) * 0.55 : 1;

      ctx.globalAlpha = pulse;
      ctx.fillStyle = isClosed ? "#ef4444" : isWarn ? "#f59e0b" : "#2dd4bf";
      ctx.beginPath();
      ctx.arc(g.x, beaconY, 6, 0, Math.PI * 2);
      ctx.fill();

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = "800 9px 'Segoe UI', system-ui, sans-serif";
      ctx.fillStyle = isClosed ? "#fca5a5" : isWarn ? "#fde68a" : "#99f6e4";
      ctx.fillText(isClosed ? "LOCKED" : isWarn ? "CLOSING" : "OPEN", g.x, beaconY - 12);
      ctx.restore();
    }
  }

  _drawDeepWaterBed(ctx, time) {
    const grad = ctx.createLinearGradient(0, 0, 0, this.h);
    grad.addColorStop(0, "#051921");
    grad.addColorStop(0.5, "#072630");
    grad.addColorStop(1, "#04141b");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.w, this.h);

    // Subtle moving caustic bands across the submerged basin
    ctx.save();
    for (let i = 0; i < 8; i++) {
      const y = ((i * 110 + time * 24) % (this.h + 120)) - 60;
      ctx.fillStyle = "rgba(45, 212, 191, 0.035)";
      ctx.beginPath();
      ctx.ellipse(this.w * 0.5 + Math.sin(time * 0.6 + i) * 140, y, 520, 26, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawAqueductArches(ctx, time) {
    // Distant upper stone viaduct spanning the horizon beneath the HUD
    ctx.save();
    ctx.fillStyle = "#0e222a";
    ctx.fillRect(0, 56, this.w, 82);

    // Arched openings with subtle teal waterfall spillways
    const archCount = 8;
    const archSpan = this.w / archCount;
    for (let i = 0; i < archCount; i++) {
      const cx = i * archSpan + archSpan / 2;
      const archW = archSpan * 0.64;

      // Dark recess
      ctx.fillStyle = "#041319";
      ctx.beginPath();
      ctx.arc(cx, 118, archW / 2, Math.PI, 0);
      ctx.lineTo(cx + archW / 2, 138);
      ctx.lineTo(cx - archW / 2, 138);
      ctx.closePath();
      ctx.fill();

      // Bronze keystone rim
      ctx.strokeStyle = "rgba(184, 115, 51, 0.35)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, 118, archW / 2, Math.PI, 0);
      ctx.stroke();

      // Soft animated spillway shimmer inside central arches
      if (i >= 1 && i <= 6) {
        const shimmer = 0.14 + Math.sin(time * 3 + i) * 0.05;
        ctx.fillStyle = `rgba(45, 212, 191, ${shimmer})`;
        ctx.fillRect(cx - archW * 0.28, 100, archW * 0.56, 38);
      }
    }

    // Upper stone parapet lip
    ctx.fillStyle = "#223b44";
    ctx.fillRect(0, 56, this.w, 10);
    ctx.fillStyle = "rgba(227, 168, 87, 0.35)";
    ctx.fillRect(0, 66, this.w, 2);
    ctx.restore();
  }

  _drawBraidedChannels(ctx, time) {
    ctx.save();

    // Draw three intertwined flowing delta ribbons
    const channels = [
      { cx: 365, w: 120, phase: 0, amp: 44 },
      { cx: 640, w: 165, phase: 1.9, amp: 34 },
      { cx: 915, w: 120, phase: 3.7, amp: 44 },
    ];

    for (let c = 0; c < channels.length; c++) {
      const ch = channels[c];
      ctx.beginPath();
      for (let y = 70; y <= this.h; y += 24) {
        const x = ch.cx + Math.sin(y * 0.0085 + ch.phase) * ch.amp;
        if (y === 70) ctx.moveTo(x - ch.w / 2, y);
        else ctx.lineTo(x - ch.w / 2, y);
      }
      for (let y = this.h; y >= 70; y -= 24) {
        const x = ch.cx + Math.sin(y * 0.0085 + ch.phase) * ch.amp;
        ctx.lineTo(x + ch.w / 2, y);
      }
      ctx.closePath();

      const wGrad = ctx.createLinearGradient(ch.cx - ch.w / 2, 0, ch.cx + ch.w / 2, 0);
      wGrad.addColorStop(0, "rgba(15, 118, 110, 0.45)");
      wGrad.addColorStop(0.5, "rgba(45, 212, 191, 0.36)");
      wGrad.addColorStop(1, "rgba(15, 118, 110, 0.45)");
      ctx.fillStyle = wGrad;
      ctx.fill();

      // Subtle teal shoreline glow
      ctx.strokeStyle = "rgba(45, 212, 191, 0.25)";
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    // Animated current streaks & foam lines
    for (let i = 0; i < this.flowStreaks.length; i++) {
      const s = this.flowStreaks[i];
      ctx.strokeStyle = `rgba(153, 246, 228, ${s.alpha})`;
      ctx.lineWidth = 2;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x + Math.sin(time * 2 + i) * 3, s.y + s.len);
      ctx.stroke();
    }

    ctx.restore();
  }

  _drawStonePlatforms(ctx) {
    // Carved stone islands splitting the braided delta
    const platforms = [
      // West Forge Terrace
      { x: 52, y: 158, w: 232, h: 256, r: 22 },
      // East Forge Terrace
      { x: this.w - 284, y: 158, w: 232, h: 256, r: 22 },
      // Central Hex-like Aqueduct Hub
      { x: this.w / 2 - 142, y: 274, w: 284, h: 176, r: 30 },
      // Lower Left Delta Bank
      { x: 24, y: 500, w: 230, h: 196, r: 28 },
      // Lower Right Delta Bank
      { x: this.w - 254, y: 500, w: 230, h: 196, r: 28 },
    ];

    for (let i = 0; i < platforms.length; i++) {
      const p = platforms[i];
      ctx.save();

      // Drop shadow into the water
      ctx.fillStyle = "rgba(2, 10, 14, 0.65)";
      this._roundRect(ctx, p.x + 6, p.y + 12, p.w, p.h, p.r);
      ctx.fill();

      // Lower wet stone cliff edge
      ctx.fillStyle = "#162d36";
      this._roundRect(ctx, p.x, p.y + 8, p.w, p.h, p.r);
      ctx.fill();

      // Top carved stone surface
      const sGrad = ctx.createLinearGradient(p.x, p.y, p.x, p.y + p.h);
      sGrad.addColorStop(0, "#3b4c54");
      sGrad.addColorStop(0.5, "#2b3b42");
      sGrad.addColorStop(1, "#1e2c33");
      ctx.fillStyle = sGrad;
      this._roundRect(ctx, p.x, p.y, p.w, p.h, p.r);
      ctx.fill();

      // Subtle masonry tile seams
      ctx.strokeStyle = "rgba(10, 20, 26, 0.45)";
      ctx.lineWidth = 1.5;
      for (let sy = p.y + 42; sy < p.y + p.h - 14; sy += 42) {
        ctx.beginPath();
        ctx.moveTo(p.x + 12, sy);
        ctx.lineTo(p.x + p.w - 12, sy);
        ctx.stroke();
      }

      // Bronze trimmed stone lip
      ctx.strokeStyle = "rgba(205, 127, 50, 0.55)";
      ctx.lineWidth = 2.5;
      this._roundRect(ctx, p.x, p.y, p.w, p.h, p.r);
      ctx.stroke();

      // Corner bollards
      ctx.fillStyle = "#b87333";
      const pts = [
        [p.x + 18, p.y + 18],
        [p.x + p.w - 18, p.y + 18],
        [p.x + 18, p.y + p.h - 18],
        [p.x + p.w - 18, p.y + p.h - 18],
      ];
      for (let k = 0; k < pts.length; k++) {
        ctx.beginPath();
        ctx.arc(pts[k][0], pts[k][1], 4.5, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  _drawWaterWheels(ctx, time) {
    const wheels = [
      { x: 304, y: 290, r: 42, speed: 0.9 },
      { x: this.w - 304, y: 290, r: 42, speed: -0.9 },
    ];

    for (let i = 0; i < wheels.length; i++) {
      const w = wheels[i];
      ctx.save();
      ctx.translate(w.x, w.y);
      ctx.rotate(time * w.speed);

      // Outer bronze rim
      ctx.strokeStyle = "#b87333";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, w.r, 0, Math.PI * 2);
      ctx.stroke();

      // Paddles & spokes
      const paddles = 8;
      for (let p = 0; p < paddles; p++) {
        const a = (p / paddles) * Math.PI * 2;
        ctx.strokeStyle = "#e3a857";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * (w.r + 7), Math.sin(a) * (w.r + 7));
        ctx.stroke();
      }

      // Hub
      ctx.fillStyle = "#5c3a1a";
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#2dd4bf";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.restore();
    }
  }

  _drawIndustrialPipes(ctx) {
    ctx.save();
    // Helper for bolted bronze pipes
    const drawPipe = (x1, y1, x2, y2, thickness) => {
      ctx.strokeStyle = "#16242b";
      ctx.lineWidth = thickness + 6;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      ctx.strokeStyle = "#9c5e28";
      ctx.lineWidth = thickness;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      ctx.strokeStyle = "rgba(227, 168, 87, 0.55)";
      ctx.lineWidth = Math.max(2, thickness * 0.25);
      ctx.beginPath();
      ctx.moveTo(x1, y1 - thickness * 0.22);
      ctx.lineTo(x2, y2 - thickness * 0.22);
      ctx.stroke();

      // End flanges
      ctx.fillStyle = "#b87333";
      ctx.beginPath();
      ctx.arc(x1, y1, thickness * 0.72, 0, Math.PI * 2);
      ctx.arc(x2, y2, thickness * 0.72, 0, Math.PI * 2);
      ctx.fill();
    };

    // Pipes feeding the West & East forges from the aqueduct
    drawPipe(168, 122, 168, 224, 18);
    drawPipe(this.w - 168, 122, this.w - 168, 224, 18);

    // Cross-channel pressure conduits linking forges to the center hub
    drawPipe(284, 342, 498, 342, 16);
    drawPipe(this.w - 284, 342, this.w - 498, 342, 16);

    // Overhead supply lines near top corners
    drawPipe(312, 122, 456, 122, 12);
    drawPipe(this.w - 312, 122, this.w - 456, 122, 12);

    ctx.restore();
  }

  _drawForges(ctx, time) {
    for (let i = 0; i < this.forges.length; i++) {
      const f = this.forges[i];
      const pulse = 0.88 + Math.sin(time * 5.2 + i * 2) * 0.12;

      ctx.save();
      // Warm orange firelight pool on the stone terrace
      const light = ctx.createRadialGradient(f.x, f.y, 12, f.x, f.y, 130 * pulse);
      light.addColorStop(0, "rgba(249, 115, 22, 0.42)");
      light.addColorStop(0.5, "rgba(205, 127, 50, 0.16)");
      light.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = light;
      ctx.beginPath();
      ctx.arc(f.x, f.y, 130 * pulse, 0, Math.PI * 2);
      ctx.fill();

      // Heavy iron/bronze hearth base
      ctx.fillStyle = "#1b2024";
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "#b87333";
      ctx.lineWidth = 6;
      ctx.stroke();

      // Molten forge core
      const coreGrad = ctx.createRadialGradient(f.x, f.y - 4, 6, f.x, f.y, f.r - 12);
      coreGrad.addColorStop(0, "#fff7ed");
      coreGrad.addColorStop(0.35, "#fdba74");
      coreGrad.addColorStop(0.75, "#f97316");
      coreGrad.addColorStop(1, "#9a3412");
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(f.x, f.y, (f.r - 12) * pulse, 0, Math.PI * 2);
      ctx.fill();

      // Forge iron grate bars
      ctx.strokeStyle = "rgba(28, 25, 23, 0.72)";
      ctx.lineWidth = 3;
      for (let bx = -22; bx <= 22; bx += 22) {
        ctx.beginPath();
        ctx.moveTo(f.x + bx, f.y - 36);
        ctx.lineTo(f.x + bx, f.y + 36);
        ctx.stroke();
      }

      // Label plaque underneath the forge
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = "800 13px 'Segoe UI', system-ui, sans-serif";
      ctx.fillStyle = "#fdba74";
      ctx.fillText(f.label, f.x, f.y + f.r + 22);

      ctx.restore();
    }
  }

  _drawAngledBumpers(ctx, time) {
    const glowPulse = 0.65 + Math.sin(time * 4) * 0.35;
    ctx.save();
    for (let i = 0; i < this.bumpers.length; i++) {
      const b = this.bumpers[i];

      // Dark stone backing
      ctx.strokeStyle = "#102027";
      ctx.lineWidth = 22;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();

      // Bronze bumper frame
      ctx.strokeStyle = "#b87333";
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();

      // Glowing energy strip
      ctx.strokeStyle = b.color;
      ctx.globalAlpha = glowPulse;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();
      ctx.globalAlpha = 1;

      // End rivets
      ctx.fillStyle = "#e3a857";
      ctx.beginPath();
      ctx.arc(b.x1, b.y1, 5, 0, Math.PI * 2);
      ctx.arc(b.x2, b.y2, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawLanterns(ctx, time) {
    const lanterns = [
      { x: 512, y: 288 },
      { x: this.w - 512, y: 288 },
      { x: 512, y: 432 },
      { x: this.w - 512, y: 432 },
    ];

    for (let i = 0; i < lanterns.length; i++) {
      const l = lanterns[i];
      const flicker = 0.88 + Math.sin(time * 6 + i * 1.7) * 0.12;
      ctx.save();
      const glow = ctx.createRadialGradient(l.x, l.y, 2, l.x, l.y, 34 * flicker);
      glow.addColorStop(0, "rgba(253, 186, 116, 0.65)");
      glow.addColorStop(0.5, "rgba(249, 115, 22, 0.20)");
      glow.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(l.x, l.y, 34 * flicker, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#fff7ed";
      ctx.beginPath();
      ctx.arc(l.x, l.y, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  _drawSteamAndEmbers(ctx) {
    ctx.save();
    // Rising steam puffs
    for (let i = 0; i < this.steamPuffs.length; i++) {
      const p = this.steamPuffs[i];
      ctx.fillStyle = `rgba(204, 251, 241, ${Math.max(0, p.alpha)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Rising forge embers
    for (let i = 0; i < this.forgeEmbers.length; i++) {
      const e = this.forgeEmbers[i];
      const a = 1 - e.life / e.maxLife;
      ctx.fillStyle = `rgba(253, 186, 116, ${Math.max(0, a * 0.85)})`;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.size, 0, Math.PI * 2);
      ctx.fill();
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
