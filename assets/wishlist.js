(function () {
  'use strict';

  var WISHLIST_KEY = 'zylo_wishlist_v1';
  var RECENT_KEY = 'zylo_recently_viewed_v1';
  var MAX_WISHLIST = 40;

  function readList(key) {
    try {
      var raw = localStorage.getItem(key);
      var parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function writeList(key, list) {
    try {
      localStorage.setItem(key, JSON.stringify(list));
      return true;
    } catch (e) {
      return false;
    }
  }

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

  function getWishlist() {
    return readList(WISHLIST_KEY);
  }

  function isWishlisted(handle) {
    return getWishlist().some(function (item) { return item.handle === handle; });
  }

  function addItem(item) {
    if (!item || !item.handle) return { ok: false, reason: 'invalid' };
    var list = getWishlist();
    if (list.some(function (x) { return x.handle === item.handle; })) {
      return { ok: true, added: false, duplicate: true };
    }
    if (list.length >= MAX_WISHLIST) {
      if (window.ZyloToast) {
        window.ZyloToast('Wishlist is full (' + MAX_WISHLIST + ' items). Remove an item before saving another.');
      }
      return { ok: false, reason: 'limit' };
    }
    list.unshift(item);
    if (!writeList(WISHLIST_KEY, list)) {
      if (window.ZyloToast) {
        window.ZyloToast('Could not save to wishlist. Check browser storage settings.');
      }
      return { ok: false, reason: 'storage' };
    }
    syncWishlistUI();
    return { ok: true, added: true };
  }

  function removeItem(handle) {
    var list = getWishlist().filter(function (x) { return x.handle !== handle; });
    if (!writeList(WISHLIST_KEY, list)) {
      if (window.ZyloToast) {
        window.ZyloToast('Could not update wishlist. Check browser storage settings.');
      }
      return false;
    }
    syncWishlistUI();
    return true;
  }

  function toggleWishlist(item) {
    if (!item || !item.handle) return false;
    if (isWishlisted(item.handle)) {
      if (removeItem(item.handle) && window.ZyloToast) {
        window.ZyloToast('Removed from wishlist');
      }
      return false;
    }
    var res = addItem(item);
    if (res.ok && res.added && window.ZyloToast) {
      window.ZyloToast('Saved to wishlist');
    }
    return Boolean(res.ok && res.added);
  }

  function renderWishlistInto(container) {
    if (!container) return;
    var list = getWishlist();
    if (!list.length) {
      container.innerHTML =
        '<div class="wishlist-empty">' +
          '<p>Your wishlist is empty. Save your favourite kitchen essentials to find them easily later.</p>' +
          '<a href="/collections/all" class="btn btn--primary btn--sm">Browse products</a>' +
        '</div>';
      return;
    }

    container.innerHTML = list.map(function (item) {
      var title = escapeHtml(item.title);
      var url = escapeHtml(item.url);
      var image = escapeHtml(item.image || '');
      var handle = escapeHtml(item.handle);
      var isAvailable = item.available !== false;
      var hasVariant = Boolean(item.variant_id);
      var singleOption = item.has_only_default_variant !== false;

      var actionHtml = '';
      if (!isAvailable) {
        actionHtml = '<span class="badge badge--sold-out">Out of stock</span>';
      } else if (hasVariant && singleOption) {
        actionHtml =
          '<button type="button" class="btn btn--primary btn--sm" data-quick-add data-variant-id="' +
          escapeHtml(item.variant_id) + '">Add to cart</button>';
      } else {
        actionHtml = '<a class="btn btn--secondary btn--sm" href="' + url + '">Choose options</a>';
      }

      return (
        '<div class="cart-item">' +
          '<a href="' + url + '"><img class="cart-item__img" src="' + image + '" alt="' + title + '" loading="lazy"></a>' +
          '<div>' +
            '<a href="' + url + '" style="font-weight:600;display:block;margin-bottom:4px;">' + title + '</a>' +
            (item.price ? '<div style="font-size:0.9rem;color:var(--color-primary);font-weight:600;">' + formatINR(item.price) + '</div>' : '') +
            '<div class="wishlist-item__actions">' +
              actionHtml +
              '<a class="text-link" href="' + url + '">View</a>' +
              '<button type="button" class="text-link link-btn-muted" data-wishlist-remove="' + handle + '">Remove</button>' +
            '</div>' +
          '</div>' +
        '</div>'
      );
    }).join('');
  }

  function updateWishlistButtonLabel(btn, active) {
    var labelEl = btn.querySelector('[data-wishlist-label]');
    if (labelEl) {
      labelEl.textContent = active ? 'Saved · Remove from Wishlist' : 'Save to Wishlist';
    }
    btn.setAttribute('aria-label', active ? 'Remove from wishlist' : 'Save to wishlist');
  }

  function syncWishlistUI() {
    var list = getWishlist();
    document.querySelectorAll('[data-wishlist-count]').forEach(function (el) {
      el.textContent = list.length ? String(list.length) : '';
      el.setAttribute('data-count', String(list.length));
    });

    document.querySelectorAll('[data-wishlist-toggle]').forEach(function (btn) {
      var handle = btn.getAttribute('data-product-handle');
      var active = isWishlisted(handle);
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      updateWishlistButtonLabel(btn, active);
    });

    renderWishlistInto(document.getElementById('WishlistDrawerBody'));
    document.querySelectorAll('[data-wishlist-grid]').forEach(renderWishlistInto);
  }

  function refreshWishlistPrices() {
    var list = getWishlist();
    if (!list.length) return;
    Promise.all(list.map(function (item) {
      return fetch('/products/' + encodeURIComponent(item.handle) + '.js', { headers: { Accept: 'application/json' } })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (p) {
          if (!p) return item;
          var variants = Array.isArray(p.variants) ? p.variants : [];
          var availVariant = variants.find(function (v) { return v.available; }) || variants[0];
          var singleOption = variants.length <= 1 && (!p.options || p.options.length <= 1);
          return {
            handle: item.handle,
            title: p.title || item.title,
            url: p.url || item.url,
            image: p.featured_image || item.image,
            price: availVariant ? availVariant.price : p.price,
            available: Boolean(p.available),
            variant_id: availVariant ? availVariant.id : item.variant_id,
            has_only_default_variant: singleOption
          };
        })
        .catch(function () { return item; });
    })).then(function (updated) {
      if (writeList(WISHLIST_KEY, updated)) {
        syncWishlistUI();
      }
    });
  }

  function recordRecentlyViewed(item) {
    if (!item || !item.handle) return;
    var list = readList(RECENT_KEY).filter(function (x) { return x.handle !== item.handle; });
    list.unshift(item);
    writeList(RECENT_KEY, list.slice(0, 12));
  }

  function renderRecentlyViewed() {
    var containers = document.querySelectorAll('[data-recently-viewed-grid]');
    if (!containers.length) return;
    var rawList = readList(RECENT_KEY);
    containers.forEach(function (el) {
      var exclude = el.getAttribute('data-exclude-handle') || '';
      var list = exclude ? rawList.filter(function (x) { return x.handle !== exclude; }) : rawList;
      var pdpWrap = el.closest('[data-pdp-recent-wrap]');
      if (pdpWrap) {
        pdpWrap.style.display = list.length ? 'block' : 'none';
      }
      if (!list.length) {
        el.innerHTML = pdpWrap ? '' : '<p style="color:var(--color-text-muted);">Products you view will appear here.</p>';
        return;
      }
      var maxItems = pdpWrap ? 4 : 12;
      el.innerHTML = list.slice(0, maxItems).map(function (item) {
        return (
          '<a class="product-card" href="' + escapeHtml(item.url) + '">' +
            '<div class="product-card__media">' +
              (item.image ? '<img src="' + escapeHtml(item.image) + '" alt="' + escapeHtml(item.title) + '" loading="lazy">' : '') +
            '</div>' +
            '<div class="product-card__body">' +
              '<p class="product-card__title">' + escapeHtml(item.title) + '</p>' +
              (item.price ? '<span class="price__current">' + formatINR(item.price) + '</span>' : '') +
            '</div>' +
          '</a>'
        );
      }).join('');
    });
  }

  document.addEventListener('click', function (e) {
    var toggle = e.target.closest('[data-wishlist-toggle]');
    if (toggle) {
      e.preventDefault();
      var priceAttr = Number(toggle.getAttribute('data-product-price') || 0);
      var singleAttr = toggle.getAttribute('data-single-variant');
      toggleWishlist({
        handle: toggle.getAttribute('data-product-handle'),
        title: toggle.getAttribute('data-product-title'),
        url: toggle.getAttribute('data-product-url'),
        image: toggle.getAttribute('data-product-image'),
        price: priceAttr,
        variant_id: toggle.getAttribute('data-variant-id') || '',
        has_only_default_variant: singleAttr !== 'false',
        available: toggle.getAttribute('data-product-available') !== 'false'
      });
      return;
    }

    var rem = e.target.closest('[data-wishlist-remove]');
    if (rem) {
      removeItem(rem.getAttribute('data-wishlist-remove'));
    }
  });

  window.addEventListener('storage', function (e) {
    if (e.key === WISHLIST_KEY) {
      syncWishlistUI();
    } else if (e.key === RECENT_KEY) {
      renderRecentlyViewed();
    }
  });

  document.addEventListener('DOMContentLoaded', function () {
    syncWishlistUI();
    renderRecentlyViewed();
    refreshWishlistPrices();
    if (window.ZyloCurrentProduct) {
      recordRecentlyViewed(window.ZyloCurrentProduct);
    }
  });

  window.ZyloWishlist = {
    sync: syncWishlistUI,
    get: getWishlist,
    add: addItem,
    remove: removeItem,
    refresh: refreshWishlistPrices,
    maxItems: MAX_WISHLIST
  };
})();
