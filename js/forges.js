/**
 * Hydra Bellows - Independent Dual Forge System
 * Tracks individual temperatures for West Forge and East Forge,
 * heats up on bounced airflow hits, cools gradually when idle,
 * and renders animated flames, temperature gauges, and warnings.
 */
window.HB = window.HB || {};

HB.ForgeSystem = class ForgeSystem {
  constructor() {
    this.w = HB.CONFIG.WIDTH;
    this.h = HB.CONFIG.HEIGHT;

    this.forges = [
      {
        id: "west",
        label: "WEST FORGE",
        x: 168,
        y: 278,
        r: 58,
        temp: 32, // 0..100 (displayed as 0..1000°C)
        minTemp: 0,
        maxTemp: 100,
        coolingRate: 4.8,
        lastHitFlash: 0,
        status: "LOW", // "LOW" | "OPTIMAL" | "OVERHEAT"
        flames: this._initFlames(10),
      },
      {
        id: "east",
        label: "EAST FORGE",
        x: this.w - 168,
        y: 278,
        r: 58,
        temp: 38,
        minTemp: 0,
        maxTemp: 100,
        coolingRate: 4.8,
        lastHitFlash: 0,
        status: "LOW",
        flames: this._initFlames(10),
      },
    ];
  }

  _initFlames(count) {
    const list = [];
    for (let i = 0; i < count; i++) {
      list.push({
        angle: Math.random() * Math.PI * 2,
        offset: (Math.random() - 0.5) * 44,
        phase: Math.random() * Math.PI * 2,
        speed: 4.5 + Math.random() * 4.5,
        size: 12 + Math.random() * 14,
      });
    }
    return list;
  }

  // Called when a bounced airflow orb strikes a forge
  addAirflow(forgeId, amount = 10) {
    const f = this.forges.find((item) => item.id === forgeId);
    if (!f) return;
    f.temp = Math.min(f.maxTemp, f.temp + amount);
    f.lastHitFlash = 1.0;
  }

  update(dt) {
    for (let i = 0; i < this.forges.length; i++) {
      const f = this.forges[i];

      // Gradual cooling when airflow stops
      f.temp = Math.max(f.minTemp, f.temp - f.coolingRate * dt);
      f.lastHitFlash = Math.max(0, f.lastHitFlash - dt * 3.0);

      // Update individual forge status
      if (f.temp >= 85) {
        f.status = "OVERHEAT";
      } else if (f.temp < 25) {
        f.status = "LOW";
      } else {
        f.status = "OPTIMAL";
      }

      // Advance flame flicker phases
      const speedMult = 0.7 + (f.temp / 100) * 1.4;
      for (let k = 0; k < f.flames.length; k++) {
        f.flames[k].phase += f.flames[k].speed * speedMult * dt;
      }
    }
  }

  render(ctx, time) {
    for (let i = 0; i < this.forges.length; i++) {
      this._drawForge(ctx, this.forges[i], time);
    }
  }

  _drawForge(ctx, f, time) {
    const heat = f.temp / f.maxTemp; // 0..1
    const displayTemp = Math.round(f.temp * 10); // 0..1000°C

    ctx.save();

    // 1. Dynamic animated flames rising from the forge crucible
    if (heat > 0.08) {
      for (let i = 0; i < f.flames.length; i++) {
        const fl = f.flames[i];
        const flicker = 0.75 + Math.sin(fl.phase) * 0.25;
        const h = fl.size * (0.5 + heat * 1.9) * flicker;
        const w = (7 + heat * 9) * flicker;
        const fx = f.x + fl.offset * 0.8;
        const fy = f.y - 6;

        ctx.save();
        ctx.globalAlpha = Math.min(0.92, 0.25 + heat * 0.7);
        const fGrad = ctx.createLinearGradient(fx, fy, fx, fy - h);
        if (f.status === "OVERHEAT") {
          fGrad.addColorStop(0, "#ffffff");
          fGrad.addColorStop(0.45, "#fde047");
          fGrad.addColorStop(1, "rgba(239, 68, 68, 0)");
        } else {
          fGrad.addColorStop(0, "#fff7ed");
          fGrad.addColorStop(0.45, "#f97316");
          fGrad.addColorStop(1, "rgba(194, 65, 12, 0)");
        }
        ctx.fillStyle = fGrad;
        ctx.beginPath();
        ctx.moveTo(fx - w, fy);
        ctx.quadraticCurveTo(fx - w * 0.35, fy - h * 0.7, fx, fy - h);
        ctx.quadraticCurveTo(fx + w * 0.35, fy - h * 0.7, fx + w, fy);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    // 2. Hit flash ring when bounced airflow lands
    if (f.lastHitFlash > 0.05) {
      ctx.save();
      ctx.globalAlpha = f.lastHitFlash * 0.85;
      ctx.strokeStyle = "#fde68a";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r + (1 - f.lastHitFlash) * 20, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 3. Temperature gauge bar underneath the forge
    const gW = 148;
    const gH = 12;
    const gx = f.x - gW / 2;
    const gy = f.y + f.r + 36;

    ctx.fillStyle = "rgba(6, 19, 26, 0.85)";
    this._roundRect(ctx, gx - 6, gy - 6, gW + 12, gH + 30, 7);
    ctx.fill();
    ctx.strokeStyle =
      f.status === "OVERHEAT"
        ? "#ef4444"
        : f.status === "LOW"
        ? "#38bdf8"
        : "rgba(205, 127, 50, 0.65)";
    ctx.lineWidth = 1.5;
    this._roundRect(ctx, gx - 6, gy - 6, gW + 12, gH + 30, 7);
    ctx.stroke();

    // Gauge track
    ctx.fillStyle = "rgba(255, 255, 255, 0.12)";
    this._roundRect(ctx, gx, gy, gW, gH, 6);
    ctx.fill();

    // Gauge fill
    if (heat > 0.01) {
      const fillColor =
        f.status === "OVERHEAT" ? "#ef4444" : f.status === "LOW" ? "#38bdf8" : "#f97316";
      ctx.fillStyle = fillColor;
      this._roundRect(ctx, gx, gy, Math.max(8, gW * heat), gH, 6);
      ctx.fill();
    }

    // Numeric temperature readout
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "800 12px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = "#f8f4ed";
    ctx.fillText(`${displayTemp}°C  •  ${f.status}`, f.x, gy + gH + 12);

    // 4. Pulsing warning indicator badge above forge when LOW or OVERHEAT
    if (f.status !== "OPTIMAL") {
      const pulse = 0.55 + Math.sin(time * 7) * 0.45;
      const isOver = f.status === "OVERHEAT";
      const badgeText = isOver ? "⚠ OVERHEATING" : "❄ LOW HEAT";
      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.fillStyle = isOver ? "rgba(185, 28, 28, 0.9)" : "rgba(12, 74, 110, 0.9)";
      this._roundRect(ctx, f.x - 62, f.y - f.r - 38, 124, 24, 6);
      ctx.fill();
      ctx.strokeStyle = isOver ? "#fca5a5" : "#7dd3fc";
      ctx.lineWidth = 1.5;
      this._roundRect(ctx, f.x - 62, f.y - f.r - 38, 124, 24, 6);
      ctx.stroke();

      ctx.font = "800 11px 'Segoe UI', system-ui, sans-serif";
      ctx.fillStyle = "#ffffff";
      ctx.fillText(badgeText, f.x, f.y - f.r - 25.5);
      ctx.restore();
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
