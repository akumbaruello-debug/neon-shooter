/**
 * NEON SHOOTER — projectiles.
 *   NS.Bullets : enemy bullets + pattern helpers (ring, spread, aimed...)
 *   NS.Lasers  : telegraphed beams (warning line, then a lethal beam)
 *   NS.Shots   : the player's own shots (pierce, homing, splash, chain...)
 * Enemy bullets are bright with white cores; player shots are dimmer so the
 * stuff that can kill you is always the most readable thing on screen.
 */
(function () {
    'use strict';
    const NS = window.NS, U = NS.U, TAU = NS.TAU;

    // ------------------------------------------------------------ sprites
    const RADIUS = { orb: 5, small: 3.2, big: 10, rice: 3, star: 4.5, mine: 7 };
    const VIS = { orb: 22, small: 15, big: 40, rice: 22, star: 20, mine: 30 };
    const sprites = {};
    function makeCanvas(w, h) {
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        return c;
    }
    function sprite(color, kind) {
        const key = color + kind;
        if (sprites[key]) return sprites[key];
        const hex = U.col(color), S = VIS[kind];
        const c = makeCanvas(S, S), g = c.getContext('2d');
        const m = S / 2;
        if (kind === 'rice') {
            g.translate(m, m);
            g.fillStyle = U.hexA(hex, 0.35);
            g.beginPath(); g.ellipse(0, 0, 10, 5, 0, 0, TAU); g.fill();
            g.fillStyle = hex;
            g.beginPath(); g.ellipse(0, 0, 8, 3.6, 0, 0, TAU); g.fill();
            g.fillStyle = '#fff';
            g.beginPath(); g.ellipse(0, 0, 5.5, 1.8, 0, 0, TAU); g.fill();
        } else if (kind === 'star') {
            g.translate(m, m);
            g.fillStyle = U.hexA(hex, 0.3);
            g.beginPath(); g.arc(0, 0, 9, 0, TAU); g.fill();
            g.fillStyle = hex;
            g.beginPath();
            for (let i = 0; i < 10; i++) {
                const a = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? 3 : 7.5;
                g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
            }
            g.closePath(); g.fill();
            g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, 2.2, 0, TAU); g.fill();
        } else if (kind === 'mine') {
            g.translate(m, m);
            g.strokeStyle = hex; g.lineWidth = 2.5;
            g.beginPath(); g.arc(0, 0, 10, 0, TAU); g.stroke();
            for (let i = 0; i < 4; i++) {
                const a = i * TAU / 4;
                g.beginPath(); g.moveTo(Math.cos(a) * 10, Math.sin(a) * 10); g.lineTo(Math.cos(a) * 14, Math.sin(a) * 14); g.stroke();
            }
            g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, 4, 0, TAU); g.fill();
        } else {
            const r = RADIUS[kind];
            const grd = g.createRadialGradient(m, m, 0, m, m, m);
            grd.addColorStop(0, '#ffffff');
            grd.addColorStop(r / m * 0.7, '#ffffff');
            grd.addColorStop(r / m * 1.05, hex);
            grd.addColorStop(r / m * 1.5, U.hexA(hex, 0.45));
            grd.addColorStop(1, U.hexA(hex, 0));
            g.fillStyle = grd;
            g.fillRect(0, 0, S, S);
        }
        sprites[key] = c;
        return c;
    }

    // ------------------------------------------------------------ enemy bullets
    const list = [];
    const MAX = 2400;
    const B = (NS.Bullets = {
        list, frozen: 0,
        fire(x, y, a, sp, o) {
            if (list.length >= MAX) return null;
            o = o || {};
            const k = o.kind || 'orb', G = NS.G;
            const b = {
                x, y, a, sp: sp * G.bsp, da: o.da || 0, acc: (o.acc || 0) * G.bsp,
                maxSp: (o.maxSp || 9999) * G.bsp, minSp: o.minSp != null ? o.minSp * G.bsp : 0,
                r: o.r || RADIUS[k], kind: k, color: o.color || 'pink', t: 0, grazed: false, dead: false,
                split: o.split || null, stopAt: o.stopAt || 0, reaim: o.reaim || null,
                bounce: o.bounce || 0, gy: o.gy || 0, vy: 0, spin: Math.random() * TAU, life: o.life || 0,
                dt0: o.daStop || 0,
            };
            list.push(b);
            return b;
        },
        n(count, fixed) { return fixed ? count : Math.max(1, Math.round(count * NS.G.dens)); },
        ring(x, y, n, sp, off, o) {
            n = B.n(n, o && o.fixed);
            for (let i = 0; i < n; i++) B.fire(x, y, (off || 0) + i * TAU / n, sp, o);
        },
        spread(x, y, a, n, arc, sp, o) {
            n = B.n(n, o && o.fixed);
            if (n === 1) { B.fire(x, y, a, sp, o); return; }
            for (let i = 0; i < n; i++) B.fire(x, y, a - arc / 2 + arc * i / (n - 1), sp, o);
        },
        aimed(x, y, n, arc, sp, o) {
            const p = NS.Player;
            B.spread(x, y, U.ang(x, y, p.x, p.y), n, arc, sp, o);
        },
        // a stack of bullets on the same line at increasing speeds
        line(x, y, a, n, sp0, sp1, o) {
            for (let i = 0; i < n; i++) B.fire(x, y, a, U.lerp(sp0, sp1, n > 1 ? i / (n - 1) : 0), o);
        },
        aimAt(x, y) { const p = NS.Player; return U.ang(x, y, p.x, p.y); },

        clearAll(toScore) {
            for (const b of list) {
                if (toScore) NS.Shards.spawn(b.x, b.y, 1, 10);
                if (Math.random() < 0.25) NS.FX.spark(b.x, b.y, b.color, 1, 60, 0.3, 2);
            }
            list.length = 0;
        },
        clearRadius(x, y, r, toScore) {
            const r2 = r * r;
            let n = 0;
            for (const b of list) {
                if (!b.dead && U.dist2(x, y, b.x, b.y) < r2) {
                    b.dead = true; n++;
                    if (toScore) NS.Shards.spawn(b.x, b.y, 1, 10);
                    NS.FX.spark(b.x, b.y, b.color, 1, 50, 0.3, 2);
                }
            }
            return n;
        },
        update(dt) {
            const p = NS.Player, W = NS.W, H = NS.H;
            const frozen = B.frozen > 0;
            if (frozen) B.frozen -= dt;
            const canHit = p.alive && p.invuln <= 0;
            const gr = p.grazeR;
            for (let i = 0; i < list.length; i++) {
                const b = list[i];
                if (b.dead) continue;
                if (!frozen) {
                    b.t += dt;
                    if (b.stopAt && b.t >= b.stopAt && !b.stopped) { b.stopped = true; b.sp = 0; b.acc = 0; }
                    if (b.reaim && b.t >= b.reaim.at && !b.reaimed) {
                        b.reaimed = true;
                        b.a = U.ang(b.x, b.y, p.x, p.y) + (b.reaim.off || 0);
                        b.sp = b.reaim.sp * NS.G.bsp; b.acc = (b.reaim.acc || 0) * NS.G.bsp; b.da = 0;
                        b.maxSp = 9999;
                        if (b.reaim.color) b.color = b.reaim.color;
                    }
                    if (b.split && b.t >= b.split.at) {
                        const s = b.split;
                        b.dead = true;
                        B.ring(b.x, b.y, s.n, s.sp, s.aim ? U.ang(b.x, b.y, p.x, p.y) : Math.random() * TAU,
                            { kind: s.kind || 'small', color: s.color || b.color, fixed: s.fixed, da: s.da });
                        continue;
                    }
                    if (b.life && b.t >= b.life) { b.dead = true; continue; }
                    b.sp += b.acc * dt;
                    if (b.sp > b.maxSp) b.sp = b.maxSp;
                    if (b.sp < b.minSp) b.sp = b.minSp;
                    if (b.dt0 && b.t > b.dt0) b.da = 0;
                    b.a += b.da * dt;
                    b.x += Math.cos(b.a) * b.sp * dt;
                    b.y += Math.sin(b.a) * b.sp * dt;
                    if (b.gy) { b.vy += b.gy * dt; b.y += b.vy * dt; }
                    if (b.bounce > 0 && (b.x < 0 || b.x > W)) { b.a = Math.PI - b.a; b.bounce--; b.x = U.clamp(b.x, 0, W); }
                    if (b.x < -40 || b.x > W + 40 || b.y < -60 || b.y > H + 40) { if (b.t > 0.5 || b.y > H) { b.dead = true; continue; } }
                }
                // collision + graze
                const dx = b.x - p.x, dy = b.y - p.y, d2 = dx * dx + dy * dy;
                const gR = b.r + gr;
                if (d2 < gR * gR) {
                    if (canHit) {
                        const hR = b.r + p.hr;
                        if (d2 < hR * hR) { b.dead = true; p.hit(); continue; }
                    }
                    if (!b.grazed && p.alive) { b.grazed = true; p.onGraze(b.x, b.y); }
                }
            }
            // compact
            let j = 0;
            for (let i = 0; i < list.length; i++) if (!list[i].dead) list[j++] = list[i];
            list.length = j;
        },
        draw(ctx, t) {
            ctx.save();
            for (const b of list) {
                const img = sprite(b.color, b.kind), S = VIS[b.kind];
                if (b.kind === 'rice' || b.kind === 'star') {
                    ctx.save();
                    ctx.translate(b.x, b.y);
                    ctx.rotate(b.kind === 'rice' ? b.a : b.spin + t * 4);
                    ctx.drawImage(img, -S / 2, -S / 2);
                    ctx.restore();
                } else if (b.kind === 'mine') {
                    const k = 1 + Math.sin(b.t * 12) * 0.12;
                    ctx.drawImage(img, b.x - S * k / 2, b.y - S * k / 2, S * k, S * k);
                } else {
                    ctx.drawImage(img, b.x - S / 2, b.y - S / 2);
                }
            }
            ctx.restore();
        },
    });

    // ------------------------------------------------------------ lasers
    const lasers = [];
    const L = (NS.Lasers = {
        list: lasers,
        // o: {x,y,a,len,w,warn,dur,owner,ox,oy,da,daWarn,color}
        fire(o) {
            const l = {
                x: o.x, y: o.y, a: o.a, len: o.len || 1100, w: o.w || 16, warn: (o.warn || 1) / Math.max(0.6, NS.G.rate),
                dur: o.dur || 0.8, t: 0, owner: o.owner || null, ox: o.ox || 0, oy: o.oy || 0,
                da: o.da || 0, daWarn: o.daWarn != null ? o.daWarn : 0, color: o.color || 'pink', dead: false, sfx: false, gT: 0,
            };
            lasers.push(l);
            return l;
        },
        clear() { lasers.length = 0; },
        update(dt) {
            const p = NS.Player;
            for (let i = lasers.length - 1; i >= 0; i--) {
                const l = lasers[i];
                if (!l) continue; // the list can be cleared mid-loop when the player dies
                l.t += dt;
                if (l.owner) {
                    if (l.owner.dead) { lasers.splice(i, 1); continue; }
                    l.x = l.owner.x + l.ox; l.y = l.owner.y + l.oy;
                }
                const active = l.t >= l.warn && l.t < l.warn + l.dur;
                l.a += (active ? l.da : l.daWarn) * dt;
                if (active && !l.sfx) { l.sfx = true; NS.Audio.play('laser'); NS.FX.shake(3, 0.15); }
                if (active && p.alive) {
                    const ex = l.x + Math.cos(l.a) * l.len, ey = l.y + Math.sin(l.a) * l.len;
                    const d2 = U.segDist2(p.x, p.y, l.x, l.y, ex, ey);
                    const hw = l.w * 0.38;
                    if (p.invuln <= 0 && d2 < (hw + p.hr) * (hw + p.hr)) { p.hit(); continue; }
                    else if (d2 < (hw + p.grazeR) * (hw + p.grazeR)) {
                        l.gT -= dt;
                        if (l.gT <= 0) { l.gT = 0.08; p.onGraze(p.x, p.y); }
                    }
                }
                if (l.t > l.warn + l.dur + 0.2) lasers.splice(i, 1);
            }
        },
        draw(ctx) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            for (const l of lasers) {
                const c = U.col(l.color);
                const ex = l.x + Math.cos(l.a) * l.len, ey = l.y + Math.sin(l.a) * l.len;
                if (l.t < l.warn) {
                    const k = l.t / l.warn;
                    ctx.globalAlpha = 0.25 + 0.35 * k * (0.6 + 0.4 * Math.sin(l.t * 40));
                    ctx.strokeStyle = c; ctx.lineWidth = 1 + k * 2;
                    ctx.setLineDash && ctx.setLineDash([10, 8]);
                    ctx.beginPath(); ctx.moveTo(l.x, l.y); ctx.lineTo(ex, ey); ctx.stroke();
                    ctx.setLineDash && ctx.setLineDash([]);
                } else {
                    const at = l.t - l.warn, end = l.dur;
                    let w = l.w * Math.min(1, at / 0.08);
                    if (at > end) w *= Math.max(0, 1 - (at - end) / 0.2);
                    ctx.globalAlpha = 0.35; ctx.strokeStyle = c; ctx.lineWidth = w * 1.8;
                    ctx.beginPath(); ctx.moveTo(l.x, l.y); ctx.lineTo(ex, ey); ctx.stroke();
                    ctx.globalAlpha = 0.9; ctx.lineWidth = w;
                    ctx.stroke();
                    ctx.globalAlpha = 1; ctx.strokeStyle = '#fff'; ctx.lineWidth = w * 0.4;
                    ctx.stroke();
                }
            }
            ctx.restore();
        },
    });

    // ------------------------------------------------------------ player shots
    const shots = [];
    const S = (NS.Shots = {
        list: shots,
        add(o) {
            if (shots.length > 700) return null;
            o.dead = false; o.hits = null; o.life = o.life || 2; o.t = 0;
            shots.push(o);
            return o;
        },
        clear() { shots.length = 0; },
        nearest(x, y, exclude, maxD) {
            let best = null, bd = (maxD || 9999) * (maxD || 9999);
            for (const e of NS.Enemies.list) {
                if (e.dead || e.untargetable || (exclude && exclude.indexOf(e.id) >= 0)) continue;
                if (e.y < -10) continue;
                const d = U.dist2(x, y, e.x, e.y);
                if (d < bd) { bd = d; best = e; }
            }
            return best;
        },
        update(dt) {
            const enemies = NS.Enemies.list;
            for (const s of shots) {
                s.t += dt;
                if (s.t > s.life) { s.dead = true; continue; }
                if (s.homing) {
                    if (!s.target || s.target.dead || s.t % 0.15 < dt) s.target = S.nearest(s.x, s.y, s.hits, 600);
                    if (s.target && s.t > (s.homeDelay || 0)) {
                        const sp = Math.hypot(s.vx, s.vy);
                        const cur = Math.atan2(s.vy, s.vx);
                        let want = U.ang(s.x, s.y, s.target.x, s.target.y);
                        let d = want - cur;
                        while (d > Math.PI) d -= TAU;
                        while (d < -Math.PI) d += TAU;
                        const na = cur + U.clamp(d, -s.homing * dt, s.homing * dt);
                        s.vx = Math.cos(na) * sp; s.vy = Math.sin(na) * sp;
                    }
                }
                s.x += s.vx * dt; s.y += s.vy * dt;
                if (s.x < -30 || s.x > NS.W + 30 || s.y < -40 || s.y > NS.H + 40) { s.dead = true; continue; }
                for (const e of enemies) {
                    if (e.dead || e.y < -e.r) continue;
                    const rr = e.r + s.r;
                    if (U.dist2(s.x, s.y, e.x, e.y) > rr * rr) continue;
                    if (s.hits && s.hits.indexOf(e.id) >= 0) continue;
                    S.hit(s, e);
                    if (s.dead) break;
                }
            }
            let j = 0;
            for (let i = 0; i < shots.length; i++) if (!shots[i].dead) shots[j++] = shots[i];
            shots.length = j;
        },
        hit(s, e) {
            const E = NS.Enemies;
            E.damage(e, s.dmg, s.crit);
            NS.FX.spark(s.x, s.y, s.c, s.crit ? 4 : 2, 140, 0.2, 2);
            if (s.explode) {
                const r2 = s.explode * s.explode;
                for (const o of E.list) if (o !== e && !o.dead && U.dist2(o.x, o.y, s.x, s.y) < r2) E.damage(o, s.dmg * 0.45, false);
                if (Math.random() < 0.35) NS.FX.ring(s.x, s.y, '#ff8a3d', s.explode, 0.2, 2);
            }
            if (s.chain && Math.random() < s.chain) {
                const o = S.nearest(e.x, e.y, [e.id], 170);
                if (o) { E.damage(o, s.dmg * 0.7, false); NS.FX.bolt(e.x, e.y, o.x, o.y, '#3df5ff'); NS.Audio.play('zap'); }
            }
            if (s.pierce > 0) {
                s.pierce--; (s.hits || (s.hits = [])).push(e.id);
            } else if (s.bounce > 0) {
                s.bounce--; (s.hits || (s.hits = [])).push(e.id);
                const o = S.nearest(s.x, s.y, s.hits, 400);
                if (!o) { s.dead = true; return; }
                const sp = Math.hypot(s.vx, s.vy), a = U.ang(s.x, s.y, o.x, o.y);
                s.vx = Math.cos(a) * sp; s.vy = Math.sin(a) * sp;
            } else s.dead = true;
        },
        draw(ctx) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            for (const s of shots) {
                ctx.globalAlpha = s.kind === 'flame' ? Math.max(0, 0.7 - s.t / s.life * 0.6) : 0.62;
                ctx.strokeStyle = s.c; ctx.fillStyle = s.c;
                if (s.kind === 'orb' || s.kind === 'flame') {
                    const r = s.kind === 'flame' ? s.r * (1 + s.t / s.life * 1.5) : s.r + 1;
                    ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, TAU); ctx.fill();
                } else {
                    const sp = Math.hypot(s.vx, s.vy) || 1, l = s.len || 14;
                    ctx.lineWidth = s.w || 3;
                    ctx.beginPath();
                    ctx.moveTo(s.x, s.y);
                    ctx.lineTo(s.x - s.vx / sp * l, s.y - s.vy / sp * l);
                    ctx.stroke();
                }
                if (s.crit) { ctx.globalAlpha = 0.9; ctx.fillStyle = '#fff'; ctx.fillRect(s.x - 1.5, s.y - 1.5, 3, 3); }
            }
            ctx.restore();
        },
    });
})();
