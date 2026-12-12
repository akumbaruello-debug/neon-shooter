/**
 * NEON SHOOTER — roguelite upgrades. After every stage you draft 1 of 3.
 * Rarity: common / rare / epic / legendary. Boss stages roll luckier.
 * Stat upgrades have no cap so endless mode keeps growing your build.
 */
(function () {
    'use strict';
    const NS = window.NS, U = NS.U;

    const RARITY = {
        common:    { w: 60, color: '#c8d0ff', label: 'COMMON' },
        rare:      { w: 28, color: '#3df5ff', label: 'RARE' },
        epic:      { w: 10, color: '#ff3df0', label: 'EPIC' },
        legendary: { w: 2.5, color: '#ffe94d', label: 'LEGENDARY' },
    };

    const LIST = [
        // ---- common
        { id: 'dmg', name: 'Overcharge', rarity: 'common', max: 999, icon: 'DMG', desc: '+15% damage', apply: (s) => { s.dmg += 0.15; } },
        { id: 'rate', name: 'Rapid Cycler', rarity: 'common', max: 999, icon: 'SPD', desc: '+12% fire rate', apply: (s) => { s.rate += 0.12; } },
        { id: 'speed', name: 'Thrusters', rarity: 'common', max: 4, icon: 'MOV', desc: '+8% movement speed', apply: (s) => { s.speed += 0.08; } },
        { id: 'graze', name: 'Wide Sensor', rarity: 'common', max: 4, icon: 'GRZ', desc: '+20% graze range, grazes worth more', apply: (s) => { s.grazeMul += 0.2; } },
        { id: 'magnet', name: 'Tractor Field', rarity: 'common', max: 3, icon: 'MAG', desc: 'Pull in score shards from further away', apply: (s) => { s.magnet += 60; } },
        { id: 'crit', name: 'Targeting Chip', rarity: 'common', max: 8, icon: 'CRT', desc: '+6% critical hit chance', apply: (s) => { s.crit += 0.06; } },
        { id: 'velo', name: 'Velocity Rounds', rarity: 'common', max: 3, icon: 'VEL', desc: '+20% shot speed, +6% damage', apply: (s) => { s.shotSpeed += 0.2; s.dmg += 0.06; } },
        { id: 'meter', name: 'Capacitor', rarity: 'common', max: 5, icon: 'CAP', desc: 'Bomb meter fills 25% faster', apply: (s) => { s.meterMul += 0.25; } },
        // ---- rare
        { id: 'stream', name: 'Split Barrel', rarity: 'rare', max: 4, icon: '+1', desc: '+1 extra shot stream', apply: (s) => { s.streams += 1; } },
        { id: 'pierce', name: 'Piercing Core', rarity: 'rare', max: 3, icon: 'PRC', desc: 'Shots pierce +1 enemy', apply: (s) => { s.pierce += 1; } },
        { id: 'drone', name: 'Option Drone', rarity: 'rare', max: 4, icon: 'OPT', desc: '+1 drone that flies and fires with you', apply: (s) => { s.drones += 1; } },
        { id: 'missile', name: 'Seeker Pods', rarity: 'rare', max: 4, icon: 'MSL', desc: 'Fire +1 homing missile in every salvo', apply: (s) => { s.missiles += 1; } },
        { id: 'rear', name: 'Rear Guns', rarity: 'rare', max: 2, icon: 'REAR', desc: 'Extra guns cover your back and sides', apply: (s) => { s.rear += 1; } },
        { id: 'shield', name: 'Barrier Cell', rarity: 'rare', max: 3, icon: 'SHD', desc: '+1 shield that blocks a hit (refills each stage)', apply: (s, P) => { s.shieldMax += 1; P.shield += 1; } },
        { id: 'critdmg', name: 'Glass Edge', rarity: 'rare', max: 4, icon: 'CRX', desc: '+50% critical damage', apply: (s) => { s.critMul += 0.5; } },
        { id: 'bombmax', name: 'Ordnance Bay', rarity: 'rare', max: 3, icon: 'BMB', desc: '+1 bomb capacity, +1 bomb now, bombs hit 25% harder', apply: (s, P) => { s.bombMax += 1; P.bombs += 1; s.bombPower += 0.25; } },
        { id: 'hitbox', name: 'Phase Core', rarity: 'rare', max: 3, icon: 'HIT', desc: 'Hitbox 15% smaller', apply: (s) => { s.hitbox *= 0.85; } },
        { id: 'focus', name: 'Sniper Focus', rarity: 'rare', max: 3, icon: 'FCS', desc: '+30% damage while focused (Shift)', apply: (s) => { s.focusDmg += 0.3; } },
        // ---- epic
        { id: 'explode', name: 'Volatile Rounds', rarity: 'epic', max: 3, icon: 'EXP', desc: 'Shots explode, splashing nearby enemies', apply: (s) => { s.explode = (s.explode || 14) + 12; } },
        { id: 'chain', name: 'Arc Coil', rarity: 'epic', max: 4, icon: 'ARC', desc: '+10% chance for hits to chain lightning', apply: (s) => { s.chain += 0.1; } },
        { id: 'ricochet', name: 'Ricochet', rarity: 'epic', max: 2, icon: 'RIC', desc: 'Shots bounce to another enemy', apply: (s) => { s.ricochet += 1; } },
        { id: 'cancel', name: 'Disruptor', rarity: 'epic', max: 3, icon: 'DSR', desc: 'Kills erase nearby enemy bullets', apply: (s) => { s.cancel += 1; } },
        { id: 'adren', name: 'Adrenaline', rarity: 'epic', max: 3, icon: 'ADR', desc: 'Grazing stacks up bonus damage', apply: (s) => { s.adrenaline += 1; } },
        { id: 'life', name: 'Spare Hull', rarity: 'epic', max: 3, icon: '1UP', desc: '+1 life', apply: (s, P) => { P.lives += 1; } },
        { id: 'slip', name: 'Time Slip', rarity: 'epic', max: 2, icon: 'SLW', desc: 'Grazing briefly slows time', apply: (s) => { s.timeslip += 1; } },
        // ---- legendary
        { id: 'nova', name: 'Supernova', rarity: 'legendary', max: 1, icon: 'NOVA', desc: 'Every 25 kills: a shockwave clears bullets and hits nearby foes', apply: (s) => { s.nova = 1; } },
        { id: 'twin', name: 'Twin Soul', rarity: 'legendary', max: 1, icon: 'TWIN', desc: 'Drones fire triple shots at full power', needs: 'drone', apply: (s) => { s.twin = 1; } },
        { id: 'phoenix', name: 'Phoenix Protocol', rarity: 'legendary', max: 1, icon: 'PHX', desc: 'Once per stage, a fatal hit becomes a free bomb', apply: (s) => { s.phoenix = 1; } },
        { id: 'overmind', name: 'Overmind', rarity: 'legendary', max: 1, icon: 'OVR', desc: '+40% damage, +20% fire rate', apply: (s) => { s.dmg += 0.4; s.rate += 0.2; } },
        { id: 'storm', name: 'Bullet Storm', rarity: 'legendary', max: 1, icon: 'STRM', desc: '+2 shot streams', apply: (s) => { s.streams += 2; } },
    ];

    const FALLBACK = [
        { id: 'cache', name: 'Score Cache', rarity: 'common', max: 9999, icon: '$$$', desc: '+50,000 points', apply: () => NS.Game.addScore(50000) },
        { id: 'repair', name: 'Field Repair', rarity: 'rare', max: 9999, icon: '1UP', desc: '+1 life', apply: (s, P) => { P.lives += 1; } },
    ];

    function level(P, id) { return P.upgrades[id] || 0; }
    function available(P, u) {
        if (level(P, u.id) >= u.max) return false;
        if (u.needs && !level(P, u.needs)) return false;
        return true;
    }

    NS.Upgrades = {
        RARITY, LIST,
        level,
        // luck: 0 normal, 1 boss (more rare+), 2 final/endless boss
        draft(P, n, luck) {
            const pool = LIST.filter((u) => available(P, u));
            const out = [];
            const boost = { common: luck === 2 ? 0.15 : luck ? 0.45 : 1, rare: 1 + luck * 0.6, epic: 1 + luck * 1.2, legendary: 1 + luck * 2.5 };
            while (out.length < n && pool.length) {
                let tot = 0;
                for (const u of pool) tot += RARITY[u.rarity].w * boost[u.rarity];
                let r = Math.random() * tot, idx = 0;
                for (; idx < pool.length; idx++) {
                    r -= RARITY[pool[idx].rarity].w * boost[pool[idx].rarity];
                    if (r <= 0) break;
                }
                out.push(pool.splice(Math.min(idx, pool.length - 1), 1)[0]);
            }
            let f = 0;
            while (out.length < n) out.push(FALLBACK[f++ % FALLBACK.length]);
            return out;
        },
        take(P, u) {
            P.upgrades[u.id] = level(P, u.id) + 1;
            u.apply(P.stats, P);
            P.recalc();
            NS.Audio.play('upgrade');
        },
        // compact list of owned upgrades for the HUD
        owned(P) {
            const res = [];
            for (const u of LIST) if (P.upgrades[u.id]) res.push({ u, lv: P.upgrades[u.id] });
            return res;
        },
    };
})();
