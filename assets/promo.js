(function () {
  'use strict';

  var cfg = (window.ZyloTheme && window.ZyloTheme.promo) || {};
  var endTime = cfg.endDate ? new Date(cfg.endDate).getTime() : NaN;
  var startTime = cfg.startDate ? new Date(cfg.startDate).getTime() : NaN;
  var timerId = null;

  function pad(n) {
    return String(Math.max(0, Math.floor(n))).padStart(2, '0');
  }

  function isPromoActive(nowMs) {
    var now = typeof nowMs === 'number' ? nowMs : Date.now();
    var active = Boolean(cfg.enabled);

    if (!isNaN(startTime) && now < startTime) active = false;
    if (!isNaN(endTime) && now >= endTime) active = false;

    return active;
  }

  function applyPromoState() {
    var active = isPromoActive();
    if (!active && cfg.hideSaleOnExpire !== false) {
      document.documentElement.classList.add('promo-expired');
    } else {
      document.documentElement.classList.remove('promo-expired');
    }
    return active;
  }

  function updateCountdowns() {
    var nodes = document.querySelectorAll('[data-promo-countdown]');
    var active = applyPromoState();
    var now = Date.now();

    if (!active || isNaN(endTime) || now >= endTime) {
      nodes.forEach(function (el) {
        el.style.display = 'none';
      });
      if (timerId) {
        clearInterval(timerId);
        timerId = null;
      }
      return;
    }

    var diff = Math.max(0, endTime - now);
    var days = Math.floor(diff / 86400000);
    var hours = Math.floor((diff % 86400000) / 3600000);
    var mins = Math.floor((diff % 3600000) / 60000);
    var secs = Math.floor((diff % 60000) / 1000);

    nodes.forEach(function (el) {
      var isTile = el.getAttribute('data-cd-format') === 'tile';
      var d = el.querySelector('[data-cd-days]');
      var h = el.querySelector('[data-cd-hours]');
      var m = el.querySelector('[data-cd-mins]');
      var s = el.querySelector('[data-cd-secs]');
      if (d) d.textContent = isTile ? pad(days) : pad(days) + 'd';
      if (h) h.textContent = isTile ? pad(hours) : pad(hours) + 'h';
      if (m) m.textContent = isTile ? pad(mins) : pad(mins) + 'm';
      if (s) s.textContent = isTile ? pad(secs) : pad(secs) + 's';
    });
  }

  window.ZyloPromo = {
    isActive: isPromoActive,
    apply: applyPromoState,
    update: updateCountdowns,
    getEndTime: function () { return endTime; }
  };

  document.addEventListener('DOMContentLoaded', function () {
    applyPromoState();
    if (cfg.showCountdown && !isNaN(endTime)) {
      updateCountdowns();
      if (isPromoActive()) {
        timerId = setInterval(updateCountdowns, 1000);
      }
    }
  });
})();
