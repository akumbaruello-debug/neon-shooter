/**
 * NEON SHOOTER — audio. Everything is synthesized with Web Audio:
 * no asset files. SFX are rate-limited so bullet storms never clip.
 * Music is a tiny step sequencer with one song per sector + boss themes.
 */
(function () {
    'use strict';
    const NS = window.NS;

    let ctx = null, master = null, sfxG = null, musG = null, noiseBuf = null;
    let muted = !!NS.Store.get('muted', false);
    const last = {};

    function ensure() {
        if (ctx) return ctx;
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        try {
            ctx = new AC();
            master = ctx.createGain(); master.gain.value = muted ? 0 : 0.7; master.connect(ctx.destination);
            sfxG = ctx.createGain(); sfxG.gain.value = 0.8; sfxG.connect(master);
            musG = ctx.createGain(); musG.gain.value = 0.2; musG.connect(master);
            const len = Math.floor(ctx.sampleRate * 0.6);
            noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
            const d = noiseBuf.getChannelData(0);
            for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        } catch (e) { ctx = null; }
        return ctx;
    }

    function tone(f0, f1, dur, type, vol, t0, dest) {
        const t = t0 || ctx.currentTime;
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = type;
        o.frequency.setValueAtTime(f0, t);
        if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
        g.gain.setValueAtTime(vol, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(dest || sfxG);
        o.start(t); o.stop(t + dur + 0.02);
    }
    function noise(dur, vol, freq, q, t0, dest, ftype) {
        const t = t0 || ctx.currentTime;
        const s = ctx.createBufferSource(); s.buffer = noiseBuf;
        const f = ctx.createBiquadFilter(); f.type = ftype || 'lowpass';
        f.frequency.setValueAtTime(freq, t);
        f.frequency.exponentialRampToValueAtTime(Math.max(40, freq * 0.15), t + dur);
        f.Q.value = q || 1;
        const g = ctx.createGain();
        g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        s.connect(f); f.connect(g); g.connect(dest || sfxG);
        s.start(t); s.stop(t + dur + 0.02);
    }
    function arp(notes, gap, dur, type, vol) {
        const t = ctx.currentTime;
        notes.forEach((f, i) => tone(f, f, dur, type, vol, t + i * gap));
    }

    const SFX = {
        shoot() { tone(1400, 700, 0.04, 'square', 0.018); },
        hit() { tone(320, 200, 0.03, 'square', 0.025); },
        pop() { noise(0.16, 0.22, 2600, 1); tone(260, 70, 0.14, 'triangle', 0.12); },
        boom() { noise(0.7, 0.55, 1400, 0.7); tone(140, 28, 0.6, 'sine', 0.45); },
        graze() { tone(2200, 2600, 0.025, 'sine', 0.025); },
        bomb() { noise(1.3, 0.6, 3200, 0.5); tone(90, 28, 1.1, 'sawtooth', 0.28); tone(300, 1800, 0.7, 'sine', 0.14); },
        death() { noise(1.0, 0.65, 900, 0.6); tone(700, 40, 1.0, 'sawtooth', 0.3); },
        shield() { tone(1000, 260, 0.35, 'triangle', 0.18); noise(0.3, 0.2, 4000, 2, 0, null, 'highpass'); },
        pickup() { tone(1500, 2100, 0.05, 'sine', 0.035); },
        select() { tone(660, 990, 0.07, 'square', 0.07); },
        move() { tone(520, 520, 0.035, 'square', 0.04); },
        upgrade() { arp([523, 659, 784, 1046], 0.06, 0.2, 'triangle', 0.12); },
        clear() { arp([392, 523, 659, 784, 1046, 1318], 0.07, 0.25, 'square', 0.06); },
        extend() { arp([784, 1046, 1318, 1568, 2093], 0.05, 0.25, 'triangle', 0.14); },
        warn() { for (let i = 0; i < 4; i++) tone(200, 190, 0.28, 'sawtooth', 0.14, ctx.currentTime + i * 0.42); },
        laser() { tone(160, 120, 0.6, 'sawtooth', 0.07); noise(0.6, 0.12, 5000, 3, 0, null, 'bandpass'); },
        charge() { tone(200, 900, 0.5, 'sine', 0.06); },
        phase() { noise(0.5, 0.35, 5000, 0.6); arp([1046, 784, 1318], 0.05, 0.2, 'square', 0.05); },
        nova() { noise(0.8, 0.4, 6000, 0.4); tone(60, 400, 0.5, 'sine', 0.2); },
        zap() { noise(0.08, 0.12, 8000, 4, 0, null, 'bandpass'); },
        meter() { arp([880, 1318], 0.05, 0.12, 'triangle', 0.08); },
    };
    const GAP = { shoot: 0.07, hit: 0.035, graze: 0.03, pop: 0.03, pickup: 0.035, laser: 0.25, zap: 0.05, boom: 0.08 };

    function play(name) {
        if (!ctx || muted || !SFX[name]) return;
        const now = ctx.currentTime, g = GAP[name] || 0;
        if (g && last[name] && now - last[name] < g) return;
        last[name] = now;
        try { SFX[name](); } catch (e) { /* audio is best effort */ }
    }

    // ------------------------------------------------------------- music
    // prog = semitone offsets per bar from root; arp = chord shape
    const SONGS = {
        title:   { bpm: 96,  root: 45, prog: [0, -4, -2, -7], arp: [0, 3, 7, 12, 7, 3], drums: 0 },
        s0:      { bpm: 132, root: 45, prog: [0, -4, 3, -2],  arp: [0, 7, 12, 3, 12, 7], drums: 1 },
        s1:      { bpm: 138, root: 40, prog: [0, 1, -2, 0],   arp: [0, 3, 7, 10, 7, 3], drums: 1 },
        s2:      { bpm: 140, root: 43, prog: [0, 5, 3, -2],   arp: [0, 7, 3, 12, 10, 7], drums: 2 },
        s3:      { bpm: 126, root: 38, prog: [0, 3, 1, -4],   arp: [0, 6, 3, 12, 6, 15], drums: 1 },
        s4:      { bpm: 148, root: 42, prog: [0, -4, -2, 1],  arp: [0, 3, 7, 12, 15, 12], drums: 2 },
        boss:    { bpm: 156, root: 40, prog: [0, 0, 1, -1],   arp: [0, 12, 3, 15, 7, 13], drums: 2 },
        final:   { bpm: 168, root: 37, prog: [0, 1, 0, -2, 0, 1, 3, 1], arp: [0, 12, 7, 15, 3, 13], drums: 2 },
        victory: { bpm: 110, root: 48, prog: [0, 5, -3, 7],   arp: [0, 4, 7, 12, 16, 12], drums: 0, major: true },
    };
    let song = null, songName = '', step = 0, nextT = 0, timer = null;
    const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

    function schedule(st, t) {
        const s = song, i = st % 16;
        const bar = Math.floor(st / 16) % s.prog.length;
        const r = s.root + s.prog[bar];
        if (i % 2 === 0) tone(mtof(r - 12 + (i % 8 === 6 ? 7 : 0)), mtof(r - 12), 0.16, 'sawtooth', 0.09, t, musG);
        tone(mtof(r + 12 + s.arp[st % s.arp.length]), mtof(r + 12 + s.arp[st % s.arp.length]), 0.09, 'square', 0.03, t, musG);
        if (i === 0 || i === 8) tone(mtof(r + 24 + s.arp[2]), mtof(r + 24 + s.arp[2]), 0.4, 'triangle', 0.025, t, musG);
        if (s.drums) {
            if (i % 4 === 0) tone(150, 40, 0.14, 'sine', 0.35, t, musG);
            if (i % 4 === 2) noise(0.04, 0.1, 9000, 1, t, musG, 'highpass');
            if (i === 4 || i === 12) noise(0.12, 0.18, 2500, 0.8, t, musG);
            if (s.drums > 1 && i % 2 === 1) noise(0.02, 0.05, 10000, 1, t, musG, 'highpass');
        }
    }
    function tick() {
        if (!song || !ctx) return;
        const spb = 60 / song.bpm / 4;
        if (nextT < ctx.currentTime - 0.5) nextT = ctx.currentTime + 0.05; // tab was asleep
        while (nextT < ctx.currentTime + 0.12) {
            try { schedule(step, nextT); } catch (e) { /* ignore */ }
            nextT += spb; step++;
        }
    }
    function playMusic(name) {
        if (!ensure() || songName === name) return;
        songName = name; song = SONGS[name] || null; step = 0;
        nextT = ctx.currentTime + 0.08;
        if (!timer) timer = setInterval(tick, 25);
    }
    function stopMusic() { song = null; songName = ''; }

    NS.Audio = {
        unlock() { ensure(); if (ctx && ctx.state === 'suspended') ctx.resume(); },
        play, playMusic, stopMusic,
        get muted() { return muted; },
        toggleMute() {
            muted = !muted; NS.Store.set('muted', muted);
            if (master) master.gain.value = muted ? 0 : 0.7;
            return muted;
        },
    };
})();
