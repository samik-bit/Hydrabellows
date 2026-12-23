/**
 * Hydra Bellows - Confluent Canal Bellows System
 * Receives compressed air from the Air Bladder System and distributes it
 * through interconnected channels to the West and East Forges.
 */
window.HB = window.HB || {};

HB.ConfluentBellowsSystem = class ConfluentBellowsSystem {
  constructor() {
    this.w = HB.CONFIG.WIDTH;
    this.h = HB.CONFIG.HEIGHT;

    // Central confluent manifold hub (sits on the central stone island)
    this.hub = {
      x: this.w / 2,
      y: 362,
      r: 52,
      pressure: 0,
      maxPressure: 100,
      pulse: 0,
      mode: "IDLE", // "IDLE" | "FLOWING" | "SURGING"
    };

    // Interconnected intake channels (bladders -> central hub)
    this.intakeChannels = [
      { id: "in-nw", from: { x: 365, y: 215 }, to: { x: this.w / 2 - 38, y: 342 }, flow: 0 },
      { id: "in-sw", from: { x: 365, y: 495 }, to: { x: this.w / 2 - 38, y: 382 }, flow: 0 },
      { id: "in-ne", from: { x: this.w - 365, y: 215 }, to: { x: this.w / 2 + 38, y: 342 }, flow: 0 },
      { id: "in-se", from: { x: this.w - 365, y: 495 }, to: { x: this.w / 2 + 38, y: 382 }, flow: 0 },
    ];

    // Interconnected output distribution channels (central hub -> forges)
    this.outputChannels = [
      { id: "out-west", from: { x: this.w / 2 - 48, y: 362 }, to: { x: 168, y: 278 }, flow: 0 },
      { id: "out-east", from: { x: this.w / 2 + 48, y: 362 }, to: { x: this.w - 168, y: 278 }, flow: 0 },
    ];

    // Animated airflow packets moving along intake & output channels
    this.packets = [];
    this.spawnTimer = 0;
    this.dashOffset = 0;
    this.forgeBoost = { west: 0, east: 0 };
  }

  _spawnPacket(channel, isOutput, strength) {
    this.packets.push({
      from: channel.from,
      to: channel.to,
      t: 0,
      speed: (isOutput ? 1.1 : 1.35) + strength * 0.9,
      size: isOutput ? 5.5 + strength * 3 : 4 + strength * 2,
      color: isOutput ? "#fdba74" : "#5eead4",
      isOutput,
    });
  }

  update(dt, bladderSystem) {
    if (!bladderSystem) return;

    // 1. Transfer compressed air from the bladder tank into the confluent hub
    const available = bladderSystem.pressure;
    const intakeRate = available > 1 ? Math.min(available, 22) : 0;

    if (intakeRate > 0 && this.hub.pressure < this.hub.maxPressure) {
      const transfer = Math.min(available, intakeRate * dt, this.hub.maxPressure - this.hub.pressure);
      this.hub.pressure += transfer;
      // Draw a portion from the bladder tank so both systems stay balanced
      bladderSystem.pressure = Math.max(0, bladderSystem.pressure - transfer * 0.35);
    }

    // 2. Distribute pressure to the West & East Forges
    const normP = this.hub.pressure / this.hub.maxPressure;
    if (this.hub.pressure > 0.5) {
      const outDrain = (6.5 + normP * 11) * dt;
      this.hub.pressure = Math.max(0, this.hub.pressure - outDrain);
      this.forgeBoost.west = Math.min(1, normP * 1.15);
      this.forgeBoost.east = Math.min(1, normP * 1.15);
    } else {
      this.forgeBoost.west = Math.max(0, this.forgeBoost.west - dt * 1.5);
      this.forgeBoost.east = Math.max(0, this.forgeBoost.east - dt * 1.5);
    }

    // Determine operational mode
    if (this.hub.pressure >= 70) {
      this.hub.mode = "SURGING";
    } else if (this.hub.pressure >= 18) {
      this.hub.mode = "FLOWING";
    } else {
      this.hub.mode = "IDLE";
    }

    // Update channel flow levels from individual bladders
    for (let i = 0; i < this.intakeChannels.length; i++) {
      const b = bladderSystem.bladders[i];
      const targetFlow = b ? Math.max(b.compression, normP * 0.45) : 0;
      this.intakeChannels[i].flow += (targetFlow - this.intakeChannels[i].flow) * Math.min(1, dt * 6);
    }
    for (let i = 0; i < this.outputChannels.length; i++) {
      this.outputChannels[i].flow = normP;
    }

    // Animated dash scroll & pulsing hub
    this.dashOffset -= (28 + normP * 110) * dt;
    this.hub.pulse += (2.5 + normP * 5.5) * dt;

    // Spawn directional airflow packets
    this.spawnTimer += dt;
    const spawnInterval = Math.max(0.08, 0.28 - normP * 0.18);
    if (this.spawnTimer >= spawnInterval) {
      this.spawnTimer = 0;

      for (let i = 0; i < this.intakeChannels.length; i++) {
        if (this.intakeChannels[i].flow > 0.15) {
          this._spawnPacket(this.intakeChannels[i], false, this.intakeChannels[i].flow);
        }
      }
      if (normP > 0.12) {
        for (let i = 0; i < this.outputChannels.length; i++) {
          this._spawnPacket(this.outputChannels[i], true, normP);
        }
      }
    }

    // Advance packets
    for (let i = this.packets.length - 1; i >= 0; i--) {
      const p = this.packets[i];
      p.t += p.speed * dt;
      if (p.t >= 1) {
        this.packets.splice(i, 1);
      }
    }
  }

  render(ctx, time) {
    const normP = this.hub.pressure / this.hub.maxPressure;

    // 1. Draw interconnected intake channels (bladders -> hub)
    for (let i = 0; i < this.intakeChannels.length; i++) {
      this._drawChannel(ctx, this.intakeChannels[i], false);
    }

    // 2. Draw output distribution channels (hub -> forges)
    for (let i = 0; i < this.outputChannels.length; i++) {
      this._drawChannel(ctx, this.outputChannels[i], true);
    }

    // 3. Draw animated airflow packets
    ctx.save();
    for (let i = 0; i < this.packets.length; i++) {
      const p = this.packets[i];
      const x = p.from.x + (p.to.x - p.from.x) * p.t;
      const y = p.from.y + (p.to.y - p.from.y) * p.t;
      ctx.globalAlpha = Math.sin(p.t * Math.PI) * 0.9;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(x, y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 4. Draw forge boost halos when receiving air
    const forgeCoords = [
      { x: 168, y: 278, boost: this.forgeBoost.west },
      { x: this.w - 168, y: 278, boost: this.forgeBoost.east },
    ];
    for (let i = 0; i < forgeCoords.length; i++) {
      const f = forgeCoords[i];
      if (f.boost > 0.05) {
        ctx.save();
        ctx.strokeStyle = `rgba(253, 186, 116, ${f.boost * 0.65})`;
        ctx.lineWidth = 3 + f.boost * 3;
        ctx.beginPath();
        ctx.arc(f.x, f.y, 64 + Math.sin(time * 8 + i) * 5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 5. Draw central Confluent Bellows Hub
    this._drawHub(ctx, normP);
  }

  _drawChannel(ctx, ch, isOutput) {
    const flow = ch.flow;
    ctx.save();

    // Dark recessed canal bed
    ctx.strokeStyle = "rgba(6, 19, 26, 0.85)";
    ctx.lineWidth = isOutput ? 20 : 14;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(ch.from.x, ch.from.y);
    ctx.lineTo(ch.to.x, ch.to.y);
    ctx.stroke();

    // Bronze duct walls
    ctx.strokeStyle = flow > 0.25 ? "#b87333" : "#5c3a1a";
    ctx.lineWidth = isOutput ? 14 : 9;
    ctx.beginPath();
    ctx.moveTo(ch.from.x, ch.from.y);
    ctx.lineTo(ch.to.x, ch.to.y);
    ctx.stroke();

    // Animated directional airflow dashes
    ctx.strokeStyle = isOutput
      ? flow > 0.1
        ? `rgba(253, 186, 116, ${0.28 + flow * 0.68})`
        : "rgba(156, 194, 200, 0.15)"
      : flow > 0.1
      ? `rgba(45, 212, 191, ${0.28 + flow * 0.68})`
      : "rgba(156, 194, 200, 0.15)";
    ctx.lineWidth = isOutput ? 5 : 3.5;
    ctx.setLineDash([12, 12]);
    ctx.lineDashOffset = this.dashOffset;
    ctx.beginPath();
    ctx.moveTo(ch.from.x, ch.from.y);
    ctx.lineTo(ch.to.x, ch.to.y);
    ctx.stroke();

    ctx.restore();
  }

  _drawHub(ctx, normP) {
    const h = this.hub;
    const scale = 1 + Math.sin(h.pulse) * (0.02 + normP * 0.08);

    ctx.save();
    ctx.translate(h.x, h.y);

    // Outer activation glow
    if (normP > 0.05) {
      const glowColor =
        h.mode === "SURGING"
          ? "rgba(249, 115, 22, 0.38)"
          : "rgba(45, 212, 191, 0.28)";
      const halo = ctx.createRadialGradient(0, 0, h.r * 0.6, 0, 0, h.r + 34);
      halo.addColorStop(0, glowColor);
      halo.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, h.r + 34, 0, Math.PI * 2);
      ctx.fill();
    }

    // Radial pressure ring around the hub
    ctx.strokeStyle = "rgba(255, 255, 255, 0.12)";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 0, h.r + 10, 0, Math.PI * 2);
    ctx.stroke();

    if (normP > 0.01) {
      ctx.strokeStyle = h.mode === "SURGING" ? "#f97316" : "#2dd4bf";
      ctx.lineWidth = 6;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(0, 0, h.r + 10, -Math.PI / 2, -Math.PI / 2 + normP * Math.PI * 2);
      ctx.stroke();
    }

    // Pulsing central bellows chamber
    ctx.save();
    ctx.scale(scale, scale);

    const coreGrad = ctx.createRadialGradient(0, -10, 6, 0, 0, h.r);
    if (h.mode === "SURGING") {
      coreGrad.addColorStop(0, "#fff7ed");
      coreGrad.addColorStop(0.5, "#f97316");
      coreGrad.addColorStop(1, "#7c2d12");
    } else if (h.mode === "FLOWING") {
      coreGrad.addColorStop(0, "#ccfbf1");
      coreGrad.addColorStop(0.5, "#0d9488");
      coreGrad.addColorStop(1, "#0b3640");
    } else {
      coreGrad.addColorStop(0, "#334155");
      coreGrad.addColorStop(1, "#0f172a");
    }

    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(0, 0, h.r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#e3a857";
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.restore();

    // Central readout
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "900 18px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = "#ffffff";
    ctx.fillText(`${Math.round(h.pressure)}%`, 0, -6);

    ctx.font = "800 10px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle =
      h.mode === "SURGING" ? "#fdba74" : h.mode === "FLOWING" ? "#99f6e4" : "#94a3b8";
    ctx.fillText(h.mode, 0, 14);

    ctx.font = "700 11px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = "#e3a857";
    ctx.fillText("CONFLUENT HUB", 0, h.r + 28);

    ctx.restore();
  }
};
