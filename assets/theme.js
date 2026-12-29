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

  var lastTriggerEl = null;

  function getFocusable(container) {
    return Array.prototype.slice.call(
      container.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')
    ).filter(function (el) { return el.offsetParent !== null; });
  }

  function pauseHiddenMedia(activeTargetId) {
    document.querySelectorAll('[data-media-panel]').forEach(function (panel) {
      var id = panel.getAttribute('data-media-panel');
      var isTarget = id === activeTargetId;
      panel.style.display = isTarget ? 'block' : 'none';
      if (!isTarget) {
        panel.querySelectorAll('video').forEach(function (v) {
          try { v.pause(); } catch (e) {}
        });
        panel.querySelectorAll('iframe').forEach(function (frame) {
          try {
            if (frame.contentWindow) {
              frame.contentWindow.postMessage('{"event":"command","func":"pauseVideo","args":""}', '*');
              frame.contentWindow.postMessage('{"method":"pause"}', '*');
            }
          } catch (e) {}
        });
      }
    });
  }

  var currentMediaIdx = 0;
  function showMediaByIndex(idx) {
    var panels = document.querySelectorAll('[data-media-panel]');
    if (!panels.length) return;
    var total = panels.length;
    var next = ((idx % total) + total) % total;
    currentMediaIdx = next;
    var targetPanel = panels[next];
    var targetId = targetPanel.getAttribute('data-media-panel');

    pauseHiddenMedia(targetId);

    document.querySelectorAll('[data-media-thumb]').forEach(function (t) {
      t.classList.toggle('is-active', t.getAttribute('data-media-target') === targetId);
    });
    document.querySelectorAll('[data-media-dot]').forEach(function (d) {
      d.classList.toggle('is-active', d.getAttribute('data-media-target') === targetId);
    });

    var counter = document.getElementById('PdpGalleryCounter');
    if (counter) counter.textContent = (next + 1) + ' / ' + total;
  }

  /* Lightbox zoom & pan state */
  var lbScale = 1;
  var lbX = 0;
  var lbY = 0;
  var lbDragging = false;
  var lbStartX = 0;
  var lbStartY = 0;
  var pinchStartDist = 0;
  var pinchStartScale = 1;

  function applyLbTransform() {
    var img = document.getElementById('ProductLightboxImg');
    if (!img) return;
    if (lbScale <= 1) {
      lbScale = 1;
      lbX = 0;
      lbY = 0;
    }
    img.style.transform = 'translate3d(' + lbX + 'px,' + lbY + 'px,0) scale(' + lbScale + ')';
    img.style.cursor = lbScale > 1 ? 'grab' : 'zoom-in';
  }

  function resetLightbox() {
    lbScale = 1;
    lbX = 0;
    lbY = 0;
    applyLbTransform();
  }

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
    document.documentElement.classList.remove('scroll-locked');
    document.body.style.overflow = '';
    resetLightbox();
    if (lastTriggerEl && typeof lastTriggerEl.focus === 'function') {
      lastTriggerEl.focus();
      lastTriggerEl = null;
    }
  }

  function lockScroll() {
    document.documentElement.classList.add('scroll-locked');
    document.body.style.overflow = 'hidden';
  }

  function openDrawer(id, triggerEl) {
    var drawer = document.getElementById(id);
    if (!drawer) return;
    var trigger = triggerEl || document.activeElement;
    closeOverlays();
    lastTriggerEl = trigger;
    var overlay = document.getElementById('DrawerOverlay');
    drawer.classList.add('is-open');
    drawer.setAttribute('aria-hidden', 'false');
    if (overlay) {
      overlay.classList.add('is-open');
      overlay.setAttribute('aria-hidden', 'false');
    }
    lockScroll();
    var focusable = getFocusable(drawer);
    if (focusable.length) setTimeout(function () { focusable[0].focus(); }, 60);
  }

  window.ZyloOverlays = { openDrawer: openDrawer, closeAll: closeOverlays };

  document.addEventListener('click', function (e) {
    var openBtn = e.target.closest('[data-open-drawer]');
    if (openBtn) {
      e.preventDefault();
      openDrawer(openBtn.getAttribute('data-open-drawer'), openBtn);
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
        lastTriggerEl = openSearch;
        var overlay = document.getElementById('DrawerOverlay');
        modal.classList.add('is-open');
        modal.setAttribute('aria-hidden', 'false');
        if (overlay) {
          overlay.classList.add('is-open');
          overlay.setAttribute('aria-hidden', 'false');
        }
        lockScroll();
        var input = modal.querySelector('input[type="search"]');
        if (input) setTimeout(function () { input.focus(); }, 100);
      }
      return;
    }

    /* PDP Share (native share + Copy link fallback) */
    var shareBtn = e.target.closest('[data-share-product]');
    if (shareBtn) {
      e.preventDefault();
      var shareUrl = shareBtn.getAttribute('data-share-url') || window.location.href;
      var shareTitle = shareBtn.getAttribute('data-share-title') || document.title;
      if (navigator.share) {
        navigator.share({ title: shareTitle, url: shareUrl }).catch(function () {});
      } else if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(shareUrl)
          .then(function () { toast('Product link copied'); })
          .catch(function () { toast('Could not copy link'); });
      } else {
        toast('Link: ' + shareUrl);
      }
      return;
    }

    /* PDP Thumbnail / dot switch */
    var thumbOrDot = e.target.closest('[data-media-thumb], [data-media-dot]');
    if (thumbOrDot) {
      var idxAttr = thumbOrDot.getAttribute('data-media-index');
      if (idxAttr !== null) {
        showMediaByIndex(Number(idxAttr));
      } else {
        var targetId = thumbOrDot.getAttribute('data-media-target');
        pauseHiddenMedia(targetId);
      }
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
      var unit = Number(tierBtn.getAttribute('data-bulk-unit') || 0);
      var qtyInput = document.getElementById('ProductQtyInput');
      if (qtyInput && qty > 0) qtyInput.value = String(qty);
      document.querySelectorAll('[data-bulk-qty]').forEach(function (b) {
        b.classList.toggle('is-active', b === tierBtn);
      });
      var box = tierBtn.closest('[data-bulk-tiers]');
      var summary = box && box.querySelector('[data-bulk-summary]');
      if (summary && qty > 0 && unit > 0) {
        var total = Math.round(qty * unit * 100) / 100;
        var unitStr = '₹' + unit.toLocaleString('en-IN');
        var totalStr = '₹' + total.toLocaleString('en-IN');
        summary.innerHTML =
          '<span>Selected: <strong>' + qty + (qty === 1 ? ' pc' : ' pcs') + '</strong> (' + unitStr + ' each)</span>' +
          '<strong>Total: ' + totalStr + '</strong>';
      }
      return;
    }

    /* Lightbox zoom trigger */
    var zoomTrigger = e.target.closest('[data-zoom-src]');
    if (zoomTrigger) {
      var lb = document.getElementById('ProductLightbox');
      var lbImg = document.getElementById('ProductLightboxImg');
      if (lb && lbImg) {
        lastTriggerEl = zoomTrigger;
        lbImg.src = zoomTrigger.getAttribute('data-zoom-src');
        resetLightbox();
        lb.classList.add('is-open');
        lb.setAttribute('aria-hidden', 'false');
        lockScroll();
        var closeLb = lb.querySelector('.lightbox__close');
        if (closeLb) closeLb.focus();
      }
      return;
    }

    /* Lightbox toolbar zoom controls */
    var lbZoomBtn = e.target.closest('[data-lb-zoom]');
    if (lbZoomBtn) {
      var cmd = lbZoomBtn.getAttribute('data-lb-zoom');
      if (cmd === 'reset') {
        resetLightbox();
      } else {
        lbScale = Math.max(1, Math.min(4, lbScale + Number(cmd)));
        applyLbTransform();
      }
      return;
    }

    /* Predictive search retry */
    var searchRetry = e.target.closest('[data-search-retry]');
    if (searchRetry) {
      var sInput = document.querySelector('[data-predictive-search-input]');
      if (sInput) sInput.dispatchEvent(new Event('input', { bubbles: true }));
    }
  });

  /* Focus trap & Escape-to-close */
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      closeOverlays();
      return;
    }
    if (e.key === 'Tab') {
      var active = document.querySelector('.drawer.is-open, .search-modal.is-open, .lightbox.is-open');
      if (!active) return;
      var focusable = getFocusable(active);
      if (!focusable.length) return;
      var first = focusable[0];
      var last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });

  /* PDP Variant Change Sync */
  function formatINR(paise) {
    var num = (Number(paise) || 0) / 100;
    var hasPaise = Math.round(num * 100) % 100 !== 0;
    return '₹' + num.toLocaleString('en-IN', {
      minimumFractionDigits: hasPaise ? 2 : 0,
      maximumFractionDigits: hasPaise ? 2 : 0
    });
  }

  document.addEventListener('change', function (e) {
    var sel = e.target.closest('[data-variant-select]');
    if (!sel || !Array.isArray(window.ZyloProductVariants)) return;
    var variantId = Number(sel.value);
    var v = window.ZyloProductVariants.find(function (item) { return item.id === variantId; });
    if (!v) return;

    var hiddenId = document.getElementById('SelectedVariantId');
    if (hiddenId) hiddenId.value = String(v.id);

    var priceWrap = document.getElementById('PdpPriceWrap');
    if (priceWrap) {
      var onSale = v.compare_at_price && v.compare_at_price > v.price;
      var savings = onSale ? v.compare_at_price - v.price : 0;
      var pct = onSale ? Math.round((savings * 100) / v.compare_at_price) : 0;
      priceWrap.innerHTML =
        '<div class="price price--lg">' +
          '<span class="price__current">' + formatINR(v.price) + '</span>' +
          (onSale ? '<span class="price__compare" data-promo-compare>' + formatINR(v.compare_at_price) + '</span>' : '') +
          (onSale ? '<span class="price__savings" data-promo-badge>Save ' + formatINR(savings) + ' (' + pct + '% OFF)</span>' : '') +
        '</div>';
    }

    var soldBadge = document.getElementById('PdpSoldOutBadge');
    var nyBanner = document.querySelector('[data-promo-banner]');
    if (nyBanner) {
      var nyOnSale = v.compare_at_price && v.compare_at_price > v.price;
      var nyPct = nyOnSale ? Math.round(((v.compare_at_price - v.price) * 100) / v.compare_at_price) : 0;
      var nyPctEl = nyBanner.querySelector('[data-ny-pct]');
      if (nyPctEl && nyOnSale) nyPctEl.textContent = nyPct + '% OFF';
      nyBanner.style.display = nyOnSale ? '' : 'none';
    }
    var addBtn = document.getElementById('PdpAddBtn');
    var buyNowBtn = document.getElementById('PdpBuyNowBtn');
    var bisBox = document.getElementById('BackInStockBox');
    var stickyBar = document.getElementById('StickyAtcBar');
    var stickyPrice = document.getElementById('StickyAtcPrice');
    var stickyBtn = document.getElementById('StickyAtcBtn');

    if (soldBadge) soldBadge.style.display = v.available ? 'none' : 'inline-flex';
    if (addBtn) {
      addBtn.disabled = !v.available;
      addBtn.textContent = v.available ? window.ZyloTheme.strings.addToCart : window.ZyloTheme.strings.soldOut;
    }
    if (buyNowBtn) buyNowBtn.style.display = v.available ? '' : 'none';
    if (bisBox) bisBox.style.display = v.available ? 'none' : 'block';
    if (stickyBar) stickyBar.style.display = v.available ? '' : 'none';
    if (stickyPrice) stickyPrice.textContent = formatINR(v.price);
    if (stickyBtn) stickyBtn.setAttribute('data-variant-id', String(v.id));

    if (v.media_id) {
      var targetThumb = document.querySelector('[data-media-target="' + v.media_id + '"]');
      if (targetThumb) targetThumb.click();
    }
  });

  /* Predictive Search with AbortController + sequence guard + error retry */
  var searchTimer;
  var searchController = null;
  var searchSeq = 0;

  document.addEventListener('input', function (e) {
    var input = e.target.closest('[data-predictive-search-input]');
    if (!input) return;
    var resultsEl = document.getElementById('PredictiveSearchResults');
    if (!resultsEl) return;

    clearTimeout(searchTimer);
    if (searchController) {
      searchController.abort();
      searchController = null;
    }

    var q = input.value.trim();
    if (q.length < 2) {
      resultsEl.innerHTML = '';
      return;
    }

    var mySeq = ++searchSeq;
    searchTimer = setTimeout(function () {
      var url = ((window.ZyloTheme && window.ZyloTheme.routes && window.ZyloTheme.routes.predictive_search_url) || '/search/suggest') +
        '.json?q=' + encodeURIComponent(q) + '&resources[type]=product&resources[limit]=6';
      searchController = window.AbortController ? new AbortController() : null;
      var fetchOpts = searchController ? { signal: searchController.signal } : {};

      fetch(url, fetchOpts)
        .then(function (r) {
          if (!r.ok) throw new Error('Search failed');
          return r.json();
        })
        .then(function (data) {
          if (mySeq !== searchSeq) return;
          var products = (data && data.resources && data.resources.results && data.resources.results.products) || [];
          if (!products.length) {
            resultsEl.innerHTML = '<p style="color:var(--color-text-muted);font-size:0.9rem;grid-column:1/-1;">No matching products found. Press Search to see all results.</p>';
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
        .catch(function (err) {
          if (err && err.name === 'AbortError') return;
          if (mySeq !== searchSeq) return;
          resultsEl.innerHTML =
            '<div class="search-error-msg" style="grid-column:1/-1;">' +
              '<span>Could not load suggestions. Press Search to view full results.</span>' +
              '<button type="button" class="text-link link-btn-muted" data-search-retry>Retry</button>' +
            '</div>';
        });
    }, 220);
  });

  /* NimbusPost serviceability snapshot. No API credentials on the storefront. */
  var nimbusPinDataPromise;
  function nimbusPinZone(pin, zones) {
    var chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
    var keys = Object.keys(zones);
    for (var k = 0; k < keys.length; k++) {
      var code = zones[keys[k]], prev = 0, value = 0, shift = 0, start = null;
      for (var i = 0; i < code.length; i++) {
        var digit = chars.indexOf(code.charAt(i));
        if (digit < 0) throw new Error('Invalid serviceability snapshot');
        value += (digit % 32) * Math.pow(2, shift);
        if (digit >= 32) { shift += 5; continue; }
        if (start === null) {
          start = prev + value;
        } else {
          var end = start + value;
          if (pin >= start && pin <= end) return keys[k];
          if (pin < start) break;
          prev = end;
          start = null;
        }
        value = 0;
        shift = 0;
      }
    }
    return null;
  }
  document.addEventListener('submit', function (e) {
    var form = e.target.closest('[data-pincode-form]');
    if (!form) return;
    e.preventDefault();
    var input = form.querySelector('input');
    var msg = form.parentElement.querySelector('[data-pincode-msg]');
    if (!input || !msg) return;
    var pin = input.value.trim();
    if (!/^[1-9][0-9]{5}$/.test(pin)) {
      msg.textContent = 'Enter a valid six-digit PIN code.';
      msg.style.color = 'var(--color-danger)';
      return;
    }
    msg.textContent = 'Checking delivery…';
    msg.style.color = 'var(--color-text-muted)';
    if (!nimbusPinDataPromise) {
      nimbusPinDataPromise = fetch(form.dataset.pinData).then(function (r) {
        if (!r.ok) throw new Error('Unavailable');
        return r.json();
      }).catch(function (error) { nimbusPinDataPromise = null; throw error; });
    }
    nimbusPinDataPromise.then(function (data) {
      if (input.value.trim() !== pin) return;
      var zone = nimbusPinZone(Number(pin), data.zones);
      if (!zone) {
        msg.textContent = 'Delivery is not listed as available for ' + pin + '. Please contact us before ordering.';
        msg.style.color = 'var(--color-danger)';
        return;
      }
      var days = { a: [4,6], b: [5,7], c: [7,9], d: [7,11], e: [10,14] }[zone];
      var format = new Intl.DateTimeFormat('en-IN', { day:'numeric', month:'short', timeZone:'Asia/Kolkata' });
      var date = function (n) { return format.format(new Date(Date.now() + n * 86400000)); };
      msg.textContent = 'Delivery available · Estimated arrival ' + date(days[0]) + ' – ' + date(days[1]) + '. Dates are indicative; shipping is calculated at checkout.';
      msg.style.color = 'var(--color-accent)';
    }).catch(function () {
      if (input.value.trim() !== pin) return;
      msg.textContent = 'Unable to verify delivery right now. Please try again or contact us.';
      msg.style.color = 'var(--color-text-muted)';
    });
  });

  document.addEventListener('DOMContentLoaded', function () {
    /* Sticky mobile ATC: only show AFTER scrolling past #MainAtcTrigger */
    var trigger = document.getElementById('MainAtcTrigger');
    var sticky = document.getElementById('StickyAtcBar');
    if (trigger && sticky && 'IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        var entry = entries[0];
        var scrolledPast = !entry.isIntersecting && entry.boundingClientRect.bottom < 0;
        sticky.classList.toggle('is-visible', scrolledPast);
      }, { threshold: 0 });
      io.observe(trigger);
    }

    /* PDP gallery swipe left/right */
    var gallery = document.getElementById('PdpGalleryMain');
    if (gallery && Number(gallery.getAttribute('data-media-count') || 0) > 1) {
      var touchStartX = 0;
      var touchStartY = 0;
      gallery.addEventListener('touchstart', function (e) {
        if (e.touches.length !== 1) return;
        touchStartX = e.touches[0].clientX;
        touchStartY = e.touches[0].clientY;
      }, { passive: true });
      gallery.addEventListener('touchend', function (e) {
        if (!e.changedTouches.length) return;
        var dx = e.changedTouches[0].clientX - touchStartX;
        var dy = e.changedTouches[0].clientY - touchStartY;
        if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) {
          showMediaByIndex(dx < 0 ? currentMediaIdx + 1 : currentMediaIdx - 1);
        }
      }, { passive: true });
    }

    /* Lightbox pinch & pan gestures */
    var stage = document.getElementById('ProductLightboxStage');
    var lbImg = document.getElementById('ProductLightboxImg');
    if (stage && lbImg) {
      stage.addEventListener('touchstart', function (e) {
        if (e.touches.length === 2) {
          var dx = e.touches[0].clientX - e.touches[1].clientX;
          var dy = e.touches[0].clientY - e.touches[1].clientY;
          pinchStartDist = Math.hypot(dx, dy);
          pinchStartScale = lbScale;
        } else if (e.touches.length === 1 && lbScale > 1) {
          lbDragging = true;
          lbStartX = e.touches[0].clientX - lbX;
          lbStartY = e.touches[0].clientY - lbY;
        }
      }, { passive: true });

      stage.addEventListener('touchmove', function (e) {
        if (e.touches.length === 2 && pinchStartDist > 0) {
          e.preventDefault();
          var dx = e.touches[0].clientX - e.touches[1].clientX;
          var dy = e.touches[0].clientY - e.touches[1].clientY;
          lbScale = Math.max(1, Math.min(4, pinchStartScale * (Math.hypot(dx, dy) / pinchStartDist)));
          applyLbTransform();
        } else if (e.touches.length === 1 && lbDragging && lbScale > 1) {
          e.preventDefault();
          lbX = e.touches[0].clientX - lbStartX;
          lbY = e.touches[0].clientY - lbStartY;
          applyLbTransform();
        }
      }, { passive: false });

      stage.addEventListener('touchend', function () {
        lbDragging = false;
        pinchStartDist = 0;
      });

      lbImg.addEventListener('dblclick', function () {
        lbScale = lbScale > 1 ? 1 : 2;
        if (lbScale === 1) { lbX = 0; lbY = 0; }
        applyLbTransform();
      });
    }

    /* Prefill Order Help / Return Request form from query params */
    var reqForm = document.querySelector('[data-request-form]');
    if (reqForm) {
      var params = new URLSearchParams(window.location.search);
      ['order', 'product', 'qty', 'email', 'name'].forEach(function (key) {
        var val = params.get(key);
        var field = reqForm.querySelector('[data-prefill="' + key + '"]');
        if (val && field) field.value = val;
      });
    }

    /* Quick-select from logged-in customer orders */
    document.addEventListener('click', function (e) {
      var pick = e.target.closest('[data-order-pick]');
      if (!pick || !reqForm) return;
      var map = {
        order: pick.getAttribute('data-order-name'),
        product: pick.getAttribute('data-product-title'),
        qty: pick.getAttribute('data-product-qty'),
        name: pick.getAttribute('data-customer-name'),
        email: pick.getAttribute('data-customer-email')
      };
      Object.keys(map).forEach(function (k) {
        var field = reqForm.querySelector('[data-prefill="' + k + '"]');
        if (field && map[k]) field.value = map[k];
      });
      reqForm.scrollIntoView({ behavior: 'smooth', block: 'start' });
      toast('Order item selected');
    });

    /* Wrap Dispenser Fit & Compatibility Checker (never guesses Yes) */
    document.addEventListener('submit', function (e) {
      var fitForm = e.target.closest('[data-fit-form]');
      if (!fitForm) return;
      e.preventDefault();
      var box = fitForm.closest('[data-fit-checker]');
      var resultEl = fitForm.querySelector('[data-fit-result]');
      if (!box || !resultEl) return;

      var wVal = parseFloat(fitForm.querySelector('[data-fit-width]').value);
      var dVal = parseFloat(fitForm.querySelector('[data-fit-diameter]').value);
      var maxW = parseFloat(box.getAttribute('data-max-width'));
      var maxD = parseFloat(box.getAttribute('data-max-diameter'));

      if (isNaN(wVal) || wVal <= 0 || isNaN(dVal) || dVal <= 0) {
        resultEl.textContent = "We can't confirm compatibility without both measurements.";
        resultEl.style.color = 'var(--color-text-muted)';
        return;
      }

      if (isNaN(maxW) && isNaN(maxD)) {
        resultEl.textContent = "We can't confirm compatibility until product limits are configured.";
        resultEl.style.color = 'var(--color-text-muted)';
        return;
      }

      var issues = [];
      if (!isNaN(maxW) && wVal > maxW) {
        issues.push('width (' + wVal + ' cm exceeds max ' + maxW + ' cm)');
      }
      if (!isNaN(maxD) && dVal > maxD) {
        issues.push('diameter (' + dVal + ' cm exceeds max ' + maxD + ' cm)');
      }

      if (issues.length) {
        resultEl.textContent = 'Likely does not fit: ' + issues.join(' and ') + '.';
        resultEl.style.color = 'var(--color-danger)';
      } else {
        resultEl.textContent = 'Compatible: within verified limits' +
          (!isNaN(maxW) ? ' (max width ' + maxW + ' cm' : '') +
          (!isNaN(maxD) ? ', max diameter ' + maxD + ' cm)' : ')') + '.';
        resultEl.style.color = 'var(--color-accent)';
      }
    });

    /* Real "Buy This Set" Frequently Bought Together */
    function updateFbtSummary(widget) {
      var checks = Array.prototype.slice.call(widget.querySelectorAll('[data-fbt-check]:checked:not(:disabled)'));
      var totalPaise = checks.reduce(function (sum, c) { return sum + Number(c.getAttribute('data-price') || 0); }, 0);
      var countEl = widget.querySelector('[data-fbt-count]');
      var totalEl = widget.querySelector('[data-fbt-total]');
      var btn = widget.querySelector('[data-fbt-add-selected]');
      if (countEl) countEl.textContent = String(checks.length);
      if (totalEl) totalEl.textContent = formatINR(totalPaise);
      if (btn) btn.disabled = checks.length === 0;
    }

    document.querySelectorAll('[data-fbt-widget]').forEach(function (widget) {
      updateFbtSummary(widget);
      widget.addEventListener('change', function (e) {
        if (e.target.closest('[data-fbt-check]')) updateFbtSummary(widget);
      });
    });

    document.addEventListener('click', function (e) {
      var addSetBtn = e.target.closest('[data-fbt-add-selected]');
      if (!addSetBtn) return;
      var widget = addSetBtn.closest('[data-fbt-widget]');
      if (!widget) return;
      var checks = Array.prototype.slice.call(widget.querySelectorAll('[data-fbt-check]:checked:not(:disabled)'));
      if (!checks.length) return;

      var statusEl = widget.querySelector('[data-fbt-status]');
      var origLabel = addSetBtn.textContent;
      addSetBtn.disabled = true;
      addSetBtn.textContent = 'Adding set…';
      if (statusEl) statusEl.textContent = '';

      var added = [];
      var failed = [];

      checks.reduce(function (chain, chk) {
        return chain.then(function () {
          var vid = Number(chk.getAttribute('data-variant-id'));
          var title = chk.getAttribute('data-title') || 'Item';
          return fetch('/cart/add.js', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({ id: vid, quantity: 1 })
          })
            .then(function (r) {
              if (!r.ok) {
                return r.json().then(function (err) {
                  throw new Error(err.description || 'Unavailable');
                });
              }
              added.push(title);
            })
            .catch(function (err) {
              failed.push(title + ' (' + err.message + ')');
            });
        });
      }, Promise.resolve()).then(function () {
        if (statusEl) {
          if (failed.length && added.length) {
            statusEl.textContent = 'Added ' + added.length + ' item(s). Could not add: ' + failed.join(', ') + '.';
            statusEl.style.color = 'var(--color-danger)';
          } else if (failed.length) {
            statusEl.textContent = 'Could not add selected items: ' + failed.join(', ') + '.';
            statusEl.style.color = 'var(--color-danger)';
          } else {
            statusEl.textContent = 'Added ' + added.length + ' item(s) to your cart.';
            statusEl.style.color = 'var(--color-accent)';
          }
        }
        if (added.length && window.ZyloCart) {
          window.ZyloCart.refresh(true).then(function () {
            window.ZyloCart.open(addSetBtn);
          }).catch(function () {});
        }
      }).finally(function () {
        addSetBtn.disabled = false;
        addSetBtn.textContent = origLabel;
        updateFbtSummary(widget);
      });
    });

    /* Native Shopify Product Recommendations API enhancement */
    var recSection = document.querySelector('[data-product-recommendations]');
    if (recSection) {
      var pid = recSection.getAttribute('data-product-id');
      var limit = Number(recSection.getAttribute('data-limit') || 4);
      var intent = recSection.getAttribute('data-intent') || 'related';
      var isParentAvail = recSection.getAttribute('data-product-available') !== 'false';
      var grid = recSection.querySelector('[data-recommendations-grid]');
      if (pid && grid) {
        fetch('/recommendations/products.json?product_id=' + encodeURIComponent(pid) + '&limit=' + limit + '&intent=' + encodeURIComponent(intent))
          .then(function (r) { return r.ok ? r.json() : null; })
          .then(function (data) {
            var products = data && Array.isArray(data.products) ? data.products : [];
            if (!isParentAvail) {
              products = products.filter(function (p) { return p.available; });
            }
            if (!products.length) return;
            grid.innerHTML = products.slice(0, limit).map(function (p) {
              var img = p.featured_image ? '<img src="' + p.featured_image + '" alt="' + p.title + '" loading="lazy">' : '';
              var oos = !p.available ? '<span class="product-card__oos-banner" role="status">Out of stock</span>' : '';
              var v = p.variants && p.variants[0];
              var priceVal = v ? v.price : p.price;
              return (
                '<article class="product-card' + (!p.available ? ' product-card--sold-out' : '') + '">' +
                  '<div class="product-card__media">' +
                    '<a href="' + p.url + '" class="product-card__media-link">' + img + oos + '</a>' +
                  '</div>' +
                  '<div class="product-card__body">' +
                    '<h3 class="product-card__title"><a href="' + p.url + '">' + p.title + '</a></h3>' +
                    '<div class="price"><span class="price__current">' + formatINR(priceVal) + '</span></div>' +
                    '<div class="product-card__actions">' +
                      '<a href="' + p.url + '" class="btn btn--secondary btn--sm btn--full">View product</a>' +
                    '</div>' +
                  '</div>' +
                '</article>'
              );
            }).join('');
          })
          .catch(function () {});
      }
    }
  });
})();
