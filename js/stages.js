/**
 * NEON SHOOTER — stage builder and difficulty curve.
 * 50 stages in 5 sectors. Every 5th stage ends with a mid-boss, every 10th
 * with a sector boss. New enemy types unlock as you go deeper.
 * Endless mode replays the 50 stages; each loop is only slightly harder,
 * and enemy health partly tracks your build so the game never runs away
 * from you or turns into a pushover.
 */
(function () {
    'use strict';
    const NS = window.NS, U = NS.U, W = NS.W;
    const sp = (t, x, y, m, o) => NS.Enemies.spawn(t, x, y, m, o);
    const at = (d, fn) => NS.Game.at(d, fn);

    const T = [
        { id: 'droneLine', min: 1, cost: 2, run(s) {
            const x = U.rand(60, W - 60), n = 6 + Math.min(4, Math.floor(s / 8));
            for (let i = 0; i < n; i++) at(i * 0.22, () => sp('drone', x, -20, { kind: 'line', vx: 0, vy: 150 + s }));
        } },
        { id: 'droneV', min: 1, cost: 2, run() {
            const cx = U.rand(120, W - 120);
            for (let i = 0; i < 7; i++) { const k = i - 3; at(Math.abs(k) * 0.18, () => sp('drone', cx + k * 28, -20, { kind: 'line', vx: 0, vy: 140 })); }
        } },
        { id: 'swoop', min: 1, cost: 2, run() {
            const left = U.chance(0.5);
            for (let i = 0; i < 6; i++) at(i * 0.25, () => sp('swooper', left ? -20 : W + 20, 70, { kind: 'arc', vx: left ? 200 : -200, vy: 30, curve: left ? 0.95 : -0.95 }));
        } },
        { id: 'turretPair', min: 2, cost: 3, run() {
            for (const k of [-1, 1]) sp('turret', W / 2 + k * 120, -30, { kind: 'dive', tx: W / 2 + k * U.rand(90, 160), ty: U.rand(100, 170), hold: 5, exit: 'up' });
        } },
        { id: 'popcorn', min: 2, cost: 3, run(s) {
            const n = 12 + Math.min(8, Math.floor(s / 5));
            for (let i = 0; i < n; i++) at(i * 0.14, () => sp('drone', U.rand(30, W - 30), -20, { kind: 'sine', vy: 170, amp: 30, freq: 3, ph: Math.random() * 6 }));
        } },
        { id: 'spinner', min: 3, cost: 3, run() {
            sp('spinner', U.rand(120, W - 120), -30, { kind: 'dive', ty: U.rand(120, 180), hold: 5.5, exit: 'up', sway: 40 }, { v: { dir: U.chance(0.5) ? 1 : -1 } });
        } },
        { id: 'sniperTrio', min: 6, cost: 3, run() {
            [100, 240, 380].forEach((x, i) => at(i * 0.3, () => sp('sniper', x, -20, { kind: 'dive', ty: U.rand(60, 110), hold: 5, exit: 'up' })));
        } },
        { id: 'swarm', min: 7, cost: 4, run() {
            for (let i = 0; i < 6; i++) {
                at(i * 0.25, () => sp('swooper', -20, 60, { kind: 'arc', vx: 210, vy: 30, curve: 0.95 }));
                at(i * 0.25, () => sp('swooper', W + 20, 60, { kind: 'arc', vx: -210, vy: 30, curve: -0.95 }));
            }
        } },
        { id: 'splitters', min: 8, cost: 3, run() {
            for (let i = 0; i < 4; i++) at(i * 0.6, () => sp('splitter', 0, -20, { kind: 'sine', x0: U.rand(100, W - 100), vy: 80, amp: 80, freq: 1.4 }));
        } },
        { id: 'bomber', min: 9, cost: 3, run() {
            sp('bomber', U.rand(80, W - 80), -30, { kind: 'line', vx: 0, vy: 50 });
        } },
        { id: 'dashers', min: 11, cost: 3, run(s) {
            const n = 4 + Math.min(4, Math.floor(s / 12));
            for (let i = 0; i < n; i++) at(i * 0.45, () => sp('dasher', U.rand(40, W - 40), -20));
        } },
        { id: 'frigate', min: 13, cost: 4, run() {
            const left = U.chance(0.5);
            sp('frigate', left ? -40 : W + 40, U.rand(70, 120), { kind: 'cross', vx: left ? 55 : -55 });
        } },
        { id: 'carrier', min: 16, cost: 5, run() {
            sp('carrier', W / 2, -40, { kind: 'dive', ty: 120, hold: 8, exit: 'up', sway: 80 });
        } },
        { id: 'mines', min: 18, cost: 3, run() {
            sp('minelayer', -20, 70, { kind: 'cross', vx: 90 });
            at(1.2, () => sp('minelayer', W + 20, 130, { kind: 'cross', vx: -90 }));
        } },
        { id: 'gauntlet', min: 20, cost: 5, run(s) {
            for (const k of [-1, 1]) sp('turret', W / 2 + k * 150, -30, { kind: 'dive', ty: 90, hold: 6, exit: 'up' });
            const x = U.rand(160, W - 160);
            for (let i = 0; i < 8; i++) at(1 + i * 0.2, () => sp('drone', x, -20, { kind: 'line', vx: 0, vy: 160 }));
        } },
        { id: 'warden', min: 22, cost: 5, run() {
            sp('warden', U.rand(140, W - 140), -30, { kind: 'dive', ty: 150, hold: 6.5, exit: 'up', sway: 50 });
        } },
        { id: 'wraiths', min: 26, cost: 4, run() {
            for (let i = 0; i < 3; i++) at(i * 0.5, () => sp('wraith', U.rand(60, W - 60), -20));
        } },
        { id: 'weavers', min: 28, cost: 4, run() {
            for (const k of [-1, 1]) sp('weaver', W / 2 + k * 130, -30, { kind: 'dive', ty: U.rand(90, 140), hold: 5, exit: 'up' });
        } },
        { id: 'orbiter', min: 31, cost: 4, run() {
            sp('orbiter', U.rand(120, W - 120), -30, { kind: 'dive', ty: 150, hold: 6, exit: 'up', sway: 60 });
        } },
        { id: 'dashStorm', min: 34, cost: 5, run() {
            for (let i = 0; i < 10; i++) at(i * 0.28, () => sp('dasher', U.rand(30, W - 30), -20));
            sp('spinner', W / 2, -30, { kind: 'dive', ty: 110, hold: 4, exit: 'up' });
        } },
        { id: 'armada', min: 38, cost: 7, run() {
            sp('frigate', -40, 80, { kind: 'cross', vx: 50 });
            at(2, () => sp('frigate', W + 40, 140, { kind: 'cross', vx: -50 }));
            at(1, () => sp('weaver', W / 2, -30, { kind: 'dive', ty: 200, hold: 5, exit: 'up' }));
        } },
    ];

    function pickTemplate(s) {
        const pool = T.filter((t) => t.min <= s);
        let tot = 0;
        const w = pool.map((t) => { const x = s - t.min < 6 ? 2.5 : 1; tot += x; return x; });
        let r = Math.random() * tot;
        for (let i = 0; i < pool.length; i++) { r -= w[i]; if (r <= 0) return pool[i]; }
        return pool[pool.length - 1];
    }

    NS.Stages = {
        T,
        sector(s) { return Math.min(4, Math.floor((s - 1) / 10)); },
        isMid(s) { return s % 10 === 5; },
        isBoss(s) { return s % 10 === 0; },
        build(s) {
            const sector = this.sector(s);
            let budget = 11 + s * 0.45;
            if (this.isMid(s)) budget *= 0.5;
            if (this.isBoss(s)) budget = 4;
            const waves = [];
            let t = 1.8;
            while (budget > 0) {
                const tpl = pickTemplate(s);
                waves.push({ t, tpl });
                budget -= tpl.cost;
                t += 2.2 + tpl.cost * 0.95 * (1 - s / 110);
            }
            return {
                waves,
                lastT: waves.length ? waves[waves.length - 1].t : 0,
                mid: this.isMid(s) ? 'mid' + sector : null,
                boss: this.isBoss(s) ? NS.Bosses.SECTOR_BOSS[sector] : null,
            };
        },
        // write the global difficulty knobs for a stage
        difficulty(s, loop, P, refPower) {
            // in endless loops the curve starts from the mid-game, not from scratch
            const d = loop > 0 ? 0.55 + 0.45 * (s - 1) / 49 : (s - 1) / 49;
            const G = NS.G;
            G.bsp = 0.9 + d * 0.32;
            G.dens = 0.8 + d * 0.7;
            G.rate = 0.9 + d * 0.4;
            G.hp = 1 + d * 49 * 0.13;
            G.elite = s > 40 ? (s - 40) * 0.025 : 0;
            if (loop > 0) {
                G.bsp *= Math.min(1.3, 1 + 0.04 * loop);
                G.dens *= Math.min(1.45, 1 + 0.06 * loop);
                G.rate *= Math.min(1.35, 1 + 0.045 * loop);
                G.elite = Math.min(0.55, 0.18 + 0.05 * loop);
                const ratio = Math.max(1, P.powerRating() / (refPower || 1));
                // stage-50 health at loop start, partly tracking how strong the build has grown
                G.hp = (1 + 49 * 0.13) * (0.8 + 0.2 * (s - 1) / 49) * Math.pow(ratio, 0.62) * Math.pow(1.07, loop);
            }
        },
    };
})();
