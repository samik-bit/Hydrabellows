/**
 * Hydra Bellows - Confluent Canal Bellows System
 * Receives compressed air from the Air Bladder System, fires airflow packets
 * into angled bumper walls, and redirects them via 2D reflection into both forges.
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

    // Indirect aiming guides from hub toward the angled deflector bumpers
    this.deflectorTargets = [
      { side: "west", x: 451, y: 221 },
      { side: "east", x: 829, y: 221 },
    ];

    // Dynamic physics-driven airflow packets & visual rebound effects
    this.intakePackets = [];
    this.airflowOrbs = [];
    this.reboundRings = [];
    this.reboundSparks = [];
    this.bumperFlash = new Map();

    this.spawnTimer = 0;
    this.jetTimer = 0;
    this.dashOffset = 0;
    this.forgeBoost = { west: 0, east: 0 };
    this.forgeHits = { west: 0, east: 0 };
  }

  _spawnIntakePacket(channel, strength) {
    this.intakePackets.push({
      from: channel.from,
      to: channel.to,
      t: 0,
      speed: 1.35 + strength * 0.9,
      size: 4 + strength * 2,
      color: "#5eead4",
    });
  }

  _spawnAirflowJet(target, strength) {
    const startX = this.hub.x + (target.side === "west" ? -38 : 38);
    const startY = this.hub.y - 22;
    const dx = target.x - startX;
    const dy = target.y - startY;
    const len = Math.hypot(dx, dy) || 1;
    const speed = 340 + strength * 170;

    this.airflowOrbs.push({
      x: startX,
      y: startY,
      vx: (dx / len) * speed,
      vy: (dy / len) * speed,
      r: 7,
      bounces: 0,
      life: 0,
      maxLife: 2.6,
      trail: [],
      color: "#2dd4bf",
    });
  }

  // Closest point on line segment AB to point P
  _closestPointOnSegment(px, py, x1, y1, x2, y2) {
    const abx = x2 - x1;
    const aby = y2 - y1;
    const lenSq = abx * abx + aby * aby;
    if (lenSq === 0) return { x: x1, y: y1 };
    const t = Math.max(0, Math.min(1, ((px - x1) * abx + (py - y1) * aby) / lenSq));
    return { x: x1 + t * abx, y: y1 + t * aby };
  }

  _triggerReboundFX(x, y, color, bumperKey) {
    this.bumperFlash.set(bumperKey, 1.0);
    this.reboundRings.push({ x, y, r: 8, maxR: 38, alpha: 0.9, color });
    for (let i = 0; i < 6; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * 120;
      this.reboundSparks.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 2 + Math.random() * 2.5,
        alpha: 1,
        color,
      });
    }
  }

  update(dt, bladderSystem, environment, forgeSystem, audio) {
    if (!bladderSystem) return;

    // 1. Transfer compressed air from the bladder tank into the confluent hub
    const available = bladderSystem.pressure;
    const intakeRate = available > 1 ? Math.min(available, 22) : 0;
    if (intakeRate > 0 && this.hub.pressure < this.hub.maxPressure) {
      const transfer = Math.min(available, intakeRate * dt, this.hub.maxPressure - this.hub.pressure);
      this.hub.pressure += transfer;
      bladderSystem.pressure = Math.max(0, bladderSystem.pressure - transfer * 0.35);
    }

    const normP = this.hub.pressure / this.hub.maxPressure;
    if (this.hub.pressure > 0.5) {
      this.hub.pressure = Math.max(0, this.hub.pressure - (6.5 + normP * 11) * dt);
    }

    // Gentle decay on forge boost (forges only get boosted when bounced airflow hits them)
    this.forgeBoost.west = Math.max(0, this.forgeBoost.west - dt * 0.45);
    this.forgeBoost.east = Math.max(0, this.forgeBoost.east - dt * 0.45);

    if (this.hub.pressure >= 70) this.hub.mode = "SURGING";
    else if (this.hub.pressure >= 18) this.hub.mode = "FLOWING";
    else this.hub.mode = "IDLE";

    // Update intake channel flow indicators
    for (let i = 0; i < this.intakeChannels.length; i++) {
      const b = bladderSystem.bladders[i];
      const targetFlow = b ? Math.max(b.compression, normP * 0.45) : 0;
      this.intakeChannels[i].flow += (targetFlow - this.intakeChannels[i].flow) * Math.min(1, dt * 6);
    }

    this.dashOffset -= (28 + normP * 110) * dt;
    this.hub.pulse += (2.5 + normP * 5.5) * dt;

    // 2. Spawn intake packets
    this.spawnTimer += dt;
    if (this.spawnTimer >= Math.max(0.09, 0.28 - normP * 0.17)) {
      this.spawnTimer = 0;
      for (let i = 0; i < this.intakeChannels.length; i++) {
        if (this.intakeChannels[i].flow > 0.15) {
          this._spawnIntakePacket(this.intakeChannels[i], this.intakeChannels[i].flow);
        }
      }
    }

    // 3. Fire airflow orbs toward the angled bumper walls (indirect route to forges)
    this.jetTimer += dt;
    const jetInterval = Math.max(0.22, 0.72 - normP * 0.46);
    if (normP > 0.12 && this.jetTimer >= jetInterval) {
      this.jetTimer = 0;
      this._spawnAirflowJet(this.deflectorTargets[0], normP);
      this._spawnAirflowJet(this.deflectorTargets[1], normP);
    }

    // Advance intake packets
    for (let i = this.intakePackets.length - 1; i >= 0; i--) {
      const p = this.intakePackets[i];
      p.t += p.speed * dt;
      if (p.t >= 1) this.intakePackets.splice(i, 1);
    }

    // 4. Sub-stepped physics update & reliable 2D collision detection
    // Sub-stepping prevents fast orbs from tunneling through bumpers or floodgates.
    const bumpers = environment ? environment.bumpers : [];
    const forges = environment ? environment.forges : [];
    const SUBSTEPS = 3;
    const subDt = dt / SUBSTEPS;
    const MIN_SPEED = 240;
    const MAX_SPEED = 560;
    const MAX_BOUNCES = 6;

    for (let i = this.airflowOrbs.length - 1; i >= 0; i--) {
      const o = this.airflowOrbs[i];
      o.life += dt;
      if (o.life >= o.maxLife || o.bounces > MAX_BOUNCES) {
        this.airflowOrbs.splice(i, 1);
        continue;
      }

      // Record motion trail once per frame
      o.trail.push({ x: o.x, y: o.y });
      if (o.trail.length > 10) o.trail.shift();

      let destroyed = false;

      for (let step = 0; step < SUBSTEPS; step++) {
        // Clamp orb speed for consistent, smooth movement across all levels
        const curSpd = Math.hypot(o.vx, o.vy);
        if (curSpd > 0.001) {
          const clamped = Math.max(MIN_SPEED, Math.min(MAX_SPEED, curSpd));
          o.vx = (o.vx / curSpd) * clamped;
          o.vy = (o.vy / curSpd) * clamped;
        }

        o.x += o.vx * subDt;
        o.y += o.vy * subDt;

        // Keep airflow inside the outer aqueduct walls (below HUD)
        const topWall = 68 + o.r;
        const bottomWall = this.h - 80 - o.r;
        if (o.y < topWall) {
          o.y = topWall;
          o.vy = Math.abs(o.vy);
          o.bounces += 1;
        } else if (o.y > bottomWall) {
          o.y = bottomWall;
          o.vy = -Math.abs(o.vy);
          o.bounces += 1;
        }

        // Collide with angled bumper walls
        for (let b = 0; b < bumpers.length; b++) {
          const seg = bumpers[b];
          const cp = this._closestPointOnSegment(o.x, o.y, seg.x1, seg.y1, seg.x2, seg.y2);
          const dx = o.x - cp.x;
          const dy = o.y - cp.y;
          const dist = Math.hypot(dx, dy);
          const hitRadius = o.r + 9; // orb radius + half bumper thickness

          if (dist < hitRadius) {
            // Handle exact center overlap cleanly using the segment normal
            let nx = 0;
            let ny = -1;
            if (dist > 0.0001) {
              nx = dx / dist;
              ny = dy / dist;
            } else {
              const sdx = seg.x2 - seg.x1;
              const sdy = seg.y2 - seg.y1;
              const slen = Math.hypot(sdx, sdy) || 1;
              nx = -sdy / slen;
              ny = sdx / slen;
            }

            const dot = o.vx * nx + o.vy * ny;
            // Always push out along normal so orbs never get stuck inside a bumper
            o.x = cp.x + nx * (hitRadius + 1.5);
            o.y = cp.y + ny * (hitRadius + 1.5);

            if (dot < 0) {
              // Standard 2D reflection: v' = v - 2(v·n)n
              o.vx -= 2 * dot * nx;
              o.vy -= 2 * dot * ny;
              o.bounces += 1;
              o.color = "#fdba74";

              // Gentle redirect toward nearest forge on first bounce
              if (o.bounces === 1 && forges.length === 2) {
                const targetForge = o.x < this.w / 2 ? forges[0] : forges[1];
                const fdx = targetForge.x - o.x;
                const fdy = targetForge.y - o.y;
                const flen = Math.hypot(fdx, fdy) || 1;
                const spd = Math.max(MIN_SPEED, Math.min(MAX_SPEED, Math.hypot(o.vx, o.vy)));
                o.vx = (fdx / flen) * spd;
                o.vy = (fdy / flen) * spd;
              }

              this._triggerReboundFX(cp.x, cp.y, seg.color, b);
              if (audio && typeof audio.playRebound === "function") {
                audio.playRebound();
              }
            }
          }
        }

        // Check silted floodgate lock collision (interrupts airflow when CLOSED)
        if (environment && typeof environment.checkFloodgateBlock === "function") {
          const gate = environment.checkFloodgateBlock(o.x, o.y, o.r);
          if (gate) {
            this._triggerReboundFX(o.x, o.y, "#ef4444", gate.id);
            destroyed = true;
            break;
          }
        }

        // Check forge hits — ONLY bounced airflow activates/boosts the forge!
        if (o.bounces >= 1) {
          for (let f = 0; f < forges.length; f++) {
            const forge = forges[f];
            if (Math.hypot(o.x - forge.x, o.y - forge.y) <= forge.r + o.r) {
              if (forge.id === "west") {
                this.forgeBoost.west = Math.min(1, this.forgeBoost.west + 0.32);
                this.forgeHits.west += 1;
              } else {
                this.forgeBoost.east = Math.min(1, this.forgeBoost.east + 0.32);
                this.forgeHits.east += 1;
              }
              if (forgeSystem) {
                forgeSystem.addAirflow(forge.id, 10.5);
              }
              this._triggerReboundFX(o.x, o.y, "#f97316", `forge-${forge.id}`);
              destroyed = true;
              break;
            }
          }
          if (destroyed) break;
        }
      }

      if (destroyed || o.x < -30 || o.x > this.w + 30 || o.y < -30 || o.y > this.h + 30) {
        this.airflowOrbs.splice(i, 1);
      }
    }

    // 5. Update bumper flashes, rebound rings & sparks
    for (const [key, val] of this.bumperFlash.entries()) {
      const next = val - dt * 3.5;
      if (next <= 0) this.bumperFlash.delete(key);
      else this.bumperFlash.set(key, next);
    }

    for (let i = this.reboundRings.length - 1; i >= 0; i--) {
      const r = this.reboundRings[i];
      r.r += 90 * dt;
      r.alpha -= 2.4 * dt;
      if (r.alpha <= 0) this.reboundRings.splice(i, 1);
    }

    for (let i = this.reboundSparks.length - 1; i >= 0; i--) {
      const s = this.reboundSparks[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.alpha -= 2.2 * dt;
      if (s.alpha <= 0) this.reboundSparks.splice(i, 1);
    }
  }

  render(ctx, time, environment) {
    const normP = this.hub.pressure / this.hub.maxPressure;

    // 1. Intake channels (bladders -> hub)
    for (let i = 0; i < this.intakeChannels.length; i++) {
      this._drawChannel(ctx, this.intakeChannels[i]);
    }

    // 2. Subtle dashed aim guides from hub -> angled deflectors
    ctx.save();
    ctx.strokeStyle = normP > 0.12 ? "rgba(45, 212, 191, 0.25)" : "rgba(156, 194, 200, 0.08)";
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 8]);
    ctx.lineDashOffset = this.dashOffset * 0.5;
    for (let i = 0; i < this.deflectorTargets.length; i++) {
      const t = this.deflectorTargets[i];
      const sx = this.hub.x + (t.side === "west" ? -38 : 38);
      const sy = this.hub.y - 22;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(t.x, t.y);
      ctx.stroke();
    }
    ctx.restore();

    // 3. Intake packets
    ctx.save();
    for (let i = 0; i < this.intakePackets.length; i++) {
      const p = this.intakePackets[i];
      const x = p.from.x + (p.to.x - p.from.x) * p.t;
      const y = p.from.y + (p.to.y - p.from.y) * p.t;
      ctx.globalAlpha = Math.sin(p.t * Math.PI) * 0.9;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(x, y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 4. Bumper hit flash highlights
    if (environment) {
      ctx.save();
      for (let b = 0; b < environment.bumpers.length; b++) {
        const flash = this.bumperFlash.get(b) || 0;
        if (flash > 0.02) {
          const seg = environment.bumpers[b];
          ctx.globalAlpha = flash;
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 10 + flash * 8;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(seg.x1, seg.y1);
          ctx.lineTo(seg.x2, seg.y2);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // 5. Rebound rings & sparks
    ctx.save();
    for (let i = 0; i < this.reboundRings.length; i++) {
      const r = this.reboundRings[i];
      ctx.globalAlpha = Math.max(0, r.alpha);
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (let i = 0; i < this.reboundSparks.length; i++) {
      const s = this.reboundSparks[i];
      ctx.globalAlpha = Math.max(0, s.alpha);
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 6. Airflow orbs & motion trails
    ctx.save();
    for (let i = 0; i < this.airflowOrbs.length; i++) {
      const o = this.airflowOrbs[i];
      if (o.trail.length > 1) {
        ctx.strokeStyle = o.color;
        ctx.lineWidth = 4;
        ctx.lineCap = "round";
        ctx.globalAlpha = 0.4;
        ctx.beginPath();
        ctx.moveTo(o.trail[0].x, o.trail[0].y);
        for (let k = 1; k < o.trail.length; k++) {
          ctx.lineTo(o.trail[k].x, o.trail[k].y);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 0.95;
      ctx.fillStyle = o.color;
      ctx.beginPath();
      ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(o.x, o.y, o.r * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 7. Forge boost halos (only lit when hit by bounced airflow!)
    const forgeCoords = [
      { x: 168, y: 278, boost: this.forgeBoost.west },
      { x: this.w - 168, y: 278, boost: this.forgeBoost.east },
    ];
    for (let i = 0; i < forgeCoords.length; i++) {
      const f = forgeCoords[i];
      if (f.boost > 0.05) {
        ctx.save();
        ctx.strokeStyle = `rgba(253, 186, 116, ${f.boost * 0.85})`;
        ctx.lineWidth = 3 + f.boost * 4;
        ctx.beginPath();
        ctx.arc(f.x, f.y, 64 + Math.sin(time * 9 + i) * 5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 8. Central Confluent Bellows Hub
    this._drawHub(ctx, normP);
  }

  _drawChannel(ctx, ch) {
    const flow = ch.flow;
    ctx.save();
    ctx.strokeStyle = "rgba(6, 19, 26, 0.85)";
    ctx.lineWidth = 14;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(ch.from.x, ch.from.y);
    ctx.lineTo(ch.to.x, ch.to.y);
    ctx.stroke();

    ctx.strokeStyle = flow > 0.25 ? "#b87333" : "#5c3a1a";
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(ch.from.x, ch.from.y);
    ctx.lineTo(ch.to.x, ch.to.y);
    ctx.stroke();

    ctx.strokeStyle = flow > 0.1 ? `rgba(45, 212, 191, ${0.28 + flow * 0.68})` : "rgba(156, 194, 200, 0.15)";
    ctx.lineWidth = 3.5;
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

    if (normP > 0.05) {
      const glowColor =
        h.mode === "SURGING" ? "rgba(249, 115, 22, 0.38)" : "rgba(45, 212, 191, 0.28)";
      const halo = ctx.createRadialGradient(0, 0, h.r * 0.6, 0, 0, h.r + 34);
      halo.addColorStop(0, glowColor);
      halo.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, h.r + 34, 0, Math.PI * 2);
      ctx.fill();
    }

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

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "900 18px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = "#ffffff";
    ctx.fillText(`${Math.round(h.pressure)}%`, 0, -6);

    ctx.font = "800 10px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = h.mode === "SURGING" ? "#fdba74" : h.mode === "FLOWING" ? "#99f6e4" : "#94a3b8";
    ctx.fillText(h.mode, 0, 14);

    ctx.font = "700 11px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = "#e3a857";
    ctx.fillText("CONFLUENT HUB", 0, h.r + 28);

    ctx.restore();
  }
};
