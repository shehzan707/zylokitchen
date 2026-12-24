(function () {
  'use strict';

  var cfg = (window.ZyloTheme && window.ZyloTheme.promo) || {};
  var endTime = cfg.endDate ? new Date(cfg.endDate).getTime() : NaN;
  var startTime = cfg.startDate ? new Date(cfg.startDate).getTime() : NaN;

  function pad(n) {
    return String(Math.max(0, n)).padStart(2, '0');
  }

  function applyPromoState() {
    var now = Date.now();
    var active = Boolean(cfg.enabled);

    if (!isNaN(startTime) && now < startTime) {
      active = false;
    }
    if (!isNaN(endTime) && now > endTime) {
      active = false;
    }

    if (!active && cfg.hideSaleOnExpire !== false) {
      document.documentElement.classList.add('promo-expired');
    } else {
      document.documentElement.classList.remove('promo-expired');
    }

    return active;
  }

  function updateCountdowns() {
    var nodes = document.querySelectorAll('[data-promo-countdown]');
    if (!nodes.length) return;

    var active = applyPromoState();
    var now = Date.now();

    if (!active || isNaN(endTime) || now >= endTime) {
      nodes.forEach(function (el) {
        el.style.display = 'none';
      });
      return;
    }

    var diff = Math.max(0, endTime - now);
    var days = Math.floor(diff / 86400000);
    var hours = Math.floor((diff % 86400000) / 3600000);
    var mins = Math.floor((diff % 3600000) / 60000);
    var secs = Math.floor((diff % 60000) / 1000);

    nodes.forEach(function (el) {
      var d = el.querySelector('[data-cd-days]');
      var h = el.querySelector('[data-cd-hours]');
      var m = el.querySelector('[data-cd-mins]');
      var s = el.querySelector('[data-cd-secs]');
      if (d) d.textContent = pad(days) + 'd';
      if (h) h.textContent = pad(hours) + 'h';
      if (m) m.textContent = pad(mins) + 'm';
      if (s) s.textContent = pad(secs) + 's';
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    applyPromoState();
    if (cfg.showCountdown && !isNaN(endTime)) {
      updateCountdowns();
      setInterval(updateCountdowns, 1000);
    }
  });
})();
