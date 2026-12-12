/**
 * NEON SHOOTER — the player: movement, focus mode, firing, drones,
 * missiles, bombs, shields, graze and death.
 */
(function () {
    'use strict';
    const NS = window.NS, U = NS.U, TAU = NS.TAU;
    const UP = -Math.PI / 2;

    function baseStats(ship) {
        return {
            dmg: 1, rate: 1, speed: 1, streams: 0, pierce: 0, crit: 0.05, critMul: 2, shotSpeed: 1,
            drones: 0, missiles: 0, rear: 0, shieldMax: ship.shield || 0, bombMax: ship.bombs + 1,
            hitbox: 1, focusDmg: 0, explode: ship.explode || 0, chain: 0, ricochet: 0, cancel: 0,
            adrenaline: ship.adrenaline || 0, timeslip: 0, nova: 0, twin: 0, phoenix: 0,
            grazeMul: ship.graze || 1, magnet: 70, meterMul: 1, bombPower: 1,
        };
    }

    const P = (NS.Player = {
        x: NS.W / 2, y: NS.H - 80, alive: true, invuln: 0, hr: 2.5, grazeR: 20,
        lives: 3, bombs: 3, shield: 0, meter: 0, ship: null, stats: null, upgrades: {},
        focus: false, t: 0, fireCD: 0, missileCD: 0, droneCD: 0, deathT: 0,
        bombT: 0, bombKind: '', bombX: 0, bombY: 0, bombHit: null,
        ad: 0, adT: 0, novaKills: 0, phoenixUsed: false, slipCD: 0, drones: [],
        reset(shipId) {
            const ship = (this.ship = NS.Ships.get(shipId));
            this.stats = baseStats(ship);
            this.upgrades = {};
            this.lives = ship.lives; this.bombs = ship.bombs; this.shield = this.stats.shieldMax;
            this.meter = 0; this.drones = [];
            this.respawn(true);
        },
        respawn(fresh) {
            this.x = NS.W / 2; this.y = NS.H - 80; this.alive = true;
            this.invuln = fresh ? 1 : 3; this.deathT = 0; this.bombT = 0; this.fireCD = 0;
            this.ad = 0; this.adT = 0;
            this.recalc();
        },
        recalc() {
            const s = this.stats;
            this.hr = this.ship.hitbox * s.hitbox;
            this.grazeR = 20 * s.grazeMul;
            while (this.drones.length < s.drones) this.drones.push({ x: this.x, y: this.y });
        },
        powerRating() {
            const s = this.stats;
            const crit = 1 + s.crit * (s.critMul - 1);
            return s.dmg * s.rate * (1 + 0.3 * s.streams) * crit * (1 + 0.18 * s.drones + 0.15 * s.missiles) * (1 + 0.1 * s.pierce);
        },
        // spawn one player shot with every upgrade applied
        bullet(x, y, a, sp, mul, o) {
            o = o || {};
            const s = this.stats;
            let dmg = this.ship.dmg * mul * s.dmg * (this.focus ? 1 + s.focusDmg : 1) * (1 + this.ad * 0.012);
            const crit = Math.random() < s.crit;
            if (crit) dmg *= s.critMul;
            sp *= s.shotSpeed;
            return NS.Shots.add({
                x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, dmg, crit,
                r: o.r || 4, kind: o.kind || 'bolt', c: o.color || this.ship.color, len: o.len, w: o.w,
                life: o.life || 1.6, pierce: (o.pierce || 0) + s.pierce, homing: o.homing || 0, homeDelay: o.homeDelay || 0,
                explode: s.explode ? s.explode + (o.kind === 'flame' ? 0 : 0) : 0, chain: s.chain, bounce: s.ricochet,
            });
        },
        update(dt) {
            const I = NS.Input, s = this.stats;
            this.t += dt;
            if (!this.alive) {
                this.deathT -= dt;
                if (this.deathT <= 0) {
                    if (this.lives <= 0) NS.Game.gameOver();
                    else this.respawn(false);
                }
                return;
            }
            if (this.invuln > 0) this.invuln -= dt;
            if (this.slipCD > 0) this.slipCD -= dt;
            if (this.adT > 0) { this.adT -= dt; if (this.adT <= 0) this.ad = 0; }

            // movement
            this.focus = I.isDown('focus');
            let mx = (I.isDown('right') ? 1 : 0) - (I.isDown('left') ? 1 : 0);
            let my = (I.isDown('down') ? 1 : 0) - (I.isDown('up') ? 1 : 0);
            if (mx && my) { mx *= 0.7071; my *= 0.7071; }
            const sp = this.ship.speed * s.speed * (this.focus ? 0.42 : 1);
            this.x = U.clamp(this.x + mx * sp * dt, 10, NS.W - 10);
            this.y = U.clamp(this.y + my * sp * dt, 16, NS.H - 14);
            this.bank = U.approach(this.bank || 0, mx, dt * 6);

            const firing = NS.Game.canFire();
            // main gun
            this.fireCD -= dt;
            if (firing && this.fireCD <= 0) {
                this.ship.fire(this, this.focus);
                this.fireCD = Math.max(this.fireCD, -0.05) + Math.max(0.028, this.ship.interval / s.rate);
                NS.Audio.play('shoot');
                if (s.rear) {
                    this.bullet(this.x - 6, this.y + 8, Math.PI / 2 + 0.5, 800, 0.55);
                    this.bullet(this.x + 6, this.y + 8, Math.PI / 2 - 0.5, 800, 0.55);
                    if (s.rear > 1) { this.bullet(this.x - 10, this.y, Math.PI, 800, 0.5); this.bullet(this.x + 10, this.y, 0, 800, 0.5); }
                }
            }
            // drones
            this.updateDrones(dt, firing);
            // seeker missiles
            if (s.missiles && firing) {
                this.missileCD -= dt;
                if (this.missileCD <= 0) {
                    this.missileCD = 0.75 / (1 + 0.1 * s.rate);
                    for (let i = 0; i < s.missiles; i++) {
                        const side = i % 2 ? 1 : -1;
                        this.bullet(this.x + side * 10, this.y, UP + side * (0.9 + i * 0.15), 420, 2.6,
                            { homing: 7, homeDelay: 0.12, color: '#ff8a3d', len: 10, w: 4, life: 2.2 });
                    }
                }
            }
            // bomb
            if (I.wasHit('bomb')) this.bomb(false);
            if (this.bombT > 0) this.updateBomb(dt);
        },
        updateDrones(dt, firing) {
            const s = this.stats, n = s.drones;
            this.droneCD -= dt;
            const fire = firing && this.droneCD <= 0;
            if (fire) this.droneCD = (this.ship.interval * 1.6) / s.rate;
            for (let i = 0; i < n; i++) {
                const d = this.drones[i];
                const side = i % 2 ? 1 : -1, tier = Math.floor(i / 2) + 1;
                const tx = this.x + side * (this.focus ? 14 + tier * 12 : 26 + tier * 22);
                const ty = this.y + (this.focus ? -6 - tier * 4 : 4 + tier * 12);
                d.x = U.lerp(d.x, tx, Math.min(1, dt * 14));
                d.y = U.lerp(d.y, ty, Math.min(1, dt * 14));
                if (fire) {
                    const m = s.twin ? 1.0 : 0.55;
                    const ang = this.focus ? UP : UP + side * 0.08 * tier;
                    this.bullet(d.x, d.y - 6, ang, 950, m, { color: '#ffffff', len: 10, w: 2 });
                    if (s.twin) {
                        this.bullet(d.x, d.y - 6, ang - 0.12, 950, m, { color: '#ffffff', len: 10, w: 2 });
                        this.bullet(d.x, d.y - 6, ang + 0.12, 950, m, { color: '#ffffff', len: 10, w: 2 });
                    }
                }
            }
        },
        // ------------------------------------------------------------ bombs
        bomb(free) {
            if (!this.alive || this.bombT > 0) return false;
            if (!free) { if (this.bombs <= 0) return false; this.bombs--; }
            const k = this.ship.id;
            this.bombKind = k; this.bombX = this.x; this.bombY = this.y; this.bombHit = new Set();
            const dur = { vanguard: 1.4, lancer: 2.6, wasp: 1.2, bastion: 5, phantom: 3.2, ember: 2.2 }[k];
            this.bombT = dur; this.bombMax = dur;
            this.invuln = Math.max(this.invuln, dur + 0.6);
            NS.Lasers.clear();
            NS.Audio.play('bomb');
            NS.FX.flash(this.ship.color, 0.25);
            NS.FX.shake(10, 0.5);
            if (k !== 'phantom' && k !== 'bastion') NS.Bullets.clearAll(true);
            if (k === 'phantom') NS.Bullets.frozen = 3;
            if (k === 'wasp') {
                for (let i = 0; i < 40; i++) {
                    const a = UP + (i / 40 - 0.5) * 3.6;
                    const m = this.bullet(this.x, this.y, a, U.rand(260, 420), 0, { homing: 8, homeDelay: 0.1, color: '#ffe94d', len: 10, w: 4, life: 3 });
                    if (m) { m.dmg = this.bombDmg(0.06); m.pierce = 0; m.bounce = 0; }
                }
            }
            return true;
        },
        bombDmg(f) { return 400 * f * NS.G.hp * this.stats.bombPower; },
        updateBomb(dt) {
            const k = this.bombKind, E = NS.Enemies, B = NS.Bullets;
            const prog = 1 - this.bombT / this.bombMax;
            this.bombT -= dt;
            if (k === 'vanguard') {
                const r = U.easeOut(prog) * 700;
                B.clearRadius(this.bombX, this.bombY, r, true);
                for (const e of E.list) if (!e.dead && !this.bombHit.has(e.id) && U.dist2(e.x, e.y, this.bombX, this.bombY) < r * r) {
                    this.bombHit.add(e.id); E.damage(e, this.bombDmg(1.0), false);
                }
            } else if (k === 'lancer') {
                for (const e of E.list) if (!e.dead && e.y < this.y && Math.abs(e.x - this.x) < 36 + e.r) E.damage(e, this.bombDmg(1.1) * dt, false);
                for (const b of B.list) if (b.y < this.y + 10 && Math.abs(b.x - this.x) < 46) { b.dead = true; NS.Shards.spawn(b.x, b.y, 1, 10); }
            } else if (k === 'bastion') {
                B.clearRadius(this.x, this.y, 125, true);
                for (const e of E.list) if (!e.dead && U.dist2(e.x, e.y, this.x, this.y) < 160 * 160) E.damage(e, this.bombDmg(0.5) * dt, false);
            } else if (k === 'phantom') {
                if (this.bombT <= 0.2 && !this.bombHit.has('shatter')) {
                    this.bombHit.add('shatter');
                    B.clearAll(true);
                    NS.Audio.play('nova');
                    for (const e of E.list) if (!e.dead) E.damage(e, this.bombDmg(0.9), false);
                }
            } else if (k === 'ember') {
                const pulse = Math.floor(prog * 4);
                if (!this.bombHit.has('p' + pulse)) {
                    this.bombHit.add('p' + pulse);
                    NS.FX.ring(this.x, this.y, '#ff8a3d', 420, 0.5, 10);
                    B.clearRadius(this.x, this.y, 420, true);
                    for (const e of E.list) if (!e.dead && U.dist2(e.x, e.y, this.x, this.y) < 420 * 420) E.damage(e, this.bombDmg(0.35), false);
                }
            } else if (k === 'wasp') {
                B.clearAll(true);
            }
        },
        drawBomb(ctx) {
            if (this.bombT <= 0) return;
            const k = this.bombKind, prog = 1 - this.bombT / this.bombMax;
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            const c = this.ship.color;
            if (k === 'vanguard') {
                const r = U.easeOut(prog) * 700;
                ctx.globalAlpha = 1 - prog; ctx.strokeStyle = c; ctx.lineWidth = 18;
                ctx.beginPath(); ctx.arc(this.bombX, this.bombY, r, 0, TAU); ctx.stroke();
                ctx.lineWidth = 4; ctx.strokeStyle = '#fff'; ctx.stroke();
            } else if (k === 'lancer') {
                const w = 70 * Math.min(1, prog * 8) * Math.min(1, this.bombT * 3) + Math.sin(this.t * 60) * 4;
                const g = ctx.createLinearGradient(this.x - w, 0, this.x + w, 0);
                g.addColorStop(0, 'rgba(255,61,240,0)'); g.addColorStop(0.35, 'rgba(255,61,240,0.6)');
                g.addColorStop(0.5, 'rgba(255,255,255,0.95)'); g.addColorStop(0.65, 'rgba(255,61,240,0.6)'); g.addColorStop(1, 'rgba(255,61,240,0)');
                ctx.fillStyle = g; ctx.fillRect(this.x - w, 0, w * 2, this.y - 10);
            } else if (k === 'bastion') {
                ctx.globalAlpha = 0.25 + 0.1 * Math.sin(this.t * 10);
                ctx.fillStyle = c; ctx.beginPath(); ctx.arc(this.x, this.y, 125, 0, TAU); ctx.fill();
                ctx.globalAlpha = 0.8; ctx.strokeStyle = c; ctx.lineWidth = 3; ctx.stroke();
            } else if (k === 'phantom') {
                ctx.globalAlpha = 0.12 * (1 - prog) + 0.05;
                ctx.fillStyle = c; ctx.fillRect(0, 0, NS.W, NS.H);
                ctx.globalAlpha = 0.7; ctx.strokeStyle = c; ctx.lineWidth = 2;
                for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(this.bombX, this.bombY, (this.t * 200 + i * 120) % 500, 0, TAU); ctx.stroke(); }
            } else if (k === 'ember') {
                ctx.globalAlpha = 0.18; ctx.fillStyle = c; ctx.beginPath(); ctx.arc(this.x, this.y, 60 + Math.sin(this.t * 30) * 8, 0, TAU); ctx.fill();
            }
            ctx.restore();
        },
        // ------------------------------------------------------------ damage
        hit() {
            if (!this.alive || this.invuln > 0) return;
            if (this.shield > 0) {
                this.shield--; this.invuln = 1.6;
                NS.Bullets.clearRadius(this.x, this.y, 170, true);
                NS.Audio.play('shield'); NS.FX.ring(this.x, this.y, '#6bff8a', 170, 0.5, 5); NS.FX.shake(6, 0.25);
                NS.FX.text(this.x, this.y - 30, 'SHIELD BROKEN', '#6bff8a', 12);
                return;
            }
            if (this.stats.phoenix && !this.phoenixUsed) {
                this.phoenixUsed = true; this.bomb(true);
                NS.FX.text(this.x, this.y - 30, 'PHOENIX!', '#ff8a3d', 16);
                return;
            }
            this.alive = false; this.lives--; this.deathT = 1.3;
            NS.Game.onPlayerDeath();
            NS.Audio.play('death');
            NS.FX.burst(this.x, this.y, this.ship.color, true);
            NS.FX.flash('#ffffff', 0.25); NS.FX.shake(14, 0.6);
            NS.Bullets.clearAll(false); NS.Lasers.clear();
            this.bombs = Math.max(this.bombs, this.ship.bombs - 1);
            this.ad = 0; this.bombT = 0;
        },
        onGraze(x, y) {
            const s = this.stats;
            NS.Game.onGraze();
            this.addMeter(0.0035 * s.meterMul);
            NS.FX.spark((x + this.x) / 2, (y + this.y) / 2, '#ffffff', 2, 120, 0.25, 2);
            NS.Audio.play('graze');
            if (s.adrenaline) { this.ad = Math.min(this.ad + 1, 18 * s.adrenaline); this.adT = 2; }
            if (s.timeslip && this.slipCD <= 0) { this.slipCD = 2.5 / s.timeslip; NS.Game.slowmo(0.45, 0.35); }
        },
        addMeter(v) {
            this.meter += v;
            if (this.meter >= 1) {
                this.meter -= 1;
                if (this.bombs < this.stats.bombMax) { this.bombs++; NS.FX.text(this.x, this.y - 30, '+BOMB', '#ffe94d', 14); }
                else { NS.Game.addScore(20000); NS.FX.text(this.x, this.y - 30, '+20,000', '#ffe94d', 14); }
                NS.Audio.play('meter');
            }
        },
        // ------------------------------------------------------------ draw
        draw(ctx) {
            if (!this.alive) return;
            const blink = this.invuln > 0 && this.bombT <= 0 && Math.floor(this.t * 20) % 2 === 0;
            // drones
            ctx.save();
            for (let i = 0; i < this.stats.drones && i < this.drones.length; i++) {
                const d = this.drones[i];
                ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(this.t * 3 * (i % 2 ? 1 : -1));
                ctx.shadowColor = '#fff'; ctx.shadowBlur = 8;
                ctx.strokeStyle = this.stats.twin ? '#ffe94d' : '#ffffff'; ctx.lineWidth = 1.5;
                ctx.strokeRect(-4, -4, 8, 8);
                ctx.restore();
            }
            ctx.restore();
            if (!blink) {
                ctx.save();
                ctx.translate(this.x, this.y);
                ctx.scale(1 - Math.abs(this.bank || 0) * 0.25, 1);
                this.ship.draw(ctx, this, this.t);
                ctx.restore();
            }
            // shield bubble
            if (this.shield > 0) {
                ctx.save(); ctx.globalAlpha = 0.35 + 0.15 * Math.sin(this.t * 6);
                ctx.strokeStyle = '#6bff8a'; ctx.lineWidth = 1.5;
                ctx.beginPath(); ctx.arc(this.x, this.y, 22, 0, TAU); ctx.stroke(); ctx.restore();
            }
            // hitbox — always visible, louder while focused
            ctx.save();
            if (this.focus) {
                ctx.globalAlpha = 0.25; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1;
                ctx.beginPath(); ctx.arc(this.x, this.y, this.grazeR, this.t * 2, this.t * 2 + TAU * 0.8); ctx.stroke();
                ctx.globalAlpha = 1;
                ctx.fillStyle = '#ff3df0'; ctx.beginPath(); ctx.arc(this.x, this.y, this.hr + 2.5, 0, TAU); ctx.fill();
            }
            ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(this.x, this.y, Math.max(1.6, this.hr), 0, TAU); ctx.fill();
            ctx.restore();
        },
    });
})();
