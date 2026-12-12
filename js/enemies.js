/**
 * NEON SHOOTER — the enemy roster: 16 regular enemy types, their movement,
 * bullet patterns, drawing, damage and death.
 * Bosses (bosses.js) reuse the same list and the same damage path.
 */
(function () {
    'use strict';
    const NS = window.NS, U = NS.U, TAU = NS.TAU;
    const B = () => NS.Bullets;
    const DOWN = Math.PI / 2;

    let nextId = 1;
    const list = [];

    // fires when the enemy's timer runs out; elites fire faster
    function every(e, dt, iv) {
        e.ft -= dt * NS.G.rate * (e.elite ? 1.3 : 1);
        if (e.ft <= 0) { e.ft += iv; return true; }
        return false;
    }
    function timer2(e, dt, iv) {
        e.v.t2 = (e.v.t2 == null ? iv * 0.5 : e.v.t2) - dt * NS.G.rate * (e.elite ? 1.3 : 1);
        if (e.v.t2 <= 0) { e.v.t2 += iv; return true; }
        return false;
    }

    // ------------------------------------------------------------ roster
    const DEFS = {
        drone: {
            hp: 7, r: 11, score: 100, color: 'cyan', shape: 'dart', ft0: [0.4, 1.6],
            fire(e, dt) { if (every(e, dt, 1.8) && Math.random() < 0.6) B().aimed(e.x, e.y, 1, 0, 150, { kind: 'small', color: 'pink' }); },
        },
        swooper: {
            hp: 12, r: 12, score: 150, color: 'pink', shape: 'wing', ft0: [0.3, 1.0],
            fire(e, dt) { if (every(e, dt, 1.3)) B().aimed(e.x, e.y, 3, 0.45, 165, { kind: 'rice', color: 'yellow' }); },
        },
        turret: {
            hp: 45, r: 15, score: 400, color: 'yellow', shape: 'hex', ft0: [0.6, 1.0],
            fire(e, dt) {
                if (!every(e, dt, 0.9)) return;
                e.v.n = (e.v.n || 0) + 1;
                if (e.v.n % 4 === 0) B().ring(e.x, e.y, 14, 120, Math.random() * TAU, { color: 'violet' });
                else B().aimed(e.x, e.y, 3, 0.3, 185, { color: 'pink' });
            },
        },
        spinner: {
            hp: 55, r: 15, score: 500, color: 'violet', shape: 'gear', ft0: [0.6, 0.8],
            fire(e, dt) {
                if (!every(e, dt, 0.11)) return;
                e.v.a = (e.v.a || Math.random() * TAU) + 0.33 * (e.v.dir || 1);
                B().ring(e.x, e.y, 3, 140, e.v.a, { kind: 'small', color: 'cyan' });
            },
        },
        sniper: {
            hp: 30, r: 12, score: 350, color: 'red', shape: 'diamond', ft0: [0.8, 1.4],
            fire(e, dt) {
                if (e.v.tel > 0) {
                    e.v.tel -= dt;
                    if (e.v.tel <= 0) B().line(e.x, e.y, e.v.aim, 5, 230, 390, { kind: 'rice', color: 'red' });
                } else if (every(e, dt, 2.0)) {
                    e.v.tel = 0.55; e.v.aim = B().aimAt(e.x, e.y);
                    NS.Audio.play('charge');
                }
            },
            drawExtra(ctx, e) {
                if (e.v.tel > 0) {
                    ctx.globalAlpha = 0.5 * (1 - e.v.tel / 0.55) + 0.15;
                    ctx.strokeStyle = '#ff4d5e'; ctx.lineWidth = 1;
                    ctx.beginPath(); ctx.moveTo(e.x, e.y);
                    ctx.lineTo(e.x + Math.cos(e.v.aim) * 900, e.y + Math.sin(e.v.aim) * 900); ctx.stroke();
                    ctx.globalAlpha = 1;
                }
            },
        },
        splitter: {
            hp: 35, r: 14, score: 300, color: 'orange', shape: 'diamond2', ft0: [0.5, 1.2],
            fire(e, dt) { if (every(e, dt, 1.6)) B().spread(e.x, e.y, DOWN, 5, 1.0, 140, { kind: 'small', color: 'orange' }); },
            onDeath(e) {
                for (const s of [-1, 1]) E.spawn('shard', e.x, e.y, { kind: 'line', vx: s * 120, vy: 160 });
                B().ring(e.x, e.y, 8, 110, Math.random(), { kind: 'small', color: 'orange' });
            },
        },
        shard: { hp: 6, r: 8, score: 50, color: 'orange', shape: 'tri', fire() {} },
        bomber: {
            hp: 70, r: 18, score: 600, color: 'red', shape: 'bomber', ft0: [0.8, 1.2],
            fire(e, dt) { if (every(e, dt, 2.3)) B().ring(e.x, e.y, 14, 85, Math.random() * TAU, { kind: 'big', color: 'red' }); },
        },
        dasher: {
            hp: 16, r: 11, score: 250, color: 'pink', shape: 'arrow',
            update(e, dt) {
                if (e.t < 0.9) { e.y += (120 - e.t * 130) * dt; return true; }
                if (!e.v.locked) { e.v.locked = true; e.v.a = B().aimAt(e.x, e.y); NS.FX.ring(e.x, e.y, '#ff3df0', 30, 0.3, 2); }
                const sp = Math.min(520, (e.t - 0.9) * 900) * Math.min(1.4, NS.G.bsp);
                e.x += Math.cos(e.v.a) * sp * dt; e.y += Math.sin(e.v.a) * sp * dt;
                return true;
            },
            fire() {},
            onDeath(e) { B().ring(e.x, e.y, 6, 90, Math.random(), { kind: 'small', color: 'pink' }); },
        },
        frigate: {
            hp: 260, r: 26, score: 2000, color: 'yellow', shape: 'frigate', ft0: [1.0, 1.4], big: true,
            fire(e, dt) {
                if (every(e, dt, 3.6)) NS.Lasers.fire({ owner: e, a: DOWN, w: 20, warn: 1.1, dur: 0.9, color: 'yellow' });
                if (timer2(e, dt, 1.1)) B().aimed(e.x, e.y, 4, 0.5, 170, { kind: 'rice', color: 'orange' });
            },
        },
        carrier: {
            hp: 300, r: 28, score: 2500, color: 'green', shape: 'carrier', ft0: [1.0, 1.4], big: true,
            fire(e, dt) {
                if (every(e, dt, 2.6)) for (const s of [-1, 1]) E.spawn('drone', e.x + s * 26, e.y, { kind: 'line', vx: s * 60, vy: 150 });
                if (timer2(e, dt, 1.4)) B().aimed(e.x, e.y, 5, 0.8, 150, { color: 'green' });
            },
        },
        minelayer: {
            hp: 50, r: 14, score: 450, color: 'violet', shape: 'mine', ft0: [0.3, 0.6],
            fire(e, dt) {
                if (every(e, dt, 0.9)) B().fire(e.x, e.y, DOWN, 40, { kind: 'mine', color: 'violet', split: { at: 2.2, n: 10, sp: 115, kind: 'small' } });
            },
        },
        warden: {
            hp: 180, r: 20, score: 1500, color: 'cyan', shape: 'cross', ft0: [0.8, 1.0], big: true,
            fire(e, dt) {
                if (every(e, dt, 0.1)) {
                    e.v.a = (e.v.a || 0) + 0.085;
                    B().ring(e.x, e.y, 4, 150, e.v.a, { kind: 'rice', color: 'cyan' });
                }
                if (timer2(e, dt, 2.0)) B().aimed(e.x, e.y, 7, 0.9, 175, { color: 'pink' });
            },
        },
        wraith: {
            hp: 45, r: 13, score: 600, color: 'violet', shape: 'wraith',
            update(e, dt) {
                if (e.t < 1) { e.y += (220 - e.t * 200) * dt; return true; }
                e.v.tp = (e.v.tp || 0) - dt * NS.G.rate;
                e.v.fade = Math.max(0, (e.v.fade || 0) - dt);
                e.untargetable = e.v.fade > 0.15;
                if (e.v.tp <= 0) {
                    e.v.tp = 1.9; e.v.n = (e.v.n || 0) + 1;
                    if (e.v.n > 5) { e.move = { kind: 'line', vx: 0, vy: -200 }; return false; }
                    NS.FX.spark(e.x, e.y, 'violet', 10, 150, 0.3, 2);
                    e.x = U.rand(40, NS.W - 40); e.y = U.rand(60, 260); e.v.fade = 0.3;
                    e.v.shoot = 0.3;
                }
                if (e.v.shoot > 0) {
                    e.v.shoot -= dt;
                    if (e.v.shoot <= 0) {
                        B().ring(e.x, e.y, 12, 120, Math.random() * TAU, { kind: 'small', color: 'violet' });
                        B().aimed(e.x, e.y, 3, 0.2, 200, { color: 'pink' });
                    }
                }
                return true;
            },
            fire() {},
        },
        weaver: {
            hp: 60, r: 14, score: 550, color: 'green', shape: 'weaver', ft0: [0.4, 0.6],
            fire(e, dt) {
                if (!every(e, dt, 0.5)) return;
                for (const s of [-1, 1]) {
                    for (let k = 0; k < 2; k++)
                        B().fire(e.x, e.y, DOWN - s * (0.5 + k * 0.4), 150, { kind: 'rice', color: 'green', da: s * 0.75, daStop: 1.3 });
                }
            },
        },
        orbiter: {
            hp: 110, r: 16, score: 900, color: 'pink', shape: 'orbiter', ft0: [0.5, 0.7], big: true,
            fire(e, dt) {
                if (!every(e, dt, 0.24)) return;
                const base = e.t * 1.6;
                for (let i = 0; i < 3; i++) {
                    const a = base + i * TAU / 3;
                    B().fire(e.x + Math.cos(a) * 30, e.y + Math.sin(a) * 30, a, 130, { kind: 'small', color: 'pink' });
                }
            },
        },
    };

    // ------------------------------------------------------------ movement
    function move(e, dt) {
        const m = e.move;
        switch (m.kind) {
            case 'line': e.x += m.vx * dt; e.y += m.vy * dt; break;
            case 'sine':
                e.y += m.vy * dt;
                e.x = m.x0 + Math.sin(e.t * m.freq + (m.ph || 0)) * m.amp;
                break;
            case 'arc': {
                const a = Math.atan2(m.vy, m.vx) + m.curve * dt, sp = Math.hypot(m.vx, m.vy);
                m.vx = Math.cos(a) * sp; m.vy = Math.sin(a) * sp;
                e.x += m.vx * dt; e.y += m.vy * dt;
                break;
            }
            case 'cross':
                e.x += m.vx * dt;
                e.y = m.y0 + Math.sin(e.t * 1.5) * 8;
                break;
            case 'dive': {
                const enter = m.enter || 1.2, hold = m.hold || 4;
                if (e.t < enter) {
                    const k = U.easeOut(e.t / enter);
                    e.x = U.lerp(m.x0, m.tx, k); e.y = U.lerp(m.y0, m.ty, k);
                } else if (e.t < enter + hold) {
                    e.x = m.tx + Math.sin((e.t - enter) * 0.8) * (m.sway || 0);
                } else {
                    m.ev = (m.ev || 0) + 260 * dt;
                    const dir = m.exit || 'up';
                    if (dir === 'up') e.y -= m.ev * dt;
                    else if (dir === 'down') e.y += m.ev * dt;
                    else e.x += (dir === 'left' ? -1 : 1) * m.ev * dt;
                    e.leaving = true;
                }
                break;
            }
            case 'hover': break;
        }
    }

    // ------------------------------------------------------------ drawing
    function poly(ctx, n, r, rot) {
        ctx.beginPath();
        for (let i = 0; i < n; i++) {
            const a = rot + i * TAU / n;
            i ? ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r) : ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
    }
    function star(ctx, n, r1, r2, rot) {
        ctx.beginPath();
        for (let i = 0; i < n * 2; i++) {
            const a = rot + i * Math.PI / n, r = i % 2 ? r2 : r1;
            i ? ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r) : ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
    }
    function pts(ctx, arr) {
        ctx.beginPath();
        arr.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
        ctx.closePath();
    }
    const SHAPE = {
        dart(ctx, e) { pts(ctx, [[0, 12], [9, -8], [0, -3], [-9, -8]]); },
        wing(ctx, e) { pts(ctx, [[0, 10], [13, -6], [6, -2], [0, -8], [-6, -2], [-13, -6]]); },
        hex(ctx, e) { poly(ctx, 6, e.r, e.t); ctx.fill(); ctx.stroke(); poly(ctx, 6, e.r * 0.5, -e.t * 2); },
        gear(ctx, e) { star(ctx, 8, e.r, e.r * 0.6, e.t * 3); ctx.fill(); ctx.stroke(); poly(ctx, 4, e.r * 0.35, -e.t * 4); },
        diamond(ctx, e) { pts(ctx, [[0, 14], [8, 0], [0, -12], [-8, 0]]); },
        diamond2(ctx, e) { pts(ctx, [[0, 14], [12, 0], [0, -14], [-12, 0]]); ctx.fill(); ctx.stroke(); pts(ctx, [[0, 7], [6, 0], [0, -7], [-6, 0]]); },
        tri(ctx, e) { poly(ctx, 3, e.r, e.t * 6); },
        bomber(ctx, e) { poly(ctx, 8, e.r, Math.PI / 8); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, e.r * 0.45, 0, TAU); },
        arrow(ctx, e) {
            const a = e.v.a != null ? e.v.a - DOWN : 0;
            ctx.rotate(a);
            pts(ctx, [[0, 13], [8, -4], [3, -2], [0, -10], [-3, -2], [-8, -4]]);
        },
        frigate(ctx, e) { pts(ctx, [[-34, -6], [-20, -14], [20, -14], [34, -6], [24, 10], [8, 14], [-8, 14], [-24, 10]]); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 6, 6, 0, TAU); },
        carrier(ctx, e) { poly(ctx, 6, e.r, 0); ctx.fill(); ctx.stroke(); ctx.strokeRect(-22, -4, 10, 8); ctx.strokeRect(12, -4, 10, 8); ctx.beginPath(); ctx.arc(0, 0, 8, 0, TAU); },
        mine(ctx, e) { star(ctx, 6, e.r, e.r * 0.7, e.t * 2); },
        cross(ctx, e) {
            ctx.rotate(e.v.a || 0);
            const a = 6, b = e.r;
            pts(ctx, [[-a, -b], [a, -b], [a, -a], [b, -a], [b, a], [a, a], [a, b], [-a, b], [-a, a], [-b, a], [-b, -a], [-a, -a]]);
        },
        wraith(ctx, e) { ctx.globalAlpha *= 1 - (e.v.fade || 0) * 3; pts(ctx, [[0, 14], [10, -2], [6, -12], [0, -6], [-6, -12], [-10, -2]]); },
        weaver(ctx, e) { ctx.beginPath(); ctx.arc(0, 0, e.r, 0.3, Math.PI - 0.3); ctx.arc(0, 0, e.r * 0.5, Math.PI - 0.3, 0.3, true); ctx.closePath(); ctx.fill(); ctx.stroke(); poly(ctx, 3, 6, -DOWN); },
        orbiter(ctx, e) {
            ctx.beginPath(); ctx.arc(0, 0, e.r * 0.7, 0, TAU); ctx.fill(); ctx.stroke();
            for (let i = 0; i < 3; i++) {
                const a = e.t * 1.6 + i * TAU / 3;
                ctx.beginPath(); ctx.arc(Math.cos(a) * 30, Math.sin(a) * 30, 5, 0, TAU); ctx.fill(); ctx.stroke();
            }
            ctx.beginPath(); ctx.arc(0, 0, 30, 0, TAU); ctx.globalAlpha *= 0.3;
        },
    };

    function drawEnemy(ctx, e) {
        const c = e.flash > 0 ? '#ffffff' : U.col(e.color);
        ctx.save();
        ctx.translate(e.x, e.y);
        ctx.shadowColor = e.elite ? '#ffffff' : c;
        ctx.shadowBlur = e.elite ? 18 : 10;
        ctx.strokeStyle = c;
        ctx.fillStyle = e.flash > 0 ? 'rgba(255,255,255,0.6)' : 'rgba(8,4,24,0.85)';
        ctx.lineWidth = e.elite ? 2.5 : 2;
        const f = SHAPE[e.def.shape];
        if (f) f(ctx, e); else { ctx.beginPath(); ctx.arc(0, 0, e.r, 0, TAU); }
        ctx.fill(); ctx.stroke();
        ctx.restore();
        if (e.def.drawExtra) { ctx.save(); e.def.drawExtra(ctx, e); ctx.restore(); }
        if (e.def.big && !e.boss && e.hp < e.maxHp) {
            const w = e.r * 2;
            ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fillRect(e.x - w / 2, e.y + e.r + 6, w, 3);
            ctx.fillStyle = c; ctx.fillRect(e.x - w / 2, e.y + e.r + 6, w * Math.max(0, e.hp / e.maxHp), 3);
        }
    }

    // ------------------------------------------------------------ api
    const E = (NS.Enemies = {
        list, DEFS,
        spawn(type, x, y, mv, opt) {
            const def = typeof type === 'string' ? DEFS[type] : type;
            if (!def) return null;
            opt = opt || {};
            const elite = !def.boss && opt.elite != null ? opt.elite : (!def.boss && Math.random() < NS.G.elite);
            const hp = def.hp * NS.G.hp * (elite ? 1.8 : 1) * (opt.hpMul || 1);
            const m = Object.assign({ kind: 'line', vx: 0, vy: 120 }, mv || {});
            if (m.kind === 'dive') { m.x0 = x; m.y0 = y; if (m.tx == null) m.tx = x; }
            if (m.kind === 'sine') m.x0 = m.x0 != null ? m.x0 : x;
            if (m.kind === 'cross') m.y0 = y;
            const e = {
                id: nextId++, type: typeof type === 'string' ? type : (def.id || 'boss'), def, x, y,
                hp, maxHp: hp, r: def.r, t: 0, ft: def.ft0 ? U.rand(def.ft0[0], def.ft0[1]) : 1,
                move: m, dead: false, elite, flash: 0, v: Object.assign({}, opt.v || {}),
                color: def.color, score: def.score * (elite ? 2 : 1), boss: !!def.boss, invuln: false, untargetable: false,
            };
            list.push(e);
            if (def.init) def.init(e);
            return e;
        },
        clear() { list.length = 0; },
        count() { let n = 0; for (const e of list) if (!e.dead) n++; return n; },
        update(dt) {
            const P = NS.Player;
            for (let i = 0; i < list.length; i++) {
                const e = list[i];
                if (e.dead) continue;
                e.t += dt;
                if (e.flash > 0) e.flash -= dt;
                let moved = false;
                if (e.def.update) moved = e.def.update(e, dt);
                if (!moved) move(e, dt);
                const onScreen = e.y > 8 && e.y < NS.H * 0.74 && e.x > 4 && e.x < NS.W - 4;
                if (onScreen && e.t > 0.35 && !e.leaving && P.alive && !NS.Game.calm) e.def.fire(e, dt);
                // body contact hurts
                if (P.alive && P.invuln <= 0 && !e.untargetable) {
                    const rr = e.r * 0.55 + P.hr;
                    if (U.dist2(e.x, e.y, P.x, P.y) < rr * rr) P.hit();
                }
                if (!e.boss && e.t > 1.5 && (e.y > NS.H + 60 || e.y < -160 || e.x < -120 || e.x > NS.W + 120)) e.dead = true;
            }
            let j = 0;
            for (let i = 0; i < list.length; i++) if (!list[i].dead) list[j++] = list[i];
            list.length = j;
        },
        damage(e, dmg, crit) {
            if (e.dead || e.invuln || e.untargetable) return;
            if (NS.Bullets.frozen > 0) dmg *= 1.5;
            e.hp -= dmg;
            e.flash = 0.04;
            NS.Game.addScore(crit ? 20 : 10);
            NS.Audio.play('hit');
            if (e.hp <= 0) {
                if (e.boss) NS.Bosses.onDepleted(e);
                else E.kill(e);
            }
        },
        kill(e) {
            if (e.dead) return;
            e.dead = true;
            const P = NS.Player, s = P.stats;
            NS.Game.onKill(e);
            const big = e.def.big || e.boss;
            NS.FX.burst(e.x, e.y, U.col(e.color), big);
            NS.Audio.play(big ? 'boom' : 'pop');
            if (big) NS.FX.shake(6, 0.3);
            NS.Shards.spawn(e.x, e.y, Math.min(16, 2 + Math.floor(e.score / 150)), e.elite ? 30 : 10);
            if (e.def.onDeath) e.def.onDeath(e);
            if (s.cancel) NS.Bullets.clearRadius(e.x, e.y, 45 + 30 * s.cancel, true);
            if (s.nova) {
                P.novaKills++;
                if (P.novaKills >= 25) {
                    P.novaKills = 0;
                    NS.FX.ring(P.x, P.y, '#ffe94d', 260, 0.6, 8);
                    NS.Audio.play('nova');
                    NS.Bullets.clearRadius(P.x, P.y, 260, true);
                    for (const o of list) if (!o.dead && o !== e && U.dist2(o.x, o.y, P.x, P.y) < 260 * 260) E.damage(o, P.bombDmg(0.4), false);
                }
            }
        },
        draw(ctx) { for (const e of list) if (!e.dead) (e.def.draw || drawEnemy)(ctx, e); },
        drawEnemy, poly, star, pts,
    });
})();
