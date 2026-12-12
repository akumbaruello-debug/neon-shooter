/**
 * NEON SHOOTER — bosses and mid-bosses.
 * Each boss is a list of named phases ("spell cards"). Every phase has its
 * own health bar and time limit; beating a phase in time pays a bonus and
 * turns every bullet on screen into points.
 * Patterns are small reusable building blocks mixed per phase.
 */
(function () {
    'use strict';
    const NS = window.NS, U = NS.U, TAU = NS.TAU;
    const DOWN = Math.PI / 2;
    const B = () => NS.Bullets;

    function tick(v, key, dt, iv, first) {
        const k = '_' + key;
        if (v[k] == null) v[k] = first != null ? first : iv * 0.5;
        v[k] -= dt * NS.G.rate;
        if (v[k] <= 0) { v[k] += iv; return true; }
        return false;
    }
    function wander(e, v, dt, iv, yMin, yMax) {
        if (tick(v, 'wd', dt, iv || 3, 1.5)) {
            v.tx = U.rand(110, NS.W - 110);
            v.ty = U.rand(yMin || 90, yMax || 190);
        }
    }

    // ------------------------------------------------------------ pattern blocks
    const PAT = {
        spiral(e, dt, v, o) {
            if (!tick(v, 'sp' + (o.id || ''), dt, o.iv || 0.08)) return;
            v['sa' + (o.id || '')] = (v['sa' + (o.id || '')] || 0) + (o.step || 0.2) * (o.dir || 1);
            const arms = Math.max(1, Math.round((o.arms || 2) * Math.min(1.5, Math.max(0.75, NS.G.dens))));
            B().ring(e.x, e.y, arms, o.sp || 150, v['sa' + (o.id || '')], { kind: o.kind || 'small', color: o.color || 'cyan', fixed: true, da: o.da || 0, daStop: o.daStop || 0 });
        },
        fans(e, dt, v, o) {
            if (!tick(v, 'fan', dt, o.iv || 1.2)) return;
            const st = o.stack || 1;
            for (let s = 0; s < st; s++) B().aimed(e.x, e.y, o.n || 5, o.arc || 0.8, (o.sp || 180) * (1 + s * 0.16), { kind: o.kind || 'orb', color: o.color || 'pink' });
        },
        rings(e, dt, v, o) {
            if (!tick(v, 'ring', dt, o.iv || 1.5)) return;
            v.rn = (v.rn || 0) + 1;
            const n = o.n || 20;
            const off = (v.rn % 2) * Math.PI / n + (o.aim ? B().aimAt(e.x, e.y) : Math.random() * 0.3);
            B().ring(e.x, e.y, n, o.sp || 130, off, { kind: o.kind || 'orb', color: o.color || 'violet' });
            if (o.double) B().ring(e.x, e.y, n, (o.sp || 130) * 0.7, off + Math.PI / n, { kind: o.kind || 'orb', color: o.color2 || 'cyan' });
        },
        bloom(e, dt, v, o) {
            if (!tick(v, 'bl', dt, o.iv || 0.9)) return;
            v.bn = (v.bn || 0) + 1;
            const s = v.bn % 2 ? 1 : -1;
            B().ring(e.x, e.y, o.n || 24, o.sp || 130, Math.random() * TAU,
                { kind: 'rice', color: s > 0 ? (o.c1 || 'cyan') : (o.c2 || 'pink'), da: s * (o.curve || 0.6), daStop: o.stop || 2.2 });
        },
        splitOrbs(e, dt, v, o) {
            if (!tick(v, 'so', dt, o.iv || 1.2)) return;
            B().aimed(e.x, e.y, o.n || 5, o.arc || 1.6, o.sp || 150, {
                kind: 'big', color: o.color || 'red', acc: -90, minSp: 25,
                split: { at: o.at || 1.0, n: o.split || 10, sp: o.ssp || 120, kind: 'small', color: o.scolor || 'orange' },
            });
        },
        wall(e, dt, v, o) {
            if (!tick(v, 'wl', dt, o.iv || 1.4)) return;
            const gap = o.gap || 96;
            v.gx = v.gx == null ? NS.W / 2 : U.clamp(v.gx + U.rand(-110, 110), gap, NS.W - gap);
            for (let x = 8; x < NS.W; x += 22) {
                if (Math.abs(x - v.gx) < gap / 2) continue;
                B().fire(x, -4, DOWN, o.sp || 140, { kind: 'rice', color: o.color || 'orange' });
            }
        },
        sweep(e, dt, v, o) {
            if (!tick(v, 'sw', dt, o.iv || 4.5, o.first || 1)) return;
            const n = o.n || 3, dur = o.dur || 2.2, da = o.da || 0.3;
            v.sd = -(v.sd || 1);
            for (let i = 0; i < n; i++) {
                const a = DOWN + (i - (n - 1) / 2) * (o.spread || 0.55) - v.sd * da * dur / 2;
                NS.Lasers.fire({ owner: e, a, da: v.sd * da, w: o.w || 18, warn: o.warn || 1.2, dur, color: o.color || 'yellow' });
            }
        },
        side(e, dt, v, o) {
            if (!tick(v, 'sd', dt, o.iv || 1.6)) return;
            const left = Math.random() < 0.5;
            const y = U.clamp(NS.Player.y + U.rand(-50, 50), 140, NS.H - 20);
            NS.Lasers.fire({ x: left ? -10 : NS.W + 10, y, a: left ? 0 : Math.PI, len: NS.W + 40, w: o.w || 16, warn: o.warn || 1.1, dur: o.dur || 0.6, color: o.color || 'yellow' });
        },
        vortex(e, dt, v, o) {
            if (!tick(v, 'vx', dt, o.iv || 0.16)) return;
            v.va = (v.va || 0) + (o.step || 0.37);
            const arms = o.arms || 5, da = o.da || 0.55;
            B().ring(e.x, e.y, arms, o.sp || 120, v.va, { kind: 'small', color: o.color || 'violet', da, daStop: o.stop || 2.5 });
            B().ring(e.x, e.y, arms, o.sp || 120, -v.va, { kind: 'small', color: o.color2 || 'cyan', da: -da, daStop: o.stop || 2.5 });
        },
        prophecy(e, dt, v, o) {
            if (!tick(v, 'pr', dt, o.iv || 2.4)) return;
            const P = NS.Player, R = o.R || 210, n = B().n(o.n || 14);
            const off = Math.random() * TAU;
            for (let i = 0; i < n; i++) {
                const a = off + i * TAU / n;
                const x = P.x + Math.cos(a) * R, y = P.y + Math.sin(a) * R;
                if (x < 6 || x > NS.W - 6 || y < 6 || y > NS.H - 6) continue;
                B().fire(x, y, a + Math.PI, 0, { kind: 'orb', color: o.color || 'violet', reaim: { at: o.wait || 1.1, sp: o.sp || 165, color: 'white' } });
                NS.FX.spark(x, y, o.color || 'violet', 3, 80, 0.3, 2);
            }
        },
        collapse(e, dt, v, o) {
            if (!tick(v, 'co', dt, o.iv || 1.7)) return;
            B().ring(e.x, e.y, o.n || 28, o.sp || 260, Math.random() * TAU,
                { kind: 'orb', color: o.color || 'violet', acc: -(o.dec || 230), minSp: -(o.back || 140) });
        },
        rain(e, dt, v, o) {
            if (!tick(v, 'rn', dt, (o.iv || 0.12) / Math.max(0.7, NS.G.dens))) return;
            B().fire(U.rand(10, NS.W - 10), -5, DOWN + U.rand(-0.2, 0.2), o.sp || 110, { kind: 'small', color: o.color || 'blue', acc: 40, maxSp: 220 });
        },
        heads(e, dt, v, o) {
            if (!tick(v, 'hd', dt, o.iv || 0.45)) return;
            v.hi = ((v.hi || 0) + 1) % 3;
            const hx = e.x + [-62, 0, 62][v.hi], hy = e.y + [12, 34, 12][v.hi];
            B().aimed(hx, hy, o.n || 3, o.arc || 0.35, o.sp || 190, { kind: 'rice', color: ['red', 'orange', 'yellow'][v.hi] });
        },
        flower(e, dt, v, o) {
            if (!tick(v, 'fl', dt, o.iv || 0.38)) return;
            v.fa = (v.fa || 0) + (o.step || 0.13);
            const n = o.n || 8, sp = o.sp || 120;
            for (let k = 0; k < 3; k++) B().ring(e.x, e.y, n, sp * (1 + k * 0.16), v.fa + k * 0.09, { kind: k ? 'small' : 'orb', color: ['pink', 'white', 'cyan'][k] });
        },
        streams(e, dt, v, o) {
            if (!tick(v, 'st', dt, o.iv || 0.7)) return;
            const a = B().aimAt(e.x, e.y);
            for (const s of [-0.28, 0, 0.28]) B().line(e.x, e.y, a + s, o.n || 5, 200, 360, { kind: 'rice', color: o.color || 'violet' });
        },
        lattice(e, dt, v, o) {
            if (!tick(v, 'lt', dt, o.iv || 1.7)) return;
            B().ring(e.x, e.y, o.n || 22, o.sp || 190, Math.random() * TAU,
                { kind: 'small', color: o.color || 'yellow', stopAt: 0.65, reaim: { at: 1.25, sp: o.sp2 || 150, color: 'white' } });
        },
        stars(e, dt, v, o) {
            if (!tick(v, 'sr', dt, o.iv || 0.9)) return;
            B().aimed(e.x, e.y, o.n || 7, o.arc || 2.4, o.sp || 120, { kind: 'star', color: o.color || 'yellow', acc: 60, maxSp: 260 });
        },
        bounce(e, dt, v, o) {
            if (!tick(v, 'bo', dt, o.iv || 1.1)) return;
            B().spread(e.x, e.y, DOWN, o.n || 7, o.arc || 2.6, o.sp || 170, { kind: 'orb', color: o.color || 'green', bounce: 1 });
        },
    };
    function run(e, dt, v, list) { for (const p of list) PAT[p[0]](e, dt, v, p[1] || {}); }
    function phase(name, hp, time, pats, opts) {
        return Object.assign({ name, hp, time, update(e, dt, v) { run(e, dt, v, pats); } }, opts || {});
    }

    // ------------------------------------------------------------ roster
    const BOSSES = {
        // ---- mid-bosses (stages 5, 15, 25, 35, 45)
        mid0: { name: 'SENTINEL', color: 'cyan', r: 26, sides: 6, spikes: 6, score: 15000, mid: true, phases: [
            phase('Sentry Fans', 900, 32, [['fans', { n: 5, arc: 0.9, iv: 0.8 }], ['rings', { n: 16, iv: 2.2, color: 'cyan' }]]),
            phase('Helix Drill', 1000, 32, [['spiral', { arms: 2, step: 0.23, iv: 0.09 }], ['fans', { n: 3, arc: 0.4, iv: 1.4, color: 'pink' }]], { wander: 3 }),
        ] },
        mid1: { name: 'MAULER', color: 'red', r: 28, sides: 5, spikes: 10, score: 25000, mid: true, phases: [
            phase('Shrapnel', 1000, 32, [['splitOrbs', { n: 3, arc: 1.2, iv: 1.5 }]], { wander: 3 }),
            phase('Red Curtain', 1100, 32, [['wall', { iv: 1.6, sp: 130 }], ['fans', { n: 3, arc: 0.3, iv: 1.0, color: 'red', kind: 'rice' }]]),
        ] },
        mid2: { name: 'HAMMERHEAD', color: 'yellow', r: 30, sides: 4, spikes: 8, score: 35000, mid: true, phases: [
            phase('Pylon Sweep', 1100, 34, [['sweep', { n: 2, iv: 4.2, spread: 0.9 }], ['rings', { n: 18, iv: 1.8, color: 'yellow' }]]),
            phase('Rail Grid', 1200, 34, [['side', { iv: 1.4 }], ['fans', { n: 5, arc: 0.7, iv: 1.1, color: 'orange' }]], { wander: 3 }),
        ] },
        mid3: { name: 'SPECTER', color: 'violet', r: 28, sides: 3, spikes: 9, score: 45000, mid: true, phases: [
            phase('Whirlpool', 1200, 34, [['vortex', { arms: 4, iv: 0.2 }]]),
            phase('Omen', 1300, 34, [['prophecy', { n: 12, iv: 2.6 }], ['spiral', { arms: 2, iv: 0.12, color: 'violet' }]], { wander: 3 }),
        ] },
        mid4: { name: 'PALADIN', color: 'white', r: 30, sides: 8, spikes: 8, score: 60000, mid: true, phases: [
            phase('Halo', 1300, 34, [['flower', { n: 8, iv: 0.42 }]]),
            phase('Judgement', 1400, 34, [['lattice', { n: 20, iv: 1.8 }], ['sweep', { n: 2, iv: 5, spread: 1.0, color: 'pink' }]], { wander: 3.5 }),
        ] },

        // ---- sector bosses (stages 10, 20, 30, 40, 50)
        helix: { name: 'HELIX WARDEN', color: 'cyan', r: 36, sides: 6, spikes: 12, score: 100000, phases: [
            phase('Double Helix', 1500, 40, [['spiral', { arms: 2, step: 0.21, iv: 0.075, color: 'cyan' }], ['fans', { n: 5, arc: 0.7, iv: 1.5 }]], { wander: 3.5 }),
            phase('Bloom of Wires', 1600, 40, [['bloom', { n: 26, iv: 0.85 }]]),
            phase("Warden's Lattice", 1800, 45, [['lattice', { n: 24, iv: 1.6, color: 'cyan' }], ['spiral', { arms: 3, step: 0.17, iv: 0.12, color: 'pink', id: 'b' }]]),
        ] },
        hydra: { name: 'PRISM HYDRA', color: 'red', r: 38, sides: 5, spikes: 15, heads: true, score: 200000, phases: [
            phase('Three Heads', 1800, 40, [['heads', { n: 3, iv: 0.3 }], ['rings', { n: 14, iv: 2.4, color: 'red' }]], { wander: 3 }),
            phase('Prismatic Split', 1900, 40, [['splitOrbs', { n: 5, arc: 1.8, iv: 1.25 }], ['heads', { n: 1, iv: 0.5 }]]),
            phase('Hydra Rage', 2100, 45, [['wall', { iv: 1.35, sp: 150 }], ['heads', { n: 3, iv: 0.42 }]]),
        ] },
        choir: { name: 'IRON CHOIR', color: 'yellow', r: 38, sides: 4, spikes: 16, score: 300000, phases: [
            phase('Choir of Beams', 2000, 42, [['sweep', { n: 4, iv: 4.4, spread: 0.45 }], ['rings', { n: 18, iv: 1.6, color: 'yellow' }]]),
            phase('Crossfire', 2100, 42, [['side', { iv: 1.1 }], ['fans', { n: 5, arc: 0.9, iv: 0.9, color: 'orange', kind: 'rice' }]], { wander: 3 }),
            phase('Requiem', 2400, 48, [['spiral', { arms: 6, step: 0.09, iv: 0.14, sp: 120, color: 'yellow', kind: 'orb' }], ['sweep', { n: 2, iv: 5.5, spread: 1.4, da: 0.25, color: 'pink' }]]),
        ] },
        oracle: { name: 'VOID ORACLE', color: 'violet', r: 38, sides: 3, spikes: 9, score: 400000, phases: [
            phase('Event Horizon', 2200, 42, [['vortex', { arms: 5, iv: 0.17 }]]),
            phase('Prophecy', 2300, 42, [['prophecy', { n: 16, iv: 2.2 }], ['spiral', { arms: 2, iv: 0.1, color: 'violet', step: 0.25 }]], { wander: 3 }),
            phase('Collapse', 2400, 42, [['collapse', { n: 30, iv: 1.6 }], ['fans', { n: 3, arc: 0.3, iv: 1.2, color: 'cyan', kind: 'rice' }]]),
            phase("Oracle's Gaze", 2600, 48, [['streams', { iv: 0.65 }], ['rings', { n: 20, iv: 2, color: 'cyan', kind: 'small' }]], { wander: 1.6 }),
        ] },
        sovereign: { name: 'THE NEON SOVEREIGN', color: 'white', r: 44, sides: 8, spikes: 16, final: true, score: 1000000, phases: [
            phase('Coronation', 2600, 45, [['flower', { n: 8, iv: 0.44 }], ['fans', { n: 3, arc: 0.3, iv: 1.6 }]]),
            phase('Shattered Crown', 2700, 45, [['splitOrbs', { n: 6, arc: 2.2, iv: 1.3, color: 'pink', scolor: 'white' }], ['sweep', { n: 3, iv: 5, spread: 0.7, color: 'pink' }]], { wander: 3.5 }),
            phase('Neon Tide', 2800, 45, [['vortex', { arms: 4, iv: 0.2, color: 'pink', color2: 'white' }], ['wall', { iv: 2.0, sp: 120, color: 'white' }]]),
            phase('Fate Engine', 3000, 48, [['prophecy', { n: 14, iv: 2.6, color: 'pink' }], ['collapse', { n: 24, iv: 2.1, color: 'white' }]]),
            phase('LAST LIGHT', 0, 30, [['spiral', { arms: 3, step: 0.19, iv: 0.1, color: 'white' }], ['rain', { iv: 0.16 }], ['side', { iv: 2.2, color: 'pink' }], ['stars', { n: 5, iv: 1.6, color: 'pink' }]], { survival: true }),
        ] },
    };
    const SECTOR_BOSS = ['helix', 'hydra', 'choir', 'oracle', 'sovereign'];

    // ------------------------------------------------------------ drawing
    function drawBoss(ctx, e) {
        const d = e.bdef, c = e.flash > 0 ? '#ffffff' : U.col(d.color), t = e.t;
        ctx.save();
        ctx.translate(e.x, e.y);
        ctx.shadowColor = U.col(d.color); ctx.shadowBlur = 20;
        ctx.strokeStyle = c; ctx.lineWidth = 2.5;
        ctx.fillStyle = 'rgba(10,4,26,0.92)';
        const r = e.r;
        NS.Enemies.star(ctx, d.spikes, r * 1.25, r * 0.95, t * 0.6);
        ctx.fill(); ctx.stroke();
        NS.Enemies.poly(ctx, d.sides, r * 0.78, -t * 1.1);
        ctx.stroke();
        if (d.heads) {
            for (let i = 0; i < 3; i++) {
                const hx = [-62, 0, 62][i], hy = [12, 34, 12][i];
                ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(hx, hy); ctx.stroke();
                NS.Enemies.poly(ctx, 5, 12, t * 2 + i); ctx.fill(); ctx.stroke();
            }
        }
        if (d.final) {
            ctx.globalAlpha = 0.5;
            for (let i = 0; i < 2; i++) { NS.Enemies.poly(ctx, 3, r * (1.6 + i * 0.3), t * (i ? -0.8 : 0.5)); ctx.stroke(); }
            ctx.globalAlpha = 1;
        }
        const pulse = 0.25 + Math.sin(t * 6) * 0.04;
        ctx.fillStyle = c;
        ctx.beginPath(); ctx.arc(0, 0, r * pulse, 0, TAU); ctx.fill();
        if (e.invuln) {
            ctx.globalAlpha = 0.4 + 0.2 * Math.sin(t * 20);
            ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(0, 0, r * 1.5, 0, TAU); ctx.stroke();
        }
        ctx.restore();
    }

    // ------------------------------------------------------------ runner
    const Bosses = (NS.Bosses = {
        active: null, PAT, BOSSES, SECTOR_BOSS,
        spawn(id) {
            const d = BOSSES[id];
            const def = {
                id: 'boss', boss: true, hp: d.phases[0].hp || 1, r: d.r, score: d.score, color: d.color, big: true,
                fire(e, dt) { Bosses.tick(e, dt); },
                update(e, dt) { Bosses.move(e, dt); return true; },
                draw: drawBoss,
            };
            const e = NS.Enemies.spawn(def, NS.W / 2, -90, { kind: 'hover' });
            e.bdef = d; e.ph = 0; e.pt = 0; e.pause = 2.2; e.invuln = true; e.v = {}; e.entering = true;
            Bosses.setPhase(e, 0);
            Bosses.active = e;
            return e;
        },
        setPhase(e, i) {
            const ph = e.bdef.phases[i];
            e.ph = i; e.pt = 0; e.v = {};
            e.hp = e.maxHp = ph.survival ? 1 : ph.hp * NS.G.hp;
            NS.Game.onBossPhase(e, ph);
        },
        phase(e) { return e.bdef.phases[e.ph]; },
        move(e, dt) {
            if (e.entering) {
                e.y += (150 - e.y) * Math.min(1, dt * 1.6);
                if (Math.abs(e.y - 150) < 2) e.entering = false;
                return;
            }
            const v = e.v, ph = Bosses.phase(e);
            if (ph.wander && e.pause <= 0) wander(e, v, dt, ph.wander);
            const tx = v.tx != null ? v.tx : NS.W / 2, ty = v.ty != null ? v.ty : 150;
            e.x += (tx - e.x) * Math.min(1, dt * 1.4);
            e.y += (ty - e.y) * Math.min(1, dt * 1.4);
        },
        // called each frame while the boss is on screen
        tick(e, dt) {
            if (e.pause > 0) {
                e.pause -= dt; e.invuln = true;
                if (e.pause <= 0) e.invuln = !!Bosses.phase(e).survival;
                return;
            }
            const ph = Bosses.phase(e);
            e.pt += dt;
            ph.update(e, dt, e.v);
            if (ph.time && e.pt >= ph.time) Bosses.endPhase(e, !!ph.survival);
        },
        onDepleted(e) { if (!Bosses.phase(e).survival) Bosses.endPhase(e, true); },
        endPhase(e, won) {
            const ph = Bosses.phase(e);
            NS.Bullets.clearAll(true);
            NS.Lasers.clear();
            NS.Audio.play('phase');
            NS.FX.flash(U.col(e.bdef.color), 0.15);
            NS.FX.burst(e.x, e.y, U.col(e.bdef.color), true);
            NS.Game.onPhaseEnd(e, ph, won);
            if (e.ph + 1 < e.bdef.phases.length) {
                Bosses.setPhase(e, e.ph + 1);
                e.pause = 1.6; e.invuln = true;
            } else Bosses.defeat(e);
        },
        defeat(e) {
            e.dead = true;
            Bosses.active = null;
            for (let i = 0; i < 6; i++) NS.FX.burst(e.x + U.rand(-50, 50), e.y + U.rand(-40, 40), i % 2 ? '#ffffff' : U.col(e.bdef.color), true);
            NS.Shards.spawn(e.x, e.y, 40, 100);
            NS.Audio.play('boom'); NS.FX.shake(18, 1); NS.FX.flash('#ffffff', 0.4);
            NS.Game.onBossDefeated(e);
        },
        clear() { Bosses.active = null; },
    });
})();
