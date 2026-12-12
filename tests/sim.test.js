/**
 * Headless simulation test for NEON SHOOTER.
 * Loads every game script into a node `vm` context with a stubbed
 * DOM/canvas, then plays whole runs at fixed timestep: all 50 stages,
 * the ending, endless loops, deaths, every ship and every bomb.
 * Run: node tests/sim.test.js
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const FILES = ['core', 'audio', 'fx', 'bullets', 'ships', 'player', 'enemies', 'bosses', 'upgrades', 'stages', 'game', 'ui'];

function stubCtx() {
    const grad = { addColorStop() {} };
    return new Proxy({}, {
        get(t, k) {
            if (k in t) return t[k];
            if (k === 'createRadialGradient' || k === 'createLinearGradient') return () => grad;
            if (k === 'measureText') return (s) => ({ width: String(s).length * 7 });
            if (k === 'canvas') return { width: 960, height: 720 };
            return () => {};
        },
        set(t, k, v) { t[k] = v; return true; },
    });
}

function boot() {
    const store = {};
    const ctxObj = {
        console, Math, JSON, Date, setInterval: () => 0, clearInterval() {},
        localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } },
        document: { createElement: () => ({ width: 0, height: 0, getContext: () => stubCtx() }) },
        addEventListener() {},
    };
    ctxObj.window = ctxObj;
    vm.createContext(ctxObj);
    for (const f of FILES) {
        const src = fs.readFileSync(path.join(ROOT, 'js', f + '.js'), 'utf8');
        vm.runInContext(src, ctxObj, { filename: f + '.js' });
    }
    const NS = ctxObj.NS;
    NS.Game.init();
    return { NS, ctx: stubCtx(), store };
}

let failures = 0;
function check(cond, msg) {
    if (cond) console.log('  ok   ' + msg);
    else { failures++; console.log('  FAIL ' + msg); }
}

function press(NS, a) { NS.Input.press(a); }
function step(NS, n, ctx, opts) {
    opts = opts || {};
    let maxB = 0;
    for (let i = 0; i < n; i++) {
        if (opts.auto) autopilot(NS, i);
        NS.Game.update(1 / 60);
        NS.Input.endFrame();
        if (ctx && i % 20 === 0) NS.UI.render(ctx);
        maxB = Math.max(maxB, NS.Bullets.list.length);
    }
    return maxB;
}
// crude autopilot: drift toward nearest enemy x, bomb sometimes, pick upgrades
function autopilot(NS, i) {
    const G = NS.Game, P = NS.Player, I = NS.Input;
    if (G.state === 'draft' && G.draftT > 0.5) { I.press(['n1', 'n2', 'n3'][i % 3]); return; }
    I.release('left'); I.release('right'); I.release('up');
    const e = NS.Shots.nearest(P.x, P.y, null, 2000);
    if (e) { if (e.x < P.x - 8) I.press('left'); else if (e.x > P.x + 8) I.press('right'); }
    if (P.y > 600) I.press('up');
    if (i % 900 === 0) I.press('bomb');
    if (i % 300 < 150) I.press('focus'); else I.release('focus');
}

if (require.main !== module) { module.exports = { boot, step, autopilot, press }; return; }

// ------------------------------------------------------------------ 1. boot + menus
console.log('\n[1] boot and menus');
{
    const { NS, ctx } = boot();
    check(NS.Game.state === 'title', 'starts on title');
    NS.UI.render(ctx);
    press(NS, 'confirm'); step(NS, 2, ctx);
    check(NS.Game.state === 'select', 'enter opens ship select');
    press(NS, 'right'); step(NS, 2, ctx);
    check(NS.Game.shipSel === 1, 'right arrow moves selection');
    press(NS, 'confirm'); step(NS, 2, ctx);
    check(NS.Game.state === 'play' && NS.Player.ship.id === 'lancer', 'enter starts a run with the chosen ship');
    press(NS, 'pause'); step(NS, 2, ctx);
    check(NS.Game.state === 'pause', 'esc pauses');
    press(NS, 'pause'); step(NS, 2, ctx);
    check(NS.Game.state === 'play', 'esc resumes');
}

// ------------------------------------------------------------------ 2. full run to the ending
console.log('\n[2] full 50-stage run (god mode) to the ending, then endless');
{
    const { NS, ctx, store } = boot();
    NS.Game.startRun('vanguard');
    const P = NS.Player;
    P.hit = function () {};               // god mode
    const seenBoss = new Set();
    let maxB = 0, frames = 0, lastStage = 1, stagesSeen = new Set([1]);
    const errs = [];
    while (NS.Game.state !== 'victory' && frames < 60 * 60 * 90) {
        if (NS.Game.state === 'play') P.stats.dmg = Math.max(P.stats.dmg, 12);
        try { maxB = Math.max(maxB, step(NS, 60, ctx, { auto: true })); } catch (e) { errs.push(e); break; }
        frames += 60;
        if (NS.Bosses.active) seenBoss.add(NS.Bosses.active.bdef.name);
        stagesSeen.add(NS.Game.stage);
        if (NS.Game.stage < lastStage && NS.Game.loop === 0) errs.push(new Error('stage went backwards'));
        lastStage = NS.Game.stage;
    }
    check(!errs.length, 'no exceptions during the run' + (errs.length ? ': ' + errs[0].stack : ''));
    check(NS.Game.state === 'victory', 'reached the ending (stage ' + NS.Game.stage + ', state ' + NS.Game.state + ')');
    check(stagesSeen.size === 50, 'visited all 50 stages (' + stagesSeen.size + ')');
    check(seenBoss.size === 10, 'met all 10 bosses: ' + [...seenBoss].join(', '));
    check(maxB < 2400, 'bullet count stayed bounded (max ' + maxB + ')');
    check(Object.keys(P.upgrades).length > 5, 'drafted upgrades (' + Object.values(P.upgrades).reduce((a, b) => a + b, 0) + ' picks)');
    check(JSON.parse(store.ns_best).cleared === true, 'clear is saved');
    console.log('       run time ' + NS.U.timeStr(NS.Game.time) + ', score ' + NS.U.fmt(NS.Game.score));

    // endless
    const hpByLoop = [];
    press(NS, 'confirm'); step(NS, 2, ctx);
    check(NS.Game.state === 'draft' && NS.Game.loop === 1, 'enter starts endless with a draft');
    let guard = 0;
    while (NS.Game.loop < 4 && guard++ < 60 * 60 * 90 / 60) {
        if (NS.Game.state === 'play') P.stats.dmg = Math.max(P.stats.dmg, 12);
        if (NS.Game.stage === 25 && NS.Game.state === 'play') hpByLoop[NS.Game.loop] = NS.G.hp;
        try { step(NS, 60, ctx, { auto: true }); } catch (e) { errs.push(e); break; }
    }
    check(!errs.length, 'no exceptions in endless' + (errs.length ? ': ' + errs[0].stack : ''));
    check(NS.Game.loop >= 4, 'played through 3 endless loops (now loop ' + (NS.Game.loop + 1) + ')');
    check(NS.Game.state !== 'victory', 'endless never shows the ending again');
    const r = hpByLoop.slice(1);
    console.log('       stage-25 enemy hp mult by loop: ' + r.map((x) => x.toFixed(2)).join(' → '));
}

// ------------------------------------------------------------------ 3. dying ends the run
console.log('\n[3] game over');
{
    const { NS, ctx } = boot();
    NS.Game.startRun('wasp');
    let f = 0;
    while ((NS.Game.state === 'play' || NS.Game.state === 'draft') && f < 60 * 60 * 30) {
        if (NS.Game.state === 'draft' && NS.Game.draftT > 0.5) press(NS, 'n1');
        step(NS, 30, ctx); f += 30;
    }
    check(NS.Game.state === 'over', 'standing still eventually loses all lives (stage ' + NS.Game.stage + ')');
    check(NS.Game.deaths === 3, 'three deaths with three lives');
    press(NS, 'confirm'); step(NS, 2, ctx);
    check(NS.Game.state === 'select', 'enter goes back to ship select');
}

// ------------------------------------------------------------------ 4. every ship + bomb
console.log('\n[4] every ship fires and bombs');
{
    const { NS, ctx } = boot();
    for (const s of NS.Ships.list) {
        NS.Game.startRun(s.id);
        NS.Game.stage = 12; NS.Game.beginStage();
        const P = NS.Player;
        P.hit = function () {};
        let err = null;
        try {
            step(NS, 240, ctx, { auto: true });
            P.bombT = 0; const b0 = P.bombs; press(NS, 'bomb'); step(NS, 2, ctx);
            const used = P.bombs === b0 - 1;
            step(NS, 900, ctx, { auto: true });
            check(used && NS.Game.kills > 0, s.name + ' kills things and its bomb works (' + NS.Game.kills + ' kills)');
        } catch (e) { err = e; }
        if (err) check(false, s.name + ' crashed: ' + err.stack);
    }
}

// ------------------------------------------------------------------ 5. every upgrade applies
console.log('\n[5] every upgrade can be taken to max');
{
    const { NS, ctx } = boot();
    NS.Game.startRun('vanguard');
    const P = NS.Player;
    let err = null;
    try {
        for (const u of NS.Upgrades.LIST) for (let i = 0; i < Math.min(u.max, 5); i++) NS.Upgrades.take(P, u);
        P.hit = function () {};
        NS.Game.stage = 45; NS.Game.beginStage();
        step(NS, 1200, ctx, { auto: true });
    } catch (e) { err = e; }
    check(!err, 'fully stacked build runs a late stage' + (err ? ': ' + err.stack : ''));
    check(NS.Upgrades.draft(P, 3, 0).length === 3, 'draft still offers 3 cards when the pool runs dry');
}

console.log(failures ? '\n' + failures + ' FAILED' : '\nALL PASSED');
process.exit(failures ? 1 : 0);
