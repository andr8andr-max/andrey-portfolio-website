/* ==========================================================================
   collage.js — фотографии «из правой стопки в стопку слева»
   Текущая фотография лежит в центре, просмотренные уходят в левую стопку,
   не просмотренные ждут в правой. Всё лицом вверх.

   Управление: стрелки, точки, клик по стопке, свайп/перетаскивание,
   клавиатура (←/→), счётчик.
   ========================================================================== */
(function (window, document) {
  'use strict';

  var NB = window.NB || (window.NB = {});

  var GAP = 7;      // шаг каскада внутри стопки
  var LAY = 5;      // вертикальный шаг каскада
  var ROT = 2.4;    // разворот верхней карточки стопки, градусы
  var STEP = 0.8;   // доворот каждой следующей
  var SHRINK = 0.045;
  var VISIBLE = 7;  // сколько карточек в стопке (5 + 4 + 1 = все 10)

  function Collage(root) {
    this.root = root;
    this.stage = root.querySelector('[data-deck-stage]');
    this.cards = Array.prototype.slice.call(this.stage.querySelectorAll('.pcard'));
    this.dots = Array.prototype.slice.call(root.querySelectorAll('[data-dots] button'));
    this.count = root.querySelector('[data-deck-count]');
    this.total = this.cards.length;
    this.index = 0;
    this.autoplay = root.getAttribute('data-autoplay') === 'on';
    this.delay = parseInt(root.getAttribute('data-interval'), 10) || 5000;
    this.pile = 0;
    this.timer = 0;
    this.drag = null;
    this.visible = false;

    this.bind();
    this.measure();
    this.layout();
  }

  /* ---------------- раскладка ---------------- */

  Collage.prototype.measure = function () {
    var w = this.stage.clientWidth || window.innerWidth || 1;
    var cw = 0;
    for (var i = 0; i < this.cards.length; i++) {
      cw = Math.max(cw, this.cards[i].offsetWidth || 0);
    }
    if (!cw) cw = Math.min(320, w * 0.62);
    var shift = parseFloat(
      getComputedStyle(this.root).getPropertyValue('--pile-shift')
    );
    if (!isFinite(shift) || shift <= 0) shift = 0.78;
    var free = Math.max(0, w / 2 - cw / 2 - 8);
    this.pile = Math.max(10, Math.min(free * shift, cw * 0.98));
  };

  Collage.prototype.place = function (card, x, y, rot, sc, depth, visible, top) {
    card.style.setProperty('--x', x.toFixed(1) + 'px');
    card.style.setProperty('--y', y.toFixed(1) + 'px');
    card.style.setProperty('--rot', rot.toFixed(2) + 'deg');
    card.style.setProperty('--sc', sc.toFixed(3));
    /* порядок рисуем только через z-index, без 3D — центральная карточка
       гарантированно сверху обеих стопок */
    card.style.zIndex = String(top ? 900 : 100 - Math.round(depth));
    card.style.visibility = visible ? 'visible' : 'hidden';
    card.style.pointerEvents = top ? 'auto' : 'none';
  };

  Collage.prototype.layout = function () {
    if (!this.pile) this.measure();
    var self = this;
    var pile = this.pile;

    this.cards.forEach(function (card, i) {
      if (i === self.index) {
        self.place(card, 0, 0, 0, 1, 0, true, true);
        card.classList.add('is-front');
        card.setAttribute('aria-hidden', 'false');
        return;
      }

      card.classList.remove('is-front');
      card.setAttribute('aria-hidden', 'true');

      /* Круговая раскладка: карточки поровну делятся на две стопки, поэтому
         ВСЕ фотографии видны всегда — и слева, и справа от текущей. */
      var total = self.total;
      var rel = ((i - self.index) % total + total) % total;  // 1..total-1
      var half = Math.ceil((total - 1) / 2);                // 5 при 11 фото
      var back = rel > half;
      var k = back ? total - rel : rel;                    // 1 — верхняя в стопке
      var dir = back ? -1 : 1;
      var sgn = k % 2 ? 1 : -1;                            // лёгкий веер

      self.place(
        card,
        dir * (pile + (k - 1) * GAP),
        (k - 1) * LAY + sgn * 2,
        dir * (ROT + (k - 1) * STEP) * (k === 1 ? 1 : (k % 2 ? 1 : -1)),
        1 - (k - 1) * SHRINK,
        k,
        k <= VISIBLE,                                  // все фото видны
        false
      );
    });

    this.dots.forEach(function (d, i) {
      d.setAttribute('aria-current', i === self.index ? 'true' : 'false');
    });

    if (this.count) {
      this.count.textContent = (this.index + 1) + ' / ' + self.total;
    }
  };

  /* ---------------- навигация ---------------- */

  Collage.prototype.setIndex = function (i, fromUser) {
    var prev = this.index;
    this.index = ((i % this.total) + this.total) % this.total;
    if (prev !== this.index && fromUser) this.onChange(this.index, prev);
    this.layout();
  };

  Collage.prototype.onChange = function (next, prev) { /* точка расширения */ };

  /* ---------------- события ---------------- */

  Collage.prototype.bind = function () {
    var self = this;

    this.root.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-deck-prev], [data-deck-next]');
      if (btn) {
        e.preventDefault();
        self.setIndex(self.index + (btn.hasAttribute('data-deck-next') ? 1 : -1), true);
        return;
      }
      var dot = e.target.closest('[data-dots] button');
      if (dot) {
        e.preventDefault();
        self.setIndex(Array.prototype.indexOf.call(self.dots, dot), true);
        return;
      }
      var card = e.target.closest('.pcard');
      if (card && !self.drag) {
        var i = self.cards.indexOf(card);
        if (i !== self.index) self.setIndex(i, true);
      }
    });

    /* перетаскивание / свайп */
    var onDown = function (e) {
      if (e.button != null && e.button !== 0) return;
      if (e.target.closest('[data-deck-prev],[data-deck-next],[data-dots]')) return;
      self.drag = { x0: e.clientX, y0: e.clientY, dx: 0, axis: null, moved: false };
    };

    var onMove = function (e) {
      if (!self.drag) return;
      var dx = e.clientX - self.drag.x0;
      var dy = e.clientY - self.drag.y0;

      if (self.drag.axis === null) {
        if (Math.abs(dx) > 6 || Math.abs(dy) > 6) {
          self.drag.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
          self.drag.moved = true;
        } else return;
      }
      if (self.drag.axis === 'y') return;

      self.drag.dx = dx;
      self.stage.style.setProperty('--dragx', (dx * 0.16).toFixed(1) + 'px');
      self.stage.style.setProperty('--dragr', Math.max(-7, Math.min(7, dx * 0.014)).toFixed(2) + 'deg');
    };

    var onUp = function () {
      if (!self.drag) return;
      var dx = self.drag.dx, moved = self.drag.moved;
      self.drag = null;
      self.stage.classList.remove('is-drag');
      self.stage.style.setProperty('--dragx', '0px');
      self.stage.style.setProperty('--dragr', '0deg');
      if (!moved) return;
      var w = self.stage.clientWidth || 1;
      if (Math.abs(dx) > Math.min(70, w * 0.08)) {
        self.setIndex(self.index + (dx < 0 ? 1 : -1), true);
      }
    };

    this.stage.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);

    /* клавиатура */
    if (!this.stage.hasAttribute('tabindex')) this.stage.setAttribute('tabindex', '0');
    this.stage.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { e.preventDefault(); self.setIndex(self.index + 1, true); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); self.setIndex(self.index - 1, true); }
    });

    /* пересчёт при изменении ширины */
    var t = 0;
    var relayout = function () {
      window.clearTimeout(t);
      t = window.setTimeout(function () { self.measure(); self.layout(); }, 120);
    };
    window.addEventListener('resize', relayout, { passive: true });
    window.addEventListener('orientationchange', relayout);
    if (window.ResizeObserver) new ResizeObserver(relayout).observe(this.stage);

    /* автопрокрутка */
    if (this.autoplay) {
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (en) {
          self.visible = en[0].isIntersecting;
          if (self.visible) self.schedule(); else self.pause();
        }, { threshold: 0.3 }).observe(this.root);
      } else {
        this.visible = true;
        this.schedule();
      }
    }
  };

  Collage.prototype.schedule = function () {
    var self = this;
    this.pause();
    if (!this.autoplay) return;
    this.timer = window.setTimeout(function () {
      if (self.visible && !document.hidden) self.setIndex(self.index + 1, true);
      self.schedule();
    }, this.delay);
  };

  Collage.prototype.pause = function () {
    if (this.timer) { window.clearTimeout(this.timer); this.timer = 0; }
  };

  NB.initCollage = function (root) { return new Collage(root); };
})(window, document);
