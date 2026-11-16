/* ==========================================================================
   audio.js — фоновый плеер «White Petals by Keys of Moon»
   • пробует включиться сразу при открытии страницы;
   • если браузер блокирует автозапуск — показывает подсказку в доке,
     который исчезает после первого клика;
   • прогресс-бар с перемоткой кликом/тапом.
   ========================================================================== */
(function (window, document) {
  'use strict';

  var NB = window.NB || (window.NB = {});

  function fmt(s) {
    if (!isFinite(s) || s < 0) s = 0;
    var m = Math.floor(s / 60);
    var r = Math.floor(s % 60);
    return m + ':' + (r < 10 ? '0' : '') + r;
  }

  function Audio(el) {
    this.el = el;
    this.src = el.getAttribute('data-src');
    this.dock = el.getAttribute('data-dock') ? document.querySelector(el.getAttribute('data-dock')) : null;
    this.btn = this.dock && this.dock.querySelector('[data-audio-toggle]');
    this.bar = this.dock && this.dock.querySelector('[data-audio-bar]');
    this.fill = this.bar && this.bar.querySelector('.dock__fill');
    this.knob = this.bar && this.bar.querySelector('.dock__knob');
    this.time = this.dock && this.dock.querySelector('[data-audio-time]');
    this.tip = this.dock && this.dock.querySelector('.dock__tip');
    this.volume = parseFloat(el.getAttribute('data-volume') || '0.55');
    this.blocked = false;
    this.raf = 0;

    this.build();
    this.bind();
    this.deferAttempt();
  }

  Audio.prototype.build = function () {
    var el = this.el;
    if (!this.src) { el.src = el.getAttribute('src'); return; }
    if (el.getAttribute('src') !== this.src) el.src = this.src;
    el.volume = this.volume;
    /* трек тяжёлый, поэтому браузер не должен тянуть его вместе с картинками:
     * загрузка начинается только после события load, см. deferAttempt */
    el.preload = 'none';
    el.loop = el.hasAttribute('data-loop');
  };

  Audio.prototype.deferAttempt = function () {
    var self = this;
    var go = function () {
      self.el.preload = 'auto';
      self.attempt();
    };
    if (document.readyState === 'complete') { go(); return; }
    window.addEventListener('load', go, { once: true });
  };

  Audio.prototype.attempt = function () {
    var self = this;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { /* звук не связан с анимацией */ }
    var p = this.el.play();
    if (p && typeof p.then === 'function') {
      p.then(function () {
        self.blocked = false;
        self.setPlaying(true);
        self.hideTip();
      })['catch'](function () {
        self.blocked = true;
        self.setPlaying(false);
        self.showTip();
      });
    } else {
      this.setPlaying(!!(this.el.paused === false));
    }
    // подстраховка: если состояние неизвестно — проверяем через таймер
    window.setTimeout(function () {
      if (self.el.paused) { self.blocked = true; self.setPlaying(false); self.showTip(); }
      else self.setPlaying(true);
    }, 1200);
  };

  Audio.prototype.paint = function () {
    var el = this.el;
    var d = el.duration;
    var p = (isFinite(d) && d > 0) ? el.currentTime / d : 0;
    if (this.fill) this.fill.style.setProperty('--p', p.toFixed(4));
    if (this.knob) this.knob.style.setProperty('--p', p.toFixed(4));
    if (this.time) this.time.textContent = fmt(el.currentTime) + ' / ' + fmt(d);
    if (this.bar) this.bar.setAttribute('aria-valuenow', Math.round(p * 100));
  };

  Audio.prototype.startLoop = function () {
    var self = this;
    if (this.raf) return;
    var tick = function () {
      self.paint();
      self.raf = window.requestAnimationFrame(tick);
    };
    this.raf = window.requestAnimationFrame(tick);
  };

  Audio.prototype.stopLoop = function () {
    if (!this.raf) return;
    window.cancelAnimationFrame(this.raf);
    this.raf = 0;
  };

  Audio.prototype.play = function () {
    var self = this;
    var p = this.el.play();
    if (p && p['catch']) p['catch'](function () { self.showTip(); });
  };

  Audio.prototype.setPlaying = function (on) {
    if (this.dock) this.dock.classList.toggle('is-playing', !!on);
    if (this.btn) {
      this.btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      this.btn.setAttribute('aria-label', on ? 'Поставить музыку на паузу' : 'Включить музыку');
    }
  };

  Audio.prototype.showTip = function () {
    if (!this.tip) return;
    this.tip.classList.add('is-on');
    this.dock && this.dock.classList.add('is-blocked');
  };

  Audio.prototype.hideTip = function () {
    if (!this.tip) return;
    this.tip.classList.remove('is-on');
    this.dock && this.dock.classList.remove('is-blocked');
  };

  Audio.prototype.bind = function () {
    var self = this;
    var el = this.el;

    if (this.btn) {
      this.btn.addEventListener('click', function () {
        if (el.paused) { self.play(); } else { el.pause(); }
      });
    }

    if (this.bar) {
      var seek = function (e) {
        var r = self.bar.getBoundingClientRect();
        var x = (e.clientX != null ? e.clientX : (e.touches && e.touches[0].clientX)) - r.left;
        var ratio = Math.max(0, Math.min(1, x / r.width));
        if (isFinite(el.duration) && el.duration > 0) { el.currentTime = ratio * el.duration; self.paint(); }
      };
      var down = false;
      this.bar.addEventListener('pointerdown', function (e) {
        down = true; seek(e);
        this.bar.setPointerCapture && this.bar.setPointerCapture(e.pointerId);
        e.preventDefault();
      });
      this.bar.addEventListener('pointermove', function (e) { if (down) seek(e); });
      this.bar.addEventListener('pointerup', function () { down = false; });
      this.bar.addEventListener('pointercancel', function () { down = false; });
      this.bar.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowRight') { el.currentTime = Math.min(el.duration || 0, el.currentTime + 5); e.preventDefault(); }
        if (e.key === 'ArrowLeft') { el.currentTime = Math.max(0, el.currentTime - 5); e.preventDefault(); }
      });
      this.bar.setAttribute('tabindex', '0');
      this.bar.setAttribute('role', 'slider');
      this.bar.setAttribute('aria-label', 'Перемотка');
      this.bar.setAttribute('aria-valuemin', '0');
      this.bar.setAttribute('aria-valuemax', '100');
    }

    el.addEventListener('play', function () { self.setPlaying(true); self.hideTip(); self.startLoop(); });
    el.addEventListener('pause', function () { self.setPlaying(false); self.stopLoop(); });

    el.addEventListener('timeupdate', function () { self.paint(); });

    el.addEventListener('loadedmetadata', function () {
      self.paint();
      if (self.time) self.time.textContent = '0:00 / ' + fmt(el.duration);
    });

    el.addEventListener('error', function () {
      if (self.dock) self.dock.classList.add('is-error');
      if (self.tip) { self.tip.textContent = 'Не удалось загрузить трек'; self.tip.classList.add('is-on'); }
    });
  };

  NB.initAudio = function (el) { return new Audio(el); };
})(window, document);
