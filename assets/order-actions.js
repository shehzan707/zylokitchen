(function (root) {
  'use strict';

  var PENDING_KEY = 'zylo_order_requests_v1';
  var MAX_RETURN_BUSINESS_DAYS = 10;

  function calculateBusinessDays(fromDate, toDate) {
    var start = new Date(fromDate);
    var end = new Date(toDate);
    if (isNaN(start.getTime()) || isNaN(end.getTime()) || end < start) return -1;

    var cur = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()));
    var target = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate()));
    var count = 0;

    while (cur < target) {
      cur.setUTCDate(cur.getUTCDate() + 1);
      var day = cur.getUTCDay();
      if (day !== 0 && day !== 6) count += 1;
    }
    return count;
  }

  function isReturnEligible(deliveredAtIso, nowMs, maxDays) {
    if (!deliveredAtIso) return false;
    var limit = typeof maxDays === 'number' ? maxDays : MAX_RETURN_BUSINESS_DAYS;
    var now = typeof nowMs === 'number' ? nowMs : Date.now();
    var bdays = calculateBusinessDays(deliveredAtIso, now);
    return bdays >= 0 && bdays <= limit;
  }

  function isCancellationAllowed(opts) {
    if (!opts) return false;
    return !opts.shipped && !opts.cancelled && !opts.cancellationRequested;
  }

  function readPending() {
    try {
      var raw = root.localStorage.getItem(PENDING_KEY);
      var parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function writePending(list) {
    try {
      root.localStorage.setItem(PENDING_KEY, JSON.stringify(list));
      return true;
    } catch (e) {
      return false;
    }
  }

  function makeKey(type, orderName, productName) {
    return String(type || '').toLowerCase().trim() + '|' +
      String(orderName || '').toLowerCase().trim() + '|' +
      String(productName || '').toLowerCase().trim();
  }

  function hasDuplicateRequest(type, orderName, productName) {
    var key = makeKey(type, orderName, productName);
    return readPending().some(function (item) { return item.key === key; });
  }

  function recordPendingRequest(entry) {
    var list = readPending();
    var key = makeKey(entry.type, entry.order, entry.product);
    if (list.some(function (x) { return x.key === key; })) {
      return { ok: false, duplicate: true };
    }
    list.unshift({
      key: key,
      type: entry.type,
      order: entry.order,
      product: entry.product,
      createdAt: new Date().toISOString()
    });
    writePending(list.slice(0, 50));
    return { ok: true, duplicate: false };
  }

  var api = {
    MAX_RETURN_BUSINESS_DAYS: MAX_RETURN_BUSINESS_DAYS,
    calculateBusinessDays: calculateBusinessDays,
    isReturnEligible: isReturnEligible,
    isCancellationAllowed: isCancellationAllowed,
    hasDuplicateRequest: hasDuplicateRequest,
    recordPendingRequest: recordPendingRequest,
    makeKey: makeKey
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.ZyloOrderActions = api;
  }

  if (typeof document === 'undefined') return;

  function applyReturnEligibility() {
    document.querySelectorAll('[data-return-eligibility]').forEach(function (el) {
      var deliveredAt = el.getAttribute('data-delivered-at');
      var status = (el.getAttribute('data-shipment-status') || '').toLowerCase();
      var alreadyRequested = el.getAttribute('data-return-requested') === 'true';
      var btn = el.querySelector('[data-return-btn]');
      var note = el.querySelector('[data-return-note]');

      if (alreadyRequested) {
        if (btn) btn.style.display = 'none';
        if (note) note.textContent = 'Return already requested.';
        return;
      }

      if (status !== 'delivered' || !deliveredAt) {
        if (btn) btn.style.display = 'none';
        return;
      }

      if (isReturnEligible(deliveredAt, Date.now(), MAX_RETURN_BUSINESS_DAYS)) {
        if (btn) btn.style.display = 'inline-flex';
        if (note) note.textContent = 'Eligible for return (within 10 business days of delivery).';
      } else {
        if (btn) btn.style.display = 'none';
        if (note) note.textContent = 'The 10 business-day return window has ended. Statutory consumer rights still apply.';
      }
    });
  }

  function prefillFromQuery() {
    var form = document.getElementById('OrderRequestForm');
    if (!form) return;
    var params = new URLSearchParams(window.location.search);
    var reqType = (params.get('type') || '').toLowerCase();
    var typeSel = document.getElementById('ReqType');
    if (typeSel && reqType) {
      if (reqType === 'cancellation' || reqType === 'cancel') typeSel.value = 'Cancellation';
      else if (reqType === 'return') typeSel.value = 'Return';
      else if (reqType === 'exchange') typeSel.value = 'Exchange';
    }
    ['order', 'product', 'qty', 'email', 'name'].forEach(function (k) {
      var v = params.get(k);
      var f = form.querySelector('[data-prefill="' + k + '"]');
      if (v && f) f.value = v;
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    applyReturnEligibility();
    prefillFromQuery();

    var form = document.getElementById('OrderRequestForm');
    if (form) {
      form.addEventListener('submit', function (e) {
        var typeVal = (document.getElementById('ReqType') || {}).value || '';
        var orderVal = (document.getElementById('ReqOrderNumber') || {}).value || '';
        var prodVal = (document.getElementById('ReqProductName') || {}).value || '';
        var dupWarn = document.getElementById('ReqDuplicateWarning');

        if (hasDuplicateRequest(typeVal, orderVal, prodVal)) {
          e.preventDefault();
          if (dupWarn) {
            dupWarn.textContent = 'A ' + typeVal.toLowerCase() + ' request for ' + prodVal + ' on order ' + orderVal + ' was already submitted from this browser.';
            dupWarn.style.display = 'block';
          }
          return;
        }

        recordPendingRequest({ type: typeVal, order: orderVal, product: prodVal });
      });
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
