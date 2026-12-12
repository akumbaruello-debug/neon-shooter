/**
 * NEON SHOOTER — bootstrap: canvas scaling and the main loop.
 */
(function () {
    'use strict';
    const NS = window.NS;
    const canvas = document.getElementById('game');
    const ctx = canvas.getContext('2d');
    canvas.width = NS.CW; canvas.height = NS.CH;

    function fit() {
        const k = Math.min(window.innerWidth / NS.CW, window.innerHeight / NS.CH);
        canvas.style.width = Math.floor(NS.CW * k) + 'px';
        canvas.style.height = Math.floor(NS.CH * k) + 'px';
    }
    window.addEventListener('resize', fit);
    fit();

    NS.Input.bind(window);
    canvas.addEventListener('mousedown', () => NS.Audio.unlock());
    NS.Game.init();

    let last = 0;
    function frame(ts) {
        const dt = last ? Math.min(0.05, (ts - last) / 1000) : 1 / 60;
        last = ts;
        // two sub-steps on slow frames keeps fast bullets from tunnelling
        if (dt > 1 / 50) { NS.Game.update(dt / 2); NS.Game.update(dt / 2); }
        else NS.Game.update(dt);
        NS.Input.endFrame();
        NS.UI.render(ctx);
        requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
})();
