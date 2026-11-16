/* ==========================================================================
   confetti.js — лёгкая конфетти-система на Canvas 2D (без библиотек)
   NB.confetti.burst(x, y, opts) / .cannons() / .rain() / .celebrate()
   ========================================================================== */
(function (window, document) {
  'use strict';

  var NB = window.NB || (window.NB = {});

  var MAX_PARTICLES = 760;
  var GRAVITY = 0.135;
  var DRAG = 0.988;
  var FLOOR_FLIP = 0.86;

  var cv = null;
  var ctx = null;
  var parts = [];
  var raf = 0;
  var dpr = 1;
  var W = 0;
  var H = 0;
  var palette = ['#c1121f', '#b8963f', '#e2cd94', '#f6f2ea', '#1a1712'];
  var reduced = false;
  var round = false;

  function rand(a, b) { return a + Math.random() * (b - a); }
  function pick(arr) { return arr[(Math.random() * arr.length) | 0]; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  function mount(canvas) {
    cv = canvas;
    ctx = cv.getContext('2d');
    round = canvas.getAttribute('data-round') === '1';
    readPalette();
    resize();
    window.addEventListener('resize', resize, { passive: true });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stop(); else if (parts.length) loop();
    });
  }

  function readPalette() {
    if (!cv) return;
    var raw = cv.getAttribute('data-colors') || '';
    var list = raw.split(/[,\s]+/).filter(Boolean);
    if (list.length) palette = list;
  }

  function resize() {
    if (!cv) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
    cv.style.width = W + 'px';
    cv.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function make(x, y, cfg) {
    var shape = round ? 'dot' : (cfg.shape || (Math.random() < 0.72 ? 'ribbon' : 'dot'));
    var size = cfg.size || (round ? rand(5, 12) : rand(6, 13));
    return {
      x: x,
      y: y,
      vx: cfg.vx !== undefined ? cfg.vx : rand(-1, 1) * (cfg.spread || 7.5),
      vy: cfg.vy !== undefined ? cfg.vy : rand(-1, 1) * (cfg.spread || 7.5) - rand(1, 4.5),
      w: shape === 'ribbon' ? size * rand(0.42, 0.72) : size * rand(0.5, 1),
      h: shape === 'ribbon' ? size * rand(1.5, 2.9) : size,
      rot: rand(0, Math.PI * 2),
      vr: rand(-0.22, 0.22),
      flip: Math.random() * Math.PI * 2,
      vf: rand(0.09, 0.28),
      color: cfg.color || pick(palette),
      shape: shape,
      alpha: 1,
      fade: cfg.fade || rand(0.0055, 0.014),
      sway: rand(0.4, 1.5),
      phase: rand(0, Math.PI * 2),
      drag: cfg.drag || DRAG
    };
  }

  function add(p) {
    if (parts.length >= MAX_PARTICLES) parts.shift();
    parts.push(p);
  }

  /* ---------- публичные сценарии ---------- */

  function burst(x, y, cfg) {
    cfg = cfg || {};
    var n = clamp(cfg.count || 70, 1, 320);
    for (var i = 0; i < n; i++) {
      var a = (Math.PI * 2 * i) / n + rand(-0.25, 0.25);
      var sp = rand(cfg.minSpeed || 3.5, cfg.maxSpeed || 12.5);
      add(make(x, y, {
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - rand(0, 2),
        color: cfg.color,
        shape: cfg.shape,
        size: cfg.size,
        spread: 0,
        drag: cfg.drag
      }));
    }
    start();
  }

  function cannon(color) {
    if (!W) resize();
    var y = H * rand(0.82, 0.96);
    [-1, 1].forEach(function (dir) {
      for (var i = 0; i < 58; i++) {
        add(make(W * (dir < 0 ? -0.02 : 1.02), y, {
          vx: dir * rand(7, 16),
          vy: rand(-15, -6),
          color: color,
          spread: 0.6,
          drag: 0.984,
          fade: rand(0.004, 0.009)
        }));
      }
    });
    start();
  }

  function rain(count) {
    if (!W) resize();
    var n = clamp(count || 110, 10, 300);
    for (var i = 0; i < n; i++) {
      add(make(rand(0, W), rand(-H * 0.4, -10), {
        vx: rand(-1.2, 1.2),
        vy: rand(1, 3.4),
        spread: 0,
        color: pick(palette),
        size: rand(5, 12)
      }));
    }
    start();
  }

  function celebrate(opts) {
    opts = opts || {};
    if (reduced) { softFlash(opts); return; }
    burst(W / 2, H * 0.42, { count: opts.count || 110 });
    setTimeout(function () { cannon(); }, 240);
    if (opts.rain !== false) setTimeout(function () { rain(120); }, 520);
  }

  /* Очень бережный режим для prefers-reduced-motion */
  function softFlash() {
    burst(W / 2, H * 0.45, { count: 26, minSpeed: 1.6, maxSpeed: 4.5, fade: 0.05 });
  }

  /* ---------- цикл ---------- */

  function start() { if (!raf) loop(); }

  function stop() {
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    ctx && ctx.clearRect(0, 0, W, H);
  }

  function loop() {
    ctx.clearRect(0, 0, W, H);
    ctx.save();

    for (var i = parts.length - 1; i >= 0; i--) {
      var p = parts[i];

      p.phase += 0.06;
      p.vy += GRAVITY * p.sway;
      p.vx *= p.drag;
      p.vy *= p.drag;
      p.vx += Math.sin(p.phase) * 0.14;

      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vr;
      p.flip += p.vf;

      if (p.y > H + 60 || p.x < -120 || p.x > W + 120) {
        parts.splice(i, 1);
        continue;
      }

      p.alpha -= p.fade;
      if (p.alpha <= 0) { parts.splice(i, 1); continue; }

      var flip = Math.cos(p.flip);
      ctx.save();
      ctx.globalAlpha = clamp(p.alpha, 0, 1);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;

      if (p.shape === 'dot') {
        ctx.beginPath();
        ctx.ellipse(0, 0, p.w * 0.5 * Math.abs(flip), p.h * 0.5, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.scale(1, Math.max(0.16, Math.abs(flip)) * FLOOR_FLIP + 0.16);
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      }
      ctx.restore();
    }

    ctx.restore();

    if (parts.length) {
      raf = requestAnimationFrame(loop);
    } else {
      raf = 0;
      ctx.clearRect(0, 0, W, H);
    }
  }

  NB.confetti = {
    init: function (canvas) {
      if (!canvas) return;
      reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      mount(canvas);
    },
    burst: burst,
    cannon: cannon,
    rain: rain,
    celebrate: celebrate
  };
})(window, document);
