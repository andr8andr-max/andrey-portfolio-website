/* ==========================================================================
   signature.js — надпись «С Днём Рождения», которая пишется на глазах
   Три стиля:
     data-style="draw" — штрих рисуется по буквам (SVG, stroke-dashoffset)
     data-style="ink"  — рукописный посимвольный прояв (как почерк)
     data-style="type" — печатная машинка с курсором
   ========================================================================== */
(function (window, document) {
  'use strict';

  var NB = window.NB || (window.NB = {});
  var NS = 'http://www.w3.org/2000/svg';

  function reduced() {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function raf(fn) { return window.requestAnimationFrame(fn); }

  /* ------------------------------------------------------------------ */
  /*  СТИЛЬ 1: рисование штрихом                                        */
  /* ------------------------------------------------------------------ */
  function buildDraw(box, text, opts) {
    var cs = window.getComputedStyle(box);
    var fontFamily = opts.font || cs.fontFamily;
    var fontWeight = opts.weight || cs.fontWeight || '400';
    var letterSpacing = opts.letterSpacing || '0px';
    var color = opts.color || cs.color;
    var stroke = opts.stroke || color;
    var duration = opts.duration || 2600;
    var pad = 26;

    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');

    var t = document.createElementNS(NS, 'text');
    t.setAttribute('x', '0');
    t.setAttribute('y', '0');
    t.setAttribute('font-size', '100');
    t.setAttribute('letter-spacing', letterSpacing);
    t.setAttribute('xml:space', 'preserve');
    t.style.fontFamily = fontFamily;
    t.style.fontWeight = fontWeight;
    t.style.fontStyle = opts.style || 'normal';
    t.style.paintOrder = 'stroke fill';
    t.style.fill = 'transparent';
    t.style.stroke = stroke;
    t.style.strokeWidth = opts.weight2 || 1.6;
    t.style.strokeLinecap = 'round';
    t.style.strokeLinejoin = 'round';
    t.textContent = text;

    svg.appendChild(t);
    box.appendChild(svg);

    var bb = t.getBBox();
    var vw = bb.width + pad * 2;
    var vh = bb.height + pad * 2;
    svg.setAttribute('viewBox', [bb.x - pad, bb.y - pad, vw, vh].join(' '));
    svg.setAttribute('width', '100%');
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    svg.style.width = '100%';
    svg.style.height = 'auto';
    svg.style.aspectRatio = vw + ' / ' + vh;

    var len = Math.ceil(t.getComputedTextLength()) + 40;
    t.style.strokeDasharray = len;
    t.style.strokeDashoffset = len;
    t.style.transition = 'none';

    function draw() {
      /* сброс, чтобы повторное нажатие снова проигрывало штрих с начала */
      t.style.transition = 'none';
      t.style.strokeDasharray = len;
      t.style.strokeDashoffset = len;
      t.style.fill = 'transparent';
      box.removeAttribute('data-sign-state');
      void svg.getBoundingClientRect();   // reflow, чтобы transition гарантированно сработал
      raf(function () {
        t.style.transition = 'stroke-dashoffset ' + duration + 'ms cubic-bezier(.55,.06,.24,1)';
        t.style.strokeDashoffset = '0px';
      });
      window.setTimeout(function () {
        t.style.transition = 'fill 900ms ease ' + Math.round(duration * 0.62) + 'ms, stroke-width 900ms ease';
        t.style.fill = color;
      }, 60);
      window.setTimeout(function () { box.setAttribute('data-sign-state', 'done'); }, duration + 900);
      /* страховка: если кадры заблокированы (фоновая вкладка) — всё равно покажем */
      window.setTimeout(function () {
        t.style.transition = 'none';
        t.style.strokeDashoffset = '0px';
        t.style.strokeDasharray = 'none';
        t.style.fill = color;
        box.setAttribute('data-sign-state', 'done');
      }, duration + 1500);
    }

    function skip() {
      t.style.transition = 'none';
      t.style.strokeDasharray = 'none';
      t.style.strokeDashoffset = '0px';
      t.style.fill = color;
      box.setAttribute('data-sign-state', 'done');
    }

    function reset() {
      window.clearTimeout(runTimer);
      t.style.transition = 'none';
      t.style.strokeDasharray = len;
      t.style.strokeDashoffset = len;
      t.style.fill = 'transparent';
      box.removeAttribute('data-sign-state');
    }

    var PAUSE = opts.pause || 320;
    var runTimer = 0;

    /* Пауза после сброса обязательна: без неё браузер не успевает отрисовать
       пустое состояние, штрих не перезапускается и кнопка выглядит
       «нерабочей». */
    function run() {
      reset();
      runTimer = window.setTimeout(draw, PAUSE);
    }

    return { run: run, skip: skip, reset: reset };
  }

  /* ------------------------------------------------------------------ */
  /*  СТИЛЬ 2: рукописное проявление посимвольно                        */
  /* ------------------------------------------------------------------ */
  function buildInk(box, text, opts) {
    var holder = box.querySelector('.signature__text') || box;
    holder.textContent = '';
    var chars = [];
    var lines = String(text).split('\n');
    var i = 0;

    lines.forEach(function (line) {
      var row = document.createElement('span');
      row.className = 'sig-line';
      var words = line.split(' ');
      words.forEach(function (word, wi) {
        var group = document.createElement('span');
        group.className = 'word';
        for (var c = 0; c < word.length; c++) {
          var s = document.createElement('span');
          s.className = 'char';
          s.textContent = word[c];
          s.style.transitionDelay = Math.round(i * (opts.step || 58)) + 'ms';
          group.appendChild(s);
          chars.push(s);
          i++;
        }
        row.appendChild(group);
        if (wi < words.length - 1) {
          row.appendChild(document.createTextNode(' '));
          i++;
        }
      });
      holder.appendChild(row);
    });

    var step = opts.step || 58;
    var total = chars.length * step + 900;
    var PAUSE = opts.pause || 320;   /* видимая пауза перед повторным письмом */
    var timers = [];

    function later(fn, ms) {
      var id = window.setTimeout(fn, ms);
      timers.push(id);
      return id;
    }

    function reset() {
      timers.forEach(window.clearTimeout);
      timers = [];
      /* Задержки посимвольного письма на сбросе обнуляем: иначе буквы
         гаснут по очереди (с начала), за паузу успевает исчезнуть только
         начало строки, и повтор выглядит как «переписалось начало». */
      chars.forEach(function (s) {
        if (s.__t) window.cancelAnimationFrame(s.__t);
        s.classList.remove('is-on');
        s.style.transitionDelay = '0ms';
      });
      box.classList.remove('is-done');
      box.removeAttribute('data-sign-state');
    }

    function show() {
      /* Возвращаем лесенку задержек — письмо снова идёт буква за буквой */
      chars.forEach(function (s, k) { s.style.transitionDelay = Math.round(k * step) + 'ms'; });
      void holder.offsetWidth;   // reflow
      chars.forEach(function (s) {
        s.__t = raf(function () { s.classList.add('is-on'); });
      });
    }

    function run() {
      /* Сначала сбрасываем (текст гаснет целиком), потом ждём кадр: иначе
         браузер не успевает отрисовать пустое состояние, переход не
         срабатывает и повторное нажатие выглядит как «ничего не произошло». */
      reset();
      later(show, PAUSE);
      later(function () { box.setAttribute('data-sign-state', 'done'); }, PAUSE + total);
      /* страховка: если кадры заблокированы — показываем все буквы сразу */
      later(function () {
        chars.forEach(function (s) { s.classList.add('is-on'); });
        box.setAttribute('data-sign-state', 'done');
      }, PAUSE + total + 700);
    }
    function skip() {
      reset();
      chars.forEach(function (s) { s.style.transitionDelay = '0ms'; s.classList.add('is-on'); });
      box.setAttribute('data-sign-state', 'done');
    }
    return { run: run, skip: skip, reset: reset };
  }

  /* ------------------------------------------------------------------ */
  /*  СТИЛЬ 3: печатная машинка                                         */
  /* ------------------------------------------------------------------ */
  function buildType(box, text, opts) {
    var holder = box.querySelector('.signature__text') || box;
    var caret = document.createElement('span');
    caret.className = 'signature__caret';
    holder.textContent = '';
    holder.appendChild(caret);
    var i = 0;
    var timer = 0;

    function tick() {
      if (i >= text.length) {
        window.clearInterval(timer);
        box.classList.add('is-done');
        box.setAttribute('data-sign-state', 'done');
        return;
      }
      i++;
      caret.remove();
      holder.textContent = text.slice(0, i);
      holder.appendChild(caret);
    }

    function run() {
      window.clearInterval(timer);
      box.classList.remove('is-done');
      box.removeAttribute('data-sign-state');
      holder.textContent = '';
      holder.appendChild(caret);
      i = 0;
      /* пауза, чтобы «стирание» было видно перед повторным печатанием */
      window.setTimeout(function () {
        timer = window.setInterval(tick, opts.speed || 68);
      }, opts.pause || 320);
    }
    function reset() {
      window.clearInterval(timer);
      box.classList.remove('is-done');
      box.removeAttribute('data-sign-state');
      holder.textContent = '';
      holder.appendChild(caret);
      i = 0;
    }
    function skip() {
      window.clearInterval(timer);
      caret.remove();
      holder.textContent = text;
      box.classList.add('is-done');
      box.setAttribute('data-sign-state', 'done');
    }
    return { run: run, skip: skip, reset: reset };
  }

  /* ------------------------------------------------------------------ */
  /*  Публичный API                                                     */
  /* ------------------------------------------------------------------ */
  var BUILDERS = { draw: buildDraw, ink: buildInk, type: buildType };

  /* Рукописный посимвольный режим собирает строки заново из атрибута, поэтому
     разрывы из HTML в него не попадают. На узких экранах надпись «От всего
     сердца…» нужна на четыре строки, а на широких — на три, поэтому текст
     для телефона лежит в отдельном атрибуте.

     Порог берём из --sig-narrow, которую ставит CSS в своём запросе: так
     ширина хранится в одном месте и всегда совпадает с размером шрифта.
     Число 650px ниже — лишь запасной путь, если getComputedStyle недоступен. */
  function narrow() {
    var raw = '';
    try { raw = window.getComputedStyle(document.documentElement).getPropertyValue('--sig-narrow'); } catch (e) { raw = ''; }
    raw = String(raw).trim();
    if (raw) return raw === '1';
    return window.matchMedia('(max-width: 650px)').matches;
  }

  function textFor(node) {
    var mobile = node.getAttribute('data-signature-text-mobile');
    if (mobile && narrow()) return mobile;
    return node.getAttribute('data-signature-text') || '';
  }

  function Signature(node) {
    this.node = node;
    this.style = node.getAttribute('data-style') || 'ink';
    this.text = textFor(node);
    this.opts = {
      step: parseInt(node.getAttribute('data-step'), 10) || 58,
      speed: parseInt(node.getAttribute('data-speed'), 10) || 68,
      duration: parseInt(node.getAttribute('data-duration'), 10) || 2600,
      stroke: node.getAttribute('data-stroke') || null,
      weight: node.getAttribute('data-weight') || null,
      letterSpacing: node.getAttribute('data-letterspacing') || null,
      weight2: node.getAttribute('data-stroke-width') || null,
      font: node.getAttribute('data-font') || null,
      style: node.getAttribute('data-font-style') || null,
      color: node.getAttribute('data-color') || null
    };
    this.builder = (BUILDERS[this.style] || buildInk)(node, this.text, this.opts);
    this.played = false;
    node.classList.add('is-ready');
  }

  Signature.prototype.play = function () {
    if (this.played) return;
    this.played = true;
    this.node.classList.add('is-run');
    if (reduced()) this.builder.skip();
    else this.builder.run();
  };

  Signature.prototype.replay = function () {
    var node = this.node;
    node.classList.remove('is-run');
    if (this.builder.reset) this.builder.reset();
    this.played = false;
    window.setTimeout(this.play.bind(this), 60);
  };

  /* Текст надписи разный для узкого и широкого экрана, поэтому при растяжке
     окна он должен меняться сразу, а не после перезагрузки страницы. */
  Signature.prototype.setText = function (text) {
    if (text === this.text) return false;
    if (this.builder && this.builder.reset) this.builder.reset();
    this.text = text;
    this.builder = (BUILDERS[this.style] || buildInk)(this.node, text, this.opts);
    var was = this.played;
    this.played = false;
    if (was) this.play();
    return true;
  };

  Signature.prototype.reflow = function () {
    return this.setText(textFor(this.node));
  };

  Signature.prototype.watchResize = function () {
    var self = this;
    var last = narrow();
    var timer = 0;
    window.addEventListener('resize', function () {
      window.clearTimeout(timer);
      timer = window.setTimeout(function () {
        var now = narrow();
        if (now === last) return;
        last = now;
        self.reflow();
      }, 160);
    }, { passive: true });
  };

  NB.initSignature = function (node) { return new Signature(node); };
})(window, document);
