/* ==========================================================================
   main.js — сборка страницы: интеракции, появления, запуск модулей
   ========================================================================== */
(function (window, document) {
  'use strict';

  var NB = window.NB || (window.NB = {});

  function ready(fn) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn);
    else fn();
  }

  function reduced() {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  ready(function () {

    /* ---------------- прогресс чтения ---------------- */
    (function progress() {
      var bar = document.querySelector('[data-progress]');
      if (!bar) return;
      var ticking = false;
      var update = function () {
        var h = document.documentElement.scrollHeight - window.innerHeight;
        var p = h > 0 ? Math.min(1, Math.max(0, window.scrollY / h)) : 0;
        bar.style.transform = 'scaleX(' + p.toFixed(4) + ')';
        ticking = false;
      };
      window.addEventListener('scroll', function () {
        if (!ticking) { ticking = true; window.requestAnimationFrame(update); }
      }, { passive: true });
      update();
    })();

    /* ---------------- залипающая шапка ---------------- */
    (function topbar() {
      var bar = document.querySelector('[data-topbar]');
      if (!bar) return;
      var last = false;
      var onScroll = function () {
        var stuck = window.scrollY > 40;
        if (stuck !== last) { last = stuck; bar.classList.toggle('is-stuck', stuck); }
      };
      window.addEventListener('scroll', onScroll, { passive: true });
      onScroll();
    })();

    /* ---------------- появление блоков ---------------- */
    (function reveal() {
      var items = document.querySelectorAll('.reveal');
      if (!items.length) return;

      /* авто-ступенчатая задержка внутри групп */
      document.querySelectorAll('[data-stagger]').forEach(function (group) {
        var step = parseInt(group.getAttribute('data-stagger'), 10) || 90;
        Array.prototype.forEach.call(group.children, function (child, i) {
          child.style.setProperty('--rd', (i * step) + 'ms');
        });
      });

      if (!('IntersectionObserver' in window) || reduced()) {
        items.forEach(function (el) { el.classList.add('is-in'); });
        return;
      }

      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-in');
          io.unobserve(entry.target);
        });
      }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });

      items.forEach(function (el) { io.observe(el); });

      /* страховка: если наблюдатель почему-то не сработал — показываем вручную */
      var guard = window.setInterval(function () {
        var left = 0;
        items.forEach(function (el) {
          if (el.classList.contains('is-in')) return;
          var b = el.getBoundingClientRect();
          if (b.top < window.innerHeight * 0.92 && b.bottom > 0) el.classList.add('is-in');
          else left++;
        });
        if (!left) window.clearInterval(guard);
      }, 500);
    })();

    /* ---------------- конфетти ---------------- */
    NB.confetti.init(document.querySelector('[data-confetti]'));

    var celebrate = function (opts) {
      NB.confetti.celebrate(opts || {});
    };

    document.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-celebrate]');
      if (!btn) return;
      e.preventDefault();
      var r = btn.getBoundingClientRect();
      var opts = {};
      if (btn.hasAttribute('data-origin')) {
        opts.origin = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      }
      celebrate(opts);
      if (btn.hasAttribute('data-cheer')) showCheer();
    });

    /* праздник при первом появлении блока поздравления */
    (function autoCelebrate() {
      var target = document.querySelector('[data-celebrate-on-view]');
      if (!target || reduced()) return;
      if (!('IntersectionObserver' in window)) return;
      var done = false;
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting || done) return;
          done = true;
          io.disconnect();
          window.setTimeout(function () { celebrate(); }, 420);
        });
      }, { threshold: 0.55 });
      io.observe(target);
    })();

    /* оверлей «Ура!» */
    function showCheer() {
      var cheer = document.querySelector('[data-cheer-overlay]');
      if (!cheer) return;
      cheer.classList.add('is-on');
      cheer.setAttribute('aria-hidden', 'false');
      var close = function () {
        cheer.classList.remove('is-on');
        cheer.setAttribute('aria-hidden', 'true');
        window.removeEventListener('keydown', onKey);
      };
      var onKey = function (e) { if (e.key === 'Escape') close(); };
      window.setTimeout(function () { window.addEventListener('keydown', onKey); }, 100);
      if (cheer.dataset.bound) return;
      cheer.dataset.bound = '1';
      cheer.addEventListener('click', function (e) {
        if (e.target === cheer || e.target.closest('[data-cheer-close]')) close();
      });
    }
    NB.showCheer = showCheer;

    /* ---------------- пишущаяся надпись ---------------- */
    (function signatures() {
      var nodes = document.querySelectorAll('[data-signature]');
      var instances = [];

      Array.prototype.forEach.call(nodes, function (node) {
        var sig = NB.initSignature(node);
        sig.watchResize();
        instances.push(sig);

        if (!('IntersectionObserver' in window)) { sig.play(); return; }
        var io = new IntersectionObserver(function (entries) {
          entries.forEach(function (entry) {
            if (!entry.isIntersecting) return;
            sig.play();
            io.disconnect();
          });
        }, { threshold: 0.55 });
        io.observe(node);
      });

      /* страховка: надпись должна проявиться, даже если наблюдатель молчит */
      var guard = window.setInterval(function () {
        var left = 0;
        instances.forEach(function (sig) {
          if (sig.played) return;
          var b = sig.node.getBoundingClientRect();
          if (b.top < window.innerHeight * 0.92 && b.bottom > 0) sig.play();
          else left++;
        });
        if (!left) window.clearInterval(guard);
      }, 500);

      /* перезапуск по кнопке «написать ещё раз» */
      document.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-signature-replay]');
        if (!btn) return;
        e.preventDefault();
        var target = btn.getAttribute('data-signature-replay');
        instances.forEach(function (sig) {
          if (!target || sig.node.id === target) sig.replay();
        });
        if (!reduced()) NB.confetti.burst(
          window.innerWidth / 2,
          (btn.getBoundingClientRect().top || window.innerHeight / 2),
          { count: 40 }
        );
      });
    })();

    /* ---------------- коллаж ---------------- */
    Array.prototype.forEach.call(document.querySelectorAll('[data-deck]'), function (root) {
      if (root.querySelectorAll('.pcard').length) NB.initCollage(root);
    });

    /* ---------------- фоновые частицы ---------------- */
    NB.initMotes();

    /* ---------------- музыка ---------------- */
    var audioEl = document.querySelector('[data-audio]');
    if (audioEl) NB.initAudio(audioEl);

    /* ---------------- плавная прокрутка по якорям ---------------- */
    document.addEventListener('click', function (e) {
      var a = e.target.closest('a[href^="#"]');
      if (!a) return;
      var id = a.getAttribute('href');
      if (id === '#' || id.length < 2) return;
      var target = document.querySelector(id);
      if (!target) return;
      e.preventDefault();
      target.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' });
    });

    /* ---------------- год в подвале ---------------- */
    document.querySelectorAll('[data-year]').forEach(function (el) {
      el.textContent = new Date().getFullYear();
    });
  });
})(window, document);
