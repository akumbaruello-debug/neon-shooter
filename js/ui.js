/**
 * NEON SHOOTER — rendering of the playfield, side panels and every menu.
 * Everything is drawn on one canvas: 240px panel | 480px playfield | 240px panel.
 */
(function () {
    'use strict';
    const NS = window.NS, U = NS.U, TAU = NS.TAU;
    const F = NS.FONT;

    function txt(ctx, s, x, y, size, color, align, glow, weight) {
        ctx.font = (weight || 'bold') + ' ' + size + 'px ' + F;
        ctx.textAlign = align || 'left';
        ctx.textBaseline = 'alphabetic';
        if (glow) { ctx.shadowColor = color; ctx.shadowBlur = glow; }
        ctx.fillStyle = color;
        ctx.fillText(s, x, y);
        if (glow) ctx.shadowBlur = 0;
    }
    function wrap(ctx, s, x, y, maxW, lh, size, color, align) {
        ctx.font = size + 'px ' + F;
        const words = s.split(' ');
        let line = '', yy = y;
        for (const w of words) {
            const test = line ? line + ' ' + w : w;
            if (ctx.measureText(test).width > maxW && line) { txt(ctx, line, x, yy, size, color, align, 0, 'normal'); line = w; yy += lh; }
            else line = test;
        }
        if (line) txt(ctx, line, x, yy, size, color, align, 0, 'normal');
        return yy + lh;
    }
    function box(ctx, x, y, w, h, color, fill, lw) {
        ctx.fillStyle = fill || 'rgba(10,6,30,0.85)';
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = color; ctx.lineWidth = lw || 1.5;
        ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    }
    function bar(ctx, x, y, w, h, k, color, bg) {
        ctx.fillStyle = bg || 'rgba(255,255,255,0.1)'; ctx.fillRect(x, y, w, h);
        ctx.fillStyle = color; ctx.fillRect(x, y, w * U.clamp(k, 0, 1), h);
    }
    function heart(ctx, x, y, s, c) {
        ctx.fillStyle = c;
        ctx.beginPath();
        ctx.moveTo(x, y + s * 0.3);
        ctx.bezierCurveTo(x, y, x - s * 0.5, y, x - s * 0.5, y + s * 0.3);
        ctx.bezierCurveTo(x - s * 0.5, y + s * 0.6, x, y + s * 0.8, x, y + s);
        ctx.bezierCurveTo(x, y + s * 0.8, x + s * 0.5, y + s * 0.6, x + s * 0.5, y + s * 0.3);
        ctx.bezierCurveTo(x + s * 0.5, y, x, y, x, y + s * 0.3);
        ctx.fill();
    }
    function diamond(ctx, x, y, s, c) {
        ctx.fillStyle = c;
        ctx.beginPath(); ctx.moveTo(x, y - s); ctx.lineTo(x + s * 0.7, y); ctx.lineTo(x, y + s); ctx.lineTo(x - s * 0.7, y); ctx.closePath(); ctx.fill();
    }

    // ------------------------------------------------------------ playfield
    function drawField(ctx, G) {
        const P = NS.Player, t = G.t;
        let sx = 0, sy = 0;
        if (NS.FX.shakeT > 0) { sx = U.rand(-1, 1) * NS.FX.shakeI; sy = U.rand(-1, 1) * NS.FX.shakeI; }
        ctx.save();
        ctx.translate(NS.PFX, 0);
        ctx.beginPath(); ctx.rect(0, 0, NS.W, NS.H); ctx.clip();
        ctx.translate(sx, sy);
        NS.BG.draw(ctx, G.sector, t);
        NS.Shards.draw(ctx, t);
        NS.Shots.draw(ctx);
        NS.Enemies.draw(ctx);
        NS.Lasers.draw(ctx);
        P.drawBomb(ctx);
        P.draw(ctx);
        NS.Bullets.draw(ctx, t);
        NS.FX.draw(ctx);
        ctx.translate(-sx, -sy);
        if (NS.FX.flashT > 0) {
            ctx.globalAlpha = Math.min(0.5, NS.FX.flashT * 2);
            ctx.fillStyle = NS.FX.flashC; ctx.fillRect(0, 0, NS.W, NS.H);
            ctx.globalAlpha = 1;
        }
        drawBossBar(ctx, G);
        drawBanner(ctx, G);
        if (G.state === 'play' && G.phase === 'warn') {
            ctx.globalAlpha = 0.12 + 0.1 * Math.sin(t * 12);
            ctx.fillStyle = '#ff4d5e'; ctx.fillRect(0, 0, NS.W, NS.H);
            ctx.globalAlpha = 1;
        }
        // focus hint for brand-new players
        if (G.stage === 1 && G.loop === 0 && G.st < 9 && G.state === 'play') {
            ctx.globalAlpha = Math.min(1, (9 - G.st) / 2) * 0.85;
            txt(ctx, 'ARROWS/WASD move · SHIFT focus · X bomb', NS.W / 2, NS.H - 18, 12, '#ffffff', 'center');
            ctx.globalAlpha = 1;
        }
        ctx.restore();
        // playfield frame
        ctx.strokeStyle = U.hexA(NS.SECTORS[G.sector].a, 0.6); ctx.lineWidth = 2;
        ctx.strokeRect(NS.PFX - 1, 0, NS.W + 2, NS.H);
    }

    function drawBossBar(ctx, G) {
        const e = NS.Bosses.active;
        if (!e || e.entering) return;
        const d = e.bdef, ph = d.phases[e.ph], c = U.col(d.color);
        ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(0, 0, NS.W, 40);
        txt(ctx, d.name, 10, 15, 12, c, 'left', 8);
        // remaining phases as pips
        for (let i = 0; i < d.phases.length; i++) {
            ctx.fillStyle = i < e.ph ? 'rgba(255,255,255,0.15)' : i === e.ph ? c : U.hexA(c, 0.5);
            ctx.beginPath(); ctx.arc(NS.W - 70 - (d.phases.length - 1 - i) * 12, 11, 4, 0, TAU); ctx.fill();
        }
        const left = Math.max(0, (ph.time || 0) - e.pt);
        txt(ctx, left.toFixed(1), NS.W - 10, 15, 12, left < 6 ? '#ff4d5e' : '#ffffff', 'right');
        if (ph.survival) {
            bar(ctx, 10, 22, NS.W - 20, 7, left / ph.time, '#ffffff');
            txt(ctx, 'SURVIVE!', NS.W / 2, 37, 10, '#ffe94d', 'center');
        } else bar(ctx, 10, 22, NS.W - 20, 7, e.hp / e.maxHp, c);
        if (G.sub) {
            const k = Math.min(1, (4.5 - G.sub.t) * 4, G.sub.t * 2);
            ctx.globalAlpha = Math.max(0, k);
            ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(NS.W - 250, 46, 250, 22);
            txt(ctx, '「 ' + G.sub.text + ' 」', NS.W - 10, 62, 13, '#ffffff', 'right', 10);
            ctx.globalAlpha = 1;
        }
    }

    function drawBanner(ctx, G) {
        const b = G.banner;
        if (!b) return;
        const k = Math.min(1, (b.max - b.t) * 4, b.t * 3);
        ctx.save();
        ctx.globalAlpha = Math.max(0, k);
        const y = NS.H * 0.38;
        ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(0, y - 44, NS.W, 74);
        const c = b.color || NS.SECTORS[G.sector].a;
        txt(ctx, b.text, NS.W / 2 + (1 - k) * 40, y, 30, c, 'center', 18);
        if (b.sub) txt(ctx, b.sub, NS.W / 2 - (1 - k) * 40, y + 22, 12, '#ffffff', 'center');
        ctx.restore();
    }

    // ------------------------------------------------------------ side panels
    function drawPanels(ctx, G) {
        const P = NS.Player, sec = NS.SECTORS[G.sector], s = P.stats;
        // left
        ctx.fillStyle = '#07041a'; ctx.fillRect(0, 0, NS.PFX, NS.CH); ctx.fillRect(NS.PFX + NS.W, 0, NS.CW - NS.PFX - NS.W, NS.CH);
        let y = 34;
        txt(ctx, 'NEON', 20, y, 22, '#3df5ff', 'left', 12);
        txt(ctx, 'SHOOTER', 92, y, 22, '#ff3df0', 'left', 12);
        y += 36;
        txt(ctx, P.ship.name, 20, y, 14, P.ship.color, 'left', 8); y += 28;
        txt(ctx, 'LIVES', 20, y, 11, '#8a86b8'); y += 8;
        for (let i = 0; i < Math.min(P.lives, 9); i++) heart(ctx, 30 + i * 22, y, 14, '#ff4d5e');
        y += 30;
        txt(ctx, 'BOMBS', 20, y, 11, '#8a86b8'); y += 14;
        for (let i = 0; i < s.bombMax; i++) diamond(ctx, 30 + i * 20, y, 7, i < P.bombs ? '#ffe94d' : 'rgba(255,233,77,0.15)');
        y += 18;
        bar(ctx, 20, y, 200, 5, P.meter, '#ffe94d'); y += 22;
        if (s.shieldMax) {
            txt(ctx, 'SHIELD', 20, y, 11, '#8a86b8'); y += 12;
            for (let i = 0; i < s.shieldMax; i++) { ctx.strokeStyle = '#6bff8a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(30 + i * 20, y, 6, 0, TAU); ctx.stroke(); if (i < P.shield) { ctx.fillStyle = '#6bff8a'; ctx.fill(); } }
            y += 22;
        }
        txt(ctx, 'BUILD', 20, y, 11, '#8a86b8'); y += 6;
        const owned = NS.Upgrades.owned(P);
        if (!owned.length) { txt(ctx, 'clear a stage to', 20, y + 16, 11, '#5a567e', 'left', 0, 'normal'); txt(ctx, 'draft upgrades', 20, y + 30, 11, '#5a567e', 'left', 0, 'normal'); }
        owned.forEach((o, i) => {
            const col = i % 2, row = Math.floor(i / 2);
            const x = 20 + col * 104, yy = y + 8 + row * 24;
            if (yy > NS.CH - 20) return;
            const rc = NS.Upgrades.RARITY[o.u.rarity].color;
            ctx.strokeStyle = U.hexA(rc, 0.7); ctx.lineWidth = 1; ctx.strokeRect(x, yy, 98, 19);
            txt(ctx, o.u.icon, x + 4, yy + 14, 10, rc);
            txt(ctx, o.u.name.length > 9 ? o.u.name.slice(0, 8) + '.' : o.u.name, x + 36, yy + 14, 9, '#d8d4ff', 'left', 0, 'normal');
            if (o.lv > 1) txt(ctx, '' + o.lv, x + 94, yy + 14, 10, '#ffffff', 'right');
        });

        // right
        const rx = NS.PFX + NS.W + 20;
        y = 34;
        txt(ctx, 'SCORE', rx, y, 11, '#8a86b8'); y += 24;
        txt(ctx, U.fmt(G.score), rx, y, 20, '#ffffff', 'left', 8); y += 22;
        txt(ctx, 'HI ' + U.fmt(Math.max(G.best.score, G.score)), rx, y, 11, '#8a86b8'); y += 34;
        txt(ctx, G.loop ? 'LOOP ' + (G.loop + 1) : 'STAGE', rx, y, 11, '#8a86b8'); y += 24;
        txt(ctx, G.stage + ' / ' + NS.STAGES, rx, y, 20, sec.a, 'left', 10); y += 16;
        // run progress with boss markers
        const pw = 200;
        bar(ctx, rx, y, pw, 4, G.stage / NS.STAGES, sec.a);
        for (let i = 1; i <= 5; i++) {
            const x = rx + pw * (i * 10) / NS.STAGES;
            diamond(ctx, x - 2, y + 2, 5, G.stage >= i * 10 ? '#ffffff' : '#ff4d5e');
        }
        y += 22;
        txt(ctx, sec.name, rx, y, 11, sec.b); y += 36;
        txt(ctx, 'CHAIN', rx, y, 11, '#8a86b8'); y += 24;
        txt(ctx, 'x' + G.mult.toFixed(2), rx, y, 20, G.mult > 3 ? '#ff3df0' : G.mult > 1.5 ? '#ffe94d' : '#ffffff', 'left', 8);
        txt(ctx, G.chain + ' hits', rx + 110, y, 11, '#8a86b8'); y += 10;
        bar(ctx, rx, y, pw, 3, G.chainT / 2.2, '#ff3df0'); y += 30;
        const rows = [['GRAZE', U.fmt(G.grazes)], ['KILLS', U.fmt(G.kills)], ['TIME', U.timeStr(G.time)]];
        for (const r of rows) { txt(ctx, r[0], rx, y, 11, '#8a86b8'); txt(ctx, r[1], rx + 200, y, 13, '#ffffff', 'right'); y += 22; }
        y = NS.CH - 112;
        const help = [['MOVE', 'Arrows / WASD'], ['FOCUS', 'Shift'], ['BOMB', 'X / K'], ['PAUSE', 'Esc / P'], ['MUTE', 'M' + (NS.Audio.muted ? ' (off)' : '')]];
        for (const h of help) { txt(ctx, h[0], rx, y, 10, '#5a567e'); txt(ctx, h[1], rx + 200, y, 10, '#8a86b8', 'right', 0, 'normal'); y += 18; }
    }

    // ------------------------------------------------------------ menus
    function dim(ctx, a) { ctx.fillStyle = 'rgba(3,1,12,' + a + ')'; ctx.fillRect(0, 0, NS.CW, NS.CH); }
    function fullBG(ctx, G) {
        ctx.save(); ctx.scale(NS.CW / NS.W, 1); NS.BG.draw(ctx, Math.floor(G.t / 8) % 5, G.t); ctx.restore();
    }
    function logo(ctx, x, y, size, t) {
        const off = Math.sin(t * 2) * 2 + (Math.random() < 0.03 ? U.rand(-6, 6) : 0);
        ctx.globalCompositeOperation = 'lighter';
        txt(ctx, 'NEON SHOOTER', x - off, y, size, 'rgba(61,245,255,0.8)', 'center', 20);
        txt(ctx, 'NEON SHOOTER', x + off, y, size, 'rgba(255,61,240,0.8)', 'center', 20);
        ctx.globalCompositeOperation = 'source-over';
        txt(ctx, 'NEON SHOOTER', x, y, size, '#ffffff', 'center');
    }

    function drawTitle(ctx, G) {
        fullBG(ctx, G); dim(ctx, 0.45);
        const cx = NS.CW / 2;
        logo(ctx, cx, 220, 72, G.t);
        txt(ctx, '50 STAGES · 6 SHIPS · 10 BOSSES · ONE RUN', cx, 262, 14, '#ffe94d', 'center', 8);
        if (Math.floor(G.t * 2) % 2 === 0) txt(ctx, 'PRESS ENTER', cx, 370, 22, '#ffffff', 'center', 14);
        const b = G.best;
        if (b.score) txt(ctx, 'BEST  ' + U.fmt(b.score) + '  ·  ' + (b.loop ? 'LOOP ' + (b.loop + 1) + ' ' : '') + 'STAGE ' + b.stage + (b.ship ? '  ·  ' + b.ship : ''), cx, 420, 13, '#8a86b8', 'center');
        if (b.cleared) txt(ctx, '★ GAME CLEARED — ENDLESS MODE UNLOCKED ★', cx, 444, 13, '#ffe94d', 'center', 8);
        box(ctx, cx - 250, 490, 500, 150, 'rgba(61,245,255,0.4)', 'rgba(5,3,20,0.7)');
        const lines = [
            ['ARROWS / WASD', 'move (always firing)'],
            ['SHIFT', 'focus: slow, precise, shows hitbox'],
            ['X / K', 'bomb: clears bullets, saves your life'],
            ['GRAZE', 'skim bullets for points and bombs'],
            ['ESC', 'pause      M  mute'],
        ];
        lines.forEach((l, i) => { txt(ctx, l[0], cx - 225, 522 + i * 24, 13, '#3df5ff'); txt(ctx, l[1], cx - 60, 522 + i * 24, 13, '#d8d4ff', 'left', 0, 'normal'); });
    }

    function drawSelect(ctx, G) {
        fullBG(ctx, G); dim(ctx, 0.6);
        txt(ctx, 'CHOOSE YOUR SHIP', NS.CW / 2, 70, 30, '#ffffff', 'center', 14);
        txt(ctx, 'One run. 50 stages. Draft an upgrade after every stage.', NS.CW / 2, 100, 13, '#8a86b8', 'center', 0, 'normal');
        const ships = NS.Ships.list;
        ships.forEach((s, i) => {
            const col = i % 3, row = Math.floor(i / 3);
            const x = 50 + col * 200, y = 140 + row * 200, sel = i === G.shipSel;
            box(ctx, x, y, 180, 180, sel ? s.color : 'rgba(255,255,255,0.15)', sel ? 'rgba(20,10,50,0.9)' : 'rgba(10,6,30,0.75)', sel ? 3 : 1);
            ctx.save(); ctx.translate(x + 90, y + 76); ctx.scale(sel ? 2.6 : 2.2, sel ? 2.6 : 2.2);
            if (sel) ctx.rotate(Math.sin(G.t * 2) * 0.08);
            s.draw(ctx, null, G.t); ctx.restore();
            txt(ctx, s.name, x + 90, y + 145, 16, s.color, 'center', sel ? 10 : 0);
            txt(ctx, s.tag, x + 90, y + 166, 11, '#8a86b8', 'center', 0, 'normal');
        });
        const s = ships[G.shipSel];
        const dx = 670, dy = 140;
        box(ctx, dx, dy, 250, 380, s.color, 'rgba(10,6,30,0.9)', 2);
        txt(ctx, s.name, dx + 20, dy + 36, 22, s.color, 'left', 10);
        let y = wrap(ctx, s.trait, dx + 20, dy + 64, 215, 17, 12, '#d8d4ff');
        y += 8;
        for (const k of ['power', 'speed', 'range']) {
            txt(ctx, k.toUpperCase(), dx + 20, y, 11, '#8a86b8');
            for (let i = 0; i < 5; i++) { ctx.fillStyle = i < s.rating[k] ? s.color : 'rgba(255,255,255,0.1)'; ctx.fillRect(dx + 100 + i * 24, y - 9, 20, 9); }
            y += 22;
        }
        y += 10;
        txt(ctx, 'BOMB: ' + s.bombName.toUpperCase(), dx + 20, y, 12, '#ffe94d'); y += 20;
        y = wrap(ctx, s.bombDesc, dx + 20, y, 215, 16, 11, '#d8d4ff');
        y += 6;
        txt(ctx, 'LIVES ' + s.lives + '   BOMBS ' + s.bombs + (s.shield ? '   SHIELD 1' : ''), dx + 20, y, 11, '#8a86b8');
        txt(ctx, '← → ↑ ↓ choose   ENTER launch   ESC back', NS.CW / 2, 600, 13, '#ffffff', 'center');
    }

    function drawDraft(ctx, G) {
        dim(ctx, 0.72);
        const head = G.draftLuck === 2 ? 'BOSS DOWN — LEGENDARY ODDS UP' : G.draftLuck === 1 ? 'MID-BOSS DOWN — RARE ODDS UP' : 'STAGE ' + G.stage + ' CLEARED';
        txt(ctx, head, NS.CW / 2, 92, 14, '#6bff8a', 'center', 8);
        txt(ctx, 'CHOOSE AN UPGRADE', NS.CW / 2, 132, 30, '#ffffff', 'center', 14);
        const k = U.easeOut(Math.min(1, G.draftT * 3));
        G.draftOpts.forEach((u, i) => {
            const R = NS.Upgrades.RARITY[u.rarity], sel = i === G.draftSel;
            const w = 260, h = 320, x = NS.CW / 2 - 405 + i * 280, y = 180 + (sel ? -12 : 0) + (1 - k) * 80;
            ctx.save();
            ctx.globalAlpha = k;
            if (sel) { ctx.shadowColor = R.color; ctx.shadowBlur = 25; }
            box(ctx, x, y, w, h, R.color, sel ? 'rgba(25,12,60,0.97)' : 'rgba(10,6,30,0.92)', sel ? 3 : 1.5);
            ctx.shadowBlur = 0;
            txt(ctx, R.label, x + w / 2, y + 30, 12, R.color, 'center', u.rarity === 'legendary' ? 12 : 0);
            txt(ctx, u.icon, x + w / 2, y + 110, 44, R.color, 'center', 18);
            txt(ctx, u.name, x + w / 2, y + 170, 18, '#ffffff', 'center');
            wrap(ctx, u.desc, x + w / 2, y + 200, w - 36, 18, 13, '#d8d4ff', 'center');
            const lv = NS.Upgrades.level(NS.Player, u.id);
            if (lv) txt(ctx, 'LV ' + lv + ' → ' + (lv + 1), x + w / 2, y + 285, 12, '#8a86b8', 'center');
            txt(ctx, '[' + (i + 1) + ']', x + w / 2, y + 308, 11, sel ? '#ffffff' : '#5a567e', 'center');
            ctx.restore();
        });
        txt(ctx, '← → select   ENTER pick   1-3 quick pick   R reroll (' + G.rerolls + ' left)', NS.CW / 2, 560, 13, '#ffffff', 'center');
        // current build summary
        const P = NS.Player, s = P.stats;
        const sum = 'DMG x' + s.dmg.toFixed(2) + '   RATE x' + s.rate.toFixed(2) + '   STREAMS +' + s.streams + '   CRIT ' + Math.round(s.crit * 100) + '%   DRONES ' + s.drones;
        txt(ctx, sum, NS.CW / 2, 600, 12, '#8a86b8', 'center', 0, 'normal');
    }

    function drawPause(ctx, G) {
        dim(ctx, 0.6);
        txt(ctx, 'PAUSED', NS.CW / 2, 300, 40, '#ffffff', 'center', 16);
        txt(ctx, 'ESC / ENTER resume      Q quit run', NS.CW / 2, 350, 14, '#8a86b8', 'center');
    }

    function statLines(ctx, G, y) {
        const P = NS.Player;
        const rows = [
            ['SCORE', U.fmt(G.score)],
            ['REACHED', (G.loop ? 'LOOP ' + (G.loop + 1) + ' · ' : '') + 'STAGE ' + G.stage],
            ['SHIP', P.ship.name],
            ['KILLS', U.fmt(G.kills)],
            ['GRAZES', U.fmt(G.grazes)],
            ['BEST CHAIN', U.fmt(G.maxChain)],
            ['TIME', U.timeStr(G.time)],
            ['UPGRADES', '' + Object.values(P.upgrades).reduce((a, b) => a + b, 0)],
        ];
        for (const r of rows) {
            txt(ctx, r[0], NS.CW / 2 - 160, y, 13, '#8a86b8');
            txt(ctx, r[1], NS.CW / 2 + 160, y, 15, '#ffffff', 'right');
            y += 26;
        }
        return y;
    }

    function drawOver(ctx, G) {
        dim(ctx, 0.7);
        txt(ctx, 'GAME OVER', NS.CW / 2, 160, 52, '#ff4d5e', 'center', 22);
        if (G.newBest) txt(ctx, '★ NEW HIGH SCORE ★', NS.CW / 2, 200, 16, '#ffe94d', 'center', 10);
        statLines(ctx, G, 260);
        txt(ctx, 'ENTER try again      ESC title', NS.CW / 2, 520, 14, '#ffffff', 'center');
    }

    function drawVictory(ctx, G) {
        dim(ctx, 0.72);
        logo(ctx, NS.CW / 2, 110, 40, G.t);
        txt(ctx, 'THE SOVEREIGN HAS FALLEN', NS.CW / 2, 160, 24, '#ffe94d', 'center', 16);
        wrap(ctx, 'The neon core goes dark and, for one quiet moment, the sky belongs to you. Then the signal starts again — louder, faster, endless.', NS.CW / 2, 196, 560, 18, 13, '#d8d4ff', 'center');
        statLines(ctx, G, 262);
        if (Math.floor(G.t * 2) % 2 === 0) txt(ctx, 'ENTER  continue into ENDLESS MODE', NS.CW / 2, 500, 18, '#ff3df0', 'center', 12);
        txt(ctx, 'Keep your build. Every loop is a little harder. There is no end.', NS.CW / 2, 526, 12, '#8a86b8', 'center', 0, 'normal');
        txt(ctx, 'ESC  return to title', NS.CW / 2, 560, 13, '#8a86b8', 'center');
    }

    NS.UI = {
        render(ctx) {
            const G = NS.Game;
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.fillStyle = '#05030f'; ctx.fillRect(0, 0, NS.CW, NS.CH);
            if (G.state === 'title') { drawTitle(ctx, G); return; }
            if (G.state === 'select') { drawSelect(ctx, G); return; }
            drawField(ctx, G);
            drawPanels(ctx, G);
            if (G.state === 'draft') drawDraft(ctx, G);
            else if (G.state === 'pause') drawPause(ctx, G);
            else if (G.state === 'over') drawOver(ctx, G);
            else if (G.state === 'victory') drawVictory(ctx, G);
        },
    };
})();
