(function () {
  'use strict';

  var routes = (window.ZyloTheme && window.ZyloTheme.routes) || {};
  var threshold = (window.ZyloTheme && window.ZyloTheme.freeShippingThreshold) || 199900;
  var cartQueue = Promise.resolve();
  var lastRemovedItem = null;
  var lastCartSnapshot = null;
  var undoTimer = null;

  function formatINR(paise) {
    var num = (Number(paise) || 0) / 100;
    var hasPaise = Math.round(num * 100) % 100 !== 0;
    return '₹' + num.toLocaleString('en-IN', {
      minimumFractionDigits: hasPaise ? 2 : 0,
      maximumFractionDigits: hasPaise ? 2 : 0
    });
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function updateCartCount(count) {
    document.querySelectorAll('[data-cart-count]').forEach(function (el) {
      el.textContent = count > 0 ? String(count) : '';
      el.setAttribute('data-count', String(count));
    });
  }

  function enqueueCartOp(fn) {
    var next = cartQueue.then(fn, fn);
    cartQueue = next.catch(function () {});
    return next;
  }

  function openCartDrawer(triggerEl) {
    if (window.ZyloOverlays) {
      window.ZyloOverlays.openDrawer('CartDrawer', triggerEl);
      return;
    }
    var drawer = document.getElementById('CartDrawer');
    var overlay = document.getElementById('DrawerOverlay');
    if (!drawer) return;
    drawer.classList.add('is-open');
    drawer.setAttribute('aria-hidden', 'false');
    if (overlay) {
      overlay.classList.add('is-open');
      overlay.setAttribute('aria-hidden', 'false');
    }
    document.body.style.overflow = 'hidden';
  }

  function setDrawerError(message) {
    var body = document.getElementById('CartDrawerBody');
    var footer = document.getElementById('CartDrawerFooter');
    if (!body) return;
    body.innerHTML =
      '<div class="cart-error-state">' +
        '<p>' + escapeHtml(message || 'Could not load your cart right now.') + '</p>' +
        '<div class="cart-error-state__actions">' +
          '<button type="button" class="btn btn--primary btn--sm" data-cart-retry>Retry</button>' +
          '<a href="' + escapeHtml(routes.cart_url || '/cart') + '" class="btn btn--secondary btn--sm">Open full cart</a>' +
        '</div>' +
      '</div>';
    if (footer) footer.style.display = 'none';
  }

  function clearUndoTimer() {
    if (undoTimer) {
      clearTimeout(undoTimer);
      undoTimer = null;
    }
  }

  function showUndoNotice(item) {
    if (!item || !item.variant_id) return;
    lastRemovedItem = item;
    clearUndoTimer();

    var region = document.getElementById('ToastRegion');
    if (!region) return;
    var existing = document.getElementById('CartUndoToast');
    if (existing) existing.remove();

    var el = document.createElement('div');
    el.id = 'CartUndoToast';
    el.className = 'toast toast--undo';
    el.innerHTML =
      '<span>Removed ' + escapeHtml(item.title || 'item') + '</span>' +
      '<button type="button" class="toast__action" data-cart-undo>Undo</button>';
    region.appendChild(el);

    undoTimer = setTimeout(function () {
      lastRemovedItem = null;
      el.remove();
    }, 6500);
  }

  function renderCartDrawer(cart) {
    lastCartSnapshot = cart;
    updateCartCount(cart.item_count);
    var body = document.getElementById('CartDrawerBody');
    var footer = document.getElementById('CartDrawerFooter');
    if (!body || !footer) return;

    if (!cart.items || cart.items.length === 0) {
      body.innerHTML =
        '<div style="text-align:center;padding:3rem 1rem;">' +
          '<p style="color:var(--color-text-muted);margin-bottom:1.25rem;">Your cart is currently empty.</p>' +
          '<a href="/collections/all" class="btn btn--primary">Continue shopping</a>' +
        '</div>';
      footer.style.display = 'none';
      return;
    }

    var remaining = Math.max(0, threshold - cart.total_price);
    var pct = Math.min(100, Math.round((cart.total_price / threshold) * 100));
    var shippingMsg = remaining === 0
      ? window.ZyloTheme.strings.freeShippingUnlocked
      : window.ZyloTheme.strings.freeShippingProgress.replace('{{ amount }}', formatINR(remaining));

    var itemsHtml = cart.items.map(function (item) {
      var title = escapeHtml(item.product_title);
      var url = escapeHtml(item.url);
      var img = item.image
        ? '<img class="cart-item__img" src="' + escapeHtml(item.image) + '" alt="' + title + '" loading="lazy">'
        : '<div class="cart-item__img"></div>';
      var lineDiscount = item.original_line_price > item.final_line_price
        ? '<div class="cart-item__discount">Discount applied: −' + formatINR(item.original_line_price - item.final_line_price) + '</div>'
        : '';
      var unitMeta = formatINR(item.final_price) + ' each · Quantity ' + item.quantity;
      var handle = escapeHtml(item.handle || '');
      return (
        '<div class="cart-item" data-cart-line-key="' + escapeHtml(item.key) + '">' +
          '<a href="' + url + '">' + img + '</a>' +
          '<div class="cart-item__info">' +
            '<a href="' + url + '" class="cart-item__title">' + title + '</a>' +
            (item.variant_title && item.variant_title !== 'Default Title'
              ? '<div class="cart-item__variant">' + escapeHtml(item.variant_title) + '</div>'
              : '') +
            '<div class="cart-item__price">' + formatINR(item.final_line_price) + '</div>' +
            '<div class="cart-item__unit">' + unitMeta + '</div>' +
            lineDiscount +
            '<div class="cart-item__controls">' +
              '<div class="qty-selector qty-selector--compact">' +
                '<button type="button" aria-label="Decrease quantity" data-cart-qty="' + escapeHtml(item.key) + '" data-qty="' + (item.quantity - 1) + '">−</button>' +
                '<input type="number" min="0" max="999" inputmode="numeric" value="' + item.quantity + '" aria-label="Quantity for ' + title + '" data-cart-qty-input="' + escapeHtml(item.key) + '">' +
                '<button type="button" aria-label="Increase quantity" data-cart-qty="' + escapeHtml(item.key) + '" data-qty="' + (item.quantity + 1) + '">+</button>' +
              '</div>' +
              '<div class="cart-item__links">' +
                (handle
                  ? '<button type="button" class="text-link link-btn-muted" data-cart-save-later="' + escapeHtml(item.key) + '" data-handle="' + handle + '" data-title="' + title + '" data-url="' + url + '" data-image="' + escapeHtml(item.image || '') + '" data-price="' + item.final_price + '" data-variant-id="' + item.variant_id + '">Save for later</button>'
                  : '') +
                '<button type="button" class="text-link link-btn-muted" data-cart-qty="' + escapeHtml(item.key) + '" data-qty="0">Remove</button>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>'
      );
    }).join('');

    body.innerHTML =
      '<div class="shipping-bar">' +
        '<div>' + shippingMsg + '</div>' +
        '<div class="shipping-bar__track"><div class="shipping-bar__fill" style="width:' + pct + '%;"></div></div>' +
      '</div>' +
      itemsHtml;

    var savingsHtml = cart.total_discount > 0
      ? '<div style="display:flex;justify-content:space-between;font-size:0.88rem;color:var(--color-accent);margin-bottom:0.4rem;"><span>Total savings</span><strong>−' + formatINR(cart.total_discount) + '</strong></div>'
      : '';

    footer.innerHTML =
      savingsHtml +
      '<div style="display:flex;justify-content:space-between;font-size:1.05rem;margin-bottom:0.35rem;"><span>Subtotal</span><strong>' + formatINR(cart.total_price) + '</strong></div>' +
      '<p style="font-size:0.78rem;color:var(--color-text-muted);margin-bottom:0.9rem;">Shipping is calculated separately at checkout.</p>' +
      '<div style="display:grid;gap:0.5rem;">' +
        '<a href="/checkout" class="btn btn--primary btn--full">Proceed to checkout</a>' +
        '<a href="' + escapeHtml(routes.cart_url || '/cart') + '" class="btn btn--secondary btn--full btn--sm">View cart</a>' +
      '</div>';
    footer.style.display = 'block';
  }

  function fetchCart(showDrawerError) {
    return fetch('/cart.js', { headers: { Accept: 'application/json' } })
      .then(function (r) {
        if (!r.ok) throw new Error('Unable to load your cart right now.');
        return r.json();
      })
      .then(function (cart) {
        renderCartDrawer(cart);
        return cart;
      })
      .catch(function (err) {
        var msg = (err && err.message) || 'Unable to load your cart right now.';
        if (showDrawerError) setDrawerError(msg);
        if (window.ZyloToast) window.ZyloToast(msg);
        throw err;
      });
  }

  function findItemInSnapshot(key) {
    if (!lastCartSnapshot || !Array.isArray(lastCartSnapshot.items)) return null;
    return lastCartSnapshot.items.find(function (x) { return x.key === key; }) || null;
  }

  function setCartBusy(busy) {
    var body = document.getElementById('CartDrawerBody');
    if (body) body.classList.toggle('is-updating', busy);
    var page = document.getElementById('FullCartForm');
    if (page) page.classList.toggle('is-updating', busy);
    var status = document.getElementById('FullCartStatus');
    if (status) status.textContent = busy ? 'Recalculating your cart...' : '';
  }

  function changeItem(key, qty, options) {
    var opts = options || {};
    var parsed = Math.max(0, Math.min(999, Math.floor(Number(qty))));
    if (isNaN(parsed)) return Promise.resolve();

    var previous = findItemInSnapshot(key);
    return enqueueCartOp(function () {
      setCartBusy(true);
      return fetch('/cart/change.js', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ id: key, quantity: parsed })
      })
        .then(function (r) {
          if (!r.ok) {
            return r.json().then(function (err) {
              throw new Error(err.description || err.message || 'Could not update quantity.');
            });
          }
          return r.json();
        })
        .then(function (cart) {
          renderCartDrawer(cart);
          if (parsed === 0 && previous && !opts.silentRemove) {
            showUndoNotice({
              variant_id: previous.variant_id,
              quantity: previous.quantity,
              title: previous.product_title
            });
          }
          if (opts.onSuccess) opts.onSuccess(cart);
          return cart;
        })
        .catch(function (err) {
          if (window.ZyloToast) window.ZyloToast(err.message || 'Could not update quantity.');
          return fetchCart(false).catch(function () {});
        })
        .finally(function () {
          setCartBusy(false);
        });
    });
  }

  function addToCart(variantId, quantity, redirectCheckout, triggerBtn) {
    var qty = Math.max(1, Math.min(999, Math.floor(Number(quantity || 1))));
    if (isNaN(qty)) qty = 1;

    var originalText = triggerBtn ? triggerBtn.textContent : '';
    if (triggerBtn) {
      if (triggerBtn.getAttribute('aria-busy') === 'true') return Promise.resolve();
      triggerBtn.disabled = true;
      triggerBtn.setAttribute('aria-busy', 'true');
      triggerBtn.textContent = 'Adding...';
    }

    return enqueueCartOp(function () {
      return fetch('/cart/add.js', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ id: Number(variantId), quantity: qty })
      })
        .then(function (r) {
          if (!r.ok) {
            return r.json().then(function (err) {
              throw new Error(err.description || err.message || 'Could not add to cart.');
            });
          }
          return r.json();
        })
        .then(function () {
          if (redirectCheckout) {
            window.location.href = '/checkout';
            return;
          }
          return fetchCart(true).then(function () {
            if (window.ZyloTheme.enableCartDrawer && document.getElementById('CartDrawer')) {
              openCartDrawer(triggerBtn);
            } else {
              window.location.href = '/cart';
            }
          });
        })
        .catch(function (err) {
          if (window.ZyloToast) window.ZyloToast(err.message || 'Unable to add item.');
        })
        .finally(function () {
          if (triggerBtn) {
            triggerBtn.disabled = false;
            triggerBtn.removeAttribute('aria-busy');
            triggerBtn.textContent = originalText;
          }
        });
    });
  }

  function refreshFullCartFromServer(cart) {
    var subtotalEl = document.getElementById('FullCartSubtotal');
    var savingsWrap = document.getElementById('FullCartSavingsWrap');
    var savingsEl = document.getElementById('FullCartSavings');
    var shippingMsgEl = document.getElementById('FullCartShippingMsg');
    var shippingFillEl = document.getElementById('FullCartShippingFill');

    if (cart.item_count === 0) {
      window.location.reload();
      return;
    }

    if (subtotalEl) subtotalEl.textContent = formatINR(cart.total_price);
    if (savingsWrap && savingsEl) {
      if (cart.total_discount > 0) {
        savingsWrap.style.display = 'flex';
        savingsEl.textContent = '−' + formatINR(cart.total_discount);
      } else {
        savingsWrap.style.display = 'none';
      }
    }

    if (shippingMsgEl && shippingFillEl) {
      var remaining = Math.max(0, threshold - cart.total_price);
      var pct = Math.min(100, Math.round((cart.total_price / threshold) * 100));
      shippingFillEl.style.width = pct + '%';
      shippingMsgEl.textContent = remaining === 0
        ? window.ZyloTheme.strings.freeShippingUnlocked
        : window.ZyloTheme.strings.freeShippingProgress.replace('{{ amount }}', formatINR(remaining));
    }

    cart.items.forEach(function (item) {
      var card = document.querySelector('[data-full-cart-key="' + item.key + '"]');
      if (!card) return;
      var lineTotal = card.querySelector('[data-line-total]');
      var unitLine = card.querySelector('[data-line-unit]');
      var input = card.querySelector('[data-full-cart-qty]');
      if (lineTotal) lineTotal.textContent = formatINR(item.final_line_price);
      if (unitLine) unitLine.textContent = formatINR(item.final_price) + ' each · Quantity ' + item.quantity;
      if (input && document.activeElement !== input) input.value = String(item.quantity);
    });

    document.querySelectorAll('[data-full-cart-key]').forEach(function (card) {
      var key = card.getAttribute('data-full-cart-key');
      if (!cart.items.some(function (it) { return it.key === key; })) {
        card.remove();
      }
    });
  }

  document.addEventListener('click', function (e) {
    var retryBtn = e.target.closest('[data-cart-retry]');
    if (retryBtn) {
      e.preventDefault();
      var body = document.getElementById('CartDrawerBody');
      if (body) body.innerHTML = '<p style="color:var(--color-text-muted);text-align:center;padding:2rem 0;">Loading your cart...</p>';
      fetchCart(true).catch(function () {});
      return;
    }

    var undoBtn = e.target.closest('[data-cart-undo]');
    if (undoBtn && lastRemovedItem) {
      e.preventDefault();
      var restore = lastRemovedItem;
      lastRemovedItem = null;
      clearUndoTimer();
      var toastEl = document.getElementById('CartUndoToast');
      if (toastEl) toastEl.remove();
      addToCart(restore.variant_id, restore.quantity, false, null).then(function () {
        if (document.getElementById('FullCartForm')) {
          window.location.reload();
        }
      });
      return;
    }

    var saveLaterBtn = e.target.closest('[data-cart-save-later]');
    if (saveLaterBtn) {
      e.preventDefault();
      if (!window.ZyloWishlist) return;
      var saved = window.ZyloWishlist.add({
        handle: saveLaterBtn.getAttribute('data-handle'),
        title: saveLaterBtn.getAttribute('data-title'),
        url: saveLaterBtn.getAttribute('data-url'),
        image: saveLaterBtn.getAttribute('data-image'),
        price: Number(saveLaterBtn.getAttribute('data-price') || 0),
        variant_id: saveLaterBtn.getAttribute('data-variant-id') || '',
        has_only_default_variant: true,
        available: true
      });
      if (saved && saved.ok) {
        if (window.ZyloToast) window.ZyloToast('Saved for later in your wishlist');
        var lineKey = saveLaterBtn.getAttribute('data-cart-save-later');
        changeItem(lineKey, 0, {
          silentRemove: true,
          onSuccess: function (cart) {
            if (document.getElementById('FullCartForm')) {
              refreshFullCartFromServer(cart);
            }
          }
        });
      }
      return;
    }

    var qtyBtn = e.target.closest('[data-cart-qty]');
    if (qtyBtn) {
      e.preventDefault();
      var key = qtyBtn.getAttribute('data-cart-qty');
      var targetQty = qtyBtn.getAttribute('data-qty');
      changeItem(key, targetQty, {
        onSuccess: function (cart) {
          if (document.getElementById('FullCartForm')) refreshFullCartFromServer(cart);
        }
      });
      return;
    }

    var fullStepBtn = e.target.closest('[data-full-cart-step]');
    if (fullStepBtn) {
      e.preventDefault();
      var card = fullStepBtn.closest('[data-full-cart-key]');
      var input = card && card.querySelector('[data-full-cart-qty]');
      if (!card || !input) return;
      var nextVal = Math.max(0, Math.min(999, Number(input.value || 0) + Number(fullStepBtn.getAttribute('data-full-cart-step'))));
      input.value = String(nextVal);
      changeItem(card.getAttribute('data-full-cart-key'), nextVal, {
        onSuccess: refreshFullCartFromServer
      });
      return;
    }

    var quickAdd = e.target.closest('[data-quick-add]');
    if (quickAdd) {
      e.preventDefault();
      var qtyToAdd = 1;
      if (quickAdd.hasAttribute('data-use-pdp-qty')) {
        var pdpQtyInput = document.getElementById('ProductQtyInput');
        if (pdpQtyInput) qtyToAdd = Math.max(1, Number(pdpQtyInput.value || 1));
      }
      addToCart(quickAdd.getAttribute('data-variant-id'), qtyToAdd, false, quickAdd);
      return;
    }

    var openBtn = e.target.closest('[data-open-cart]');
    if (openBtn && document.getElementById('CartDrawer')) {
      e.preventDefault();
      openCartDrawer(openBtn);
      fetchCart(true).catch(function () {});
    }
  });

  var fullCartDebounce;
  document.addEventListener('change', function (e) {
    var drawerInput = e.target.closest('[data-cart-qty-input]');
    if (drawerInput) {
      var val = Math.max(0, Math.min(999, Math.floor(Number(drawerInput.value))));
      if (isNaN(val)) val = 1;
      drawerInput.value = String(val);
      changeItem(drawerInput.getAttribute('data-cart-qty-input'), val);
      return;
    }

    var fullInput = e.target.closest('[data-full-cart-qty]');
    if (fullInput) {
      var fVal = Math.max(0, Math.min(999, Math.floor(Number(fullInput.value))));
      if (isNaN(fVal)) fVal = 1;
      fullInput.value = String(fVal);
      var card = fullInput.closest('[data-full-cart-key]');
      if (!card) return;
      clearTimeout(fullCartDebounce);
      fullCartDebounce = setTimeout(function () {
        changeItem(card.getAttribute('data-full-cart-key'), fVal, {
          onSuccess: refreshFullCartFromServer
        });
      }, 220);
    }
  });

  document.addEventListener('submit', function (e) {
    var form = e.target.closest('form[data-ajax-cart-form]');
    if (!form) return;
    e.preventDefault();
    var idInput = form.querySelector('[name="id"]');
    var qtyInput = form.querySelector('[name="quantity"]');
    var submitter = e.submitter || form.querySelector('button[type="submit"]');
    var buyNow = submitter && submitter.hasAttribute('data-buy-now');
    if (idInput) {
      addToCart(idInput.value, qtyInput ? qtyInput.value : 1, buyNow, submitter);
    }
  });

  window.ZyloCart = {
    refresh: fetchCart,
    add: addToCart,
    open: openCartDrawer,
    formatINR: formatINR
  };
})();
