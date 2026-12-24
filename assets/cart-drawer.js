(function () {
  'use strict';

  var routes = (window.ZyloTheme && window.ZyloTheme.routes) || {};
  var threshold = (window.ZyloTheme && window.ZyloTheme.freeShippingThreshold) || 199900;

  function formatINR(paise) {
    var num = (Number(paise) || 0) / 100;
    var hasPaise = Math.round(num * 100) % 100 !== 0;
    return '₹' + num.toLocaleString('en-IN', {
      minimumFractionDigits: hasPaise ? 2 : 0,
      maximumFractionDigits: hasPaise ? 2 : 0
    });
  }

  function updateCartCount(count) {
    document.querySelectorAll('[data-cart-count]').forEach(function (el) {
      el.textContent = count > 0 ? String(count) : '';
      el.setAttribute('data-count', String(count));
    });
  }

  function openCartDrawer() {
    if (window.ZyloOverlays) {
      window.ZyloOverlays.openDrawer('CartDrawer');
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

  function renderCartDrawer(cart) {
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
      var img = item.image ? '<img class="cart-item__img" src="' + item.image + '" alt="' + item.product_title + '" loading="lazy">' : '<div class="cart-item__img"></div>';
      var lineDiscount = item.original_line_price > item.final_line_price
        ? '<div style="font-size:0.78rem;color:var(--color-accent);font-weight:600;">Discount applied: −' + formatINR(item.original_line_price - item.final_line_price) + '</div>'
        : '';
      return (
        '<div class="cart-item">' +
          '<a href="' + item.url + '">' + img + '</a>' +
          '<div>' +
            '<a href="' + item.url + '" style="font-weight:600;display:block;font-size:0.92rem;">' + item.product_title + '</a>' +
            (item.variant_title && item.variant_title !== 'Default Title' ? '<div style="font-size:0.8rem;color:var(--color-text-muted);">' + item.variant_title + '</div>' : '') +
            '<div style="font-weight:600;color:var(--color-primary);margin-top:0.2rem;">' + formatINR(item.final_line_price) + '</div>' +
            lineDiscount +
            '<div class="cart-item__controls">' +
              '<div class="qty-selector">' +
                '<button type="button" aria-label="Decrease quantity" data-cart-qty="' + item.key + '" data-qty="' + (item.quantity - 1) + '">−</button>' +
                '<input type="text" value="' + item.quantity + '" readonly aria-label="Quantity">' +
                '<button type="button" aria-label="Increase quantity" data-cart-qty="' + item.key + '" data-qty="' + (item.quantity + 1) + '">+</button>' +
              '</div>' +
              '<button type="button" class="text-link" style="background:none;border:0;cursor:pointer;font-size:0.8rem;color:var(--color-text-muted);" data-cart-qty="' + item.key + '" data-qty="0">Remove</button>' +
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
        '<a href="' + (routes.cart_url || '/cart') + '" class="btn btn--secondary btn--full btn--sm">View cart</a>' +
      '</div>';
    footer.style.display = 'block';
  }

  function fetchCart() {
    return fetch('/cart.js', { headers: { Accept: 'application/json' } })
      .then(function (r) {
        if (!r.ok) throw new Error('Unable to load cart.');
        return r.json();
      })
      .then(function (cart) {
        renderCartDrawer(cart);
        return cart;
      })
      .catch(function (err) {
        if (window.ZyloToast) window.ZyloToast(err.message || 'Unable to load cart');
      });
  }

  function changeItem(key, qty, triggerBtn) {
    if (triggerBtn) triggerBtn.disabled = true;
    return fetch('/cart/change.js', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ id: key, quantity: Math.max(0, Number(qty)) })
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
        return cart;
      })
      .catch(function (err) {
        if (window.ZyloToast) window.ZyloToast(err.message || 'Could not update quantity.');
        return fetchCart();
      })
      .finally(function () {
        if (triggerBtn) triggerBtn.disabled = false;
      });
  }

  var pendingAdd = false;
  function addToCart(variantId, quantity, redirectCheckout, triggerBtn) {
    if (pendingAdd) return Promise.resolve();
    pendingAdd = true;
    var originalText = triggerBtn ? triggerBtn.textContent : '';
    if (triggerBtn) {
      triggerBtn.disabled = true;
      triggerBtn.setAttribute('aria-busy', 'true');
      triggerBtn.textContent = 'Adding...';
    }

    return fetch('/cart/add.js', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ id: Number(variantId), quantity: Number(quantity || 1) })
    })
      .then(function (r) {
        if (!r.ok) {
          return r.json().then(function (err) {
            throw new Error(err.description || err.message || 'Could not add to cart');
          });
        }
        return r.json();
      })
      .then(function () {
        if (redirectCheckout) {
          window.location.href = '/checkout';
          return;
        }
        return fetchCart().then(function () {
          if (window.ZyloTheme.enableCartDrawer && document.getElementById('CartDrawer')) {
            openCartDrawer();
          } else {
            window.location.href = '/cart';
          }
        });
      })
      .catch(function (err) {
        if (window.ZyloToast) window.ZyloToast(err.message || 'Unable to add item');
      })
      .finally(function () {
        pendingAdd = false;
        if (triggerBtn) {
          triggerBtn.disabled = false;
          triggerBtn.removeAttribute('aria-busy');
          triggerBtn.textContent = originalText;
        }
      });
  }

  document.addEventListener('click', function (e) {
    var qtyBtn = e.target.closest('[data-cart-qty]');
    if (qtyBtn) {
      e.preventDefault();
      changeItem(qtyBtn.getAttribute('data-cart-qty'), qtyBtn.getAttribute('data-qty'), qtyBtn);
      return;
    }

    var quickAdd = e.target.closest('[data-quick-add]');
    if (quickAdd) {
      e.preventDefault();
      addToCart(quickAdd.getAttribute('data-variant-id'), 1, false, quickAdd);
      return;
    }

    var openBtn = e.target.closest('[data-open-cart]');
    if (openBtn && document.getElementById('CartDrawer')) {
      e.preventDefault();
      fetchCart().then(openCartDrawer);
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

  window.ZyloCart = { refresh: fetchCart, add: addToCart, open: openCartDrawer, formatINR: formatINR };
})();
