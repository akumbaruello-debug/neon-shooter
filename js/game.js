/**
 * NEON SHOOTER — game flow. Owns the state machine
 * (title → ship select → play ⇄ draft → victory/endless or game over),
 * the stage timeline, scoring, chains and slow-motion.
 */
(function () {
    'use strict';
    const NS = window.NS, U = NS.U;

    const Game = (NS.Game = {
        state: 'title', prevState: '', t: 0, sector: 0, draftT: 0,
        stage: 1, loop: 0, score: 0, time: 0, kills: 0, grazes: 0, deaths: 0, stageDeaths: 0,
        chain: 0, chainT: 0, mult: 1, maxChain: 0,
        spec: null, st: 0, waveIdx: 0, phase: 'waves', warnT: 0, clearT: 0, calm: false,
        timers: [], banner: null, sub: null,
        draftOpts: [], draftSel: 1, rerolls: 1, draftLuck: 0,
        shipSel: 0, slowT: 0, slowK: 1, hitstop: 0, refPower: 1, finalDown: false,
        best: null, newBest: false, menuSel: 0,

        init() {
            this.best = NS.Store.get('best', { score: 0, stage: 0, loop: 0, ship: '', cleared: false });
            this.state = 'title';
            NS.Audio.playMusic('title');
        },

        // ------------------------------------------------------------ run flow
        startRun(shipId) {
            NS.Player.reset(shipId);
            Object.assign(this, { stage: 1, loop: 0, score: 0, time: 0, kills: 0, grazes: 0, deaths: 0, chain: 0, chainT: 0, mult: 1, maxChain: 0, rerolls: 1, finalDown: false, newBest: false });
            this.state = 'play';
            this.beginStage();
        },
        beginStage() {
            const P = NS.Player, s = this.stage;
            NS.Stages.difficulty(s, this.loop, P, this.refPower);
            this.spec = NS.Stages.build(s);
            this.st = 0; this.waveIdx = 0; this.phase = 'waves'; this.timers = []; this.stageDeaths = 0;
            this.calm = false;
            NS.Bullets.clearAll(false); NS.Lasers.clear(); NS.Enemies.clear(); NS.Shots.clear(); NS.Bosses.clear();
            P.shield = Math.max(P.shield, P.stats.shieldMax); P.phoenixUsed = false;
            const sec = NS.Stages.sector(s);
            this.sector = sec;
            const head = this.loop ? 'LOOP ' + (this.loop + 1) + ' · STAGE ' + s : 'STAGE ' + s + ' / ' + NS.STAGES;
            this.showBanner(head, (s - 1) % 10 === 0 ? 'SECTOR ' + (sec + 1) + ' — ' + NS.SECTORS[sec].name : NS.SECTORS[sec].name, 2.2);
            NS.Audio.playMusic(NS.SECTORS[sec].music);
        },
        at(delay, fn) { this.timers.push({ t: delay, fn }); },
        showBanner(text, sub, dur, color) { this.banner = { text, sub, t: dur || 2, max: dur || 2, color }; },

        updateStage(dt) {
            this.st += dt;
            for (let i = this.timers.length - 1; i >= 0; i--) {
                const tm = this.timers[i];
                tm.t -= dt;
                if (tm.t <= 0) { this.timers.splice(i, 1); tm.fn(); }
            }
            const spec = this.spec;
            if (this.phase === 'waves') {
                while (this.waveIdx < spec.waves.length && this.st >= spec.waves[this.waveIdx].t) {
                    spec.waves[this.waveIdx].tpl.run(this.stage);
                    this.waveIdx++;
                }
                const done = this.waveIdx >= spec.waves.length && this.timers.length === 0;
                if (done && (NS.Enemies.count() === 0 || this.st > spec.lastT + 22)) {
                    if (spec.boss || spec.mid) {
                        this.phase = 'warn'; this.warnT = 3;
                        NS.Audio.play('warn');
                        const d = NS.Bosses.BOSSES[spec.boss || spec.mid];
                        this.showBanner('WARNING', d.name + ' APPROACHING', 3, '#ff4d5e');
                        NS.Audio.stopMusic();
                    } else this.stageClear();
                }
            } else if (this.phase === 'warn') {
                this.warnT -= dt;
                if (this.warnT <= 0) {
                    const id = spec.boss || spec.mid;
                    NS.Bosses.spawn(id);
                    this.phase = 'boss';
                    NS.Audio.playMusic(id === 'sovereign' ? 'final' : 'boss');
                }
            } else if (this.phase === 'boss') {
                if (!NS.Bosses.active && NS.Enemies.count() === 0) this.stageClear();
            } else if (this.phase === 'clear') {
                this.clearT -= dt;
                if (this.clearT <= 0) this.finishStage();
            }
        },
        stageClear() {
            this.phase = 'clear'; this.clearT = 2.4; this.calm = true;
            NS.Shards.collectAll();
            NS.Bullets.clearAll(true);
            NS.Lasers.clear();
            const bonus = 5000 * this.stage * (1 + this.loop) * (this.stageDeaths ? 1 : 2);
            this.score += bonus;
            NS.Audio.play('clear');
            this.showBanner('STAGE CLEAR', (this.stageDeaths ? '' : 'NO MISS! ') + '+' + U.fmt(bonus), 2.2, '#6bff8a');
            if (this.stage < NS.STAGES || this.loop > 0) NS.Audio.stopMusic();
        },
        finishStage() {
            if (this.stage === NS.STAGES && this.loop === 0) { this.victory(); return; }
            const luck = NS.Stages.isBoss(this.stage) ? 2 : NS.Stages.isMid(this.stage) ? 1 : 0;
            this.openDraft(luck);
        },
        openDraft(luck) {
            this.draftLuck = luck;
            this.draftOpts = NS.Upgrades.draft(NS.Player, 3, luck);
            this.draftSel = 1;
            this.draftT = 0;
            this.state = 'draft';
        },
        pickDraft(i) {
            const u = this.draftOpts[i];
            if (!u) return;
            NS.Upgrades.take(NS.Player, u);
            this.nextStage();
        },
        nextStage() {
            this.stage++;
            if (this.stage > NS.STAGES) {
                this.loop++; this.stage = 1;
                NS.Player.lives++;
                NS.Audio.play('extend');
            }
            this.state = 'play';
            this.beginStage();
        },
        victory() {
            this.state = 'victory';
            this.refPower = NS.Player.powerRating();
            this.best.cleared = true;
            this.saveBest();
            NS.Audio.playMusic('victory');
        },
        startEndless() {
            this.loop = 1; this.stage = 0;
            NS.Player.lives++;
            this.openDraft(2);
        },
        gameOver() {
            if (this.state === 'over') return;
            this.state = 'over';
            this.saveBest();
            NS.Audio.playMusic('title');
        },
        saveBest() {
            const b = this.best;
            const reach = this.loop * NS.STAGES + this.stage;
            const bestReach = (b.loop || 0) * NS.STAGES + (b.stage || 0);
            if (this.score > b.score) { b.score = Math.floor(this.score); b.ship = NS.Player.ship.name; this.newBest = true; }
            if (reach > bestReach) { b.stage = this.stage; b.loop = this.loop; }
            NS.Store.set('best', b);
        },

        // ------------------------------------------------------------ hooks
        addScore(n) { this.score += n * this.mult; },
        onKill(e) {
            this.kills++;
            this.chain++; this.chainT = 2.2;
            this.maxChain = Math.max(this.maxChain, this.chain);
            this.mult = 1 + Math.min(this.chain, 200) * 0.02;
            this.addScore(e.score);
            NS.Player.addMeter(0.012 * NS.Player.stats.meterMul);
            if (e.score >= 900) NS.FX.text(e.x, e.y - 10, U.fmt(e.score * this.mult), '#ffe94d', 13);
        },
        onGraze() {
            this.grazes++;
            this.addScore(40 * NS.Player.stats.grazeMul);
            this.chainT = Math.max(this.chainT, 1.2);
        },
        collectShard(v) {
            this.addScore(v);
            NS.Player.addMeter(0.0022 * NS.Player.stats.meterMul);
            NS.Audio.play('pickup');
        },
        onPlayerDeath() {
            this.chain = 0; this.mult = 1; this.deaths++; this.stageDeaths++;
            this.hitstop = 0.35;
        },
        onBossPhase(e, ph) {
            if (e.ph > 0 || ph.survival) this.sub = { text: ph.name, t: 2.5 };
            else this.sub = { text: ph.name, t: 4.5 };
        },
        onPhaseEnd(e, ph, won) {
            if (won) {
                const bonus = Math.floor(8000 * (1 + this.stage / 5) * (1 + this.loop) * Math.max(0.3, 1 - e.pt / (ph.time || 60)));
                this.score += bonus;
                NS.FX.text(e.x, e.y + 60, 'PHASE BONUS +' + U.fmt(bonus), '#ffe94d', 14);
            } else NS.FX.text(e.x, e.y + 60, 'TIME OUT', '#ff4d5e', 14);
        },
        onBossDefeated(e) {
            this.addScore(e.score * (1 + this.loop));
            this.slowmo(0.25, 1.4);
            if (!e.bdef.mid) {
                const P = NS.Player;
                if (P.lives < 9) { P.lives++; this.showBanner('EXTEND', '+1 LIFE · +1 REROLL', 2, '#ffe94d'); }
                this.rerolls++;
                NS.Audio.play('extend');
                if (e.bdef.final) this.finalDown = true;
            }
        },
        slowmo(k, t) { this.slowK = k; this.slowT = Math.max(this.slowT, t); },
        canFire() { return this.state === 'play' && this.phase !== 'clear'; },

        // ------------------------------------------------------------ update
        update(rdt) {
            const I = NS.Input;
            this.t += rdt;
            if (I.wasHit('mute')) NS.Audio.toggleMute();
            switch (this.state) {
                case 'title':
                    if (I.wasHit('confirm')) { this.state = 'select'; NS.Audio.play('select'); }
                    break;
                case 'select': {
                    const n = NS.Ships.list.length;
                    if (I.wasHit('left')) { this.shipSel = (this.shipSel + n - 1) % n; NS.Audio.play('move'); }
                    if (I.wasHit('right')) { this.shipSel = (this.shipSel + 1) % n; NS.Audio.play('move'); }
                    if (I.wasHit('up')) { this.shipSel = (this.shipSel + n - 3) % n; NS.Audio.play('move'); }
                    if (I.wasHit('down')) { this.shipSel = (this.shipSel + 3) % n; NS.Audio.play('move'); }
                    if (I.wasHit('confirm')) { NS.Audio.play('select'); this.startRun(NS.Ships.list[this.shipSel].id); }
                    if (I.wasHit('pause')) this.state = 'title';
                    break;
                }
                case 'play':
                    if (I.wasHit('pause')) { this.state = 'pause'; NS.Audio.play('select'); break; }
                    this.updatePlay(rdt);
                    break;
                case 'pause':
                    if (I.wasHit('pause') || I.wasHit('confirm')) this.state = 'play';
                    if (I.wasHit('quit')) { this.gameOver(); this.state = 'title'; }
                    break;
                case 'draft':
                    this.draftT += rdt;
                    this.updateWorld(rdt * 0.3, true);
                    if (this.draftT < 0.4) break; // avoid accidental picks
                    if (I.wasHit('left')) { this.draftSel = (this.draftSel + 2) % 3; NS.Audio.play('move'); }
                    if (I.wasHit('right')) { this.draftSel = (this.draftSel + 1) % 3; NS.Audio.play('move'); }
                    if (I.wasHit('n1')) this.pickDraft(0);
                    else if (I.wasHit('n2')) this.pickDraft(1);
                    else if (I.wasHit('n3')) this.pickDraft(2);
                    else if (I.wasHit('confirm')) this.pickDraft(this.draftSel);
                    else if (I.wasHit('reroll') && this.rerolls > 0) {
                        this.rerolls--; this.draftOpts = NS.Upgrades.draft(NS.Player, 3, this.draftLuck); NS.Audio.play('select');
                    }
                    break;
                case 'over':
                    this.updateWorld(rdt, true);
                    if (this.t > 0 && I.wasHit('confirm')) { this.state = 'select'; NS.Audio.play('select'); }
                    if (I.wasHit('quit') || I.wasHit('pause')) this.state = 'title';
                    break;
                case 'victory':
                    this.updateWorld(rdt, true);
                    if (I.wasHit('confirm')) { NS.Audio.play('select'); this.startEndless(); }
                    if (I.wasHit('quit') || I.wasHit('pause')) { this.state = 'title'; NS.Audio.playMusic('title'); }
                    break;
            }
            NS.BG.speed = this.state === 'play' ? 1 + this.sector * 0.15 : 0.5;
            NS.BG.update(rdt);
        },
        updatePlay(rdt) {
            if (this.hitstop > 0) { this.hitstop -= rdt; rdt *= 0.1; }
            if (this.slowT > 0) { this.slowT -= rdt; rdt *= this.slowK; }
            const dt = Math.min(rdt, 1 / 30);
            this.time += dt;
            if (this.chainT > 0) { this.chainT -= dt; if (this.chainT <= 0) { this.chain = 0; this.mult = 1; } }
            if (this.banner) { this.banner.t -= dt; if (this.banner.t <= 0) this.banner = null; }
            if (this.sub) { this.sub.t -= dt; if (this.sub.t <= 0) this.sub = null; }
            if (this.state !== 'play') return;
            this.updateStage(dt);
            if (this.state !== 'play') return;
            NS.Player.update(dt);
            this.updateWorld(dt, false);
        },
        // simulation step without player input (also used behind menus)
        updateWorld(dt, idle) {
            NS.Enemies.update(dt);
            NS.Bullets.update(dt);
            NS.Lasers.update(dt);
            NS.Shots.update(dt);
            NS.Shards.update(dt, NS.Player);
            NS.FX.update(dt);
            if (idle) NS.Input.hit.bomb = false;
        },
    });
})();
