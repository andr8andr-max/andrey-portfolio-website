/* ==========================================================================
   motes.js — фоновые частицы (лепестки / искры / пылинки)
   Разметка: <div class="motes" data-motes="petal|spark|dust"></div>
   JS только создаёт элементы и рандомизирует параметры,
   анимацию берёт на себя CSS темы.
   ========================================================================== */
(function (window, document) {
  'use strict';

  var NB = window.NB || (window.NB = {});

  function rand(a, b) { return a + Math.random() * (b - a); }

  NB.initMotes = function () {
    var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    var nodes = document.querySelectorAll('[data-motes]');
    Array.prototype.forEach.call(nodes, function (host) {
      var kind = host.getAttribute('data-motes') || 'petal';
      var count = parseInt(host.getAttribute('data-count'), 10) || 0;
      if (!count) {
        count = kind === 'spark' ? 18 : kind === 'dust' ? 26 : 16;
      }
      // не плодим дубликаты при повторной инициализации
      if (host.childElementCount) return;

      for (var i = 0; i < count; i++) {
        var m = document.createElement('i');
        m.className = 'mote mote--' + kind;
        var size = kind === 'spark' ? rand(2, 5)
                 : kind === 'dust' ? rand(2, 6)
                 : rand(9, 21);

        m.style.left = rand(-4, 104) + '%';
        m.style.setProperty('--size', size.toFixed(1) + 'px');
        m.style.setProperty('--dur', rand(9, 22).toFixed(1) + 's');
        m.style.setProperty('--delay', (-rand(0, 20)).toFixed(1) + 's');
        m.style.setProperty('--dx', rand(-9, 9).toFixed(1) + 'vw');
        m.style.setProperty('--spin', Math.round(rand(-540, 540)) + 'deg');
        m.style.setProperty('--op', rand(.3, .85).toFixed(2));
        host.appendChild(m);
      }
    });
  };
})(window, document);
