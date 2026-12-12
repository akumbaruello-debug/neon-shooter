/**
 * Balance probe: a simple dodging bot plays real runs (no god mode) and
 * reports where it dies. Not a pass/fail test, a tuning tool.
 * Run: node tests/balance.js [ship] [runs]
 */
'use strict';
const { boot } = require('./sim.test.js');

const DIRS = [];
for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) for (const f of [false, true]) DIRS.push([dx, dy, f]);

function danger(NS, x, y, look) {
    let d = 0;
    for (const b of NS.Bullets.list) {
        const bx = b.x + Math.cos(b.a) * b.sp * look, by = b.y + Math.sin(b.a) * b.sp * look;
        const dx = bx - x, dy = by - y;
        if (Math.abs(dx) > 60 || Math.abs(dy) > 60) continue;
        const r = Math.sqrt(dx * dx + dy * dy) - b.r - NS.Player.hr;
        d += r < 2 ? 1000 : 60 / (r * r);
    }
    for (const l of NS.Lasers.list) {
        if (l.t < l.warn - 0.5) continue;
        const ex = l.x + Math.cos(l.a) * l.len, ey = l.y + Math.sin(l.a) * l.len;
        const r = Math.sqrt(NS.U.segDist2(x, y, l.x, l.y, ex, ey)) - l.w * 0.5;
        d += r < 4 ? 800 : 30 / (r * r);
    }
    for (const e of NS.Enemies.list) {
        const r = Math.sqrt(NS.U.dist2(x, y, e.x, e.y)) - e.r;
        d += r < 10 ? 500 : 40 / (r * r);
    }
    return d;
}

function bot(NS) {
    const P = NS.Player, I = NS.Input, G = NS.Game;
    if (G.state === 'draft') { if (G.draftT > 0.5) I.press('n' + (1 + Math.floor(Math.random() * 3))); return; }
    if (G.state !== 'play' || !P.alive) return;
    const sp = P.ship.speed * P.stats.speed;
    let best = null, bs = Infinity;
    const target = NS.Shots.nearest(P.x, P.y, null, 2000);
    for (const [dx, dy, f] of DIRS) {
        const v = sp * (f ? 0.42 : 1), n = dx && dy ? 0.7071 : 1;
        let s = 0;
        for (const look of [0.05, 0.12, 0.22]) {
            const x = Math.max(10, Math.min(NS.W - 10, P.x + dx * v * n * look));
            const y = Math.max(16, Math.min(NS.H - 14, P.y + dy * v * n * look));
            s += danger(NS, x, y, look);
        }
        const nx = P.x + dx * v * 0.1, ny = P.y + dy * v * 0.1;
        s += Math.abs(ny - 590) * 0.004;
        if (target) s += Math.abs(nx - target.x) * 0.003;
        if (s < bs) { bs = s; best = [dx, dy, f]; }
    }
    for (const k of ['left', 'right', 'up', 'down', 'focus']) I.release(k);
    if (best[0] < 0) I.press('left'); if (best[0] > 0) I.press('right');
    if (best[1] < 0) I.press('up'); if (best[1] > 0) I.press('down');
    if (best[2]) I.press('focus');
    if (bs > 900 && P.bombs > 0 && P.invuln <= 0) I.press('bomb');
}

const ship = process.argv[2] || 'vanguard';
const runs = +(process.argv[3] || 3);
const results = [];
for (let r = 0; r < runs; r++) {
    const { NS } = boot();
    NS.Game.startRun(ship);
    const deaths = [];
    const oh = NS.Game.onPlayerDeath.bind(NS.Game);
    NS.Game.onPlayerDeath = function () { deaths.push((NS.Game.loop ? 'L' + (NS.Game.loop + 1) + '-' : '') + NS.Game.stage + (NS.Bosses.active ? 'b' : '')); oh(); };
    let f = 0;
    while (NS.Game.state !== 'over' && NS.Game.state !== 'victory' && f < 60 * 60 * 60) {
        if (f % (+process.env.LAG || 1) === 0) bot(NS);
        NS.Game.update(1 / 60);
        NS.Input.endFrame();
        f++;
    }
    results.push({ end: NS.Game.state, stage: NS.Game.stage, loop: NS.Game.loop, deaths, bombsLeft: NS.Player.bombs, time: NS.U.timeStr(NS.Game.time) });
    console.log(JSON.stringify(results[results.length - 1]));
}
