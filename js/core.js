/**
 * NEON SHOOTER — core: namespace, constants, math helpers, input.
 * Every module hangs off window.NS. Game logic runs in playfield space
 * (0..W, 0..H); the renderer offsets it into the middle of the canvas.
 */
(function () {
    'use strict';
    const NS = (window.NS = window.NS || {});

    NS.W = 480;          // playfield width
    NS.H = 720;          // playfield height
    NS.CW = 960;         // canvas width (playfield + side panels)
    NS.CH = 720;
    NS.PFX = 240;        // playfield x offset inside the canvas
    NS.TAU = Math.PI * 2;
    NS.STAGES = 50;
    NS.FONT = '"Lucida Console", "Courier New", Monaco, monospace';

    // Global difficulty knobs, rewritten by the game at the start of each stage.
    NS.G = { bsp: 1, dens: 1, rate: 1, hp: 1, elite: 0, timeScale: 1 };

    NS.COLORS = {
        pink: '#ff3df0', cyan: '#3df5ff', yellow: '#ffe94d', orange: '#ff8a3d',
        green: '#6bff8a', violet: '#a77bff', red: '#ff4d5e', white: '#ffffff', blue: '#4d8bff',
    };

    NS.SECTORS = [
        { name: 'NEON OUTSKIRTS', a: '#3df5ff', b: '#ff3df0', bg: '#06031a', music: 's0' },
        { name: 'CRIMSON NEBULA', a: '#ff4d5e', b: '#ff8a3d', bg: '#14030b', music: 's1' },
        { name: 'IRON BELT',      a: '#ffe94d', b: '#6bff8a', bg: '#0b0a04', music: 's2' },
        { name: 'VOID RIFT',      a: '#a77bff', b: '#3df5ff', bg: '#05021a', music: 's3' },
        { name: 'SOVEREIGN CORE', a: '#ffffff', b: '#ff3df0', bg: '#0c0016', music: 's4' },
    ];

    const U = (NS.U = {
        clamp: (v, a, b) => (v < a ? a : v > b ? b : v),
        lerp: (a, b, t) => a + (b - a) * t,
        rand: (a, b) => a + Math.random() * (b - a),
        randi: (a, b) => Math.floor(a + Math.random() * (b - a + 1)),
        pick: (arr) => arr[Math.floor(Math.random() * arr.length)],
        chance: (p) => Math.random() < p,
        dist2: (x1, y1, x2, y2) => { const dx = x2 - x1, dy = y2 - y1; return dx * dx + dy * dy; },
        ang: (x1, y1, x2, y2) => Math.atan2(y2 - y1, x2 - x1),
        easeOut: (t) => 1 - Math.pow(1 - t, 3),
        approach: (v, t, s) => (v < t ? Math.min(t, v + s) : Math.max(t, v - s)),
        shuffle(a) {
            for (let i = a.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                const t = a[i]; a[i] = a[j]; a[j] = t;
            }
            return a;
        },
        fmt(n) { return Math.floor(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ','); },
        // squared distance from point to segment
        segDist2(px, py, x1, y1, x2, y2) {
            const dx = x2 - x1, dy = y2 - y1;
            const l2 = dx * dx + dy * dy || 1;
            let t = ((px - x1) * dx + (py - y1) * dy) / l2;
            t = t < 0 ? 0 : t > 1 ? 1 : t;
            const cx = x1 + dx * t - px, cy = y1 + dy * t - py;
            return cx * cx + cy * cy;
        },
        hexA(hex, a) {
            const n = parseInt(hex.slice(1), 16);
            return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
        },
        col(c) { return NS.COLORS[c] || c; },
        timeStr(s) {
            s = Math.floor(s);
            const m = Math.floor(s / 60), r = s % 60;
            return m + ':' + (r < 10 ? '0' : '') + r;
        },
    });

    // ------------------------------------------------------------------ input
    const KEYMAP = {
        ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
        ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
        ShiftLeft: 'focus', ShiftRight: 'focus',
        KeyX: 'bomb', KeyK: 'bomb',
        Enter: 'confirm', KeyZ: 'confirm', Space: 'confirm', NumpadEnter: 'confirm',
        Escape: 'pause', KeyP: 'pause', KeyM: 'mute', KeyR: 'reroll', KeyQ: 'quit',
        Digit1: 'n1', Digit2: 'n2', Digit3: 'n3', Numpad1: 'n1', Numpad2: 'n2', Numpad3: 'n3',
    };
    const Input = (NS.Input = {
        down: {}, hit: {},
        isDown(a) { return !!this.down[a]; },
        wasHit(a) { return !!this.hit[a]; },
        press(a) { this.down[a] = true; this.hit[a] = true; },
        release(a) { this.down[a] = false; },
        endFrame() { this.hit = {}; },
        bind(target) {
            target.addEventListener('keydown', (e) => {
                const a = KEYMAP[e.code];
                if (!a) return;
                e.preventDefault && e.preventDefault();
                if (NS.Audio) NS.Audio.unlock();
                if (!this.down[a]) this.hit[a] = true;
                this.down[a] = true;
            });
            target.addEventListener('keyup', (e) => {
                const a = KEYMAP[e.code];
                if (a) this.down[a] = false;
            });
            target.addEventListener('blur', () => { this.down = {}; });
        },
    });

    // ------------------------------------------------------------- storage
    NS.Store = {
        get(k, d) {
            try { const v = window.localStorage.getItem('ns_' + k); return v == null ? d : JSON.parse(v); }
            catch (e) { return d; }
        },
        set(k, v) { try { window.localStorage.setItem('ns_' + k, JSON.stringify(v)); } catch (e) { /* ignore */ } },
    };
})();
