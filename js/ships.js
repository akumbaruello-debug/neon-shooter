/**
 * NEON SHOOTER — playable ships. Each ship has its own weapon, bomb and
 * quirk, so a run plays differently depending on what you pick.
 * fire(P, focus) is called every shot interval; P.bullet() applies the
 * player's upgrade stats (damage, crit, pierce, splash...) to each shot.
 */
(function () {
    'use strict';
    const NS = window.NS, U = NS.U;
    const UP = -Math.PI / 2;

    // shape outlines (local coords, nose pointing up)
    const SHAPES = {
        vanguard: [[0, -16], [5, -6], [14, 8], [6, 6], [4, 12], [-4, 12], [-6, 6], [-14, 8], [-5, -6]],
        lancer:   [[0, -22], [4, -4], [10, 10], [3, 6], [0, 13], [-3, 6], [-10, 10], [-4, -4]],
        wasp:     [[0, -12], [3, -4], [12, -8], [8, 4], [3, 10], [-3, 10], [-8, 4], [-12, -8], [-3, -4]],
        bastion:  [[0, -14], [10, -8], [16, 4], [10, 14], [-10, 14], [-16, 4], [-10, -8]],
        phantom:  [[0, -16], [3, -2], [16, 2], [4, 6], [0, 14], [-4, 6], [-16, 2], [-3, -2]],
        ember:    [[0, -14], [6, -4], [12, 2], [8, 12], [2, 8], [-2, 8], [-8, 12], [-12, 2], [-6, -4]],
    };

    function drawHull(ctx, pts, color, t) {
        ctx.save();
        ctx.shadowColor = color; ctx.shadowBlur = 14;
        ctx.fillStyle = 'rgba(10,6,30,0.9)';
        ctx.strokeStyle = color; ctx.lineWidth = 2;
        ctx.beginPath();
        pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.shadowBlur = 0;
        // engine flame
        const f = 8 + Math.sin(t * 50) * 3;
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = U.hexA(color, 0.7);
        ctx.beginPath(); ctx.moveTo(-4, 12); ctx.lineTo(0, 12 + f); ctx.lineTo(4, 12); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.moveTo(-2, 12); ctx.lineTo(0, 12 + f * 0.55); ctx.lineTo(2, 12); ctx.closePath(); ctx.fill();
        ctx.restore();
    }

    const SHIPS = [
        {
            id: 'vanguard', name: 'VANGUARD', color: '#3df5ff',
            tag: 'Balanced all-rounder',
            trait: 'Wide spread or a focused stream. Great first ship.',
            bombName: 'Nova Burst', bombDesc: 'A shockwave that erases bullets and hits everything.',
            speed: 290, interval: 0.08, dmg: 4.2, hitbox: 2.6, lives: 3, bombs: 3,
            rating: { power: 3, speed: 3, range: 4 },
            fire(P, focus) {
                const n = 1 + P.stats.streams;
                P.bullet(P.x - 5, P.y - 12, UP, 950, 1);
                P.bullet(P.x + 5, P.y - 12, UP, 950, 1);
                for (let k = 1; k <= n; k++) {
                    if (focus) {
                        P.bullet(P.x - 5 - 7 * k, P.y - 8, UP, 950, 0.9);
                        P.bullet(P.x + 5 + 7 * k, P.y - 8, UP, 950, 0.9);
                    } else {
                        P.bullet(P.x - 6, P.y - 8, UP - 0.13 * k, 900, 0.8);
                        P.bullet(P.x + 6, P.y - 8, UP + 0.13 * k, 900, 0.8);
                    }
                }
            },
        },
        {
            id: 'lancer', name: 'LANCER', color: '#ff3df0',
            tag: 'Piercing precision',
            trait: 'Needles pierce enemies. Focus to concentrate a brutal lance.',
            bombName: 'Spear of Light', bombDesc: 'A huge beam that melts anything in front of you.',
            speed: 300, interval: 0.065, dmg: 4.6, hitbox: 2.4, lives: 3, bombs: 3,
            rating: { power: 4, speed: 3, range: 5 },
            fire(P, focus) {
                const n = P.stats.streams;
                const o = { pierce: 1, len: 22, w: 2 };
                if (focus) {
                    const of = { pierce: 2, len: 26, w: 3 };
                    for (let k = -1 - n; k <= 1 + n; k += 2) P.bullet(P.x + k * 3, P.y - 16, UP, 1300, 1.2, of);
                } else {
                    P.bullet(P.x - 8, P.y - 10, UP, 1150, 1, o);
                    P.bullet(P.x + 8, P.y - 10, UP, 1150, 1, o);
                    for (let k = 1; k <= n; k++) {
                        P.bullet(P.x - 8, P.y - 8, UP - 0.07 * k, 1100, 0.85, o);
                        P.bullet(P.x + 8, P.y - 8, UP + 0.07 * k, 1100, 0.85, o);
                    }
                }
            },
        },
        {
            id: 'wasp', name: 'WASP', color: '#ffe94d',
            tag: 'Homing swarm',
            trait: 'Seeking needles and a tiny hitbox. Fragile damage, slippery ship.',
            bombName: 'Hive Swarm', bombDesc: 'Launches a cloud of seeker missiles.',
            speed: 320, interval: 0.1, dmg: 3.3, hitbox: 2.0, lives: 3, bombs: 3,
            rating: { power: 2, speed: 5, range: 5 },
            fire(P, focus) {
                const n = 2 + P.stats.streams;
                if (focus) {
                    P.bullet(P.x, P.y - 12, UP, 1000, 1.2, { homing: 2.5 });
                    for (let k = 1; k < n; k++) {
                        P.bullet(P.x - 6 * k, P.y - 6, UP, 1000, 1, { homing: 2.5 });
                        P.bullet(P.x + 6 * k, P.y - 6, UP, 1000, 1, { homing: 2.5 });
                    }
                } else {
                    for (let k = 0; k < n; k++) {
                        const a = 0.25 + k * 0.28;
                        P.bullet(P.x - 6, P.y - 6, UP - a, 820, 1, { homing: 6, homeDelay: 0.05 });
                        P.bullet(P.x + 6, P.y - 6, UP + a, 820, 1, { homing: 6, homeDelay: 0.05 });
                    }
                }
            },
        },
        {
            id: 'bastion', name: 'BASTION', color: '#6bff8a',
            tag: 'Heavy armor',
            trait: 'Slow, explosive cannon shells. Starts with a shield and 4 bombs.',
            bombName: 'Aegis Dome', bombDesc: 'A dome that eats bullets around you for 5 seconds.',
            speed: 240, interval: 0.15, dmg: 10.5, hitbox: 2.8, lives: 3, bombs: 4, shield: 1, explode: 26,
            rating: { power: 5, speed: 1, range: 3 },
            fire(P, focus) {
                const n = P.stats.streams;
                const o = { kind: 'orb', r: 5 };
                if (focus) {
                    P.bullet(P.x - 6, P.y - 12, UP, 760, 1, o);
                    P.bullet(P.x + 6, P.y - 12, UP, 760, 1, o);
                    for (let k = 1; k <= n; k++) {
                        P.bullet(P.x - 6 - 10 * k, P.y - 8, UP, 760, 0.85, o);
                        P.bullet(P.x + 6 + 10 * k, P.y - 8, UP, 760, 0.85, o);
                    }
                } else {
                    P.bullet(P.x, P.y - 14, UP, 720, 1, o);
                    for (let k = 1; k <= 1 + n; k++) {
                        P.bullet(P.x, P.y - 10, UP - 0.16 * k, 700, 0.8, o);
                        P.bullet(P.x, P.y - 10, UP + 0.16 * k, 700, 0.8, o);
                    }
                }
            },
        },
        {
            id: 'phantom', name: 'PHANTOM', color: '#a77bff',
            tag: 'Graze master',
            trait: 'Huge graze field. Every near-miss powers up your damage.',
            bombName: 'Stasis Field', bombDesc: 'Freezes every bullet, then shatters them into points.',
            speed: 285, interval: 0.085, dmg: 3.1, hitbox: 2.5, lives: 3, bombs: 3, graze: 1.5, adrenaline: 1,
            rating: { power: 3, speed: 4, range: 3 },
            fire(P, focus) {
                const n = 2 + P.stats.streams;
                P.bullet(P.x, P.y - 12, UP, 980, 1.1);
                for (let k = 1; k <= n; k++) {
                    if (focus) {
                        P.bullet(P.x - 5 * k, P.y - 8, UP, 980, 1);
                        P.bullet(P.x + 5 * k, P.y - 8, UP, 980, 1);
                    } else {
                        P.bullet(P.x, P.y - 8, UP - 0.22 * k, 900, 0.9);
                        P.bullet(P.x, P.y - 8, UP + 0.22 * k, 900, 0.9);
                    }
                }
            },
        },
        {
            id: 'ember', name: 'EMBER', color: '#ff8a3d',
            tag: 'Close-range inferno',
            trait: 'Short flames that shred anything up close. High risk, huge reward.',
            bombName: 'Inferno', bombDesc: 'Pulses of fire that burn bullets and enemies.',
            speed: 305, interval: 0.05, dmg: 3.9, hitbox: 2.5, lives: 3, bombs: 3,
            rating: { power: 5, speed: 4, range: 1 },
            fire(P, focus) {
                const n = (focus ? 3 : 4) + P.stats.streams;
                const life = focus ? 0.42 : 0.3;
                for (let k = 0; k < n; k++) {
                    const spread = focus ? 0.16 : 0.75;
                    const a = UP + (Math.random() - 0.5) * spread;
                    P.bullet(P.x + U.rand(-4, 4), P.y - 12, a, U.rand(640, 760), 1,
                        { kind: 'flame', r: 6, life, pierce: 1 });
                }
            },
        },
    ];

    SHIPS.forEach((s) => {
        const pts = SHAPES[s.id];
        s.draw = function (ctx, P, t) { drawHull(ctx, pts, s.color, t); };
    });

    NS.Ships = { list: SHIPS, get(id) { return SHIPS.find((s) => s.id === id) || SHIPS[0]; }, drawHull, SHAPES };
})();
