(function () {
  'use strict';

  function toast(message) {
    var region = document.getElementById('ToastRegion');
    if (!region) return;
    var el = document.createElement('div');
    el.className = 'toast';
    el.textContent = message;
    region.appendChild(el);
    setTimeout(function () {
      el.remove();
    }, 2800);
  }
  window.ZyloToast = toast;

  function closeOverlays() {
    document.querySelectorAll('.drawer.is-open, .search-modal.is-open, .lightbox.is-open').forEach(function (el) {
      el.classList.remove('is-open');
      el.setAttribute('aria-hidden', 'true');
    });
    var overlay = document.getElementById('DrawerOverlay');
    if (overlay) {
      overlay.classList.remove('is-open');
      overlay.setAttribute('aria-hidden', 'true');
    }
    document.body.style.overflow = '';
  }

  function openDrawer(id) {
    var drawer = document.getElementById(id);
    if (!drawer) return;
    closeOverlays();
    var overlay = document.getElementById('DrawerOverlay');
    drawer.classList.add('is-open');
    drawer.setAttribute('aria-hidden', 'false');
    if (overlay) {
      overlay.classList.add('is-open');
      overlay.setAttribute('aria-hidden', 'false');
    }
    document.body.style.overflow = 'hidden';
  }

  window.ZyloOverlays = { openDrawer: openDrawer, closeAll: closeOverlays };

  document.addEventListener('click', function (e) {
    var openBtn = e.target.closest('[data-open-drawer]');
    if (openBtn) {
      e.preventDefault();
      openDrawer(openBtn.getAttribute('data-open-drawer'));
      return;
    }

    var closeBtn = e.target.closest('[data-close-drawer], #DrawerOverlay');
    if (closeBtn) {
      closeOverlays();
      return;
    }

    var openSearch = e.target.closest('[data-open-search]');
    if (openSearch) {
      e.preventDefault();
      var modal = document.getElementById('SearchModal');
      if (modal) {
        closeOverlays();
        var overlay = document.getElementById('DrawerOverlay');
        modal.classList.add('is-open');
        modal.setAttribute('aria-hidden', 'false');
        if (overlay) {
          overlay.classList.add('is-open');
          overlay.setAttribute('aria-hidden', 'false');
        }
        var input = modal.querySelector('input[type="search"]');
        if (input) setTimeout(function () { input.focus(); }, 100);
      }
      return;
    }

    /* PDP Thumbnail switch */
    var thumb = e.target.closest('[data-media-thumb]');
    if (thumb) {
      var targetId = thumb.getAttribute('data-media-target');
      document.querySelectorAll('[data-media-panel]').forEach(function (panel) {
        panel.style.display = panel.getAttribute('data-media-panel') === targetId ? 'block' : 'none';
      });
      document.querySelectorAll('[data-media-thumb]').forEach(function (t) {
        t.classList.toggle('is-active', t === thumb);
      });
      return;
    }

    /* PDP Quantity +/- */
    var pdpQty = e.target.closest('[data-qty-step]');
    if (pdpQty) {
      var wrap = pdpQty.closest('.qty-selector');
      var input = wrap && wrap.querySelector('input');
      if (input) {
        var next = Math.max(1, Number(input.value || 1) + Number(pdpQty.getAttribute('data-qty-step')));
        input.value = String(next);
      }
      return;
    }

    /* Bulk tier select */
    var tierBtn = e.target.closest('[data-bulk-qty]');
    if (tierBtn) {
      var qty = Number(tierBtn.getAttribute('data-bulk-qty'));
      var qtyInput = document.getElementById('ProductQtyInput');
      if (qtyInput && qty > 0) {
        qtyInput.value = String(qty);
      }
      document.querySelectorAll('[data-bulk-qty]').forEach(function (b) {
        b.classList.toggle('is-active', b === tierBtn);
      });
      return;
    }

    /* Lightbox zoom */
    var zoomTrigger = e.target.closest('[data-zoom-src]');
    if (zoomTrigger) {
      var lb = document.getElementById('ProductLightbox');
      var lbImg = document.getElementById('ProductLightboxImg');
      if (lb && lbImg) {
        lbImg.src = zoomTrigger.getAttribute('data-zoom-src');
        lb.classList.add('is-open');
      }
      return;
    }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeOverlays();
  });

  /* Predictive Search */
  var searchTimer;
  document.addEventListener('input', function (e) {
    var input = e.target.closest('[data-predictive-search-input]');
    if (!input) return;
    var resultsEl = document.getElementById('PredictiveSearchResults');
    if (!resultsEl) return;
    clearTimeout(searchTimer);
    var q = input.value.trim();
    if (q.length < 2) {
      resultsEl.innerHTML = '';
      return;
    }
    searchTimer = setTimeout(function () {
      var url = ((window.ZyloTheme && window.ZyloTheme.routes && window.ZyloTheme.routes.predictive_search_url) || '/search/suggest') +
        '.json?q=' + encodeURIComponent(q) + '&resources[type]=product&resources[limit]=6';
      fetch(url)
        .then(function (r) { return r.json(); })
        .then(function (data) {
          var products = (data && data.resources && data.resources.results && data.resources.results.products) || [];
          if (!products.length) {
            resultsEl.innerHTML = '<p style="color:var(--color-text-muted);font-size:0.9rem;">No matching products found.</p>';
            return;
          }
          resultsEl.innerHTML = products.map(function (p) {
            return (
              '<a class="predictive-item" href="' + p.url + '">' +
                (p.image ? '<img src="' + p.image + '" alt="' + p.title + '" loading="lazy">' : '') +
                '<div>' +
                  '<div style="font-weight:600;font-size:0.86rem;">' + p.title + '</div>' +
                  '<div style="font-size:0.8rem;color:var(--color-text-muted);">₹' + Number(p.price).toLocaleString('en-IN') + '</div>' +
                '</div>' +
              '</a>'
            );
          }).join('');
        })
        .catch(function () {});
    }, 240);
  });

  /* PIN-code Delivery Checker (never fakes serviceability) */
  document.addEventListener('submit', function (e) {
    var form = e.target.closest('[data-pincode-form]');
    if (!form) return;
    e.preventDefault();
    var input = form.querySelector('input');
    var msg = form.parentElement.querySelector('[data-pincode-msg]');
    if (!input || !msg) return;

    var pin = input.value.trim();
    if (!/^[1-9][0-9]{5}$/.test(pin)) {
      msg.textContent = window.ZyloTheme.strings.pincodeInvalid;
      msg.style.color = 'var(--color-danger)';
      return;
    }

    var endpoint = window.ZyloTheme && window.ZyloTheme.ipshipmentEndpoint;
    if (!endpoint) {
      msg.textContent = window.ZyloTheme.strings.pincodePending;
      msg.style.color = 'var(--color-text-muted)';
      return;
    }

    msg.textContent = 'Checking serviceability...';
    msg.style.color = 'var(--color-text-muted)';

    fetch(endpoint + (endpoint.indexOf('?') === -1 ? '?' : '&') + 'pincode=' + encodeURIComponent(pin))
      .then(function (r) { return r.json(); })
      .then(function (data) {
        if (data && data.serviceable) {
          msg.textContent = 'Delivery available to ' + pin + (data.eta ? ' · Estimated: ' + data.eta : '.');
          msg.style.color = 'var(--color-accent)';
        } else {
          msg.textContent = (data && data.message) || 'Sorry, delivery is currently unavailable for PIN code ' + pin + '.';
          msg.style.color = 'var(--color-danger)';
        }
      })
      .catch(function () {
        msg.textContent = 'Unable to verify serviceability right now. Please check at checkout.';
        msg.style.color = 'var(--color-text-muted)';
      });
  });

  /* Sticky mobile ATC observer */
  document.addEventListener('DOMContentLoaded', function () {
    var trigger = document.getElementById('MainAtcTrigger');
    var sticky = document.getElementById('StickyAtcBar');
    if (trigger && sticky && 'IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        sticky.classList.toggle('is-visible', !entries[0].isIntersecting);
      }, { threshold: 0.1 });
      io.observe(trigger);
    }

    /* Prefill Order Help / Return Request form from query params */
    var reqForm = document.querySelector('[data-request-form]');
    if (reqForm) {
      var params = new URLSearchParams(window.location.search);
      ['order', 'product', 'product_id', 'qty', 'email', 'name'].forEach(function (key) {
        var val = params.get(key);
        var field = reqForm.querySelector('[data-prefill="' + key + '"]');
        if (val && field) field.value = val;
      });
    }
  });
})();
