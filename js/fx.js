/**
 * NEON SHOOTER — visual effects: particles, shockwave rings, floating text,
 * screen shake/flash, the scrolling synthwave background, and score shards.
 */
(function () {
    'use strict';
    const NS = window.NS, U = NS.U;

    // ------------------------------------------------------------ particles
    const parts = [], rings = [], texts = [], bolts = [];
    const MAXP = 1100;
    const FX = (NS.FX = {
        shakeT: 0, shakeI: 0, flashT: 0, flashC: '#fff',
        spark(x, y, color, n, speed, life, size) {
            for (let i = 0; i < n && parts.length < MAXP; i++) {
                const a = Math.random() * NS.TAU, s = speed * (0.3 + Math.random() * 0.7);
                parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: life * (0.6 + Math.random() * 0.4), max: life, c: U.col(color), s: size || 2 });
            }
        },
        burst(x, y, color, big) {
            FX.spark(x, y, color, big ? 60 : 14, big ? 420 : 220, big ? 0.9 : 0.45, big ? 3 : 2);
            FX.spark(x, y, '#ffffff', big ? 20 : 5, big ? 260 : 140, 0.3, 2);
            FX.ring(x, y, color, big ? 160 : 40, big ? 0.6 : 0.3, big ? 6 : 3);
        },
        ring(x, y, color, maxR, life, w) {
            rings.push({ x, y, r: 0, maxR, life, max: life, c: U.col(color), w: w || 3 });
        },
        text(x, y, str, color, size) {
            if (texts.length > 40) texts.shift();
            texts.push({ x, y, str, c: U.col(color || '#fff'), life: 0.9, max: 0.9, size: size || 12 });
        },
        bolt(x1, y1, x2, y2, color) {
            const pts = [[x1, y1]];
            const n = 6;
            for (let i = 1; i < n; i++) {
                const t = i / n;
                pts.push([U.lerp(x1, x2, t) + U.rand(-12, 12), U.lerp(y1, y2, t) + U.rand(-12, 12)]);
            }
            pts.push([x2, y2]);
            bolts.push({ pts, life: 0.15, c: U.col(color || 'cyan') });
        },
        shake(i, t) { FX.shakeI = Math.max(FX.shakeI, i); FX.shakeT = Math.max(FX.shakeT, t); },
        flash(c, t) { FX.flashC = c; FX.flashT = Math.max(FX.flashT, t || 0.15); },
        clear() { parts.length = 0; rings.length = 0; texts.length = 0; bolts.length = 0; FX.shakeT = 0; FX.flashT = 0; },
        update(dt) {
            for (let i = parts.length - 1; i >= 0; i--) {
                const p = parts[i];
                p.life -= dt;
                if (p.life <= 0) { parts[i] = parts[parts.length - 1]; parts.pop(); continue; }
                p.x += p.vx * dt; p.y += p.vy * dt;
                p.vx *= 1 - 2.5 * dt; p.vy *= 1 - 2.5 * dt;
            }
            for (let i = rings.length - 1; i >= 0; i--) {
                const r = rings[i]; r.life -= dt;
                if (r.life <= 0) { rings.splice(i, 1); continue; }
                r.r = r.maxR * U.easeOut(1 - r.life / r.max);
            }
            for (let i = texts.length - 1; i >= 0; i--) {
                const t = texts[i]; t.life -= dt; t.y -= 30 * dt;
                if (t.life <= 0) texts.splice(i, 1);
            }
            for (let i = bolts.length - 1; i >= 0; i--) { bolts[i].life -= dt; if (bolts[i].life <= 0) bolts.splice(i, 1); }
            if (FX.shakeT > 0) FX.shakeT -= dt; else FX.shakeI = 0;
            if (FX.flashT > 0) FX.flashT -= dt;
        },
        draw(ctx) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            for (const p of parts) {
                ctx.globalAlpha = Math.max(0, p.life / p.max);
                ctx.fillStyle = p.c;
                ctx.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s);
            }
            for (const r of rings) {
                ctx.globalAlpha = Math.max(0, r.life / r.max);
                ctx.strokeStyle = r.c; ctx.lineWidth = r.w;
                ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, NS.TAU); ctx.stroke();
            }
            for (const b of bolts) {
                ctx.globalAlpha = b.life / 0.15;
                ctx.strokeStyle = b.c; ctx.lineWidth = 2;
                ctx.beginPath(); ctx.moveTo(b.pts[0][0], b.pts[0][1]);
                for (let i = 1; i < b.pts.length; i++) ctx.lineTo(b.pts[i][0], b.pts[i][1]);
                ctx.stroke();
            }
            ctx.globalCompositeOperation = 'source-over';
            ctx.textAlign = 'center';
            for (const t of texts) {
                ctx.globalAlpha = Math.min(1, t.life / t.max * 2);
                ctx.font = 'bold ' + t.size + 'px ' + NS.FONT;
                ctx.fillStyle = t.c;
                ctx.fillText(t.str, t.x, t.y);
            }
            ctx.restore();
        },
        count() { return parts.length; },
    });

    // ------------------------------------------------------------ background
    const stars = [];
    for (let i = 0; i < 120; i++) stars.push({ x: Math.random() * NS.W, y: Math.random() * NS.H, z: 0.2 + Math.random() * 0.8 });
    let scroll = 0;
    NS.BG = {
        speed: 1,
        update(dt) {
            scroll += dt * 60 * this.speed;
            for (const s of stars) {
                s.y += (20 + s.z * 120) * this.speed * dt;
                if (s.y > NS.H) { s.y -= NS.H; s.x = Math.random() * NS.W; }
            }
        },
        draw(ctx, sector, t) {
            const sec = NS.SECTORS[sector] || NS.SECTORS[0];
            ctx.fillStyle = sec.bg;
            ctx.fillRect(0, 0, NS.W, NS.H);
            // perspective grid on the lower half
            ctx.save();
            ctx.globalAlpha = 0.18;
            ctx.strokeStyle = sec.a; ctx.lineWidth = 1;
            const hz = NS.H * 0.42;
            for (let i = 0; i < 14; i++) {
                const k = ((i + (scroll / 40) % 1) / 14);
                const y = hz + Math.pow(k, 2.2) * (NS.H - hz);
                ctx.globalAlpha = 0.04 + k * 0.2;
                ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(NS.W, y); ctx.stroke();
            }
            ctx.globalAlpha = 0.12;
            for (let i = -8; i <= 8; i++) {
                ctx.beginPath();
                ctx.moveTo(NS.W / 2 + i * 14, hz);
                ctx.lineTo(NS.W / 2 + i * 120, NS.H);
                ctx.stroke();
            }
            // horizon glow + "sun"
            const g = ctx.createLinearGradient(0, hz - 140, 0, hz + 10);
            g.addColorStop(0, 'rgba(0,0,0,0)');
            g.addColorStop(1, U.hexA(sec.b, 0.18));
            ctx.globalAlpha = 1;
            ctx.fillStyle = g; ctx.fillRect(0, hz - 140, NS.W, 150);
            ctx.restore();
            // stars
            ctx.fillStyle = '#fff';
            for (const s of stars) {
                ctx.globalAlpha = 0.25 + s.z * 0.6;
                const h = 1 + s.z * 2 * this.speed;
                ctx.fillRect(s.x, s.y, s.z * 1.6, h);
            }
            ctx.globalAlpha = 1;
        },
    };

    // ------------------------------------------------------------ score shards
    const shards = [];
    NS.Shards = {
        list: shards,
        spawn(x, y, n, value) {
            for (let i = 0; i < n && shards.length < 400; i++) {
                const a = Math.random() * NS.TAU, s = 60 + Math.random() * 120;
                shards.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 80, v: value || 10, t: 0, home: false });
            }
        },
        collectAll() { for (const s of shards) s.home = true; },
        clear() { shards.length = 0; },
        update(dt, p) {
            const magR = p.stats.magnet;
            const poc = p.y < NS.H * 0.3; // top-of-screen auto collect, a genre classic
            for (let i = shards.length - 1; i >= 0; i--) {
                const s = shards[i];
                s.t += dt;
                if (!s.home && p.alive && (poc || U.dist2(s.x, s.y, p.x, p.y) < magR * magR)) s.home = true;
                if (s.home && p.alive) {
                    const a = U.ang(s.x, s.y, p.x, p.y), sp = 520 + s.t * 300;
                    s.vx = Math.cos(a) * sp; s.vy = Math.sin(a) * sp;
                    if (U.dist2(s.x, s.y, p.x, p.y) < 400) {
                        NS.Game.collectShard(s.v);
                        shards[i] = shards[shards.length - 1]; shards.pop();
                        continue;
                    }
                } else {
                    s.vx *= 1 - 2 * dt;
                    s.vy = Math.min(s.vy + 220 * dt, 110);
                }
                s.x += s.vx * dt; s.y += s.vy * dt;
                if (s.y > NS.H + 20) { shards[i] = shards[shards.length - 1]; shards.pop(); }
            }
        },
        draw(ctx, t) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            for (const s of shards) {
                const k = 3 + Math.sin(t * 10 + s.x) * 0.8;
                ctx.fillStyle = s.v > 10 ? '#ffe94d' : '#6bff8a';
                ctx.beginPath();
                ctx.moveTo(s.x, s.y - k - 1); ctx.lineTo(s.x + k, s.y); ctx.lineTo(s.x, s.y + k + 1); ctx.lineTo(s.x - k, s.y);
                ctx.closePath(); ctx.fill();
            }
            ctx.restore();
        },
    };
})();
